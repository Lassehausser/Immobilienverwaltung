// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Wohnflaeche einer Einheit aus einer eigenen Abrechnung uebernehmen.
// POST mit `{ beleg_id }`: die Abrechnung, deren Vorschlag am Hindernis
// `keine_wohnflaeche` stand. Die Zahl kommt nie aus der Anfrage; der Server
// nimmt nur, was er selbst vorschlaegt. ADR 0356, Punkt 2, Issue #1029.

import { uebernimmWohnflaeche } from '@/lib/server/wohnung-der-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await uebernimmWohnflaeche(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
