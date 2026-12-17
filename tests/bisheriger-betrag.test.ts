// Ein Schreiben nennt einen anderen bisherigen Betrag, als das System kennt.
// ADR 0519, Issue #1718.
//
// Der Fall, ohne Personenbezug nachgebaut: ein Vertrag mit 190 € Vorauszahlung
// ab 01.04.2021 (Betriebs- und Heizkosten in einem Betrag). Ein Schreiben vom
// 27.01.2025 erhoeht zum 01.04.2025 die Kaltmiete von 900 auf 1.035 €, die
// Garage von 75 auf 85 €, und nennt die Vorauszahlung „bisher 235 €, kuenftig
// 235 €“.
//
// Lasses Entscheidungen vom 2026-11-17: gefragt wird nur, wenn mindestens zwei
// Antworten verschieden rechnen -- im Fall selbst (Schreiben im Januar,
// Abrechnung ab Januar) also nicht --, und eine mitvermietete Sache geht wie
// die Kaltmiete.
//
// Zuerst die reinen Regeln, dann der Weg durch den Server gegen einen Nachbau
// der Datenbank, der die Filter selbst anwendet und schreiben kann: gemessen
// wird, ob die Pruefung **angeschlossen** ist, und das Ergebnis kommt aus dem
// echten Rechenkern.

import { describe, expect, it } from 'vitest';
import {
  abweichungBeimUebernehmen, beantworteBisherigenBetrag as beantworte, belegterBetrag, bisherigerBetragFrage,
  type BisherigerBetrag, type Sachenstand, type Vorauszahlungsstand,
} from '@/lib/bisheriger-betrag';
import { stichtagsfrage } from '@/lib/betragsherkunft';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import { beantworteBisherigenBetrag } from '@/lib/server/bisheriger-betrag';
import { trageAnpassungEin } from '@/lib/server/mietanpassung';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

// --- Die reinen Regeln --------------------------------------------------------

const VERTRAG: Vorauszahlungsstand = { gueltig_ab: '2021-04-01', betriebskosten_cent: 19_000, heizkosten_cent: 0 };
const ERHOEHUNG: Vorauszahlungsstand = { gueltig_ab: '2025-04-01', betriebskosten_cent: 23_500, heizkosten_cent: 0 };
const REIHE = [VERTRAG, ERHOEHUNG];
const MV = { id: 'mv', beginn: '2021-04-01', ende: null };

function abweichung(teile: Partial<BisherigerBetrag> = {}): BisherigerBetrag {
  return {
    mietanpassung_id: 'ma', mietverhaeltnis_id: 'mv', beleg_id: 'schreiben',
    schreiben_datum: '2025-01-27', gilt_ab: '2025-04-01',
    laut_schreiben: { betriebskosten_cent: 23_500, heizkosten_cent: null },
    laut_system: { betriebskosten_cent: 19_000, heizkosten_cent: 0 },
    ...teile,
  };
}

const JAHR_2025 = { von: '2025-01-01', bis: '2025-12-31' };
const JAHR_2024 = { von: '2024-01-01', bis: '2024-12-31' };

describe('Beim Uebernehmen: merken, nicht fragen (ADR 0519, Punkt 1)', () => {
  const alt = { kaltmiete_cent: 90_000, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: null };

  it('merkt die Vorauszahlung laut System, wenn das Schreiben eine andere nennt', () => {
    const a = abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01', REIHE,
      [{ gueltig_ab: '2021-04-01', betrag_cent: 90_000 }, { gueltig_ab: '2025-04-01', betrag_cent: 103_500 }]);
    expect(a).toEqual({
      vorauszahlung: { betriebskosten_cent: 19_000, heizkosten_cent: 0 }, kaltmiete: null, sachen: [], kaltmiete_der_stufe: null,
    });
  });

  it('merkt nichts, wenn der bisherige Betrag laut Schreiben der gespeicherte ist', () => {
    const a = abweichungBeimUebernehmen({ ...alt, vorauszahlung_betriebskosten_cent: 19_000 }, '2025-01-27', '2025-04-01', REIHE, []);
    expect(a.vorauszahlung).toBeNull();
  });

  it('merkt nichts, wenn die bekannte Stufe erst im Monat des Schreibens beginnt', () => {
    // Dann ist das Schreiben aelter als die Stufe und sagt ueber sie nichts.
    const a = abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01',
      [{ ...VERTRAG, gueltig_ab: '2025-01-01' }, ERHOEHUNG], []);
    expect(a.vorauszahlung).toBeNull();
  });

  it('traegt eine andere bisherige Kaltmiete ab dem Monat des Schreibens ein (Punkt 5)', () => {
    const a = abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01', REIHE,
      [{ gueltig_ab: '2021-04-01', betrag_cent: 85_000 }, { gueltig_ab: '2025-04-01', betrag_cent: 103_500 }]);
    expect(a.kaltmiete).toEqual({ ab: '2025-01-01', betrag_cent: 90_000, vorher_cent: 85_000 });
    expect(a.kaltmiete_der_stufe).toEqual({ ab: '2025-01-01', betrag_cent: 90_000 });
  });

  describe('mitvermietete Sachen wie die Kaltmiete (Entscheidung 2 vom 2026-11-17)', () => {
    const KM = [{ id: 'km-1', gueltig_ab: '2021-04-01', betrag_cent: 90_000 }, { id: 'km-2', gueltig_ab: '2025-04-01', betrag_cent: 103_500 }];
    const stand = (teile: Partial<Sachenstand> = {}): Sachenstand => ({
      gelesen: [{ art_code: 'garage', alt_cent: 7_500 }],
      vorhanden: [{ id: 'garage-1', art_code: 'garage' }],
      betraege: [{ mietsache_id: 'garage-1', stufe_id: 'km-1', betrag_cent: 7_000 }, { mietsache_id: 'garage-1', stufe_id: 'km-2', betrag_cent: 8_500 }],
      ...teile,
    });

    it('die Garage laut Schreiben ab dem Monat des Schreibens, an einer Stufe mit der bisherigen Kaltmiete', () => {
      const a = abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01', REIHE, KM, stand());
      expect(a.kaltmiete).toBeNull();
      expect(a.sachen).toEqual([{ mietsache_id: 'garage-1', art_code: 'garage', ab: '2025-01-01', betrag_cent: 7_500, vorher_cent: 7_000 }]);
      expect(a.kaltmiete_der_stufe).toEqual({ ab: '2025-01-01', betrag_cent: 90_000 });
    });

    it('nichts, wenn der Betrag gleich ist, keiner bekannt ist oder die Art nicht eindeutig', () => {
      const gleich = stand({ gelesen: [{ art_code: 'garage', alt_cent: 7_000 }] });
      expect(abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01', REIHE, KM, gleich).sachen).toEqual([]);
      const unbekannt = stand({ betraege: [] });
      expect(abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01', REIHE, KM, unbekannt).sachen).toEqual([]);
      const zwei = stand({ vorhanden: [{ id: 'garage-1', art_code: 'garage' }, { id: 'garage-2', art_code: 'garage' }] });
      expect(abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01', REIHE, KM, zwei).sachen).toEqual([]);
      const ohne = stand({ gelesen: [{ art_code: 'garage', alt_cent: null }] });
      const a = abweichungBeimUebernehmen(alt, '2025-01-27', '2025-04-01', REIHE, KM, ohne);
      expect(a.sachen).toEqual([]);
      expect(a.kaltmiete_der_stufe).toBeNull();
    });
  });
});

const MAERZ = { schreiben_datum: '2025-03-10' };

describe('Die Frage der Abrechnung (ADR 0519, Punkte 2 und 3)', () => {
  it('fragt nicht, wenn das Schreiben im ersten Monat liegt: jede Antwort ergaebe dasselbe (Lasse, 2026-11-17)', () => {
    // Die Liste haette nur den Januar, und „davor“ rechnet fuer 2025 wie der Januar.
    expect(bisherigerBetragFrage(abweichung(), REIHE, MV, JAHR_2025)).toBeNull();
  });

  it('fragt die Abrechnung 2025 nach dem Beginn ihres Zeitraums, wenn das Schreiben spaeter liegt', () => {
    expect(bisherigerBetragFrage(abweichung(MAERZ), REIHE, MV, JAHR_2025)).toEqual({
      art: 'bisheriger_betrag_offen',
      mietverhaeltnis: 'mv',
      mietanpassung: 'ma',
      beleg_id: 'schreiben',
      frage: 'Das Schreiben vom 10.03.2025 nennt als bisherige Vorauszahlung 235,00 €, eingetragen sind 190,00 €. '
        + 'Galt sie schon vor dem 01.01.2025?',
      laut_schreiben: { betriebskosten_cent: 23_500, heizkosten_cent: 0 },
      laut_system: { betriebskosten_cent: 19_000, heizkosten_cent: 0 },
      schreiben_datum: '2025-03-10',
      stichtag: '2025-04-01',
      vor_dem: '2025-01-01',
      davor_moeglich: true,
      fruehestens: '2021-05-01',
      // Bis zum Datum des Schreibens galten die 235 € nachweislich: der Monat
      // des Schreibens ist der letzte, der in Frage kommt.
      monate: [
        { monat: '2025-01-01', name: 'Januar 2025' }, { monat: '2025-02-01', name: 'Februar 2025' },
        { monat: '2025-03-01', name: 'März 2025' },
      ],
      vorausgewaehlt: '2025-03-01',
    });
  });

  it('Ja: die Stufe beginnt am Anfang des Zeitraums, mit unbekanntem Stichtag davor', () => {
    const frage = bisherigerBetragFrage(abweichung(MAERZ), REIHE, MV, JAHR_2025)!;
    expect(beantworte(frage, { antwort: 'davor' })).toEqual({ gueltig_ab: '2025-01-01', gueltig_ab_fruehestens: '2021-05-01' });
  });

  it('Nein: nur ein Monat aus der Liste, nie einer nach dem Monat des Schreibens', () => {
    const frage = bisherigerBetragFrage(abweichung(MAERZ), REIHE, MV, JAHR_2025)!;
    expect(beantworte(frage, { antwort: 'ab', ab: '2025-02-01' })).toEqual({ gueltig_ab: '2025-02-01', gueltig_ab_fruehestens: null });
    expect(beantworte(frage, { antwort: 'ab', ab: '2025-04-01' })).toEqual({ mangel: 'monat' });
    expect(beantworte(frage, { antwort: 'ab', ab: '2024-12-01' })).toEqual({ mangel: 'monat' });
  });

  it('fragt, wenn die Liste ueber das Ende der Mietzeit reicht und zwei Ergebnisse bleiben', () => {
    // Ende im Januar: Januar mit 235 € oder Januar mit 190 € (Februar, Maerz).
    const frage = bisherigerBetragFrage(abweichung(MAERZ), REIHE, { ...MV, ende: '2025-01-31' }, JAHR_2025);
    expect(frage?.monate.map((m) => m.monat)).toEqual(['2025-01-01', '2025-02-01', '2025-03-01']);
  });

  it('fragt die Abrechnung 2024 mit den Monaten von ihrem Beginn bis zum Monat des Schreibens', () => {
    const frage = bisherigerBetragFrage(abweichung(), REIHE, MV, JAHR_2024)!;
    expect(frage.vor_dem).toBe('2024-01-01');
    expect(frage.monate.map((m) => m.monat)).toEqual([
      '2024-01-01', '2024-02-01', '2024-03-01', '2024-04-01', '2024-05-01', '2024-06-01', '2024-07-01',
      '2024-08-01', '2024-09-01', '2024-10-01', '2024-11-01', '2024-12-01', '2025-01-01',
    ]);
    expect(frage.vorausgewaehlt).toBe('2025-01-01');
  });

  it('fragt nie vor dem Monat nach dem Beginn der bekannten Stufe, und ohne „davor“, wenn sie im Zeitraum beginnt', () => {
    const frage = bisherigerBetragFrage(abweichung(), REIHE, MV, { von: '2021-01-01', bis: '2021-12-31' })!;
    expect(frage.vor_dem).toBe('2021-05-01');
    expect(frage.davor_moeglich).toBe(false);
    expect(frage.frage).toBe('Das Schreiben vom 27.01.2025 nennt als bisherige Vorauszahlung 235,00 €, '
      + 'eingetragen sind 190,00 €. Ab welchem Monat galt sie?');
    expect(beantworte(frage, { antwort: 'davor' })).toEqual({ mangel: 'davor' });
  });

  it('fragt nicht nach dem Stichtag, und nicht, wenn der Betrag schon eingetragen ist', () => {
    expect(bisherigerBetragFrage(abweichung(), REIHE, MV, { von: '2026-01-01', bis: '2026-12-31' })).toBeNull();
    const vonHand = [VERTRAG, { ...ERHOEHUNG, gueltig_ab: '2025-01-01' }, ERHOEHUNG];
    expect(bisherigerBetragFrage(abweichung(), vonHand, MV, JAHR_2025)).toBeNull();
    expect(bisherigerBetragFrage(abweichung(), vonHand, MV, JAHR_2024)).toBeNull();
  });

  it('Ja hinterlaesst eine Stufe mit unbekanntem Stichtag: 2024 fragt dann ADR 0236, 2025 nicht', () => {
    const stufe = { id: 'neu', gueltig_ab: '2025-01-01', gueltig_ab_fruehestens: '2021-05-01', betriebskosten_cent: 23_500, heizkosten_cent: 0 };
    const reihe = [{ id: 'v', gueltig_ab_fruehestens: null, ...VERTRAG }, stufe, { id: 'e', gueltig_ab_fruehestens: null, ...ERHOEHUNG }];
    expect(stichtagsfrage(stufe, reihe, MV, JAHR_2025)).toBeNull();
    expect(stichtagsfrage(stufe, reihe, MV, JAHR_2024)?.art).toBe('vorauszahlung_stichtag_offen');
    expect(bisherigerBetragFrage(abweichung(), reihe, MV, JAHR_2024)).toBeNull();
  });

  it('ein Schreiben im Maerz: die Liste reicht bis Maerz', () => {
    const frage = bisherigerBetragFrage(abweichung(MAERZ), REIHE, MV, JAHR_2025)!;
    expect(frage.monate.map((m) => m.name)).toEqual(['Januar 2025', 'Februar 2025', 'März 2025']);
    expect(frage.vorausgewaehlt).toBe('2025-03-01');
  });
});

describe('Ohne Frage: der Zeitraum beginnt nach dem Schreiben (ADR 0519, Punkt 4)', () => {
  it('rechnet ab dem Monat des Schreibens mit dem Betrag laut Schreiben, und sagt es', () => {
    const zeitraum = { von: '2025-02-01', bis: '2026-01-31' };
    expect(bisherigerBetragFrage(abweichung(), REIHE, MV, zeitraum)).toBeNull();
    expect(belegterBetrag(abweichung(), REIHE, MV, zeitraum)).toEqual({
      mietverhaeltnis_id: 'mv', gueltig_ab: '2025-01-01', betriebskosten_cent: 23_500, heizkosten_cent: 0,
      hinweis: {
        art: 'bisheriger_betrag_belegt',
        meldung: 'Das Schreiben vom 27.01.2025 nennt als bisherige Vorauszahlung 235,00 €, eingetragen sind 190,00 €. '
          + 'Ab Januar 2025 ist mit 235,00 € gerechnet.',
        beleg_id: 'schreiben', mietverhaeltnis: 'mv', ab: '2025-01-01', betriebskosten_cent: 23_500, heizkosten_cent: 0,
      },
    });
  });

  it('ein Schreiben aus dem Dezember fuer eine Erhoehung im Maerz: 2025 rechnet ab Januar ohne Frage', () => {
    const d = abweichung({ schreiben_datum: '2024-12-15', gilt_ab: '2025-03-01' });
    const reihe = [VERTRAG, { ...ERHOEHUNG, gueltig_ab: '2025-03-01' }];
    expect(bisherigerBetragFrage(d, reihe, MV, JAHR_2025)).toBeNull();
    expect(belegterBetrag(d, reihe, MV, JAHR_2025)?.gueltig_ab).toBe('2024-12-01');
  });

  it('das Schreiben im ersten Monat des Zeitraums: ab Januar 235 € ohne Frage, mit Hinweis (Lasse, 2026-11-17)', () => {
    expect(belegterBetrag(abweichung(), REIHE, MV, JAHR_2025)).toMatchObject({
      gueltig_ab: '2025-01-01', betriebskosten_cent: 23_500,
      hinweis: {
        art: 'bisheriger_betrag_belegt',
        meldung: 'Das Schreiben vom 27.01.2025 nennt als bisherige Vorauszahlung 235,00 €, eingetragen sind 190,00 €. '
          + 'Ab Januar 2025 ist mit 235,00 € gerechnet.',
      },
    });
  });

  it('nichts, solange die Abrechnung fragt, und nichts nach dem Stichtag', () => {
    expect(belegterBetrag(abweichung(MAERZ), REIHE, MV, JAHR_2025)).toBeNull();
    expect(belegterBetrag(abweichung(), REIHE, MV, { von: '2026-01-01', bis: '2026-12-31' })).toBeNull();
  });
});

// --- Durch den Server ------------------------------------------------------------

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet und schreiben kann. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  let laufend = 0;
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let art: 'lesen' | 'aendern' | 'entfernen' | 'angelegt' = 'lesen';
      let aenderung: Zeile = {};
      let angelegt: Zeile[] = [];
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      const fuehreAus = (): Zeile[] | null => {
        if (art === 'angelegt') return angelegt;
        if (art === 'aendern') { for (const z of zeilen) Object.assign(z, aenderung); return null; }
        if (art === 'entfernen') {
          for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
          return null;
        }
        return zeilen;
      };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        or: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        insert: (neu: Zeile | Zeile[]) => {
          // Wie die Datenbank: eine neue Anpassung gilt (Migration 0054).
          const vorgabe = tabelle === 'mietanpassung' ? { ausgang: 'gilt' } : {};
          angelegt = (Array.isArray(neu) ? neu : [neu]).map((z) => ({ id: `${tabelle}-${++laufend}`, ...vorgabe, ...z }));
          alle.push(...angelegt);
          art = 'angelegt';
          return kette;
        },
        upsert: (neu: Zeile | Zeile[]) => kette.insert && (kette.insert as (n: unknown) => unknown)(neu),
        update: (werte: Zeile) => { aenderung = werte; art = 'aendern'; return kette; },
        delete: () => { art = 'entfernen'; return kette; },
        maybeSingle: async () => ({ data: fuehreAus()?.[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: fuehreAus(), error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

/** Eine Wohnung, ein Mietverhaeltnis seit 01.04.2021, eine bestaetigte Rechnung fuer jedes Jahr. */
function bestand(teile: { kaltmiete?: number; wjMonat?: number } = {}): Record<string, Zeile[]> {
  const jahre = [2021, 2022, 2023, 2024, 2025, 2026];
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: teile.wjMonat ?? 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung' }],
    einheit: [{ id: 'eg', objekt_id: 'haus', bezeichnung: 'EG', wohnflaeche_m2: '80', miteigentumsanteil: null }],
    mietverhaeltnis: [{ id: 'mv', einheit_id: 'eg', beginn: '2021-04-01', ende: null, beleg_id: null }],
    kaltmiete_zeitraum: [{
      id: 'km-1', mietverhaeltnis_id: 'mv', gueltig_ab: '2021-04-01', gueltig_bis: null,
      betrag_cent: teile.kaltmiete ?? 90_000, sonstige_miete_cent: null, herkunft: 'vertrag', herkunft_am: null, gueltig_ab_fruehestens: null,
    }],
    vorauszahlung_zeitraum: [{
      id: 'vz-1', mietverhaeltnis_id: 'mv', gueltig_ab: '2021-04-01', gueltig_bis: null, gueltig_ab_fruehestens: null,
      betriebskosten_cent: 19_000, heizkosten_cent: 0, herkunft: 'vertrag', herkunft_am: null,
    }],
    mietanpassung: [],
    zahlung: vollstaendigGezahlt(['mv']),
    personenzahl_zeitraum: [{
      id: 'pz', mietverhaeltnis_id: 'mv', gueltig_ab: '2021-04-01', gueltig_bis: null, personen_hundertstel: 200, bestaetigt_bis: '2099-12-31',
    }],
    mietverhaeltnis_mieter: [],
    beleg: jahre.map((j) => ({
      id: `rechnung-${j}`, objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'rechnung',
      bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Stadt', rechnungsdatum: `${j}-06-30`,
      zahlungsdatum: `${j}-06-30`, bruttobetrag_cent: 1, automatisch_uebernommen_am: null, erstellt_am: String(j),
    })),
    kostenposition: jahre.map((j) => ({
      id: `p-${j}`, beleg_id: `rechnung-${j}`, objekt_id: 'haus', kostenart_id: 'grundsteuer', betrag_cent: 60_000,
      leistungszeitraum_von: `${j}-01-01`, leistungszeitraum_bis: `${j + 1}-01-31`, umlageschluessel: 'wohnflaeche',
      einheit_id: null, schluessel_herkunft: 'vermieter', schluessel_durchgesehen_am: null, umlage_bestaetigt_am: null,
    })),
    kostenposition_einheit: [],
    kostenart: [{ id: 'grundsteuer', code: 'grundsteuer', bezeichnung: 'Grundsteuer', benutzer_id: null, umlagefaehigkeit: 'ja', klaerungshinweis: null, rechtsgrundlage: null }],
    vorwegabzug: [],
  };
}

/** Das Schreiben vom 27.01.2025 uebernehmen, wie es die Uebernahme des Vertrags tut. */
async function uebernimmSchreiben(db: Angemeldet, schreibenDatum = '2025-01-27') {
  return trageAnpassungEin(db, {
    mietverhaeltnisId: 'mv',
    belegId: 'schreiben',
    brief: null,
    anlass: 'mieterhoehung',
    giltAb: '2025-04-01',
    schreibenDatum,
    neu: { kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 0 },
    alt: { kaltmiete_cent: 90_000, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: null },
    zustimmung: 'nicht_noetig',
    bisher: { kaltmiete_cent: 90_000, vorauszahlung_betriebskosten_cent: 19_000, vorauszahlung_heizkosten_cent: 0 },
    bisherigenBetragHalten: true,
  });
}

const stufen = (b: Record<string, Zeile[]>, tabelle: string, spalte: string) => b[tabelle]
  .filter((z) => z.mietverhaeltnis_id === 'mv')
  .sort((x, y) => String(x.gueltig_ab).localeCompare(String(y.gueltig_ab)))
  .map((z) => [z.gueltig_ab, z[spalte]]);

async function vorauszahlung2025(db: Angemeldet, jahr = 2025) {
  const befund = await ladeUndRechne(db, 'haus', jahr);
  if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
  return { befund, cent: befund.abrechnung.jeMietverhaeltnis[0].vorauszahlungBetriebskostenCent };
}

describe('Der Fall durch den Server (Issue #1718)', () => {
  it('nach der Uebernahme: keine Stufe vor dem 01.04.2025, aber die Abweichung gemerkt', async () => {
    const b = bestand();
    const db = datenbank(b);
    const eingetragen = await uebernimmSchreiben(db);
    expect(eingetragen).toEqual({ ok: true, mietanpassung_id: expect.any(String) });
    expect(stufen(b, 'vorauszahlung_zeitraum', 'betriebskosten_cent')).toEqual([['2021-04-01', 19_000], ['2025-04-01', 23_500]]);
    expect(stufen(b, 'kaltmiete_zeitraum', 'betrag_cent')).toEqual([['2021-04-01', 90_000], ['2025-04-01', 103_500]]);
    expect(b.mietanpassung[0]).toMatchObject({
      schreiben_datum: '2025-01-27', gilt_ab: '2025-04-01', vorauszahlung_betriebskosten_alt_cent: 23_500,
      vorauszahlung_betriebskosten_bisher_cent: 19_000, vorauszahlung_heizkosten_bisher_cent: 0,
    });
  });

  it('Lasses Testfall: die Abrechnung 2025 fragt nicht und rechnet Januar bis Maerz mit 235 €, mit Hinweis', async () => {
    const b = bestand();
    const db = datenbank(b);
    await uebernimmSchreiben(db);
    const { befund, cent } = await vorauszahlung2025(db);
    expect(cent).toBe(12 * 23_500);
    expect(befund.hinweise_abrechnung?.find((h) => h.art === 'bisheriger_betrag_belegt')).toMatchObject({ ab: '2025-01-01' });
    // Nur gerechnet, nicht gespeichert (ADR 0519, Punkt 4).
    expect(stufen(b, 'vorauszahlung_zeitraum', 'betriebskosten_cent')).toEqual([['2021-04-01', 19_000], ['2025-04-01', 23_500]]);
  });

  it('ein Schreiben aus dem Maerz: die Abrechnung 2025 haelt an und fragt; sie rechnet nicht still mit 190 €', async () => {
    const b = bestand();
    const db = datenbank(b);
    await uebernimmSchreiben(db, '2025-03-10');
    const befund = await ladeUndRechne(db, 'haus', 2025);
    expect(befund.ok).toBe(false);
    if (befund.ok) return;
    const frage = befund.gruende.find((g) => g.art === 'bisheriger_betrag_offen');
    expect(frage).toMatchObject({ mietverhaeltnis: 'mv', vor_dem: '2025-01-01', davor_moeglich: true, vorausgewaehlt: '2025-03-01' });
  });

  it('Ja: Januar bis Maerz 235 €, und gefragt wird nicht wieder', async () => {
    const b = bestand();
    const db = datenbank(b);
    await uebernimmSchreiben(db, '2025-03-10');
    const antwort = await beantworteBisherigenBetrag(db, 'haus', 2025, { mietanpassung_id: String(b.mietanpassung[0].id), antwort: 'davor' });
    expect(antwort).toMatchObject({ ok: true, gueltig_ab: '2025-01-01', gueltig_ab_fruehestens: '2021-05-01' });
    expect(stufen(b, 'vorauszahlung_zeitraum', 'betriebskosten_cent'))
      .toEqual([['2021-04-01', 19_000], ['2025-01-01', 23_500], ['2025-04-01', 23_500]]);
    expect(b.mietanpassung[0].bisheriger_betrag_ab).toBe('2025-01-01');
    const { cent } = await vorauszahlung2025(db);
    expect(cent).toBe(12 * 23_500);
    // Die Abrechnung 2024 fragt danach nach dem unbekannten Stichtag (ADR 0236), nicht noch einmal diese Frage.
    const vorjahr = await ladeUndRechne(db, 'haus', 2024);
    expect(vorjahr.ok).toBe(false);
    if (vorjahr.ok) return;
    expect(vorjahr.gruende.map((g) => g.art)).toContain('vorauszahlung_stichtag_offen');
    expect(vorjahr.gruende.map((g) => g.art)).not.toContain('bisheriger_betrag_offen');
  });

  it('Nein: hoechstens der Monat des Schreibens; ein Monat danach wird abgewiesen', async () => {
    const b = bestand();
    const db = datenbank(b);
    await uebernimmSchreiben(db, '2025-03-10');
    const id = String(b.mietanpassung[0].id);
    const april = await beantworteBisherigenBetrag(db, 'haus', 2025, { mietanpassung_id: id, antwort: 'ab', ab: '2025-04-01' });
    expect(april).toMatchObject({
      ok: false, code: 'rumpf_ungueltig', kennung: 'bisheriger_betrag_monat_waehlen', feld: 'ab',
      meldung: 'Wählen Sie für die Vorauszahlung einen Monat von Januar 2025 bis März 2025.',
    });
    const maerz = await beantworteBisherigenBetrag(db, 'haus', 2025, { mietanpassung_id: id, antwort: 'ab', ab: '2025-03-01' });
    expect(maerz).toMatchObject({ ok: true, gueltig_ab: '2025-03-01', gueltig_ab_fruehestens: null });
    expect((await vorauszahlung2025(db)).cent).toBe(2 * 19_000 + 10 * 23_500);
  });

  it('Nein mit Februar bei einem Schreiben aus dem Maerz: Januar 190 €, Februar bis Maerz 235 €', async () => {
    const b = bestand();
    const db = datenbank(b);
    await uebernimmSchreiben(db, '2025-03-10');
    const antwort = await beantworteBisherigenBetrag(db, 'haus', 2025, {
      mietanpassung_id: String(b.mietanpassung[0].id), antwort: 'ab', ab: '2025-02-01',
    });
    expect(antwort.ok).toBe(true);
    expect((await vorauszahlung2025(db)).cent).toBe(19_000 + 11 * 23_500);
  });

  it('ein Zeitraum ab Februar rechnet ab Januar mit 235 € ohne Frage, mit Hinweis', async () => {
    const b = bestand({ wjMonat: 2 });
    const db = datenbank(b);
    await uebernimmSchreiben(db);
    const { befund, cent } = await vorauszahlung2025(db);
    expect(cent).toBe(12 * 23_500);
    expect(befund.hinweise_abrechnung?.map((h) => h.art)).toContain('bisheriger_betrag_belegt');
    // In die Datenbank geht die Stufe nicht: Rechnen schreibt nichts (ADR 0231).
    expect(stufen(b, 'vorauszahlung_zeitraum', 'betriebskosten_cent')).toEqual([['2021-04-01', 19_000], ['2025-04-01', 23_500]]);
  });

  it('eine andere bisherige Kaltmiete gilt ab dem Monat des Schreibens, mit Hinweis (Punkt 5)', async () => {
    const b = bestand({ kaltmiete: 85_000 });
    const db = datenbank(b);
    const eingetragen = await uebernimmSchreiben(db);
    expect(eingetragen).toMatchObject({
      ok: true,
      bisherige_kaltmiete: {
        ab: '2025-01-01', betrag_cent: 90_000, vorher_cent: 85_000,
        meldung: 'Das Schreiben vom 27.01.2025 nennt als bisherige Kaltmiete 900,00 €, eingetragen waren 850,00 €. '
          + 'Die 900,00 € gelten jetzt ab Januar 2025.',
      },
    });
    expect(stufen(b, 'kaltmiete_zeitraum', 'betrag_cent'))
      .toEqual([['2021-04-01', 85_000], ['2025-01-01', 90_000], ['2025-04-01', 103_500]]);
  });

  it('die Garage: laut System 70 €, das Schreiben nennt bisher 75 € → ab Januar 2025 75 €, mit Hinweis (Entscheidung 2)', async () => {
    const b = bestand();
    b.mietsache = [{ id: 'garage-1', mietverhaeltnis_id: 'mv', art_code: 'garage' }];
    b.mietsache_betrag = [{ mietsache_id: 'garage-1', stufe_id: 'km-1', betrag_cent: 7_000 }];
    const db = datenbank(b);
    const eingetragen = await trageAnpassungEin(db, {
      mietverhaeltnisId: 'mv', belegId: 'schreiben', brief: null, anlass: 'mieterhoehung', giltAb: '2025-04-01',
      schreibenDatum: '2025-01-27',
      neu: { kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 0 },
      alt: { kaltmiete_cent: 90_000, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: null },
      zustimmung: 'nicht_noetig',
      bisher: { kaltmiete_cent: 90_000, vorauszahlung_betriebskosten_cent: 19_000, vorauszahlung_heizkosten_cent: 0 },
      sachen: [{ art_code: 'garage', neu_cent: 8_500 }],
      sachenBisher: [{ art_code: 'garage', alt_cent: 7_500 }],
      bisherigenBetragHalten: true,
    });
    expect(eingetragen).toMatchObject({
      ok: true,
      bisherige_sachen: [{
        mietsache_id: 'garage-1', art_code: 'garage', ab: '2025-01-01', betrag_cent: 7_500, vorher_cent: 7_000,
        meldung: 'Das Schreiben vom 27.01.2025 nennt als bisherigen Betrag für Garage 75,00 €, eingetragen waren 70,00 €. '
          + 'Die 75,00 € gelten jetzt ab Januar 2025.',
      }],
    });
    expect(eingetragen).not.toHaveProperty('bisherige_kaltmiete');
    // Die Kaltmiete bleibt, die Stufe ab Januar traegt sie nur fuer die Garage.
    expect(stufen(b, 'kaltmiete_zeitraum', 'betrag_cent'))
      .toEqual([['2021-04-01', 90_000], ['2025-01-01', 90_000], ['2025-04-01', 103_500]]);
    // Der Nachbau ersetzt beim upsert nicht, er haengt an: die letzte Zeile je Stufe gilt.
    const ab = new Map(b.kaltmiete_zeitraum.map((z) => [z.id, z.gueltig_ab]));
    const garage = new Map(b.mietsache_betrag.map((z) => [ab.get(z.stufe_id), z.betrag_cent]));
    expect([...garage.entries()].sort()).toEqual([['2021-04-01', 7_000], ['2025-01-01', 7_500], ['2025-04-01', 8_500]]);
  });

  it('ohne den Schalter (Bestaetigung, von Hand) merkt die Anpassung nichts', async () => {
    const b = bestand({ kaltmiete: 85_000 });
    const db = datenbank(b);
    await trageAnpassungEin(db, {
      mietverhaeltnisId: 'mv', belegId: 'schreiben', anlass: 'mieterhoehung', giltAb: '2025-04-01', schreibenDatum: '2025-01-27',
      neu: { kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 0 },
      alt: { kaltmiete_cent: 90_000, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: null },
      zustimmung: 'nicht_noetig',
      bisher: { kaltmiete_cent: 85_000, vorauszahlung_betriebskosten_cent: 19_000, vorauszahlung_heizkosten_cent: 0 },
    });
    expect(b.mietanpassung[0].vorauszahlung_betriebskosten_bisher_cent).toBeUndefined();
    expect(stufen(b, 'kaltmiete_zeitraum', 'betrag_cent')).toEqual([['2021-04-01', 85_000], ['2025-04-01', 103_500]]);
  });
});
