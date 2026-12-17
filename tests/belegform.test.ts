// Die Form, in der eine bestaetigte Kostenposition zurueckkommt. Issue #67.
//
// Der Hinweg nimmt `kostenart_code` und loest ihn zur `kostenart_id` auf
// (lib/server/bestaetigen.ts). Der Rueckweg gab bis hierher die rohe Zeile
// heraus — mit der Kennung statt des Codes und ohne die Betraege je Wohnung,
// die in `kostenposition_einheit` liegen.
//
// Die Wirkung war still, und das ist der Grund fuer diese Datei: die
// Oberflaeche haette an jeder Position "Kostenart auswaehlen" gemeldet, an
// einem Beleg, den der Vermieter gerade geprueft hat, und die Summenprobe
// waere auf `undefined` gelaufen. Kein Fehler, keine Meldung — nur eine
// Aufforderung, Arbeit noch einmal zu tun, die schon getan war.
//
// Geprueft wird die Umformung und nicht die Abfrage: `formePositionen` ist
// rein und braucht keine Uebungsdatenbank. Dass die Abfrage die richtigen
// Spalten holt, haelt der Uebersetzer ueber die erzeugten Datenbanktypen;
// dass Hin- und Rueckweg dieselben Felder tragen, haelt die Zusage
// `PositionAusgangWieEingang` in lib/vertrag.ts.

import { describe, expect, it } from 'vitest';
import { formePositionen, type Kostenpositionszeile } from '@/lib/server/belege';

const ART_WASSER = '11111111-1111-4111-8111-111111111111';
const ART_HEIZUNG = '22222222-2222-4222-8222-222222222222';
const BELEG = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const WOHNUNG_1 = 'e1111111-1111-4111-8111-111111111111';
const WOHNUNG_2 = 'e2222222-2222-4222-8222-222222222222';

const ARTEN = [
  { id: ART_WASSER, code: 'wasserversorgung' },
  { id: ART_HEIZUNG, code: 'heizung_brennstoff' },
];

function zeile(teil: Partial<Kostenpositionszeile> = {}): Kostenpositionszeile {
  return {
    id: 'p1',
    beleg_id: BELEG,
    kostenart_id: ART_WASSER,
    betrag_cent: 120_00,
    leistungszeitraum_von: '2025-01-01',
    leistungszeitraum_bis: '2025-12-31',
    umlageschluessel: 'wohnflaeche',
    einheit_id: null,
    ...teil,
  };
}

describe('Der Rueckweg traegt die Form des Hinwegs', () => {
  it('gibt den Code der Kostenart heraus und nicht ihre Kennung', () => {
    const [p] = formePositionen([zeile()], ARTEN, []).get(BELEG)!;
    expect(p.kostenart_code).toBe('wasserversorgung');
    expect(p).not.toHaveProperty('kostenart_id');
  });

  it('haengt die Betraege je Wohnung an, die in der Zeile nicht stehen', () => {
    const [p] = formePositionen(
      [zeile({ id: 'p1', umlageschluessel: 'externe_abrechnung', betrag_cent: 300_00 })],
      ARTEN,
      [
        { kostenposition_id: 'p1', einheit_id: WOHNUNG_1, betrag_cent: 180_00 },
        { kostenposition_id: 'p1', einheit_id: WOHNUNG_2, betrag_cent: 120_00 },
      ],
    ).get(BELEG)!;

    // Seit ADR 0291 mit dem Nutzungszeitraum, null fuer die ganze Wohnung.
    expect(p.betraege_je_einheit).toEqual([
      { einheit_id: WOHNUNG_1, betrag_cent: 180_00, nutzung_von: null, nutzung_bis: null },
      { einheit_id: WOHNUNG_2, betrag_cent: 120_00, nutzung_von: null, nutzung_bis: null },
    ]);
    // Die Summenprobe der Oberflaeche. Sie lief vorher auf undefined.
    const summe = p.betraege_je_einheit.reduce((n, e) => n + e.betrag_cent, 0);
    expect(summe).toBe(p.betrag_cent);
  });

  it('gibt Betraege je Nutzungszeitraum mit ihrem Zeitraum heraus (ADR 0291)', () => {
    const [p] = formePositionen(
      [zeile({ id: 'p1', umlageschluessel: 'externe_abrechnung', betrag_cent: 1_000_00 })],
      ARTEN,
      [
        { kostenposition_id: 'p1', einheit_id: WOHNUNG_1, betrag_cent: 700_00, nutzung_von: '2025-01-01', nutzung_bis: '2025-06-30' },
        { kostenposition_id: 'p1', einheit_id: WOHNUNG_1, betrag_cent: 300_00, nutzung_von: '2025-07-01', nutzung_bis: '2025-12-31' },
      ],
    ).get(BELEG)!;
    expect(p.betraege_je_einheit).toEqual([
      { einheit_id: WOHNUNG_1, betrag_cent: 700_00, nutzung_von: '2025-01-01', nutzung_bis: '2025-06-30' },
      { einheit_id: WOHNUNG_1, betrag_cent: 300_00, nutzung_von: '2025-07-01', nutzung_bis: '2025-12-31' },
    ]);
  });

  it('gibt eine Position ohne Betraege je Wohnung die leere Liste, nie undefined', () => {
    const [p] = formePositionen([zeile()], ARTEN, []).get(BELEG)!;
    expect(p.betraege_je_einheit).toEqual([]);
    // Genau der Ausdruck aus der Belegansicht, der vorher warf.
    expect(() => p.betraege_je_einheit.reduce((n, e) => n + e.betrag_cent, 0)).not.toThrow();
  });

  it('haelt die Betraege je Wohnung an ihrer eigenen Position auseinander', () => {
    const jeBeleg = formePositionen(
      [zeile({ id: 'p1' }), zeile({ id: 'p2', kostenart_id: ART_HEIZUNG })],
      ARTEN,
      [
        { kostenposition_id: 'p2', einheit_id: WOHNUNG_1, betrag_cent: 50_00 },
      ],
    );
    const [erste, zweite] = jeBeleg.get(BELEG)!;
    expect(erste.betraege_je_einheit).toEqual([]);
    expect(zweite.betraege_je_einheit).toHaveLength(1);
    expect(zweite.kostenart_code).toBe('heizung_brennstoff');
  });

  it('reicht die Direktzuordnung mit ihrer Wohnung durch', () => {
    const [p] = formePositionen(
      [zeile({ umlageschluessel: 'direktzuordnung', einheit_id: WOHNUNG_1 })],
      ARTEN,
      [],
    ).get(BELEG)!;
    expect(p.umlageschluessel).toBe('direktzuordnung');
    expect(p.einheit_id).toBe(WOHNUNG_1);
  });

  it('gruppiert nach Beleg', () => {
    const anderer = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const jeBeleg = formePositionen(
      [zeile({ id: 'p1' }), zeile({ id: 'p2', beleg_id: anderer })],
      ARTEN,
      [],
    );
    expect(jeBeleg.get(BELEG)).toHaveLength(1);
    expect(jeBeleg.get(anderer)).toHaveLength(1);
  });

  it('gibt einer verschwundenen Kostenart den leeren Code, statt still etwas zu erfinden', () => {
    // Die Oberflaeche findet zum leeren Code nichts und meldet "Kostenart
    // auswaehlen". Das ist hier die richtige Aussage: die Kostenart ist weg.
    const [p] = formePositionen([zeile({ kostenart_id: 'weg' })], ARTEN, []).get(BELEG)!;
    expect(p.kostenart_code).toBe('');
  });

  it('gibt fuer einen Beleg ohne Positionen nichts heraus', () => {
    expect(formePositionen([], ARTEN, []).get(BELEG)).toBeUndefined();
  });
});
