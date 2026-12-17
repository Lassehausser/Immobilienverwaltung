// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Den Versand einer freigegebenen Fassung eintragen: den Tag und, wenn er
// mitkommt, den Weg (Post, E-Mail, persoenlich). Die Software verschickt
// nichts selbst. ADR 0246, ADR 0494.

import { traegeVersandEin } from '@/lib/server/ausgang';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  const ergebnis = await traegeVersandEin(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'ausgang.versendet', { art: 'ausgangsfassung', id }, {
    versendet_am: ergebnis.fassung.versendet_am, versandweg: ergebnis.fassung.versandweg,
  });
  return Response.json(ergebnis, { status: 200 });
}
