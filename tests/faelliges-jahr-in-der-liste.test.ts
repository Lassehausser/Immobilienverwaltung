// Die Liste der Abrechnungen zeigt das faellige Jahr, auch ohne Rechnung
// (Issue #1284, Punkt 1; ADR 0273, Folgen vom 2026-10-21).
//
// Bis hierher kannte die Liste nur Jahre, in die ein Beleg faellt, und ohne
// Beleg das laufende. Die offenen Punkte nannten zugleich das abgelaufene
// Jahr als faellig: die Startseite mahnte eine Abrechnung an, die sich
// nirgends oeffnen liess, und der Wochenrueckblick (ADR 0406), der seine
// Frist aus dieser Liste liest, haette sie nie gezeigt.
//
// Gegen einen Nachbau der Datenbank wie in abrechnungsprinzip-offen.test.ts.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { faelligeJahre } from '@/lib/server/offene-punkte';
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

/** Ein Haus mit einer Wohnung, vermietet seit `beginn`, ohne einen einzigen Beleg. */
function ohneRechnung(beginn: string): Record<string, Zeile[]> {
  return {
    objekt: [{ id: 'haus', bezeichnung: 'Haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'abfluss' }],
    einheit: [{ id: 'og', objekt_id: 'haus', nutzungsart: 'wohnen' }],
    mietverhaeltnis: [{ id: 'mv', einheit_id: 'og', beginn }],
    beleg: [], kostenposition: [], kostenart: [], abrechnung: [], vorwegabzug: [],
    abrechnung_position: [], ausgangsfassung: [], kostenposition_einheit: [], kostenposition_anteil: [],
  };
}

describe('Die Liste nennt das faellige Jahr, auch ohne Rechnung', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-21T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('steht mit dem abgelaufenen Jahr und seiner Frist da, neben dem laufenden', async () => {
    const liste = await ladeEntwuerfe(datenbank(ohneRechnung('2019-08-01')));
    if (!liste.ok) throw new Error(liste.meldung);
    expect(liste.entwuerfe.map((e) => e.jahr).sort()).toEqual([2025, 2026]);
    const vorjahr = liste.entwuerfe.find((e) => e.jahr === 2025)!;
    expect(vorjahr.zeitraum_bis).toBe('2025-12-31');
    expect(vorjahr.frist_ende).toBe('2026-12-31');
    expect(vorjahr.positionen).toEqual([]);
    expect(vorjahr.abgeschlossen).toBe(false);
  });

  it('nennt nur das laufende Jahr, wenn das Haus im abgelaufenen noch keinen Mieter hatte', async () => {
    const liste = await ladeEntwuerfe(datenbank(ohneRechnung('2026-03-01')));
    if (!liste.ok) throw new Error(liste.meldung);
    expect(liste.entwuerfe.map((e) => e.jahr)).toEqual([2026]);
  });
});

describe('faelligeJahre: eine Regel fuer Liste und offene Punkte', () => {
  const objekte = [
    { id: 'a', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 },
    { id: 'b', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 },
  ];
  const einheiten = [
    { id: 'a-og', objekt_id: 'a', nutzungsart: 'wohnen' },
    { id: 'b-ga', objekt_id: 'b', nutzungsart: 'garage' },
    { id: 'b-eg', objekt_id: 'b', nutzungsart: 'wohnen' },
  ];

  it('nimmt ein freigegebenes Vorjahr aus und zaehlt den Mietbeginn nur an Wohnungen', () => {
    const f = faelligeJahre(
      objekte,
      [{ objekt_id: 'a', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31' }],
      einheiten,
      // Die Garage in b ist seit 2019 vermietet, die Wohnung erst seit 2026.
      [{ einheit_id: 'a-og', beginn: '2019-01-01' }, { einheit_id: 'b-ga', beginn: '2019-01-01' }, { einheit_id: 'b-eg', beginn: '2026-02-01' }],
      '2026-10-21',
    );
    expect(f.get('a')).toMatchObject({ jahr: 2026, laufend: true });
    expect(f.get('b')).toMatchObject({ jahr: 2026, laufend: true });
  });
});
