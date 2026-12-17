// Zwei Anfragen schicken dieselbe Station zugleich ab (Issue #1586). Beide
// finden keine Zeile, die zweite stoesst beim Anlegen auf die erste. Dann
// gilt die erste, wie bei einem zweiten Klick, statt „Diesen Eintrag gibt es
// schon“.

import { describe, expect, it } from 'vitest';
import { schliesseStufeAb } from '@/lib/server/upload';
import type { Angemeldet } from '@/lib/server/supabase';

/** Ein Client, der beim ersten Nachschlagen nichts findet und beim Anlegen auf eine Zeile stoesst. */
function client(einfuegeFehler: { code: string; message: string }) {
  let nachgeschlagen = 0;
  const vorhanden = { stufe: 'stammdaten', abgeschlossen_am: '2026-11-09T14:39:51Z' };
  return {
    from: (tabelle: string) => {
      const kette = {
        select: () => kette,
        eq: () => kette,
        insert: () => ({ select: () => ({ single: async () => ({ data: null, error: einfuegeFehler }) }) }),
        maybeSingle: async () => {
          if (tabelle === 'profil') return { data: { id: 'nutzer-1' }, error: null };
          nachgeschlagen += 1;
          return { data: nachgeschlagen === 1 ? null : vorhanden, error: null };
        },
      };
      return kette;
    },
  };
}

const als = (c: unknown) => ({ client: c, benutzerId: 'nutzer-1', email: '', token: '' }) as unknown as Angemeldet;

describe('Station zugleich abgeschickt (#1586)', () => {
  it('nimmt die Zeile der ersten Anfrage statt abzusagen', async () => {
    const r = await schliesseStufeAb(als(client({ code: '23505', message: 'duplicate key value violates unique constraint' })), 'stammdaten');
    expect(r).toEqual({ ok: true, abschluss: { stufe: 'stammdaten', abgeschlossen_am: '2026-11-09T14:39:51Z' } });
  });

  it('ein anderer Fehler bleibt ein Fehler', async () => {
    const r = await schliesseStufeAb(als(client({ code: '23503', message: 'violates foreign key constraint' })), 'stammdaten');
    expect(r.ok).toBe(false);
  });
});
