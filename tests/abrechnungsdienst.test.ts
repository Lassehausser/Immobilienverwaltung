// Der Abrechnungsdienst einer Hausgeldabrechnung gegen die Verbrauchserfassung
// des Messdienstes. ADR 0360, Issue #858.
//
// Die Regel ist rein und steht in lib/abrechnungsdienst.ts; hier wird sie ohne
// Datenbank durchgespielt. Die Zahlen sind die des Laufs vom 2026-10-06, ohne
// Namen: die Zeile „Abrechnungsdienst“ der Hausgeldabrechnung mit 976,47 Euro
// fuer die Gemeinschaft und 202,13 Euro Anteil, der Messdienst mit den Posten
// „Verbrauchserfassung“ 864,51 Euro und „Verbrauchserfassung KW“ 111,96 Euro.

import { describe, expect, it } from 'vitest';
import {
  istVerbrauchserfassung, nichtUmlegenVorschlag, postenDerVerbrauchserfassung, type Hausgeldzeile, type Messdienstkandidat,
} from '@/lib/abrechnungsdienst';
import { klaerungsmaengel } from '@/lib/klaerung';

const JAHR = { von: '2024-01-01', bis: '2024-12-31' };

function zeile(teile: Partial<Hausgeldzeile> = {}): Hausgeldzeile {
  return { kostenart_code: 'abrechnungsdienst', gesamtbetrag: '976,47', ...JAHR, ...teile };
}

function messdienst(teile: Partial<Messdienstkandidat> = {}): Messdienstkandidat {
  return {
    beleg_id: 'md',
    ...JAHR,
    gesamtkosten: [
      { kostenart_text: 'Heizkosten', betrag: '7.414,85' },
      { kostenart_text: 'Verbrauchserfassung', betrag: '864,51' },
      { kostenart_text: 'Gerätemiete Heizung', betrag: '248,69' },
      { kostenart_text: 'Verbrauchserfassung KW', betrag: '111,96' },
    ],
    ...teile,
  };
}

describe('Ergibt der Abrechnungsdienst die Verbrauchserfassung des Messdienstes', () => {
  it('schlaegt bei der Summe der Posten vor, ihn nicht umzulegen, mit beiden Betraegen', () => {
    expect(nichtUmlegenVorschlag(zeile(), [messdienst()])).toEqual({
      messdienst_beleg_id: 'md',
      hausgeld_gesamt_cent: 97647,
      messdienst_cent: 97647,
      posten: [
        { bezeichnung: 'Verbrauchserfassung', cent: 86451 },
        { bezeichnung: 'Verbrauchserfassung KW', cent: 11196 },
      ],
      kennung: 'nicht_umlegen_wie_messdienst',
      werte: { betrag: '976,47 €', posten: '864,51 € und 111,96 €' },
      satz: 'Nicht auf die Mieter umlegen: dieselben 976,47 € stehen schon in der Abrechnung des Messdienstes, '
        + 'dort als 864,51 € und 111,96 €.',
    });
  });

  it('und bei einem einzelnen Posten, dann ohne Aufzaehlung', () => {
    const v = nichtUmlegenVorschlag(zeile({ gesamtbetrag: '864,51' }), [messdienst()]);
    expect(v?.posten).toEqual([{ bezeichnung: 'Verbrauchserfassung', cent: 86451 }]);
    expect(v?.werte.posten).toBeNull();
    expect(v?.satz).toBe('Nicht auf die Mieter umlegen: dieselben 864,51 € stehen schon in der Abrechnung des Messdienstes.');
  });

  it('nimmt den Betrag mit Euro-Zeichen wie ohne', () => {
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: '976,47 €' }), [messdienst()])?.messdienst_cent).toBe(97647);
  });
});

describe('Kein Vorschlag', () => {
  it('bei einem Cent Unterschied', () => {
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: '976,46' }), [messdienst()])).toBeNull();
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: '976,48' }), [messdienst()])).toBeNull();
  });

  it('mit dem Anteil der Wohnung allein: ohne Spalte „Gesamt“ wird nichts verglichen', () => {
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: null }), [messdienst()])).toBeNull();
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: undefined }), [messdienst()])).toBeNull();
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: '202,13' }), [messdienst()])).toBeNull();
  });

  it('an einer anderen Kostenart', () => {
    expect(nichtUmlegenVorschlag(zeile({ kostenart_code: 'hauswart' }), [messdienst()])).toBeNull();
    expect(nichtUmlegenVorschlag(zeile({ kostenart_code: null }), [messdienst()])).toBeNull();
  });

  it('ohne Gesamtkosten des Messdienstes oder ohne Posten der Verbrauchserfassung', () => {
    expect(nichtUmlegenVorschlag(zeile(), [messdienst({ gesamtkosten: null })])).toBeNull();
    expect(nichtUmlegenVorschlag(zeile(), [messdienst({ gesamtkosten: [{ kostenart_text: 'Heizkosten', betrag: '976,47' }] })]))
      .toBeNull();
  });

  it('ohne Messdienstabrechnung', () => {
    expect(nichtUmlegenVorschlag(zeile(), [])).toBeNull();
  });

  it('wenn ein Posten der Verbrauchserfassung keinen lesbaren Betrag hat: dann keine Summe', () => {
    const md = messdienst({
      gesamtkosten: [
        { kostenart_text: 'Verbrauchserfassung', betrag: '864,51' },
        { kostenart_text: 'Verbrauchserfassung KW', betrag: '111,96' },
        { kostenart_text: 'Abrechnungsservice', betrag: null },
      ],
    });
    expect(nichtUmlegenVorschlag(zeile(), [md])).toBeNull();
    // Ein einzelner Posten laesst sich trotzdem vergleichen.
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: '111,96' }), [md])?.messdienst_cent).toBe(11196);
  });

  it('mit der Lesung des Laufs selbst: dort nennen die Gesamtkosten nur die drei Gruppen', () => {
    // So hat der Fragebogen die Techem-Abrechnung am 2026-10-06 gelesen, vor
    // dem Feld `gesamtkosten_posten`. Die Posten der Verbrauchserfassung
    // stehen auf dem Blatt innerhalb der Gruppen. Eine solche aeltere Lesung
    // traegt keine Unterposten, und dann gibt es keinen Vorschlag.
    const gelesen = messdienst({
      gesamtkosten: [
        { kostenart_text: 'Heizkosten', betrag: '7.414,85' },
        { kostenart_text: 'Warmwasserkosten', betrag: '2.346,02' },
        { kostenart_text: 'Kaltwasserkosten', betrag: '1.170,07' },
      ],
    });
    expect(nichtUmlegenVorschlag(zeile(), [gelesen])).toBeNull();
  });
});

describe('Die Unterposten der Gesamtkosten (ADR 0360, Folgen 2026-10-14)', () => {
  // Die Lesung des Laufs, wie der Fragebogen sie seit dem 2026-10-14 liefern
  // soll: die drei Gruppen wie gelesen, dazu die Unterposten vom Blatt.
  // Nachgestellt, nicht am Modell gemessen.
  const lauf = messdienst({
    gesamtkosten: [
      { kostenart_text: 'Heizkosten', betrag: '7.414,85' },
      { kostenart_text: 'Warmwasserkosten', betrag: '2.346,02' },
      { kostenart_text: 'Kaltwasserkosten', betrag: '1.170,07' },
    ],
    unterposten: [
      { gruppe: 'Heizkosten', bezeichnung: 'Kaminfeger', betrag: '132,03' },
      { gruppe: 'Heizkosten', bezeichnung: 'Betriebsstrom 5.00% von Brennstoff', betrag: '364,68' },
      { gruppe: 'Heizkosten', bezeichnung: 'Verbrauchserfassung', betrag: '864,51' },
      { gruppe: 'Heizkosten', bezeichnung: 'Gerätemiete Heizung', betrag: '248,69' },
      { gruppe: 'Kaltwasserkosten', bezeichnung: 'Kaltwasser Betrag', betrag: '1.058,11' },
      { gruppe: 'Kaltwasserkosten', bezeichnung: 'Verbrauchserfassung KW', betrag: '111,96' },
    ],
  });

  it('tragen den Vorschlag, wo die Gesamtkosten nur die Gruppen nennen', () => {
    const v = nichtUmlegenVorschlag(zeile(), [lauf]);
    expect(v?.messdienst_cent).toBe(97_647);
    expect(v?.posten).toEqual([
      { bezeichnung: 'Verbrauchserfassung', cent: 86_451 },
      { bezeichnung: 'Verbrauchserfassung KW', cent: 11_196 },
    ]);
    expect(nichtUmlegenVorschlag(zeile({ gesamtbetrag: '976,46' }), [lauf])).toBeNull();
  });

  it('zaehlen einen Posten nicht doppelt, der auch unter den Gesamtkosten steht', () => {
    const doppelt = messdienst({
      unterposten: [{ gruppe: 'Heizkosten', bezeichnung: 'Verbrauchserfassung', betrag: '864,51' }],
    });
    expect(postenDerVerbrauchserfassung(doppelt.gesamtkosten, doppelt.unterposten ?? null).posten).toHaveLength(2);
    expect(nichtUmlegenVorschlag(zeile(), [doppelt])?.messdienst_cent).toBe(97_647);
  });
});

describe('Der Zeitraum', () => {
  it('gilt, wenn der Messdienst den Zeitraum der Zeile umfasst', () => {
    const laenger = messdienst({ von: '2023-10-01', bis: '2024-12-31' });
    expect(nichtUmlegenVorschlag(zeile(), [laenger])).not.toBeNull();
  });

  it('gilt nicht, wenn er ihn nur zum Teil deckt oder nicht lesbar ist', () => {
    expect(nichtUmlegenVorschlag(zeile(), [messdienst({ von: '2024-05-01', bis: '2025-04-30' })])).toBeNull();
    expect(nichtUmlegenVorschlag(zeile(), [messdienst({ von: null })])).toBeNull();
    expect(nichtUmlegenVorschlag(zeile({ von: null }), [messdienst()])).toBeNull();
  });

  it('waehlt nur, wenn genau eine Messdienstabrechnung passt', () => {
    const anderesJahr = messdienst({ beleg_id: 'md-2023', von: '2023-01-01', bis: '2023-12-31' });
    expect(nichtUmlegenVorschlag(zeile(), [anderesJahr, messdienst()])?.messdienst_beleg_id).toBe('md');
    expect(nichtUmlegenVorschlag(zeile(), [messdienst(), messdienst({ beleg_id: 'md-zweite' })])).toBeNull();
  });
});

describe('Welche Posten zur Verbrauchserfassung zaehlen', () => {
  it('nach dem Wort und nach der Wortliste, ohne Geraetemiete und Heizkosten', () => {
    expect(istVerbrauchserfassung('Verbrauchserfassung')).toBe(true);
    expect(istVerbrauchserfassung('Verbrauchserfassung KW')).toBe(true);
    expect(istVerbrauchserfassung('Abrechnungsservice')).toBe(true);
    expect(istVerbrauchserfassung('Abrechnungsdienst')).toBe(true);
    expect(istVerbrauchserfassung('Abrechnungsservice Heizung')).toBe(true);
    expect(istVerbrauchserfassung('Gerätemiete Heizung')).toBe(false);
    expect(istVerbrauchserfassung('Heizkosten')).toBe(false);
    expect(istVerbrauchserfassung(null)).toBe(false);
  });

  it('in der Reihenfolge des Blattes, in Cent', () => {
    expect(postenDerVerbrauchserfassung(messdienst().gesamtkosten)).toEqual({
      posten: [{ bezeichnung: 'Verbrauchserfassung', cent: 86451 }, { bezeichnung: 'Verbrauchserfassung KW', cent: 11196 }],
      vollstaendig: true,
    });
  });
});

describe('Der Vorschlag beantwortet die Rueckfrage nicht', () => {
  it('beim Bestaetigen bleibt die Antwort Pflicht', () => {
    expect(nichtUmlegenVorschlag(zeile(), [messdienst()])).not.toBeNull();
    expect(klaerungsmaengel({ kostenart_code: 'abrechnungsdienst', klaerung_antwort: null }, 'Position 1')).toHaveLength(1);
  });
});
