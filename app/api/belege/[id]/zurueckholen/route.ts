// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Vermieter holt ein Dokument aus dem Archiv zurueck: ein Schreiben, das
// die Software eingeordnet hat, eines, das er selbst ohne Stufe archiviert
// hat, oder einen Vertrag, den er als frueheren markiert hat. Danach ist es
// wieder offen, und die Software ordnet es nie wieder von selbst ein. Ohne
// Rumpf. Was zulaessig ist, entscheidet lib/server/archiv.ts; hier wird es nur
// weitergereicht und im Protokoll vermerkt.
//
// Siehe ADR 0227, Punkt 10.

import { holeZurueck } from '@/lib/server/archiv';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await holeZurueck(angemeldet, id);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.zurueckgeholt', { art: 'beleg', id: ergebnis.beleg_id }, { fall: ergebnis.fall });
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
