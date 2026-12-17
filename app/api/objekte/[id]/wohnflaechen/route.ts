// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Wohnflaechen eines Objekts aus seinen eigenen Abrechnungen still
// nachziehen. POST ohne Rumpf, vor dem Oeffnen der Abrechnung: traegt nur in
// leere Flaechen ein und nur, was aus mehreren Richtungen bestaetigt ist;
// wiederholbar. Die Antwort nennt, was eingetragen ist, und die uebrigen
// Vorschlaege. ADR 0356, Punkt 2, Issue #1029.

import { zieheWohnflaechenNach } from '@/lib/server/wohnung-der-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await zieheWohnflaechenNach(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
