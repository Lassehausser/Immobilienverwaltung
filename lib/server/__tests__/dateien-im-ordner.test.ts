// Beim Loeschen eines Objekts werden alle Dateien seines Ordners gefunden,
// nicht nur die ersten tausend. Befund der Gesamtpruefung vom 2026-10-19.

import { describe, expect, it } from 'vitest';
import { dateienImOrdner, SEITE } from '@/lib/server/beiseite';
import type { Datenbankclient } from '@/lib/server/supabase';

type Eintrag = { id: string | null; name: string };

/** Ein Speicher, der `list` wie Supabase seitenweise beantwortet und jede Abfrage mitschreibt. */
function speicher(eintraege: Eintrag[], scheitertAb?: number) {
  const abfragen: { limit: number; offset: number }[] = [];
  const client = {
    storage: {
      from: () => ({
        list: async (_ordner: string, { limit, offset }: { limit: number; offset: number }) => {
          abfragen.push({ limit, offset });
          if (scheitertAb !== undefined && offset >= scheitertAb) {
            return { data: null, error: { message: 'Zeitueberschreitung' } };
          }
          return { data: eintraege.slice(offset, offset + limit), error: null };
        },
      }),
    },
  } as unknown as Datenbankclient;
  return { client, abfragen };
}

function dateien(n: number): Eintrag[] {
  return Array.from({ length: n }, (_, i) => ({ id: `id-${i}`, name: `datei-${i}.pdf` }));
}

describe('dateienImOrdner', () => {
  it('findet auch, was ueber tausend liegt', async () => {
    const { client, abfragen } = speicher(dateien(2 * SEITE + 5));
    const pfade = await dateienImOrdner(client, 'konto/objekt');
    expect(pfade).toHaveLength(2 * SEITE + 5);
    expect(pfade[2 * SEITE + 4]).toBe(`konto/objekt/datei-${2 * SEITE + 4}.pdf`);
    expect(abfragen.map((a) => a.offset)).toEqual([0, SEITE, 2 * SEITE]);
  });

  it('fragt bei genau einer vollen Seite noch einmal nach und endet an der leeren', async () => {
    const { client, abfragen } = speicher(dateien(SEITE));
    expect(await dateienImOrdner(client, 'k/o')).toHaveLength(SEITE);
    expect(abfragen).toHaveLength(2);
  });

  it('laesst Unterordner weg, zaehlt sie aber fuer die Seite', async () => {
    const eintraege = [...dateien(SEITE - 1), { id: null, name: 'unterordner' }, ...dateien(3)];
    const { client, abfragen } = speicher(eintraege);
    const pfade = await dateienImOrdner(client, 'k/o');
    expect(pfade).toHaveLength(SEITE + 2);
    expect(pfade).not.toContain('k/o/unterordner');
    expect(abfragen).toHaveLength(2);
  });

  it('endet bei einer gescheiterten Seite mit dem, was bis dahin gefunden war', async () => {
    const { client } = speicher(dateien(3 * SEITE), SEITE);
    expect(await dateienImOrdner(client, 'k/o')).toHaveLength(SEITE);
  });

  it('gibt bei Fehler auf der ersten Seite nichts zurueck', async () => {
    const { client } = speicher(dateien(10), 0);
    expect(await dateienImOrdner(client, 'k/o')).toEqual([]);
  });
});
