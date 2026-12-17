// Der Zusammenbau: Kostenzeile -> Wohnung -> Mietverhaeltnis -> abzueglich
// Vorauszahlung.
//
// Golden Tests nach AGENTS.md Regel 5. Jeder erwartete Wert ist von Hand
// gerechnet und im Kommentar hergeleitet. Weicht einer ab, ist das ein
// Fachlogikfehler oder eine neue Entscheidung, nie eine Testanpassung.

import { describe, expect, it } from 'vitest';
import {
  rechneAbrechnung,
  vorauszahlungImZeitraum,
  type Kostenzeile,
  type Mietverhaeltnis,
} from '../abrechnung';
import type { EinheitFuerUmlage } from '../umlage';

/** Wirtschaftsjahr des Uebungsobjekts: 1. August bis 31. Juli, 365 Tage. */
const JAHR = { von: '2024-08-01', bis: '2025-07-31' };

const ZWEI_GLEICHE: EinheitFuerUmlage[] = [
  { id: 'eg', wohnflaecheZehntel: 700, miteigentumsanteil: 1 },
  { id: 'og', wohnflaecheZehntel: 700, miteigentumsanteil: 1 },
];

function mv(
  id: string,
  einheitId: string,
  von: string,
  bis: string,
  monatsbetragCent = 10_000,
): Mietverhaeltnis {
  return {
    id, einheitId, bezeichnung: id, von, bis,
    belegungen: [{ von, bis, personenHundertstel: 200 }],
    vorauszahlungen: [{ abTag: von, betriebskostenCent: monatsbetragCent, heizkostenCent: 0 }],
  };
}

describe('Vorauszahlung im Zeitraum', () => {
  it('zwoelf volle Monate sind zwoelf mal der Monatsbetrag', () => {
    // Ohne jede Division: ein voller Monat zaehlt voll.
    const vz = vorauszahlungImZeitraum(mv('a', 'eg', '2024-08-01', '2025-07-31'), JAHR);
    expect(vz.betriebskostenCent).toBe(120_000);
  });

  it('ein angebrochener Monat wird nach Tagen dieses Monats geteilt', () => {
    // Einzug am 15.08.2024: 17 der 31 Augusttage.
    //   100,00 EUR * 17 / 31 = 5.483,87 Cent, aufgerundet 5.484
    //   dazu 11 volle Monate September bis Juli = 110.000
    //   Summe 115.484 Cent = 1.154,84 EUR
    const vz = vorauszahlungImZeitraum(mv('a', 'eg', '2024-08-15', '2025-07-31'), JAHR);
    expect(vz.betriebskostenCent).toBe(115_484);
  });

  it('aufgerundet, nicht abgerundet', () => {
    // Ein abgeschnittener Cent ginge zulasten des Mieters: eine zu niedrige
    // Vorauszahlung ergibt eine zu hohe Nachzahlung. ADR 0025 legt die
    // Rundungsdifferenz auf den Vermieter.
    const einTag = vorauszahlungImZeitraum(
      mv('a', 'eg', '2025-07-31', '2025-07-31'),
      JAHR,
    );
    // 100,00 EUR * 1 / 31 = 322,58 Cent, aufgerundet 323
    expect(einTag.betriebskostenCent).toBe(323);
  });

  it('eine Anpassung mitten im Monat teilt den Monat', () => {
    // 100,00 EUR ab 01.08.2024, 120,00 EUR ab 15.01.2025
    //   August bis Dezember: 5 * 10.000               =  50.000
    //   Januar 1. bis 14.:  10.000 * 14 / 31 = 4.516,13 ->  4.517
    //   Januar 15. bis 31.: 12.000 * 17 / 31 = 6.580,65 ->  6.581
    //   Februar bis Juli:   6 * 12.000                 =  72.000
    //                                            Summe = 133.098
    const m = mv('a', 'eg', '2024-08-01', '2025-07-31');
    m.vorauszahlungen = [
      { abTag: '2024-08-01', betriebskostenCent: 10_000, heizkostenCent: 0 },
      { abTag: '2025-01-15', betriebskostenCent: 12_000, heizkostenCent: 0 },
    ];
    expect(vorauszahlungImZeitraum(m, JAHR).betriebskostenCent).toBe(133_098);
  });

  it('Heizkosten laufen getrennt mit', () => {
    const m = mv('a', 'eg', '2024-08-01', '2025-07-31');
    m.vorauszahlungen = [
      { abTag: '2024-08-01', betriebskostenCent: 10_000, heizkostenCent: 8_000 },
    ];
    const vz = vorauszahlungImZeitraum(m, JAHR);
    expect(vz.betriebskostenCent).toBe(120_000);
    expect(vz.heizkostenCent).toBe(96_000);
  });

  it('ein Mietverhaeltnis ausserhalb des Zeitraums zahlt nichts hinein', () => {
    const vz = vorauszahlungImZeitraum(mv('a', 'eg', '2023-01-01', '2023-12-31'), JAHR);
    expect(vz.betriebskostenCent).toBe(0);
  });

  it('ohne hinterlegte Vorauszahlung wird geworfen, nicht null angenommen', () => {
    // Unbekannt ist nicht null. Ohne Angabe waere die Nachzahlung um den
    // gesamten vorausgezahlten Betrag zu hoch.
    const m = mv('a', 'eg', '2024-08-01', '2025-07-31');
    m.vorauszahlungen = [];
    expect(() => vorauszahlungImZeitraum(m, JAHR)).toThrow(/keine Vorauszahlung/);
  });

  it('die Absage nennt die Bezeichnung und nicht die Kennung', () => {
    // Der Vermieter soll etwas nachtragen. Eine sechsunddreissigstellige
    // Kennung steht auf keinem seiner Bildschirme, er kann sie also auch nicht
    // zuordnen. → ADR 0142, Issue #102
    const m = mv('3f2a7c18-0000-0000-0000-000000000000', 'eg', '2024-08-01', '2025-07-31');
    m.bezeichnung = 'EG links · Anna Schmidt';
    m.vorauszahlungen = [];
    expect(() => vorauszahlungImZeitraum(m, JAHR)).toThrow(/EG links · Anna Schmidt/);
    expect(() => vorauszahlungImZeitraum(m, JAHR)).not.toThrow(/3f2a7c18/);
  });

  it('ohne Bezeichnung bleibt die Kennung als Rueckfall stehen', () => {
    // Lieber eine unhandliche Meldung als gar kein Hinweis darauf, welche
    // Zeile gemeint ist.
    const m = mv('3f2a7c18-0000-0000-0000-000000000000', 'eg', '2024-08-01', '2025-07-31');
    m.bezeichnung = '   ';
    m.vorauszahlungen = [];
    expect(() => vorauszahlungImZeitraum(m, JAHR)).toThrow(/3f2a7c18/);
  });

  it('auch die zweite Absage nennt die Bezeichnung', () => {
    const m = mv('3f2a7c18-0000-0000-0000-000000000000', 'eg', '2024-08-01', '2025-07-31');
    m.bezeichnung = 'DG rechts';
    m.vorauszahlungen = [
      { abTag: '2024-09-01', betriebskostenCent: 10_000, heizkostenCent: 0 },
    ];
    expect(() => vorauszahlungImZeitraum(m, JAHR)).toThrow(/DG rechts/);
    expect(() => vorauszahlungImZeitraum(m, JAHR)).not.toThrow(/3f2a7c18/);
  });

  it('beginnt die erste Stufe nach dem Mietverhaeltnis, wird geworfen', () => {
    const m = mv('a', 'eg', '2024-08-01', '2025-07-31');
    m.vorauszahlungen = [
      { abTag: '2024-09-01', betriebskostenCent: 10_000, heizkostenCent: 0 },
    ];
    expect(() => vorauszahlungImZeitraum(m, JAHR)).toThrow(/kein Betrag bekannt/);
  });
});

describe('Zusammenbau ohne Mieterwechsel', () => {
  const kosten: Kostenzeile[] = [
    { id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000, schluessel: 'einheiten' },
  ];
  const mieter = [
    mv('a', 'eg', '2024-08-01', '2025-07-31'),
    mv('b', 'og', '2024-08-01', '2025-07-31'),
  ];

  it('teilt zu gleichen Teilen und zieht die Vorauszahlung ab', () => {
    // 600,00 EUR auf zwei Wohnungen = je 300,00 EUR
    // Vorauszahlung je 12 * 100,00 = 1.200,00 EUR
    // Ergebnis je -900,00 EUR, also Guthaben
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, mieter, kosten);
    expect(a.jeMietverhaeltnis[0].summeCent).toBe(30_000);
    expect(a.jeMietverhaeltnis[0].vorauszahlungCent).toBe(120_000);
    expect(a.jeMietverhaeltnis[0].ergebnisCent).toBe(-90_000);
    expect(a.vermieterCent).toBe(0);
  });

  it('nennt je Kostenzeile den Weg vom Rechnungsbetrag zum Anteil', () => {
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, mieter, kosten);
    const zeile = a.jeMietverhaeltnis[0].zeilen[0];
    expect(zeile.bezeichnung).toBe('Müllabfuhr');
    expect(zeile.betragGesamtCent).toBe(60_000);
    expect(zeile.anteilWohnungCent).toBe(30_000);
    expect(zeile.anteilCent).toBe(30_000);
  });

  it('zaehlt die Tage im Abrechnungszeitraum', () => {
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, mieter, kosten);
    expect(a.jeMietverhaeltnis[0].tage).toBe(365);
  });
});

describe('Zusammenbau mit Mieterwechsel', () => {
  // Im EG wechselt der Mieter zum 01.02.2025.
  //   alt: 01.08.2024 bis 31.01.2025 = 31+30+31+30+31+31 = 184 Tage
  //   neu: 01.02.2025 bis 31.07.2025 = 28+31+30+31+30+31 = 181 Tage
  //   zusammen 365, kein Leerstand
  const mieter = [
    mv('alt', 'eg', '2024-08-01', '2025-01-31'),
    mv('neu', 'eg', '2025-02-01', '2025-07-31'),
    mv('og', 'og', '2024-08-01', '2025-07-31'),
  ];
  const kosten: Kostenzeile[] = [
    { id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000, schluessel: 'einheiten' },
  ];

  it('teilt den Anteil der Wohnung nach Tagen', () => {
    // Die Wohnung traegt 300,00 EUR.
    //   alt: 30.000 * 184 / 365 = 15.123,28 -> 15.123
    //   neu: 30.000 * 181 / 365 = 14.876,71 -> 14.876
    //   Summe 29.999, ein Cent bleibt beim Vermieter (ADR 0025)
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, mieter, kosten);
    const alt = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'alt')!;
    const neu = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'neu')!;
    expect(alt.summeCent).toBe(15_123);
    expect(neu.summeCent).toBe(14_876);
    expect(a.vermieterCent).toBe(1);
  });

  it('rechnet die Vorauszahlung je Mietverhaeltnis getrennt', () => {
    // alt: August bis Januar, sechs volle Monate = 60.000
    // neu: Februar bis Juli, sechs volle Monate  = 60.000
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, mieter, kosten);
    const alt = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'alt')!;
    const neu = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'neu')!;
    expect(alt.vorauszahlungCent).toBe(60_000);
    expect(neu.vorauszahlungCent).toBe(60_000);
  });
});

describe('Leerstand und nicht umlagefaehige Kosten', () => {
  it('Leerstand faellt dem Vermieter zu, nicht den Mietern (ADR 0026)', () => {
    // Das OG steht das halbe Jahr leer. Der Anteil der Wohnung bleibt bei
    // 300,00 EUR; davon traegt der Mieter nur seine Tage.
    //   Miete 01.02.2025 bis 31.07.2025 = 181 Tage von 365
    //   30.000 * 181 / 365 = 14.876,71 -> 14.876
    //   Rest 15.124 beim Vermieter
    const mieter = [
      mv('eg', 'eg', '2024-08-01', '2025-07-31'),
      mv('og', 'og', '2025-02-01', '2025-07-31'),
    ];
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, mieter, [
      { id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000, schluessel: 'einheiten' },
    ]);
    expect(a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'og')!.summeCent).toBe(14_876);
    expect(a.vermieterCent).toBe(15_124);
  });

  it('eine nicht umlagefaehige Zeile trifft keinen Mieter, bleibt aber sichtbar', () => {
    const mieter = [
      mv('eg', 'eg', '2024-08-01', '2025-07-31'),
      mv('og', 'og', '2024-08-01', '2025-07-31'),
    ];
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, mieter, [
      { id: 'k1', bezeichnung: 'Instandhaltung', betragCent: 45_000, schluessel: 'nicht_umlagefaehig' },
    ]);
    expect(a.jeMietverhaeltnis[0].summeCent).toBe(0);
    expect(a.nichtUmlagefaehigCent).toBe(45_000);
    expect(a.vermieterCent).toBe(45_000);
  });
});

/*
 * Der Vorwegabzug, ADR 0148.
 *
 * Ein Laden im Erdgeschoss verursacht mehr Muell als eine gleich grosse
 * Wohnung. Was auf ihn entfaellt, faellt VOR der Umlage heraus; der Rest wird
 * auf die Wohnungen verteilt.
 *
 * Der Kern erfaehrt nicht, warum: fuer ihn ist es ein Betrag. Woher die Zahl
 * stammt und ob sie noetig war, entscheidet der Vermieter ausserhalb.
 */
describe('Vorwegabzug fuer gewerbliche Einheiten', () => {
  const beide = [
    mv('eg', 'eg', '2024-08-01', '2025-07-31'),
    mv('og', 'og', '2024-08-01', '2025-07-31'),
  ];

  it('zieht vorweg ab und verteilt nur den Rest', () => {
    // 600,00 EUR Muell, davon 200,00 EUR auf den Laden. Bleiben 400,00 EUR
    // fuer zwei gleich grosse Wohnungen: je 200,00 EUR.
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, beide, [
      {
        id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000,
        schluessel: 'wohnflaeche', vorwegabzugCent: 20_000,
      },
    ]);
    expect(a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'eg')!.summeCent).toBe(20_000);
    expect(a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'og')!.summeCent).toBe(20_000);
  });

  /* Die Probe aus dem Abschnitt darunter, hier fuer den neuen Weg: der
     abgezogene Betrag verschwindet nicht, er landet beim Vermieter. */
  it('laesst keinen Cent verschwinden', () => {
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, beide, [
      {
        id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000,
        schluessel: 'wohnflaeche', vorwegabzugCent: 20_000,
      },
    ]);
    const anMieter = a.jeMietverhaeltnis.reduce((s, m) => s + m.summeCent, 0);
    expect(anMieter + a.vermieterCent).toBe(60_000);
    expect(a.vermieterCent).toBe(20_000);
  });

  /* Die Abrechnung muss den Abzug AUSWEISEN: ein vorgenommener, aber nicht
     ausgewiesener Vorwegabzug ist ein formeller Fehler. Deshalb stehen beide
     Zahlen in der Ergebniszeile, und die Oberflaeche rechnet sie nicht selbst
     aus (ADR 0045). */
  it('weist den Abzug und den umgelegten Betrag aus', () => {
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, beide, [
      {
        id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000,
        schluessel: 'wohnflaeche', vorwegabzugCent: 20_000,
      },
    ]);
    const zeile = a.jeMietverhaeltnis[0].zeilen[0];
    expect(zeile.betragGesamtCent).toBe(60_000);
    expect(zeile.vorwegabzugCent).toBe(20_000);
    expect(zeile.umgelegtCent).toBe(40_000);
  });

  it('ohne Abzug steht ueberall dieselbe Zahl', () => {
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, beide, [
      { id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000, schluessel: 'wohnflaeche' },
    ]);
    const zeile = a.jeMietverhaeltnis[0].zeilen[0];
    expect(zeile.vorwegabzugCent).toBe(0);
    expect(zeile.umgelegtCent).toBe(60_000);
    expect(zeile.betragGesamtCent).toBe(60_000);
  });

  /* Gekappt statt geworfen: ein Abzug ueber dem Betrag ergaebe eine negative
     Umlage. Dass er nicht groesser sein DARF, prueft der Rand -- hier wird nur
     verhindert, dass ein Aufrufer einen negativen Betrag hineinreicht. */
  it('kappt einen Abzug, der groesser ist als der Betrag', () => {
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, beide, [
      {
        id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000,
        schluessel: 'wohnflaeche', vorwegabzugCent: 99_000,
      },
    ]);
    expect(a.jeMietverhaeltnis[0].summeCent).toBe(0);
    expect(a.vermieterCent).toBe(60_000);
    expect(a.jeMietverhaeltnis[0].zeilen[0].umgelegtCent).toBe(0);
  });

  it('nimmt eine negative Zahl nicht als Aufschlag', () => {
    const a = rechneAbrechnung(JAHR, ZWEI_GLEICHE, beide, [
      {
        id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 60_000,
        schluessel: 'wohnflaeche', vorwegabzugCent: -10_000,
      },
    ]);
    expect(a.jeMietverhaeltnis[0].zeilen[0].umgelegtCent).toBe(60_000);
    expect(a.jeMietverhaeltnis[0].zeilen[0].vorwegabzugCent).toBe(0);
  });
});

describe('Die Probe: es geht kein Cent verloren und keiner entsteht', () => {
  // Der wichtigste Test dieser Datei. Was auf der Rechnung steht, muss sich
  // vollstaendig auf Mieter und Vermieter verteilen. Jede Abweichung ist ein
  // Cent, den jemand zu viel oder zu wenig zahlt.
  const faelle: Array<[string, Mietverhaeltnis[], Kostenzeile[]]> = [
    [
      'krumme Betraege, ungleiche Flaechen, Mieterwechsel',
      [
        mv('alt', 'eg', '2024-08-01', '2024-11-17'),
        mv('neu', 'eg', '2024-11-18', '2025-07-31'),
        mv('og', 'og', '2024-08-01', '2025-07-31'),
      ],
      [
        { id: 'k1', bezeichnung: 'Müll', betragCent: 33_337, schluessel: 'einheiten' },
        { id: 'k2', bezeichnung: 'Grundsteuer', betragCent: 71_111, schluessel: 'wohnflaeche' },
        { id: 'k3', bezeichnung: 'Schornsteinfeger', betragCent: 8_901, schluessel: 'direktzuordnung' },
        { id: 'k4', bezeichnung: 'Instandhaltung', betragCent: 12_345, schluessel: 'nicht_umlagefaehig' },
      ],
    ],
    [
      'Leerstand in beiden Wohnungen',
      [
        mv('a', 'eg', '2024-09-05', '2025-03-20'),
        mv('b', 'og', '2025-01-01', '2025-07-31'),
      ],
      [
        { id: 'k1', bezeichnung: 'Müll', betragCent: 99_999, schluessel: 'einheiten' },
        { id: 'k2', bezeichnung: 'Versicherung', betragCent: 1, schluessel: 'wohnflaeche' },
      ],
    ],
  ];

  const ungleich: EinheitFuerUmlage[] = [
    { id: 'eg', wohnflaecheZehntel: 653, miteigentumsanteil: 207 },
    { id: 'og', wohnflaecheZehntel: 812, miteigentumsanteil: 293 },
  ];

  for (const [name, mieter, kosten] of faelle) {
    it(name, () => {
      const mitZiel = kosten.map((k) =>
        (k.schluessel === 'direktzuordnung' ? { ...k, vorgabe: { einheitId: 'eg' } } : k));
      const a = rechneAbrechnung(JAHR, ungleich, mieter, mitZiel);
      const anMieter = a.jeMietverhaeltnis.reduce((s, m) => s + m.summeCent, 0);
      expect(anMieter + a.vermieterCent).toBe(a.gesamtCent);
      // Und niemand bekommt einen negativen Anteil an den Kosten.
      for (const m of a.jeMietverhaeltnis) expect(m.summeCent).toBeGreaterThanOrEqual(0);
    });
  }
});

describe('Verteilung nach Personen', () => {
  // Der heikelste Schluessel: die Gewichte muessen ueber alle Kostenzeilen
  // dieselbe Skala haben und werden deshalb einmal fuer den ganzen Zeitraum
  // bestimmt, nicht je Zeile neu.
  it('zwei gegen vier Personen teilt im Verhaeltnis eins zu zwei', () => {
    const a = mv('a', 'eg', '2024-08-01', '2025-07-31');
    const b = mv('b', 'og', '2024-08-01', '2025-07-31');
    b.belegungen = [{ von: '2024-08-01', bis: '2025-07-31', personenHundertstel: 400 }];
    const erg = rechneAbrechnung(JAHR, ZWEI_GLEICHE, [a, b], [
      { id: 'k1', bezeichnung: 'Müll', betragCent: 60_000, schluessel: 'personen' },
    ]);
    expect(erg.jeMietverhaeltnis[0].summeCent).toBe(20_000);
    expect(erg.jeMietverhaeltnis[1].summeCent).toBe(40_000);
    expect(erg.vermieterCent).toBe(0);
  });

  it('eine leerstehende Wohnung zaehlt mit dem Hausdurchschnitt (ADR 0026)', () => {
    // Sonst truegen die verbliebenen Mieter den Leerstand mit. Der Anteil der
    // leeren Wohnung faellt dem Vermieter zu.
    const a = mv('a', 'eg', '2024-08-01', '2025-07-31');
    const erg = rechneAbrechnung(JAHR, ZWEI_GLEICHE, [a], [
      { id: 'k1', bezeichnung: 'Müll', betragCent: 60_000, schluessel: 'personen' },
    ]);
    expect(erg.jeMietverhaeltnis[0].summeCent).toBe(30_000);
    expect(erg.vermieterCent).toBe(30_000);
  });

  it('eine Anpassung der Personenzahl wirkt erst ab ihrem Tag', () => {
    // Im OG kommt zum 01.02.2025 ein Kind dazu: zwei Personen fuer 184 Tage,
    // drei fuer 181. Im EG durchgehend zwei.
    const a = mv('a', 'eg', '2024-08-01', '2025-07-31');
    const b = mv('b', 'og', '2024-08-01', '2025-07-31');
    b.belegungen = [
      { von: '2024-08-01', bis: '2025-01-31', personenHundertstel: 200 },
      { von: '2025-02-01', bis: '2025-07-31', personenHundertstel: 300 },
    ];
    const erg = rechneAbrechnung(JAHR, ZWEI_GLEICHE, [a, b], [
      { id: 'k1', bezeichnung: 'Müll', betragCent: 60_000, schluessel: 'personen' },
    ]);
    // Das OG traegt mehr als die Haelfte, aber weniger als bei drei Personen
    // das ganze Jahr (das waeren 36.000 von 60.000).
    expect(erg.jeMietverhaeltnis[1].summeCent).toBeGreaterThan(30_000);
    expect(erg.jeMietverhaeltnis[1].summeCent).toBeLessThan(36_000);
    expect(erg.jeMietverhaeltnis[0].summeCent + erg.jeMietverhaeltnis[1].summeCent
      + erg.vermieterCent).toBe(60_000);
  });
});

describe('Abweisen statt raten', () => {
  it('ein Mietverhaeltnis in einer unbekannten Wohnung wird abgewiesen', () => {
    expect(() => rechneAbrechnung(
      JAHR, ZWEI_GLEICHE, [mv('a', 'dachgeschoss', '2024-08-01', '2025-07-31')], [],
    )).toThrow(/nicht gibt/);
  });

  it('zwei Mietverhaeltnisse derselben Wohnung zur selben Zeit werden abgewiesen', () => {
    expect(() => rechneAbrechnung(
      JAHR, ZWEI_GLEICHE,
      [mv('a', 'eg', '2024-08-01', '2025-07-31'), mv('b', 'eg', '2025-01-01', '2025-07-31')],
      [{ id: 'k1', bezeichnung: 'Müll', betragCent: 100, schluessel: 'einheiten' }],
    )).toThrow(/überschneiden/);
  });
});

/*
 * Wer den Vorwegabzug traegt, ADR 0266, Issue #626.
 *
 * Ein Haus mit 300 m²: ein Laden mit 100 m² und zwei Wohnungen mit je 100 m².
 * 1.200,00 EUR Muell, davon verursacht der Laden 600,00 EUR. Bis zum
 * 2026-10-04 zahlten Laden und Wohnungen je 200,00 EUR, und 600,00 EUR
 * blieben beim Vermieter. Gemeint war: der Laden 600,00 EUR, die Wohnungen
 * je 300,00 EUR.
 */
describe('Vorwegabzug an die Einheit, die ihn verursacht', () => {
  const HAUS: EinheitFuerUmlage[] = [
    { id: 'laden', wohnflaecheZehntel: 1000, miteigentumsanteil: 1 },
    { id: 'og1', wohnflaecheZehntel: 1000, miteigentumsanteil: 1 },
    { id: 'og2', wohnflaecheZehntel: 1000, miteigentumsanteil: 1 },
  ];
  const alle = [
    mv('laden', 'laden', '2024-08-01', '2025-07-31'),
    mv('og1', 'og1', '2024-08-01', '2025-07-31'),
    mv('og2', 'og2', '2024-08-01', '2025-07-31'),
  ];
  const summe = (a: ReturnType<typeof rechneAbrechnung>, id: string) =>
    a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === id)!.summeCent;

  it('der Laden zahlt seinen Abzug, die Wohnungen teilen den Rest', () => {
    // 1.200,00 - 600,00 = 600,00 EUR Rest, nur auf og1 und og2 mit je
    // 100 m² von 200 m²: je 300,00 EUR. Der Laden traegt seine 600,00 EUR.
    const a = rechneAbrechnung(JAHR, HAUS, alle, [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 60_000, traegtVermieter: false }],
    }]);
    expect(summe(a, 'laden')).toBe(60_000);
    expect(summe(a, 'og1')).toBe(30_000);
    expect(summe(a, 'og2')).toBe(30_000);
    expect(a.vermieterCent).toBe(0);
  });

  it('weist beim Laden den zugeordneten Betrag aus und bei den Wohnungen die Flaeche ohne ihn', () => {
    const a = rechneAbrechnung(JAHR, HAUS, alle, [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 60_000, traegtVermieter: false }],
    }]);
    const laden = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'laden')!.zeilen[0];
    expect(laden.vorwegZugeordnet).toBe(true);
    expect(laden.anteilWohnungCent).toBe(60_000);
    expect(laden.bezugGesamt).toBeNull();
    expect(laden.bezugWohnung).toBeNull();

    // Bezug der Wohnung: 100,0 m² von 200,0 m², in Zehntel-m².
    const og1 = a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'og1')!.zeilen[0];
    expect(og1.vorwegZugeordnet).toBeUndefined();
    expect(og1.betragGesamtCent).toBe(120_000);
    expect(og1.vorwegabzugCent).toBe(60_000);
    expect(og1.umgelegtCent).toBe(60_000);
    expect(og1.bezugGesamt).toBe(2000);
    expect(og1.bezugWohnung).toBe(1000);
  });

  it('in der Pauschalmiete traegt der Vermieter den Abzug, der Laden bleibt trotzdem aus dem Rest', () => {
    // Die Wohnungen zahlen dasselbe wie oben, je 300,00 EUR. Die 600,00 EUR
    // des Ladens gehen an den Vermieter, und der Laden hat keine Zeile.
    const a = rechneAbrechnung(JAHR, HAUS, alle, [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 60_000, traegtVermieter: true }],
    }]);
    expect(summe(a, 'laden')).toBe(0);
    expect(a.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === 'laden')!.zeilen).toEqual([]);
    expect(summe(a, 'og1')).toBe(30_000);
    expect(summe(a, 'og2')).toBe(30_000);
    expect(a.vermieterCent).toBe(60_000);
  });

  it('steht der Laden leer, traegt der Vermieter den Leerstandsanteil seines Abzugs', () => {
    // Der Laden ist vom 01.08.2024 bis 31.01.2025 vermietet: 31+30+31+30+31+31
    // = 184 von 365 Tagen. 600,00 EUR * 184 / 365 = 30.246,57 Cent,
    // abgerundet 30.246 (ADR 0025). Der Rest von 29.754 Cent ist Leerstand
    // und geht an den Vermieter (ADR 0026). Die Wohnungen merken davon nichts.
    const a = rechneAbrechnung(JAHR, HAUS, [
      mv('laden', 'laden', '2024-08-01', '2025-01-31'),
      alle[1], alle[2],
    ], [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 60_000, traegtVermieter: false }],
    }]);
    expect(summe(a, 'laden')).toBe(30_246);
    expect(summe(a, 'og1')).toBe(30_000);
    expect(summe(a, 'og2')).toBe(30_000);
    expect(a.vermieterCent).toBe(29_754);
  });

  it('zwei Laeden mit je eigenem Abzug fallen beide aus dem Rest', () => {
    // 1.000,00 EUR. Laden 1 traegt 500,00, Laden 2 traegt 100,00 EUR. Bleiben
    // 400,00 EUR fuer og1 und og2: je 200,00 EUR.
    const vier: EinheitFuerUmlage[] = [
      { id: 'laden2', wohnflaecheZehntel: 1000, miteigentumsanteil: 1 }, ...HAUS,
    ];
    const a = rechneAbrechnung(JAHR, vier, [...alle, mv('laden2', 'laden2', '2024-08-01', '2025-07-31')], [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 100_000, schluessel: 'wohnflaeche',
      vorwegabzuege: [
        { einheitId: 'laden', betragCent: 50_000, traegtVermieter: false },
        { einheitId: 'laden2', betragCent: 10_000, traegtVermieter: false },
      ],
    }]);
    expect(summe(a, 'laden')).toBe(50_000);
    expect(summe(a, 'laden2')).toBe(10_000);
    expect(summe(a, 'og1')).toBe(20_000);
    expect(summe(a, 'og2')).toBe(20_000);
    expect(a.vermieterCent).toBe(0);
  });

  it('was der Abzug ueber den zugeordneten Teil hinaus hat, traegt der Vermieter wie bisher', () => {
    // 700,00 EUR Abzug, davon 600,00 EUR dem Laden zugeordnet: 100,00 EUR an
    // den Vermieter. Rest 500,00 EUR auf og1 und og2: je 250,00 EUR.
    const a = rechneAbrechnung(JAHR, HAUS, alle, [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzugCent: 70_000,
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 60_000, traegtVermieter: false }],
    }]);
    expect(summe(a, 'laden')).toBe(60_000);
    expect(summe(a, 'og1')).toBe(25_000);
    expect(summe(a, 'og2')).toBe(25_000);
    expect(a.vermieterCent).toBe(10_000);
  });

  it('laesst keinen Cent verschwinden', () => {
    // Ein Rest beim Verteilen: 1.000,01 EUR, Laden 333,33 EUR, Rest 666,68 EUR
    // auf zwei Wohnungen: je 333,34 EUR, kein Rest.
    const a = rechneAbrechnung(JAHR, HAUS, alle, [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 100_001, schluessel: 'wohnflaeche',
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 33_333, traegtVermieter: false }],
    }]);
    const anMieter = a.jeMietverhaeltnis.reduce((s, m) => s + m.summeCent, 0);
    expect(anMieter + a.vermieterCent).toBe(100_001);
    expect(summe(a, 'og1')).toBe(33_334);
  });

  it('nennt eine Einheit, die es nicht gibt, statt zu raten', () => {
    expect(() => rechneAbrechnung(JAHR, HAUS, alle, [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzuege: [{ einheitId: 'keller', betragCent: 60_000, traegtVermieter: false }],
    }])).toThrow(/keller/);
  });

  it('weist einen zugeordneten Teil ab, der groesser ist als der Abzug', () => {
    expect(() => rechneAbrechnung(JAHR, HAUS, alle, [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzugCent: 50_000,
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 60_000, traegtVermieter: false }],
    }])).toThrow(/600,00 €/);
  });

  it('weist ab, wenn nach den Abzuegen ein Rest bleibt, den keine Einheit traegt', () => {
    const nurLaden: EinheitFuerUmlage[] = [HAUS[0]];
    expect(() => rechneAbrechnung(JAHR, nurLaden, [alle[0]], [{
      id: 'k1', bezeichnung: 'Müllabfuhr', betragCent: 120_000, schluessel: 'wohnflaeche',
      vorwegabzuege: [{ einheitId: 'laden', betragCent: 60_000, traegtVermieter: false }],
    }])).toThrow(/jede Einheit hat schon einen eigenen Abzug/);
  });
});

// ADR 0357: eine Direktzuordnung an mehrere Wohnungen, und in einer davon
// wechselt der Mieter. Erst nach Anteilen auf die Wohnungen, dann nach Tagen
// auf die Mietverhaeltnisse (verteileAufZeiten).
describe('Direktzuordnung mit Anteilen und Mieterwechsel (ADR 0357)', () => {
  const DREI: EinheitFuerUmlage[] = [
    { id: 'eg', wohnflaecheZehntel: 1_810, miteigentumsanteil: 0 },
    { id: 'og2', wohnflaecheZehntel: 1_040, miteigentumsanteil: 0 },
    { id: 'dg', wohnflaecheZehntel: 760, miteigentumsanteil: 0 },
  ];
  // 2. Geschoss: Wechsel zum 1. Februar. August bis Januar 184 Tage, Februar
  // bis Juli 181 Tage, zusammen die 365 des Jahres.
  const MVS = [
    mv('eg-1', 'eg', JAHR.von, JAHR.bis),
    mv('og2-alt', 'og2', '2024-08-01', '2025-01-31'),
    mv('og2-neu', 'og2', '2025-02-01', '2025-07-31'),
    mv('dg-1', 'dg', JAHR.von, JAHR.bis),
  ];
  const ZEILE: Kostenzeile = {
    id: 'rwm', bezeichnung: 'Wartung Rauchwarnmelder', betragCent: 2_374, schluessel: 'direktzuordnung',
    vorgabe: { anteileJeEinheit: { eg: 0, og2: 3, dg: 2 } },
  };

  it('23,74 Euro zu 3 : 2, im 2. Geschoss nach Tagen geteilt', () => {
    // Auf die Wohnungen: 2.374 * 3 / 5 = 1.424,4 -> 1.424; * 2 / 5 = 949,6 -> 949; 1 Cent Rest.
    // 2. Geschoss nach Tagen: 1.424 * 184 / 365 = 717,85 -> 717
    //                         1.424 * 181 / 365 = 706,15 -> 706; 1 Cent Rest.
    // Beim Vermieter 1 + 1 = 2 Cent.
    const r = rechneAbrechnung(JAHR, DREI, MVS, [ZEILE]);
    const anteil = (id: string) => r.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === id)!.zeilen[0];
    expect(anteil('eg-1').anteilCent).toBe(0);
    expect(anteil('og2-alt').anteilCent).toBe(717);
    expect(anteil('og2-neu').anteilCent).toBe(706);
    expect(anteil('og2-alt').anteilWohnungCent).toBe(1_424);
    expect(anteil('dg-1').anteilCent).toBe(949);
    expect(r.vermieterCent).toBe(2);
    // Die Bezugsgroesse: Anteil der Wohnung und Summe der Anteile.
    expect([anteil('og2-neu').bezugWohnung, anteil('og2-neu').bezugGesamt]).toEqual([3, 5]);
    expect([anteil('dg-1').bezugWohnung, anteil('dg-1').bezugGesamt]).toEqual([2, 5]);
    // Vom Vermieter (ohne Herkunft): Stueckzahl, der Prozentwert steht dabei.
    expect(anteil('og2-alt').anteileHerkunft).toBe('hand');
    expect(anteil('og2-alt').anteilHundertstelProzent).toBe(6_000);
  });

  it('Anteile aus der alten Abrechnung: der Anteil in Prozent, im Kern gerechnet und abgeschnitten', () => {
    // 10.000 * 1.390 / 2.317 = 5.999,14 -> 5.999, also 59,99 %
    // 10.000 *   927 / 2.317 = 4.000,86 -> 4.000, also 40,00 %
    // Die Betraege sind dieselben wie mit 3 : 2 (ADR 0357): 1.424 und 949.
    const z: Kostenzeile = { ...ZEILE, vorgabe: { anteileJeEinheit: { eg: 0, og2: 1_390, dg: 927 }, anteileHerkunft: 'abrechnung' } };
    const r = rechneAbrechnung(JAHR, DREI, [MVS[0], mv('og2-1', 'og2', JAHR.von, JAHR.bis), MVS[3]], [z]);
    const zeile = (id: string) => r.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === id)!.zeilen[0];
    expect(zeile('og2-1')).toMatchObject({ anteilCent: 1_424, anteileHerkunft: 'abrechnung', anteilHundertstelProzent: 5_999 });
    expect(zeile('dg-1')).toMatchObject({ anteilCent: 949, anteileHerkunft: 'abrechnung', anteilHundertstelProzent: 4_000 });
    expect(zeile('eg-1')).toMatchObject({ anteilCent: 0, anteilHundertstelProzent: 0 });
  });

  it('eine Direktzuordnung an eine Wohnung traegt keine Anteilsangaben', () => {
    const z: Kostenzeile = { ...ZEILE, vorgabe: { einheitId: 'dg' } };
    const r = rechneAbrechnung(JAHR, DREI, MVS, [z]);
    const dg = r.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'dg-1')!.zeilen[0];
    expect(dg.anteilCent).toBe(2_374);
    expect('anteilHundertstelProzent' in dg).toBe(false);
    expect('anteileHerkunft' in dg).toBe(false);
  });
});
