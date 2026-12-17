// Die Regel aus ADR 0157: was im Zeitraum angekommen ist.
//
// Die Faelle hier sind nicht nach Zeilen der Funktion geordnet, sondern nach
// dem, was schiefgehen kann. Zwei der drei Gruppen beschreiben Fehler, die
// **keine Ausnahme werfen** und keine Testfarbe aendern wuerden: eine
// verdoppelte Summe und ein erfundener Rueckstand. Beide sehen wie richtige
// Zahlen aus.

import { describe, expect, it } from 'vitest';
import {
  geleisteteVorauszahlung, istImZeitraum, sollImZeitraum, zeilenFuerVorauszahlung,
  type Vorauszahlungsstufe, type Zahlungsrohzeile, type Zahlungszeile,
} from '@/lib/zahlungen';
import { vorauszahlungImZeitraum } from '@/lib/abrechnung/abrechnung';

const zeile = (art: Zahlungszeile['art'], betragCent: number): Zahlungszeile =>
  ({ art, betragCent });

describe('Ohne jede Angabe', () => {
  it('sagt null und nicht null Cent', () => {
    // Der Unterschied, an dem der erfundene Rueckstand haengt.
    expect(istImZeitraum([])).toBeNull();
  });

  it('sagt auch dann null, wenn nur eine Kaution dasteht', () => {
    // Die Kaution zaehlt nicht mit -- und eine Liste, aus der nach dem
    // Aussortieren nichts uebrig bleibt, ist so gut wie eine leere.
    expect(istImZeitraum([zeile('kaution', 120_000)])).toBeNull();
  });
});

describe('Nur die bestaetigte Summe', () => {
  it('nimmt sie', () => {
    expect(istImZeitraum([zeile('vermieter_bestaetigt', 1_200_00)])).toBe(1_200_00);
  });

  it('nimmt auch eine bestaetigte Null', () => {
    // Hier ist 0 eine Aussage: der Vermieter hat ausdruecklich nichts
    // eingetragen bekommen. Das ist ein Rueckstand und kein "offen".
    expect(istImZeitraum([zeile('vermieter_bestaetigt', 0)])).toBe(0);
  });
});

describe('Nur Einzelzahlungen', () => {
  it('summiert sie', () => {
    expect(istImZeitraum([
      zeile('miete', 800_00),
      zeile('miete', 800_00),
      zeile('nebenkosten', 150_00),
    ])).toBe(1_750_00);
  });

  it('laesst die Kaution aussen vor', () => {
    expect(istImZeitraum([
      zeile('miete', 800_00),
      zeile('kaution', 2_400_00),
    ])).toBe(800_00);
  });

  it('rechnet ein Guthaben gegen', () => {
    // Ein negativer Betrag ist zulaessig; die Tabelle laesst ihn zu, und die
    // Regel rechnet, was dasteht.
    expect(istImZeitraum([
      zeile('miete', 800_00),
      zeile('guthaben', -50_00),
    ])).toBe(750_00);
  });
});

describe('Beides zugleich — die stille Verdopplung', () => {
  /* Der Fall, um den es geht. Eine bestaetigte Jahressumme und die Buchungen
     desselben Jahres beschreiben **dasselbe Geld**. Wer sie addiert,
     verdoppelt es, und beide Zahlen sehen fuer sich plausibel aus -- dieselbe
     Doppelzaehlung wie in Issue #137. → ADR 0157, Punkt 3 */
  const beides = [
    zeile('vermieter_bestaetigt', 9_600_00),
    zeile('miete', 800_00),
    zeile('miete', 800_00),
  ];

  it('nimmt die Einzelzahlungen', () => {
    expect(istImZeitraum(beides)).toBe(1_600_00);
  });

  it('addiert die beiden Quellen nicht', () => {
    // Die Gegenprobe zur Zeile darueber: 9.600 + 1.600 waeren 11.200.
    expect(istImZeitraum(beides)).not.toBe(11_200_00);
  });

  it('nimmt die Einzelzahlungen auch dann, wenn sie weniger ergeben', () => {
    // Die feinere Angabe gewinnt, nicht die groessere. Sonst waere die Regel
    // "nimm das Maximum", und der Rueckstand verschwaende.
    expect(istImZeitraum([
      zeile('vermieter_bestaetigt', 9_600_00),
      zeile('miete', 800_00),
    ])).toBe(800_00);
  });
});

describe('Die Umstellung aendert den heutigen Fall nicht', () => {
  /* Die wichtigste Gegenprobe fuer den Vermieter: solange er eine
     Jahressumme bestaetigt und sonst nichts dasteht, kommt genau heraus, was
     bisher herauskam. Die Umstellung ermoeglicht die feinere Aufloesung und
     erzwingt sie nicht. → ADR 0157, Punkt 5 */
  it('liefert die bestaetigte Summe unveraendert', () => {
    expect(istImZeitraum([zeile('vermieter_bestaetigt', 4_812_35)])).toBe(4_812_35);
  });
});

// Issue #644: das Soll im Schritt Kosten und die Vorauszahlung im Ergebnis
// muessen dieselbe Zahl sein. Liefen sie auseinander, erschien die Differenz
// als Rueckstand, den es nicht gibt -- und nichts davon wirft.
describe('Soll im Zeitraum', () => {
  const JAHR = { von: '2025-01-01', bis: '2025-12-31' };
  const stufe = (abTag: string, bk: number, hk = 0): Vorauszahlungsstufe =>
    ({ abTag, betriebskostenCent: bk, heizkostenCent: hk });
  /** Dieselbe Lage durch den Rechenkern, als Massstab. */
  const imErgebnis = (stufen: Vorauszahlungsstufe[], von: string, bis: string): number => {
    const vz = vorauszahlungImZeitraum({
      id: 'mv', einheitId: 'e', bezeichnung: 'EG', von, bis, belegungen: [], vorauszahlungen: stufen,
    }, JAHR);
    return vz.betriebskostenCent + vz.heizkostenCent;
  };

  it('zaehlt ein ganzes Jahr mit vollen Monaten, ohne Division', () => {
    expect(sollImZeitraum([stufe('2020-01-01', 10_000)], { von: '2020-01-01', bis: '9999-12-31' }, JAHR))
      .toBe(120_000);
  });

  it('teilt den Einzugsmonat nach Tagen, wie das Ergebnis', () => {
    // Einzug am 15. Maerz: der Maerz zaehlt 17 von 31 Tagen, nicht ganz.
    const stufen = [stufe('2025-03-15', 20_000)];
    const soll = sollImZeitraum(stufen, { von: '2025-03-15', bis: '9999-12-31' }, JAHR);
    expect(soll).toBe(imErgebnis(stufen, '2025-03-15', '9999-12-31'));
    expect(soll).toBeLessThan(10 * 20_000);
    expect(soll).toBeGreaterThan(9 * 20_000);
  });

  it('teilt den Auszugsmonat nach Tagen, wie das Ergebnis', () => {
    const stufen = [stufe('2019-06-01', 15_000, 5_000)];
    const mv = { von: '2019-06-01', bis: '2025-08-10' };
    expect(sollImZeitraum(stufen, mv, JAHR)).toBe(imErgebnis(stufen, mv.von, mv.bis));
  });

  it('wechselt die Stufe mitten im Monat wie das Ergebnis', () => {
    const stufen = [stufe('2024-01-01', 10_000, 3_000), stufe('2025-07-16', 12_000, 3_500)];
    expect(sollImZeitraum(stufen, { von: '2024-01-01', bis: '9999-12-31' }, JAHR))
      .toBe(imErgebnis(stufen, '2024-01-01', '9999-12-31'));
  });

  it('rechnet Betriebs- und Heizkosten getrennt, damit die Rundung gleich bleibt', () => {
    // Zwei krumme Betraege in einem angebrochenen Monat: zusammen gerundet
    // koennte ein Cent anders herauskommen als getrennt.
    const stufen = [stufe('2025-02-11', 10_001, 3_333)];
    expect(sollImZeitraum(stufen, { von: '2025-02-11', bis: '9999-12-31' }, JAHR))
      .toBe(imErgebnis(stufen, '2025-02-11', '9999-12-31'));
  });

  it('ist null ohne Stufe und ohne Ueberschneidung mit dem Zeitraum', () => {
    expect(sollImZeitraum([], { von: '2025-01-01', bis: '9999-12-31' }, JAHR)).toBe(0);
    expect(sollImZeitraum([stufe('2020-01-01', 10_000)], { von: '2020-01-01', bis: '2024-12-31' }, JAHR))
      .toBe(0);
  });

  it('verlaengert eine spaete erste Stufe nicht rueckwaerts', () => {
    // Vertrag ab Januar, Vorauszahlung erst ab Juli bekannt: der Rechenkern
    // haelt hier an. Das Soll zeigt nur, was bekannt ist.
    expect(sollImZeitraum([stufe('2025-07-01', 10_000)], { von: '2025-01-01', bis: '9999-12-31' }, JAHR))
      .toBe(60_000);
  });
});

describe('geleisteteVorauszahlung (ADR 0303)', () => {
  const bestaetigt = (cent: number, vollstaendig = false): Zahlungszeile => ({ art: 'vermieter_bestaetigt', betragCent: cent, vollstaendig });

  it('ohne bestaetigte Summe gibt es keine Angabe, auch nicht mit Mietzahlungen', () => {
    expect(geleisteteVorauszahlung([])).toBeNull();
    expect(geleisteteVorauszahlung([zeile('miete', 90_000), zeile('nebenkosten', 10_000)])).toBeNull();
  });

  it('nimmt die bestaetigte Summe als Betrag', () => {
    expect(geleisteteVorauszahlung([bestaetigt(100_000), zeile('miete', 90_000)])).toEqual({ art: 'betrag', cent: 100_000 });
  });

  it('nimmt den Vermerk vor dem Betrag', () => {
    expect(geleisteteVorauszahlung([bestaetigt(1, true)])).toEqual({ art: 'vollstaendig' });
  });
});

describe('istImZeitraum mit dem Vermerk "vollstaendig" (ADR 0303)', () => {
  it('folgt dem Soll, das mitgegeben wird', () => {
    const z: Zahlungszeile = { art: 'vermieter_bestaetigt', betragCent: 120_000, vollstaendig: true };
    expect(istImZeitraum([z], 132_000)).toBe(132_000);
    expect(istImZeitraum([{ ...z, vollstaendig: false }], 132_000)).toBe(120_000);
  });
});

// ADR 0399, Punkt 5: eine in den Finanzen ueber das ganze Jahr vollstaendig
// bestaetigte Miete gilt auch als Vorauszahlung, fuer den Schritt Kosten und
// fuer die Abrechnung (`geleisteteVorauszahlung`).
describe('zeilenFuerVorauszahlung', () => {
  const miete = (teile: Partial<Zahlungsrohzeile> = {}): Zahlungsrohzeile => ({
    art: 'vermieter_bestaetigt', betrag_cent: 1_200_000, umfang: 'miete', miete_vollstaendig: true,
    miete_bestaetigt_bis: '2025-12-31', ...teile,
  });
  const vorschuss: Zahlungsrohzeile = { art: 'vermieter_bestaetigt', betrag_cent: 200_000, umfang: 'vorauszahlung', vorauszahlung_vollstaendig: false };

  it('macht aus der ganzen, vollstaendigen Miete eine vollstaendige Vorauszahlung', () => {
    expect(geleisteteVorauszahlung(zeilenFuerVorauszahlung([miete()], '2025-12-31'))).toEqual({ art: 'vollstaendig' });
  });

  it('nicht aus einem Betrag, nicht aus einem "bis heute" und nicht neben einer eigenen Angabe', () => {
    expect(geleisteteVorauszahlung(zeilenFuerVorauszahlung([miete({ miete_vollstaendig: false })], '2025-12-31'))).toBeNull();
    expect(geleisteteVorauszahlung(zeilenFuerVorauszahlung([miete({ miete_bestaetigt_bis: '2025-10-31' })], '2025-12-31'))).toBeNull();
    expect(geleisteteVorauszahlung(zeilenFuerVorauszahlung([miete(), vorschuss], '2025-12-31'))).toEqual({ art: 'betrag', cent: 200_000 });
  });

  it('liest eine Zeile ohne Umfang als Vorauszahlung, wie vor Migration 0140', () => {
    const alt: Zahlungsrohzeile = { art: 'vermieter_bestaetigt', betrag_cent: 0, vorauszahlung_vollstaendig: true };
    expect(geleisteteVorauszahlung(zeilenFuerVorauszahlung([alt], '2025-12-31'))).toEqual({ art: 'vollstaendig' });
    expect(istImZeitraum(zeilenFuerVorauszahlung([miete({ miete_vollstaendig: false })], '2025-12-31'))).toBeNull();
  });
});
