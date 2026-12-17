// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Vermerk, was der Vermieter in der Einrichtung tut, ohne zu speichern:
// eine Seite besucht, eine Pruefseite verlassen, "Spaeter weitermachen".
// Issue #617; was er enthalten darf, steht in lib/server/einrichtungsvermerk.ts.

import { vermerkeEinrichtung } from '@/lib/server/einrichtungsvermerk';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const rumpf = await anfrage.json().catch(() => null);
  const ergebnis = await vermerkeEinrichtung(angemeldet, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis, { status: 200 });
}
