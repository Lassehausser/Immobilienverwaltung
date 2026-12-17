// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ob das Haus zu einer Eigentuemergemeinschaft gehoert. PUT mit
// `{ ist_weg: true }` oder `{ ist_weg: false }`. Die Antwort auf den Hinweis
// `eigentuemergemeinschaft_offen` der Abrechnung. ADR 0337, Issue #914.

import { setzeEigentuemergemeinschaft } from '@/lib/server/eigentuemergemeinschaft';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await setzeEigentuemergemeinschaft(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
