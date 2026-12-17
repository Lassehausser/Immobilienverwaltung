// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Antwort auf die Vertragsfrage an einer Position der Rechnung
// (ADR 0495, Punkt 4). Ob die Frage gestellt ist, rechnet der Server nach.

import { beantworteVertragsfrage } from '@/lib/server/umlegbarkeit';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await beantworteVertragsfrage(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  for (const mv of ergebnis.mietverhaeltnis_ids) {
    await vermerke(angemeldet, 'mietverhaeltnis.umlage_beantwortet', { art: 'mietverhaeltnis', id: mv }, {
      antworten: [{ kostenart_code: ergebnis.kostenart_code, umlegen: ergebnis.umlegen }], beleg_id: id,
    });
  }
  return Response.json(ergebnis);
}
