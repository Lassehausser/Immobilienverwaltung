// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was aus den gelesenen Feldern dieses Dokuments bei der Uebernahme geworden
// ist (ADR 0173). Nur lesen: die Zeilen entstehen beim Uebernehmen selbst,
// in lib/server/feldabgleich.ts, und nicht ueber eine Route.

import { feldabgleichVon } from '@/lib/server/feldabgleich';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await feldabgleichVon(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
