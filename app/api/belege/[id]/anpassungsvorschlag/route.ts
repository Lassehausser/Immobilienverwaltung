// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Vorschlag aus einem gelesenen Anpassungsschreiben: zu welchem
// Mietverhaeltnis es gehoeren koennte, was sich aendert, und wie weit der auf
// dem Blatt genannte bisherige Betrag vom gespeicherten abweicht. Er aendert
// nichts — die Miete aendert erst `POST .../anpassung`, nachdem der Vermieter
// ein Mietverhaeltnis gewaehlt hat. Regel 8, ADR 0119.
//
// GET und nicht POST: es entsteht nichts, und ein zweiter Aufruf gibt
// dasselbe.

import { anpassungsvorschlag } from '@/lib/server/mietanpassung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await anpassungsvorschlag(angemeldet, id);

  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
