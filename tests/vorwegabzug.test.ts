// Der Vorwegabzug fuer gewerbliche Einheiten. ADR 0148, Issue #158.
//
// Ein Haus mit einem Laden im Erdgeschoss rechnete bis heute falsch: die
// Umlage teilte jeden Betrag ueber alle Einheiten, und der Laden zahlte nach
// seiner Flaeche, auch wenn er dreimal so viel Muell verursachte.
//
// Zwei Teile. Der erste prueft `abzugsmaengel()` — rein, ohne Client. Der
// zweite laeuft gegen eine Datenbank und ist dort, wo das Geld verschoben
// wird: er rechnet eine ganze Abrechnung mit und ohne Abzug und haelt beide
// Ergebnisse gegeneinander.
//
// Das Geruest ist aus tests/bestaetigen.test.ts uebernommen und danach per
// `diff` dagegengehalten. Das steht hier, weil es am 2026-09-20 zweimal
// schiefgegangen ist: ein vergessenes Pflichtfeld im `beforeAll` reisst die
// ganze Datei mit, und probieren laesst sich das hier nicht.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { abzugsmaengel, ordneEinheitenZu, type Vorwegabzugseingaben } from '@/lib/server/vorwegabzug';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import { GET, PUT } from '@/app/api/objekte/[id]/vorwegabzug/[jahr]/route';
import { vollstaendigGezahltZeilen } from './vollstaendig-gezahlt';

describe('Was an einem eingetragenen Vorwegabzug fehlt', () => {
  const gut = (): Vorwegabzugseingaben => ({
    zeilen: [{
      kostenart_code: 'muellbeseitigung', betrag_cent: 20_000,
      quelle: 'eigene_rechnung', bemerkung: 'Der Laden hat seinen eigenen Vertrag.',
    }],
  });

  it('nimmt eine vollstaendige Zeile', () => {
    expect(abzugsmaengel(gut())).toEqual([]);
  });

  /* Die leere Liste ist kein Mangel, sondern die Art, einen Abzug
     zurueckzunehmen: der Vorgang ersetzt, was da war. */
  it('nimmt die leere Liste', () => {
    expect(abzugsmaengel({ zeilen: [] })).toEqual([]);
  });

  it('weist einen Betrag von null ab', () => {
    const e = gut();
    e.zeilen[0].betrag_cent = 0;
    expect(abzugsmaengel(e).join(' ')).toContain('lässt die Zeile weg');
  });

  it('weist einen negativen Betrag ab', () => {
    const e = gut();
    e.zeilen[0].betrag_cent = -500;
    expect(abzugsmaengel(e).join(' ')).toContain('null oder kleiner');
  });

  it('weist einen gebrochenen Betrag ab', () => {
    const e = gut();
    e.zeilen[0].betrag_cent = 1.5;
    expect(abzugsmaengel(e).join(' ')).toContain('kein Betrag in Euro');
  });

  it('weist eine erfundene Quelle ab', () => {
    const e = gut();
    e.zeilen[0].quelle = 'nach_gefuehl' as never;
    expect(abzugsmaengel(e).join(' ')).toContain('woher die Zahl stammt');
  });

  it('weist dieselbe Kostenart zweimal ab', () => {
    const e = gut();
    e.zeilen.push({ ...e.zeilen[0], betrag_cent: 5_000 });
    expect(abzugsmaengel(e).join(' ')).toContain('steht schon ein Abzug');
  });

  it('nennt alle Maengel auf einmal', () => {
    const m = abzugsmaengel({
      zeilen: [
        { kostenart_code: '', betrag_cent: 0, quelle: 'flaeche' },
        { kostenart_code: 'muellbeseitigung', betrag_cent: -1, quelle: 'erfunden' as never },
      ],
    });
    expect(m.length).toBeGreaterThanOrEqual(4);
  });

  /* Die Saetze gehen an den Vermieter. Kein Spaltenname darf darin stehen —
     dieselbe Regel wie bei der Abrechnungsuebernahme (Issue #114). */
  it('nennt in keinem Satz einen Spaltennamen', () => {
    const m = abzugsmaengel({
      zeilen: [{ kostenart_code: '', betrag_cent: 0, quelle: 'x' as never }],
    });
    for (const satz of m) {
      for (const spalte of ['betrag_cent', 'kostenart_code', 'quelle']) {
        expect(satz).not.toContain(spalte);
      }
    }
  });
});

/*
 * Welche Einheit einen Abzug traegt, ADR 0266. Bei genau einer gewerblichen
 * Einheit setzt der Server sie ein; sonst wird nicht geraten.
 */
describe('Welche Einheit den Abzug traegt', () => {
  const laden = { id: 'laden', bezeichnung: 'Laden' };
  const imbiss = { id: 'imbiss', bezeichnung: 'Imbiss' };
  const zeile = (einheit_id?: string | null) => ({
    kostenart_code: 'muellbeseitigung', betrag_cent: 20_000, quelle: 'eigene_rechnung' as const, einheit_id,
  });

  it('setzt die einzige gewerbliche Einheit ein', () => {
    const r = ordneEinheitenZu([zeile()], [laden]);
    expect(r.maengel).toEqual([]);
    expect(r.zeilen[0].einheit_id).toBe('laden');
    expect(r.zeilen[0].in_pauschalmiete).toBe(false);
  });

  it('fragt bei mehreren, statt zu raten', () => {
    const r = ordneEinheitenZu([zeile()], [laden, imbiss]);
    expect(r.zeilen).toEqual([]);
    expect(r.maengel.join(' ')).toContain('Welche verursacht den Abzug');
  });

  it('nimmt die gewaehlte bei mehreren', () => {
    const r = ordneEinheitenZu([zeile('imbiss')], [laden, imbiss]);
    expect(r.maengel).toEqual([]);
    expect(r.zeilen[0].einheit_id).toBe('imbiss');
  });

  it('weist ab, wenn das Haus kein Gewerbe hat', () => {
    expect(ordneEinheitenZu([zeile()], []).maengel.join(' ')).toContain('keine Einheit');
  });

  it('weist eine Einheit ab, die kein Gewerbe ist oder nicht zum Haus gehoert', () => {
    expect(ordneEinheitenZu([zeile('wohnung')], [laden]).maengel.join(' '))
      .toContain('nicht die Nutzung');
  });

  it('nimmt dieselbe Kostenart je Einheit einmal', () => {
    const r = ordneEinheitenZu([zeile('laden'), zeile('imbiss')], [laden, imbiss]);
    expect(r.maengel).toEqual([]);
    expect(r.zeilen).toHaveLength(2);
    // Ohne Einheit und mit der einzigen sind dieselbe Zeile.
    expect(ordneEinheitenZu([zeile(), zeile('laden')], [laden]).maengel.join(' '))
      .toContain('schon ein Abzug');
  });

  it('traegt „in Pauschalmiete inbegriffen“ durch', () => {
    const r = ordneEinheitenZu([{ ...zeile(), in_pauschalmiete: true }], [laden]);
    expect(r.zeilen[0].in_pauschalmiete).toBe(true);
  });

  it('nennt in keinem Satz einen Spaltennamen', () => {
    const m = [
      ...ordneEinheitenZu([zeile()], []).maengel,
      ...ordneEinheitenZu([zeile()], [laden, imbiss]).maengel,
      ...ordneEinheitenZu([zeile('x')], [laden]).maengel,
    ];
    for (const satz of m) {
      for (const spalte of ['einheit_id', 'in_pauschalmiete', 'nutzungsart']) {
        expect(satz).not.toContain(spalte);
      }
    }
  });
});

// --- Mit Datenbank ----------------------------------------------------------

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `vwa-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `vwa-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};
let objektId = '';
let wohnungId = '';
let ladenId = '';
const clients: Record<'a' | 'b', SupabaseClient | null> = { a: null, b: null };

function angemeldetA() {
  return {
    client: clients.a!, benutzerId: konten.a.id,
    email: konten.a.email, token: konten.a.token,
  };
}

beforeAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[s].email, password: konten[s].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${s}: ${error.message}`);
    konten[s].id = data.user.id;
    // Keine Trigger auf auth.users: die Profilzeile entsteht nicht von selbst,
    // und `objekt.benutzer_id` zeigt auf `profil(id)`.
    const { error: pf } = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Vorwegabzug ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
    const client = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const an = await client.auth.signInWithPassword({
      email: konten[s].email, password: konten[s].passwort,
    });
    if (an.error || !an.data.session) throw new Error(`Anmeldung ${s}: ${an.error?.message}`);
    konten[s].token = an.data.session.access_token;
    clients[s] = client;
  }

  const objekt = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: 'Haus mit Laden', strasse: 'Ladenstr.',
    hausnummer: '1', plz: '10115', ort: 'Berlin', heizungsart: 'zentral_gas',
    wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss',
  }).select('id').single();
  if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  objektId = objekt.data.id;

  // Zwei gleich grosse Einheiten: eine Wohnung und ein Laden. Der Laden traegt
  // `nutzungsart: 'gewerbe'` -- daran erkennt die Software ihn (ADR 0148).
  for (const [bez, art] of [['Wohnung EG', 'wohnen'], ['Laden', 'gewerbe']] as const) {
    const e = await dienst!.from('einheit').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: bez,
      wohnflaeche_m2: 100, nutzungsart: art,
    }).select('id').single();
    if (e.error) throw new Error(`Einheit ${bez}: ${e.error.message}`);
    if (art === 'wohnen') wohnungId = e.data.id; else ladenId = e.data.id;
  }
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

function anfrage(id: string, jahr: number, rumpf?: unknown, token?: string):
[Request, { params: Promise<{ id: string; jahr: string }> }] {
  const kopf: Record<string, string> = {};
  if (token) kopf.Authorization = `Bearer ${token}`;
  if (rumpf !== undefined) kopf['content-type'] = 'application/json';
  return [
    new Request(`http://pruefung.invalid/api/objekte/${id}/vorwegabzug/${jahr}`, {
      method: rumpf === undefined ? 'GET' : 'PUT',
      headers: kopf,
      body: rumpf === undefined ? undefined : JSON.stringify(rumpf),
    }),
    { params: Promise.resolve({ id, jahr: String(jahr) }) },
  ];
}

describe.runIf(laufen)('Der Vorwegabzug geht hinein und wieder heraus', () => {
  it('meldet, dass das Haus ein Gewerbe hat, und welche Einheit es ist', async () => {
    const antwort = await GET(...anfrage(objektId, 2025, undefined, konten.a.token));
    expect(antwort.status).toBe(200);
    const k = await antwort.json();
    expect(k.hat_gewerbe).toBe(true);
    expect(k.gewerbeeinheiten).toEqual([{ id: ladenId, bezeichnung: 'Laden' }]);
    expect(k.zeilen).toEqual([]);
  });

  it('nimmt eine Zeile an und gibt sie zurueck', async () => {
    const antwort = await PUT(...anfrage(objektId, 2025, {
      zeilen: [{
        kostenart_code: 'muellbeseitigung', betrag_cent: 20_000,
        quelle: 'eigene_rechnung', bemerkung: 'Eigener Vertrag des Ladens.',
      }],
    }, konten.a.token));
    expect(antwort.status).toBe(200);
    const k = await antwort.json();
    expect(k.zeilen).toHaveLength(1);
    expect(k.zeilen[0].kostenart_code).toBe('muellbeseitigung');
    expect(k.zeilen[0].betrag_cent).toBe(20_000);
    expect(k.zeilen[0].quelle).toBe('eigene_rechnung');
    expect(k.zeilen[0].bestaetigt_am).not.toBe('');
    // Der einzige Laden ist eingesetzt (ADR 0266).
    expect(k.zeilen[0].einheit_id).toBe(ladenId);
    expect(k.zeilen[0].in_pauschalmiete).toBe(false);
  });

  it('weist die Wohnung als Traeger eines Abzugs ab', async () => {
    const antwort = await PUT(...anfrage(objektId, 2025, {
      zeilen: [{
        kostenart_code: 'muellbeseitigung', betrag_cent: 20_000,
        quelle: 'eigene_rechnung', einheit_id: wohnungId,
      }],
    }, konten.a.token));
    expect(antwort.status).toBe(422);
    expect((await antwort.json()).maengel.join(' ')).toContain('nicht die Nutzung');
  });

  /* Ersetzt und ergaenzt nicht: ein zweiter Aufruf mit einer anderen Zeile
     laesst die erste nicht stehen. Das ist der Fall, in dem eine
     "ergaenzende" Fassung zwei Abzuege fuer dieselbe Kostenart erzeugte. */
  it('ersetzt, was da war', async () => {
    await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'wasserversorgung', betrag_cent: 5_000, quelle: 'zwischenzaehler' }],
    }, konten.a.token));
    const antwort = await GET(...anfrage(objektId, 2025, undefined, konten.a.token));
    const k = await antwort.json();
    expect(k.zeilen).toHaveLength(1);
    expect(k.zeilen[0].kostenart_code).toBe('wasserversorgung');
  });

  it('loescht mit einer leeren Liste', async () => {
    const antwort = await PUT(...anfrage(objektId, 2025, { zeilen: [] }, konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).zeilen).toEqual([]);
  });

  it('weist eine unbekannte Kostenart ab und laesst nichts zurueck', async () => {
    const antwort = await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'gibt_es_nicht', betrag_cent: 1_000, quelle: 'flaeche' }],
    }, konten.a.token));
    expect(antwort.status).toBe(422);
    expect((await antwort.json()).maengel.length).toBeGreaterThan(0);
  });

  it('ohne Token: 401', async () => {
    expect((await GET(...anfrage(objektId, 2025))).status).toBe(401);
  });

  it('einem Fremden gegenueber schweigt das Lesen', async () => {
    const antwort = await GET(...anfrage(objektId, 2025, undefined, konten.b.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).zeilen).toEqual([]);
  });

  it('ein fremdes Haus laesst sich nicht beschreiben', async () => {
    const antwort = await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'muellbeseitigung', betrag_cent: 1_000, quelle: 'flaeche' }],
    }, konten.b.token));
    expect(antwort.status).toBe(404);
  });
});

/*
 * Der Test, auf den es ankommt: derselbe Bestand, einmal mit und einmal ohne
 * Abzug. Ohne ihn zahlt die Wohnung die Haelfte von allem, mit ihm nur die
 * Haelfte des Rests.
 */
describe.runIf(laufen)('Was der Abzug an der Abrechnung aendert', () => {
  let belegId = '';

  beforeAll(async () => {
    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId,
      lieferant: 'Stadtreinigung', rechnungsdatum: '2025-03-01',
      bruttobetrag_cent: 60_000, vom_nutzer_geprueft: true,
    }).select('id').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    belegId = beleg.data.id;

    const art = await dienst!.from('kostenart')
      .select('id').eq('code', 'muellbeseitigung').is('benutzer_id', null).single();
    if (art.error) throw new Error(`Kostenart: ${art.error.message}`);

    const pos = await dienst!.from('kostenposition').insert({
      benutzer_id: konten.a.id, beleg_id: belegId, objekt_id: objektId,
      kostenart_id: art.data.id, betrag_cent: 60_000,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: 'wohnflaeche',
    });
    if (pos.error) throw new Error(`Kostenposition: ${pos.error.message}`);

    for (const [id, von] of [[wohnungId, '2025-01-01'], [ladenId, '2025-01-01']] as const) {
      const mv = await dienst!.from('mietverhaeltnis').insert({
        benutzer_id: konten.a.id, einheit_id: id, beginn: von,
      }).select('id').single();
      if (mv.error) throw new Error(`Mietverhaeltnis: ${mv.error.message}`);
      const vz = await dienst!.from('vorauszahlung_zeitraum').insert({
        benutzer_id: konten.a.id, mietverhaeltnis_id: mv.data.id,
        gueltig_ab: von, betriebskosten_cent: 10_000, heizkosten_cent: 0,
      });
      if (vz.error) throw new Error(`Vorauszahlung: ${vz.error.message}`);
      // Die Vorauszahlung gilt als vollstaendig gezahlt (ADR 0303), sonst haelt
      // die Abrechnung an.
      const gezahlt = await dienst!.from('zahlung').insert(vollstaendigGezahltZeilen(konten.a.id, [mv.data.id]));
      if (gezahlt.error) throw new Error(`Zahlung: ${gezahlt.error.message}`);
      const pz = await dienst!.from('personenzahl_zeitraum').insert({
        benutzer_id: konten.a.id, mietverhaeltnis_id: mv.data.id,
        gueltig_ab: von, personen_hundertstel: 100,
        // Bestaetigt (ADR 0338): sonst haelt die Abrechnung an der Frage nach der Personenzahl.
        bestaetigt_bis: '2099-12-31',
      });
      if (pz.error) throw new Error(`Personenzahl: ${pz.error.message}`);
    }

    await PUT(...anfrage(objektId, 2025, { zeilen: [] }, konten.a.token));
  });

  it('ohne Abzug traegt jede Einheit die Haelfte', async () => {
    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    if (!b.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(b.gruende)}`);
    const zeile = b.abrechnung.jeMietverhaeltnis[0].zeilen[0];
    expect(zeile.betragGesamtCent).toBe(60_000);
    expect(zeile.vorwegabzugCent).toBe(0);
    expect(zeile.umgelegtCent).toBe(60_000);
    expect(zeile.anteilWohnungCent).toBe(30_000);
  });

  /* Bis zum 2026-10-04 erwartete dieser Fall fuer die Wohnung die Haelfte
     des Rests, 200,00 EUR, und die 200,00 EUR des Abzugs gingen an den
     Vermieter. Das war der Fehler aus Issue #626: der Laden zahlte beim Rest
     mit, und seinen Abzug trug niemand. Geaendert mit ADR 0266, nicht als
     Testanpassung: die Wohnung traegt jetzt den ganzen Rest, der Laden seinen
     Abzug. */
  it('mit Abzug traegt der Laden seinen Abzug und die Wohnung den Rest, und er wird ausgewiesen', async () => {
    await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'muellbeseitigung', betrag_cent: 20_000, quelle: 'eigene_rechnung' }],
    }, konten.a.token));

    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    if (!b.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(b.gruende)}`);
    const wohnung = b.abrechnung.jeMietverhaeltnis.find((m) => m.einheitId === wohnungId)!.zeilen[0];
    expect(wohnung.betragGesamtCent).toBe(60_000);
    expect(wohnung.vorwegabzugCent).toBe(20_000);
    expect(wohnung.umgelegtCent).toBe(40_000);
    expect(wohnung.anteilWohnungCent).toBe(40_000);

    const laden = b.abrechnung.jeMietverhaeltnis.find((m) => m.einheitId === ladenId)!.zeilen[0];
    expect(laden.vorwegZugeordnet).toBe(true);
    expect(laden.anteilWohnungCent).toBe(20_000);
  });

  /* Kein Cent verschwindet, und keiner bleibt mehr beim Vermieter. */
  it('laesst keinen Cent verschwinden', async () => {
    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    if (!b.ok) throw new Error('Nicht gerechnet');
    const anMieter = b.abrechnung.jeMietverhaeltnis.reduce((s, m) => s + m.summeCent, 0);
    expect(anMieter + b.abrechnung.vermieterCent).toBe(60_000);
    expect(b.abrechnung.vermieterCent).toBe(0);
  });

  it('in der Pauschalmiete traegt der Vermieter den Abzug, die Wohnung bleibt beim Rest', async () => {
    await PUT(...anfrage(objektId, 2025, {
      zeilen: [{
        kostenart_code: 'muellbeseitigung', betrag_cent: 20_000,
        quelle: 'eigene_rechnung', in_pauschalmiete: true,
      }],
    }, konten.a.token));

    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    if (!b.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(b.gruende)}`);
    const wohnung = b.abrechnung.jeMietverhaeltnis.find((m) => m.einheitId === wohnungId)!;
    const laden = b.abrechnung.jeMietverhaeltnis.find((m) => m.einheitId === ladenId)!;
    expect(wohnung.summeCent).toBe(40_000);
    expect(laden.summeCent).toBe(0);
    expect(b.abrechnung.vermieterCent).toBe(20_000);
  });

  /* Ohne Einheit wird nicht gerechnet: wem der Abzug gehoert, entscheidet,
     wer zahlt. So steht eine Zeile da, deren Einheit geloescht wurde. */
  it('haelt an, wenn ein Abzug keine Einheit nennt', async () => {
    await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'muellbeseitigung', betrag_cent: 20_000, quelle: 'eigene_rechnung' }],
    }, konten.a.token));
    const leer = await dienst!.from('vorwegabzug')
      .update({ einheit_id: null }).eq('objekt_id', objektId);
    if (leer.error) throw new Error(`Einheit leeren: ${leer.error.message}`);

    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    expect(b.ok).toBe(false);
    if (b.ok) return;
    expect(JSON.stringify(b.gruende)).toContain('keine Einheit');
  });

  /* Der Fall, der abbricht statt still zu kappen: ein Abzug ueber den Kosten
     heisst, dass sich jemand vertan hat oder ein Beleg fehlt. */
  it('rechnet nicht, wenn der Abzug groesser ist als die Kosten', async () => {
    await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'muellbeseitigung', betrag_cent: 99_000, quelle: 'flaeche' }],
    }, konten.a.token));

    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    expect(b.ok).toBe(false);
    if (b.ok) return;
    expect(JSON.stringify(b.gruende)).toContain('990,00 €');
    expect(JSON.stringify(b.gruende)).toContain('600,00 €');
  });

  /* Bis zum 2026-10-05 liess dieser Fall den Abzug an einer Zeile nach
     Personen unbeachtet: ADR 0148 liess ihn nur bei Wohnflaeche und
     Miteigentumsanteilen zu, und die Wohnung zahlte den Anteil des Ladens
     mit, ohne Meldung (Issue #669). Geaendert mit ADR 0288, nicht als
     Testanpassung: seit ADR 0266 faellt der Laden aus dem Rest heraus, und
     der Abzug wirkt bei jedem Schluessel, der nach einer Groesse verteilt. */
  it('wendet einen Abzug auch an einer Zeile nach Personen an', async () => {
    await dienst!.from('kostenposition')
      .update({ umlageschluessel: 'personen' }).eq('beleg_id', belegId);
    await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'muellbeseitigung', betrag_cent: 20_000, quelle: 'flaeche' }],
    }, konten.a.token));

    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    if (!b.ok) throw new Error(`Nicht gerechnet: ${JSON.stringify(b.gruende)}`);
    const wohnung = b.abrechnung.jeMietverhaeltnis.find((m) => m.einheitId === wohnungId)!.zeilen[0];
    expect(wohnung.vorwegabzugCent).toBe(20_000);
    expect(wohnung.umgelegtCent).toBe(40_000);
    expect(wohnung.anteilWohnungCent).toBe(40_000);
    const laden = b.abrechnung.jeMietverhaeltnis.find((m) => m.einheitId === ladenId)!.zeilen[0];
    expect(laden.vorwegZugeordnet).toBe(true);
    expect(laden.anteilWohnungCent).toBe(20_000);
  });

  /* Eine nicht umlagefaehige Zeile traegt keinen Abzug: sonst zahlte der
     Laden Kosten, die niemand umlegt. Statt den Abzug fallen zu lassen, haelt
     die Abrechnung an (ADR 0288). */
  it('haelt an, wenn keine Zeile der Kostenart den Abzug traegt', async () => {
    await dienst!.from('kostenposition')
      .update({ umlageschluessel: 'nicht_umlagefaehig' }).eq('beleg_id', belegId);
    await PUT(...anfrage(objektId, 2025, {
      zeilen: [{ kostenart_code: 'muellbeseitigung', betrag_cent: 20_000, quelle: 'flaeche' }],
    }, konten.a.token));

    const b = await ladeUndRechne(angemeldetA(), objektId, 2025);
    expect(b.ok).toBe(false);
    if (b.ok) return;
    expect(b.gruende).toContainEqual({
      art: 'vorwegabzug_ohne_zeile', kostenart_code: 'muellbeseitigung', betrag_cent: 20_000,
      schluessel: ['nicht_umlagefaehig'],
    });
  });
});
