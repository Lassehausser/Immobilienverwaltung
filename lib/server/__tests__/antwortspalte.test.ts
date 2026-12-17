// Die Antworten am Dokument bedingt schreiben (ADR 0419, Issue #1318).
//
// Nachgestellt ist der Fall aus dem Testlauf vom 2026-10-22: zwei Antworten
// lesen die Spalte, bevor die erste schreibt. Bis zum 2026-10-26 schrieb die
// zweite die erste weg (Wohnung 15, der Vorname). Der Nachbau der Tabelle
// haelt eine Zeile mit Spalte und Fassung und schreibt nur, wenn die Fassung
// der Bedingung entspricht, wie die Datenbank es tut.

import { describe, expect, it } from 'vitest';
import { ANTWORT_VERSUCHE, schreibeAntworten } from '@/lib/server/antwortspalte';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = { hinweis_antworten: Record<string, unknown>; hinweis_antworten_fassung: number };

/** Eine Tabelle `beleg` mit einer Zeile. `vorDemSchreiben` laeuft vor jedem Schreiben: dort schreibt "ein anderer". */
function tabelle(zeile: Zeile | null, vorDemSchreiben: () => void = () => {}) {
  let gelesen = 0;
  let geschrieben = 0;
  const angemeldet = {
    client: {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => {
              gelesen += 1;
              return { error: null, data: zeile === null ? null : structuredClone(zeile) };
            },
          }),
        }),
        update: (werte: Zeile & Record<string, unknown>) => {
          const bedingungen: Record<string, unknown> = {};
          const kette = {
            eq(spalte: string, wert: unknown) { bedingungen[spalte] = wert; return kette; },
            async select() {
              vorDemSchreiben();
              if (zeile === null || zeile.hinweis_antworten_fassung !== bedingungen.hinweis_antworten_fassung) {
                return { error: null, data: [] };
              }
              geschrieben += 1;
              Object.assign(zeile, werte);
              return { error: null, data: [{ id: 'kopf' }] };
            },
          };
          return kette;
        },
      }),
    },
  } as unknown as Angemeldet;
  return { angemeldet, zaehler: () => ({ gelesen, geschrieben }) };
}

const setze = (schluessel: string) => (spalte: unknown) => ({
  spalte: { ...(spalte as Record<string, unknown>), [schluessel]: { antwort: 'stimmt', am: '2026-10-26T10:00:00Z' } },
});

describe('Die Antworten bedingt schreiben', () => {
  it('schreibt und zaehlt die Fassung hoch', async () => {
    const zeile: Zeile = { hinweis_antworten: {}, hinweis_antworten_fassung: 0 };
    const t = tabelle(zeile);
    const r = await schreibeAntworten(t.angemeldet, 'kopf', setze('vorname'));
    expect(r).toMatchObject({ ok: true, gefunden: true, geschrieben: true, fassung: 1, neu_gelesen: false });
    expect(Object.keys(zeile.hinweis_antworten)).toEqual(['vorname']);
  });

  it('verliert keine Antwort, wenn ein anderer dazwischen schreibt (Wohnung 15)', async () => {
    const zeile: Zeile = { hinweis_antworten: {}, hinweis_antworten_fassung: 0 };
    let einmal = true;
    // Der andere schreibt den Nachnamen, nachdem hier gelesen und bevor hier
    // geschrieben wurde: genau die 0,1 s aus dem Lauf.
    const t = tabelle(zeile, () => {
      if (!einmal) return;
      einmal = false;
      zeile.hinweis_antworten = { nachname: { antwort: 'stimmt', am: '2026-10-26T10:00:00Z' } };
      zeile.hinweis_antworten_fassung = 1;
    });
    const r = await schreibeAntworten(t.angemeldet, 'kopf', setze('vorname'));
    expect(r).toMatchObject({ ok: true, geschrieben: true, fassung: 2, neu_gelesen: true });
    expect(Object.keys(zeile.hinweis_antworten).sort()).toEqual(['nachname', 'vorname']);
    expect(t.zaehler()).toEqual({ gelesen: 2, geschrieben: 1 });
  });

  it('schreibt nichts, wenn die Aenderung nichts zu tun findet', async () => {
    const zeile: Zeile = { hinweis_antworten: { a: 1 }, hinweis_antworten_fassung: 4 };
    const t = tabelle(zeile);
    const r = await schreibeAntworten(t.angemeldet, 'kopf', () => null);
    expect(r).toMatchObject({ ok: true, gefunden: true, geschrieben: false, fassung: 4 });
    expect(t.zaehler().geschrieben).toBe(0);
  });

  it('meldet ein fehlendes Dokument als nicht gefunden', async () => {
    const r = await schreibeAntworten(tabelle(null).angemeldet, 'kopf', setze('vorname'));
    expect(r).toMatchObject({ ok: true, gefunden: false, geschrieben: false });
  });

  it('gibt nach zu vielen Runden auf, mit einer Absage statt eines stillen Verlusts', async () => {
    const zeile: Zeile = { hinweis_antworten: {}, hinweis_antworten_fassung: 0 };
    const t = tabelle(zeile, () => { zeile.hinweis_antworten_fassung += 1; });
    const r = await schreibeAntworten(t.angemeldet, 'kopf', setze('vorname'));
    expect(r).toMatchObject({ ok: false, kennung: 'stand_geaendert' });
    expect(t.zaehler().gelesen).toBe(ANTWORT_VERSUCHE);
  });
});
