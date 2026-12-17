// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Anpassungen, zu denen noch eine Antwort aussteht. Das, was im Dashboard
// als offener Punkt erscheint: "Hat der Mieter der Mieterhoehung zugestimmt?"
//
// Nur die mit Stand `offen`. Was keine Zustimmung braucht, ist kein Punkt —
// die Frage waere dort schlicht die falsche. ADR 0119.

import { offeneZustimmungen } from '@/lib/server/mietanpassung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await offeneZustimmungen(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
