// Was einer Betriebskostenabrechnung je Objekt noch fehlt (ADR 0273, #624).
//
// Ohne Datenbank: das Jahr ist eine reine Rechnung, und der Lauf der
// Abrechnung ist hier nachgebaut. Dass er dieselben Hindernisse liefert wie
// die Abrechnung, ist der Sinn der Sache -- er IST der Lauf der Abrechnung.

import { describe, expect, it, vi } from 'vitest';
import type { Angemeldet } from '@/lib/server/supabase';
import type { Serverhindernis } from '@/lib/vertrag';

const laeufe: Array<{ objektId: string; jahr: number }> = [];
const antworten = new Map<string, Serverhindernis[]>();

vi.mock('@/lib/server/abrechnung', async (original) => {
  const echt = await original<typeof import('@/lib/server/abrechnung')>();
  return {
    ...echt,
    ladeUndRechne: async (_a: Angemeldet, objektId: string, jahr: number) => {
      laeufe.push({ objektId, jahr });
      const gruende = antworten.get(objektId) ?? [];
      return gruende.length ? { ok: false, code: 'nicht_rechenbar', gruende } : { ok: true };
    },
  };
});

const { faelligesJahr, ladeOffenePunkte, nurOffene } = await import('@/lib/server/offene-punkte');

describe('faelligesJahr', () => {
  it('das abgelaufene Kalenderjahr, wenn fuer es noch keine Abrechnung freigegeben ist', () => {
    expect(faelligesJahr(1, 1, '2026-10-04', [], '2019-08-01')).toEqual({
      jahr: 2025, zeitraum: { von: '2025-01-01', bis: '2025-12-31' }, laufend: false,
    });
  });

  it('das laufende Jahr, wenn das abgelaufene schon freigegeben ist', () => {
    expect(faelligesJahr(1, 1, '2026-10-04', [{ von: '2025-01-01', bis: '2025-12-31' }], '2019-08-01')).toEqual({
      jahr: 2026, zeitraum: { von: '2026-01-01', bis: '2026-12-31' }, laufend: true,
    });
  });

  it('das laufende Jahr fuer ein Objekt, das im abgelaufenen noch keinen Mieter hatte', () => {
    expect(faelligesJahr(1, 1, '2026-10-04', [], '2026-03-01').laufend).toBe(true);
    expect(faelligesJahr(1, 1, '2026-10-04', [], null).laufend).toBe(true);
  });

  it('ein Wirtschaftsjahr ab dem 1. Juli: am 4. Oktober 2026 ist 2025/26 abgelaufen', () => {
    expect(faelligesJahr(7, 1, '2026-10-04', [], '2019-08-01')).toEqual({
      jahr: 2025, zeitraum: { von: '2025-07-01', bis: '2026-06-30' }, laufend: false,
    });
    // Am 1. Mai 2026 laeuft 2025/26 noch, abgelaufen ist 2024/25.
    expect(faelligesJahr(7, 1, '2026-05-01', [], '2019-08-01').zeitraum).toEqual({ von: '2024-07-01', bis: '2025-06-30' });
  });
});

describe('nurOffene', () => {
  const alle: Serverhindernis[] = [
    { art: 'keine_wohnung' },
    { art: 'keine_vorauszahlung', mietverhaeltnis: 'mv-1' },
    { art: 'keine_rechnung' },
    { art: 'beleg_ungeprueft', beleg: 'b-1', lieferant: null },
  ];

  it('laesst im laufenden Jahr weg, was an Belegen haengt', () => {
    expect(nurOffene(alle, true).map((h) => h.art)).toEqual(['keine_wohnung', 'keine_vorauszahlung']);
  });

  it('nennt im abgelaufenen Jahr alles', () => {
    expect(nurOffene(alle, false)).toEqual(alle);
  });
});

type Zeile = Record<string, unknown>;

function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      const kette: Record<string, unknown> = {};
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        in: (s: string, w: unknown[]) => { zeilen = zeilen.filter((z) => w.includes(z[s])); return kette; },
        eq: (s: string, w: unknown) => { zeilen = zeilen.filter((z) => z[s] === w); return kette; },
        neq: (s: string, w: unknown) => { zeilen = zeilen.filter((z) => z[s] !== w); return kette; },
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: zeilen, error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

describe('ladeOffenePunkte', () => {
  it('je Objekt die Hindernisse aus dem Lauf der Abrechnung, fuer sein faelliges Jahr', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-04T12:00:00Z'));
    laeufe.length = 0;
    antworten.set('haus-a', [{ art: 'keine_rechnung' }, { art: 'keine_personenzahl', mietverhaeltnis: 'mv-a', ab: '2025-01-01', folgende_personen_hundertstel: null }]);
    antworten.set('haus-b', [{ art: 'keine_rechnung' }, { art: 'keine_wohnung' }]);
    try {
      const antwort = await ladeOffenePunkte(datenbank({
        objekt: [
          { id: 'haus-a', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 },
          { id: 'haus-b', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 },
        ],
        abrechnung: [],
        einheit: [{ id: 'eg-a', objekt_id: 'haus-a' }],
        mietverhaeltnis: [{ einheit_id: 'eg-a', beginn: '2019-08-01' }],
      }));
      if (!antwort.ok) throw new Error(antwort.meldung);
      expect(laeufe).toEqual([{ objektId: 'haus-a', jahr: 2025 }, { objektId: 'haus-b', jahr: 2026 }]);
      expect(antwort.objekte).toEqual([
        {
          objekt_id: 'haus-a', jahr: 2025, zeitraum: { von: '2025-01-01', bis: '2025-12-31' }, laufend: false,
          hindernisse: [{ art: 'keine_rechnung' }, { art: 'keine_personenzahl', mietverhaeltnis: 'mv-a', ab: '2025-01-01', folgende_personen_hundertstel: null }],
        },
        {
          // Ohne Mieter im abgelaufenen Jahr: das laufende, ohne die Belege.
          objekt_id: 'haus-b', jahr: 2026, zeitraum: { von: '2026-01-01', bis: '2026-12-31' }, laufend: true,
          hindernisse: [{ art: 'keine_wohnung' }],
        },
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});

/**
 * Issue #664: die Startseite fragt mit derselben Regel wie die
 * Abrechnungsliste (ADR 0283). Bis zum 2026-10-05 galt ein Jahr nur dann als
 * erledigt, wenn sein Stand auf `geprueft` oder `versendet` stand, und das
 * setzt seit ADR 0243 niemand mehr.
 */
describe('ladeOffenePunkte nach dem Abschluss (#664)', () => {
  const haus = (abrechnung: Zeile[], fassungen: Zeile[]) => datenbank({
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 }],
    abrechnung,
    abrechnung_position: [
      { abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv-eg' },
      { abrechnung_id: 'a-2025', mietverhaeltnis_id: 'mv-og' },
    ],
    ausgangsfassung: fassungen,
    einheit: [{ id: 'eg', objekt_id: 'haus' }, { id: 'og', objekt_id: 'haus' }],
    mietverhaeltnis: [{ einheit_id: 'eg', beginn: '2019-08-01' }, { einheit_id: 'og', beginn: '2021-03-01' }],
  });
  const stand = (status: string) => ({
    id: 'a-2025', objekt_id: 'haus', zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', status,
  });
  const fassung = (mv: string, zustand: string, abrechnung_id: string | null = 'a-2025') => ({
    mietverhaeltnis_id: mv, abrechnung_id, zustand, art: 'betriebskostenabrechnung',
  });
  async function jahrAm(d: Angemeldet) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-05T12:00:00Z'));
    try {
      const antwort = await ladeOffenePunkte(d);
      if (!antwort.ok) throw new Error(antwort.meldung);
      return antwort.objekte[0];
    } finally {
      vi.useRealTimers();
    }
  }

  it('jeder Mieter hat eine freigegebene Fassung: 2025 ist fertig, es gilt 2026', async () => {
    // Der Stand bleibt Entwurf, wie seit ADR 0243 immer; einer ist versendet, einer nur freigegeben.
    const o = await jahrAm(haus([stand('entwurf')], [fassung('mv-eg', 'versendet'), fassung('mv-og', 'geprueft')]));
    expect(o).toMatchObject({ jahr: 2026, laufend: true });
  });

  it('ein Mieter ohne freigegebene Fassung: 2025 bleibt offen', async () => {
    const o = await jahrAm(haus([stand('entwurf')], [fassung('mv-eg', 'geprueft'), fassung('mv-og', 'entwurf')]));
    expect(o).toMatchObject({ jahr: 2025, laufend: false });
  });

  it('eine Fassung aus einem ersetzten Stand schliesst nichts ab', async () => {
    const o = await jahrAm(haus([stand('entwurf')], [fassung('mv-eg', 'geprueft'), fassung('mv-og', 'geprueft', null)]));
    expect(o).toMatchObject({ jahr: 2025, laufend: false });
  });

  it('ein Altstand auf geprueft ohne Fassungen ist nicht abgeschlossen, wie in der Abrechnungsliste', async () => {
    const o = await jahrAm(haus([stand('geprueft')], []));
    expect(o).toMatchObject({ jahr: 2025, laufend: false });
  });
});
