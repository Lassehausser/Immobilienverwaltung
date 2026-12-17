// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.
//
// Das eigene Passwort setzen, mit dem Link vom Betreiber (ADR 0452, #699).
// Das Token aus dem Link prueft `clientFuerAnfrage` wie jedes andere.

import { alsNeuesPasswort, setzePasswort } from '@/lib/server/passwort';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = alsNeuesPasswort(await anfrage.json().catch(() => null));
  if ('ok' in rumpf) return antwortFehler(rumpf, anfrage);

  const antwort = await setzePasswort(angemeldet, rumpf.passwort);
  if (antwort === null) return antwortNichtAngemeldet(anfrage);
  return antwort.ok ? Response.json(antwort, { status: 200 }) : antwortFehler(antwort, anfrage);
}
