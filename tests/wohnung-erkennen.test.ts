// Die eine Regel fuer die Wohnung (ADR 0294, Issue #740).
//
// Ohne Datenbank: die Regel selbst (`erkenneWohnung`), und dass jede Stelle,
// die wissen will, welche Einheit ein Dokument meint, sie fragt: der
// Mietvertrag (`zuordnungAusBestand`, `ohneBlickVertrag`,
// `vertragsrueckfragen`), die eigene Abrechnung (`waehleEinheit`, die
// Direktzuordnung, `dieselbeAbrechnung`), die Abloesung und der Messdienst.
// Was davon an der Datenbank haengt (`gleicheAbrechnungDa`, `imWeg`), steht
// unten als Probe am Quelltext.

import { describe, expect, it } from 'vitest';
import { erkenneWohnung, etageDerLage, etagePasstZurLage, type Wohnungssuche, type Wohnungszeile } from '@/lib/beleg/wiedererkennung';
import { erkenneEinheitDerAbrechnung, waehleEinheit } from '@/lib/eigene-abrechnung-zusammenfassung';
import { mitWohnungDesBlattes } from '@/lib/anteilsvorschlag';
import { messdienstvorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { schluesselFuerPraxis } from '@/lib/schluesselvorlage';
import {
  dieselbeAbrechnung, dieselbeWohnungGelesen, uebernimmAbrechnung, type AbrechnungUebernahmeeingabe,
} from '@/lib/server/eigene-abrechnung';
import { ladeAbgeloeste } from '@/lib/server/abgeloest';
import type { Angemeldet } from '@/lib/server/supabase';
import { zuordnungAusBestand } from '@/lib/server/wiedererkennung';
import { einheitHaeltAn, felderNachAntworten, vertragsrueckfragen, type Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import { antwortmangel, wohnungsantwortDeckt } from '@/lib/rueckfragen';
import type { Hinweisantworten } from '@/lib/beleg/hinweisantworten';
import { ohneBlickVertrag, type Uebernahmeeingabe } from '@/lib/server/uebernahme';
import type { Einheit, Objekt } from '@/lib/vertrag';

const VERTRAG: Wohnungssuche = { zweck: 'anlegen', wer: 'Der Vertrag', wo: 'Im Vertrag' };
const ABRECHNUNG: Wohnungssuche = { zweck: 'zuordnen', wer: 'Die Abrechnung', wo: 'Auf der Abrechnung' };

const MD_KOPF: Belegkopf = {
  objekt_id: 'h', lieferant: 'Messdienst GmbH', rechnungsnummer: null, rechnungsdatum: '2025-04-01',
  zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
};

type Filter = unknown[];
type Anfrage = { tabelle: string; art: string; filter: Filter[] };

/**
 * Ein Nachbau des Clients wie in tests/abrechnung-nutzungszeitraum.test.ts:
 * jede Anfrage wird mitgeschrieben, gelesen wird, was `lies` je Tabelle und
 * Filter sagt, Schreiben gelingt.
 */
function datenbankFuerAbrechnung(lies: (tabelle: string, filter: Filter[]) => unknown) {
  const protokoll: Anfrage[] = [];
  const client = {
    from(tabelle: string) {
      const a: Anfrage = { tabelle, art: 'select', filter: [] };
      const kette: Record<string, unknown> = {};
      const fertig = () => {
        protokoll.push(a);
        if (a.art === 'insert') return { data: { id: 'ea-neu' }, error: null };
        if (a.art !== 'select') return { data: null, error: null };
        return { data: lies(tabelle, a.filter), error: null };
      };
      kette.select = () => kette;
      for (const art of ['insert', 'update', 'delete', 'upsert']) kette[art] = () => { a.art = art; return kette; };
      for (const name of ['eq', 'neq', 'is', 'in', 'not', 'order', 'limit', 'lte', 'gte', 'or']) {
        kette[name] = (...args: unknown[]) => { a.filter.push([name, ...args]); return kette; };
      }
      kette.maybeSingle = async () => fertig();
      kette.single = async () => fertig();
      kette.then = (weiter: (x: unknown) => unknown, abbruch?: (x: unknown) => unknown) =>
        Promise.resolve().then(fertig).then(weiter, abbruch);
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, geschrieben: () => protokoll.filter((a) => a.art !== 'select') };
}

/** Ein lesender Nachbau, der die Filter selbst anwendet, wie in tests/abgeloest.test.ts. */
function lesendeDatenbank(tabellen: Record<string, Record<string, unknown>[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Record<string, unknown>) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: zeilen, error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

const w = (id: string, bezeichnung: string, etage: string | null = null, vermietet = true): Wohnungszeile =>
  ({ id, bezeichnung, etage, wird_vermietet: vermietet });

describe('Die eine Regel fuer die Wohnung', () => {
  it('nennt bei "Wohnung 3" gegen "1. OG links" die naechstliegende mit beiden Werten, statt neu anzulegen', () => {
    const e = erkenneWohnung({ bezeichnung: 'Wohnung 3' }, [w('og', '1. OG links')], VERTRAG);
    expect(e).toMatchObject({
      antwort: 'nicht_sicher', kandidat: 'og', kandidaten: [], sonst: 'neu_anlegen', berichtigen: false, bestaetigt: [],
      abweichungen: [{ feld: 'lage', gelesen: 'Wohnung 3', bestand: '1. OG links' }],
    });
    expect(e.satz).toBe('Im Vertrag steht „Wohnung 3“, im Bestand „1. OG links“. Ist das dieselbe Einheit?');
    // Auch beim Zuordnen: die beiden Lagen nennen keine Achse gemeinsam.
    expect(erkenneWohnung({ bezeichnung: 'Wohnung 3' }, [w('og', '1. OG links')], ABRECHNUNG))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: 'og', sonst: 'anderes_waehlen' });
  });

  it('erkennt sicher an der Bezeichnung und an der Lage, mit Grund', () => {
    const haus = [w('li', '1. OG li.'), w('re', '1. OG re.')];
    expect(erkenneWohnung({ bezeichnung: '1. Stock links' }, haus, VERTRAG)).toMatchObject({
      antwort: 'sicher', kandidat: 'li', abweichungen: [], bestaetigt: ['lage'],
      satz: 'Die Lage „1. Stock links“ passt zur vorhandenen Einheit „1. OG li.“.',
    });
    expect(erkenneWohnung({ bezeichnung: 'Laden' }, [w('laden', 'Laden'), w('eg', 'EG')], VERTRAG)).toMatchObject({
      antwort: 'sicher', kandidat: 'laden', satz: 'Der Vertrag nennt „Laden“, und so heißt die Einheit auch im Bestand.',
    });
  });

  it('nennt mehrere, wenn mehrere gleich nah liegen oder gleich heissen', () => {
    expect(erkenneWohnung({ bezeichnung: 'OG' }, [w('a', 'OG links'), w('b', 'OG rechts')], VERTRAG))
      .toMatchObject({ antwort: 'mehrere', kandidat: null, kandidaten: ['a', 'b'] });
    expect(erkenneWohnung({ bezeichnung: 'LADEN' }, [w('a', 'Laden'), w('b', 'laden')], ABRECHNUNG))
      .toMatchObject({ antwort: 'mehrere', kandidaten: ['a', 'b'] });
    // "UG" neben "UG links": keine Wahl, beide zur Wahl.
    expect(erkenneWohnung({ bezeichnung: 'Untergeschoss' }, [w('a', 'UG'), w('b', 'UG links')], VERTRAG))
      .toMatchObject({ antwort: 'mehrere', kandidaten: ['a', 'b'] });
  });

  /* Durchsicht zu #740: ein Trennzeichen zwischen Ziffern ist eine Grenze,
     und die Zeichen fuer Zeichen gleiche Bezeichnung geht vor. */
  it('haelt "2.1" und "21" auseinander und nimmt die genau gleiche Bezeichnung', () => {
    expect(erkenneWohnung({ bezeichnung: 'Whg 2.1' }, [w('21', 'Whg 21'), w('22', 'Whg 2.2')], VERTRAG).antwort).not.toBe('sicher');
    expect(erkenneWohnung({ bezeichnung: 'Whg 2.1' }, [w('21', 'Whg 21')], ABRECHNUNG).antwort).not.toBe('sicher');
    expect(erkenneWohnung({ bezeichnung: 'Whg 1-1' }, [w('11', 'Whg 11'), w('12', 'Whg 12')], ABRECHNUNG).antwort).not.toBe('sicher');
    expect(erkenneWohnung({ bezeichnung: 'Wohnung 11' }, [w('1.1', 'Wohnung 1.1'), w('11', 'Wohnung 11')], VERTRAG))
      .toMatchObject({ antwort: 'sicher', kandidat: '11' });
    expect(erkenneWohnung({ bezeichnung: 'Wohnung 1.1' }, [w('1.1', 'Wohnung 1.1'), w('11', 'Wohnung 11'), w('2.1', 'Wohnung 2.1')], VERTRAG))
      .toMatchObject({ antwort: 'sicher', kandidat: '1.1' });
    // Gleich bis auf die Schreibweise und genau so da: die genaue geht vor.
    expect(erkenneWohnung({ bezeichnung: 'Laden' }, [w('a', 'Laden'), w('b', 'laden')], ABRECHNUNG))
      .toMatchObject({ antwort: 'sicher', kandidat: 'a' });
    // Andere Trennzeichen zwischen Woertern bleiben gleich.
    expect(erkenneWohnung({ bezeichnung: 'DG-rechts' }, [w('a', 'dg rechts'), w('b', 'EG')], VERTRAG))
      .toMatchObject({ antwort: 'sicher', kandidat: 'a' });
  });

  /* Lasse, 2026-10-07: widerspricht die Lage eindeutig, ist die Einheit beim
     Anlegen keine Kandidatin; bleibt keine, ist "neu anlegen" der Vorschlag. */
  it('schlaegt beim Vertrag "neu anlegen" vor, wenn jede Einheit eindeutig widerspricht', () => {
    const eine = erkenneWohnung({ bezeichnung: 'EG links' }, [w('dg', 'DG')], VERTRAG);
    expect(eine).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, kandidaten: [], sonst: 'neu_anlegen' });
    expect(einheitHaeltAn(eine)).toBe(false);
    expect(erkenneWohnung({ bezeichnung: 'EG links' }, [w('dg', 'DG'), w('egr', 'EG rechts')], VERTRAG))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: null, kandidaten: [] });
    expect(erkenneWohnung({ bezeichnung: 'Whg. 3' }, [w('w4', 'Whg. 4')], VERTRAG))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
    // Offen bleibt, was nicht eindeutig widerspricht: Nummer gegen Lage,
    // zwei Arten der Nummer, eine Lage, die der Katalog nicht kennt.
    const offen = erkenneWohnung({ bezeichnung: 'Wohnung 3' }, [w('og', '1. OG links')], VERTRAG);
    expect(offen).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'og' });
    expect(einheitHaeltAn(offen)).toBe(true);
    expect(erkenneWohnung({ bezeichnung: 'WE 3' }, [w('w3', 'Whg. 3')], VERTRAG)).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'w3' });
    expect(erkenneWohnung({ bezeichnung: 'Laden' }, [w('dg', 'DG')], VERTRAG)).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'dg' });
    // Unter den uebrigen die naechste: die widersprechende scheidet aus.
    expect(erkenneWohnung({ bezeichnung: 'DG' }, [w('eg', 'EG'), w('dgm', 'DG mitte')], VERTRAG))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: 'dgm' });
  });

  it('nennt beim Zuordnen auch eine widersprechende Einheit, nie sicher', () => {
    const eine = erkenneWohnung({ bezeichnung: 'EG links' }, [w('dg', 'DG')], ABRECHNUNG);
    expect(eine).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'dg' });
    expect(eine.satz).toContain('Die Lagen widersprechen sich.');
    expect(erkenneWohnung({ bezeichnung: 'EG links' }, [w('a', 'DG'), w('b', '1. OG')], ABRECHNUNG))
      .toMatchObject({ antwort: 'mehrere', kandidaten: ['a', 'b'] });
  });

  it('schlaegt "neu anlegen" im Objekt ohne Einheit vor', () => {
    expect(erkenneWohnung({ bezeichnung: '1. OG links' }, [], VERTRAG)).toEqual({
      antwort: 'nicht_sicher', kandidat: null, kandidaten: [], satz: 'Im Objekt ist noch keine Einheit angelegt.',
      abweichungen: [], bestaetigt: [], berichtigen: false, sonst: 'neu_anlegen',
    });
    // Ohne gelesene Lage gibt es trotzdem einen Kandidaten, wo es Einheiten gibt.
    expect(erkenneWohnung({ bezeichnung: null }, [w('a', 'DG')], VERTRAG)).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'a' });
    expect(erkenneWohnung({ bezeichnung: '  ' }, [w('a', 'DG'), w('b', 'EG')], VERTRAG)).toMatchObject({ antwort: 'mehrere' });
  });

  /* Issue #685: der Messdienst schreibt seine Nutzernummer vor die Lage.
     Strikt gelesen ist "5-DG" das 5. Dachgeschoss. */
  it('liest eine Nutzernummer vor der Lage: beim Zuordnen sicher, beim Anlegen als Kandidat', () => {
    const haus = [w('dgr', 'DG, rechts'), w('dg', 'Dachgeschoss')];
    const z = erkenneWohnung({ bezeichnung: '5-DG rechts' }, haus, ABRECHNUNG);
    expect(z).toMatchObject({
      antwort: 'sicher', kandidat: 'dgr', abweichungen: [{ feld: 'lage', gelesen: '5-DG rechts', bestand: 'DG, rechts' }],
      satz: 'Die Lage „DG rechts“ hinter der Nummer „5“ passt zur vorhandenen Einheit „DG, rechts“.',
    });
    const v = erkenneWohnung({ bezeichnung: '5-DG rechts' }, haus, VERTRAG);
    expect(v).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'dgr' });
    expect(v.satz).toContain('Die Nummer „5“ davor ist vermutlich keine Lage.');
    // "1. OG" mit Punkt ist ein Geschoss und keine Nutzernummer.
    expect(erkenneWohnung({ bezeichnung: '1. OG links' }, [w('a', 'OG links')], ABRECHNUNG).antwort).not.toBe('sicher');
  });

  it('nimmt beim Zuordnen die einzige Einheit, der die Lage nicht widerspricht, mit Abweichung', () => {
    expect(erkenneWohnung({ bezeichnung: 'DG rechts' }, [w('dg', 'DG')], ABRECHNUNG)).toMatchObject({
      antwort: 'sicher', kandidat: 'dg', abweichungen: [{ feld: 'lage', gelesen: 'DG rechts', bestand: 'DG' }],
    });
    // Beim Anlegen ist sie nur der Kandidat: es kann die zweite Einheit sein.
    expect(erkenneWohnung({ bezeichnung: 'DG rechts' }, [w('dg', 'DG')], VERTRAG))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: 'dg' });
  });
});

// --- Der Mietvertrag ------------------------------------------------------------

function einheit(id: string, bezeichnung: string, etage: string | null = null): Einheit {
  return { id, bezeichnung, etage, mietverhaeltnisse: [] } as unknown as Einheit;
}
function haus(id: string, einheiten: Einheit[]): Objekt {
  return { id, bezeichnung: 'Musterweg 12', strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin', einheiten } as unknown as Objekt;
}
function felder(lage: string): Record<string, Vertragsfeld> {
  const werte: Record<string, string | null> = {
    objekt_strasse: 'Musterweg', objekt_hausnummer: '12', objekt_plz: '10115', objekt_ort: 'Berlin',
    einheit_bezeichnung: lage, einheit_etage: null, beginn: '2026-01-01', ende: null,
    mieter_vorname: 'Erika', mieter_nachname: 'Beispiel',
  };
  return Object.fromEntries(Object.entries(werte).map(([k, v]) => [k, { wert: v, sicherheit: 0.99, verankert: true, fundstelle: null }])) as unknown as Record<string, Vertragsfeld>;
}

describe('Der Mietvertrag fragt dieselbe Regel', () => {
  const MIT = [haus('h', [einheit('og', '1. OG links')])];

  it('liefert die Erkennung der Einheit neben dem Vorschlag, sicher genau mit Vorschlag', () => {
    const unsicher = zuordnungAusBestand(MIT, felder('Wohnung 3'), '2026-10-07');
    expect(unsicher.objekt).toMatchObject({ objekt_id: 'h' });
    expect(unsicher.einheit).toBeNull();
    expect(unsicher.einheit_erkennung).toMatchObject({
      antwort: 'nicht_sicher', kandidat: 'og', abweichungen: [{ feld: 'lage', gelesen: 'Wohnung 3', bestand: '1. OG links' }],
    });
    const sicher = zuordnungAusBestand(MIT, felder('1. OG li.'), '2026-10-07');
    expect(sicher.einheit).toMatchObject({ einheit_id: 'og', grund: 'lage' });
    expect(sicher.einheit_erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'og' });
    // Ohne Einheit im Objekt: "neu anlegen" ist der Vorschlag.
    const leer = zuordnungAusBestand([haus('h', [])], felder('Wohnung 3'), '2026-10-07');
    expect(leer.einheit_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, sonst: 'neu_anlegen' });
    expect(einheitHaeltAn(leer.einheit_erkennung)).toBe(false);
    expect(einheitHaeltAn(unsicher.einheit_erkennung)).toBe(true);
  });

  function eingabe(): Uebernahmeeingabe {
    return {
      angesehen: false, objekt_id: 'h', objekt: null, einheit_id: null,
      einheit: { bezeichnung: 'Wohnung 3' } as Uebernahmeeingabe['einheit'],
      mietverhaeltnis: {
        bezeichnung: 'Erika Beispiel', hauptmieter: { vorname: 'Erika', nachname: 'Beispiel' }, beginn: '2026-01-01', ende: null,
        kaltmiete_cent: 0, kaution_cent: 0,
      } as unknown as Uebernahmeeingabe['mietverhaeltnis'],
    };
  }

  it('legt ohne Pruefseite keine zweite Einheit an, wenn es eine naechstliegende gibt', () => {
    const z = zuordnungAusBestand(MIT, felder('Wohnung 3'), '2026-10-07');
    expect(ohneBlickVertrag(eingabe(), null, z)).toContain('Welche Einheit der Vertrag meint, ist nicht sicher erkannt.');
    const leer = zuordnungAusBestand([haus('h', [])], felder('Wohnung 3'), '2026-10-07');
    expect(ohneBlickVertrag(eingabe(), null, leer)).not.toContain('Welche Einheit der Vertrag meint, ist nicht sicher erkannt.');
  });

  it('schickt einen Vertrag mit unsicherer Einheit auf die Pruefseite statt in die Rueckfragen', () => {
    const z = zuordnungAusBestand(MIT, felder('Wohnung 3'), '2026-10-07');
    const r = vertragsrueckfragen({
      felder: felder('Wohnung 3'), mieter: [], objekte: MIT, haeuser: [{ objekt_id: 'h', name: 'Musterweg 12' }],
      zuordnung: z, tag: '2026-10-07', personen: [], kopfId: 'k', antworten: {},
      zurueckgeholt: false, mietanpassungen: 0, lesung: true,
    });
    expect(r.einheit_erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'og' });
    expect(r.stand.weg).toBe('pruefseite');
    expect(r.stand.gruende).toContain('Welche Einheit der Vertrag meint, ist nicht sicher erkannt.');
  });
});

// --- Die eigene Abrechnung ----------------------------------------------------------

describe('Die eigene Abrechnung fragt dieselbe Regel', () => {
  const einheiten = [
    { id: 'dgr', bezeichnung: 'DG, rechts', wird_vermietet: true, etage: null },
    { id: 'eg', bezeichnung: 'EG links', wird_vermietet: true, etage: null },
  ];

  it('waehlt nur, was die Regel sicher erkennt, und liefert die Erkennung dazu', () => {
    expect(waehleEinheit(einheiten, null, '5-DG rechts')?.id).toBe('dgr');
    expect(waehleEinheit(einheiten, null, 'Wohnung 3')).toBeNull();
    expect(erkenneEinheitDerAbrechnung(einheiten, 'Wohnung 3')).toMatchObject({ antwort: 'mehrere', sonst: 'anderes_waehlen' });
  });

  /* Die Direktzuordnung (ADR 0280, Punkt 6) an die Wohnung, die die Regel
     erkennt: `wohnungenDerBlaetter` reicht `waehleEinheit` weiter. */
  it('belegt die Direktzuordnung mit der erkannten Wohnung vor', () => {
    const wohnung = waehleEinheit(einheiten, null, '5-DG rechts')?.id ?? null;
    expect(schluesselFuerPraxis({ kostenartCodes: ['gartenpflege'], schluessel: 'direktzuordnung', schluesselText: null }, wohnung))
      .toEqual({ schluessel: 'direktzuordnung', einheitId: 'dgr' });
    // Und der Anteil der Wohnung (#784, `mitWohnungDesBlattes`) mit derselben Regel.
    const [mit] = mitWohnungDesBlattes(
      [{ beleg_id: 'b1', objekt_id: 'h', einheit_id: null, miteigentumsanteile_gesamt: '1000', miteigentumsanteil_einheit: '207' } as never],
      einheiten.map((e) => ({ ...e, objekt_id: 'h' })),
      new Map([['b1', '5-DG rechts']]),
    );
    expect(mit.einheit_id).toBe('dgr');
  });

  it('erkennt dieselbe Abrechnung als Scan und als PDF auch bei anders geschriebener Lage', () => {
    expect(dieselbeWohnungGelesen('Whg. 3, 1. OG', 'Wohnung 3, 1.OG')).toBe(true);
    expect(dieselbeWohnungGelesen(null, '  ')).toBe(true);
    // Was nur nicht widerspricht, ist nicht dieselbe Wohnung.
    expect(dieselbeWohnungGelesen('DG', 'DG rechts')).toBe(false);
    const scan = { bezeichnung: 'Whg. 3, 1. OG', vorauszahlungCent: 300_000, saldoCent: 140_344 };
    expect(dieselbeAbrechnung(scan, { ...scan, bezeichnung: 'Wohnung 3, 1.OG' })).toBe(true);
    expect(dieselbeAbrechnung(scan, { ...scan, bezeichnung: 'Wohnung 4, 1.OG' })).toBe(false);
  });

  /* Gegen einen Nachbau der Datenbank: dieselbe Abrechnung wird auch mit
     Karte und ohne gewaehlte Wohnung gesucht (bis #740 lief dann gar keine
     Pruefung). Eine vorhandene ohne Wohnung zaehlt ueber die Wohnung nur,
     wenn beide Blaetter eine Bezeichnung tragen; ist es auf beiden nur die
     einzige vermietete, zaehlen Ergebnis und Vorauszahlung (Durchsicht). */
  describe('gleicheAbrechnungDa bei der Uebernahme', () => {
    const lesung = (einheit: string | null, saldo: number) => ({
      form: 'eigene_abrechnung', istEigeneAbrechnung: true, ausgang: 'vollstaendig', fehlend: [],
      absender: 'Vermieter', objektStrasse: 'Uebungsweg', objektHausnummer: '1', objektPlz: '34117', objektOrt: 'Kassel',
      einheitBezeichnung: einheit, von: '2024-01-01', bis: '2024-12-31', nutzungVon: null, nutzungBis: null,
      erstelltAm: '2025-05-01', gesamtflaecheHundertstel: null, gesamtPersonenHundertstel: null, einheitenGesamt: null,
      bezugsgroesseEinheitHundertstel: null, vorauszahlungCent: 300_000, saldoCent: saldo, kostenarten: [],
      saldoprobe: null, befunde: [], konfidenz: 1,
    });
    function uebernahme(neu: { einheit: string | null; saldo: number }, alt: { einheit: string | null; saldo: number }) {
      return datenbankFuerAbrechnung((t, f) => {
        if (t === 'beleg') {
          if (f.some(([n, s, w]) => n === 'eq' && s === 'id' && w === 'alt-kopf')) return { original_dateiname: 'BKA 2024 Scan.pdf' };
          if (f.some(([n]) => n === 'or')) return [];
          return { id: 'neu-kopf', teil_von: null, seitenzahl: 1, geltende_art: 'eigene_abrechnung', objekt_id: 'h', vom_nutzer_geprueft: false, automatisch_uebernommen_am: null };
        }
        if (t === 'beleg_extraktion') {
          const vonAlt = f.some(([n, s, w]) => n === 'eq' && s === 'beleg_id' && w === 'alt-kopf');
          const l = vonAlt ? lesung(alt.einheit, alt.saldo) : lesung(neu.einheit, neu.saldo);
          return [{ id: 'ex', vorschlag: l, verankerung: {}, gelesen: null, rohantwort: null }];
        }
        if (t === 'eigene_abrechnung') {
          return [{
            id: 'ea-alt', beleg_id: 'alt-kopf', einheit_id: null, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
            nutzung_von: null, nutzung_bis: null, vorauszahlung_cent: 300_000, saldo_cent: alt.saldo,
          }];
        }
        if (t === 'einheit') {
          return [
            { id: 'w1', bezeichnung: 'Whg. 1, 1. OG', wird_vermietet: true, etage: null },
            { id: 'w2', bezeichnung: 'Whg. 2, 2. OG', wird_vermietet: false, etage: null },
          ];
        }
        return [];
      });
    }
    const eingang = {
      objekt_id: 'h', einheit_id: null, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
      positionen: [], angesehen: true, vorauszahlung_cent: 300_000,
    } as unknown as AbrechnungUebernahmeeingabe;

    it('weist dieselbe Abrechnung mit Karte und ohne gewaehlte Wohnung ab, auch anders geschrieben', async () => {
      const db = uebernahme({ einheit: 'Wohnung 1, 1.OG', saldo: 10_000 }, { einheit: 'Whg. 1, 1. OG', saldo: 20_000 });
      const antwort = await uebernimmAbrechnung(db.angemeldet, 'neu-kopf', { ...eingang, saldo_cent: 10_000 });
      expect(antwort.ok ? 'ok' : antwort.code).toBe('ueberschneidung');
      expect(db.geschrieben()).toEqual([]);
    });

    it('verlangt ohne Bezeichnung auf beiden Blaettern dasselbe Ergebnis', async () => {
      const anders = uebernahme({ einheit: null, saldo: 10_000 }, { einheit: null, saldo: 20_000 });
      const ok = await uebernimmAbrechnung(anders.angemeldet, 'neu-kopf', { ...eingang, saldo_cent: 10_000 });
      expect(ok.ok ? 'ok' : ok.code).not.toBe('ueberschneidung');
      expect(anders.geschrieben().some((a) => a.tabelle === 'eigene_abrechnung' && a.art === 'insert')).toBe(true);

      const gleich = uebernahme({ einheit: null, saldo: 10_000 }, { einheit: null, saldo: 10_000 });
      const ab = await uebernimmAbrechnung(gleich.angemeldet, 'neu-kopf', { ...eingang, saldo_cent: 10_000 });
      expect(ab.ok ? 'ok' : ab.code).toBe('ueberschneidung');
    });
  });
});

// --- Abloesung und Messdienst -----------------------------------------------------

describe('Abloesung und Messdienst fragen dieselbe Regel', () => {
  /* Die Abloesung nimmt die Wohnung nur aus der gelesenen Bezeichnung, streng
     (Durchsicht zu #740): sonst loeste die Abrechnung 2023 der vermieteten
     Einheit A die Abrechnung 2022 eines Vormieters in B ab, und die wuerde nie
     vorgelegt. */
  describe('ladeAbgeloeste', () => {
    const fall = (gelesen: string | null, einheiten: Record<string, unknown>[]) => ladeAbgeloeste(lesendeDatenbank({
      beleg: [
        { id: 'a2023', objekt_id: 'h', teil_von: null, geltende_art: 'eigene_abrechnung' },
        { id: 'x2022', objekt_id: 'h', teil_von: null, geltende_art: 'eigene_abrechnung' },
      ],
      eigene_abrechnung: [{ beleg_id: 'a2023', objekt_id: 'h', einheit_id: 'a', zeitraum_bis: '2023-12-31' }],
      einheit: einheiten,
      beleg_extraktion: [{ beleg_id: 'x2022', vorschlag: { form: 'eigene_abrechnung', bis: '2022-12-31', einheitBezeichnung: gelesen }, erstellt_am: '1' }],
    }));
    const zwei = [
      { id: 'a', objekt_id: 'h', bezeichnung: 'DG', wird_vermietet: true, etage: null },
      { id: 'b', objekt_id: 'h', bezeichnung: 'EG', wird_vermietet: false, etage: null },
    ];

    it('ohne Bezeichnung loest nichts ab, auch nicht ueber die einzige vermietete', async () => {
      expect(await fall(null, zwei)).toEqual(new Map());
    });
    it('"DG rechts" gegen die einzige Einheit "DG" loest nicht ab', async () => {
      expect(await fall('DG rechts', [zwei[0]])).toEqual(new Map());
    });
    it('dieselbe Lage anders geschrieben loest ab', async () => {
      expect(await fall('Dachgeschoss', zwei)).toEqual(new Map([['x2022', 2023]]));
    });
  });

  /* Durchsicht zu #740: zwei Nutzer verschiedener Lage, die beide bei der
     einzigen Einheit landen, werden nicht still zusammengezaehlt. */
  it('laesst zwei Nutzer verschiedener Lage bei derselben Einheit offen, mit Hinweis', () => {
    const v = messdienstvorbelegungAus(
      [
        { einheit: 'EG links', kostenart: 'Heizkosten', betragCent: 10_000, nutzungVon: null, nutzungBis: null, fundstelle: null },
        { einheit: 'EG rechts', kostenart: 'Heizkosten', betragCent: 20_000, nutzungVon: null, nutzungBis: null, fundstelle: null },
      ],
      MD_KOPF, { von: '2024-01-01', bis: '2024-12-31' },
      [{ id: 'eg', bezeichnung: 'EG', etage: null, wird_vermietet: true }],
    )!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([]);
    expect(v.zeilen[0].offen?.map((o) => o.bezeichnung)).toEqual(['EG links', 'EG rechts']);
    expect(v.zeilen[0].hinweise).toEqual([
      '„EG links“ und „EG rechts“ passen beide zur Einheit „EG“. Welche Zeile zu ihr gehört, ist nicht sicher; sie bleiben offen.',
    ]);
  });

  it('haelt einen Mieterwechsel derselben Lage mit zwei Nutzernummern je Zeitraum getrennt', () => {
    const v = messdienstvorbelegungAus(
      [
        { einheit: '5-DG rechts', kostenart: 'Heizkosten', betragCent: 10_000, nutzungVon: '2024-01-01', nutzungBis: '2024-06-30', fundstelle: null },
        { einheit: '7-DG rechts', kostenart: 'Heizkosten', betragCent: 20_000, nutzungVon: '2024-07-01', nutzungBis: '2024-12-31', fundstelle: null },
      ],
      MD_KOPF, { von: '2024-01-01', bis: '2024-12-31' },
      [{ id: 'dgr', bezeichnung: 'DG rechts', etage: null }, { id: 'dgl', bezeichnung: 'DG links', etage: null }],
    )!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([
      // Je Nutzer seine Nummer des Messdienstes (ADR 0340, Punkt 2).
      { einheit_id: 'dgr', betrag_cent: 10_000, nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30', bezeichnung: '5-DG rechts' },
      { einheit_id: 'dgr', betrag_cent: 20_000, nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31', bezeichnung: '7-DG rechts' },
    ]);
    expect(v.zeilen[0].offen).toEqual([]);
    expect(v.zeilen[0].hinweise).toEqual([]);
  });

  it('ordnet die Zeile "5-DG rechts" eines Messdienstes der Einheit "DG, rechts" zu', () => {
    const kopf = MD_KOPF;
    const v = messdienstvorbelegungAus(
      [{ einheit: '5-DG rechts', kostenart: 'Heizkosten', betragCent: 186_404, nutzungVon: null, nutzungBis: null, fundstelle: null }],
      kopf, { von: '2024-01-01', bis: '2024-12-31' },
      [{ id: 'dgr', bezeichnung: 'DG, rechts', etage: null }, { id: 'dg', bezeichnung: 'Dachgeschoss', etage: null }],
    );
    expect(v?.entwurf.positionen[0].betraege_je_einheit).toMatchObject([{ einheit_id: 'dgr', betrag_cent: 186_404 }]);
  });
});

// --- Die Frage nach derselben Wohnung, ADR 0351 (#912) ---------------------------

describe('Trifft die Lage auf eine Wohnung mit einem anderen Vertrag, fragt die Kurzabfrage', () => {
  function mitVertrag(id: string, bezeichnung: string, vorname: string, beginn: string): Einheit {
    return {
      ...einheit(id, bezeichnung),
      mietverhaeltnisse: [{
        id: `mv-${id}`, beginn, ende: null, beleg_id: null, hauptmieter: { vorname, nachname: 'Muster' }, mieter: [],
      }],
    } as unknown as Einheit;
  }
  const BESTAND = [haus('h', [mitVertrag('og', '1. OG links', 'Anna', '2019-05-01'), mitVertrag('dg', 'DG', 'Ben', '2020-02-01')])];
  const SCHLUESSEL = 'rueckfrage_wohnung|Wohnung 3|og';

  function fragen(antworten: Hinweisantworten = {}) {
    return vertragsrueckfragen({
      felder: felder('Wohnung 3'), mieter: [], objekte: BESTAND, haeuser: [{ objekt_id: 'h', name: 'Musterweg 12' }],
      zuordnung: zuordnungAusBestand(BESTAND, felder('Wohnung 3'), '2026-10-13'), tag: '2026-10-13', personen: [],
      kopfId: 'k', antworten, zurueckgeholt: false, mietanpassungen: 0, lesung: true,
    });
  }
  const antwort = (a: string, wert?: string) => ({ [SCHLUESSEL]: { antwort: a, am: '2026-10-13T10:00:00Z', ...(wert ? { wert } : {}) } });

  it('fragt nach der Wohnung mit dem Mieter und dem Beginn, statt die Pruefseite zu oeffnen', () => {
    const r = fragen();
    expect(r.stand.weg).toBe('fragen');
    expect(r.stand.gruende).not.toContain('Welche Einheit der Vertrag meint, ist nicht sicher erkannt.');
    const f = r.stand.rueckfragen.find((x) => x.art === 'rueckfrage_wohnung')!;
    expect(f).toMatchObject({
      schluessel: SCHLUESSEL, feld: 'einheit', antworten: ['ja', 'andere', 'neu'], antwort: null, zaehlt: true,
      wohnung: { einheit_id: 'og', name: '1. OG links', mieter: 'Anna Muster', beginn: '2019-05-01' },
      wohnungen: [{ einheit_id: 'dg', name: 'DG', mieter: 'Ben Muster', beginn: '2020-02-01' }],
    });
    expect(f.satz).toBe('Ist das dieselbe Einheit wie die von Anna Muster (Vertrag ab 01.05.2019)?');
  });

  it('nimmt bei Ja die gefragte Wohnung, und der fruehere Vertrag wird Vormieter, ohne Pruefseite (Frage 29)', () => {
    const r = fragen(antwort('ja'));
    expect(r.beantwortet).toBe(true);
    expect(r.einheit).toMatchObject({ einheit_id: 'og', grund: 'lage' });
    expect(r.einheit_erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'og' });
    expect(r.einheit?.zusammenlegung).toMatchObject({
      art: 'anhaengen', vorgaenger: { id: 'mv-og', ende_bisher: null, ende_neu: '2025-12-31', ende_vorlaeufig: true },
    });
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.stand.rueckfragen.find((x) => x.art === 'rueckfrage_wohnung')?.antwort?.antwort).toBe('ja');
  });

  it('legt bei Ja einen aelteren Vertrag vor der Grenze als frueheren ab, ohne Pruefseite (Frage 29)', () => {
    const alt = { ...felder('Wohnung 3'), beginn: { wert: '2015-03-01', sicherheit: 0.99, verankert: true, fundstelle: null } } as unknown as Record<string, Vertragsfeld>;
    const r = vertragsrueckfragen({
      felder: alt, mieter: [], objekte: BESTAND, haeuser: [{ objekt_id: 'h', name: 'Musterweg 12' }],
      zuordnung: zuordnungAusBestand(BESTAND, alt, '2026-10-13'), tag: '2026-10-13', personen: [],
      kopfId: 'k', antworten: antwort('ja'), zurueckgeholt: false, mietanpassungen: 0, lesung: true,
    });
    expect(r.einheit?.zusammenlegung).toMatchObject({ art: 'frueherer_vertrag', nachfolger_id: 'mv-og' });
    expect(r.stand.weg).toBe('ohne_pruefseite');
  });

  it('deckt mit Ja nur diese zwei Faelle: eine Ueberschneidung bleibt bei der Pruefseite', () => {
    expect(wohnungsantwortDeckt({ art: 'ueberschneidung' })).toBe(false);
    expect(wohnungsantwortDeckt({ art: 'anhaengen', ende_gekuerzt: true, vorgaenger: { ende_bisher: null, ende_vorlaeufig: true } })).toBe(false);
    expect(wohnungsantwortDeckt({ art: 'anhaengen', ende_gekuerzt: false, vorgaenger: { ende_bisher: '2026-06-30', ende_vorlaeufig: false } })).toBe(false);
    expect(wohnungsantwortDeckt({ art: 'anhaengen', ende_gekuerzt: false, vorgaenger: { ende_bisher: null, ende_vorlaeufig: true } })).toBe(true);
    expect(wohnungsantwortDeckt({ art: 'frueherer_vertrag' })).toBe(true);
    expect(wohnungsantwortDeckt(null)).toBe(false);
  });

  it('nimmt bei „andere“ die gewaehlte Wohnung, aber nur eine aus der Liste', () => {
    expect(fragen(antwort('andere', 'dg')).einheit).toMatchObject({ einheit_id: 'dg' });
    const f = fragen().stand.rueckfragen.find((x) => x.art === 'rueckfrage_wohnung')!;
    expect(antwortmangel(f, 'andere', 'dg')).toBeNull();
    expect(antwortmangel(f, 'andere', 'og')).toBe('Wählen Sie eine der angebotenen Einheiten.');
    expect(antwortmangel(f, 'andere', null)).toBe('Wählen Sie eine der angebotenen Einheiten.');
    expect(antwortmangel(f, 'ja', 'og')).toBe('Zu dieser Antwort gehört keine Angabe.');
    // Eine gespeicherte Wahl, die nicht mehr in der Liste steht, gilt nicht.
    expect(fragen(antwort('andere', 'weg')).stand.rueckfragen.find((x) => x.art === 'rueckfrage_wohnung')?.antwort).toBeNull();
  });

  it('legt bei „neu“ eine neue Wohnung an, und die Wohnung haelt die Uebernahme nicht mehr an', () => {
    const r = fragen(antwort('neu'));
    expect(r.einheit).toBeNull();
    expect(einheitHaeltAn(r.einheit_erkennung)).toBe(false);
    expect(r.stand.weg).not.toBe('pruefseite');
  });

  it('fragt nicht nach einer leeren Wohnung: dort bleibt es bei der Pruefseite (ADR 0351, Offene Punkte)', () => {
    const leer = [haus('h', [einheit('og', '1. OG links')])];
    const r = vertragsrueckfragen({
      felder: felder('Wohnung 3'), mieter: [], objekte: leer, haeuser: [{ objekt_id: 'h', name: 'Musterweg 12' }],
      zuordnung: zuordnungAusBestand(leer, felder('Wohnung 3'), '2026-10-13'), tag: '2026-10-13', personen: [],
      kopfId: 'k', antworten: {}, zurueckgeholt: false, mietanpassungen: 0, lesung: true,
    });
    expect(r.stand.weg).toBe('pruefseite');
  });
});

describe('Die Antwort gilt auch auf der Pruefseite (ADR 0351, Punkte 2 und 6)', () => {
  it('belegt das Feld mit der Antwort, nennt den gelesenen Wert daneben, und ein widersprechendes Stockwerk folgt der Antwort', () => {
    const gelesen = { ...felder('21. Geschoss'), einheit_etage: { wert: '21. Obergeschoss', sicherheit: 0.6, verankert: true, fundstelle: null } } as unknown as Record<string, Vertragsfeld>;
    const aus = felderNachAntworten(gelesen, new Map([['einheit_bezeichnung', '1 Geschoss']]));
    expect(aus.einheit_bezeichnung).toMatchObject({ wert: '1 Geschoss', sicherheit: null, verankert: true, aus_antwort: { gelesen: '21. Geschoss' } });
    // Sollwert aus #912 (Ablauf 20): „1. Obergeschoss“, nie „Erdgeschoss“ (#1150).
    expect(aus.einheit_etage).toMatchObject({ wert: '1. Obergeschoss', verankert: true, aus_antwort: { gelesen: '21. Obergeschoss' } });
    // Laesst sich aus der Antwort kein Geschoss als Etage schreiben (eine
    // Maisonette), bleibt das Stockwerk leer.
    expect(felderNachAntworten(gelesen, new Map([['einheit_bezeichnung', 'EG und 1. OG']])).einheit_etage).toMatchObject({ wert: null, aus_antwort: { gelesen: '21. Obergeschoss' } });
    // Ein Stockwerk, das zur Antwort passt, bleibt.
    const passt = { ...gelesen, einheit_etage: { wert: '1. Geschoss', sicherheit: 0.6, verankert: true, fundstelle: null } } as unknown as Record<string, Vertragsfeld>;
    expect(felderNachAntworten(passt, new Map([['einheit_bezeichnung', '1 Geschoss']])).einheit_etage?.wert).toBe('1. Geschoss');
    // Eine Antwort ohne Stockwerk laesst es stehen.
    expect(felderNachAntworten(gelesen, new Map([['einheit_bezeichnung', 'Wohnung 3']])).einheit_etage?.wert).toBe('21. Obergeschoss');
  });
});

// Durchsicht zu #1150, Befund 3: ersetzt wird nur bei echtem Widerspruch.
describe('Eine gelesene Etage, die zur Antwort passt, bleibt', () => {
  const mitEtage = (etage: string) => ({ ...felder('21. Geschoss'), einheit_etage: { wert: etage, sicherheit: 0.6, verankert: true, fundstelle: null } } as unknown as Record<string, Vertragsfeld>);

  it('bei einer der beiden Zaehlweisen eines gezaehlten Geschosses', () => {
    // Das Erdgeschoss als erstes Geschoss gezaehlt.
    expect(felderNachAntworten(mitEtage('Erdgeschoss'), new Map([['einheit_bezeichnung', '1. Geschoss']])).einheit_etage?.wert).toBe('Erdgeschoss');
    expect(felderNachAntworten(mitEtage('1. OG'), new Map([['einheit_bezeichnung', '2. Geschoss']])).einheit_etage?.wert).toBe('1. OG');
    // Ohne das Erdgeschoss gezaehlt.
    expect(felderNachAntworten(mitEtage('2. OG'), new Map([['einheit_bezeichnung', '2. Geschoss']])).einheit_etage?.wert).toBe('2. OG');
  });

  it('und wird nur ersetzt, wenn sie mit keiner passt (Fall aus #912)', () => {
    expect(felderNachAntworten(mitEtage('21. Obergeschoss'), new Map([['einheit_bezeichnung', '1 Geschoss']])).einheit_etage)
      .toMatchObject({ wert: '1. Obergeschoss', aus_antwort: { gelesen: '21. Obergeschoss' } });
    expect(felderNachAntworten(mitEtage('3. OG'), new Map([['einheit_bezeichnung', '2. Geschoss']])).einheit_etage?.wert).toBe('2. Obergeschoss');
    expect(etagePasstZurLage('1. Geschoss', 'Erdgeschoss')).toBe(true);
    expect(etagePasstZurLage('1 Geschoss', '21. Obergeschoss')).toBe(false);
    expect(etagePasstZurLage('Wohnung 3', 'EG')).toBeNull();
  });
});

describe('Die Etage aus einer Lage (ADR 0351, Punkt 6; #912, #1150)', () => {
  it('schreibt das Geschoss der Lage wie die Stammdaten, ein gezaehltes als Obergeschoss', () => {
    expect(etageDerLage('1 Geschoss')).toBe('1. Obergeschoss');
    expect(etageDerLage('1. Geschoss mitte')).toBe('1. Obergeschoss');
    expect(etageDerLage('2. OG links')).toBe('2. Obergeschoss');
    expect(etageDerLage('3. Stock')).toBe('3. Obergeschoss');
    expect(etageDerLage('EG rechts')).toBe('Erdgeschoss');
    expect(etageDerLage('DG')).toBe('Dachgeschoss');
    expect(etageDerLage('UG')).toBe('Untergeschoss');
  });

  it('gibt nichts, wo die Lage kein einzelnes Geschoss nennt', () => {
    expect(etageDerLage('Wohnung 3')).toBeNull();
    expect(etageDerLage('EG und 1. OG')).toBeNull();
    expect(etageDerLage('Mansarde')).toBeNull();
    expect(etageDerLage(null)).toBeNull();
  });
});

// --- Ein frueherer Vertrag als Frage (#913, #1150) --------------------------------
//
// Lasse am 2026-10-16: statt die Uebernahme mit `frueherer_vertrag` abzubrechen
// und die Pruefseite zu oeffnen, fragt die Kurzabfrage, ob es ein frueherer
// Vertrag dieser Wohnung ist.
describe('Ein frueherer Vertrag derselben Wohnung wird gefragt', () => {
  const MIT = [haus('h', [{
    ...einheit('og', '1. OG links'),
    mietverhaeltnisse: [{ id: 'mv-og', beginn: '2019-05-01', ende: null, beleg_id: null, hauptmieter: { vorname: 'Anna', nachname: 'Muster' }, mieter: [] }],
  } as unknown as Einheit])];
  const alt = { ...felder('1. OG links'), beginn: { wert: '2015-03-01', sicherheit: 0.99, verankert: true, fundstelle: null } } as unknown as Record<string, Vertragsfeld>;
  const SCHLUESSEL = 'rueckfrage_frueher|og/2019-05-01';

  function fragen(antworten: Hinweisantworten = {}) {
    return vertragsrueckfragen({
      felder: alt, mieter: [], objekte: MIT, haeuser: [{ objekt_id: 'h', name: 'Musterweg 12' }],
      zuordnung: zuordnungAusBestand(MIT, alt, '2026-10-16'), tag: '2026-10-16', personen: [],
      kopfId: 'k', antworten, zurueckgeholt: false, mietanpassungen: 0, lesung: true,
    });
  }
  const antwort = (a: string) => ({ [SCHLUESSEL]: { antwort: a, am: '2026-10-16T10:00:00Z' } });

  it('fragt statt der Pruefseite, mit der Wohnung und ihrem Nachfolger', () => {
    const r = fragen();
    expect(r.einheit?.zusammenlegung).toMatchObject({ art: 'frueherer_vertrag', nachfolger_id: 'mv-og' });
    expect(r.stand.weg).toBe('fragen');
    const f = r.stand.rueckfragen.find((x) => x.art === 'rueckfrage_frueher')!;
    expect(f).toMatchObject({
      schluessel: SCHLUESSEL, feld: 'einheit', antworten: ['ja', 'nein'], antwort: null, zaehlt: true, dokument_id: null,
      wohnung: { einheit_id: 'og', name: '1. OG links', mieter: 'Anna Muster', beginn: '2019-05-01' },
    });
    expect(f.satz).toBe('Ist das ein früherer Vertrag der Einheit „1. OG links“, vor dem von Anna Muster ab 01.05.2019?');
  });

  it('ist nach Ja ohne Pruefseite, nach Nein kommt die Pruefseite mit dem Grund', () => {
    expect(fragen(antwort('ja')).stand.weg).toBe('ohne_pruefseite');
    const nein = fragen(antwort('nein')).stand;
    expect(nein.weg).toBe('pruefseite');
    expect(nein.gruende).toEqual([
      'Nach Ihrer Antwort ist das kein früherer Vertrag dieser Einheit. Wählen Sie die Einheit auf der Prüfseite, oder ändern Sie Ihre Antwort.',
    ]);
  });
});
