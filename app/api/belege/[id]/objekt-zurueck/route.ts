// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Weg zurueck, wenn die Erkennung ein Dokument nach dem Lesen einem
// anderen Objekt zugeordnet hat als dem, mit dem es hochgeladen wurde.
// POST ohne Rumpf. ADR 0352, Issue #1036.

import { objektZurueck } from '@/lib/server/vorbelegtes-objekt';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await objektZurueck(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
