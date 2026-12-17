// Die Abrechnung eines fremden Hauses (ADR 0391, Issues #942 und #918).
//
// Der Fall aus #942: ein Buendel Mieterabrechnungen eines Hauses, das nicht
// im Konto steht. Gemessen wird ohne Datenbank: die Regeln sind rein, und der
// Weg am Server laeuft gegen einen Nachbau des Clients, der mitschreibt.

import { describe, expect, it } from 'vitest';
import {
  anschriftPasstZu, brauchtBestaetigung, einheitenImZeitraum, erkanntesObjekt, imArchiv, mitArchivvermerk,
  ohneArchivvermerk,
} from '../lib/fremde-abrechnung.ts';
import type { Hauserkennung } from '../lib/anschrift.ts';
import type { MietverhaeltnisMitMietern } from '../lib/mietername.ts';
import {
  berichtigeAbrechnung, hausOhneKarte, legeAbrechnungInsArchiv, uebernimmAbrechnung,
} from '../lib/server/eigene-abrechnung.ts';
import { alsArchivierteAbrechnung, archivsatz } from '../lib/server/archiv.ts';
import { erkenneHaus } from '../lib/server/wiedererkennung.ts';
import { wegfallhinweise } from '../lib/server/pruefung.ts';
import type { Angemeldet } from '../lib/server/supabase.ts';
import type { GepruefteEigeneAbrechnung } from '../lib/beleg/pruefung.ts';

const HAUS_A = '00000000-0000-4000-8000-00000000000a';
const HAUS_B = '00000000-0000-4000-8000-00000000000b';
const KOPF = '00000000-0000-4000-8000-000000000c01';
const SEITE = '00000000-0000-4000-8000-000000000c02';

const haus = (id: string, strasse: string, hausnummer: string, plz = '12345', ort = 'Musterstadt') =>
  ({ id, strasse, hausnummer, plz, ort });
const BESTAND = [haus(HAUS_A, 'Musterweg', '12'), haus(HAUS_B, 'Beispielweg', '3')];
const gelesen = (strasse: string, hausnummer: string, plz = '12345', ort = 'Musterstadt') =>
  ({ strasse, hausnummer, plz, ort });

describe('Zu welchen Objekten die Anschrift passt (ADR 0391, Punkt 5)', () => {
  it('passt sicher und ohne Abweichung: genau dieses Objekt, und nur das erkennt die Liste', () => {
    const a = gelesen('Musterweg', '12');
    const e = erkenneHaus(a, BESTAND, 'Die Abrechnung');
    expect(anschriftPasstZu(a, e)).toEqual([HAUS_A]);
    expect(erkanntesObjekt(a, e)).toBe(HAUS_A);
  });

  it('der Fall aus #942: zu keinem Objekt, also keines erkannt und jede Wahl braucht die Bestaetigung', () => {
    const a = gelesen('Fremdstraße', '40', '99999', 'Anderswo');
    const e = erkenneHaus(a, BESTAND, 'Die Abrechnung');
    expect(anschriftPasstZu(a, e)).toEqual([]);
    expect(erkanntesObjekt(a, e)).toBeNull();
    expect(brauchtBestaetigung(anschriftPasstZu(a, e), HAUS_A)).toBe(true);
  });

  it('eine abweichende Postleitzahl ist keine passende Anschrift', () => {
    const a = gelesen('Musterweg', '12', '12399');
    const e = erkenneHaus(a, BESTAND, 'Die Abrechnung');
    expect(e.antwort).toBe('sicher');
    expect(anschriftPasstZu(a, e)).toEqual([]);
    expect(erkanntesObjekt(a, e)).toBeNull();
  });

  it('ohne gelesene Anschrift ist nichts zu vergleichen, und niemand fragt', () => {
    expect(anschriftPasstZu(null, null)).toBeNull();
    expect(brauchtBestaetigung(null, HAUS_A)).toBe(false);
  });

  it('passt sie auf mehrere gleich, zaehlt jedes, aber die Liste erkennt keines', () => {
    const mehrere: Hauserkennung = {
      antwort: 'mehrere', kandidat: null, kandidaten: [HAUS_A, HAUS_B], satz: '', abweichungen: [], bestaetigt: [],
      berichtigen: false, sonst: 'anderes_waehlen',
    } as unknown as Hauserkennung;
    const a = gelesen('Musterweg', '12');
    expect(anschriftPasstZu(a, mehrere)).toEqual([HAUS_A, HAUS_B]);
    expect(erkanntesObjekt(a, mehrere)).toBeNull();
    expect(brauchtBestaetigung([HAUS_A, HAUS_B], HAUS_B)).toBe(false);
  });
});

describe('Der Vermerk im Archiv (ADR 0391, Punkt 1)', () => {
  it('steht neben den anderen Antworten und geht beim Zurueckholen allein', () => {
    const vorher = { 'rueckfrage_haus|x': { antwort: 'keines', am: '2026-10-16T09:00:00Z', wert: null } };
    const mit = mitArchivvermerk(vorher, 'kein_objekt', '2026-10-16T10:00:00Z');
    expect(imArchiv(vorher)).toBe(false);
    expect(imArchiv(mit)).toBe(true);
    expect(mit['rueckfrage_haus|x']).toEqual({ antwort: 'keines', am: '2026-10-16T09:00:00Z' });
    expect(ohneArchivvermerk(mit)).toEqual({ 'rueckfrage_haus|x': { antwort: 'keines', am: '2026-10-16T09:00:00Z' } });
    expect(imArchiv(null)).toBe(false);
  });

  it('steht im Archiv als vom Vermieter, ohne Objekt, mit Anschrift und Mietern vom Blatt', () => {
    const g = {
      form: 'eigene_abrechnung', objektStrasse: 'Fremdstraße', objektHausnummer: '40', objektPlz: '99999',
      objektOrt: 'Anderswo', mieter: [{ vorname: 'Erika', nachname: 'Muster' }], erstelltAm: '2025-07-01', bis: '2024-12-31',
    } as unknown as GepruefteEigeneAbrechnung;
    const e = alsArchivierteAbrechnung(KOPF, g);
    expect(e).toMatchObject({
      beleg_id: KOPF, archiv: true, grund: 'von_ihnen_keinem_objekt', eingeordnet_von: 'vermieter',
      dokumentgruppe: 'betriebskostenabrechnung', objekt_id: null,
      anschrift: { strasse: 'Fremdstraße', hausnummer: '40', plz: '99999', ort: 'Anderswo' },
      empfaenger: ['Erika Muster'], datum: '2025-07-01',
    });
    expect(archivsatz('von_ihnen_keinem_objekt')).toBe('Von Ihnen archiviert: gehört zu keinem Ihrer Objekte.');
  });
});

describe('Wer eine Einheit im Zeitraum bewohnte (ADR 0391, Punkt 7)', () => {
  const einheiten = [
    { id: 'dg', objekt_id: HAUS_A, bezeichnung: 'DG' },
    { id: 'eg', objekt_id: HAUS_A, bezeichnung: 'EG' },
  ];
  const mv = (id: string, einheit: string, beginn: string, ende: string | null, vorname: string, nachname: string):
    MietverhaeltnisMitMietern => ({ id, einheit_id: einheit, beginn, ende, mieter: [{ vorname, nachname }] });
  // Haus A, DG: Vormieter bis Mai, Leerstand, Nachmieter ab August.
  const bestand = [
    mv('vor', 'dg', '2019-01-01', '2025-05-31', 'Vera', 'Vormieter'),
    mv('nach', 'dg', '2025-08-01', null, 'Nils', 'Nachmieter'),
  ];

  it('nennt bei der Abrechnung des Vormieters den Vormieter, nicht den heutigen', () => {
    const z = einheitenImZeitraum(einheiten, bestand, { von: '2025-03-01', bis: '2025-05-31' });
    expect(z[0]).toEqual({ einheit_id: 'dg', objekt_id: HAUS_A, lage: 'DG', mieter: ['Vera Vormieter'], stand: 'vermietet' });
  });

  it('nennt die Luecke zwischen zwei Mietverhaeltnissen Leerstand', () => {
    const z = einheitenImZeitraum(einheiten, bestand, { von: '2025-06-01', bis: '2025-07-31' });
    expect(z[0]).toMatchObject({ mieter: [], stand: 'leerstand' });
  });

  it('ohne Mietverhaeltnis nur die Lage, ohne Zeitraum keinen Mieter', () => {
    expect(einheitenImZeitraum(einheiten, bestand, { von: '2025-01-01', bis: '2025-12-31' })[1])
      .toEqual({ einheit_id: 'eg', objekt_id: HAUS_A, lage: 'EG', mieter: [], stand: 'ohne_mietverhaeltnis' });
    expect(einheitenImZeitraum(einheiten, bestand, { von: null, bis: null })[0])
      .toMatchObject({ mieter: [], stand: 'ohne_zeitraum' });
  });

  it('laufen zwei im Zeitraum, nimmt es den, den der Name vom Blatt trifft, sonst beide', () => {
    const jahr = { von: '2025-01-01', bis: '2025-12-31' };
    expect(einheitenImZeitraum(einheiten, bestand, jahr)[0].mieter).toEqual(['Vera Vormieter', 'Nils Nachmieter']);
    expect(einheitenImZeitraum(einheiten, bestand, jahr, [{ vorname: 'Nils', nachname: 'Nachmieter' }])[0].mieter)
      .toEqual(['Nils Nachmieter']);
  });
});

describe('Ohne Blick haelt eine fremde Anschrift das Objekt am Dokument an (ADR 0391)', () => {
  const blatt = { objektStrasse: 'Fremdstraße', objektHausnummer: '40', objektPlz: '99999', objektOrt: 'Anderswo' };
  it('fragt nach dem Objekt, statt die Abrechnung still dort zu lassen', () => {
    expect(hausOhneKarte(HAUS_A, blatt, BESTAND)).toEqual({ haus: HAUS_A, gruende: ['objekt_weicht_ab'] });
  });
  it('und laesst eine passende in Ruhe', () => {
    const passt = { objektStrasse: 'Musterweg', objektHausnummer: '12', objektPlz: '12345', objektOrt: 'Musterstadt' };
    expect(hausOhneKarte(HAUS_A, passt, BESTAND)).toEqual({ haus: HAUS_A, gruende: [] });
  });
});

describe('Der Wegfall ins Archiv nennt kein anderes Objekt (ADR 0391, Punkt 2)', () => {
  it('sagt „zu keinem Ihrer Objekte“, wenn die Abrechnung heute im Archiv liegt', () => {
    const [h] = wegfallhinweise(
      [{ beleg_id: KOPF, neues_objekt_id: null, kostenart_code: 'grundsteuer', gilt_ab_jahr: 2024, weggefallen_am: '2026-10-16T10:00:00Z' }],
      {
        praxisBis: new Map(), zuletztFestgehalten: null, blatt: new Map(), objektName: new Map(),
        kostenartName: new Map([['grundsteuer', 'Grundsteuer']]), imArchiv: new Set([KOPF]),
      },
    );
    expect(h.meldung).toContain('zu keinem Ihrer Objekte gehört');
  });
});

// --- Der Weg am Server, gegen einen Nachbau des Clients ----------------------

type Anfrage = { tabelle: string; art: string; filter: unknown[][]; daten?: unknown };

function nachbau(antwort: (a: Anfrage) => unknown) {
  const protokoll: Anfrage[] = [];
  const verschoben: [string, string][] = [];
  const client = {
    from(tabelle: string) {
      const a: Anfrage = { tabelle, art: 'select', filter: [] };
      const kette: Record<string, unknown> = {};
      const fertig = () => { protokoll.push(a); return { data: antwort(a) ?? null, error: null }; };
      kette.select = () => kette;
      for (const art of ['insert', 'update', 'delete', 'upsert']) {
        kette[art] = (daten?: unknown) => { a.art = art; a.daten = daten; return kette; };
      }
      for (const name of ['eq', 'neq', 'is', 'in', 'order', 'limit', 'lte', 'gte', 'not']) {
        kette[name] = (...args: unknown[]) => { a.filter.push([name, ...args]); return kette; };
      }
      kette.maybeSingle = async () => fertig();
      kette.single = async () => fertig();
      kette.then = (weiter: (x: unknown) => unknown, abbruch?: (x: unknown) => unknown) =>
        Promise.resolve().then(fertig).then(weiter, abbruch);
      return kette;
    },
    storage: {
      from: () => ({
        move: async (von: string, nach: string) => { verschoben.push([von, nach]); return { error: null }; },
      }),
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: 'a@example.invalid', token: '' } as unknown as Angemeldet;
  const geschrieben = () => protokoll.filter((a) => a.art !== 'select');
  return { angemeldet, protokoll, verschoben, geschrieben };
}

const hat = (a: Anfrage, ...filter: unknown[]) => a.filter.some((f) => JSON.stringify(f) === JSON.stringify(filter));

/** Eine uebernommene Abrechnung an Haus A, mit einer Seite und einer Praxiszeile aus ihr, gelesen mit fremder Anschrift. */
function bestand(ueber: { uebernommen?: boolean; archiv?: boolean } = {}) {
  const uebernommen = ueber.uebernommen ?? true;
  return (a: Anfrage): unknown => {
    switch (a.tabelle) {
      case 'beleg':
        // Das bedingte Schreiben der Antworten trifft seine Zeile (ADR 0419).
        if (a.art === 'update') return [{ id: KOPF }];
        if (a.art !== 'select') return null;
        if (hat(a, 'eq', 'teil_von', KOPF)) return [{ id: SEITE, datei_pfad: `nutzer-1/${HAUS_A}/${SEITE}.jpg` }];
        return {
          id: KOPF, teil_von: null, geltende_art: 'eigene_abrechnung', objekt_id: uebernommen ? HAUS_A : null,
          vom_nutzer_geprueft: uebernommen, automatisch_uebernommen_am: null,
          hinweis_antworten: ueber.archiv ? { abrechnung_archiv: { antwort: 'kein_objekt', am: '2026-10-15T10:00:00Z' } } : {},
          datei_pfad: `nutzer-1/${uebernommen ? HAUS_A : 'eingang'}/${KOPF}.pdf`,
        };
      case 'eigene_abrechnung':
        if (a.art !== 'select') return null;
        if (!hat(a, 'eq', 'beleg_id', KOPF)) return [];
        return uebernommen
          ? {
            id: 'ea-1', objekt_id: HAUS_A, einheit_id: null, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
            vorauszahlung_cent: null, saldo_cent: null,
          }
          : null;
      case 'umlagepraxis':
        return a.art === 'select'
          ? [{ id: 'praxis-1', kostenart_id: 'grundsteuer', gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', grundanteil_hundertstel: null }]
          : null;
      case 'beleg_extraktion':
        return [{
          id: 'lesung-1', vorschlag: {
            form: 'eigene_abrechnung', objektStrasse: 'Fremdstraße', objektHausnummer: '40', objektPlz: '99999', objektOrt: 'Anderswo',
          },
        }];
      case 'objekt':
        if (a.filter.length === 0) return BESTAND;
        return { id: HAUS_B };
      default:
        return a.art === 'select' ? [] : null;
    }
  };
}

describe('Ins Archiv, uebernommen oder nicht (ADR 0391, Punkte 1 und 2)', () => {
  /* Die Reihenfolge haelt jeden Zwischenstand als offene Abrechnung: Praxis,
     Haken zurueck, Zeile, Objekt und Dateien, zuletzt der Vermerk. */
  it('die Berichtigung „kein Objekt“ legt eine uebernommene ab, in einer Reihenfolge ohne falschen Zwischenstand', async () => {
    const n = nachbau(bestand());
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { objekt_id: null });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort).toMatchObject({ im_archiv: true, geaendert: ['objekt_id'], uebernahme: 'nicht_uebernommen', praxis_weggefallen: 1 });

    const schritte = n.geschrieben().map((a) => `${a.art} ${a.tabelle}`);
    expect(schritte.slice(0, 7)).toEqual([
      'insert umlagepraxis_wegfall', 'delete umlagepraxis',
      'update beleg', 'delete eigene_abrechnung',
      'update beleg', 'update beleg',
      'update beleg',
    ]);
    const [wegfall, , haken, , seite, kopfDatei, vermerk] = n.geschrieben();
    expect((wegfall.daten as { neues_objekt_id: unknown }[])[0].neues_objekt_id).toBeNull();
    // Erst der Haken, dann geht das Objekt: `beleg_geprueft_hat_objekt` haelt nie an.
    expect(haken.daten).toEqual({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: null });
    expect(seite.daten).toEqual({ objekt_id: null, datei_pfad: `nutzer-1/eingang/${SEITE}.jpg` });
    expect(kopfDatei.daten).toEqual({ objekt_id: null, datei_pfad: `nutzer-1/eingang/${KOPF}.pdf` });
    // Der Vermerk zuletzt: erst jetzt liegt sie im Archiv.
    expect(imArchiv((vermerk.daten as { hinweis_antworten: unknown }).hinweis_antworten)).toBe(true);
    expect(n.verschoben).toEqual([
      [`nutzer-1/${HAUS_A}/${SEITE}.jpg`, `nutzer-1/eingang/${SEITE}.jpg`],
      [`nutzer-1/${HAUS_A}/${KOPF}.pdf`, `nutzer-1/eingang/${KOPF}.pdf`],
    ]);
  });

  it('eine offene geht ohne Praxis, ohne Zeile und ohne Haken ins Archiv', async () => {
    const n = nachbau(bestand({ uebernommen: false }));
    const antwort = await legeAbrechnungInsArchiv(n.angemeldet, KOPF);
    if (!antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort).toEqual({
      ok: true, beleg_id: KOPF, im_archiv: true, war_uebernommen: false, praxis_weggefallen: 0, schon_im_archiv: false,
    });
    const schritte = n.geschrieben().map((a) => `${a.art} ${a.tabelle}`);
    // Seite und Kopf in den Eingang, dann der Vermerk; kein Haken zurueck, es gab keinen.
    expect(schritte).toEqual(['update beleg', 'update beleg', 'update beleg']);
    expect(imArchiv((n.geschrieben()[2].daten as { hinweis_antworten: unknown }).hinweis_antworten)).toBe(true);
  });

  it('ein zweiter Aufruf nach einem Abbruch holt nach und untertreibt nicht', async () => {
    // Der erste Aufruf liess die Praxis wegfallen, nahm Haken und Zeile, und
    // brach vor Dateien und Vermerk ab: eine offene Abrechnung unter Haus A.
    const vorher = bestand({ uebernommen: false });
    const n = nachbau((a) => {
      if (a.tabelle === 'beleg' && a.art === 'select' && !hat(a, 'eq', 'teil_von', KOPF)) {
        return { ...(vorher(a) as Record<string, unknown>), objekt_id: HAUS_A, datei_pfad: `nutzer-1/${HAUS_A}/${KOPF}.pdf` };
      }
      if (a.tabelle === 'umlagepraxis_wegfall' && a.art === 'select') return [{ id: 'wegfall-1' }, { id: 'wegfall-2' }];
      return vorher(a);
    });
    const antwort = await legeAbrechnungInsArchiv(n.angemeldet, KOPF);
    if (!antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort).toMatchObject({ war_uebernommen: true, praxis_weggefallen: 2, schon_im_archiv: false });
    expect(n.verschoben.map(([, nach]) => nach)).toEqual([`nutzer-1/eingang/${SEITE}.jpg`, `nutzer-1/eingang/${KOPF}.pdf`]);
  });

  it('ein Aufruf auf eine schon abgelegte aendert das Datum des Vermerks nicht', async () => {
    const n = nachbau(bestand({ uebernommen: false, archiv: true }));
    const antwort = await legeAbrechnungInsArchiv(n.angemeldet, KOPF);
    if (!antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.schon_im_archiv).toBe(true);
    expect(n.geschrieben().some((a) => JSON.stringify(a.daten ?? null).includes('abrechnung_archiv'))).toBe(false);
  });
});

describe('Ein anderes Objekt nur mit Bestaetigung (ADR 0391, Punkte 3 und 4)', () => {
  it('der Wechsel zu einem Objekt, zu dem die Anschrift nicht passt, wird ohne Bestaetigung abgewiesen', async () => {
    const n = nachbau(bestand());
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { objekt_id: HAUS_B });
    expect(antwort).toMatchObject({ ok: false, code: 'anschrift_weicht_ab', kennung: 'objekt_trotz_anschrift', feld: 'objekt_trotz_anschrift' });
    expect(n.geschrieben()).toEqual([]);
    expect(n.verschoben).toEqual([]);
  });

  it('mit Bestaetigung geht er durch', async () => {
    const n = nachbau(bestand());
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { objekt_id: HAUS_B, objekt_trotz_anschrift: true });
    expect('ok' in antwort && antwort.ok).toBe(true);
  });
});

describe('Die Uebernahme mit Karte (ADR 0391, Punkte 3 und 4)', () => {
  const eingabe = {
    objekt_id: HAUS_A, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', positionen: [], angesehen: true,
  };

  it('weist ein Objekt ab, zu dem die Anschrift nicht passt, bevor etwas entsteht', async () => {
    const n = nachbau(bestand({ uebernommen: false }));
    const antwort = await uebernimmAbrechnung(n.angemeldet, KOPF, eingabe);
    expect(antwort).toMatchObject({ ok: false, code: 'anschrift_weicht_ab', kennung: 'objekt_trotz_anschrift' });
    expect(n.geschrieben()).toEqual([]);
  });

  it('weist eine Abrechnung im Archiv ab', async () => {
    const n = nachbau(bestand({ uebernommen: false, archiv: true }));
    const antwort = await uebernimmAbrechnung(n.angemeldet, KOPF, { ...eingabe, objekt_trotz_anschrift: true });
    expect(antwort).toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'abrechnung_im_archiv' });
    expect(n.geschrieben()).toEqual([]);
  });
});
