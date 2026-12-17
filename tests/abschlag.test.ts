// Zu welcher Rechnung ein Abschlag oder eine Mahnung gehoert, rein. ADR 0296.
// Durch die Berechnung gemessen in tests/bezahlt-im-jahr.test.ts.

import { describe, expect, it } from 'vitest';
import { traegtKeineEigenenKosten, zugehoerigeRechnung, type Abgleichbeleg, type Abgleichzeile } from '@/lib/abschlag';

const b = (id: string, art: string, lieferant: string | null, rechnungsnummer: string | null = null): Abgleichbeleg =>
  ({ id, geltende_art: art, lieferant, rechnungsnummer });
const z = (belegId: string, kostenart: string, von = '2025-01-01', bis = '2025-12-31'): Abgleichzeile =>
  ({ beleg_id: belegId, kostenart_id: kostenart, leistungszeitraum_von: von, leistungszeitraum_bis: bis });

describe('traegtKeineEigenenKosten', () => {
  it('nur Abschlagsrechnung und Mahnung', () => {
    expect(['abschlagsrechnung', 'mahnung'].map(traegtKeineEigenenKosten)).toEqual([true, true]);
    expect(['rechnung', 'gebuehrenbescheid', 'hausgeldabrechnung', null].map(traegtKeineEigenenKosten))
      .toEqual([false, false, false, false]);
  });
});

describe('zugehoerigeRechnung', () => {
  const abschlag = b('a', 'abschlagsrechnung', 'Stadtwerke GmbH');

  it('findet die Schlussrechnung nach Lieferant, Kostenart und Zeitraum', () => {
    const belege = [abschlag, b('r', 'rechnung', 'stadtwerke gmbh')];
    expect(zugehoerigeRechnung(abschlag, belege, [z('a', 'wasser', '2025-01-01', '2025-03-31'), z('r', 'wasser')])).toBe('r');
  });

  it('verlangt jede Kostenart des Abschlags', () => {
    const belege = [abschlag, b('r', 'rechnung', 'Stadtwerke GmbH')];
    expect(zugehoerigeRechnung(abschlag, belege, [z('a', 'wasser'), z('a', 'strom'), z('r', 'wasser')])).toBeNull();
  });

  it('verlangt, dass sich die Zeitraeume ueberschneiden', () => {
    const belege = [abschlag, b('r', 'rechnung', 'Stadtwerke GmbH')];
    expect(zugehoerigeRechnung(abschlag, belege, [z('a', 'wasser'), z('r', 'wasser', '2024-01-01', '2024-12-31')])).toBeNull();
  });

  it('ein anderer Abschlag oder eine Mahnung ist keine Rechnung', () => {
    const belege = [abschlag, b('a2', 'abschlagsrechnung', 'Stadtwerke GmbH'), b('m', 'mahnung', 'Stadtwerke GmbH')];
    expect(zugehoerigeRechnung(abschlag, belege, [z('a', 'wasser'), z('a2', 'wasser'), z('m', 'wasser')])).toBeNull();
  });

  it('die Nummer geht vor und braucht weder Lieferant noch Zeile', () => {
    const mahnung = b('m', 'mahnung', 'Inkasso AG', 'RE-2025/0815');
    const belege = [mahnung, b('r', 'rechnung', 'Stadtwerke GmbH', 'RE 2025 0815')];
    expect(zugehoerigeRechnung(mahnung, belege, [z('m', 'wasser')])).toBe('r');
  });

  it('eine zu kurze Nummer zaehlt nicht, ohne Lieferant gibt es keinen Abgleich', () => {
    const mahnung = b('m', 'mahnung', null, '12');
    const belege = [mahnung, b('r', 'rechnung', null, '12')];
    expect(zugehoerigeRechnung(mahnung, belege, [z('m', 'wasser'), z('r', 'wasser')])).toBeNull();
  });
});
