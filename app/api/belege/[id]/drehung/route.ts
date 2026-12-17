// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Drehung einer Seite nach ihrem Inhalt setzen, der Notweg zum Knopf
// „Drehen“ im Viewer. Rumpf `{ seite_in_datei, grad }`. Siehe ADR 0490,
// Punkt 5, Issue #1648, Teil C.

import { setzeDrehung } from '@/lib/server/aufrichten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  const ergebnis = await setzeDrehung(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.gedreht', { art: 'beleg', id }, { inhaltsdrehung: ergebnis.inhaltsdrehung });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
