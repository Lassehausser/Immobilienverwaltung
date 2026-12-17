// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Personenzahlen eines Objekts fuer den Zeitraum einer Abrechnung
// bestaetigen oder ab einem Tag neu setzen. POST mit
// `{ von, bis, antworten: [{ mietverhaeltnis_id, personen_hundertstel, ab }] }`;
// „alle stimmen noch“ schickt je Zeile den Vorschlag mit `ab: null`. Die
// Antwort auf das Hindernis `personenzahl_bestaetigen`. ADR 0338, Issue #915.

import { bestaetigePersonenzahlen } from '@/lib/server/personenzahl';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await bestaetigePersonenzahlen(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
