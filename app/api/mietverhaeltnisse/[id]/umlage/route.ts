// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Antworten auf das Hindernis `umlage_nicht_vereinbart`: je Kostenart, die
// der Mietvertrag nicht vereinbart, umlegen oder nicht. POST mit
// `{ antworten: [{ kostenart_code, umlegen }] }`, ganz oder gar nicht.
// ADR 0433 und ADR 0374.

import { beantworteUmlage } from '@/lib/server/umlagevereinbarung';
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
  const ergebnis = await beantworteUmlage(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'mietverhaeltnis.umlage_beantwortet', { art: 'mietverhaeltnis', id }, {
    antworten: ergebnis.kostenarten.filter((k) => k.quelle === 'vermieter')
      .map((k) => ({ kostenart_code: k.kostenart_code, umlegen: k.umlegen })),
  });
  return Response.json(ergebnis);
}
