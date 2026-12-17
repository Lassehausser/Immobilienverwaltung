// Tests zur Einnahmenseite.
//
// Die Frage dahinter ist die des Vermieters am Ende einer Abrechnung: „habe
// ich bekommen, was ich bekommen sollte?" Damit das eine Pruefung ist und
// keine Bestaetigungsabfrage, muss die Software den Sollwert nennen.
//
// Der Kern ist eine Erhoehung mitten im Zeitraum. Sie darf nicht rueckwirkend
// gelten -- und genau das ist der Fehler, den eine einzelne Spalte am Vertrag
// gemacht haette.

import { describe, expect, it } from 'vitest';
import {
  betragImZeitraum, sollEinnahmenImZeitraum,
  type Mietverhaeltnis,
} from '@/lib/abrechnung/abrechnung';

const JAHR = { von: '2024-01-01', bis: '2024-12-31' } as const;

function mv(aenderung: Partial<Mietverhaeltnis> = {}): Mietverhaeltnis {
  return {
    id: 'mv-1',
    einheitId: 'eg',
    bezeichnung: 'EG links',
    von: '2024-01-01',
    bis: '2024-12-31',
    belegungen: [],
    vorauszahlungen: [{ abTag: '2024-01-01', betriebskostenCent: 11_000, heizkostenCent: 7_000 }],
    kaltmieten: [{ abTag: '2024-01-01', betragCent: 62_000 }],
    ...aenderung,
  };
}

describe('Eine Stufenreihe ueber einen Zeitraum', () => {
  it('zwoelf volle Monate sind zwoelf mal der Monatsbetrag', () => {
    const s = [{ abTag: '2024-01-01', betragCent: 62_000 }];
    expect(betragImZeitraum(s, '2024-01-01', '2024-12-31')).toBe(744_000);
  });

  it('rechnet einen vollen Monat ohne Division', () => {
    // 62.000 Cent durch 29 Tage waere krumm. Ein voller Monat kommt ganz
    // durch, also darf auch der Februar keinen Rundungsfehler tragen.
    const s = [{ abTag: '2024-01-01', betragCent: 62_000 }];
    expect(betragImZeitraum(s, '2024-02-01', '2024-02-29')).toBe(62_000);
  });

  it('teilt einen angebrochenen Monat nach Tagen dieses Monats', () => {
    // 620,00 Euro auf 31 Tage geht glatt auf: 16 Tage sind exakt 320,00.
    const s = [{ abTag: '2024-01-01', betragCent: 62_000 }];
    expect(betragImZeitraum(s, '2024-01-16', '2024-01-31')).toBe(32_000);
  });

  it('rundet den angebrochenen Monat auf, nicht ab', () => {
    // 610,00 auf 31 Tage geht nicht auf: 16 Tage sind 314,8387...
    // Aufgerundet, weil ein abgeschnittener Cent zulasten des Mieters ginge
    // (ADR 0025: Rundungsdifferenzen traegt der Vermieter).
    const s = [{ abTag: '2024-01-01', betragCent: 61_000 }];
    expect(betragImZeitraum(s, '2024-01-16', '2024-01-31')).toBe(31_484);
  });

  it('gibt null zurueck, wenn der Zeitraum leer ist', () => {
    const s = [{ abTag: '2024-01-01', betragCent: 62_000 }];
    expect(betragImZeitraum(s, '2024-06-01', '2024-05-31')).toBe(0);
  });

  it('gibt null zurueck, wenn es keine Stufe gibt', () => {
    expect(betragImZeitraum([], '2024-01-01', '2024-12-31')).toBe(0);
  });
});

describe('Eine Mieterhoehung mitten im Jahr', () => {
  // Der Fall, um dessentwillen die Reihe existiert: 620 Euro bis Juni,
  // 680 ab Juli. Rueckwirkend gerechnet waeren es 8.160 Euro und damit
  // 360 Euro zu viel.
  const mit = mv({
    kaltmieten: [
      { abTag: '2024-01-01', betragCent: 62_000 },
      { abTag: '2024-07-01', betragCent: 68_000 },
    ],
  });

  it('wirkt erst ab ihrem Stichtag', () => {
    const [e] = sollEinnahmenImZeitraum([mit], JAHR);
    expect(e.kaltmieteCent).toBe(6 * 62_000 + 6 * 68_000);
  });

  it('rechnet nicht mit dem neuen Betrag fuer das ganze Jahr', () => {
    const [e] = sollEinnahmenImZeitraum([mit], JAHR);
    expect(e.kaltmieteCent).not.toBe(12 * 68_000);
    expect(12 * 68_000 - e.kaltmieteCent).toBe(36_000);
  });

  it('teilt den Monat, wenn sie mitten im Monat greift', () => {
    const mitte = mv({
      kaltmieten: [
        { abTag: '2024-01-01', betragCent: 62_000 },
        { abTag: '2024-07-16', betragCent: 68_000 },
      ],
    });
    const [e] = sollEinnahmenImZeitraum([mitte], JAHR);
    // Sechs volle Monate alt, Juli geteilt (15 von 31 zu 16 von 31),
    // fuenf volle Monate neu.
    const juli = Math.ceil((62_000 * 15) / 31) + Math.ceil((68_000 * 16) / 31);
    expect(e.kaltmieteCent).toBe(6 * 62_000 + juli + 5 * 68_000);
  });
});

describe('Was insgesamt hereinkommen sollte', () => {
  it('zaehlt Miete und beide Vorauszahlungen zusammen', () => {
    const [e] = sollEinnahmenImZeitraum([mv()], JAHR);
    expect(e.kaltmieteCent).toBe(744_000);
    expect(e.vorauszahlungBetriebskostenCent).toBe(132_000);
    expect(e.vorauszahlungHeizkostenCent).toBe(84_000);
    expect(e.gesamtCent).toBe(744_000 + 132_000 + 84_000);
  });

  it('rechnet ein Mietverhaeltnis nur fuer seine Tage', () => {
    const halb = mv({ von: '2024-07-01' });
    const [e] = sollEinnahmenImZeitraum([halb], JAHR);
    expect(e.tage).toBe(184);
    expect(e.kaltmieteCent).toBe(6 * 62_000);
  });

  it('zaehlt nichts fuer ein Mietverhaeltnis ausserhalb des Zeitraums', () => {
    const frueher = mv({ von: '2022-01-01', bis: '2022-12-31' });
    const [e] = sollEinnahmenImZeitraum([frueher], JAHR);
    expect(e.tage).toBe(0);
    expect(e.gesamtCent).toBe(0);
  });
});

describe('Eine fehlende Mietangabe ist nicht null', () => {
  // Dieselbe Falle wie bei der Vorauszahlung, wo diese Datei deshalb wirft:
  // eine unbekannte Angabe als Null zu zeigen macht aus "wir wissen es nicht"
  // ein "es war nichts zu zahlen".
  it('sagt, dass die Miete unbekannt ist, statt null zu behaupten', () => {
    const ohne = mv({ kaltmieten: [] });
    const [e] = sollEinnahmenImZeitraum([ohne], JAHR);
    expect(e.mieteBekannt).toBe(false);
    expect(e.kaltmieteCent).toBe(0);
    // Die Vorauszahlung steht trotzdem, sie ist ja bekannt.
    expect(e.vorauszahlungBetriebskostenCent).toBe(132_000);
  });

  it('sagt bei vorhandener Miete, dass sie bekannt ist', () => {
    const [e] = sollEinnahmenImZeitraum([mv()], JAHR);
    expect(e.mieteBekannt).toBe(true);
  });
});

// Die sonstige Miete, seit ADR 0126.
//
// Garage, Stellplatz, zusaetzlicher Keller, Moeblierungszuschlag. Sie steht
// neben der Kaltmiete und nicht in ihr -- hineingerechnet waere die Kaltmiete
// um die Garagenmiete zu hoch, und daran haengen die Kappungsgrenze nach
// § 558 BGB und die Kautionshoehe nach § 551 BGB.
//
// Fuer den Abgleich zaehlt trotzdem die Summe: der Mieter ueberweist einen
// Betrag, nicht vier.
describe('Eine Garage neben der Wohnung', () => {
  const mitGarage = mv({ sonstigeMieten: [{ abTag: '2024-01-01', betragCent: 5_000 }] });

  it('laesst die Kaltmiete in Ruhe', () => {
    const [e] = sollEinnahmenImZeitraum([mitGarage], JAHR);
    expect(e.kaltmieteCent).toBe(12 * 62_000);
  });

  it('steht als eigener Betrag im Ergebnis', () => {
    const [e] = sollEinnahmenImZeitraum([mitGarage], JAHR);
    expect(e.sonstigeMieteCent).toBe(12 * 5_000);
  });

  it('zaehlt in der Summe mit, gegen die der Eingang gehalten wird', () => {
    const [e] = sollEinnahmenImZeitraum([mitGarage], JAHR);
    expect(e.gesamtCent).toBe(12 * (62_000 + 5_000 + 11_000 + 7_000));
  });

  it('ist null, wo es keine gibt — und das ist kein Mangel', () => {
    const [e] = sollEinnahmenImZeitraum([mv()], JAHR);
    expect(e.sonstigeMieteCent).toBe(0);
    // Anders als bei der Kaltmiete gibt es dazu kein "bekannt"-Merkmal: eine
    // fehlende Garagenmiete ist keine fehlende Angabe.
    expect(e.gesamtCent).toBe(12 * (62_000 + 11_000 + 7_000));
  });

  it('folgt ihren eigenen Stufen, unabhaengig von der Kaltmiete', () => {
    // Die Kaltmiete steigt im Juli, die Garagenmiete nicht. Genau dafuer ist
    // es eine eigene Reihe und keine Spalte am Mietverhaeltnis.
    const [e] = sollEinnahmenImZeitraum([mv({
      kaltmieten: [
        { abTag: '2024-01-01', betragCent: 62_000 },
        { abTag: '2024-07-01', betragCent: 68_000 },
      ],
      sonstigeMieten: [{ abTag: '2024-01-01', betragCent: 5_000 }],
    })], JAHR);
    expect(e.kaltmieteCent).toBe(6 * 62_000 + 6 * 68_000);
    expect(e.sonstigeMieteCent).toBe(12 * 5_000);
  });

  it('faellt mit dem Mietverhaeltnis aus dem Zeitraum', () => {
    const [e] = sollEinnahmenImZeitraum([mv({
      von: '2025-01-01', bis: '2025-12-31',
      sonstigeMieten: [{ abTag: '2025-01-01', betragCent: 5_000 }],
    })], JAHR);
    expect(e.tage).toBe(0);
    expect(e.sonstigeMieteCent).toBe(0);
    expect(e.gesamtCent).toBe(0);
  });
});
