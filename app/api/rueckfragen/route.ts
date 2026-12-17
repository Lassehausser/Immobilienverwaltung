// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Dokumente, die auf eine Antwort warten (ADR 0297, Entscheidung 3): sie
// stehen in der Liste nach dem Hochladen wie ein offener Punkt, und die
// Einrichtung laesst weitergehen. GET: es entsteht nichts.

import { ladeOffeneRueckfragen } from '@/lib/server/rueckfragen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ladeOffeneRueckfragen(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
