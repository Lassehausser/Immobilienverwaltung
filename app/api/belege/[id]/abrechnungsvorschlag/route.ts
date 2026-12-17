// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was auf der gelesenen eigenen Betriebskostenabrechnung steht, zur
// Durchsicht: Kopfangaben, Kostenarten samt gedeutetem Schluessel, Befunde und
// die Rahmen auf dem Blatt.
//
// GET und idempotent: der Aufruf legt nichts an und kostet nichts. Er darf
// deshalb so oft laufen, wie die Oberflaeche ihn braucht.
//
// Siehe ADR 0098 und ADR 0097.

import { abrechnungsvorschlag } from '@/lib/server/eigene-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await abrechnungsvorschlag(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
