// Eine Aufstellung mehrerer Rechnungen braucht kein Rechnungsdatum (ADR 0429,
// Lasse am 2026-10-27, #1376). Ihr Jahr kommt aus der Zahlung; fehlt die,
// haelt die Abrechnung an und fragt nach dem Monat, wie bei jeder Rechnung
// ohne Angabe (ADR 0355). Eine gewoehnliche Rechnung braucht es weiter.

import { describe, expect, it } from 'vitest';
import { maengelMitKennung, type BestaetigungEingang } from '@/lib/server/bestaetigen';
import { abflussstelle } from '@/lib/abfluss';

const eingang = (ueber: Partial<BestaetigungEingang> = {}): BestaetigungEingang => ({
  lieferant: 'Stadtwerke Beispiel', rechnungsdatum: null, bruttobetrag_cent: 12_000,
  positionen: [{
    kostenart_code: 'muell', betrag_cent: 12_000, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
  }],
  ...ueber,
} as unknown as BestaetigungEingang);

describe('Das Rechnungsdatum einer Aufstellung', () => {
  it('fehlt bei einer gewoehnlichen Rechnung', () => {
    expect(maengelMitKennung(eingang()).map((m) => m.feld)).toContain('rechnungsdatum');
  });

  it('ist bei einer Aufstellung keine Pflicht', () => {
    expect(maengelMitKennung(eingang(), true).map((m) => m.feld)).not.toContain('rechnungsdatum');
  });

  it('muss auch bei einer Aufstellung ein Datum sein, wenn es dasteht', () => {
    expect(maengelMitKennung(eingang({ rechnungsdatum: '31.12.2025' }), true).map((m) => m.feld)).toContain('rechnungsdatum');
  });

  it('ihr Jahr kommt aus dem Monat der Zahlung', () => {
    expect(abflussstelle({ zahlungsdatum: null, bezahltImMonat: '2025-08', bezahltImJahr: null, rechnungsdatum: null }))
      .toEqual({ art: 'monat', monat: '2025-08' });
  });

  it('ohne Zahlungsangabe ist es unbekannt, und die Abrechnung fragt', () => {
    expect(abflussstelle({ zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null, rechnungsdatum: null }))
      .toEqual({ art: 'unbekannt' });
  });
});
