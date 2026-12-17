// Welche Vorauszahlung und Personenzahl der Schritt Pruefen zeigt, Issue #1040.
//
// Bis zum 2026-10-14 stand dort die aelteste Stufe eines Mietverhaeltnisses
// ueberhaupt. Der erste Fall ist der Testlauf vom 2026-10-12 (Ablauf D4),
// anonymisiert: nur die Tage und Betraege der drei Wohnungen.

import { describe, expect, it } from 'vitest';
import {
  nutzungsbeginn, stufenImZeitraum, vorauszahlungenFuerDenKern, vorauszahlungGiltAmNutzungsbeginn, type Zeitstufe,
} from '@/lib/stufen-im-zeitraum';
import { stufenDerPruefung } from '@/lib/server/pruefung';

const ZEITRAUM = { von: '2025-08-01', bis: '2026-07-31' };

/** Der Nutzungsteil wie in `ladePruefung`: Mietbeginn und -ende auf den Zeitraum geklemmt. */
function nutzung(beginn: string, ende: string | null = null) {
  return {
    von: beginn > ZEITRAUM.von ? beginn : ZEITRAUM.von,
    bis: ende !== null && ende < ZEITRAUM.bis ? ende : ZEITRAUM.bis,
  };
}

describe('Testlauf 2026-10-12, Ablauf D4', () => {
  // Betriebskosten je Monat; Heizkosten waren null.
  const wohnungen: { name: string; beginn: string; vz: Zeitstufe[]; personen: Zeitstufe[] }[] = [
    {
      name: 'EG', beginn: '1998-07-01',
      vz: [{ ab: '1998-07-01', wert: 15_000 }, { ab: '2024-12-01', wert: 54_000 }],
      personen: [{ ab: '1998-07-01', wert: 200 }],
    },
    {
      name: '2. Geschoss', beginn: '2010-06-01',
      vz: [{ ab: '2010-06-01', wert: 16_000 }, { ab: '2025-07-01', wert: 36_000 }],
      personen: [{ ab: '2010-06-01', wert: 200 }],
    },
    {
      name: 'DG', beginn: '2007-05-01',
      vz: [{ ab: '2007-05-01', wert: 12_000 }, { ab: '2025-07-01', wert: 26_000 }],
      personen: [{ ab: '2007-05-01', wert: 100 }],
    },
  ];

  it('zeigt die im Zeitraum geltende Vorauszahlung, nicht die aelteste', () => {
    const gezeigt = Object.fromEntries(wohnungen.map((w) => [
      w.name, stufenDerPruefung(w.vz, w.personen, nutzung(w.beginn)).vorauszahlung_monat_cent,
    ]));
    expect(gezeigt).toEqual({ 'EG': 54_000, '2. Geschoss': 36_000, 'DG': 26_000 });
  });

  it('nennt je Wohnung eine Stufe ab Zeitraumbeginn', () => {
    for (const w of wohnungen) {
      const z = stufenDerPruefung(w.vz, w.personen, nutzung(w.beginn));
      expect(z.vorauszahlung_stufen).toHaveLength(1);
      expect(z.vorauszahlung_stufen[0].ab).toBe('2025-08-01');
      expect(z.personen_stufen).toEqual([{ ab: '2025-08-01', hundertstel: w.personen[0].wert }]);
      expect(z.personen_hundertstel).toBe(w.personen[0].wert);
    }
  });
});

describe('stufenImZeitraum', () => {
  it('nennt bei einem Wechsel im Zeitraum beide Stufen mit Datum', () => {
    const stufen = [
      { ab: '2019-01-01', wert: 18_000 },
      { ab: '2024-01-01', wert: 20_000 },
      { ab: '2026-08-01', wert: 24_000 },
    ];
    expect(stufenImZeitraum(stufen, { von: '2026-01-01', bis: '2026-12-31' })).toEqual([
      { ab: '2026-01-01', wert: 20_000 },
      { ab: '2026-08-01', wert: 24_000 },
    ]);
  });

  it('beginnt bei einem Einzug im Zeitraum mit dem Einzug', () => {
    const stufen = [{ ab: '2026-03-15', wert: 15_000 }, { ab: '2027-01-01', wert: 17_000 }];
    expect(stufenImZeitraum(stufen, nutzung('2026-03-15'))).toEqual([{ ab: '2026-03-15', wert: 15_000 }]);
  });

  it('verlaengert eine Stufe, die nach dem Nutzungsbeginn anfaengt, nicht rueckwaerts', () => {
    const stufen = [{ ab: '2025-10-01', wert: 15_000 }];
    expect(stufenImZeitraum(stufen, ZEITRAUM)).toEqual([{ ab: '2025-10-01', wert: 15_000 }]);
  });

  it('laesst Stufen nach dem Ende der Nutzung weg', () => {
    const stufen = [{ ab: '2020-01-01', wert: 10_000 }, { ab: '2026-05-01', wert: 12_000 }];
    expect(stufenImZeitraum(stufen, nutzung('2020-01-01', '2026-04-30'))).toEqual([
      { ab: '2025-08-01', wert: 10_000 },
    ]);
  });

  it('ist leer, wenn im Nutzungsteil keine Stufe gilt', () => {
    expect(stufenImZeitraum([], ZEITRAUM)).toEqual([]);
    expect(stufenImZeitraum([{ ab: '2026-08-01', wert: 10_000 }], ZEITRAUM)).toEqual([]);
    const leer = stufenDerPruefung([], [], ZEITRAUM);
    expect(leer.vorauszahlung_monat_cent).toBeNull();
    expect(leer.personen_hundertstel).toBeNull();
  });

  it('fasst gleiche Werte hintereinander zusammen', () => {
    const stufen = [
      { ab: '2025-01-01', wert: 20_000 },
      { ab: '2025-10-01', wert: 20_000 },
      { ab: '2026-02-01', wert: 22_000 },
    ];
    expect(stufenImZeitraum(stufen, ZEITRAUM)).toEqual([
      { ab: '2025-08-01', wert: 20_000 },
      { ab: '2026-02-01', wert: 22_000 },
    ]);
  });

  it('nimmt eine Stufe, die genau am Nutzungsbeginn anfaengt', () => {
    const stufen = [{ ab: '2024-01-01', wert: 10_000 }, { ab: '2025-08-01', wert: 11_000 }];
    expect(stufenImZeitraum(stufen, ZEITRAUM)).toEqual([{ ab: '2025-08-01', wert: 11_000 }]);
  });

  it('haengt nicht an der Reihenfolge der Eingabe', () => {
    const stufen = [{ ab: '2026-02-01', wert: 22_000 }, { ab: '2025-01-01', wert: 20_000 }];
    expect(stufenImZeitraum(stufen, ZEITRAUM)).toEqual([
      { ab: '2025-08-01', wert: 20_000 },
      { ab: '2026-02-01', wert: 22_000 },
    ]);
  });
});

// ADR 0374, Nachtrag vom 2026-10-15: eine Vorauszahlung aus der Liste gilt ab
// Zeitraumbeginn (oder ab Mietbeginn, wenn der spaeter liegt). Sie fehlt je
// Zeitraum, und der Kern haelt an der Luecke vor dem Zeitraum nicht an.
describe('Die Vorauszahlung je Zeitraum', () => {
  it('der erste Tag im Zeitraum ist der spaetere von Zeitraum- und Mietbeginn', () => {
    expect(nutzungsbeginn('2019-04-01', '2025-01-01')).toBe('2025-01-01');
    expect(nutzungsbeginn('2025-03-01', '2025-01-01')).toBe('2025-03-01');
  });

  it('gilt, wenn eine Stufe spaetestens am ersten Tag im Zeitraum beginnt', () => {
    expect(vorauszahlungGiltAmNutzungsbeginn([{ ab: '2025-01-01' }], '2019-04-01', '2025-01-01')).toBe(true);
    expect(vorauszahlungGiltAmNutzungsbeginn([{ ab: '2019-04-01' }], '2019-04-01', '2025-01-01')).toBe(true);
    expect(vorauszahlungGiltAmNutzungsbeginn([{ ab: '2025-03-01' }], '2025-03-01', '2025-01-01')).toBe(true);
  });

  it('fehlt fuer einen frueheren Zeitraum und fuer eine Stufe, die erst im Zeitraum beginnt', () => {
    expect(vorauszahlungGiltAmNutzungsbeginn([{ ab: '2025-01-01' }], '2019-04-01', '2024-01-01')).toBe(false);
    expect(vorauszahlungGiltAmNutzungsbeginn([{ ab: '2025-06-01' }], '2019-04-01', '2025-01-01')).toBe(false);
    expect(vorauszahlungGiltAmNutzungsbeginn([], '2019-04-01', '2025-01-01')).toBe(false);
  });

  const stufe = (abTag: string, cent: number) => ({ abTag, betriebskostenCent: cent, heizkostenCent: 0 });

  it('rueckt fuer den Kern eine erste Stufe ab Zeitraumbeginn auf den Mietbeginn', () => {
    expect(vorauszahlungenFuerDenKern([stufe('2025-07-01', 200), stufe('2025-01-01', 100)], '2019-04-01', '2025-01-01'))
      .toEqual([stufe('2019-04-01', 100), stufe('2025-07-01', 200)]);
  });

  it('laesst eine Stufe ab Mietbeginn und eine, die erst im Zeitraum beginnt, wie sie ist', () => {
    expect(vorauszahlungenFuerDenKern([stufe('2019-04-01', 100)], '2019-04-01', '2025-01-01')).toEqual([stufe('2019-04-01', 100)]);
    expect(vorauszahlungenFuerDenKern([stufe('2025-06-01', 100)], '2019-04-01', '2025-01-01')).toEqual([stufe('2025-06-01', 100)]);
    expect(vorauszahlungenFuerDenKern([], '2019-04-01', '2025-01-01')).toEqual([]);
  });
});
