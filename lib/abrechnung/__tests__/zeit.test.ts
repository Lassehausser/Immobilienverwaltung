// Bindende Faelle fuer die Zeitachse.
// AGENTS.md Regel 5: ein abweichender Wert ist ein Fachlogikfehler.

import { describe, expect, it } from 'vitest';
import { anteilImJahrOhneVerlust, anteilImZeitraum, personengewichte, tage, teileUeberZeitraeume, verteileAufZeiten, type EinheitBelegung } from '../zeit';
import { verteile } from '../geld';

const JAHR = { von: '2024-01-01', bis: '2024-12-31' };

describe('tage', () => {
  it('zaehlt beide Enden mit', () => {
    expect(tage({ von: '2024-01-01', bis: '2024-01-01' })).toBe(1);
    expect(tage({ von: '2024-01-01', bis: '2024-01-31' })).toBe(31);
  });
  it('kennt das Schaltjahr', () => {
    expect(tage({ von: '2024-01-01', bis: '2024-12-31' })).toBe(366);
    expect(tage({ von: '2025-01-01', bis: '2025-12-31' })).toBe(365);
  });
  it('rechnet ueber die Zeitumstellung hinweg in ganzen Tagen', () => {
    // Ende Maerz und Ende Oktober, dort waeren es sonst 23 oder 25 Stunden.
    expect(tage({ von: '2024-03-30', bis: '2024-03-31' })).toBe(2);
    expect(tage({ von: '2024-10-26', bis: '2024-10-28' })).toBe(3);
  });
  it('weist ein Datum ab, das es nicht gibt', () => {
    expect(() => tage({ von: '2023-02-29', bis: '2023-03-01' })).toThrow(/gibt es nicht/);
  });
  it('weist einen rueckwaerts laufenden Zeitraum ab', () => {
    expect(() => tage({ von: '2024-12-31', bis: '2024-01-01' })).toThrow(/endet vor seinem Beginn/);
  });
});

describe('personengewichte: ohne Leerstand', () => {
  it('ganzjaehrig belegt, Verhaeltnis wie die Personenzahlen', () => {
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
      { einheitId: 'dg', belegungen: [{ ...JAHR, personenHundertstel: 300 }] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    expect(g).toEqual({ eg: 73_200, og: 36_600, dg: 109_800 });
    // 366 Tage mal Personenzahl, Faktor 1 weil nichts leersteht.
  });

  it('unterjaehriger Wechsel der Personenzahl', () => {
    // Ein Kind kommt am 1. Juli dazu: 182 Tage mit 2, 184 Tage mit 3.
    const e: EinheitBelegung[] = [
      {
        einheitId: 'eg',
        belegungen: [
          { von: '2024-01-01', bis: '2024-06-30', personenHundertstel: 200 },
          { von: '2024-07-01', bis: '2024-12-31', personenHundertstel: 300 },
        ],
      },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    expect(g.eg).toBe(182 * 200 + 184 * 300);
    expect(g.og).toBe(36_600);
  });
});

describe('personengewichte: anteilige Bewohner', () => {
  it('ein Kind, das etwa die Haelfte des Jahres daheim wohnt, zaehlt als halbe Person', () => {
    // Eltern plus ein Kind, das ueberwiegend auswaerts wohnt: 2,5 Personen.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 250 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    expect(g.eg).toBe(250 * 366);
    expect(g.og).toBe(100 * 366);
    // Verhaeltnis 2,5 zu 1
    expect(g.eg).toBe(g.og * 2.5);
  });

  it('anteilige Personen wirken sich auf die Verteilung aus', () => {
    // 700,00 Euro, 2,5 gegen 1 Person. Basis 3,5.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 250 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    const v = verteile(70_000, ['eg', 'og'].map((id) => g[id]));
    expect(v.anteile).toEqual([50_000, 20_000]);
    expect(v.rest).toBe(0);
  });

  it('ein anteiliger Bewohner geht auch in den Hausdurchschnitt ein', () => {
    // EG 2,5 Personen, OG 1, DG leer. Durchschnitt 1,75.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 250 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
      { einheitId: 'dg', belegungen: [] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    expect(g.dg * 2).toBe(g.eg + g.og);
  });

  it('zwei Nachkommastellen, aus Tagen gerechnet', () => {
    // Ein Kind, das 84 von 366 Tagen daheim wohnt: 0,23 Personen, also aus
    // drei Personen werden 2,23.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 223 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    expect(g.eg).toBe(223 * 366);
    const v = verteile(32_300, ['eg', 'og'].map((id) => g[id]));
    // Basis 3,23. Verhaeltnis 223 zu 100.
    expect(v.anteile[0] + v.anteile[1] + v.rest).toBe(32_300);
    expect(v.anteile[0]).toBeGreaterThan(v.anteile[1] * 2);
  });

  it('ist die Anwesenheit zeitlich abgegrenzt, ist ein eigener Zeitraum genauer', () => {
    // Dasselbe Kind, aber als Zeitraum: Januar bis Maerz voll da.
    const alsZeitraum: EinheitBelegung[] = [
      {
        einheitId: 'eg',
        belegungen: [
          { von: '2024-01-01', bis: '2024-03-31', personenHundertstel: 300 },
          { von: '2024-04-01', bis: '2024-12-31', personenHundertstel: 200 },
        ],
      },
    ];
    const { gewichte: g } = personengewichte(JAHR, alsZeitraum);
    expect(g.eg).toBe(91 * 300 + 275 * 200);
  });
});

describe('personengewichte: mit Leerstand, ADR 0026', () => {
  it('eine ganzjaehrig leere Wohnung zaehlt mit dem Hausdurchschnitt', () => {
    // EG 2 Personen, OG 1 Person, DG leer. Durchschnitt 1,5.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
      { einheitId: 'dg', belegungen: [] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    // Faktor 2, weil zwei Wohnungen bewohnt sind. 2*366*2, 1*366*2, 3*366*2/2.
    expect(g).toEqual({ eg: 146_400, og: 73_200, dg: 109_800 });
    // Verhaeltnis 2 : 1 : 1,5 — genau der Hausdurchschnitt.
    expect(g.dg * 2).toBe(g.eg + g.og);
  });

  it('das Ergebnis der Verteilung entspricht dem Beispiel aus ADR 0026', () => {
    // 600 Euro, EG 2 Personen, OG 1, DG leer mit Durchschnitt 1,5.
    // Basis 4,5 Personen: EG 266,67, OG 133,33, DG 200,00 beim Vermieter.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
      { einheitId: 'dg', belegungen: [] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    const v = verteile(60_000, ['eg', 'og', 'dg'].map((id) => g[id]));
    expect(v.anteile).toEqual([26_666, 13_333, 20_000]);
    expect(v.anteile.reduce((a, b) => a + b, 0) + v.rest).toBe(60_000);
  });

  it('Leerstand nur einen Teil des Jahres', () => {
    // DG bis Ende Juni mit 3 Personen bewohnt, danach leer.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
      { einheitId: 'og', belegungen: [{ ...JAHR, personenHundertstel: 100 }] },
      { einheitId: 'dg', belegungen: [{ von: '2024-01-01', bis: '2024-06-30', personenHundertstel: 300 }] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    // Erster Abschnitt 182 Tage, alle bewohnt, Faktor 2 (aus dem zweiten).
    // Zweiter Abschnitt 184 Tage, DG leer, Durchschnitt (2+1)/2 = 1,5.
    expect(g.eg).toBe((182 * 200 + 184 * 200) * 2);
    expect(g.dg).toBe(182 * 300 * 2 + (300 * 184 * 2) / 2);
  });

  it('stehen alle Wohnungen leer, ist jedes Gewicht null', () => {
    // ADR 0026: dann gibt es keine Mieter, der Vermieter traegt alles.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [] },
      { einheitId: 'og', belegungen: [] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    expect(g).toEqual({ eg: 0, og: 0 });
    // Und die Verteilung laesst dann alles beim Vermieter.
    expect(verteile(60_000, [0, 0])).toEqual({ anteile: [0, 0], rest: 60_000 });
  });

  it('eine bewohnte Wohnung ohne Personen zieht den Durchschnitt nicht auf null', () => {
    // Gewerbeeinheit mit null Personen: bewohnt, aber ohne Koepfe.
    const e: EinheitBelegung[] = [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
      { einheitId: 'gewerbe', belegungen: [{ ...JAHR, personenHundertstel: 0 }] },
      { einheitId: 'leer', belegungen: [] },
    ];
    const { gewichte: g } = personengewichte(JAHR, e);
    // Durchschnitt (2+0)/2 = 1
    expect(g.leer * 2).toBe(g.eg + g.gewerbe);
  });

  it('weist eine negative Personenzahl ab', () => {
    expect(() =>
      personengewichte(JAHR, [{ einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: -1 }] }]),
    ).toThrow(/ganze Zahl von null an/);
  });
});

describe('verteileAufZeiten: Wohnung auf Mietverhaeltnisse', () => {
  it('ein Mieter das ganze Jahr bekommt alles', () => {
    const e = verteileAufZeiten(120_000, JAHR, [{ id: 'm1', von: '2024-01-01', bis: '2024-12-31' }]);
    expect(e.anteile).toEqual([120_000]);
    expect(e.rest).toBe(0);
    expect(e.leerstandstage).toBe(0);
  });

  it('Mieterwechsel zur Jahresmitte teilt nach Tagen', () => {
    const e = verteileAufZeiten(36_600, JAHR, [
      { id: 'alt', von: '2024-01-01', bis: '2024-06-30' },
      { id: 'neu', von: '2024-07-01', bis: '2024-12-31' },
    ]);
    expect(e.anteile).toEqual([18_200, 18_400]); // 182 und 184 Tage
    expect(e.rest).toBe(0);
    expect(e.leerstandstage).toBe(0);
  });

  it('eine Luecke zwischen zwei Mietern traegt der Vermieter', () => {
    // Juli steht leer: 31 Tage von 366.
    const e = verteileAufZeiten(36_600, JAHR, [
      { id: 'alt', von: '2024-01-01', bis: '2024-06-30' },
      { id: 'neu', von: '2024-08-01', bis: '2024-12-31' },
    ]);
    expect(e.leerstandstage).toBe(31);
    expect(e.anteile.reduce((a, b) => a + b, 0) + e.rest).toBe(36_600);
    // 31 von 366 Tagen: 36.600 mal 31 durch 366 sind genau 3.100.
    expect(e.rest).toBe(3_100);
    // Und die Mieter tragen nur ihre eigenen Tage.
    expect(e.anteile).toEqual([18_200, 15_300]);
  });

  it('ein Mietverhaeltnis ausserhalb des Zeitraums traegt nichts', () => {
    const e = verteileAufZeiten(10_000, JAHR, [
      { id: 'frueher', von: '2023-01-01', bis: '2023-12-31' },
      { id: 'jetzt', von: '2024-01-01', bis: '2024-12-31' },
    ]);
    expect(e.anteile).toEqual([0, 10_000]);
  });

  it('ein Mietverhaeltnis, das ueber den Zeitraum hinausragt, wird zugeschnitten', () => {
    const e = verteileAufZeiten(36_600, JAHR, [
      { id: 'lang', von: '2020-01-01', bis: '2030-12-31' },
    ]);
    expect(e.anteile).toEqual([36_600]);
    expect(e.leerstandstage).toBe(0);
  });

  it('steht die Wohnung ganz leer, traegt der Vermieter alles', () => {
    const e = verteileAufZeiten(36_600, JAHR, []);
    expect(e.anteile).toEqual([]);
    expect(e.rest).toBe(36_600);
    expect(e.leerstandstage).toBe(366);
  });

  it('ueberschneidende Mietverhaeltnisse werden abgewiesen', () => {
    expect(() =>
      verteileAufZeiten(100, JAHR, [
        { id: 'a', von: '2024-01-01', bis: '2024-07-31' },
        { id: 'b', von: '2024-07-01', bis: '2024-12-31' },
      ]),
    ).toThrow(/überschneiden sich/);
  });

  it('die Zusage gilt auch hier', () => {
    for (const betrag of [0, 1, 999, 123_456]) {
      const e = verteileAufZeiten(betrag, JAHR, [
        { id: 'a', von: '2024-01-01', bis: '2024-05-15' },
        { id: 'b', von: '2024-09-01', bis: '2024-12-31' },
      ]);
      expect(e.anteile.reduce((a, b) => a + b, 0) + e.rest).toBe(betrag);
    }
  });
});

describe('teileUeberZeitraeume und anteilImJahrOhneVerlust: ueber die Jahresgrenze ohne verlorenen Cent (ADR 0290, ADR 0398, Punkt 5)', () => {
  const j = (jahr: number) => ({ von: `${jahr}-01-01`, bis: `${jahr}-12-31` });
  const VERSICHERT = { von: '2025-07-01', bis: '2026-06-30' };

  it('gibt den Rest-Cent dem Teil mit der niedrigeren Summe (Versicherung 1.200 €)', () => {
    const teile = teileUeberZeitraeume(120_000, VERSICHERT, [j(2025), j(2026)]);
    expect(teile).toEqual([60_493, 59_507]);
    expect(teile[0] + teile[1]).toBe(120_000);
    expect(anteilImJahrOhneVerlust(120_000, VERSICHERT, j(2025))).toBe(60_493);
    expect(anteilImJahrOhneVerlust(120_000, VERSICHERT, j(2026))).toBe(59_507);
  });

  it('gibt ihn bei gleichen Teilen dem frueheren Zeitraum', () => {
    expect(teileUeberZeitraeume(101, { von: '2025-12-31', bis: '2026-01-01' }, [j(2025), j(2026)])).toEqual([51, 50]);
  });

  it('gibt ueber drei Jahre jedem der kleinsten Teile hoechstens einen Cent, die kleinste zuerst', () => {
    const teile = teileUeberZeitraeume(100_000, { von: '2024-07-01', bis: '2026-06-30' }, [j(2024), j(2025), j(2026)]);
    expect(teile).toEqual([25_205, 50_000, 24_795]);
    expect(teile.reduce((a, b) => a + b, 0)).toBe(100_000);
    const zwei = teileUeberZeitraeume(200, { von: '2024-12-31', bis: '2026-01-01' }, [j(2024), j(2025), j(2026)]);
    expect(zwei.reduce((a, b) => a + b, 0)).toBe(200);
    expect(zwei).toEqual([1, 198, 1]);
  });

  it('spiegelt eine Gutschrift', () => {
    expect(teileUeberZeitraeume(-120_000, VERSICHERT, [j(2025), j(2026)])).toEqual([-60_493, -59_507]);
  });

  it('laesst eine Zeile ganz in einem Jahr unveraendert und eine ausserhalb bei null', () => {
    expect(anteilImJahrOhneVerlust(12_345, { von: '2025-02-01', bis: '2025-03-31' }, j(2025))).toBe(12_345);
    expect(anteilImJahrOhneVerlust(12_345, { von: '2026-02-01', bis: '2026-03-31' }, j(2025))).toBe(0);
  });

  it('nimmt die Nachbarjahre eines Abrechnungsjahres ab dem 15. Juli', () => {
    const wj = (jahr: number) => ({ von: `${jahr}-07-15`, bis: `${jahr + 1}-07-14` });
    const a = anteilImJahrOhneVerlust(120_000, VERSICHERT, wj(2024));
    const b = anteilImJahrOhneVerlust(120_000, VERSICHERT, wj(2025));
    expect(a + b).toBe(120_000);
    expect(a).toBe(4_603); // 14 von 365 Tagen, abgeschnitten 4.602, dazu der Rest-Cent
  });

  it('bleibt bei einem Zeitraum, der kein ganzes Jahr ist, beim abgeschnittenen Anteil', () => {
    expect(anteilImJahrOhneVerlust(120_000, VERSICHERT, { von: '2026-01-01', bis: '2026-03-31' }))
      .toBe(anteilImZeitraum(120_000, VERSICHERT, { von: '2026-01-01', bis: '2026-03-31' }).betragCent);
  });
});
