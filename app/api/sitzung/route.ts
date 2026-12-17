// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.

import { alsBestand, meldeAn, testsitzungErlaubt } from '@/lib/server/sitzung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

/** Meldet den genannten Testbestand an und gibt sein Token zurueck. */
export async function POST(anfrage: Request): Promise<Response> {
  if (!testsitzungErlaubt()) return new Response(null, { status: 404 });

  const rumpf = await anfrage.json().catch(() => null);
  const bestand = alsBestand((rumpf as { bestand?: unknown } | null)?.bestand);
  if (!bestand) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'bestand'), anfrage);
  }

  const antwort = await meldeAn(bestand);
  return antwort.ok ? Response.json(antwort, { status: 200 }) : antwortFehler(antwort, anfrage);
}

/** Welcher Bestand ist gerade angemeldet. */
export async function GET(anfrage: Request): Promise<Response> {
  if (!testsitzungErlaubt()) return new Response(null, { status: 404 });

  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  return Response.json({ ok: true, benutzer_id: angemeldet.benutzerId, email: angemeldet.email });
}
