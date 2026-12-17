// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Im Zweifelsfall die eine Kostenzeile waehlen, die nicht umgelegt wird, weil
// derselbe Posten einer Messdienstabrechnung zu mehr als einer passt, und
// diese Wahl zuruecknehmen. POST und DELETE, beide ohne Rumpf. Die Antwort auf
// den Hinweis `im_messdienst_zweifel` (ADR 0376, Issue #1066).

import { nimmNichtUmlegenZurueck, setzeNichtUmlegen } from '@/lib/server/im-messdienst';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await setzeNichtUmlegen(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'kostenposition.nicht_umgelegt', { art: 'beleg', id: ergebnis.beleg_id }, {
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
  const ergebnis = await nimmNichtUmlegenZurueck(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'kostenposition.nicht_umlegen_zurueckgenommen', { art: 'beleg', id: ergebnis.beleg_id }, {
    position: ergebnis.id,
  });
  return Response.json(ergebnis, { status: 200 });
}
