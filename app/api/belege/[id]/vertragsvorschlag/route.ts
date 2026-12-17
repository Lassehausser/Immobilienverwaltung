// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Vorschlag fuer die Stammdaten, aus einem gelesenen Mietvertrag. Er legt
// nichts an: was dabei herauskommt, geht an die Oberflaeche, der Vermieter
// sieht es neben dem Blatt und bestaetigt. Erst seine Bestaetigung legt an,
// ueber die Routen, die es dafuer schon gibt. Regel 8, ADR 0089.
//
// GET und nicht POST: es entsteht nichts, und ein zweiter Aufruf gibt
// dasselbe. Das Lesen selbst ist schon passiert und kostet hier nichts mehr.

import { vertragsvorschlag } from '@/lib/server/vertragsvorschlag';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await vertragsvorschlag(angemeldet, id);

  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
