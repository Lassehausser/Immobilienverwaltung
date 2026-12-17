// Der Mieteingang je Mietverhaeltnis und Monat. ADR 0458, ADR 0466, Issue #1539.
//
// Das Haus hat, wo nicht anders gesagt, eine Wohnung mit 800 € Kaltmiete und
// 200 € Vorauszahlung je Monat, also 1.000 € Gesamtmiete, Kalenderjahr.

import { describe, expect, it } from 'vitest';
import {
  faelligAb, feiertageBundesweit, ganzerZeitraumBezahlt, istWerktag, kachelwert, letzterFaelligerMonat,
  mieteingangsmonate, monateAusJahresbestaetigung, monatsstaende,
  type Fenstereingabe, type Jahresbestaetigung,
} from '../mieteingang';
import type { Mietverhaeltnisfinanz } from '../kennzahlen';

const JAHR_2026 = { von: '2026-01-01', bis: '2026-12-31' };
const JAHR_2025 = { von: '2025-01-01', bis: '2025-12-31' };

function mv(teile: Partial<Mietverhaeltnisfinanz> = {}): Mietverhaeltnisfinanz {
  return {
    id: 'mv', einheitId: 'e', von: '2020-01-01', bis: '9999-12-31',
    kaltmieten: [{ abTag: '2020-01-01', betragCent: 80_000 }],
    vorauszahlungen: [{ abTag: '2020-01-01', betragCent: 20_000 }],
    ...teile,
  };
}

function jahr(teile: Partial<Jahresbestaetigung> = {}): Jahresbestaetigung {
  return { mietverhaeltnisId: 'mv', zeitraum: JAHR_2026, bestaetigtBis: '2026-12-31', vollstaendig: false, betragCent: 0, ...teile };
}

function fenster(teile: Partial<Fenstereingabe> = {}): Fenstereingabe {
  return {
    heute: '2026-11-10',
    mietverhaeltnisse: [{ mv: mv(), laufend: JAHR_2026, vorig: JAHR_2025 }],
    klicks: [], jahre: [], bank: [],
    ...teile,
  };
}

describe('Fälligkeit nach dem dritten Werktag (ADR 0466, Punkt 1)', () => {
  it('kennt die bundesweiten Feiertage, auch die beweglichen', () => {
    // Ostern 2025 war am 20. April.
    expect([...feiertageBundesweit(2025)].sort()).toEqual([
      '2025-01-01', '2025-04-18', '2025-04-21', '2025-05-01', '2025-05-29', '2025-06-09', '2025-10-03', '2025-12-25', '2025-12-26',
    ]);
    // Ostern 2026 ist am 5. April.
    expect(feiertageBundesweit(2026).has('2026-04-03')).toBe(true);
    expect(feiertageBundesweit(2026).has('2026-04-06')).toBe(true);
  });

  it('zaehlt Samstag, Sonntag und Feiertage nicht als Werktag, Landesfeiertage schon', () => {
    expect(istWerktag('2026-11-07')).toBe(false); // Samstag
    expect(istWerktag('2026-11-08')).toBe(false); // Sonntag
    expect(istWerktag('2026-05-01')).toBe(false); // Freitag, 1. Mai
    expect(istWerktag('2026-11-02')).toBe(true);
    expect(istWerktag('2026-01-06')).toBe(true); // Heilige Drei Koenige, nur in einigen Laendern
  });

  it('ist ab dem Tag nach dem dritten Werktag faellig', () => {
    expect(faelligAb('2026-11')).toBe('2026-11-05'); // Mo 2., Di 3., Mi 4.
    expect(faelligAb('2026-10')).toBe('2026-10-06'); // Do 1., Fr 2., Mo 5.; der 3. ist ein Samstag
    expect(faelligAb('2027-01')).toBe('2027-01-07'); // Neujahr am Freitag, dann Mo 4., Di 5., Mi 6.
    expect(faelligAb('2026-04')).toBe('2026-04-08'); // Karfreitag und Ostermontag fallen heraus
    expect(faelligAb('2026-05')).toBe('2026-05-07'); // 1. Mai am Freitag
  });

  it('nimmt fuer die Kachel bis zum dritten Werktag noch den Vormonat', () => {
    expect(letzterFaelligerMonat('2026-11-04')).toBe('2026-10');
    expect(letzterFaelligerMonat('2026-11-05')).toBe('2026-11');
    expect(letzterFaelligerMonat('2027-01-06')).toBe('2026-12');
    expect(letzterFaelligerMonat('2027-01-07')).toBe('2027-01');
  });
});

describe('Jahresbestätigungen als Monate (ADR 0466, Punkt 5)', () => {
  it('„vollständig“ gilt fuer jeden Monat bis zu ihrem Tag', () => {
    expect(monateAusJahresbestaetigung(mv(), jahr({ vollstaendig: true, bestaetigtBis: '2026-10-31' })))
      .toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']);
  });

  it('fuellt einen Betrag vom aeltesten Monat an auf, wenn er genau aufgeht', () => {
    // 9.000 € bei 1.000 € im Monat: Januar bis September.
    expect(monateAusJahresbestaetigung(mv(), jahr({ betragCent: 900_000 })))
      .toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']);
  });

  it('verteilt eine Teilzahlung, die nicht in vollen Monaten aufgeht, gar nicht (Frage 8)', () => {
    expect(monateAusJahresbestaetigung(mv(), jahr({ betragCent: 950_000 }))).toEqual([]);
    expect(monateAusJahresbestaetigung(mv(), jahr({ betragCent: 50_000 }))).toEqual([]);
  });

  it('verteilt eine Ueberzahlung ueber das Jahr hinaus gar nicht', () => {
    expect(monateAusJahresbestaetigung(mv(), jahr({ betragCent: 1_300_000 }))).toEqual([]);
    expect(monateAusJahresbestaetigung(mv(), jahr({ betragCent: 1_200_000 }))).toHaveLength(12);
  });

  it('verteilt keinen Betrag von null', () => {
    expect(monateAusJahresbestaetigung(mv(), jahr({ betragCent: 0 }))).toEqual([]);
  });

  it('fuellt nach einer Mietaenderung Monat fuer Monat mit der jeweils geltenden Miete auf (Frage 9)', () => {
    // Januar bis Juni 800 €, ab Juli 850 € Gesamtmiete.
    const geaendert = mv({
      kaltmieten: [{ abTag: '2020-01-01', betragCent: 60_000 }, { abTag: '2026-07-01', betragCent: 65_000 }],
    });
    // 6 × 800 € + 850 € = 5.650 €: Januar bis Juli.
    expect(monateAusJahresbestaetigung(geaendert, jahr({ betragCent: 565_000 })))
      .toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07']);
    // 7.200 € waeren bei 800 € im Monat neun. Hier stehen nach August 6.500 €,
    // und die restlichen 700 € reichen nicht fuer den September: nichts.
    expect(monateAusJahresbestaetigung(geaendert, jahr({ betragCent: 720_000 }))).toEqual([]);
  });

  it('beginnt bei einem Einzug im Jahr mit dem anteiligen Monat', () => {
    // Einzug am 16. Maerz: 16 von 31 Tagen, aufgerundet je Betrag (betragImZeitraum).
    const eingezogen = mv({ von: '2026-03-16' });
    const maerz = 41_291 + 10_323;
    expect(monateAusJahresbestaetigung(eingezogen, jahr({ betragCent: maerz + 100_000 }))).toEqual(['2026-03', '2026-04']);
    expect(monateAusJahresbestaetigung(eingezogen, jahr({ betragCent: 100_000 }))).toEqual([]);
  });

  it('verteilt nichts ohne bekannte Kaltmiete', () => {
    expect(monateAusJahresbestaetigung(mv({ kaltmieten: [] }), jahr({ betragCent: 100_000 }))).toEqual([]);
  });
});

describe('Rangfolge je Monat', () => {
  it('ein Klick geht der Jahresbestaetigung vor, auch zurueckgenommen', () => {
    const stand = monatsstaende(mv(),
      [{ mietverhaeltnisId: 'mv', monat: '2026-03', bezahlt: false, geaendertAm: '2026-11-10' }],
      [jahr({ vollstaendig: true })], []);
    expect(stand.get('2026-02')).toMatchObject({ bezahlt: true, quelle: 'jahr' });
    expect(stand.get('2026-03')).toMatchObject({ bezahlt: false, quelle: 'hand', geaendertAm: '2026-11-10' });
  });

  it('eine Zahlung vom Bankkonto geht jedem Klick vor, mit ihrem fruehesten Tag, auch als Teilzahlung', () => {
    const stand = monatsstaende(mv(),
      [{ mietverhaeltnisId: 'mv', monat: '2026-10', bezahlt: false, geaendertAm: '2026-11-10' }],
      [], [{ mietverhaeltnisId: 'mv', tag: '2026-10-05' }, { mietverhaeltnisId: 'mv', tag: '2026-10-02' }]);
    expect(stand.get('2026-10')).toEqual({ bezahlt: true, quelle: 'bank', bankAm: '2026-10-02', geaendertAm: null });
  });

  it('liest nur Angaben des eigenen Mietverhaeltnisses', () => {
    const stand = monatsstaende(mv(), [{ mietverhaeltnisId: 'anderes', monat: '2026-10', bezahlt: true, geaendertAm: '2026-11-10' }], [], []);
    expect(stand.size).toBe(0);
  });
});

describe('Das Fenster (ADR 0466, Punkt 3)', () => {
  it('zeigt den laufenden Zeitraum bis zu seinem Ende, neuester Monat zuerst, mit kommenden Monaten', () => {
    const zeilen = mieteingangsmonate(fenster());
    expect(zeilen.map((z) => z.monat)).toEqual([
      '2026-12', '2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05', '2026-04', '2026-03', '2026-02', '2026-01',
    ]);
    expect(zeilen.find((z) => z.monat === '2026-11')).toMatchObject({ faellig: true, sollCent: 100_000, bezahlt: false, quelle: null });
    expect(zeilen.find((z) => z.monat === '2026-12')).toMatchObject({ faellig: false, bezahlt: false });
  });

  it('laesst einen kommenden Monat im Voraus bezahlt sein (Frage 7)', () => {
    const zeilen = mieteingangsmonate(fenster({
      klicks: [{ mietverhaeltnisId: 'mv', monat: '2026-12', bezahlt: true, geaendertAm: '2026-11-10' }],
    }));
    expect(zeilen.find((z) => z.monat === '2026-12')).toMatchObject({ faellig: false, bezahlt: true, quelle: 'hand' });
  });

  it('beschneidet auf Einzug und Auszug, mit anteiligem Soll im Monat des Wechsels', () => {
    const zeilen = mieteingangsmonate(fenster({
      mietverhaeltnisse: [{ mv: mv({ von: '2026-03-16', bis: '2026-08-31' }), laufend: JAHR_2026, vorig: JAHR_2025 }],
    }));
    expect(zeilen.map((z) => z.monat)).toEqual(['2026-08', '2026-07', '2026-06', '2026-05', '2026-04', '2026-03']);
    expect(zeilen.find((z) => z.monat === '2026-03')!.sollCent).toBe(41_291 + 10_323);
  });

  it('nennt kein Soll ohne Kaltmiete', () => {
    const zeilen = mieteingangsmonate(fenster({ mietverhaeltnisse: [{ mv: mv({ kaltmieten: [] }), laufend: JAHR_2026, vorig: JAHR_2025 }] }));
    expect(zeilen[0].sollCent).toBeNull();
  });

  it('haelt den vorigen Zeitraum, solange dort ein faelliger Monat fehlt (Frage 10)', () => {
    const imJanuar = { heute: '2027-01-12', einfuehrung: '2026-11-04' };
    const laufend = { von: '2027-01-01', bis: '2027-12-31' };
    const offen = mieteingangsmonate(fenster({ ...imJanuar, mietverhaeltnisse: [{ mv: mv(), laufend, vorig: JAHR_2026 }] }));
    expect(offen.filter((z) => z.monat.startsWith('2026'))).toHaveLength(12);
    const bezahlt = mieteingangsmonate(fenster({
      ...imJanuar,
      mietverhaeltnisse: [{ mv: mv(), laufend, vorig: JAHR_2026 }],
      jahre: [jahr({ vollstaendig: true })],
    }));
    expect(bezahlt.filter((z) => z.monat.startsWith('2026'))).toEqual([]);
  });

  it('holt kein Jahr herein, das vor der Einfuehrung des Fensters endete', () => {
    const zeilen = mieteingangsmonate(fenster({ einfuehrung: '2026-11-04' }));
    expect(zeilen.some((z) => z.monat.startsWith('2025'))).toBe(false);
  });
});

describe('Die Kachel (ADR 0457, Punkt 2)', () => {
  const zwei = (teile: Partial<Fenstereingabe> = {}) => fenster({
    mietverhaeltnisse: [
      { mv: mv(), laufend: JAHR_2026, vorig: JAHR_2025 },
      { mv: mv({ id: 'mv2', einheitId: 'e2' }), laufend: JAHR_2026, vorig: JAHR_2025 },
    ],
    ...teile,
  });

  it('sagt „nichts bekannt“ ohne jeden Eingang im Monat', () => {
    const e = zwei();
    expect(kachelwert(mieteingangsmonate(e), e.heute)).toEqual({ monat: '2026-11', erwartet: 2, eingegangen: null, bestaetigtAm: null });
  });

  it('zaehlt bezahlt und nennt den spaetesten geltenden Klick', () => {
    const e = zwei({
      klicks: [
        { mietverhaeltnisId: 'mv', monat: '2026-11', bezahlt: true, geaendertAm: '2026-11-06' },
        { mietverhaeltnisId: 'mv2', monat: '2026-11', bezahlt: false, geaendertAm: '2026-11-09' },
      ],
    });
    expect(kachelwert(mieteingangsmonate(e), e.heute)).toEqual({ monat: '2026-11', erwartet: 2, eingegangen: 1, bestaetigtAm: '2026-11-06' });
  });

  it('nennt kein Datum, wenn der Monat nur aus einer Jahresbestaetigung bezahlt ist', () => {
    const e = zwei({ heute: '2026-10-20', jahre: [jahr({ vollstaendig: true, bestaetigtBis: '2026-10-31' })] });
    expect(kachelwert(mieteingangsmonate(e), e.heute)).toEqual({ monat: '2026-10', erwartet: 2, eingegangen: 1, bestaetigtAm: null });
  });

  it('steht nicht da, wenn im Monat niemand Miete schuldet', () => {
    const e = fenster({ mietverhaeltnisse: [{ mv: mv({ bis: '2026-09-30' }), laufend: JAHR_2026, vorig: JAHR_2025 }] });
    expect(kachelwert(mieteingangsmonate(e), e.heute)).toBeNull();
  });
});

describe('Die Abrechnung nimmt nur ein ganz bezahltes Jahr (ADR 0466, Punkt 8)', () => {
  const alle = new Set(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);

  it('ja, wenn jeder Monat bezahlt ist, auch bei Einzug im Jahr', () => {
    expect(ganzerZeitraumBezahlt(mv(), JAHR_2026, alle)).toBe(true);
    expect(ganzerZeitraumBezahlt(mv({ von: '2026-03-16' }), JAHR_2026, new Set([...alle].filter((m) => m >= '2026-03')))).toBe(true);
  });

  it('nein, wenn ein Monat fehlt, oder ohne einen Tag im Zeitraum', () => {
    expect(ganzerZeitraumBezahlt(mv(), JAHR_2026, new Set([...alle].filter((m) => m !== '2026-12')))).toBe(false);
    expect(ganzerZeitraumBezahlt(mv({ von: '2027-01-01' }), JAHR_2026, alle)).toBe(false);
  });
});
