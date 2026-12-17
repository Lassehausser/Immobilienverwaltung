// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Rechnungen eines Stapels aus „Objekt anlegen“ ihrem Objekt zuordnen,
// sobald jeder Mietvertrag des Stapels entschieden ist. Rumpf
// `{ beleg_ids: string[] }`. ADR 0481, Issue #1585.
//
// GET: der offene Stapel, damit die Seite nach dem Neuladen dort weitermacht
// (ADR 0481, Folgen vom 2026-11-09).

import { offenerStapel, rechnungenDesStapelsZuordnen } from '@/lib/server/stapel-zuordnen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null);
  const ergebnis = await rechnungenDesStapelsZuordnen(angemeldet, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await offenerStapel(angemeldet);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
