// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Liste bekannter Namen des Accounts: wer ein Name auf Vertraegen und
// Abrechnungen ist (ADR 0389, Migration 0134). Neue Eintraege entstehen nur
// als Antwort auf einen Hinweis (`POST /api/belege/[id]/hinweisantwort`).

import { listeBekannteNamen } from '@/lib/server/bekannte-namen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await listeBekannteNamen(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
