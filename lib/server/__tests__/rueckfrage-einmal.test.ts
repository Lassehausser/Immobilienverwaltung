// Die Antwort auf eine Rueckfrage zum Mietvertrag baut den Vorschlag einmal.
// Issue #934, Punkt 8.
//
// Bis zum 2026-10-10 baute die Route `rueckfrage` den ganzen
// Vertragsvorschlag zweimal: vor dem Speichern, um die Antwort gegen die
// gestellte Frage zu halten, und danach fuer den neuen Stand. Ein Vorschlag
// kostete im Lauf vom 2026-10-08 1,0 bis 2,4 s. Jetzt rechnet der Vorschlag
// den Stand nach der Antwort aus denselben geladenen Daten mit
// (`Antwortprobe`).
//
// Geprueft wird ohne Datenbank: der Vorschlag ist ein Nachbau, der zaehlt, wie
// oft er gebaut wird, und die Tabelle `beleg` ein Nachbau mit einer Zeile.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { standAus, wertfrage } from '@/lib/rueckfragen';
import type { Hinweisantworten } from '@/lib/beleg/hinweisantworten';
import type { Antwortprobe } from '@/lib/server/vertragsvorschlag';

const nachbau = vi.hoisted(() => ({
  gebaut: 0,
  spalte: {} as Record<string, unknown>,
  geschrieben: [] as unknown[],
}));

/** Ein Vertrag mit einer Frage: dem unsicher gelesenen Mietbeginn. */
const stand = (antworten: Hinweisantworten) => standAus([wertfrage('beginn', '2019-03-01', antworten)], []);

vi.mock('@/lib/server/vertragsvorschlag', () => ({
  vertragsvorschlag: async (_a: unknown, _id: string, probe?: Antwortprobe) => {
    nachbau.gebaut += 1;
    const bisher = nachbau.spalte as Hinweisantworten;
    if (probe) {
      const danach = probe.nach(stand(bisher), bisher);
      probe.stand = danach === null ? null : stand(danach);
    }
    return { ok: true, beleg_id: 'kopf', rueckfragen: stand(bisher) };
  },
}));

import { beantworteRueckfrage } from '@/lib/server/rueckfragen';
import type { Angemeldet } from '@/lib/server/supabase';

function angemeldet(): Angemeldet {
  const client = {
    from: (tabelle: string) => {
      expect(tabelle).toBe('beleg');
      return {
        select: () => ({
          eq: (_spalte: string, id: string) => ({
            maybeSingle: async () => ({
              error: null,
              data: id === 'kopf'
                ? { id, teil_von: null, geltende_art: 'mietvertrag', hinweis_antworten: nachbau.spalte } : null,
            }),
          }),
        }),
        update: (werte: { hinweis_antworten: Record<string, unknown> }) => ({
          eq: () => ({
            // Seit ADR 0419 bedingt geschrieben: die Fassung steht als zweite Bedingung dabei.
            eq() { return this; },
            select: async () => {
              nachbau.geschrieben.push(werte.hinweis_antworten);
              nachbau.spalte = werte.hinweis_antworten;
              return { error: null, data: [{ id: 'kopf' }] };
            },
          }),
        }),
      };
    },
  };
  return { client } as unknown as Angemeldet;
}

const SCHLUESSEL = 'rueckfrage_wert|beginn|2019-03-01';

beforeEach(() => {
  nachbau.gebaut = 0;
  nachbau.spalte = {};
  nachbau.geschrieben = [];
});

describe('Die Antwort auf eine Rueckfrage zum Vertrag', () => {
  it('baut den Vorschlag einmal und liefert den Stand nach der Antwort', async () => {
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: 'stimmt' });
    expect(r.ok).toBe(true);
    expect(nachbau.gebaut).toBe(1);
    if (!r.ok) return;
    expect(r.antwort).toMatchObject({ antwort: 'stimmt', wert: null });
    expect(r.rueckfragen).toMatchObject({ weg: 'ohne_pruefseite', offen: 0 });
    expect(nachbau.geschrieben).toHaveLength(1);
  });

  it('weist eine Antwort ab, die nicht zur Frage passt, und schreibt nichts', async () => {
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: 'anders', wert: 'kein Datum' });
    expect(r).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(nachbau.gebaut).toBe(1);
    expect(nachbau.geschrieben).toEqual([]);
  });

  it('weist eine Frage ab, die der Server nicht stellt', async () => {
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: 'rueckfrage_wert|beginn|2020-01-01', antwort: 'stimmt' });
    expect(r).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
    expect(nachbau.geschrieben).toEqual([]);
  });

  it('beim Zuruecknehmen wird nur danach gebaut', async () => {
    nachbau.spalte = { [SCHLUESSEL]: { antwort: 'stimmt', wert: null, am: '2026-10-10T08:00:00Z' } };
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', { schluessel: SCHLUESSEL, antwort: null });
    expect(r.ok).toBe(true);
    expect(nachbau.gebaut).toBe(1);
    if (r.ok) expect(r.rueckfragen).toMatchObject({ weg: 'fragen', offen: 1 });
  });
});
