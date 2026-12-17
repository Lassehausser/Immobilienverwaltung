// Der Satz des Hinweises `belege_ungeprueft` (ADR 0315), ohne Datenbank. Seit
// #1406 auch fuer Belege, die noch an keinem Haus haengen. Welche Belege darin
// stehen, pruefen die Faelle in tests/abrechnung-server.test.ts.

import { describe, expect, it } from 'vitest';
import { warnungZuPruefen } from '@/lib/server/abrechnung';
import type { ZuPruefenderBeleg } from '@/lib/vertrag';

const HIER: ZuPruefenderBeleg = { beleg_id: 'a', lieferant: 'Gasversorger', rechnungsdatum: '2025-03-01', betrag_cent: 12_000 };
const OHNE: ZuPruefenderBeleg = { beleg_id: 'b', lieferant: 'Versicherer', rechnungsdatum: '2025-09-09', betrag_cent: 30_000, ohne_haus: true };

describe('warnungZuPruefen', () => {
  it('schweigt ohne Belege', () => {
    expect(warnungZuPruefen([])).toBeNull();
  });

  it('nennt einen Beleg dieses Hauses als vermutlich in den Zeitraum gehoerend', () => {
    expect(warnungZuPruefen([HIER])?.meldung).toBe(
      'Gasversorger vom 01.03.2025 gehört vermutlich in diesen Zeitraum und ist noch nicht geprüft. '
        + 'Sie ist in dieser Abrechnung nicht enthalten.',
    );
  });

  it('nennt einen Beleg ohne Haus als noch keinem Objekt zugeordnet', () => {
    expect(warnungZuPruefen([OHNE])?.meldung).toBe(
      'Versicherer vom 09.09.2025 ist noch keinem Objekt zugeordnet und noch nicht geprüft. '
        + 'Sie ist in dieser Abrechnung nicht enthalten.',
    );
  });

  it('zaehlt mehrere ohne Haus', () => {
    expect(warnungZuPruefen([OHNE, { ...OHNE, beleg_id: 'c' }])?.meldung).toBe(
      '2 Rechnungen sind noch keinem Objekt zugeordnet und noch nicht geprüft. Sie sind in dieser Abrechnung nicht enthalten.',
    );
  });

  it('nennt bei gemischten, wie viele davon noch ohne Haus sind', () => {
    const w = warnungZuPruefen([HIER, OHNE, { ...OHNE, beleg_id: 'c' }]);
    expect(w?.meldung).toBe(
      '3 Rechnungen sind noch nicht geprüft, 2 davon noch keinem Objekt zugeordnet. Sie sind in dieser Abrechnung nicht enthalten.',
    );
    expect(w && w.art === 'belege_ungeprueft' ? w.belege.map((b) => b.ohne_haus ?? false) : []).toEqual([false, true, true]);
  });

  it('laesst den Satz fuer Belege dieses Hauses unveraendert', () => {
    expect(warnungZuPruefen([HIER, { ...HIER, beleg_id: 'z' }])?.meldung).toBe(
      '2 Rechnungen gehören vermutlich in diesen Zeitraum und sind noch nicht geprüft. Sie sind in dieser Abrechnung nicht enthalten.',
    );
  });
});
