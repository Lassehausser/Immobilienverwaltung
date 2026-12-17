// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Den Auszugstag eines Mietverhaeltnisses nachtragen, dessen Ende vorlaeufig
// ist. PUT mit `{ auszug: "2025-11-21" }`. Die Antwort auf das Hindernis
// `auszug_vorlaeufig`; der Einzug des Nachfolgers darin ist nur ein Hinweis.
// Setzt das Ende und laesst die offenen Stufen mit ihm enden. ADR 0336,
// Issue #913.

import { trageAuszugEin } from '@/lib/server/vormieter';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await trageAuszugEin(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
