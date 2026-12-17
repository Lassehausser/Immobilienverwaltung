// Die Liste der Abrechnungen sagt, ob der Zeitraum zu Ende ist (Issue #1040,
// ADR 0369 Punkt 5). Die Oberflaeche ordnet danach: beendete Zeitraeume
// zuerst. Dieselbe Rechnung wie `Pruefung.zeitraum_beendet`, nach deutscher
// Zeit, damit die Seite nicht mit der Uhr des Browsers vergleicht.
//
// Gegen einen Nachbau der Datenbank wie in faelliges-jahr-in-der-liste.test.ts.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ladeEntwuerfe } from '@/lib/server/pruefung';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = Record<string, unknown>;

function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        or: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: zeilen, error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

const ohneRechnung = (): Record<string, Zeile[]> => ({
  objekt: [{ id: 'haus', bezeichnung: 'Haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss' }],
  einheit: [{ id: 'og', objekt_id: 'haus', nutzungsart: 'wohnen' }],
  mietverhaeltnis: [{ id: 'mv', einheit_id: 'og', beginn: '2019-08-01' }],
  beleg: [], kostenposition: [], kostenart: [], abrechnung: [], vorwegabzug: [],
  abrechnung_position: [], ausgangsfassung: [], kostenposition_einheit: [], kostenposition_anteil: [],
});

describe('zeitraum_beendet an jedem Eintrag der Liste (#1040)', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  it('das abgelaufene Jahr ist beendet, das laufende nicht', async () => {
    vi.setSystemTime(new Date('2026-10-21T10:00:00Z'));
    const liste = await ladeEntwuerfe(datenbank(ohneRechnung()));
    if (!liste.ok) throw new Error(liste.meldung);
    expect(liste.entwuerfe.find((e) => e.jahr === 2025)?.zeitraum_beendet).toBe(true);
    expect(liste.entwuerfe.find((e) => e.jahr === 2026)?.zeitraum_beendet).toBe(false);
  });

  it('nach deutscher Zeit: am 31.12. um 23:30 Uhr ist das Jahr noch nicht beendet', async () => {
    // 22:30 UTC sind 23:30 Uhr in Berlin.
    vi.setSystemTime(new Date('2026-12-31T22:30:00Z'));
    const liste = await ladeEntwuerfe(datenbank(ohneRechnung()));
    if (!liste.ok) throw new Error(liste.meldung);
    expect(liste.entwuerfe.find((e) => e.jahr === 2026)?.zeitraum_beendet).toBe(false);
  });
});
