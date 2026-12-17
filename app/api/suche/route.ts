// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die kleine Suche der Zentrale ueber Mieter, Einheiten und Objekte (#1610,
// Punkt 5). Nur lesend, mit dem Client des Angemeldeten.

import { suche } from '@/lib/server/suche';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await suche(angemeldet, new URL(anfrage.url).searchParams.get('q'));
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
