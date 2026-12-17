// Kostenzeilen vor dem Verteilen zusammenfassen. ADR 0347.
//
// Golden Tests nach AGENTS.md Regel 5. Jeder erwartete Wert ist von Hand
// gerechnet und im Kommentar hergeleitet. Der Fall der ersten drei Faelle ist
// der aus dem Testlauf vom 2026-10-12 (Issue #1033): neun Einsaetze des
// Hausmeisterdienstes zu je 95,20 Euro, nach Wohnungen auf drei Wohnungen.
// Die Namen sind erfunden.

import { describe, expect, it } from 'vitest';
import { rechneAbrechnung, type Kostenzeile, type Mietverhaeltnis } from '../abrechnung';
import { fasseKostenzeilenZusammen } from '../zusammenfassen';
import type { EinheitFuerUmlage } from '../umlage';

const JAHR = { von: '2025-08-01', bis: '2026-07-31' };

/** Drei Wohnungen, 181 / 104 / 76 m². */
const DREI: EinheitFuerUmlage[] = [
  { id: 'eg', wohnflaecheZehntel: 1810, miteigentumsanteil: 1 },
  { id: 'og', wohnflaecheZehntel: 1040, miteigentumsanteil: 1 },
  { id: 'dg', wohnflaecheZehntel: 760, miteigentumsanteil: 1 },
];

function mv(id: string, einheitId: string): Mietverhaeltnis {
  return {
    id, einheitId, bezeichnung: id, von: '2020-01-01', bis: '9999-12-31',
    belegungen: [{ von: '2020-01-01', bis: '9999-12-31', personenHundertstel: 100 }],
    vorauszahlungen: [{ abTag: '2020-01-01', betriebskostenCent: 0, heizkostenCent: 0 }],
  };
}
const MIETER = [mv('m-eg', 'eg'), mv('m-og', 'og'), mv('m-dg', 'dg')];

/** Eine Kostenzeile; `gruppe` ist hier ein eigenes Feld, im Server Kostenart und Lieferant. */
type Zeile = Kostenzeile & { gruppe: string };
const zeile = (id: string, betragCent: number, teile: Partial<Zeile> = {}): Zeile => ({
  id, bezeichnung: 'Gebäudereinigung (Beispiel Hausdienst)', betragCent, schluessel: 'einheiten', gruppe: 'reinigung', ...teile,
});
const nachGruppe = (z: Zeile) => z.gruppe;

/** Neun Einsaetze zu je 95,20 Euro. */
const NEUN = Array.from({ length: 9 }, (_, i) => zeile(`r${i + 1}`, 9_520));

function anteile(zeilen: Kostenzeile[]) {
  const a = rechneAbrechnung(JAHR, DREI, MIETER, zeilen);
  return {
    jeMieter: Object.fromEntries(a.jeMietverhaeltnis.map((m) => [m.mietverhaeltnisId, m.summeCent])),
    vermieterCent: a.vermieterCent,
    zeilen: a.jeMietverhaeltnis[0].zeilen,
  };
}

describe('Der Fall aus dem Testlauf: neun Einsaetze, eine Zeile', () => {
  it('einzeln verteilt: 9 x 31,73 = 285,57 Euro je Wohnung, 9 Cent beim Vermieter (bis zum 2026-10-13)', () => {
    // 9.520 / 3 = 3.173,33 -> 3.173 je Wohnung und Zeile, Rest 1 Cent je Zeile.
    //   9 x 3.173 = 28.557 je Wohnung; Rest 9 x 1 = 9 Cent.
    const r = anteile(NEUN);
    expect(r.jeMieter).toEqual({ 'm-eg': 28_557, 'm-og': 28_557, 'm-dg': 28_557 });
    expect(r.vermieterCent).toBe(9);
  });

  it('zusammengefasst: 856,80 / 3 = 285,60 Euro je Wohnung, nichts beim Vermieter (ADR 0347)', () => {
    // 9 x 9.520 = 85.680; 85.680 / 3 = 28.560 ohne Rest.
    const r = anteile(fasseKostenzeilenZusammen(NEUN, nachGruppe));
    expect(r.jeMieter).toEqual({ 'm-eg': 28_560, 'm-og': 28_560, 'm-dg': 28_560 });
    expect(r.vermieterCent).toBe(0);
    expect(r.zeilen).toHaveLength(1);
    expect(r.zeilen[0]).toMatchObject({ kostenzeileId: 'r1', betragGesamtCent: 85_680, anteilCent: 28_560 });
  });

  it('nennt im Ergebnis alle Kostenzeilen, die eigene zuerst', () => {
    const [z] = anteile(fasseKostenzeilenZusammen(NEUN, nachGruppe)).zeilen;
    expect(z.zusammengefasstAus).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9']);
    // Eine Zeile, die allein steht, traegt das Feld nicht.
    expect(anteile([zeile('allein', 9_520)]).zeilen[0]).not.toHaveProperty('zusammengefasstAus');
  });
});

describe('Nach Wohnflaeche: der Anteil an der Summe', () => {
  it('zwei Zeilen des Schornsteinfegers, 101,05 + 39,20 = 140,25 Euro auf 361 m²', () => {
    // Abgeschnitten auf zwei Stellen.
    // Einzeln:  10.105 * 1810/3610 = 5.066,49 -> 5.066;  3.920 * 1810/3610 = 1.965,42 -> 1.965  => 7.031
    //           10.105 * 1040/3610 = 2.911,13 -> 2.911;  3.920 * 1040/3610 = 1.129,30 -> 1.129  => 4.040
    //           10.105 *  760/3610 = 2.127,36 -> 2.127;  3.920 *  760/3610 =   825,26 ->   825  => 2.952
    //           Rest: 1 + 1 = 2 Cent.
    // Summe:    14.025 * 1810/3610 = 7.031,92 -> 7.031
    //           14.025 * 1040/3610 = 4.040,44 -> 4.040
    //           14.025 *  760/3610 = 2.952,63 -> 2.952
    //           Rest: 14.025 - 14.023 = 2 Cent.
    // Hier ergibt beides dasselbe; die Zeile laesst sich jetzt aber nachrechnen.
    const zwei = [
      zeile('s1', 10_105, { schluessel: 'wohnflaeche', gruppe: 'schornstein' }),
      zeile('s2', 3_920, { schluessel: 'wohnflaeche', gruppe: 'schornstein' }),
    ];
    const einzeln = anteile(zwei);
    const zusammen = anteile(fasseKostenzeilenZusammen(zwei, nachGruppe));
    expect(einzeln.jeMieter).toEqual({ 'm-eg': 7_031, 'm-og': 4_040, 'm-dg': 2_952 });
    expect(einzeln.vermieterCent).toBe(2);
    expect(zusammen.jeMieter).toEqual({ 'm-eg': 7_031, 'm-og': 4_040, 'm-dg': 2_952 });
    expect(zusammen.vermieterCent).toBe(2);
  });

  it('kein Mieter traegt mehr als seinen rechnerischen Anteil an der Summe (ADR 0025)', () => {
    // 3 x 3.333 Cent nach Flaeche: Summe 9.999, rechnerisch 9.999 * 1810/3610 = 5.013,32.
    const drei = ['a', 'b', 'c'].map((id) => zeile(id, 3_333, { schluessel: 'wohnflaeche' }));
    const r = anteile(fasseKostenzeilenZusammen(drei, nachGruppe));
    expect(r.jeMieter['m-eg']).toBe(5_013);
    expect(r.jeMieter['m-eg'] * 3610).toBeLessThanOrEqual(9_999 * 1810);
    expect(r.jeMieter['m-eg'] + r.jeMieter['m-og'] + r.jeMieter['m-dg'] + r.vermieterCent).toBe(9_999);
  });
});

describe('Was nicht zusammengeht', () => {
  it('verschiedene Gruppen bleiben getrennt, auch mit demselben Schluessel', () => {
    const z = fasseKostenzeilenZusammen([zeile('a', 100), zeile('b', 200, { gruppe: 'andere' })], nachGruppe);
    expect(z.map((x) => [x.id, x.betragCent])).toEqual([['a', 100], ['b', 200]]);
  });

  it('verschiedene Schluessel bleiben getrennt, auch in derselben Gruppe', () => {
    const z = fasseKostenzeilenZusammen([
      zeile('a', 100), zeile('b', 200, { schluessel: 'wohnflaeche' }), zeile('c', 300),
    ], nachGruppe);
    expect(z.map((x) => [x.id, x.betragCent, x.zusammengefasstAus])).toEqual([
      ['a', 400, ['a', 'c']], ['b', 200, undefined],
    ]);
  });

  it('eine Direktzuordnung nur bei derselben Wohnung', () => {
    const direkt = (id: string, einheitId: string) =>
      zeile(id, 950, { schluessel: 'direktzuordnung', vorgabe: { einheitId } });
    const z = fasseKostenzeilenZusammen([direkt('a', 'og'), direkt('b', 'dg'), direkt('c', 'og')], nachGruppe);
    expect(z.map((x) => [x.id, x.betragCent, x.vorgabe?.einheitId])).toEqual([['a', 1_900, 'og'], ['b', 950, 'dg']]);
  });

  it('eine Zeile mit Vorwegabzug bleibt fuer sich: zusammengefasst wird davor', () => {
    const z = fasseKostenzeilenZusammen([zeile('a', 100), zeile('b', 200, { vorwegabzugCent: 50 })], nachGruppe);
    expect(z.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('nach Verbrauch nur mit denselben Mengen', () => {
    const verbrauch = (id: string, menge: number) =>
      zeile(id, 1_000, { schluessel: 'verbrauch', vorgabe: { verbrauchJeEinheit: { eg: menge, og: 10, dg: 10 } } });
    expect(fasseKostenzeilenZusammen([verbrauch('a', 10), verbrauch('b', 10)], nachGruppe)).toHaveLength(1);
    expect(fasseKostenzeilenZusammen([verbrauch('a', 10), verbrauch('b', 20)], nachGruppe)).toHaveLength(2);
  });
});

describe('Der Messdienst: Betraege je Wohnung werden addiert', () => {
  const md = (id: string, je: Record<string, number>, nutzung?: Kostenzeile['vorgabe']) => zeile(
    id, Object.values(je).reduce((a, b) => a + b, 0),
    { schluessel: 'externe_abrechnung', gruppe: 'heizung', vorgabe: { betraegeJeEinheit: je, ...nutzung } },
  );

  it('je Wohnung die Summe, und jede Wohnung traegt genau sie', () => {
    const z = fasseKostenzeilenZusammen([md('a', { eg: 1_000, og: 500 }), md('b', { og: 250, dg: 100 })], nachGruppe);
    expect(z).toHaveLength(1);
    expect(z[0].betragCent).toBe(1_850);
    expect(z[0].vorgabe?.betraegeJeEinheit).toEqual({ eg: 1_000, og: 750, dg: 100 });
    expect(anteile(z).jeMieter).toEqual({ 'm-eg': 1_000, 'm-og': 750, 'm-dg': 100 });
  });

  it('je Nutzungszeitraum nur bei denselben Zeitraeumen, dann je Zeitraum addiert', () => {
    const zeiten = (alt: number, neu: number) => ({
      betraegeJeNutzung: { eg: [
        { von: '2025-08-01', bis: '2026-01-31', betragCent: alt },
        { von: '2026-02-01', bis: '2026-07-31', betragCent: neu },
      ] },
    });
    const gleich = fasseKostenzeilenZusammen([
      md('a', { eg: 1_000, og: 400 }, zeiten(700, 300)), md('b', { eg: 100, og: 40 }, zeiten(60, 40)),
    ], nachGruppe);
    expect(gleich).toHaveLength(1);
    expect(gleich[0].vorgabe?.betraegeJeEinheit).toEqual({ eg: 1_100, og: 440 });
    expect(gleich[0].vorgabe?.betraegeJeNutzung?.eg.map((n) => n.betragCent)).toEqual([760, 340]);

    // Dieselbe Wohnung einmal je Zeitraum, einmal ohne: getrennt, sonst passten Summe und Zeitraeume nicht.
    const anders = fasseKostenzeilenZusammen([md('a', { eg: 1_000 }, zeiten(700, 300)), md('b', { eg: 100 })], nachGruppe);
    expect(anders).toHaveLength(2);
  });

  it('eine Wohnung, die nur in einer Zeile steht, behaelt ihre Zeitraeume', () => {
    const z = fasseKostenzeilenZusammen([
      md('a', { eg: 1_000 }, { betraegeJeNutzung: { eg: [
        { von: '2025-08-01', bis: '2026-01-31', betragCent: 700 },
        { von: '2026-02-01', bis: '2026-07-31', betragCent: 300 },
      ] } }),
      md('b', { og: 200 }),
    ], nachGruppe);
    expect(z).toHaveLength(1);
    expect(z[0].vorgabe?.betraegeJeEinheit).toEqual({ eg: 1_000, og: 200 });
    expect(z[0].vorgabe?.betraegeJeNutzung?.eg.map((n) => n.betragCent)).toEqual([700, 300]);
    expect(z[0].vorgabe?.betraegeJeNutzung?.og).toBeUndefined();
  });

  // ADR 0509, Testlauf vom 2026-11-16: beim Mieterwechsel schickt der
  // Messdienst je Nutzer eine Einzelabrechnung. Die der Vormieterin traegt das
  // OG bis zum 31.01., die uebrigen das OG ab dem 01.02. und die anderen
  // Wohnungen. Bis dahin blieben das zwei Zeilen „Heizung“, und jeder Mieter
  // sah als Gesamtkosten nur die Summe seiner Zeile: die Vormieterin 10,00,
  // alle anderen 28,00 Euro. Die Kosten des Hauses sind 38,00 Euro.
  it('getrennte Zeitraeume einer Wohnung werden aneinandergehaengt: eine Zeile mit den Kosten des Hauses', () => {
    const vorher = md('vormieterin', { og: 1_000 }, { betraegeJeNutzung: { og: [
      { von: '2025-08-01', bis: '2026-01-31', betragCent: 1_000 },
    ] } });
    const uebrige = md('uebrige', { eg: 2_000, og: 300, dg: 500 }, { betraegeJeNutzung: { og: [
      { von: '2026-02-01', bis: '2026-07-31', betragCent: 300 },
    ] } });
    const z = fasseKostenzeilenZusammen([vorher, uebrige], nachGruppe);
    expect(z).toHaveLength(1);
    // 1.000 + 2.000 + 300 + 500 = 3.800 Cent
    expect(z[0].betragCent).toBe(3_800);
    expect(z[0].vorgabe?.betraegeJeEinheit).toEqual({ eg: 2_000, og: 1_300, dg: 500 });
    expect(z[0].vorgabe?.betraegeJeNutzung?.og).toEqual([
      { von: '2025-08-01', bis: '2026-01-31', betragCent: 1_000 },
      { von: '2026-02-01', bis: '2026-07-31', betragCent: 300 },
    ]);

    // Jeder traegt, was der Messdienst ihm zuweist, wie vorher in zwei Zeilen;
    // nur die Gesamtkosten sind jetzt bei allen dieselben 38,00 Euro.
    const wechsel: Mietverhaeltnis[] = [
      mv('m-eg', 'eg'), mv('m-dg', 'dg'),
      { ...mv('m-og-alt', 'og'), bis: '2026-01-31', belegungen: [{ von: '2020-01-01', bis: '2026-01-31', personenHundertstel: 100 }] },
      { ...mv('m-og-neu', 'og'), von: '2026-02-01', belegungen: [{ von: '2026-02-01', bis: '9999-12-31', personenHundertstel: 100 }] },
    ];
    const a = rechneAbrechnung(JAHR, DREI, wechsel, z);
    const je = Object.fromEntries(a.jeMietverhaeltnis.map((m) => [m.mietverhaeltnisId, m.summeCent]));
    expect(je).toEqual({ 'm-eg': 2_000, 'm-dg': 500, 'm-og-alt': 1_000, 'm-og-neu': 300 });
    expect(a.vermieterCent).toBe(0);
    for (const m of a.jeMietverhaeltnis) expect(m.zeilen.map((x) => x.betragGesamtCent)).toEqual([3_800]);
  });

  it('teilweise ueberlappende Zeitraeume einer Wohnung bleiben getrennt', () => {
    const a = md('a', { og: 1_000 }, { betraegeJeNutzung: { og: [{ von: '2025-08-01', bis: '2026-01-31', betragCent: 1_000 }] } });
    const b = md('b', { og: 300 }, { betraegeJeNutzung: { og: [{ von: '2026-01-01', bis: '2026-07-31', betragCent: 300 }] } });
    expect(fasseKostenzeilenZusammen([a, b], nachGruppe)).toHaveLength(2);
  });

  it('veraendert die Eingaben nicht', () => {
    const a = md('a', { eg: 1_000 });
    const b = md('b', { eg: 500 });
    fasseKostenzeilenZusammen([a, b], nachGruppe);
    expect(a.vorgabe?.betraegeJeEinheit).toEqual({ eg: 1_000 });
    expect(a.betragCent).toBe(1_000);
  });
});

// ADR 0357: dieselbe Bezugsgroesse heisst bei einer Direktzuordnung mit
// Anteilen dieselben Anteile.
describe('Direktzuordnung mit Anteilen zusammenfassen (ADR 0357)', () => {
  const gruppe = () => 'rwm|messdienst';
  const mit = (id: string, betragCent: number, anteile: Record<string, number>): Kostenzeile => ({
    id, bezeichnung: id, betragCent, schluessel: 'direktzuordnung', vorgabe: { anteileJeEinheit: anteile },
  });
  it('gleiche Anteile: eine Zeile mit der Summe', () => {
    const z = fasseKostenzeilenZusammen([mit('a', 1_000, { og: 3, dg: 2 }), mit('b', 1_374, { dg: 2, og: 3 })], gruppe);
    expect(z).toHaveLength(1);
    expect(z[0].betragCent).toBe(2_374);
    expect(z[0].zusammengefasstAus).toEqual(['a', 'b']);
  });
  it('andere Anteile: zwei Zeilen', () => {
    const z = fasseKostenzeilenZusammen([mit('a', 1_000, { og: 3, dg: 2 }), mit('b', 1_374, { og: 1, dg: 1 })], gruppe);
    expect(z).toHaveLength(2);
  });
});
