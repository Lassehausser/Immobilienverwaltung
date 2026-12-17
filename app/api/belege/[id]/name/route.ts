// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Dokument von Hand umbenennen, oder mit einem leeren Namen auf den Namen
// nach der Regel zuruecksetzen. Der Name von Hand gilt danach ueberall. Jede
// Aenderung steht im Protokoll, ohne den Namen selbst.
//
// Siehe ADR 0277, Issue #651.

import { benenneVonHand } from '@/lib/server/belege';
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
  const ergebnis = await benenneVonHand(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.umbenannt', { art: 'beleg', id }, { von_hand: ergebnis.name_von_hand });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
