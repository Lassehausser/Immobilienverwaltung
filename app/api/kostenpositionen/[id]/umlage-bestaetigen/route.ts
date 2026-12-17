// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Bestaetigen, dass eine Kostenzeile auf die Mieter verteilt wird, obwohl ihre
// Kostenart nie umlagefaehig ist. POST ohne Rumpf. Die Antwort auf das
// Hindernis `nicht_umlagefaehig_verteilt`; der andere Ausweg ist, die Zeile
// ueber PATCH /api/kostenpositionen/[id] auf `nicht_umlagefaehig` zu stellen.
// ADR 0288, Issue #670.

import { bestaetigeUmlage } from '@/lib/server/bestaetigen';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await bestaetigeUmlage(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'kostenposition.umlage_bestaetigt', { art: 'beleg', id: ergebnis.beleg_id }, {
    position: ergebnis.id,
  });
  return Response.json(ergebnis, { status: 200 });
}
