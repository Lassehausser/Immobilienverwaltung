// Einheiten von einzelnen Kostenarten ausnehmen. ADR 0510, Issue #1763.
//
// Der Fall aus dem Testlauf vom 2026-11-16: ein Haus mit zwei vermieteten
// Wohnungen und einer Werkstatt, die der Vermieter selbst nutzt. Beim Muell
// und bei den Rauchwarnmeldern zaehlt die Werkstatt nicht mit.
//
// Die Sollwerte stehen im Issue. Wo das System nach ADR 0025 abschneidet und
// der Cent beim Vermieter bleibt, steht hier der Wert des Systems, und der
// Kommentar nennt die Abweichung von der Vergleichsabrechnung.

import { describe, expect, it } from 'vitest';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import type { EinheitFuerUmlage } from '../umlage';

const JAHR = { von: '2025-10-01', bis: '2026-09-30' };

const einheit = (id: string, zehntel: number): EinheitFuerUmlage => ({ id, wohnflaecheZehntel: zehntel, miteigentumsanteil: 0 });
const EINHEITEN = [einheit('og1', 740), einheit('dg', 800), einheit('werkstatt', 400)];

const mv = (id: string, einheitId: string, von: string, bis: string): Mietverhaeltnis => ({
  id, einheitId, bezeichnung: id, von, bis,
  belegungen: [{ von, bis, personenHundertstel: 100 }],
  vorauszahlungen: [{ abTag: von, betriebskostenCent: 0, heizkostenCent: 0 }],
});
// Die Werkstatt hat kein Mietverhaeltnis.
const MVS = [
  mv('vormieterin', 'og1', '2025-10-01', '2026-03-31'),
  mv('nachmieter', 'og1', '2026-04-01', '2026-09-30'),
  mv('dg-mieter', 'dg', '2025-10-01', '2026-09-30'),
];

const zeile = (id: string, betragCent: number, schluessel: Kostenzeile['schluessel'], vorgabe?: Kostenzeile['vorgabe']): Kostenzeile => ({
  id, bezeichnung: id, betragCent, schluessel, ...(vorgabe ? { vorgabe } : {}),
});

const anteilVon = (a: ReturnType<typeof rechneAbrechnung>, mvId: string, zeileId: string) =>
  a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === mvId)!.zeilen.find((z) => z.kostenzeileId === zeileId)!;

describe('Einheit bei einer Kostenart herausnehmen (#1763)', () => {
  it('heute: die leere Werkstatt zaehlt beim Muell mit dem Hausdurchschnitt und traegt ein Drittel', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, MVS, [zeile('muell', 35_460, 'personen')]);
    expect(anteilVon(a, 'dg-mieter', 'muell').anteilWohnungCent).toBe(11_820);
    expect(a.leerstandCent).toBe(11_820);
  });

  it('Muell nach Personen ohne Werkstatt: je Wohnung 177,30 €, das 1. OG nach Mietzeit', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, MVS, [
      zeile('muell', 35_460, 'personen', { ohneEinheiten: ['werkstatt'] }),
    ]);
    const dg = anteilVon(a, 'dg-mieter', 'muell');
    const vor = anteilVon(a, 'vormieterin', 'muell');
    const nach = anteilVon(a, 'nachmieter', 'muell');
    expect(dg.anteilWohnungCent).toBe(17_730);
    expect(dg.anteilCent).toBe(17_730);
    expect(vor.anteilWohnungCent).toBe(17_730);
    // 182 und 183 von 365 Tagen, abgeschnitten (ADR 0025): 88,40 € und
    // 88,89 €, ein Cent bleibt beim Vermieter.
    expect(vor.anteilCent).toBe(8_840);
    expect(nach.anteilCent).toBe(8_889);
    // Kein Leerstand: die Werkstatt zaehlt bei dieser Zeile gar nicht.
    expect(a.leerstandCent).toBe(0);
    expect(a.vermieterCent).toBe(1);
    // Die Bezugsgroesse ist die beiden Wohnungen, und das Ergebnis nennt die Ausnahme.
    expect(dg.bezugWohnung! * 2).toBe(dg.bezugGesamt);
    expect(dg.ohneEinheiten).toEqual(['werkstatt']);
  });

  it('Rauchwarnmelder nach Anzahl: DG 2, 1. OG 3, Werkstatt keiner', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, MVS, [
      zeile('rwm', 2_374, 'direktzuordnung', {
        anteileJeEinheit: { dg: 2, og1: 3, werkstatt: 0 }, anteileHerkunft: 'hand', anteileBezeichnung: 'Rauchwarnmelder',
      }),
    ]);
    const dg = anteilVon(a, 'dg-mieter', 'rwm');
    const vor = anteilVon(a, 'vormieterin', 'rwm');
    // Die Vergleichsabrechnung rundet auf 9,50 €; das System schneidet ab
    // (ADR 0025): 23,74 x 2 / 5 = 9,496 → 9,49 €, ein Cent beim Vermieter.
    expect(dg.anteilWohnungCent).toBe(949);
    expect(vor.anteilWohnungCent).toBe(1_424);
    expect(dg.bezugWohnung).toBe(2);
    expect(dg.bezugGesamt).toBe(5);
    expect(dg.anteileBezeichnung).toBe('Rauchwarnmelder');
  });

  it('nimmt auch nach Flaeche heraus: die Werkstatt traegt dann nichts, die Wohnungen alles', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, MVS, [
      zeile('k', 15_400, 'wohnflaeche', { ohneEinheiten: ['werkstatt'] }),
    ]);
    expect(anteilVon(a, 'dg-mieter', 'k').anteilWohnungCent).toBe(8_000);
    expect(anteilVon(a, 'vormieterin', 'k').anteilWohnungCent).toBe(7_400);
    expect(anteilVon(a, 'dg-mieter', 'k').bezugGesamt).toBe(1_540);
  });

  it('weist ab, wenn alle Einheiten herausgenommen sind', () => {
    expect(() => rechneAbrechnung(JAHR, EINHEITEN, MVS, [
      zeile('k', 1_000, 'einheiten', { ohneEinheiten: ['dg', 'og1', 'werkstatt'] }),
    ])).toThrow(/alle Einheiten herausgenommen/);
  });

  it('weist eine fremde Einheit ab, statt sie still zu uebergehen', () => {
    expect(() => rechneAbrechnung(JAHR, EINHEITEN, MVS, [
      zeile('k', 1_000, 'einheiten', { ohneEinheiten: ['gibt-es-nicht'] }),
    ])).toThrow(/nicht gibt/);
  });

  it('laesst eine Zeile ohne Ausnahme wie bisher', () => {
    const mit = rechneAbrechnung(JAHR, EINHEITEN, MVS, [zeile('k', 15_400, 'wohnflaeche', { ohneEinheiten: [] })]);
    const ohne = rechneAbrechnung(JAHR, EINHEITEN, MVS, [zeile('k', 15_400, 'wohnflaeche')]);
    expect(mit).toEqual(ohne);
  });
});
