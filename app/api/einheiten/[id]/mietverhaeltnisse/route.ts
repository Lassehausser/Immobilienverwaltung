// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.

import { ersetzeMietverhaeltnisse } from '@/lib/server/stammdaten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import type { Mietverhaeltniseingabe, Mietverhaeltnisentfernung } from '@/lib/server/stammdaten';
import { vermerke } from '@/lib/server/protokoll';

/**
 * Speichert die Mietverhaeltnisse einer Wohnung samt Stufen. Geloescht wird
 * nur, was die Liste ausdruecklich zum Entfernen nennt. ADR 0331.
 */
export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  if (!Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await ersetzeMietverhaeltnisse(angemeldet, id, rumpf as Array<Mietverhaeltniseingabe | Mietverhaeltnisentfernung>);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'mietverhaeltnisse.gespeichert', { art: 'einheit', id }, {
      anzahl: rumpf.length,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
