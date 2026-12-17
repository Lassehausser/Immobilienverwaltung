// Was ein Konto lesen laesst, gezaehlt. ADR 0397, Issue #1175 Punkt 3.
//
// Ohne Datenbank: was gezaehlt wird, wann das Protokoll es vermerkt, und dass
// das Zaehlen nie etwas aufhaelt. Dass nur die Datenbankfunktion den Zaehler
// schreibt und B den von A nicht sieht, pruefen die Faelle unter
// "Leseverbrauch" in tests/isolation.test.ts.

import { describe, expect, it, vi } from 'vitest';
import {
  alsMonatsverbrauch, SCHWELLE_AUFRUFE_JE_MONAT, SCHWELLE_SEITEN_JE_MONAT, ueberschritten, verbrauchDer, zaehleLesen,
} from '@/lib/server/leseverbrauch';
import type { Angemeldet } from '@/lib/server/supabase';

/** Ein Client, der `zaehle_lesen` wie die Datenbank aufsummiert und Vermerke sammelt. */
function nachbau(stand = { aufrufe: 0, seiten: 0 }) {
  const gerufen: unknown[] = [];
  const vermerke: Record<string, unknown>[] = [];
  const client = {
    rpc: async (weg: string, args: { aufrufe: number; seiten: number }) => {
      gerufen.push({ weg, args });
      stand.aufrufe += args.aufrufe;
      stand.seiten += args.seiten;
      return { data: { monat: '2026-10', ...stand }, error: null };
    },
    from: () => ({
      insert: async (zeile: Record<string, unknown>) => { vermerke.push(zeile); return { error: null }; },
    }),
  };
  return { angemeldet: { client, benutzerId: 'n1' } as unknown as Angemeldet, gerufen, vermerke };
}

describe('Was eine Lesung verbraucht', () => {
  it('zaehlt jeden Aufruf und die Seiten, die der Dienst nennt', () => {
    expect(verbrauchDer([{ seiten: 3 }, { seiten: null }, { seiten: 1 }])).toEqual({ aufrufe: 3, seiten: 4 });
    expect(verbrauchDer([])).toEqual({ aufrufe: 0, seiten: 0 });
  });

  it('nimmt keine negative oder krumme Seitenzahl', () => {
    expect(verbrauchDer([{ seiten: -2 }, { seiten: 1.6 }])).toEqual({ aufrufe: 2, seiten: 2 });
  });
});

describe('Die Beobachtungsschwelle', () => {
  it('meldet sich einmal, beim Schritt ueber die Schwelle', () => {
    const s = SCHWELLE_SEITEN_JE_MONAT;
    expect(ueberschritten({ monat: 'm', aufrufe: 1, seiten: s - 1 }, { aufrufe: 1, seiten: 5 })).toEqual([]);
    expect(ueberschritten({ monat: 'm', aufrufe: 1, seiten: s }, { aufrufe: 1, seiten: 1 })).toEqual(['seiten']);
    expect(ueberschritten({ monat: 'm', aufrufe: 1, seiten: s + 10 }, { aufrufe: 1, seiten: 5 })).toEqual([]);
  });

  it('kennt Seiten und Aufrufe getrennt', () => {
    const a = SCHWELLE_AUFRUFE_JE_MONAT;
    expect(ueberschritten({ monat: 'm', aufrufe: a, seiten: 0 }, { aufrufe: 1, seiten: 0 })).toEqual(['aufrufe']);
  });

  it('liest die Antwort der Datenbank, auch mit Zahlen als Text', () => {
    expect(alsMonatsverbrauch({ monat: '2026-10', aufrufe: '4', seiten: 7 })).toEqual({ monat: '2026-10', aufrufe: 4, seiten: 7 });
    expect(alsMonatsverbrauch(null)).toBeNull();
    expect(alsMonatsverbrauch({ monat: '2026-10', aufrufe: 'x', seiten: 1 })).toBeNull();
  });
});

describe('Das Zaehlen', () => {
  it('ruft die Datenbank einmal mit den Summen und vermerkt nichts unter der Schwelle', async () => {
    const n = nachbau();
    await zaehleLesen(n.angemeldet, [{ seiten: 2 }, { seiten: null }]);
    expect(n.gerufen).toEqual([{ weg: 'zaehle_lesen', args: { aufrufe: 2, seiten: 2 } }]);
    expect(n.vermerke).toEqual([]);
  });

  it('ohne Aufrufe gar nicht', async () => {
    const n = nachbau();
    await zaehleLesen(n.angemeldet, []);
    expect(n.gerufen).toEqual([]);
  });

  it('vermerkt den Monat im Protokoll, wenn die Schwelle erreicht ist', async () => {
    const n = nachbau({ aufrufe: 10, seiten: SCHWELLE_SEITEN_JE_MONAT - 1 });
    await zaehleLesen(n.angemeldet, [{ seiten: 4 }]);
    expect(n.vermerke).toEqual([expect.objectContaining({
      benutzer_id: 'n1',
      handlung: 'lesen.schwelle_erreicht',
      einzelheiten: { monat: '2026-10', was: 'seiten', schwelle: SCHWELLE_SEITEN_JE_MONAT, seiten: SCHWELLE_SEITEN_JE_MONAT + 3, aufrufe: 11 },
    })]);
    await zaehleLesen(n.angemeldet, [{ seiten: 4 }]);
    expect(n.vermerke).toHaveLength(1);
  });

  it('haelt nichts auf, wenn die Datenbank absagt oder fehlt', async () => {
    const absage = { client: { rpc: async () => ({ data: null, error: { message: 'weg' } }) }, benutzerId: 'n1' } as unknown as Angemeldet;
    const fehlt = { client: {}, benutzerId: 'n1' } as unknown as Angemeldet;
    const konsole = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(zaehleLesen(absage, [{ seiten: 1 }])).resolves.toBeUndefined();
    await expect(zaehleLesen(fehlt, [{ seiten: 1 }])).resolves.toBeUndefined();
    expect(konsole).toHaveBeenCalledTimes(2);
    konsole.mockRestore();
  });

  it('haelt die Lesung nicht laenger auf als die Zeitgrenze', async () => {
    const haengt = { client: { rpc: () => new Promise(() => {}) }, benutzerId: 'n1' } as unknown as Angemeldet;
    const konsole = vi.spyOn(console, 'error').mockImplementation(() => {});
    const beginn = Date.now();
    await zaehleLesen(haengt, [{ seiten: 1 }], 20);
    expect(Date.now() - beginn).toBeLessThan(1_000);
    expect(konsole).toHaveBeenCalledWith(expect.stringContaining('Zeitgrenze'));
    konsole.mockRestore();
  });
});
