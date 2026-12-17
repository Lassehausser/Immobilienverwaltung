// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Fassungen der Dokumente einer Abrechnung, je Mietverhaeltnis: der
// Entwurf, falls einer da ist, und die freigegebenen, die neueste zuerst.
// `[id]` ist ein Stand oder `objekt:jahr`. ADR 0246.

import { listeFassungen } from '@/lib/server/ausgang';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await listeFassungen(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
