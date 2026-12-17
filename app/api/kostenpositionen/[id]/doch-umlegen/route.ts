// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Eine Kostenzeile doch umlegen, obwohl dieselben Kosten schon als Posten in
// einer Messdienstabrechnung desselben Hauses stehen, und diese Antwort
// zuruecknehmen. POST und DELETE, beide ohne Rumpf. Die Antwort auf den
// Hinweis `im_messdienst_enthalten` (ADR 0372, Punkt 7, Issue #1066).

import { nimmDochUmlegenZurueck, setzeDochUmlegen } from '@/lib/server/im-messdienst';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await setzeDochUmlegen(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'kostenposition.doch_umgelegt', { art: 'beleg', id: ergebnis.beleg_id }, {
    position: ergebnis.id,
  });
  return Response.json(ergebnis, { status: 200 });
}

export async function DELETE(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await nimmDochUmlegenZurueck(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'kostenposition.doch_umlegen_zurueckgenommen', { art: 'beleg', id: ergebnis.beleg_id }, {
    position: ergebnis.id,
  });
  return Response.json(ergebnis, { status: 200 });
}
