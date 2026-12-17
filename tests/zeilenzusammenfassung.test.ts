// Zeilen einer Rechnung in der Maske zusammenfassen. ADR 0375 (ersetzt 0370), Issue #1039
// (Abschnitt 7).
//
// Geprueft ueber `lib/rechnen.ts`, wie die Oberflaeche sie erreicht. Die
// Faelle aus dem Testlauf vom 2026-10-12: die Stromrechnung mit acht Zeilen,
// Bio- und Restmuell des Bescheids, und Zeilen ueber die Jahresgrenze.
// Betraege und Kennungen sind erfunden; die Summen sind von Hand addiert.

import { describe, expect, it } from 'vitest';
import { fasseZeilenZusammen, KALENDERJAHR, type Jahresbeginn } from '@/lib/rechnen';
import { vorbelegungAus } from '@/lib/belegvorbelegung';
import { zwischensummenpruefungAus } from '@/lib/server/bestaetigen';
import { zeilenluecke } from '@/lib/zeilensumme';
import type { GepruefterBeleg } from '@/lib/beleg/pruefung';
import type { PositionEntwurf } from '@/lib/vertrag';

/** Das Haus aus dem Testlauf: das Wirtschaftsjahr beginnt am 1. August. */
const AUGUST: Jahresbeginn = { monat: 8, tag: 1 };

const EG = '00000000-0000-4000-8000-000000000001';
const OG = '00000000-0000-4000-8000-000000000002';

function zeile(aenderung: Partial<PositionEntwurf> = {}): PositionEntwurf {
  return {
    kostenart_code: 'allgemeinstrom',
    betrag_cent: 1_000,
    leistungszeitraum_von: '2025-09-01',
    leistungszeitraum_bis: '2026-06-30',
    umlageschluessel: 'personen',
    einheit_id: null,
    betraege_je_einheit: [],
    klaerung_antwort: null,
    ...aenderung,
  };
}

describe('Die Faelle aus dem Testlauf', () => {
  it('acht Zeilen der Stromrechnung werden eine', () => {
    // Arbeitspreis, Grundpreis, Messstellenbetrieb, Netzentgelt,
    // Konzessionsabgabe, Stromsteuer, Umlagen, Umsatzsteuer.
    const betraege = [41_237, 11_988, 2_380, 9_874, 2_166, 3_413, 1_503, 13_745];
    // 41.237 + 11.988 = 53.225; + 2.380 = 55.605; + 9.874 = 65.479;
    // + 2.166 = 67.645; + 3.413 = 71.058; + 1.503 = 72.561; + 13.745 = 86.306.
    const eingabe = betraege.map((betrag_cent) => zeile({ betrag_cent, betrag_gelesen_cent: betrag_cent }));
    const z = fasseZeilenZusammen(eingabe, AUGUST);

    expect(z.zeilen).toHaveLength(1);
    expect(z.zeilen[0]).toEqual({
      kostenart_code: 'allgemeinstrom',
      betrag_cent: 86_306,
      leistungszeitraum_von: '2025-09-01',
      leistungszeitraum_bis: '2026-06-30',
      umlageschluessel: 'personen',
      einheit_id: null,
      betraege_je_einheit: [],
      klaerung_antwort: null,
      betrag_gelesen_cent: 86_306,
    });
    // Alle Zeilen tragen den Betrag vom Blatt (ADR 0358): die zusammengefasste die Summe.
    expect(z.zeilen[0].betrag_gelesen_cent).toBe(86_306);
    expect(z.zusammengefasst).toEqual([{ stelle: 0, aus: [0, 1, 2, 3, 4, 5, 6, 7], bezeichnung: 'Allgemeinstrom, Beleuchtung' }]);
    expect(z.getrennt).toEqual([]);
  });

  it('Bio- und Restmuell werden eine Zeile Muellbeseitigung, die uebrigen Zeilen des Bescheids bleiben', () => {
    const eingabe = [
      zeile({ kostenart_code: 'grundsteuer', betrag_cent: 61_420, umlageschluessel: 'wohnflaeche', leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' }),
      zeile({ kostenart_code: 'muellbeseitigung', betrag_cent: 18_960, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' }),
      zeile({ kostenart_code: 'niederschlagswasser', betrag_cent: 9_315, umlageschluessel: 'wohnflaeche', leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' }),
      zeile({ kostenart_code: 'muellbeseitigung', betrag_cent: 7_440, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' }),
    ];
    const z = fasseZeilenZusammen(eingabe, KALENDERJAHR);

    // Die Muellzeile steht an der Stelle der ersten, die zweite faellt weg.
    expect(z.zeilen.map((p) => [p.kostenart_code, p.betrag_cent])).toEqual([
      ['grundsteuer', 61_420],
      ['muellbeseitigung', 26_400], // 189,60 + 74,40
      ['niederschlagswasser', 9_315],
    ]);
    expect(z.zusammengefasst).toEqual([{ stelle: 1, aus: [1, 3], bezeichnung: 'Müllbeseitigung' }]);
    expect(z.getrennt).toEqual([]);
  });

  it('Zeilen ueber die Jahresgrenze bleiben getrennt', () => {
    // Kalenderjahr: Dezember 2024 und Januar 2025 liegen in zwei Abrechnungsjahren.
    const eingabe = [
      zeile({ betrag_cent: 3_100, leistungszeitraum_von: '2024-12-01', leistungszeitraum_bis: '2024-12-31' }),
      zeile({ betrag_cent: 2_900, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-01-31' }),
    ];
    const z = fasseZeilenZusammen(eingabe, KALENDERJAHR);
    expect(z.zeilen).toEqual(eingabe);
    expect(z.zusammengefasst).toEqual([]);
    // Bei gleicher Groesse ist die fruehere Gruppe die Hauptgruppe.
    expect(z.getrennt).toEqual([{ aus: 1, stelle: 1, grund: 'anderes_abrechnungsjahr' }]);
  });

  it('dieselben Monate gehen zusammen, wenn das Wirtschaftsjahr sie in ein Jahr legt', () => {
    // Im Haus mit Beginn am 1. August liegen Dezember 2024 und Januar 2025 im
    // Abrechnungsjahr 2024; die Zeile reicht vom 01.12.2024 bis 31.01.2025.
    const eingabe = [
      zeile({ betrag_cent: 3_100, leistungszeitraum_von: '2024-12-01', leistungszeitraum_bis: '2024-12-31' }),
      zeile({ betrag_cent: 2_900, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-01-31' }),
    ];
    const z = fasseZeilenZusammen(eingabe, AUGUST);
    expect(z.zeilen).toEqual([zeile({ betrag_cent: 6_000, leistungszeitraum_von: '2024-12-01', leistungszeitraum_bis: '2025-01-31' })]);
  });

  it('von drei Zeilen gehen die zwei eines Jahres zusammen, die dritte bleibt mit Grund', () => {
    const eingabe = [
      zeile({ betrag_cent: 3_100, leistungszeitraum_von: '2024-12-01', leistungszeitraum_bis: '2024-12-31' }),
      zeile({ betrag_cent: 2_900, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-01-31' }),
      zeile({ betrag_cent: 2_800, leistungszeitraum_von: '2025-02-01', leistungszeitraum_bis: '2025-02-28' }),
    ];
    const z = fasseZeilenZusammen(eingabe, KALENDERJAHR);
    expect(z.zeilen.map((p) => [p.betrag_cent, p.leistungszeitraum_von, p.leistungszeitraum_bis])).toEqual([
      [3_100, '2024-12-01', '2024-12-31'],
      [5_700, '2025-01-01', '2025-02-28'],
    ]);
    expect(z.zusammengefasst).toEqual([{ stelle: 1, aus: [1, 2], bezeichnung: 'Allgemeinstrom, Beleuchtung' }]);
    expect(z.getrennt).toEqual([{ aus: 0, stelle: 0, grund: 'anderes_abrechnungsjahr' }]);
  });

  it('Zeilen mit genau demselben Zeitraum gehen auch ueber die Jahresgrenze zusammen (ADR 0375)', () => {
    // Bis zum 2026-10-15 (ADR 0370) blieben sie getrennt: der Strom vom
    // 01.09.2025 bis 30.06.2026 liegt im Kalenderjahr-Haus in zwei Jahren.
    // Bei genau demselben Zeitraum teilt sich die Summe wie jede Zeile auf.
    const eingabe = [zeile({ betrag_cent: 4_000 }), zeile({ betrag_cent: 1_000 })];
    const z = fasseZeilenZusammen(eingabe, KALENDERJAHR);
    expect(z.zeilen.map((p) => [p.betrag_cent, p.leistungszeitraum_von, p.leistungszeitraum_bis]))
      .toEqual([[5_000, '2025-09-01', '2026-06-30']]);
    expect(z.getrennt).toEqual([]);
  });

  it('Bio- und Restmuell des Bescheids fuer das Kalenderjahr gehen im Haus mit Wirtschaftsjahr ab August zusammen', () => {
    // Der Fall, aus dem ADR 0375 kam (Notiz 22): beide Zeilen 01.01.–31.12.
    const muell = { kostenart_code: 'muellbeseitigung', leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' };
    const z = fasseZeilenZusammen([zeile({ ...muell, betrag_cent: 31_420 }), zeile({ ...muell, betrag_cent: 18_760 })], AUGUST);
    // 31.420 + 18.760 = 50.180
    expect(z.zeilen.map((p) => p.betrag_cent)).toEqual([50_180]);
    expect(z.getrennt).toEqual([]);
  });

  it('verschiedene Zeitraeume ueber die Grenze bleiben getrennt und sagen warum', () => {
    const eingabe = [
      zeile({ betrag_cent: 4_000 }),
      zeile({ betrag_cent: 1_000, leistungszeitraum_von: '2025-10-01' }),
    ];
    const z = fasseZeilenZusammen(eingabe, KALENDERJAHR);
    expect(z.zeilen).toEqual(eingabe);
    expect(z.getrennt).toEqual([{ aus: 1, stelle: 1, grund: 'anderes_abrechnungsjahr' }]);
  });

  it('eine Zeile im Jahr und eine mit demselben Ende ueber die Grenze bleiben getrennt', () => {
    const eingabe = [
      zeile({ betrag_cent: 4_000, leistungszeitraum_von: '2026-01-01' }),
      zeile({ betrag_cent: 1_000 }),
    ];
    const z = fasseZeilenZusammen(eingabe, KALENDERJAHR);
    expect(z.zeilen).toEqual(eingabe);
    expect(z.getrennt).toEqual([{ aus: 1, stelle: 1, grund: 'anderes_abrechnungsjahr' }]);
  });
});

describe('Derselbe Schluessel', () => {
  it('eine Zeile mit anderem Schluessel bleibt getrennt und sagt warum', () => {
    const eingabe = [
      zeile({ betrag_cent: 1_000 }),
      zeile({ betrag_cent: 2_000, umlageschluessel: 'wohnflaeche' }),
      zeile({ betrag_cent: 3_000 }),
    ];
    const z = fasseZeilenZusammen(eingabe, AUGUST);
    expect(z.zeilen.map((p) => [p.umlageschluessel, p.betrag_cent])).toEqual([['personen', 4_000], ['wohnflaeche', 2_000]]);
    expect(z.getrennt).toEqual([{ aus: 1, stelle: 1, grund: 'anderer_schluessel' }]);
  });

  it('zwei Gruppen mit verschiedenem Schluessel werden jede fuer sich eine Zeile, nie eine gemeinsame', () => {
    const eingabe = [
      zeile({ betrag_cent: 1_000, umlageschluessel: 'wohnflaeche' }),
      zeile({ betrag_cent: 2_000 }),
      zeile({ betrag_cent: 3_000 }),
      zeile({ betrag_cent: 4_000, umlageschluessel: 'wohnflaeche' }),
    ];
    const z = fasseZeilenZusammen(eingabe, AUGUST);
    expect(z.zeilen.map((p) => [p.umlageschluessel, p.betrag_cent])).toEqual([['wohnflaeche', 5_000], ['personen', 5_000]]);
    expect(z.zusammengefasst.map((g) => [g.stelle, g.aus])).toEqual([[0, [0, 3]], [1, [1, 2]]]);
    // Gleich gross: die fruehere ist die Hauptgruppe, die andere steht mit Grund da.
    expect(z.getrennt).toEqual([
      { aus: 1, stelle: 1, grund: 'anderer_schluessel' },
      { aus: 2, stelle: 1, grund: 'anderer_schluessel' },
    ]);
  });

  it('zwei Zeilen noch ohne Schluessel gehen zusammen, gewaehlt wird danach einmal', () => {
    const z = fasseZeilenZusammen([zeile({ umlageschluessel: null }), zeile({ umlageschluessel: null })], AUGUST);
    expect(z.zeilen).toEqual([zeile({ umlageschluessel: null, betrag_cent: 2_000 })]);
  });

  it('bei einer Direktzuordnung dieselbe Wohnung oder dieselben Anteile', () => {
    const anEg = zeile({ umlageschluessel: 'direktzuordnung', einheit_id: EG });
    const anOg = zeile({ umlageschluessel: 'direktzuordnung', einheit_id: OG, betrag_cent: 500 });
    const z = fasseZeilenZusammen([anEg, anOg, anEg], AUGUST);
    expect(z.zeilen.map((p) => [p.einheit_id, p.betrag_cent])).toEqual([[EG, 2_000], [OG, 500]]);
    expect(z.getrennt).toEqual([{ aus: 1, stelle: 1, grund: 'anderer_schluessel' }]);

    // Dieselben Anteile in anderer Folge sind dieselben (ADR 0357).
    const anteile = (a: number, b: number) => zeile({
      umlageschluessel: 'direktzuordnung',
      anteile_je_einheit: [{ einheit_id: EG, anteil: a }, { einheit_id: OG, anteil: b }],
    });
    const gedreht = { ...anteile(3, 1), anteile_je_einheit: [{ einheit_id: OG, anteil: 1 }, { einheit_id: EG, anteil: 3 }] };
    expect(fasseZeilenZusammen([anteile(3, 1), gedreht], AUGUST).zeilen).toHaveLength(1);
    expect(fasseZeilenZusammen([anteile(3, 1), anteile(2, 2)], AUGUST).getrennt)
      .toEqual([{ aus: 1, stelle: 1, grund: 'anderer_schluessel' }]);
  });

  it('eine andere Antwort auf die Rueckfrage ist ein anderer Schluessel', () => {
    const hauswart = (klaerung_antwort: PositionEntwurf['klaerung_antwort']) =>
      zeile({ kostenart_code: 'hauswart', umlageschluessel: 'wohnflaeche', klaerung_antwort });
    const z = fasseZeilenZusammen([hauswart('umlagefaehig'), hauswart('nicht_umlagefaehig')], AUGUST);
    expect(z.zeilen).toHaveLength(2);
    expect(z.getrennt).toEqual([{ aus: 1, stelle: 1, grund: 'anderer_schluessel' }]);
  });

  it('beim Messdienst werden die Betraege je Wohnung addiert, je Nutzungszeitraum nur bei denselben', () => {
    const messdienst = (eg: number, og: number) => zeile({
      kostenart_code: 'heizung', umlageschluessel: 'externe_abrechnung', betrag_cent: eg + og,
      betraege_je_einheit: [{ einheit_id: EG, betrag_cent: eg, bezeichnung: 'Nutzer 01' }, { einheit_id: OG, betrag_cent: og }],
    });
    const z = fasseZeilenZusammen([messdienst(95_050, 86_209), messdienst(110_564, 63_529)], AUGUST);
    expect(z.zeilen).toHaveLength(1);
    expect(z.zeilen[0].betrag_cent).toBe(355_352); // 181.259 + 174.093
    expect(z.zeilen[0].betraege_je_einheit).toEqual([
      { einheit_id: EG, betrag_cent: 205_614, bezeichnung: 'Nutzer 01' }, // 950,50 + 1.105,64
      { einheit_id: OG, betrag_cent: 149_738 }, // 862,09 + 635,29
    ]);

    const jeMieter = zeile({
      kostenart_code: 'heizung', umlageschluessel: 'externe_abrechnung', betrag_cent: 1_000,
      betraege_je_einheit: [
        { einheit_id: EG, betrag_cent: 600, nutzung_von: '2025-08-01', nutzung_bis: '2025-12-31' },
        { einheit_id: EG, betrag_cent: 400, nutzung_von: '2026-01-01', nutzung_bis: '2026-07-31' },
      ],
    });
    expect(fasseZeilenZusammen([messdienst(1, 2), jeMieter], AUGUST).getrennt)
      .toEqual([{ aus: 1, stelle: 1, grund: 'anderer_schluessel' }]);
    expect(fasseZeilenZusammen([jeMieter, jeMieter], AUGUST).zeilen[0].betraege_je_einheit.map((b) => b.betrag_cent))
      .toEqual([1_200, 800]);
  });
});

describe('Was sich nicht pruefen laesst', () => {
  it('Zeilen ohne Kostenart gehen nie zusammen', () => {
    const ohne = zeile({ kostenart_code: null });
    const z = fasseZeilenZusammen([ohne, zeile({ kostenart_code: '' }), zeile()], AUGUST);
    expect(z.zeilen).toHaveLength(3);
    expect(z.zusammengefasst).toEqual([]);
    expect(z.getrennt).toEqual([
      { aus: 0, stelle: 0, grund: 'ohne_kostenart' },
      { aus: 1, stelle: 1, grund: 'ohne_kostenart' },
    ]);
  });

  it('ohne Betrag und ohne Leistungszeitraum bleibt die Zeile, die anderen gehen zusammen', () => {
    const eingabe = [
      zeile({ betrag_cent: 1_000 }),
      zeile({ betrag_cent: null }),
      zeile({ leistungszeitraum_von: null, leistungszeitraum_bis: null }),
      zeile({ betrag_cent: 2_000 }),
    ];
    const z = fasseZeilenZusammen(eingabe, AUGUST);
    expect(z.zeilen.map((p) => p.betrag_cent)).toEqual([3_000, null, 1_000]);
    expect(z.getrennt).toEqual([
      { aus: 1, stelle: 1, grund: 'ohne_betrag' },
      { aus: 2, stelle: 2, grund: 'ohne_leistungszeitraum' },
    ]);
  });

  it('eine Wohnung des Messdienstes ohne Betrag', () => {
    const md = (eg: number | null) => zeile({
      kostenart_code: 'heizung', umlageschluessel: 'externe_abrechnung', betraege_je_einheit: [{ einheit_id: EG, betrag_cent: eg }],
    });
    expect(fasseZeilenZusammen([md(1_000), md(null)], AUGUST).getrennt).toEqual([{ aus: 1, stelle: 1, grund: 'ohne_betrag' }]);
  });
});

describe('Form des Ergebnisses', () => {
  it('ohne Zusammenzufassendes kommen die Zeilen unveraendert zurueck', () => {
    const eingabe = [zeile(), zeile({ kostenart_code: 'grundsteuer' })];
    expect(fasseZeilenZusammen(eingabe, AUGUST)).toEqual({ zeilen: eingabe, zusammengefasst: [], getrennt: [] });
  });

  it('veraendert die Eingabe nicht', () => {
    const md = () => zeile({
      kostenart_code: 'heizung', umlageschluessel: 'externe_abrechnung', betraege_je_einheit: [{ einheit_id: EG, betrag_cent: 500 }],
    });
    const eingabe = [md(), md()];
    const vorher = JSON.stringify(eingabe);
    fasseZeilenZusammen(eingabe, AUGUST);
    expect(JSON.stringify(eingabe)).toBe(vorher);
  });

  it('an einem Tag ohne „bis“ bleibt „bis“ leer; sonst die spaeteste Grenze', () => {
    const tag = (von: string) => zeile({ leistungszeitraum_von: von, leistungszeitraum_bis: null });
    expect(fasseZeilenZusammen([tag('2025-09-06'), tag('2025-09-06')], AUGUST).zeilen[0])
      .toMatchObject({ leistungszeitraum_von: '2025-09-06', leistungszeitraum_bis: null });
    expect(fasseZeilenZusammen([tag('2025-09-06'), tag('2025-10-01')], AUGUST).zeilen[0])
      .toMatchObject({ leistungszeitraum_von: '2025-09-06', leistungszeitraum_bis: '2025-10-01' });
  });

  it('eine Gutschrift zaehlt mit ihrem Vorzeichen, in ganzen Cent', () => {
    const z = fasseZeilenZusammen([zeile({ betrag_cent: 12_345 }), zeile({ betrag_cent: -2_346 })], AUGUST);
    expect(z.zeilen[0].betrag_cent).toBe(9_999);
    expect(Number.isSafeInteger(z.zeilen[0].betrag_cent)).toBe(true);
  });

  it('eine eigene Kostenart des Vermieters hat keine Bezeichnung aus dem Katalog', () => {
    const eigene = zeile({ kostenart_code: 'eigene_art' });
    expect(fasseZeilenZusammen([eigene, eigene], AUGUST).zusammengefasst[0].bezeichnung).toBeNull();
  });
});

describe('Der Betrag vom Blatt und die Pruefwerte (ADR 0358, ADR 0319)', () => {
  it('fehlt er an einer Zeile, fehlt er an der zusammengefassten', () => {
    const z = fasseZeilenZusammen([zeile({ betrag_gelesen_cent: 800 }), zeile({ betrag_gelesen_cent: null }), zeile()], AUGUST);
    expect(z.zeilen).toHaveLength(1);
    expect('betrag_gelesen_cent' in z.zeilen[0]).toBe(false);
  });

  // Das Blatt aus tests/neu-uebernehmen.test.ts (Nachbesserung 4): Netto 80,00
  // und 20,00 umlegbar (Zwischensumme 100,00), 10,00 nicht umlegbar,
  // Rechnungsbetrag mit 19 % 130,90. Die Vorbelegung bringt die Zeilen auf
  // 95,20, 23,80 und 11,90 brutto.
  const UMLEGBAR = { wortlaut: 'Umlegbare Kosten', fundstelle: null, umlegbar: true };
  const SONSTIGE = { wortlaut: 'Nicht umlegbare Kosten', fundstelle: null, umlegbar: false };
  const blattzeile = (bezeichnung: string, betragCent: number, abschnitt: typeof UMLEGBAR) =>
    ({ bezeichnung, betragCent, von: '2026-01-01', bis: '2026-12-31', fundstelle: bezeichnung, abschnitt });
  const g = {
    form: 'rechnung', istRechnung: true, dokumentart: 'rechnung', positionsbasis: 'netto',
    bruttobetragCent: 13_090, nettobetragCent: 11_000,
    positionen: [blattzeile('Wartung', 8_000, UMLEGBAR), blattzeile('Reinigung', 2_000, UMLEGBAR), blattzeile('Reparatur', 1_000, SONSTIGE)],
    zwischensummen: [
      { bezeichnung: 'Summe', betragCent: 10_000, fundstelle: null, abschnitt: 'Umlegbare Kosten' },
      { bezeichnung: 'Summe', betragCent: 1_000, fundstelle: null, abschnitt: 'Nicht umlegbare Kosten' },
    ],
  } as unknown as GepruefterBeleg;
  const kopf = {
    objekt_id: null, lieferant: 'L', rechnungsnummer: null, rechnungsdatum: '2026-09-06', zahlungsdatum: null,
    bezahlt_im_jahr: null, bruttobetrag_cent: 13_090, nettobetrag_cent: null, notiz: null,
  };

  /** Die vorbelegten Zeilen, die beiden umlegbaren mit derselben Kostenart, und zusammengefasst. */
  function zusammengefasst() {
    const vorbelegt = vorbelegungAus(g, kopf)!.entwurf.positionen;
    const art = ['gebaeudereinigung', 'gebaeudereinigung', 'instandhaltung'];
    const zeilen = vorbelegt.map((p, i) => ({
      ...p, kostenart_code: art[i], umlageschluessel: 'wohnflaeche' as const,
      leistungszeitraum_von: '2026-01-01', leistungszeitraum_bis: '2026-12-31',
    }));
    return fasseZeilenZusammen(zeilen, KALENDERJAHR).zeilen;
  }

  it('die zusammengefasste Zeile traegt brutto 119,00 und vom Blatt 100,00', () => {
    expect(zusammengefasst().map((p) => [p.kostenart_code, p.betrag_cent, p.betrag_gelesen_cent])).toEqual([
      ['gebaeudereinigung', 11_900, 10_000], // 95,20 + 23,80; 80,00 + 20,00
      ['instandhaltung', 1_190, 1_000],
    ]);
  });

  it('gegen den Rechnungsbetrag geht sie weiter auf', () => {
    expect(zeilenluecke(zusammengefasst().map((p) => p.betrag_cent!), 13_090)).toBeNull();
  });

  it('gegen die Zwischensumme gibt es keinen Wert mehr: keine gelesene Zeile traegt 100,00', () => {
    // `zwischensummenpruefungAus` ordnet jede bestaetigte Zeile genau einer
    // gelesenen zu (`ordneNachBetrag`, gleicher Betrag). Die Summe zweier
    // Zeilen findet keine, und die Pruefung entfaellt (null), statt falsch
    // anzuschlagen. Ob sie hier eine Summe gegen mehrere Zeilen pruefen soll,
    // ist offen; geaendert ist an bestaetigen.ts nichts.
    const bestaetigt = zusammengefasst().map((p) => ({
      betragCent: p.betrag_cent!, kostenartCode: p.kostenart_code!, betragGelesenCent: p.betrag_gelesen_cent ?? null,
    }));
    expect(zwischensummenpruefungAus(g, bestaetigt, 13_090)).toBeNull();
    // Ohne Zusammenfassen geht sie auf (Gegenprobe, wie in tests/neu-uebernehmen.test.ts).
    expect(zwischensummenpruefungAus(g, [
      { betragCent: 9_520, kostenartCode: 'x', betragGelesenCent: 8_000 },
      { betragCent: 2_380, kostenartCode: 'x', betragGelesenCent: 2_000 },
      { betragCent: 1_190, kostenartCode: 'x', betragGelesenCent: 1_000 },
    ], 13_090)).toMatchObject({ summeCent: 10_000, sollCent: 10_000, differenzCent: 0 });
  });
});
