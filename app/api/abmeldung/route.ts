// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.
//
// Die Abmeldung am Server (ADR 0396, Issue #699 Punkt 1). Wie die Anmeldung
// ohne `clientFuerAnfrage`: ein abgelaufenes Token ist hier kein Grund
// abzusagen, sondern der Fall, in dem der Erneuerungsschein gebraucht wird.
//
// Kein Vermerk im Protokoll: danach gilt das Token nicht mehr, und davor
// steht noch nicht fest, ob beendet wird.

import { meldeAbAus } from '@/lib/server/anmeldung';
import { antwortFehler } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const antwort = await meldeAbAus(anfrage);
  return antwort.ok ? Response.json(antwort, { status: 200 }) : antwortFehler(antwort, anfrage);
}
