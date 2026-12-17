// Eine Einheit, die nicht an der Zentralheizung haengt, faellt aus der
// Verteilung der Kosten der Zentralanlage heraus, und die Einheiten im Kreis
// tragen sie (ADR 0487, Issue #1651). Kommt ihr Warmwasser doch zentral, zahlt
// sie dort mit: zwei Gesamtflaechen.
//
// Golden Tests nach AGENTS.md Regel 5. Jeder erwartete Wert ist von Hand
// gerechnet und im Kommentar hergeleitet. Die Antwort auf die Frage nach
// Wartung und Schornsteinfeger der eigenen Therme kommt hier so an, wie der
// Server sie uebersetzt: „Mieter tragen selbst“ als `nichtUmgelegt` (ADR 0433,
// ADR 0487 Punkt 2). Die Uebersetzung selbst prueft tests/zentralheizung-1651.test.ts.

import { describe, expect, it } from 'vitest';
import { imKreis, nurEinKreis, rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import type { EinheitFuerUmlage } from '../umlage';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

/** EG 60 m², OG 80 m², DG 40 m²: zusammen 180 m², an der Anlage ohne DG 140 m². */
function einheiten(dg: Partial<EinheitFuerUmlage> = {}): EinheitFuerUmlage[] {
  return [
    { id: 'eg', wohnflaecheZehntel: 600, miteigentumsanteil: 1 },
    { id: 'og', wohnflaecheZehntel: 800, miteigentumsanteil: 1 },
    { id: 'dg', wohnflaecheZehntel: 400, miteigentumsanteil: 1, ...dg },
  ];
}

const SELBST = { zentralheizung: false, warmwasserZentral: false } as const;

function mv(id: string, einheitId: string, heizkostenCent: number, nichtUmgelegt?: string[]): Mietverhaeltnis {
  return {
    id, einheitId, bezeichnung: `Beispiel ${id}`, von: JAHR.von, bis: JAHR.bis,
    belegungen: [{ von: JAHR.von, bis: JAHR.bis, personenHundertstel: 100 }],
    vorauszahlungen: [{ abTag: JAHR.von, betriebskostenCent: 10_000, heizkostenCent }],
    ...(nichtUmgelegt ? { nichtUmgelegt } : {}),
  };
}

const HEIZUNG: Kostenzeile = { id: 'gas', bezeichnung: 'Heizkosten', betragCent: 280_000, schluessel: 'wohnflaeche', kreis: 'heizung' };
const GRUNDSTEUER: Kostenzeile = { id: 'grundsteuer', bezeichnung: 'Grundsteuer', betragCent: 90_000, schluessel: 'wohnflaeche' };
const WARTUNG: Kostenzeile = { id: 'wartung', bezeichnung: 'Wartung der Heizungsanlage', betragCent: 28_000, schluessel: 'wohnflaeche', kreis: 'anlage' };

function zeile(m: { zeilen: { kostenzeileId: string }[] }, id: string) {
  return m.zeilen.find((z) => z.kostenzeileId === id);
}

describe('Wer im Kreis liegt', () => {
  it('ohne Angabe haengt jede Einheit an beidem', () => {
    const e: EinheitFuerUmlage = { id: 'x', wohnflaecheZehntel: 1, miteigentumsanteil: 1 };
    expect(['heizung', 'warmwasser', 'verbunden', 'anlage'].map((k) => imKreis(e, k as 'heizung'))).toEqual([true, true, true, true]);
    expect(nurEinKreis(e)).toBe(false);
  });

  it('nur am Warmwasser: drin beim Warmwasser und bei der Anlage, draussen bei der Heizung', () => {
    const e = { zentralheizung: false, warmwasserZentral: true };
    expect([imKreis(e, 'heizung'), imKreis(e, 'warmwasser'), imKreis(e, 'anlage')]).toEqual([false, true, true]);
    expect(nurEinKreis(e)).toBe(true);
  });
});

describe('Drei Einheiten, eine haengt nicht an der Zentralheizung (ADR 0487, Punkt 5)', () => {
  it('die beiden anderen tragen die Kosten der Anlage, die Grundsteuer bleibt beim ganzen Objekt', () => {
    // Heizkosten 2.800,00 € auf 140 m²: EG 2.800 × 60/140 = 1.200,00 €,
    // OG 2.800 × 80/140 = 1.600,00 €. DG nichts.
    // Wartung 280,00 € ebenso: EG 120,00 €, OG 160,00 €.
    // Grundsteuer 900,00 € auf 180 m²: EG 300,00 €, OG 400,00 €, DG 200,00 €.
    const a = rechneAbrechnung(
      JAHR, einheiten(SELBST), [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 0)],
      [HEIZUNG, GRUNDSTEUER, WARTUNG],
    );
    const [eg, og, dg] = a.jeMietverhaeltnis;
    expect(eg.summeCent).toBe(162_000);
    expect(og.summeCent).toBe(216_000);
    expect(dg.summeCent).toBe(20_000);
    // Nichts bleibt beim Vermieter: 1.620 + 2.160 + 200 = 3.980 = 2.800 + 900 + 280.
    expect(a.vermieterCent).toBe(0);
    expect(eg.summeCent + og.summeCent + dg.summeCent).toBe(a.gesamtCent);

    // Die kleinere Gesamtflaeche steht an der Zeile, mit der Einheit ausserhalb.
    expect(zeile(eg, 'gas')).toMatchObject({ anteilCent: 120_000, bezugGesamt: 1_400, bezugWohnung: 600, versorgung: { kreis: 'heizung', ohneEinheiten: ['dg'] } });
    expect(zeile(og, 'wartung')).toMatchObject({ anteilCent: 16_000, bezugGesamt: 1_400, versorgung: { kreis: 'anlage', ohneEinheiten: ['dg'] } });
    expect(zeile(eg, 'grundsteuer')).toMatchObject({ anteilCent: 30_000, bezugGesamt: 1_800 });
    expect(zeile(eg, 'grundsteuer')!).not.toHaveProperty('versorgung');
    // DG kennt die Zeilen der Anlage nicht.
    expect(dg.zeilen.map((z) => z.kostenzeileId)).toEqual(['grundsteuer']);

    // Die Vorauszahlung Heizkosten wird immer gutgeschrieben (Punkt 3):
    // EG 12 × (100 + 150) = 3.000,00 €, Ergebnis 1.620 − 3.000 = −1.380,00 €.
    expect(eg.ergebnisCent).toBe(-138_000);
    // DG 12 × 100 = 1.200,00 €, Ergebnis 200 − 1.200 = −1.000,00 €.
    expect(dg.ergebnisCent).toBe(-100_000);
    expect(a.ohneVersorgteEinheit).toBeUndefined();
  });

  it('ohne die Angabe rechnet dasselbe Objekt wie bisher ueber alle drei', () => {
    // Heizkosten 2.800,00 € auf 180 m²: EG 933,33 €, OG 1.244,44 €,
    // DG 622,22 €, zusammen 2.799,99 €; der Cent geht an den Vermieter.
    const a = rechneAbrechnung(
      JAHR, einheiten(), [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 0)], [HEIZUNG],
    );
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual([93_333, 124_444, 62_222]);
    expect(a.vermieterCent).toBe(1);
    expect(zeile(a.jeMietverhaeltnis[0], 'gas')!).not.toHaveProperty('versorgung');
  });

  it('eine leere, angeschlossene Einheit bleibt im Kreis, ihren Anteil traegt der Vermieter (Punkt 7)', () => {
    // OG steht leer. Der Kreis bleibt 140 m², EG wie oben 1.200,00 € und
    // 120,00 €, dazu Grundsteuer 300,00 € = 1.620,00 €.
    // Beim Vermieter: OG 1.600,00 € + 160,00 € + 400,00 € = 2.160,00 €.
    const a = rechneAbrechnung(
      JAHR, einheiten(SELBST), [mv('a', 'eg', 15_000), mv('c', 'dg', 0)], [HEIZUNG, GRUNDSTEUER, WARTUNG],
    );
    const [eg, dg] = a.jeMietverhaeltnis;
    expect(eg.summeCent).toBe(162_000);
    expect(dg.summeCent).toBe(20_000);
    expect(a.vermieterCent).toBe(216_000);
    expect(zeile(eg, 'gas')).toMatchObject({ bezugGesamt: 1_400 });
  });

  it('der Messdienst hat verteilt: seine Betraege gelten, die Angabe aendert nichts (Punkt 8)', () => {
    const extern: Kostenzeile = {
      id: 'ista', bezeichnung: 'Heiz- und Warmwasserkosten', betragCent: 300_000, schluessel: 'externe_abrechnung', kreis: 'verbunden',
      vorgabe: { betraegeJeEinheit: { eg: 110_000, og: 150_000, dg: 40_000 } },
    };
    // Auch im gemischten Fall: der Betrag ist schon geteilt.
    const a = rechneAbrechnung(
      JAHR, einheiten({ zentralheizung: false, warmwasserZentral: true }),
      [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 0)], [extern],
    );
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual([110_000, 150_000, 40_000]);
    expect(zeile(a.jeMietverhaeltnis[2], 'ista')!).not.toHaveProperty('versorgung');
  });
});

describe('Gemischter Fall: Heizung aus der eigenen Therme, Warmwasser zentral (Punkt 6)', () => {
  const GEMISCHT = { zentralheizung: false, warmwasserZentral: true } as const;
  const WARMWASSER: Kostenzeile = { id: 'ww', bezeichnung: 'Warmwasserkosten', betragCent: 90_000, schluessel: 'wohnflaeche', kreis: 'warmwasser' };
  const MESSDIENST: Kostenzeile = { id: 'messdienst', bezeichnung: 'Messdienst', betragCent: 36_000, schluessel: 'wohnflaeche', kreis: 'anlage' };

  it('zwei Gesamtflaechen: 140 m² bei der Heizung, 180 m² beim Warmwasser und beim Messdienst', () => {
    // Heizkosten 2.800,00 € auf 140 m²: EG 1.200,00 €, OG 1.600,00 €.
    // Warmwasser 900,00 € auf 180 m²: EG 300,00 €, OG 400,00 €, DG 200,00 €.
    // Messdienst 360,00 € ueber beide Kreise, 180 m²: EG 120,00 €,
    // OG 160,00 €, DG 80,00 €.
    const a = rechneAbrechnung(
      JAHR, einheiten(GEMISCHT), [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 5_000)],
      [HEIZUNG, WARMWASSER, MESSDIENST],
    );
    const [eg, og, dg] = a.jeMietverhaeltnis;
    expect(eg.summeCent).toBe(162_000);
    expect(og.summeCent).toBe(216_000);
    expect(dg.summeCent).toBe(28_000);
    expect(a.vermieterCent).toBe(0);
    expect(zeile(eg, 'gas')).toMatchObject({ bezugGesamt: 1_400, versorgung: { kreis: 'heizung', ohneEinheiten: ['dg'] } });
    expect(zeile(eg, 'ww')).toMatchObject({ bezugGesamt: 1_800, anteilCent: 30_000 });
    expect(zeile(eg, 'ww')!).not.toHaveProperty('versorgung');
    expect(zeile(dg, 'messdienst')).toMatchObject({ anteilCent: 8_000, bezugGesamt: 1_800 });
    expect(dg.zeilen.map((z) => z.kostenzeileId)).toEqual(['ww', 'messdienst']);
  });

  it('der umgekehrte Fall: Heizung zentral, Warmwasser aus dem Durchlauferhitzer', () => {
    // Heizkosten auf 180 m²: EG 933,33 €, OG 1.244,44 €, DG 622,22 €, Rest 1 Cent.
    // Warmwasser 900,00 € auf 140 m²: EG 385,71 €, OG 514,28 €, Rest 1 Cent.
    const a = rechneAbrechnung(
      JAHR, einheiten({ zentralheizung: true, warmwasserZentral: false }),
      [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 5_000)], [HEIZUNG, WARMWASSER],
    );
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual([93_333 + 38_571, 124_444 + 51_428, 62_222]);
    expect(a.vermieterCent).toBe(2);
  });

  it('Heiz- und Warmwasserkosten in einem Betrag halten an, statt still verteilt zu werden', () => {
    const verbunden: Kostenzeile = { id: 'beides', bezeichnung: 'Heiz- und Warmwasserkosten', betragCent: 370_000, schluessel: 'wohnflaeche', kreis: 'verbunden' };
    expect(() => rechneAbrechnung(JAHR, einheiten(GEMISCHT), [mv('a', 'eg', 15_000)], [verbunden]))
      .toThrow(/die Einheit dg hängt nur an der Heizung oder nur am Warmwasser.*getrennt anzugeben/);
  });

  it('haengt keine Einheit nur an einem Kreis, geht der verbundene Betrag auf die angeschlossenen', () => {
    // 3.700,00 € auf 140 m²: EG 1.585,71 €, OG 2.114,28 €, Rest 1 Cent.
    const verbunden: Kostenzeile = { id: 'beides', bezeichnung: 'Heiz- und Warmwasserkosten', betragCent: 370_000, schluessel: 'wohnflaeche', kreis: 'verbunden' };
    const a = rechneAbrechnung(JAHR, einheiten(SELBST), [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 0)], [verbunden]);
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual([158_571, 211_428, 0]);
    expect(a.vermieterCent).toBe(1);
  });
});

describe('Schornsteinfeger der Zentrale und der eigenen Therme, mit beiden Antworten (Punkt 2 und 5)', () => {
  // Die Rechnung der Zentrale 140,00 € nach Wohnflaeche, Kreis Anlage: EG
  // 60,00 €, OG 80,00 €. Die Therme im DG 90,00 €, dem DG direkt zugeordnet:
  // sie umgeht den Kreis.
  const ZENTRALE: Kostenzeile = { id: 'kehren', bezeichnung: 'Schornsteinreinigung', betragCent: 14_000, schluessel: 'wohnflaeche', kreis: 'anlage' };
  const THERME: Kostenzeile = {
    id: 'therme', bezeichnung: 'Schornsteinreinigung', betragCent: 9_000, schluessel: 'direktzuordnung', kreis: 'anlage', vorgabe: { einheitId: 'dg' },
  };

  it('„Vermieter zahlt und legt um“: die Therme geht an die Mieter im DG', () => {
    const a = rechneAbrechnung(JAHR, einheiten(SELBST), [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 0)], [ZENTRALE, THERME]);
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual([6_000, 8_000, 9_000]);
    expect(a.vermieterCent).toBe(0);
    expect(zeile(a.jeMietverhaeltnis[2], 'therme')).toMatchObject({ anteilCent: 9_000, bezugGesamt: null });
    expect(zeile(a.jeMietverhaeltnis[2], 'therme')!).not.toHaveProperty('versorgung');
  });

  it('„Mieter tragen selbst“: nicht umgelegt, die 90,00 € traegt der Vermieter', () => {
    const a = rechneAbrechnung(JAHR, einheiten(SELBST), [mv('a', 'eg', 15_000), mv('b', 'og', 20_000), mv('c', 'dg', 0, ['therme'])], [ZENTRALE, THERME]);
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual([6_000, 8_000, 0]);
    expect(a.vermieterCent).toBe(9_000);
    expect(zeile(a.jeMietverhaeltnis[2], 'therme')).toMatchObject({ anteilCent: 0, nichtUmgelegtCent: 9_000 });
  });
});

describe('Das Reihenhaus: eine Einheit mit eigener Therme', () => {
  const RH: EinheitFuerUmlage[] = [{ id: 'rh', wohnflaecheZehntel: 1_200, miteigentumsanteil: 1, ...SELBST }];
  const ZEILEN: Kostenzeile[] = [
    { id: 'grundsteuer', bezeichnung: 'Grundsteuer', betragCent: 60_000, schluessel: 'wohnflaeche' },
    { id: 'kehren', bezeichnung: 'Schornsteinreinigung', betragCent: 8_500, schluessel: 'direktzuordnung', kreis: 'anlage', vorgabe: { einheitId: 'rh' } },
    { id: 'wartung', bezeichnung: 'Wartung der Heizungsanlage', betragCent: 15_000, schluessel: 'direktzuordnung', kreis: 'anlage', vorgabe: { einheitId: 'rh' } },
    // Eine Gasrechnung am Objekt, nach Wohnflaeche: an der Zentralheizung
    // haengt keine Einheit, niemand traegt sie (Sollwert 3 aus #1651).
    { id: 'gas', bezeichnung: 'Heizkosten', betragCent: 120_000, schluessel: 'wohnflaeche', kreis: 'heizung' },
  ];
  // Kaltmiete und Vorauszahlung wie im Vertrag: Betriebskosten 120,00 €, Heizkosten 0 €.
  const MIETER: Mietverhaeltnis = {
    id: 'rh-mv', einheitId: 'rh', bezeichnung: 'Beispiel Reihenhaus', von: '2008-08-15', bis: '9999-12-31',
    belegungen: [{ von: '2008-08-15', bis: '9999-12-31', personenHundertstel: 200 }],
    vorauszahlungen: [{ abTag: '2008-08-15', betriebskostenCent: 12_000, heizkostenCent: 0 }],
  };

  it('„Vermieter legt um“: Grundsteuer, Schornsteinfeger und Wartung bei den Mietern, das Gas beim Vermieter', () => {
    // 600,00 € + 85,00 € + 150,00 € = 835,00 €; Vorauszahlung 12 × 120,00 € =
    // 1.440,00 €; Ergebnis −605,00 €. Die Gasrechnung 1.200,00 € traegt der
    // Vermieter, und das Ergebnis nennt sie.
    const a = rechneAbrechnung(JAHR, RH, [MIETER], ZEILEN);
    const [m] = a.jeMietverhaeltnis;
    expect(m.summeCent).toBe(83_500);
    expect(m.vorauszahlungHeizkostenCent).toBe(0);
    expect(m.ergebnisCent).toBe(-60_500);
    expect(m.zeilen.map((z) => z.kostenzeileId)).toEqual(['grundsteuer', 'kehren', 'wartung']);
    expect(a.vermieterCent).toBe(120_000);
    expect(a.ohneVersorgteEinheit).toEqual([{ kostenzeileId: 'gas', betragCent: 120_000 }]);
  });

  it('„Mieter tragen selbst“: nur die Grundsteuer', () => {
    // 600,00 €; Ergebnis 600 − 1.440 = −840,00 €. Beim Vermieter 1.200,00 € +
    // 85,00 € + 150,00 € = 1.435,00 €.
    const a = rechneAbrechnung(JAHR, RH, [{ ...MIETER, nichtUmgelegt: ['kehren', 'wartung'] }], ZEILEN);
    expect(a.jeMietverhaeltnis[0].summeCent).toBe(60_000);
    expect(a.jeMietverhaeltnis[0].ergebnisCent).toBe(-84_000);
    expect(a.vermieterCent).toBe(143_500);
  });
});
