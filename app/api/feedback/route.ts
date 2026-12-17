// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Feedback (ADR 0442, #1429). Kein Vermerk im Protokoll: das Feedback steht
// selbst in seiner Tabelle, und das Protokoll kann das Konto lesen.

import { legeFeedbackAb, pruefeFeedback } from '@/lib/server/feedback';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const geprueft = pruefeFeedback(await anfrage.json().catch(() => null));
  if ('ok' in geprueft) return antwortFehler(geprueft, anfrage);

  const ergebnis = await legeFeedbackAb(angemeldet, geprueft);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
