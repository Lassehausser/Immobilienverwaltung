// Kopf und Rahmen der Messdienstabrechnung. ADR 0447, Issue #1407.
//
// Ohne Datenbank: das Datum und die Nummer aus der Lesung bis in den Kopf
// des Belegs, und je Position der Schluessel der Zeile der Gesamtkosten,
// nur wenn dort dieselbe Zahl steht.

import { describe, expect, it } from 'vitest';
import { pruefeMessdienst, type Paketzeile, type RohMessdienst } from '@/lib/beleg/pruefung';
import { kopfrechnung } from '@/lib/beleg/verarbeitung';
import { verankereGelesenes, type Wort } from '@/lib/beleg/verankerung';
import { gesamtkostenzeile, messdienstvorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import schema from '@/lib/beleg/messdienst-schema.json';

function paket(aenderung: Partial<RohMessdienst> = {}): RohMessdienst {
  return {
    dokumentart: 'messdienstabrechnung', anmerkung: null, lieferant: 'Messdienst GmbH', liegenschaft: null,
    abrechnungszeitraum_von: '2025-08-01', abrechnungszeitraum_bis: '2026-07-31',
    gesamtkosten: [{ kostenart_text: 'Heizkosten', betrag: '650,00', fundstelle: 'Heizkosten 650,00' }],
    einheitsbetraege: [
      { einheit_bezeichnung: 'EG', kostenart_text: 'Heizkosten', betrag: '400,00', anteil_text: null, fundstelle: null },
      { einheit_bezeichnung: 'DG', kostenart_text: 'Heizkosten', betrag: '250,00', anteil_text: null, fundstelle: null },
    ],
    ...aenderung,
  };
}

describe('Das Datum und die Nummer im Kopf', () => {
  it('fragt der Fragebogen ab, jeweils mit Fundstelle', () => {
    for (const f of ['rechnungsdatum', 'rechnungsdatum_fundstelle', 'rechnungsnummer', 'rechnungsnummer_fundstelle']) {
      expect(schema.schema.required).toContain(f);
      expect(Object.keys(schema.schema.properties)).toContain(f);
    }
  });

  it('stehen im geprueften Paket', () => {
    const g = pruefeMessdienst(paket({ rechnungsdatum: '2026-09-14', rechnungsnummer: ' R-2026-117 ' }));
    expect([g.rechnungsdatum, g.rechnungsnummer]).toEqual(['2026-09-14', 'R-2026-117']);
  });

  it('bleiben leer, wenn nichts oder kein Datum dasteht, und eine aeltere Lesung bleibt lesbar', () => {
    expect(pruefeMessdienst(paket({ rechnungsdatum: '14.09.2026', rechnungsnummer: '' }))).toMatchObject({
      rechnungsdatum: null, rechnungsnummer: null,
    });
    expect(pruefeMessdienst(paket())).toMatchObject({ rechnungsdatum: null, rechnungsnummer: null });
  });

  it('eine fehlende Nummer ist kein Befund', () => {
    const mit = pruefeMessdienst(paket({ rechnungsdatum: '2026-09-14', rechnungsnummer: 'R-1' }));
    const ohne = pruefeMessdienst(paket({ rechnungsdatum: '2026-09-14', rechnungsnummer: null }));
    expect(ohne.befunde).toEqual(mit.befunde);
    expect(ohne.konfidenz).toBe(mit.konfidenz);
  });

  it('kommen in den Kopf des Belegs, beim Messdienst aus dem Paket', () => {
    const messdienst = pruefeMessdienst(paket({ rechnungsdatum: '2026-09-14', rechnungsnummer: null }));
    expect(kopfrechnung({ gelesen: null, messdienst })).toEqual({ rechnungsnummer: null, rechnungsdatum: '2026-09-14' });
    expect(kopfrechnung({ gelesen: null, messdienst: null })).toEqual({ rechnungsnummer: null, rechnungsdatum: null });
  });

  it('werden auf dem Blatt gefunden, das Datum in seiner Schreibweise', () => {
    const markdown = 'Messdienst GmbH\n\nerstellt am 14.09.2026\n\nHeizkosten 650,00';
    const woerter: Wort[] = [];
    const muster = /\s*\S+/g;
    let t: RegExpExecArray | null;
    while ((t = muster.exec(markdown)) !== null) woerter.push({ text: t[0], confidence: 0.99, startIndex: t.index });
    const v = verankereGelesenes('messdienstabrechnung', {
      ...paket(), lieferant_fundstelle: 'Messdienst GmbH',
      rechnungsdatum: '2026-09-14', rechnungsdatum_fundstelle: 'erstellt am 14.09.2026',
      rechnungsnummer: null, rechnungsnummer_fundstelle: null,
    }, [{ markdown, confidenceScores: { wordConfidenceScores: woerter } }]);
    expect(v.rechnungsdatum.gefunden).toBe(true);
    expect(v.rechnungsnummer?.gefunden ?? false).toBe(false);
  });
});

describe('Die Zeile der Gesamtkosten an der Position', () => {
  const gesamt = [
    { kostenart_text: 'Warmwasser', betrag: '120,00' },
    { kostenart_text: 'Heizkosten', betrag: '4.410,35' },
  ];

  it('ist die Zeile mit demselben Wortlaut und demselben Betrag', () => {
    expect(gesamtkostenzeile('heizkosten ', 441_035, gesamt)).toBe('gesamtkosten.2');
  });

  it('fehlt, wenn der Betrag um einen Cent abweicht', () => {
    expect(gesamtkostenzeile('Heizkosten', 441_034, gesamt)).toBeNull();
  });

  it('fehlt, wenn das Blatt die Kostenart anders nennt; gedeutet wird nicht', () => {
    expect(gesamtkostenzeile('Heizung', 441_035, gesamt)).toBeNull();
    expect(gesamtkostenzeile('Heizkosten', 441_035, [])).toBeNull();
  });

  it('nimmt bei zwei gleich lautenden Zeilen die erste, wie die Summenprobe', () => {
    const doppelt = [{ kostenart_text: 'Heizkosten', betrag: '1,00' }, { kostenart_text: 'Heizkosten', betrag: '4.410,35' }];
    expect(gesamtkostenzeile('Heizkosten', 441_035, doppelt)).toBeNull();
    expect(gesamtkostenzeile('Heizkosten', 100, doppelt)).toBe('gesamtkosten.1');
  });

  it('steht an der vorbelegten Position, und nur dort, wo die Summe dasteht', () => {
    const kopf: Belegkopf = {
      objekt_id: 'haus', lieferant: 'Messdienst GmbH', rechnungsnummer: null, rechnungsdatum: '2026-09-14',
      zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
    };
    const zeile = (einheit: string, kostenart: string, betragCent: number): Paketzeile =>
      ({ einheit, kostenart, betragCent, nutzungVon: null, nutzungBis: null, fundstelle: null });
    const v = messdienstvorbelegungAus(
      [zeile('EG', 'Heizkosten', 400_000), zeile('DG', 'Heizkosten', 41_035), zeile('EG', 'Kaltwasser', 9_000)],
      kopf, { von: '2025-08-01', bis: '2026-07-31' }, [], null, null, [],
      [...gesamt, { kostenart_text: 'Kaltwasser', betrag: '95,00' }],
    )!;
    expect(v.zeilen.map((z) => z.fundstelle_schluessel)).toEqual(['gesamtkosten.2', undefined]);
    expect(v.zeilen[1]).not.toHaveProperty('fundstelle_schluessel');
  });

  it('fehlt ohne Gesamtkosten, wie bisher', () => {
    const kopf = { objekt_id: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null };
    const v = messdienstvorbelegungAus(
      [{ einheit: 'EG', kostenart: 'Heizkosten', betragCent: 100, nutzungVon: null, nutzungBis: null, fundstelle: null }],
      kopf, { von: null, bis: null }, [],
    )!;
    expect(v.zeilen[0]).not.toHaveProperty('fundstelle_schluessel');
  });
});
