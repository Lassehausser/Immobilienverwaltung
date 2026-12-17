// Die Messdienstabrechnung, vorbelegt aus der Lesung. ADR 0301, Issue #685.
//
// Ohne Datenbank: die Zeilen je Nutzer aus der Lesung, die Vorbelegung daraus,
// und die Gegenprobe mit der Bestaetigung des Servers. Die zaehlt am Ende:
// eine vollstaendig zugeordnete Vorbelegung muss dort durchgehen, eine mit
// offener Zeile darf es nicht.

import { describe, expect, it } from 'vitest';
import { paketzeilenAus, pruefeMessdienst, type Paketzeile, type RohMessdienst } from '@/lib/beleg/pruefung';
import { messdienstvorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { maengel } from '@/lib/server/bestaetigen';
import type { BestaetigungEingang, Belegvorbelegung } from '@/lib/vertrag';

const WOHNUNGEN = [
  { id: 'eg-li', bezeichnung: 'EG links', etage: null },
  { id: 'eg-re', bezeichnung: 'EG rechts', etage: null },
  { id: 'dg', bezeichnung: 'DG', etage: null },
];
const ZEITRAUM = { von: '2024-01-01', bis: '2024-12-31' };

function kopf(brutto: number | null = null): Belegkopf {
  return {
    objekt_id: 'haus', lieferant: 'Messdienst GmbH', rechnungsnummer: null, rechnungsdatum: '2025-04-01',
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: brutto, nettobetrag_cent: null, notiz: null,
  };
}

function zeile(einheit: string, kostenart: string, betragCent: number, von: string | null = null, bis: string | null = null): Paketzeile {
  return { einheit, kostenart, betragCent, nutzungVon: von, nutzungBis: bis, fundstelle: null };
}

/**
 * Was der Server beim Bestaetigen sagt, wenn der Vermieter die Vorbelegung
 * unveraendert abschickt. Ohne Filter: auch ein fehlender Rechnungsbetrag
 * zaehlt, und ein Messdienstpaket traegt oft keinen.
 */
function verteilmaengel(v: Belegvorbelegung): string[] {
  return maengel(v.entwurf as unknown as BestaetigungEingang);
}

describe('Die Zeilen je Nutzer aus der Lesung', () => {
  const roh = (zeilen: RohMessdienst['einheitsbetraege']) => ({ einheitsbetraege: zeilen });

  it('nimmt Wohnung, Kostenart, Betrag und Zeitraum', () => {
    expect(paketzeilenAus(roh([{
      einheit_bezeichnung: ' EG links ', kostenart_text: 'Heizkosten', betrag: '403,68', anteil_text: null,
      nutzungszeitraum_von: '2024-01-01', nutzungszeitraum_bis: '2024-06-30', fundstelle: 'EG links 403,68',
    }]))).toEqual([{
      einheit: 'EG links', kostenart: 'Heizkosten', betragCent: 40_368,
      nutzungVon: '2024-01-01', nutzungBis: '2024-06-30', fundstelle: 'EG links 403,68', nummer: 1,
    }]);
  });

  it('laesst einen halben oder verdrehten Zeitraum fallen, nicht die Zeile', () => {
    const [halb, verdreht] = paketzeilenAus(roh([
      { einheit_bezeichnung: 'DG', kostenart_text: 'Heizkosten', betrag: '1,00', anteil_text: null, nutzungszeitraum_von: '2024-01-01', nutzungszeitraum_bis: null, fundstelle: null },
      { einheit_bezeichnung: 'DG', kostenart_text: 'Heizkosten', betrag: '1,00', anteil_text: null, nutzungszeitraum_von: '2024-12-31', nutzungszeitraum_bis: '2024-01-01', fundstelle: null },
    ]));
    expect([halb.nutzungVon, halb.nutzungBis, verdreht.nutzungVon]).toEqual([null, null, null]);
  });

  it('uebergeht eine Zeile ohne Betrag und liest eine aeltere ohne Zeitraumfelder', () => {
    expect(paketzeilenAus(roh([
      { einheit_bezeichnung: 'DG', kostenart_text: 'Heizkosten', betrag: null, anteil_text: null, fundstelle: null },
      { einheit_bezeichnung: 'DG', kostenart_text: 'Heizkosten', betrag: '5,00', anteil_text: null, fundstelle: null },
    ]))).toEqual([{ ...zeile('DG', 'Heizkosten', 500), nummer: 2 }]);
  });

  it('steht im geprueften Paket', () => {
    const g = pruefeMessdienst({
      dokumentart: 'messdienstabrechnung', anmerkung: null, lieferant: 'Messdienst GmbH', liegenschaft: null,
      abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31', gesamtkosten: [],
      einheitsbetraege: [{ einheit_bezeichnung: 'DG', kostenart_text: 'Heizkosten', betrag: '5,00', anteil_text: null, fundstelle: null }],
    } as RohMessdienst);
    expect(g.zeilen).toEqual([{ ...zeile('DG', 'Heizkosten', 500), nummer: 1 }]);
  });
});

describe('Die Vorbelegung', () => {
  const ohneWechsel = [
    zeile('EG links', 'Heizkosten', 40_000), zeile('EG rechts', 'Heizkosten', 35_000), zeile('DG', 'Heizkosten', 25_000),
    zeile('EG links', 'Warmwasser', 10_000), zeile('EG rechts', 'Warmwasser', 8_000), zeile('DG', 'Warmwasser', 6_000),
  ];

  it('legt je Kostenart eine Position mit externe_abrechnung an, Betrag ist die Summe', () => {
    const v = messdienstvorbelegungAus(ohneWechsel, kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(v.entwurf.positionen.map((p) => [p.betrag_cent, p.umlageschluessel, p.leistungszeitraum_von])).toEqual([
      [100_000, 'externe_abrechnung', '2024-01-01'],
      [24_000, 'externe_abrechnung', '2024-01-01'],
    ]);
    expect(v.zeilen.map((z) => [z.wortlaut, z.betrag_aus])).toEqual([['Heizkosten', 'messdienst'], ['Warmwasser', 'messdienst']]);
  });

  it('traegt die Betraege bei den Wohnungen ein, die die Wohnungsregel erkennt', () => {
    const v = messdienstvorbelegungAus(ohneWechsel, kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([
      { einheit_id: 'eg-li', betrag_cent: 40_000, nutzung_von: null, nutzung_bis: null },
      { einheit_id: 'eg-re', betrag_cent: 35_000, nutzung_von: null, nutzung_bis: null },
      { einheit_id: 'dg', betrag_cent: 25_000, nutzung_von: null, nutzung_bis: null },
    ]);
    expect(v.zeilen[0].offen).toEqual([]);
  });

  it('geht vollstaendig zugeordnet durch die Bestaetigung', () => {
    expect(verteilmaengel(messdienstvorbelegungAus(ohneWechsel, kopf(), ZEITRAUM, WOHNUNGEN)!)).toEqual([]);
  });

  it('haelt zwei Nutzer derselben Wohnung je Zeitraum getrennt', () => {
    const v = messdienstvorbelegungAus([
      zeile('EG links', 'Heizkosten', 70_000, '2024-01-01', '2024-06-30'),
      zeile('EG links', 'Heizkosten', 30_000, '2024-07-01', '2024-12-31'),
      zeile('DG', 'Heizkosten', 25_000),
    ], kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([
      { einheit_id: 'eg-li', betrag_cent: 70_000, nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30' },
      { einheit_id: 'eg-li', betrag_cent: 30_000, nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31' },
      { einheit_id: 'dg', betrag_cent: 25_000, nutzung_von: null, nutzung_bis: null },
    ]);
    expect(v.zeilen[0].hinweise).toEqual([]);
    expect(verteilmaengel(v)).toEqual([]);
  });

  it('zaehlt zwei Zeilen derselben Wohnung ohne Zeitraum zusammen und sagt es', () => {
    const v = messdienstvorbelegungAus([
      zeile('EG links', 'Heizkosten', 70_000), zeile('EG links', 'Heizkosten', 30_000),
    ], kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([
      { einheit_id: 'eg-li', betrag_cent: 100_000, nutzung_von: null, nutzung_bis: null },
    ]);
    expect(v.zeilen[0].hinweise).toHaveLength(1);
    expect(v.zeilen[0].hinweise![0]).toContain('zusammengezählt');
  });

  it('laesst eine Zeile ohne sichere Wohnung offen, nennt sie und zaehlt sie in die Summe', () => {
    const v = messdienstvorbelegungAus([
      zeile('EG links', 'Heizkosten', 40_000), zeile('Nutzer 07', 'Heizkosten', 12_345),
    ], kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(v.entwurf.positionen[0].betrag_cent).toBe(52_345);
    expect(v.entwurf.positionen[0].betraege_je_einheit.map((b) => b.einheit_id)).toEqual(['eg-li']);
    expect(v.zeilen[0].offen).toEqual([
      { bezeichnung: 'Nutzer 07', betrag_cent: 12_345, nutzung_von: null, nutzung_bis: null, fundstelle: null },
    ]);
  });

  it('kommt mit einer offenen Zeile nicht durch die Bestaetigung', () => {
    const v = messdienstvorbelegungAus([
      zeile('EG links', 'Heizkosten', 40_000), zeile('Nutzer 07', 'Heizkosten', 12_345),
    ], kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(verteilmaengel(v).join(' ')).toContain('ergeben');
  });

  it('erkennt ohne Wohnungen keine, und jede Zeile bleibt offen', () => {
    const v = messdienstvorbelegungAus([zeile('EG links', 'Heizkosten', 40_000)], kopf(), ZEITRAUM, [])!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([]);
    expect(v.zeilen[0].offen).toHaveLength(1);
  });

  it('belegt ohne Rechnungsbetrag die Summe vor und laesst einen genannten stehen', () => {
    expect(messdienstvorbelegungAus(ohneWechsel, kopf(), ZEITRAUM, WOHNUNGEN)!.entwurf.bruttobetrag_cent).toBe(124_000);
    expect(messdienstvorbelegungAus(ohneWechsel, kopf(130_000), ZEITRAUM, WOHNUNGEN)!.entwurf.bruttobetrag_cent).toBe(130_000);
  });

  it('nimmt "Heizkosten" und "heizkosten" als eine Kostenart', () => {
    const v = messdienstvorbelegungAus([
      zeile('EG links', 'Heizkosten', 40_000), zeile('DG', 'heizkosten', 25_000),
    ], kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0].betrag_cent).toBe(65_000);
  });

  it('macht ohne Zeilen keine Vorbelegung', () => {
    expect(messdienstvorbelegungAus([], kopf(), ZEITRAUM, WOHNUNGEN)).toBeNull();
  });
});
