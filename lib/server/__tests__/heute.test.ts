// Heute nach deutscher Zeit, nicht nach UTC (Issue #1284, Punkt 5).
//
// Geprueft sind die Stunden, in denen UTC noch den Vortag zeigt: nach
// Mitternacht deutscher Zeit, im Sommer bis 2 Uhr, im Winter bis 1 Uhr.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { heute, laufenderMonat, laufendesJahr } from '@/lib/server/heute';

describe('heute nach deutscher Zeit', () => {
  it('nimmt im Sommer kurz nach Mitternacht schon den neuen Tag', () => {
    // 00:30 Uhr am 21.10. in Deutschland, 22:30 Uhr am 20.10. in UTC.
    expect(heute(new Date('2026-10-20T22:30:00Z'))).toBe('2026-10-21');
  });

  it('nimmt im Winter kurz nach Mitternacht schon den neuen Tag', () => {
    // 00:30 Uhr am 15.01. in Deutschland, 23:30 Uhr am 14.01. in UTC.
    expect(heute(new Date('2026-01-14T23:30:00Z'))).toBe('2026-01-15');
  });

  it('bleibt kurz vor Mitternacht beim selben Tag', () => {
    expect(heute(new Date('2026-10-21T21:59:00Z'))).toBe('2026-10-21');
    expect(heute(new Date('2026-01-14T22:59:00Z'))).toBe('2026-01-14');
  });

  it('wechselt in der Silvesternacht Monat und Jahr nach deutscher Zeit', () => {
    const neujahr = new Date('2025-12-31T23:30:00Z');
    expect(heute(neujahr)).toBe('2026-01-01');
    expect(laufenderMonat(neujahr)).toBe('2026-01');
    expect(laufendesJahr(neujahr)).toBe(2026);
  });

  it('liefert Monat und Tag immer zweistellig', () => {
    expect(heute(new Date('2026-03-05T12:00:00Z'))).toBe('2026-03-05');
  });
});

/* **Mit fester Uhr**, ohne `jetzt` (Nachpruefung von #1284, Punkt 5, am
   2026-10-26): so rufen die Wege des Servers die Uhr, und so stand sie bis
   zum 2026-10-21 auf dem Vortag. Dazu die Weitergabe aus
   lib/server/wiedererkennung.ts, die Vertragsvorschlag und Uebernahme nehmen. */
describe('heute mit fester Uhr', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('steht nach Mitternacht deutscher Zeit auf dem neuen Tag, Winter und Sommer', async () => {
    const { heute: ueberWiedererkennung } = await import('@/lib/server/wiedererkennung');
    vi.useFakeTimers();
    // 00:30 Uhr am 27.10. in Deutschland (Winterzeit seit dem 25.10.), UTC noch der 26.
    vi.setSystemTime(new Date('2026-10-26T23:30:00Z'));
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-10-26');
    expect(heute()).toBe('2026-10-27');
    expect(ueberWiedererkennung()).toBe('2026-10-27');
    // 01:30 Uhr am 01.07. in Deutschland (Sommerzeit), UTC noch der 30.06.
    vi.setSystemTime(new Date('2026-06-30T23:30:00Z'));
    expect(heute()).toBe('2026-07-01');
    expect(laufenderMonat()).toBe('2026-07');
  });
});
