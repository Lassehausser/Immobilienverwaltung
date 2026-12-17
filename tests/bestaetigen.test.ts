// Das Bestaetigen eines Belegs, ADR 0052.
//
// Hier lebt AGENTS.md Regel 8: kein Dokument verlaesst das System ohne
// Freigabe, und dies ist der Uebergang von entwurf zu geprueft. Was hier
// durchgeht, geht spaeter unbesehen in die Abrechnung — deshalb pruefen die
// Faelle unten vor allem, **was nicht durchgeht**.
//
// Die zweite Zusage: schlaegt ein Schritt fehl, bleibt kein halb bestaetigter
// Beleg stehen. Ohne Transaktion ist das kein Rollback, aber es hinterlaesst
// keine Positionen an einem Beleg, der weiterhin als ungeprueft gilt.

import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { maengel, positionsmaengel, type BestaetigungEingang } from '@/lib/server/bestaetigen';
import { POST } from '@/app/api/belege/[id]/bestaetigen/route';
import { PATCH } from '@/app/api/kostenpositionen/[id]/route';
import { POST as DURCHSICHT } from '@/app/api/objekte/[id]/schluesseldurchsicht/route';
import { GET as BELEGE } from '@/app/api/belege/route';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `best-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `best-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};
let objektId = '';
let einheitId = '';
let zweiteEinheitId = '';
// Siehe tests/belegroute.test.ts: eine Anmeldung je Zusicherung laeuft in die
// Ratenbegrenzung, sobald alle Dateien zusammen laufen.
const clients: Record<'a' | 'b', SupabaseClient | null> = { a: null, b: null };

async function melde(email: string, passwort: string): Promise<{ client: SupabaseClient; token: string }> {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: passwort });
  if (error || !data.session) throw new Error(`Anmeldung: ${error?.message}`);
  return { client, token: data.session.access_token };
}

/** Ein frischer, ungeprueffter Beleg fuer Nutzer A. */
async function neuerBeleg(): Promise<string> {
  const { data, error } = await dienst!.from('beleg').insert({
    benutzer_id: konten.a.id, objekt_id: objektId,
  }).select('id').single();
  if (error) throw new Error(`Beleg: ${error.message}`);
  return data.id;
}

function anfrage(belegId: string, rumpf: unknown, token?: string): [Request, { params: Promise<{ id: string }> }] {
  const kopf: Record<string, string> = { 'content-type': 'application/json' };
  if (token) kopf.Authorization = `Bearer ${token}`;
  return [
    new Request(`http://pruefung.invalid/api/belege/${belegId}/bestaetigen`, {
      method: 'POST', headers: kopf, body: JSON.stringify(rumpf),
    }),
    { params: Promise.resolve({ id: belegId }) },
  ];
}

function gut(): BestaetigungEingang {
  return {
    lieferant: 'Musterdienst GmbH',
    rechnungsnummer: 'R-2025-0815',
    rechnungsdatum: '2025-03-14',
    bruttobetrag_cent: 11_900,
    nettobetrag_cent: 10_000,
    positionen: [{
      kostenart_code: 'gebaeudereinigung',
      betrag_cent: 10_000,
      leistungszeitraum_von: '2025-01-01',
      leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: 'wohnflaeche',
    }],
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
    const { error: pf } = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Bestaetigen ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
    const angemeldet = await melde(konten[s].email, konten[s].passwort);
    konten[s].token = angemeldet.token;
    clients[s] = angemeldet.client;
  }

  const o = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: 'Bestaetigen', strasse: 'Teststr.',
    hausnummer: '1', plz: '12345', ort: 'Teststadt',
    heizungsart: 'zentral_gas',
  }).select('id').single();
  if (o.error) throw new Error(`Objekt: ${o.error.message}`);
  objektId = o.data.id;

  for (const bez of ['EG', 'OG']) {
    const e = await dienst!.from('einheit').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: bez, wohnflaeche_m2: 100,
    }).select('id').single();
    if (e.error) throw new Error(`Einheit ${bez}: ${e.error.message}`);
    if (bez === 'EG') einheitId = e.data.id; else zweiteEinheitId = e.data.id;
  }
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

// --- Ohne Datenbank pruefbar: die Maengelliste -------------------------------

describe('Was die Pruefung beanstandet', () => {
  it('nennt alle Maengel auf einmal, nicht den ersten', () => {
    const schlecht = {
      bruttobetrag_cent: 1.5,
      positionen: [{ kostenart_code: '', betrag_cent: 0.5, leistungszeitraum_von: 'gestern',
        leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'erfunden' }],
    } as unknown as BestaetigungEingang;
    expect(maengel(schlecht).length).toBeGreaterThan(3);
  });

  it('laesst einen vollstaendigen Beleg durch', () => {
    expect(maengel(gut())).toEqual([]);
  });

  it('verlangt bei einer Direktzuordnung die Wohnung', () => {
    const e = gut();
    e.positionen[0].umlageschluessel = 'direktzuordnung';
    expect(maengel(e).join(' ')).toContain('Position 1: die Einheit fehlt.');
  });

  it('verbietet eine Wohnung ohne Direktzuordnung', () => {
    const e = gut();
    e.positionen[0].einheit_id = 'egal';
    expect(maengel(e).join(' ')).toContain('nur bei einer Direktzuordnung');
  });

  it('verlangt bei externer Abrechnung die Betraege je Wohnung', () => {
    const e = gut();
    e.positionen[0].umlageschluessel = 'externe_abrechnung';
    expect(maengel(e).join(' ')).toContain('Position 1: die Beträge je Einheit fehlen.');
  });

  // Der Messdienst hat verteilt; hier wird nichts nachgerechnet, aber es wird
  // geprueft, dass die Summe stimmt.
  it('beanstandet, wenn die Betraege je Wohnung nicht auf die Position gehen', () => {
    const e = gut();
    e.positionen[0].umlageschluessel = 'externe_abrechnung';
    e.positionen[0].betraege_je_einheit = [{ einheit_id: 'x', betrag_cent: 4_000 }];
    expect(maengel(e).join(' ')).toContain('ergeben 40,00 €');
  });

  // Issue #73: die Oberflaeche schickte die Betraege je Wohnung als Abbildung
  // Wohnung -> Betrag. Darauf stuerzte die Pruefung ab, statt abzusagen.
  it('weist Betraege je Wohnung in falscher Form ab, statt abzustuerzen', () => {
    const e = gut();
    e.positionen[0].umlageschluessel = 'externe_abrechnung';
    (e.positionen[0] as { betraege_je_einheit: unknown }).betraege_je_einheit = { x: 10_000 };
    expect(maengel(e).join(' ')).toContain('nicht die erwartete Form');
  });

  it('weist einen Eintrag ohne Wohnung in den Betraegen je Wohnung ab', () => {
    const e = gut();
    e.positionen[0].umlageschluessel = 'externe_abrechnung';
    (e.positionen[0] as { betraege_je_einheit: unknown }).betraege_je_einheit = [null, { betrag_cent: 10_000 }];
    expect(maengel(e).join(' ')).toContain('nicht die erwartete Form');
  });

  // Auch bei einem anderen Schluessel darf die falsche Form nicht stumm
  // durchgehen: vorher war `undefined > 0` false, und niemand merkte etwas.
  it('weist die falsche Form auch bei einem anderen Schluessel ab', () => {
    const e = gut();
    (e.positionen[0] as { betraege_je_einheit: unknown }).betraege_je_einheit = { x: 10_000 };
    expect(maengel(e).join(' ')).toContain('nicht die erwartete Form');
  });

  it('beanstandet Positionen, die mehr ergeben als die Rechnung', () => {
    const e = gut();
    e.positionen[0].betrag_cent = 20_000;
    expect(maengel(e).join(' ')).toContain('mehr als der Rechnungsbetrag');
  });

  it('beanstandet einen Beleg ohne Positionen', () => {
    const e = gut();
    e.positionen = [];
    expect(maengel(e).join(' ')).toContain('Die Rechnung hat keine Position.');
  });

  // Regel 1: Geldbetraege sind ganze Cent.
  it('beanstandet einen Betrag mit Nachkommastelle', () => {
    const e = gut();
    e.positionen[0].betrag_cent = 100.5;
    expect(maengel(e).join(' ')).toContain('kein Betrag in Euro');
  });
});

// --- Mit Datenbank ----------------------------------------------------------

describe.runIf(laufen)('Der Uebergang zu geprueft', () => {
  it('schreibt die Positionen und setzt den Beleg auf geprueft', async () => {
    const belegId = await neuerBeleg();
    const antwort = await POST(...anfrage(belegId, gut(), konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).positionen).toBe(1);

    const client = clients.a!;
    const beleg = await client.from('beleg').select('*').eq('id', belegId).single();
    expect(beleg.data!.vom_nutzer_geprueft).toBe(true);
    expect(beleg.data!.bruttobetrag_cent).toBe(11_900);
    expect(beleg.data!.lieferant).toBe('Musterdienst GmbH');

    const positionen = await client.from('kostenposition').select('*').eq('beleg_id', belegId);
    expect(positionen.data).toHaveLength(1);
    expect(positionen.data![0].umlageschluessel).toBe('wohnflaeche');
    expect(positionen.data![0].betrag_cent).toBe(10_000);
  });

  it('schreibt bei externer Abrechnung die Betraege je Wohnung', async () => {
    const belegId = await neuerBeleg();
    const e = gut();
    e.positionen[0].umlageschluessel = 'externe_abrechnung';
    e.positionen[0].betraege_je_einheit = [
      { einheit_id: einheitId, betrag_cent: 6_000 },
      { einheit_id: zweiteEinheitId, betrag_cent: 4_000 },
    ];
    expect((await POST(...anfrage(belegId, e, konten.a.token))).status).toBe(200);

    const client = clients.a!;
    const p = await client.from('kostenposition').select('id').eq('beleg_id', belegId).single();
    const je = await client.from('kostenposition_einheit')
      .select('betrag_cent').eq('kostenposition_id', p.data!.id);
    expect(je.data?.map((x) => x.betrag_cent).sort()).toEqual([4_000, 6_000]);
  });

  it('bestaetigt keinen Beleg zweimal', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, gut(), konten.a.token))).status).toBe(200);
    expect((await POST(...anfrage(belegId, gut(), konten.a.token))).status).toBe(409);
  });

  // Die Zusage, die ohne Transaktion traegt: schlaegt etwas fehl, bleibt kein
  // halb bestaetigter Beleg stehen.
  it('laesst bei einer unbekannten Kostenart nichts zurueck', async () => {
    const belegId = await neuerBeleg();
    const e = gut();
    e.positionen[0].kostenart_code = 'gibt-es-nicht';
    expect((await POST(...anfrage(belegId, e, konten.a.token))).status).toBe(422);

    const client = clients.a!;
    const p = await client.from('kostenposition').select('id').eq('beleg_id', belegId);
    expect(p.data).toEqual([]);
    const b = await client.from('beleg').select('vom_nutzer_geprueft').eq('id', belegId).single();
    expect(b.data!.vom_nutzer_geprueft).toBe(false);
  });

  it('laesst bei einer fremden Wohnung nichts zurueck', async () => {
    const belegId = await neuerBeleg();
    const e = gut();
    e.positionen[0].umlageschluessel = 'externe_abrechnung';
    // Eine Kennung, die es nicht gibt: die Elternpruefung weist ab.
    e.positionen[0].betraege_je_einheit = [
      { einheit_id: '00000000-0000-0000-0000-000000000000', betrag_cent: 10_000 },
    ];
    expect((await POST(...anfrage(belegId, e, konten.a.token))).status).toBe(500);

    const client = clients.a!;
    const p = await client.from('kostenposition').select('id').eq('beleg_id', belegId);
    expect(p.data).toEqual([]);
    const b = await client.from('beleg').select('vom_nutzer_geprueft').eq('id', belegId).single();
    expect(b.data!.vom_nutzer_geprueft).toBe(false);
  });
});

/* Die Bedingung `beleg_geprueft_hat_bruttobetrag` aus Migration 0013, seit
   0047 genau gefasst.

   **Sie war der Grund, aus dem die Uebernahme eines Mietvertrags nicht
   moeglich war.** `uebernimmVertrag` setzt beim Uebernehmen allein
   `vom_nutzer_geprueft = true`; ein Mietvertrag traegt aber keinen
   Rechnungsbetrag, weil `GepruefterMietvertrag` gar kein solches Feld hat.
   Die alte Bedingung verlangte ihn von jedem gepruefften Beleg und wies den
   Schreibvorgang ab -- also den Weg, auf dem aus einem Vertrag ein Haus und
   ein Mietverhaeltnis entsteht (ADR 0094, ADR 0117).

   Aufgefallen ist es erst am 2026-09-20, weil `uebernimmVertrag` nirgends
   gegen eine Datenbank laeuft. Diese drei Faelle halten die Bedingung fest:
   der erste waere vor 0047 rot gewesen. */
describe.runIf(laufen)('Wer einen Bruttobetrag braucht und wer nicht', () => {
  /** Ein Beleg mit Art, ohne Betrag, gleich als geprueft. */
  async function alsGeprueft(art: string | null) {
    return dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId,
      dokumentart: art, vom_nutzer_geprueft: true,
    }).select('id').single();
  }

  it('laesst einen Mietvertrag ohne Betrag geprueft sein', async () => {
    const { data, error } = await alsGeprueft('mietvertrag');
    expect(error).toBeNull();
    if (data) await dienst!.from('beleg').delete().eq('id', data.id);
  });

  it('laesst auch eine eigene Abrechnung ohne Betrag durch', async () => {
    const { data, error } = await alsGeprueft('eigene_abrechnung');
    expect(error).toBeNull();
    if (data) await dienst!.from('beleg').delete().eq('id', data.id);
  });

  /* Und die Strenge bleibt, wo sie hingehoert: eine Rechnung ohne Betrag ist
     unvollstaendig, und das war die Absicht von Migration 0013. */
  it('weist eine Rechnung ohne Betrag weiterhin ab', async () => {
    const { data, error } = await alsGeprueft('rechnung');
    expect(error).not.toBeNull();
    expect(error!.message).toContain('beleg_geprueft_hat_bruttobetrag');
    if (data) await dienst!.from('beleg').delete().eq('id', data.id);
  });

  /* Eine unbekannte Art bleibt ebenfalls streng: dann ist nicht zu sagen, ob
     der Beleg Geld traegt, und der alte Zustand ist der sichere. */
  it('weist eine unbekannte Art ohne Betrag ab', async () => {
    const { data, error } = await alsGeprueft(null);
    expect(error).not.toBeNull();
    if (data) await dienst!.from('beleg').delete().eq('id', data.id);
  });
});

describe.runIf(laufen)('Was die Route abweist', () => {
  it('ohne Token: 401', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, gut()))).status).toBe(401);
  });

  it('einen fremden Beleg: 404', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, gut(), konten.b.token))).status).toBe(404);
  });

  it('unvollstaendige Angaben: 422 mit Maengelliste', async () => {
    const belegId = await neuerBeleg();
    const antwort = await POST(...anfrage(belegId, { positionen: [] }, konten.a.token));
    expect(antwort.status).toBe(422);
    expect((await antwort.json()).maengel.length).toBeGreaterThan(0);
  });
});

// Issue #578 und ADR 0260, 2026-10-02: ein Beleg im Eingang nimmt beim
// Bestaetigen sein Objekt mit, und ein Bescheid ueber 0,00 Euro wird ohne
// Kostenzeile geprueft. Der Weg ohne Datenbank steht in
// tests/bestaetigen-eingang.test.ts; hier dieselben Zusagen gegen das Schema,
// mit seinen Pruefungen (`beleg_geprueft_hat_objekt`,
// `beleg_geprueft_hat_bruttobetrag`) und seinen Zugriffsregeln.
describe.runIf(laufen)('Ein Beleg aus dem Eingang', () => {
  async function imEingang(dokumentart: string | null = 'gebuehrenbescheid'): Promise<string> {
    const { data, error } = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: null, dokumentart,
    }).select('id').single();
    if (error) throw new Error(`Beleg im Eingang: ${error.message}`);
    return data.id;
  }

  it('sagt ohne Objekt zuerst, dass er im Eingang liegt, auch bei leeren Positionen', async () => {
    const belegId = await imEingang();
    const antwort = await POST(...anfrage(belegId, { bruttobetrag_cent: 100, positionen: [] }, konten.a.token));
    expect(antwort.status).toBe(404);
    expect((await antwort.json()).meldung).toContain('liegt noch im Eingang');
  });

  it('wird mit dem gewaehlten Objekt bestaetigt und ihm zugeordnet', async () => {
    const belegId = await imEingang();
    const antwort = await POST(...anfrage(belegId, { ...gut(), objekt_id: objektId }, konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).objekt_zugeordnet).toBe(objektId);
    const zeile = await dienst!.from('beleg').select('objekt_id, vom_nutzer_geprueft').eq('id', belegId).single();
    expect(zeile.data).toEqual({ objekt_id: objektId, vom_nutzer_geprueft: true });
    const positionen = await dienst!.from('kostenposition').select('objekt_id').eq('beleg_id', belegId);
    expect(positionen.data).toEqual([{ objekt_id: objektId }]);
  });

  it('nimmt kein fremdes Objekt an', async () => {
    const fremd = await dienst!.from('objekt').insert({
      benutzer_id: konten.b.id, bezeichnung: 'Fremd', strasse: 'Andere Str.', hausnummer: '2',
      plz: '12345', ort: 'Teststadt', heizungsart: 'zentral_gas',
    }).select('id').single();
    if (fremd.error) throw new Error(`Fremdes Objekt: ${fremd.error.message}`);
    const belegId = await imEingang();
    const antwort = await POST(...anfrage(belegId, { ...gut(), objekt_id: fremd.data.id }, konten.a.token));
    expect(antwort.status).toBe(404);
    const zeile = await dienst!.from('beleg').select('objekt_id').eq('id', belegId).single();
    expect(zeile.data?.objekt_id).toBeNull();
  });

  it('ein Bescheid ueber 0,00 Euro wird ohne Kostenzeile geprueft', async () => {
    const belegId = await imEingang('gebuehrenbescheid');
    const antwort = await POST(...anfrage(
      belegId, {
        lieferant: 'Stadt Teststadt', rechnungsdatum: '2025-01-15', bruttobetrag_cent: 0, positionen: [], objekt_id: objektId,
      }, konten.a.token,
    ));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).positionen).toBe(0);
    const zeile = await dienst!.from('beleg').select('vom_nutzer_geprueft, bruttobetrag_cent').eq('id', belegId).single();
    expect(zeile.data).toEqual({ vom_nutzer_geprueft: true, bruttobetrag_cent: 0 });
    const positionen = await dienst!.from('kostenposition').select('id').eq('beleg_id', belegId);
    expect(positionen.data).toEqual([]);
  });
});

// Der Hinweis auf eine doppelt erfasste Rechnung, seit ADR 0130.
//
// Die Regel selbst steht in lib/doppelerfassung.ts und ist dort mit achtzehn
// Faellen geprueft. Hier geht es um die Verdrahtung: kommt der Befund
// ueberhaupt am Ergebnis an, und haelt er wirklich nichts auf?
describe('Zwei Belege, die wie dieselbe Rechnung aussehen', () => {
  if (!laufen) {
    it.skip('uebersprungen: keine Zugangsdaten', () => {});
    return;
  }

  /* Jeder Fall bekommt seine eigene Rechnungsnummer und seinen eigenen
     Lieferanten. Die uebrigen Faelle dieser Datei bestaetigen ebenfalls
     Belege, alle am selben Haus und alle mit `gut()` -- ohne Trennung faende
     jeder Fall die Belege der anderen. Beim ersten Lauf war das genau der
     Befund: drei Treffer, wo einer erwartet wurde. Der Code hatte recht. */
  let lfd = 0;
  const eigen = () => {
    lfd += 1;
    return {
      ...gut(),
      lieferant: `Doppeltest ${kennung} ${lfd} GmbH`,
      rechnungsnummer: `DT-${kennung}-${lfd}`,
    };
  };

  /** Bestaetigt einen frischen Beleg mit den uebergebenen Angaben. */
  async function bestaetige(rumpf: BestaetigungEingang) {
    const belegId = await neuerBeleg();
    const antwort = await POST(...anfrage(belegId, rumpf, konten.a.token));
    return { belegId, antwort, koerper: await antwort.json() };
  }

  it('meldet nichts, solange nur einer da ist', async () => {
    const { antwort, koerper } = await bestaetige(eigen());
    expect(antwort.status).toBe(200);
    expect(koerper.doppelverdacht).toEqual([]);
  });

  it('meldet den ersten Beleg, wenn die Rechnungsnummer wiederkehrt', async () => {
    const meins = eigen();
    const erster = await bestaetige(meins);
    const zweiter = await bestaetige(meins);

    // **Bestaetigt ist bestaetigt.** Der Hinweis haelt nichts auf -- das ist
    // die Entscheidung vom 2026-09-19, Hinweis statt Sperre.
    expect(zweiter.antwort.status).toBe(200);
    expect(zweiter.koerper.positionen).toBe(1);

    const treffer = zweiter.koerper.doppelverdacht;
    expect(treffer).toHaveLength(1);
    expect(treffer[0]).toMatchObject({
      belegId: erster.belegId,
      grund: 'rechnungsnummer',
      bruttobetragCent: 11_900,
    });
  });

  it('meldet auch bei anderem Betrag — das ist der gefaehrliche Fall', async () => {
    // Die falsch getrennte mehrseitige Rechnung: gleiche Nummer, verschiedene
    // Summen, und der ueberlappende Teil zaehlt doppelt.
    const meins = eigen();
    const erster = await bestaetige(meins);
    const zweiter = await bestaetige({
      ...meins,
      bruttobetrag_cent: 4_200,
      positionen: [{ ...meins.positionen[0], betrag_cent: 4_200 }],
    });
    expect(zweiter.koerper.doppelverdacht.map((t: { belegId: string }) => t.belegId))
      .toEqual([erster.belegId]);
  });

  it('schweigt bei verschiedenen Rechnungsnummern', async () => {
    const meins = eigen();
    await bestaetige(meins);
    const zweiter = await bestaetige({ ...meins, rechnungsnummer: `${meins.rechnungsnummer}-anders` });
    expect(zweiter.koerper.doppelverdacht).toEqual([]);
  });

  it('greift ohne Nummer ueber Lieferant, Betrag und Datum', async () => {
    const meins = { ...eigen(), rechnungsnummer: null };
    const erster = await bestaetige(meins);
    const zweiter = await bestaetige(meins);
    expect(zweiter.koerper.doppelverdacht).toHaveLength(1);
    expect(zweiter.koerper.doppelverdacht[0]).toMatchObject({
      belegId: erster.belegId,
      grund: 'lieferant_betrag_datum',
    });
  });

  it('nennt, wann der andere Beleg hochgeladen wurde (#1109)', async () => {
    const meins = eigen();
    const erster = await bestaetige(meins);
    const zweiter = await bestaetige(meins);
    const { data } = await dienst!.from('beleg').select('erstellt_am').eq('id', erster.belegId).single();
    expect(Date.parse(zweiter.koerper.doppelverdacht[0].hochgeladenAm)).toBe(Date.parse(data!.erstellt_am));
  });

  it('schweigt bei derselben Datei: die eigene Kopie ist kein Verdacht (ADR 0365, Punkt 4; #1109)', async () => {
    // Zwei Exemplare derselben Datei mit derselben Nummer. Das zweite traegt
    // schon den Hinweis `dieselbe_datei`; ein Verdacht daneben waere derselbe
    // Hinweis noch einmal, gegen die eigene Kopie.
    const meins = eigen();
    const abdruck = createHash('sha256').update(`dieselbe-datei-${kennung}`).digest('hex');
    const erster = await neuerBeleg();
    const zweiter = await neuerBeleg();
    const { error } = await dienst!.from('beleg').update({ datei_sha256: abdruck }).in('id', [erster, zweiter]);
    if (error) throw new Error(`Fingerabdruck: ${error.message}`);

    await POST(...anfrage(erster, meins, konten.a.token));
    const antwort = await POST(...anfrage(zweiter, meins, konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).doppelverdacht).toEqual([]);
  });

  it('sieht keinen fremden Beleg an', async () => {
    // Die Abfrage laeuft unter den Zugriffsregeln des Nutzers. Ein Beleg von
    // B darf in A's Hinweis nicht auftauchen -- und umgekehrt waere es eine
    // Auskunft ueber fremden Bestand.
    const meins = eigen();
    const { data, error } = await dienst!.from('beleg').insert({
      benutzer_id: konten.b.id,
      lieferant: meins.lieferant,
      rechnungsnummer: meins.rechnungsnummer,
      rechnungsdatum: meins.rechnungsdatum,
      bruttobetrag_cent: meins.bruttobetrag_cent,
    }).select('id').single();
    if (error) throw new Error(`Fremder Beleg: ${error.message}`);

    const { koerper } = await bestaetige(meins);
    expect(koerper.doppelverdacht.map((t: { belegId: string }) => t.belegId))
      .not.toContain(data.id);
  });
});

// --- Den Schluessel einer Position aendern, ADR 0146 ------------------------
//
// Der Knopf dafuer steht seit jeher an zwei Stellen im Abrechnungslauf und tat
// bis zum 2026-09-20 nichts: es gab keine Route. Bedient wurde er nur vom
// Uebungsbestand; in der echten Stellung brach er ab.
//
// **Die Faelle laufen gegen eine Datenbank, und das ist Absicht.** Am
// 2026-09-20 hat sich gezeigt, was ein rein geprueffter Schreibweg verdeckt:
// `uebernimmVertrag` war fachlich richtig und scheiterte an zwei Bedingungen
// des Schemas, die niemand sah, weil die Funktion nirgends gegen eine
// Datenbank lief. Hier schreibt die Route in eine Spalte mit `not null` und
// einer Bedingung daneben -- derselbe Fall.

describe('Was an einer Positionsaenderung fehlt', () => {
  it('nimmt einen Schluessel', () => {
    expect(positionsmaengel({ umlageschluessel: 'personen' })).toEqual([]);
  });

  it('nimmt das Haekchen nach unten', () => {
    expect(positionsmaengel({ umlagefaehig: false })).toEqual([]);
  });

  it('weist einen erfundenen Schluessel ab', () => {
    expect(positionsmaengel({ umlageschluessel: 'nach_gefuehl' as never }).join(' '))
      .toContain('nach_gefuehl');
  });

  it('weist eine leere Aenderung ab', () => {
    expect(positionsmaengel({}).join(' ')).toContain('nichts zu ändern');
  });

  /* Wieder umlagefaehig heisst: waehlen. Seit Migration 0078 darf eine Zeile
     zwar ohne Schluessel dastehen (ADR 0254), aber nur, solange noch keiner
     festgelegt ist; ein zurueckgenommenes "nicht umlagefaehig" faellt nicht
     dorthin zurueck, sonst stuende ein leeres Feld da, das wie eine
     Entscheidung aussieht. */
  it('verlangt beim Haekchen nach oben einen Schluessel daneben', () => {
    expect(positionsmaengel({ umlagefaehig: true }).join(' ')).toContain('wählen Sie einen aus');
  });

  it('nimmt das Haekchen nach oben mit Schluessel', () => {
    expect(positionsmaengel({ umlagefaehig: true, umlageschluessel: 'einheiten' })).toEqual([]);
  });

  it('weist den Widerspruch in beide Richtungen ab', () => {
    expect(positionsmaengel({ umlagefaehig: false, umlageschluessel: 'personen' }).join(' '))
      .toContain('widerspricht sich');
    expect(positionsmaengel({ umlagefaehig: true, umlageschluessel: 'nicht_umlagefaehig' }).join(' '))
      .toContain('widerspricht sich');
  });
});

describe.runIf(laufen)('Der Schluessel einer Position laesst sich aendern', () => {
  /** Ein bestaetigter Beleg mit genau einer Position. Gibt deren Kennung. */
  async function neuePosition(schluessel = 'wohnflaeche'): Promise<string> {
    const belegId = await neuerBeleg();
    const e = gut();
    e.positionen[0].umlageschluessel = schluessel as never;
    if (schluessel === 'direktzuordnung') e.positionen[0].einheit_id = einheitId;
    const antwort = await POST(...anfrage(belegId, e, konten.a.token));
    if (antwort.status !== 200) throw new Error(`Beleg bestaetigen: ${antwort.status}`);
    const p = await clients.a!.from('kostenposition').select('id').eq('beleg_id', belegId).single();
    return p.data!.id;
  }

  function patch(positionId: string, rumpf: unknown, token?: string):
  [Request, { params: Promise<{ id: string }> }] {
    const kopf: Record<string, string> = { 'content-type': 'application/json' };
    if (token) kopf.Authorization = `Bearer ${token}`;
    return [
      new Request(`http://pruefung.invalid/api/kostenpositionen/${positionId}`, {
        method: 'PATCH', headers: kopf, body: JSON.stringify(rumpf),
      }),
      { params: Promise.resolve({ id: positionId }) },
    ];
  }

  it('setzt den Schluessel und gibt den neuen Stand zurueck', async () => {
    const id = await neuePosition();
    const antwort = await PATCH(...patch(id, { umlageschluessel: 'personen' }, konten.a.token));
    expect(antwort.status).toBe(200);
    const koerper = await antwort.json();
    expect(koerper.umlageschluessel).toBe('personen');
    expect(koerper.umlagefaehig).toBe(true);

    const zeile = await clients.a!.from('kostenposition').select('umlageschluessel').eq('id', id).single();
    expect(zeile.data!.umlageschluessel).toBe('personen');
  });

  it('setzt nicht umlagefaehig ueber das Haekchen', async () => {
    const id = await neuePosition();
    const antwort = await PATCH(...patch(id, { umlagefaehig: false }, konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).umlagefaehig).toBe(false);

    const zeile = await clients.a!.from('kostenposition').select('umlageschluessel').eq('id', id).single();
    expect(zeile.data!.umlageschluessel).toBe('nicht_umlagefaehig');
  });

  /* Die Bedingung `kp_direktzuordnung_hat_einheit` aus Migration 0001, seit 0126 `kp_einheit_nur_bei_direktzuordnung`: eine
     Wohnung steht nur bei `direktzuordnung`. Bliebe sie beim Wechsel stehen,
     wiese die Datenbank den Schreibvorgang ab -- und der Knopf waere wieder
     einer, der nichts tut. Genau die Art Fehler, die ein rein geprueffter
     Schreibweg nicht sieht. */
  it('raeumt die Wohnung weg, wenn die Direktzuordnung weicht', async () => {
    const id = await neuePosition('direktzuordnung');
    const antwort = await PATCH(...patch(id, { umlageschluessel: 'wohnflaeche' }, konten.a.token));
    expect(antwort.status).toBe(200);

    const zeile = await clients.a!.from('kostenposition')
      .select('umlageschluessel, einheit_id').eq('id', id).single();
    expect(zeile.data!.umlageschluessel).toBe('wohnflaeche');
    expect(zeile.data!.einheit_id).toBeNull();
  });

  it('ohne Token: 401', async () => {
    const id = await neuePosition();
    expect((await PATCH(...patch(id, { umlageschluessel: 'personen' }))).status).toBe(401);
  });

  /* Eine fremde Position ist von einer nicht vorhandenen nicht zu
     unterscheiden: die Abfrage laeuft unter den Zugriffsregeln des Nutzers. */
  it('eine fremde Position: 404', async () => {
    const id = await neuePosition();
    expect((await PATCH(...patch(id, { umlageschluessel: 'personen' }, konten.b.token))).status)
      .toBe(404);

    const zeile = await clients.a!.from('kostenposition').select('umlageschluessel').eq('id', id).single();
    expect(zeile.data!.umlageschluessel).toBe('wohnflaeche');
  });

  it('unvollstaendige Angaben: 422 mit Maengelliste', async () => {
    const id = await neuePosition();
    const antwort = await PATCH(...patch(id, { umlagefaehig: true }, konten.a.token));
    expect(antwort.status).toBe(422);
    expect((await antwort.json()).maengel.length).toBeGreaterThan(0);
  });
});

// --- Der Schluessel bei der Abrechnung, ADR 0254 -----------------------------
//
// Gegen die Datenbank, weil die Bedingungen aus Migration 0078 genau hier
// greifen: eine Zeile ohne Schluessel muss die Herkunft null tragen, eine mit
// Schluessel eine Herkunft, und ohne Schluessel keine Wohnung.

describe.runIf(laufen)('Der Schluessel ist beim Bestaetigen freiwillig', () => {
  /* Eine alte Abrechnung 2024 des Objekts: Gebaeudereinigung nach Personen.
     Ueber den Dienst angelegt, wie es die Uebernahme taete. */
  beforeAll(async () => {
    const arten = await dienst!.from('kostenart').select('id').is('benutzer_id', null)
      .eq('code', 'gebaeudereinigung').single();
    if (arten.error) throw new Error(`Kostenart: ${arten.error.message}`);
    const blatt = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, vom_nutzer_geprueft: true, bruttobetrag_cent: 0,
    }).select('id').single();
    if (blatt.error) throw new Error(`Blatt: ${blatt.error.message}`);
    const kopf = await dienst!.from('eigene_abrechnung').insert({
      benutzer_id: konten.a.id, beleg_id: blatt.data.id, objekt_id: objektId,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    }).select('id').single();
    if (kopf.error) throw new Error(`Alte Abrechnung: ${kopf.error.message}`);
    const zeile = await dienst!.from('eigene_abrechnung_position').insert({
      benutzer_id: konten.a.id, eigene_abrechnung_id: kopf.data.id,
      kostenart_text: 'Hausreinigung', schluessel_text: 'Personen', schluessel: 'personen',
    }).select('id').single();
    if (zeile.error) throw new Error(`Zeile: ${zeile.error.message}`);
    const zu = await dienst!.from('eigene_abrechnung_position_kostenart').insert({
      benutzer_id: konten.a.id, eigene_abrechnung_position_id: zeile.data.id, kostenart_id: arten.data.id,
    });
    if (zu.error) throw new Error(`Zuordnung: ${zu.error.message}`);
  });

  async function bestaetigt(schluessel: string | null): Promise<{ belegId: string; positionId: string }> {
    const belegId = await neuerBeleg();
    const e = gut();
    if (schluessel === null) delete (e.positionen[0] as { umlageschluessel?: unknown }).umlageschluessel;
    else e.positionen[0].umlageschluessel = schluessel as never;
    const antwort = await POST(...anfrage(belegId, e, konten.a.token));
    expect(antwort.status).toBe(200);
    const p = await clients.a!.from('kostenposition').select('id').eq('beleg_id', belegId).single();
    return { belegId, positionId: p.data!.id };
  }

  async function zeile(id: string) {
    const z = await clients.a!.from('kostenposition')
      .select('umlageschluessel, einheit_id, schluessel_herkunft, schluessel_durchgesehen_am').eq('id', id).single();
    expect(z.error).toBeNull();
    return z.data!;
  }

  it('bestaetigt eine Rechnung ohne Schluessel und speichert die Zeile ohne Herkunft', async () => {
    const { positionId } = await bestaetigt(null);
    expect(await zeile(positionId)).toMatchObject({
      umlageschluessel: null, einheit_id: null, schluessel_herkunft: null, schluessel_durchgesehen_am: null,
    });
  });

  it('fuehrt den Schluessel der alten Abrechnung als von dort, einen anderen als gewaehlt', async () => {
    const alt = await bestaetigt('personen');
    expect((await zeile(alt.positionId)).schluessel_herkunft).toBe('eigene_abrechnung');
    const anders = await bestaetigt('wohnflaeche');
    expect((await zeile(anders.positionId)).schluessel_herkunft).toBe('vermieter');
  });

  it('setzt den Schluessel einer Zeile ohne Schluessel nachtraeglich, als gewaehlt', async () => {
    const { positionId } = await bestaetigt(null);
    const antwort = await PATCH(...patchAnfrage(positionId, { umlageschluessel: 'einheiten' }));
    expect(antwort.status).toBe(200);
    expect(await zeile(positionId)).toMatchObject({ umlageschluessel: 'einheiten', schluessel_herkunft: 'vermieter' });
  });

  it('eine Direktzuordnung ohne Wohnung: 422; mit Wohnung des Objekts: gesetzt', async () => {
    const { positionId } = await bestaetigt(null);
    expect((await PATCH(...patchAnfrage(positionId, { umlageschluessel: 'direktzuordnung' }))).status).toBe(422);
    const antwort = await PATCH(...patchAnfrage(positionId, { umlageschluessel: 'direktzuordnung', einheit_id: einheitId }));
    expect(antwort.status).toBe(200);
    expect(await zeile(positionId)).toMatchObject({ umlageschluessel: 'direktzuordnung', einheit_id: einheitId });
  });

  it('die Durchsicht vermerkt die genannten Zeilen mit Schluessel und nennt die ohne', async () => {
    const alt = await bestaetigt('personen');
    const ohne = await bestaetigt(null);
    const antwort = await DURCHSICHT(...durchsicht({ position_ids: [alt.positionId, ohne.positionId] }));
    expect(antwort.status).toBe(200);
    const koerper = await antwort.json();
    expect(koerper.durchgesehen).toBe(1);
    expect(koerper.vermerkt).toEqual([alt.positionId]);
    expect(koerper.ohne_schluessel).toEqual([ohne.positionId]);
    const zuerst = (await zeile(alt.positionId)).schluessel_durchgesehen_am;
    expect(zuerst).not.toBeNull();
    expect((await zeile(ohne.positionId)).schluessel_durchgesehen_am).toBeNull();

    // Ein zweiter Aufruf vermerkt nichts und laesst den ersten Zeitpunkt stehen.
    const nochmal = await (await DURCHSICHT(...durchsicht({ position_ids: [alt.positionId] }))).json();
    expect(nochmal.durchgesehen).toBe(0);
    expect((await zeile(alt.positionId)).schluessel_durchgesehen_am).toBe(zuerst);
  });

  it('die Durchsicht mit einer Kennung, die keine ist: 422', async () => {
    expect((await DURCHSICHT(...durchsicht({ position_ids: ['keine-kennung'] }))).status).toBe(422);
  });

  it('ein leerer Schluessel wird als keiner gespeichert, nicht als Serverfehler', async () => {
    const { positionId } = await bestaetigt('');
    expect(await zeile(positionId)).toMatchObject({ umlageschluessel: null, schluessel_herkunft: null });
  });

  /* Durchsicht B1: externe Abrechnung ohne Betraege je Einheit verteilte
     nichts, und die ganze Zeile bliebe still beim Vermieter. */
  it('externe Abrechnung ohne Betraege je Einheit: 422, die Zeile bleibt ohne Schluessel', async () => {
    const { positionId } = await bestaetigt(null);
    const antwort = await PATCH(...patchAnfrage(positionId, { umlageschluessel: 'externe_abrechnung' }));
    expect(antwort.status).toBe(422);
    expect((await zeile(positionId)).umlageschluessel).toBeNull();
  });

  it('die Durchsicht mit einer fremden Zeile: 404, und nichts ist vermerkt', async () => {
    const alt = await bestaetigt('personen');
    const antwort = await DURCHSICHT(...durchsicht(
      { position_ids: [alt.positionId, '00000000-0000-0000-0000-000000000000'] },
    ));
    expect(antwort.status).toBe(404);
    expect((await zeile(alt.positionId)).schluessel_durchgesehen_am).toBeNull();
  });

  it('die Datenbank weist eine Zeile mit Schluessel ohne Herkunft ab', async () => {
    const { belegId, positionId } = await bestaetigt('wohnflaeche');
    const z = await dienst!.from('kostenposition').update({ schluessel_herkunft: null }).eq('id', positionId);
    expect(z.error).not.toBeNull();
    expect(belegId).not.toBe('');
  });

  function patchAnfrage(positionId: string, rumpf: unknown): [Request, { params: Promise<{ id: string }> }] {
    return [
      new Request(`http://pruefung.invalid/api/kostenpositionen/${positionId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${konten.a.token}` },
        body: JSON.stringify(rumpf),
      }),
      { params: Promise.resolve({ id: positionId }) },
    ];
  }

  function durchsicht(rumpf: unknown): [Request, { params: Promise<{ id: string }> }] {
    return [
      new Request(`http://pruefung.invalid/api/objekte/${objektId}/schluesseldurchsicht`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${konten.a.token}` },
        body: JSON.stringify(rumpf),
      }),
      { params: Promise.resolve({ id: objektId }) },
    ];
  }
});

// --- Die Antwort auf die Rueckfrage, ADR 0317 (#790) ------------------------
//
// Gegen die Datenbank, weil hier zwei Dinge zusammenkommen, die keine reine
// Funktion zeigt: die Spalte aus Migration 0100 mit ihren Bedingungen, und der
// Rueckweg ueber GET /api/belege, an dem der Fehler aus #790 lag.

describe.runIf(laufen)('Die Antwort auf die Rueckfrage liegt an der Kostenposition', () => {
  function mitRueckfrage(antworten: Array<string | null | undefined>, schluessel: string | null = 'wohnflaeche'): BestaetigungEingang {
    const codes = ['hauswart', 'abrechnungsdienst'];
    return {
      lieferant: 'Verwaltung der Gemeinschaft',
      rechnungsdatum: '2025-03-14',
      bruttobetrag_cent: 70_290,
      positionen: antworten.map((antwort, i) => ({
        kostenart_code: codes[i],
        betrag_cent: i === 0 ? 50_077 : 20_213,
        leistungszeitraum_von: '2024-01-01',
        leistungszeitraum_bis: '2024-12-31',
        ...(schluessel === null ? {} : { umlageschluessel: schluessel as never }),
        ...(antwort === undefined ? {} : { klaerung_antwort: antwort as never }),
      })),
    };
  }

  async function zeilen(belegId: string) {
    const z = await clients.a!.from('kostenposition')
      .select('id, umlageschluessel, klaerung_antwort').eq('beleg_id', belegId).order('betrag_cent', { ascending: false });
    expect(z.error).toBeNull();
    return z.data!;
  }

  function patchAnfrage(positionId: string, rumpf: unknown): [Request, { params: Promise<{ id: string }> }] {
    return [
      new Request(`http://pruefung.invalid/api/kostenpositionen/${positionId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${konten.a.token}` },
        body: JSON.stringify(rumpf),
      }),
      { params: Promise.resolve({ id: positionId }) },
    ];
  }

  it('ohne Antwort: 422 mit einem Grund je Zeile, und nichts ist geschrieben', async () => {
    const belegId = await neuerBeleg();
    const antwort = await POST(...anfrage(belegId, mitRueckfrage([undefined, '']), konten.a.token));
    expect(antwort.status).toBe(422);
    const koerper = await antwort.json();
    expect(koerper.code).toBe('angaben_unvollstaendig');
    // Der Satz steht an der Frage selbst und nennt keine Position (#1724).
    const offen = (koerper.maengel as string[]).filter((m) => m.startsWith('Beantworten Sie, ob'));
    expect(offen).toHaveLength(2);
    expect(offen[0]).toMatch(/Hauswart/);
    expect(offen[1]).toMatch(/Abrechnungsdienst/);
    expect(await zeilen(belegId)).toEqual([]);
    const b = await clients.a!.from('beleg').select('vom_nutzer_geprueft').eq('id', belegId).single();
    expect(b.data!.vom_nutzer_geprueft).toBe(false);
  });

  it('speichert beide Antworten an der Zeile, und GET /api/belege bringt sie zurueck', async () => {
    const belegId = await neuerBeleg();
    const e = mitRueckfrage(['umlagefaehig', 'nicht_umlagefaehig']);
    // Wie die Oberflaeche es schickt: bei „nicht umlagefaehig“ der wirksame Schluessel.
    e.positionen[1].umlageschluessel = 'nicht_umlagefaehig';
    expect((await POST(...anfrage(belegId, e, konten.a.token))).status).toBe(200);
    expect(await zeilen(belegId)).toMatchObject([
      { umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' },
      { umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' },
    ]);

    const liste = await BELEGE(new Request('http://pruefung.invalid/api/belege', {
      headers: { Authorization: `Bearer ${konten.a.token}` },
    }));
    expect(liste.status).toBe(200);
    const beleg = ((await liste.json()).belege as Array<{ id: string; positionen: Array<{ kostenart_code: string; klaerung_antwort: unknown }> }>)
      .find((x) => x.id === belegId)!;
    expect(Object.fromEntries(beleg.positionen.map((p) => [p.kostenart_code, p.klaerung_antwort]))).toEqual({
      hauswart: 'umlagefaehig',
      abrechnungsdienst: 'nicht_umlagefaehig',
    });
  });

  it('„nicht umlagefaehig“ ohne Schluessel setzt den Schluessel', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, mitRueckfrage(['nicht_umlagefaehig'], null), konten.a.token))).status)
      .toBe(200);
    expect(await zeilen(belegId)).toMatchObject([
      { umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' },
    ]);
  });

  it('„nicht umlagefaehig“ mit einem verteilenden Schluessel: 422', async () => {
    const belegId = await neuerBeleg();
    const antwort = await POST(...anfrage(belegId, mitRueckfrage(['nicht_umlagefaehig']), konten.a.token));
    expect(antwort.status).toBe(422);
    expect((await antwort.json()).maengel.join(' ')).toContain('nicht umlagefähig');
  });

  it('eine Antwort an einer Kostenart ohne Rueckfrage: 422', async () => {
    const belegId = await neuerBeleg();
    const e = gut();
    e.positionen[0].klaerung_antwort = 'umlagefaehig';
    const antwort = await POST(...anfrage(belegId, e, konten.a.token));
    expect(antwort.status).toBe(422);
    expect((await antwort.json()).maengel.join(' ')).toContain('keine Rückfrage');
  });

  it('eine Kostenart ohne Rueckfrage traegt keine Antwort', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, gut(), konten.a.token))).status).toBe(200);
    expect((await zeilen(belegId))[0].klaerung_antwort).toBeNull();
  });

  it('ein spaeterer Schluessel schreibt die Antwort mit', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, mitRueckfrage(['umlagefaehig']), konten.a.token))).status).toBe(200);
    const [{ id }] = await zeilen(belegId);

    expect((await PATCH(...patchAnfrage(id, { umlagefaehig: false }))).status).toBe(200);
    expect((await zeilen(belegId))[0]).toMatchObject({ umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' });

    expect((await PATCH(...patchAnfrage(id, { umlagefaehig: true, umlageschluessel: 'einheiten' }))).status).toBe(200);
    expect((await zeilen(belegId))[0]).toMatchObject({ umlageschluessel: 'einheiten', klaerung_antwort: 'umlagefaehig' });
  });

  it('die Datenbank weist „nicht umlagefaehig“ neben einem verteilenden Schluessel ab, auch neben keinem', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, mitRueckfrage(['umlagefaehig']), konten.a.token))).status).toBe(200);
    const [{ id }] = await zeilen(belegId);
    const verteilt = await dienst!.from('kostenposition').update({ klaerung_antwort: 'nicht_umlagefaehig' }).eq('id', id);
    expect(verteilt.error).not.toBeNull();
    const ohne = await dienst!.from('kostenposition')
      .update({ klaerung_antwort: 'nicht_umlagefaehig', umlageschluessel: null, schluessel_herkunft: null }).eq('id', id);
    expect(ohne.error).not.toBeNull();
    const fremd = await dienst!.from('kostenposition').update({ klaerung_antwort: 'vielleicht' }).eq('id', id);
    expect(fremd.error).not.toBeNull();
  });
});

// --- Direktzuordnung an mehrere Einheiten, ADR 0357 ---------------------------
//
// Was bestaetigt wird, steht in `kostenposition_anteil`, das Objekt merkt es
// sich je Kostenart (`umlagepraxis_anteil`), und die Liste bringt es zurueck.

describe.runIf(laufen)('Direktzuordnung mit Anteilen je Einheit', () => {
  function mitAnteilen(anteile: Array<{ einheit_id: string; anteil: number }>): BestaetigungEingang {
    const e = gut();
    e.bruttobetrag_cent = 2_374;
    e.nettobetrag_cent = null;
    e.positionen[0] = { ...e.positionen[0], betrag_cent: 2_374, umlageschluessel: 'direktzuordnung', anteile_je_einheit: anteile };
    return e;
  }

  function patch(positionId: string, rumpf: unknown): [Request, { params: Promise<{ id: string }> }] {
    return [
      new Request(`http://pruefung.invalid/api/kostenpositionen/${positionId}`, {
        method: 'PATCH', headers: { 'content-type': 'application/json', Authorization: `Bearer ${konten.a.token}` },
        body: JSON.stringify(rumpf),
      }),
      { params: Promise.resolve({ id: positionId }) },
    ];
  }

  it('schreibt die Anteile, keine Einheit an der Zeile, und merkt sie sich', async () => {
    const belegId = await neuerBeleg();
    const antwort = await POST(...anfrage(belegId, mitAnteilen([
      { einheit_id: einheitId, anteil: 3 }, { einheit_id: zweiteEinheitId, anteil: 2 },
    ]), konten.a.token));
    expect(antwort.status).toBe(200);

    const client = clients.a!;
    const p = await client.from('kostenposition').select('id, einheit_id, umlageschluessel').eq('beleg_id', belegId).single();
    expect(p.data).toMatchObject({ einheit_id: null, umlageschluessel: 'direktzuordnung' });
    const an = await client.from('kostenposition_anteil').select('einheit_id, anteil').eq('kostenposition_id', p.data!.id);
    expect(an.data!.map((x) => x.anteil).sort()).toEqual([2, 3]);

    const gemerkt = await client.from('umlagepraxis_anteil').select('einheit_id, anteil, herkunft').eq('objekt_id', objektId);
    expect(gemerkt.data!.map((x) => [x.einheit_id, x.anteil, x.herkunft]).sort())
      .toEqual([[einheitId, 3, 'hand'], [zweiteEinheitId, 2, 'hand']].sort());

    const liste = await BELEGE(new Request('http://pruefung.invalid/api/belege', {
      headers: { Authorization: `Bearer ${konten.a.token}` },
    }));
    const beleg = ((await liste.json()).belege as Array<{ id: string; positionen: Array<{ anteile_je_einheit?: unknown[] }> }>)
      .find((b) => b.id === belegId)!;
    expect(beleg.positionen[0].anteile_je_einheit).toHaveLength(2);
  });

  it('genau eine Einheit ueber 0 wird die Einheit der Zeile, ohne Anteile', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, mitAnteilen([
      { einheit_id: einheitId, anteil: 0 }, { einheit_id: zweiteEinheitId, anteil: 5 },
    ]), konten.a.token))).status).toBe(200);
    const client = clients.a!;
    const p = await client.from('kostenposition').select('id, einheit_id').eq('beleg_id', belegId).single();
    expect(p.data!.einheit_id).toBe(zweiteEinheitId);
    const an = await client.from('kostenposition_anteil').select('id').eq('kostenposition_id', p.data!.id);
    expect(an.data).toEqual([]);
  });

  it('eine Einheit eines anderen Objekts: 422, und nichts ist geschrieben', async () => {
    const anderes = await dienst!.from('objekt').insert({
      benutzer_id: konten.a.id, bezeichnung: 'Anderes', strasse: 'Teststr.', hausnummer: '2', plz: '12345', ort: 'Teststadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    const fremd = await dienst!.from('einheit').insert({
      benutzer_id: konten.a.id, objekt_id: anderes.data!.id, bezeichnung: 'DG', wohnflaeche_m2: 50,
    }).select('id').single();
    const belegId = await neuerBeleg();
    const antwort = await POST(...anfrage(belegId, mitAnteilen([
      { einheit_id: einheitId, anteil: 3 }, { einheit_id: fremd.data!.id, anteil: 2 },
    ]), konten.a.token));
    expect(antwort.status).toBe(422);
    const rumpf = await antwort.json();
    expect(rumpf.maengel_mit_kennung.map((m: { kennung: string }) => m.kennung)).toContain('anteil_einheit_fremd');
    const p = await clients.a!.from('kostenposition').select('id').eq('beleg_id', belegId);
    expect(p.data).toEqual([]);
  });

  it('ein anderer Schluessel nimmt die Anteile weg, die Direktzuordnung ohne neue Einheit behaelt sie', async () => {
    const belegId = await neuerBeleg();
    expect((await POST(...anfrage(belegId, mitAnteilen([
      { einheit_id: einheitId, anteil: 3 }, { einheit_id: zweiteEinheitId, anteil: 2 },
    ]), konten.a.token))).status).toBe(200);
    const client = clients.a!;
    const p = await client.from('kostenposition').select('id').eq('beleg_id', belegId).single();

    expect((await PATCH(...patch(p.data!.id, { umlageschluessel: 'direktzuordnung' }))).status).toBe(200);
    expect((await client.from('kostenposition_anteil').select('id').eq('kostenposition_id', p.data!.id)).data).toHaveLength(2);

    expect((await PATCH(...patch(p.data!.id, { umlageschluessel: 'wohnflaeche' }))).status).toBe(200);
    expect((await client.from('kostenposition_anteil').select('id').eq('kostenposition_id', p.data!.id)).data).toEqual([]);
  });
});
