// Der Verbrauchsanteil aus den Abrechnungen, ADR 0241, Issue #354.
//
// Der Wortlaut der Faelle ist der echter Blaetter: die Minol-Abrechnungen
// eines Mehrfamilienhauses im Bestand verteilen "davon 50 % Grundkosten" und
// "davon 50 % Verbrauchskosten"; die eigene Abrechnung desselben Hauses fuehrt
// die Heizung als Direktzuordnung und traegt deshalb keinen Anteil.

import { describe, expect, it } from 'vitest';
import {
  aufteilungAusLesung, grundanteilAus, verbrauchsanteileAusSchluessel, verbrauchsartenAusText,
} from '../lib/verbrauchsanteil-vorschlag.ts';
import { pruefeMessdienst, type RohMessdienst } from '../lib/beleg/pruefung.ts';
import { ordneQuellen } from '../lib/server/verbrauchsanteil.ts';
import type { Verbrauchsanteilquelle } from '../lib/vertrag.ts';

describe('Welche Kosten eine Zeile meint', () => {
  it.each([
    ['Heizung', ['heizung']],
    ['Heizkosten', ['heizung']],
    ['Warmwasser', ['warmwasser']],
    ['Kosten der Wassererwärmung', ['warmwasser']],
    ['Heizung und Warmwasser', ['heizung', 'warmwasser']],
    ['Wartung Heizung', []],
    ['Schornsteinfeger', []],
    ['Kaltwasser', []],
    ['', []],
  ])('"%s"', (text, erwartet) => {
    expect(verbrauchsartenAusText(text)).toEqual(erwartet);
  });
});

describe('Der Grundanteil', () => {
  it('kommt zuerst aus dem eigenen Feld', () => {
    expect(grundanteilAus('30', 'egal')).toBe(3_000);
    expect(grundanteilAus('50 %', null)).toBe(5_000);
  });

  it('sonst aus dem Schluesseltext, als Grund- oder als Verbrauchsanteil', () => {
    expect(grundanteilAus(null, 'davon 50 % Grundkosten nach m² Nutzfläche')).toBe(5_000);
    expect(grundanteilAus(null, '30 % nach Wohnfläche, 70 % nach Verbrauch')).toBe(3_000);
    expect(grundanteilAus('', '70 % Verbrauchskosten')).toBe(3_000);
  });

  it('ist null, wo nichts dasteht', () => {
    expect(grundanteilAus(null, 'Direktzuordnung')).toBeNull();
    expect(grundanteilAus(null, null)).toBeNull();
  });
});

describe('Die Verbrauchsanteile eines Messdienstpakets', () => {
  it('liest den Anteil je Art und haelt den Wortlaut', () => {
    expect(verbrauchsanteileAusSchluessel([
      { kostenart_text: 'Heizung', schluessel_text: '50 % Grundkosten, 50 % Verbrauchskosten', grundanteil_prozent: '50' },
    ])).toEqual({
      heizung: { verbrauchHundertstel: 5_000, wortlaut: 'Heizung: 50 % Grundkosten, 50 % Verbrauchskosten', inSpanne: true },
      warmwasser: null,
    });
  });

  it('nimmt keinen, wenn dieselbe Art zwei Anteile hat', () => {
    expect(verbrauchsanteileAusSchluessel([
      { kostenart_text: 'Heizung', schluessel_text: null, grundanteil_prozent: '30' },
      { kostenart_text: 'Heizkosten', schluessel_text: null, grundanteil_prozent: '50' },
    ]).heizung).toBeNull();
  });

  it('markiert einen Anteil ausserhalb der Spanne, statt ihn zu verschweigen', () => {
    expect(verbrauchsanteileAusSchluessel([
      { kostenart_text: 'Warmwasser', schluessel_text: null, grundanteil_prozent: '20' },
    ]).warmwasser).toMatchObject({ verbrauchHundertstel: 8_000, inSpanne: false });
  });

  it('steht im geprueften Paket, aus derselben Rohfassung', () => {
    const roh: RohMessdienst = {
      dokumentart: 'messdienstabrechnung', anmerkung: null, lieferant: 'Minol', liegenschaft: 'Barkonistr. 17',
      abrechnungszeitraum_von: '2025-03-01', abrechnungszeitraum_bis: '2026-02-28',
      gesamtkosten: [], einheitsbetraege: [],
      verteilerschluessel: [{ kostenart_text: 'Heizung', schluessel_text: 'davon 50 % Grundkosten', grundanteil_prozent: '50' }],
    };
    expect(pruefeMessdienst(roh).verbrauchsanteile).toMatchObject({
      heizung: { verbrauchHundertstel: 5_000 }, warmwasser: null,
    });
  });
});

describe('Vorschlag und offener Punkt (ADR 0241)', () => {
  const quelle = (ueber: Partial<Verbrauchsanteilquelle>): Verbrauchsanteilquelle => ({
    beleg_id: 'b1', art: 'messdienstabrechnung', zeitraum_bis: '2026-02-28',
    verbrauch_hundertstel: 5_000, wortlaut: 'Heizung: 50 % Grundkosten', in_spanne: true, ...ueber,
  });

  it('meldet den Widerspruch zum Objekt mit beiden Zahlen', () => {
    const je = ordneQuellen('heizung', 7_000, [quelle({})]);
    expect(je.vorschlag?.beleg_id).toBe('b1');
    expect(je.offener_punkt).toBe(
      'Die Abrechnung des Messdienstes bis 28.02.2026 verteilt 50 % der Heizkosten nach Verbrauch, am Objekt stehen 70 %.',
    );
  });

  it('meldet nichts, wenn Objekt und Vorschlag uebereinstimmen', () => {
    expect(ordneQuellen('heizung', 5_000, [quelle({})]).offener_punkt).toBeNull();
  });

  it('meldet einen leeren Wert am Objekt (ADR 0128)', () => {
    expect(ordneQuellen('heizung', null, [quelle({})]).offener_punkt)
      .toBe('Die Abrechnung des Messdienstes bis 28.02.2026 verteilt 50 % der Heizkosten nach Verbrauch. Am Objekt ist dazu noch nichts eingetragen.');
  });

  it('nimmt die juengste Quelle, bei gleichem Zeitraum den Messdienst, und sagt, wenn sie sich uneinig sind', () => {
    const je = ordneQuellen('heizung', 7_000, [
      quelle({ beleg_id: 'alt', zeitraum_bis: '2025-02-28', verbrauch_hundertstel: 7_000 }),
      quelle({ beleg_id: 'eigene', art: 'eigene_abrechnung', verbrauch_hundertstel: 6_000 }),
      quelle({ beleg_id: 'mess' }),
    ]);
    expect(je.quellen.map((q) => q.beleg_id)).toEqual(['mess', 'eigene', 'alt']);
    expect(je.vorschlag?.beleg_id).toBe('mess');
    expect(je.uneinig).toBe(true);
  });

  it('schlaegt einen Wert ausserhalb der Spanne nicht vor, nennt ihn aber', () => {
    const je = ordneQuellen('warmwasser', 7_000, [quelle({ verbrauch_hundertstel: 8_000, in_spanne: false })]);
    expect(je.vorschlag).toBeNull();
    expect(je.offener_punkt).toContain('Erlaubt sind 50 bis 70 %');
  });

  it('ohne Quelle gibt es weder Vorschlag noch Punkt', () => {
    expect(ordneQuellen('heizung', 7_000, [])).toEqual({
      am_objekt_hundertstel: 7_000, vorschlag: null, quellen: [], uneinig: false, offener_punkt: null,
    });
  });
});

// --- Die Aufteilung am Beleg, Issue #586 --------------------------------------
//
// Lasse am 2026-10-02: die Aufteilung nach Grund- und Verbrauchskosten von der
// Messdienstabrechnung "ja, aufnehmen" -- als Angabe am Beleg, nicht
// nachgerechnet. Der Wortlaut ist der des Laufs.

describe('Die Aufteilung nach Grund- und Verbrauchskosten am Beleg', () => {
  const schluessel = [
    { kostenart_text: 'Heizkosten', schluessel_text: '30 % Grundkosten nach Nutzfläche, 70 % nach Verbrauch', grundanteil_prozent: '30' },
    { kostenart_text: 'Warmwasserkosten', schluessel_text: '30 % Grundkosten nach Nutzfläche, 70 % nach Verbrauch', grundanteil_prozent: '30' },
  ];
  const erwartet = [
    { art: 'heizung', grund_hundertstel: 3000, verbrauch_hundertstel: 7000,
      wortlaut: 'Heizkosten: 30 % Grundkosten nach Nutzfläche, 70 % nach Verbrauch' },
    { art: 'warmwasser', grund_hundertstel: 3000, verbrauch_hundertstel: 7000,
      wortlaut: 'Warmwasserkosten: 30 % Grundkosten nach Nutzfläche, 70 % nach Verbrauch' },
  ];

  it('kommt aus dem geprueften Paket', () => {
    const paket = { form: 'messdienstabrechnung', verbrauchsanteile: verbrauchsanteileAusSchluessel(schluessel) };
    expect(aufteilungAusLesung(paket, null)).toEqual(erwartet);
  });

  it('kommt bei einer aelteren Lesung aus der Rohfassung', () => {
    // Vor ADR 0241 trug das gepruefte Paket keine Verbrauchsanteile.
    expect(aufteilungAusLesung({ form: 'messdienstabrechnung' }, { verteilerschluessel: schluessel })).toEqual(erwartet);
  });

  it('nennt auch einen Anteil ausserhalb der Spanne: er ist eine Angabe, kein Vorschlag', () => {
    const halb = [{ kostenart_text: 'Heizung', schluessel_text: '20 % Grundkosten', grundanteil_prozent: '20' }];
    expect(aufteilungAusLesung({ form: 'messdienstabrechnung' }, { verteilerschluessel: halb }))
      .toEqual([{ art: 'heizung', grund_hundertstel: 2000, verbrauch_hundertstel: 8000, wortlaut: 'Heizung: 20 % Grundkosten' }]);
  });

  it('ist leer bei jedem anderen Dokument', () => {
    expect(aufteilungAusLesung({ form: 'rechnung' }, { verteilerschluessel: schluessel })).toEqual([]);
    expect(aufteilungAusLesung(null, null)).toEqual([]);
  });

  it('ist leer, wo das Blatt nichts nennt', () => {
    expect(aufteilungAusLesung({ form: 'messdienstabrechnung' }, { verteilerschluessel: [] })).toEqual([]);
  });
});
