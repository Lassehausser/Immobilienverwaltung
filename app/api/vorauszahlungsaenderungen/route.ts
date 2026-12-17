// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die offenen Aenderungen der Vorauszahlung aus allen eigenen Abrechnungen,
// Vorschlaege und Aufgaben, berechnet bei jedem Aufruf. Schreibt nichts.
// ADR 0325, Punkt 8, Issue #865.

import { offeneVorauszahlungsaenderungen } from '@/lib/server/vorauszahlungsaenderung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const ergebnis = await offeneVorauszahlungsaenderungen(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
