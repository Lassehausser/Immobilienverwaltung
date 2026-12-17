// Die Bezugsgroessen, die der Rechenkern neben den Betraegen ausgibt.
// ADR 0246.
//
// Sie sind keine Rechnung, sondern die Gewichte, mit denen schon verteilt
// wurde. Geprueft wird deshalb zweierlei: dass sie stimmen, von Hand
// hergeleitet, und dass die Betraege sich durch sie nicht aendern. Die
// Betraege selbst halten die Golden Tests daneben.

import { describe, expect, it } from 'vitest';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import { gewichteNachSchluessel, verteileNachSchluessel, type EinheitFuerUmlage } from '../umlage';

/** 1. August bis 31. Juli, 365 Tage. */
const JAHR = { von: '2024-08-01', bis: '2025-07-31' };

/** EG 70,0 m², OG 50,0 m². */
const HAUS: EinheitFuerUmlage[] = [
  { id: 'eg', wohnflaecheZehntel: 700, miteigentumsanteil: 3 },
  { id: 'og', wohnflaecheZehntel: 500, miteigentumsanteil: 2 },
];

function mv(id: string, einheitId: string, von: string, personenHundertstel: number): Mietverhaeltnis {
  return {
    id, einheitId, bezeichnung: id, von, bis: JAHR.bis,
    belegungen: [{ von, bis: JAHR.bis, personenHundertstel }],
    vorauszahlungen: [{ abTag: von, betriebskostenCent: 10_000, heizkostenCent: 0 }],
  };
}

// EG das ganze Jahr mit zwei Personen, OG erst ab dem 1. Februar mit einer.
const MIETER = [mv('a', 'eg', '2024-08-01', 200), mv('b', 'og', '2025-02-01', 100)];

const ZEILEN: Kostenzeile[] = [
  { id: 'k1', bezeichnung: 'Grundsteuer', betragCent: 120_000, schluessel: 'wohnflaeche' },
  { id: 'k2', bezeichnung: 'Allgemeinstrom', betragCent: 30_000, schluessel: 'einheiten' },
  { id: 'k3', bezeichnung: 'Müllabfuhr', betragCent: 60_000, schluessel: 'personen' },
  { id: 'k4', bezeichnung: 'Hausgeld', betragCent: 50_000, schluessel: 'miteigentumsanteile' },
  { id: 'k5', bezeichnung: 'Reparatur', betragCent: 9_000, schluessel: 'direktzuordnung', vorgabe: { einheitId: 'eg' } },
  { id: 'k6', bezeichnung: 'Heizung', betragCent: 80_000, schluessel: 'externe_abrechnung', vorgabe: { betraegeJeEinheit: { eg: 50_000, og: 30_000 } } },
  { id: 'k7', bezeichnung: 'Verwaltung', betragCent: 20_000, schluessel: 'nicht_umlagefaehig' },
];

const ergebnis = rechneAbrechnung(JAHR, HAUS, MIETER, ZEILEN);
const zeile = (mvId: string, k: string) =>
  ergebnis.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === mvId)!.zeilen.find((z) => z.kostenzeileId === k)!;

describe('Bezugsgroessen je Zeile', () => {
  it('Wohnflaeche: das ganze Haus und die Wohnung in Zehntel-m²', () => {
    // 70,0 + 50,0 = 120,0 m².
    expect([zeile('a', 'k1').bezugGesamt, zeile('a', 'k1').bezugWohnung]).toEqual([1200, 700]);
    expect([zeile('b', 'k1').bezugGesamt, zeile('b', 'k1').bezugWohnung]).toEqual([1200, 500]);
  });

  it('Wohnungen: die Zahl der Wohnungen und eine', () => {
    expect([zeile('a', 'k2').bezugGesamt, zeile('a', 'k2').bezugWohnung]).toEqual([2, 1]);
  });

  it('Personen: skalierte Personentage, mit dem Leerstand nach Hausdurchschnitt', () => {
    // 01.08. bis 31.01. sind 184 Tage, 01.02. bis 31.07. 181 Tage.
    // EG: 200 Hundertstel an 365 Tagen               = 73.000
    // OG: leer bis Januar, zaehlt mit dem Durchschnitt der bewohnten
    //     (nur EG, 200) an 184 Tagen = 36.800, dann 100 an 181 Tagen
    //     = 18.100, zusammen                           = 54.900
    // Haus: 127.900. Der Faktor ist 1, weil nur eine Wohnung bewohnt war,
    // als die andere leer stand; die Skala ist 100 je Person und Tag.
    expect([zeile('a', 'k3').bezugGesamt, zeile('a', 'k3').bezugWohnung]).toEqual([127_900, 73_000]);
    expect(zeile('b', 'k3').bezugWohnung).toBe(54_900);
    expect(ergebnis.personenSkala).toBe(100);
    // Als Personen im Durchschnitt: 73.000 / (100 × 365) = 2.
    expect(73_000 / (ergebnis.personenSkala! * 365)).toBe(2);
  });

  it('Miteigentumsanteile: die Gewichte, wie sie hereinkamen', () => {
    expect([zeile('a', 'k4').bezugGesamt, zeile('a', 'k4').bezugWohnung]).toEqual([5, 3]);
  });

  it('keine Groesse bei Direktzuordnung und externer Abrechnung', () => {
    expect([zeile('a', 'k5').bezugGesamt, zeile('a', 'k5').bezugWohnung]).toEqual([null, null]);
    expect([zeile('a', 'k6').bezugGesamt, zeile('a', 'k6').bezugWohnung]).toEqual([null, null]);
  });

  it('keine Groesse bei nicht umlagefaehigen Zeilen', () => {
    expect([zeile('a', 'k7').bezugGesamt, zeile('a', 'k7').bezugWohnung]).toEqual([null, null]);
  });
});

describe('Eine Quelle fuer Rechnung und Dokument', () => {
  it('der Anteil der Wohnung ist genau die Verteilung nach den ausgegebenen Gewichten', () => {
    for (const k of ZEILEN.filter((z) => ['wohnflaeche', 'einheiten', 'miteigentumsanteile'].includes(z.schluessel))) {
      const gewichte = gewichteNachSchluessel(k.schluessel, HAUS)!;
      const verteilt = verteileNachSchluessel(k.betragCent, k.schluessel, HAUS);
      expect(zeile('a', k.id).bezugWohnung).toBe(gewichte[0]);
      expect(zeile('a', k.id).anteilWohnungCent).toBe(verteilt.anteile[0]);
    }
  });

  it('die Grundsteuer: 1.200,00 € × 700 / 1.200 = 700,00 € fuer das EG', () => {
    expect(zeile('a', 'k1').anteilWohnungCent).toBe(70_000);
  });

  it('gewichteNachSchluessel nennt null genau dort, wo nicht nach einer Groesse verteilt wird', () => {
    expect(gewichteNachSchluessel('direktzuordnung', HAUS)).toBeNull();
    expect(gewichteNachSchluessel('externe_abrechnung', HAUS)).toBeNull();
    expect(gewichteNachSchluessel('nicht_umlagefaehig', HAUS)).toBeNull();
    expect(gewichteNachSchluessel('verbrauch', HAUS, { verbrauchJeEinheit: { eg: 7 } })).toEqual([7, 0]);
  });
});
