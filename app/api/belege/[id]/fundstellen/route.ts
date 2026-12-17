// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Wo jedes gelesene Feld eines Belegs auf dem Blatt steht, fuer die Rahmen
// neben der Maske einer Rechnung (Issue #360). GET: es entsteht nichts, und
// ein zweiter Aufruf kostet keinen Modellaufruf.

import { belegfundstellen } from '@/lib/server/belegfundstellen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await belegfundstellen(angemeldet, id);

  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
