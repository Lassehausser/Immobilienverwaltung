// Der Betrag beim Vermieter in Teilen: nicht umlagefaehig, Leerstand, Rundung
// und Uebriges. Issue #1563, Folgen an ADR 0025 und ADR 0026.
//
// Die Teile sind zusaetzlich: `vermieterCent` bleibt, wie es war, und die vier
// Teile ergeben zusammen genau diesen Betrag. Die Oberflaeche zeigt sie, ohne
// zu rechnen.

import { describe, expect, it } from 'vitest';
import { rechneAbrechnung, type Abrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import type { EinheitFuerUmlage } from '../umlage';

const JAHR = { von: '2024-01-01', bis: '2024-12-31' };

const einheit = (id: string, zehntel = 600): EinheitFuerUmlage => ({ id, wohnflaecheZehntel: zehntel, miteigentumsanteil: 0 });

const mv = (id: string, einheitId: string, von = JAHR.von, bis = JAHR.bis): Mietverhaeltnis => ({
  id, einheitId, bezeichnung: id, von, bis,
  belegungen: [{ von, bis, personenHundertstel: 100 }],
  vorauszahlungen: [{ abTag: von, betriebskostenCent: 0, heizkostenCent: 0 }],
});

const zeile = (id: string, betragCent: number, schluessel: Kostenzeile['schluessel'], mehr: Partial<Kostenzeile> = {}): Kostenzeile => ({
  id, bezeichnung: id, betragCent, schluessel, ...mehr,
});

/** Die vier Teile ergeben genau den Betrag beim Vermieter. */
function gehtAuf(a: Abrechnung): void {
  expect((a.nichtUmlagefaehigCent) + a.leerstandCent! + a.rundungCent! + a.uebrigesCent!).toBe(a.vermieterCent);
}

describe('Der Betrag beim Vermieter in Teilen (#1563)', () => {
  it('trennt den Leerstand eines halben Jahres von der Rundung', () => {
    // Juli bis Dezember leer: 184 von 366 Tagen, 36.600 mal 184 durch 366 = 18.400.
    const a = rechneAbrechnung(JAHR, [einheit('e1')], [mv('m1', 'e1', '2024-01-01', '2024-06-30')], [
      zeile('k1', 36_600, 'wohnflaeche'),
    ]);
    expect(a.vermieterCent).toBe(18_400);
    expect(a.leerstandCent).toBe(18_400);
    expect(a.rundungCent).toBe(0);
    expect(a.uebrigesCent).toBe(0);
    gehtAuf(a);
  });

  it('zaehlt eine Wohnung, die das ganze Jahr leer steht, als Leerstand', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1'), einheit('e2')], [mv('m1', 'e1')], [
      zeile('k1', 10_000, 'einheiten'),
    ]);
    expect(a.leerstandCent).toBe(5_000);
    expect(a.rundungCent).toBe(0);
    gehtAuf(a);
  });

  it('zaehlt ein Haus, in dem niemand wohnt, auch nach Personen als Leerstand', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1'), einheit('e2')], [], [zeile('k1', 10_000, 'personen')]);
    expect(a.vermieterCent).toBe(10_000);
    expect(a.leerstandCent).toBe(10_000);
    expect(a.uebrigesCent).toBe(0);
    gehtAuf(a);
  });

  it('laesst eine Direktzuordnung ohne Anteile auch im leeren Haus unter Uebriges', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1')], [], [
      zeile('k1', 1_000, 'direktzuordnung', { vorgabe: { anteileJeEinheit: { e1: 0 } } }),
    ]);
    expect(a.uebrigesCent).toBe(1_000);
    expect(a.leerstandCent).toBe(0);
    gehtAuf(a);
  });

  it('nennt die abgeschnittenen Cent als Rundung', () => {
    // 100 Cent auf drei gleiche Wohnungen: je 33, ein Cent bleibt.
    const a = rechneAbrechnung(JAHR, [einheit('e1'), einheit('e2'), einheit('e3')],
      [mv('m1', 'e1'), mv('m2', 'e2'), mv('m3', 'e3')], [zeile('k1', 100, 'einheiten')]);
    expect(a.vermieterCent).toBe(1);
    expect(a.rundungCent).toBe(1);
    expect(a.leerstandCent).toBe(0);
    gehtAuf(a);
  });

  it('haelt die nicht umlagefaehigen Kosten aus Leerstand und Rundung heraus', () => {
    // Der Fall aus dem Issue: 120,00 € nicht umlagefaehig und Cent aus der Rundung.
    const a = rechneAbrechnung(JAHR, [einheit('e1'), einheit('e2'), einheit('e3')],
      [mv('m1', 'e1'), mv('m2', 'e2'), mv('m3', 'e3')], [
        zeile('k1', 12_000, 'nicht_umlagefaehig'),
        zeile('k2', 100, 'einheiten'),
      ]);
    expect(a.vermieterCent).toBe(12_001);
    expect(a.nichtUmlagefaehigCent).toBe(12_000);
    expect(a.rundungCent).toBe(1);
    expect(a.leerstandCent).toBe(0);
    expect(a.uebrigesCent).toBe(0);
    gehtAuf(a);
  });

  it('fuehrt einen Vorwegabzug ohne Einheit unter Uebriges, nicht als Rundung', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1')], [mv('m1', 'e1')], [
      zeile('k1', 10_000, 'wohnflaeche', { vorwegabzugCent: 2_500 }),
    ]);
    expect(a.vermieterCent).toBe(2_500);
    expect(a.uebrigesCent).toBe(2_500);
    expect(a.rundungCent).toBe(0);
    gehtAuf(a);
  });

  it('fuehrt eine Zeile, die ein Mietverhaeltnis laut Vertrag nicht traegt, unter Uebriges (ADR 0433)', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1')], [{ ...mv('m1', 'e1'), nichtUmgelegt: ['k1'] }], [
      zeile('k1', 4_000, 'wohnflaeche'),
    ]);
    expect(a.vermieterCent).toBe(4_000);
    expect(a.uebrigesCent).toBe(4_000);
    expect(a.leerstandCent).toBe(0);
    gehtAuf(a);
  });

  it('fuehrt einen Betrag des Messdienstes fuer einen Zeitraum ohne Mieter als Leerstand (ADR 0291)', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1')], [mv('m1', 'e1', '2024-01-01', '2024-06-30')], [
      zeile('k1', 1_000, 'externe_abrechnung', {
        vorgabe: {
          betraegeJeEinheit: { e1: 1_000 },
          betraegeJeNutzung: {
            e1: [
              { von: '2024-01-01', bis: '2024-06-30', betragCent: 700 },
              { von: '2024-07-01', bis: '2024-12-31', betragCent: 300 },
            ],
          },
        },
      }),
    ]);
    expect(a.vermieterCent).toBe(300);
    expect(a.leerstandCent).toBe(300);
    expect(a.rundungCent).toBe(0);
    gehtAuf(a);
  });

  it('fuehrt, was der Messdienst keiner Einheit gibt, unter Uebriges', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1'), einheit('e2')], [mv('m1', 'e1'), mv('m2', 'e2')], [
      zeile('k1', 1_000, 'externe_abrechnung', { vorgabe: { betraegeJeEinheit: { e1: 400, e2: 500 } } }),
    ]);
    expect(a.vermieterCent).toBe(100);
    expect(a.uebrigesCent).toBe(100);
    expect(a.rundungCent).toBe(0);
    gehtAuf(a);
  });

  it('geht auch mit allem zusammen auf', () => {
    const a = rechneAbrechnung(JAHR, [einheit('e1', 760), einheit('e2', 1040), einheit('e3', 1810)],
      [mv('m1', 'e1'), mv('m2', 'e2', '2024-03-15', '2024-12-31'), { ...mv('m3', 'e3'), nichtUmgelegt: ['k3'] }], [
        zeile('k1', 123_457, 'wohnflaeche'),
        zeile('k2', 9_999, 'einheiten', { vorwegabzugCent: 1_234 }),
        zeile('k3', 55_555, 'wohnflaeche'),
        zeile('k4', 7_777, 'nicht_umlagefaehig'),
      ]);
    gehtAuf(a);
    expect(a.leerstandCent).toBeGreaterThan(0);
    expect(a.rundungCent).toBeGreaterThanOrEqual(0);
    expect(a.uebrigesCent).toBeGreaterThan(1_234);
    expect(a.nichtUmlagefaehigCent).toBe(7_777);
  });
});
