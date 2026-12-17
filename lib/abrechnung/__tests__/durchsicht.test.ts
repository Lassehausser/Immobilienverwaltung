// Faelle aus der Durchsicht vom 2026-08-24.
//
// Jeder dieser Faelle lieferte vorher stillschweigend ein falsches Ergebnis
// oder galt als vollstaendig. Sie stehen hier zusammen, damit erkennbar
// bleibt, wogegen die jeweilige Pruefung gerichtet ist.

import { describe, expect, it } from 'vitest';
import { anteil } from '../geld';
import { verteileNachSchluessel, type EinheitFuerUmlage } from '../umlage';
import { personengewichte, verteileAufZeiten } from '../zeit';

const HAUS: EinheitFuerUmlage[] = [
  { id: 'eg', wohnflaecheZehntel: 800, miteigentumsanteil: 400 },
  { id: 'og', wohnflaecheZehntel: 750, miteigentumsanteil: 300 },
];
const JAHR = { von: '2024-01-01', bis: '2024-12-31' };

describe('Befund 1: externe Abrechnung prueft die Betraege', () => {
  it('ein gebrochener Centbetrag wird abgewiesen', () => {
    // Vorher: anteile [110.5, 89.5], gebrochene Cent in der Abrechnung.
    expect(() =>
      verteileNachSchluessel(20_000, 'externe_abrechnung', HAUS, {
        betraegeJeEinheit: { eg: 110.5, og: 89.5 },
      }),
    ).toThrow(/ganze Zahl/);
  });
  it('ganze Cent gehen weiterhin durch', () => {
    const e = verteileNachSchluessel(20_000, 'externe_abrechnung', HAUS, {
      betraegeJeEinheit: { eg: 11_050, og: 8_950 },
    });
    expect(e.anteile).toEqual([11_050, 8_950]);
    expect(e.rest).toBe(0);
  });
});

describe('Befund 3: verwaiste Wohnungskennungen', () => {
  it('beim Verbrauch abgewiesen', () => {
    // Vorher: anteile [30000, 0], der halbe Verbrauch verschwand.
    expect(() =>
      verteileNachSchluessel(30_000, 'verbrauch', HAUS, {
        verbrauchJeEinheit: { eg: 100, verwaist: 100 },
      }),
    ).toThrow(/nicht gibt/);
  });
  it('bei den Personengewichten abgewiesen', () => {
    expect(() =>
      verteileNachSchluessel(30_000, 'personen', HAUS, {
        personengewichteJeEinheit: { eg: 100, verwaist: 100 },
      }),
    ).toThrow(/nicht gibt/);
  });
  it('bekannte Kennungen gehen weiterhin durch', () => {
    const e = verteileNachSchluessel(30_000, 'verbrauch', HAUS, {
      verbrauchJeEinheit: { eg: 100, og: 100 },
    });
    expect(e.anteile).toEqual([15_000, 15_000]);
  });
});

describe('Unbekannt ist nicht dasselbe wie null', () => {
  // Aufgefallen durch die Rueckfrage des Gruenders: steht das EG leer, sind
  // null Kubikmeter richtig. Fehlt die Ablesung dagegen, weiss niemand etwas
  // und null waere geraten. Vorher lieferten beide Faelle [0, 30000].

  it('eine ausdrueckliche Null geht durch: die Wohnung stand leer', () => {
    const e = verteileNachSchluessel(30_000, 'verbrauch', HAUS, {
      verbrauchJeEinheit: { eg: 0, og: 100 },
    });
    expect(e.anteile).toEqual([0, 30_000]);
    expect(e.rest).toBe(0);
  });

  it('eine fehlende Angabe wird abgewiesen', () => {
    expect(() =>
      verteileNachSchluessel(30_000, 'verbrauch', HAUS, { verbrauchJeEinheit: { og: 100 } }),
    ).toThrow(/fehlen für: eg/);
  });

  it('die Meldung erklaert den Unterschied und nennt den Ausweg', () => {
    let meldung = '';
    try {
      verteileNachSchluessel(30_000, 'verbrauch', HAUS, { verbrauchJeEinheit: { og: 100 } });
    } catch (e) {
      meldung = String(e);
    }
    expect(meldung).toContain('vergessen wurde');
    expect(meldung).toContain('ausdruecklich 0');
  });

  it('gilt genauso fuer die Personengewichte', () => {
    expect(() =>
      verteileNachSchluessel(30_000, 'personen', HAUS, { personengewichteJeEinheit: { og: 100 } }),
    ).toThrow(/fehlen für: eg/);
  });

  it('bei der externen Abrechnung bleibt eine fehlende Zeile erlaubt', () => {
    // Der Messdienst verteilt nicht immer auf alle Wohnungen. Was fehlt,
    // faellt sichtbar dem Vermieter zu, und die Summenkontrolle am Beleg
    // meldet die Differenz.
    const e = verteileNachSchluessel(20_000, 'externe_abrechnung', HAUS, {
      betraegeJeEinheit: { eg: 12_000 },
    });
    expect(e.anteile).toEqual([12_000, 0]);
    expect(e.rest).toBe(8_000);
  });
});

describe('Befund 4: ueberschneidende Belegungen', () => {
  it('werden abgewiesen statt zur ersten aufgeloest', () => {
    // Vorher: Gewicht 91600, die zweite Angabe verschwand fuer April bis Juni.
    expect(() =>
      personengewichte(JAHR, [
        {
          einheitId: 'eg',
          belegungen: [
            { von: '2024-01-01', bis: '2024-06-30', personenHundertstel: 200 },
            { von: '2024-04-01', bis: '2024-12-31', personenHundertstel: 300 },
          ],
        },
      ]),
    ).toThrow(/überschneiden sich/);
  });

  it('auch ein einziger Tag ist zu viel, wie in der Datenbank', () => {
    expect(() =>
      personengewichte(JAHR, [
        {
          einheitId: 'eg',
          belegungen: [
            { von: '2024-01-01', bis: '2024-06-30', personenHundertstel: 200 },
            { von: '2024-06-30', bis: '2024-12-31', personenHundertstel: 300 },
          ],
        },
      ]),
    ).toThrow(/1 Tag/);
  });

  it('die Meldung nennt beide Auswege und den Umfang', () => {
    let meldung = '';
    try {
      personengewichte(JAHR, [
        {
          einheitId: 'dg',
          belegungen: [
            { von: '2024-01-01', bis: '2024-06-30', personenHundertstel: 300 },
            { von: '2024-06-30', bis: '2024-12-31', personenHundertstel: 200 },
          ],
        },
      ]);
    } catch (e) {
      meldung = String(e);
    }
    expect(meldung).toContain('1 Tag');
    expect(meldung).toContain('früher enden');
    expect(meldung).toContain('später beginnen');
  });

  it('bei Mietverhaeltnissen nennt die Meldung beide Auswege, ohne Regel aus dem Code', () => {
    let meldung = '';
    try {
      verteileAufZeiten(100, JAHR, [
        { id: 'alt', von: '2024-01-01', bis: '2024-06-30' },
        { id: 'neu', von: '2024-06-30', bis: '2024-12-31' },
      ]);
    } catch (e) {
      meldung = String(e);
    }
    expect(meldung).toContain('früher enden');
    expect(meldung).toContain('später beginnen');
    expect(meldung).not.toContain('ADR');
  });

  it('luckenlos aneinander anschliessende Zeitraeume gehen durch', () => {
    const { gewichte } = personengewichte(JAHR, [
      {
        einheitId: 'eg',
        belegungen: [
          { von: '2024-01-01', bis: '2024-06-30', personenHundertstel: 200 },
          { von: '2024-07-01', bis: '2024-12-31', personenHundertstel: 300 },
        ],
      },
    ]);
    expect(gewichte.eg).toBe(182 * 200 + 184 * 300);
  });
});

describe('Der Status muss fuer das ganze Jahr geklaert sein', () => {
  it('Tage ohne Angabe werden ausgewiesen', () => {
    const { tageOhneAngabe } = personengewichte(JAHR, [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
      { einheitId: 'og', belegungen: [{ von: '2024-01-01', bis: '2024-11-16', personenHundertstel: 100 }] },
    ]);
    expect(tageOhneAngabe.eg).toBe(0);
    expect(tageOhneAngabe.og).toBe(45); // 17.11. bis 31.12.
  });
  it('eine ganz leere Wohnung faellt vollstaendig auf', () => {
    const { tageOhneAngabe } = personengewichte(JAHR, [
      { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
      { einheitId: 'dg', belegungen: [] },
    ]);
    expect(tageOhneAngabe.dg).toBe(366);
  });
});

describe('Befund 7: doppelte Wohnungskennung', () => {
  it('wird abgewiesen statt zusammengezaehlt', () => {
    expect(() =>
      personengewichte(JAHR, [
        { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 200 }] },
        { einheitId: 'eg', belegungen: [{ ...JAHR, personenHundertstel: 300 }] },
      ]),
    ).toThrow(/kommt zweimal vor/);
  });
});

describe('Befund 5: die Division ist exakt', () => {
  it('auch bei sehr grossen Nennern', () => {
    // Werte, bei denen die Fliesskommadivision knapp unter einer ganzen Zahl
    // liegt. Das Ergebnis muss immer die groesste ganze Zahl sein, deren
    // Produkt mit dem Nenner den Zaehler nicht uebersteigt.
    for (const [gesamt, z, n] of [
      [1_000_000_000, 999_999, 1_000_000],
      [999_999_999, 7, 999_999_937],
      [8_000_000_000_000, 3, 7],
      [1, 1, 3],
    ] as const) {
      const a = anteil(gesamt, z, n);
      expect(a * n).toBeLessThanOrEqual(gesamt * z);
      expect((a + 1) * n).toBeGreaterThan(gesamt * z);
    }
  });
});
