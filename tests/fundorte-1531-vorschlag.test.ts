// Die Rahmen im Vorschlag der eigenen Abrechnung. ADR 0456, Punkt 4 und 5.
//
// Ein verworfener Kopfwert verliert seinen Rahmen, und die Personen der
// Einheit zeigen auf die Kostenzeile, aus der sie kommen.

import { describe, expect, it } from 'vitest';
import { rahmenDesVorschlags } from '@/lib/server/eigene-abrechnung';
import { zeileDerPersonenDerWohnung } from '@/lib/personen-aus-abrechnung';
import type { Fundstelle } from '@/lib/beleg/bloecke';

const stelle = (text: string): Fundstelle => ({
  seite: 1, beleg_id: 'blatt', kasten: { links: 10, oben: 10, breite: 50, hoehe: 2 }, sicherheit: 0.98, woerter: 3, text, art: 'text',
});

describe('rahmenDesVorschlags', () => {
  const STELLEN = {
    bezugsgroesse_einheit: stelle('Ihre Miteigentumsanteile 207,00'),
    einheiten_gesamt: stelle('Anzahl Wohnungen: 6'),
    'kostenart.1': stelle('Grundsteuer MEA 207,00'),
    'kostenart.2': stelle('Müllbeseitigung Personen 0,81'),
  };

  it('nimmt einem verworfenen Wert den Rahmen und laesst die anderen', () => {
    const rahmen = rahmenDesVorschlags(STELLEN, { bezugsgroesse_einheit: null, einheiten_gesamt: 6 }, null);
    expect(rahmen.bezugsgroesse_einheit).toBeUndefined();
    expect(rahmen.einheiten_gesamt?.text).toBe('Anzahl Wohnungen: 6');
    expect(rahmen['kostenart.1']?.text).toBe('Grundsteuer MEA 207,00');
  });

  it('gibt den Personen der Einheit den Rahmen ihrer Kostenzeile', () => {
    expect(rahmenDesVorschlags(STELLEN, {}, 1).personen_einheit?.text).toBe('Müllbeseitigung Personen 0,81');
  });

  it('ohne Zeile oder ohne deren Rahmen keinen', () => {
    expect(rahmenDesVorschlags(STELLEN, {}, null).personen_einheit).toBeUndefined();
    expect(rahmenDesVorschlags(STELLEN, {}, 4).personen_einheit).toBeUndefined();
  });

  it('veraendert die Rahmen der Suche nicht', () => {
    rahmenDesVorschlags(STELLEN, { einheiten_gesamt: null }, 1);
    expect(STELLEN.einheiten_gesamt).toBeDefined();
    expect('personen_einheit' in STELLEN).toBe(false);
  });
});

describe('zeileDerPersonenDerWohnung', () => {
  it('ist die erste Zeile nach Personen', () => {
    expect(zeileDerPersonenDerWohnung([
      { schluessel: 'flaeche', bezugsgroesse_text: '72,50 m2' },
      { schluessel: 'personen', bezugsgroesse_text: '0,81 Pers.' },
      { schluessel: 'personen', bezugsgroesse_text: '0,81' },
    ])).toBe(1);
  });

  it('gibt es keine Zahl der Wohnung, gibt es keine Zeile', () => {
    expect(zeileDerPersonenDerWohnung([{ schluessel: 'flaeche', bezugsgroesse_text: '72,50 m2' }])).toBeNull();
    expect(zeileDerPersonenDerWohnung([
      { schluessel: 'personen', bezugsgroesse_text: '0,81' },
      { schluessel: 'personen', bezugsgroesse_text: '1,00' },
    ])).toBeNull();
  });
});
