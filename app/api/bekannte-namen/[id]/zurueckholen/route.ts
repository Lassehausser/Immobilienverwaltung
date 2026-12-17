// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Antwort „Zurueckholen“ nach dem Wechsel eines Namens weg von „jemand
// anderes“: die Abrechnungen, die wegen dieses Absenders im Archiv liegen,
// sind danach wieder offen. Ohne Rumpf. „Im Archiv lassen“ schickt nichts.
// Was zulaessig ist, entscheidet lib/server/eigene-abrechnung.ts; hier wird
// es nur weitergereicht und je Abrechnung im Protokoll vermerkt, wie beim
// einzelnen Zurueckholen unter /api/belege/[id]/zurueckholen.
//
// Siehe ADR 0394, Punkt 2.

import { holeAbrechnungenDesAbsendersZurueck } from '@/lib/server/eigene-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

type Zusammenhang = { params: Promise<{ id: string }> };

export async function POST(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await holeAbrechnungenDesAbsendersZurueck(angemeldet, id);
  if (ergebnis.ok) {
    for (const belegId of ergebnis.zurueckgeholt) {
      await vermerke(angemeldet, 'beleg.zurueckgeholt', { art: 'beleg', id: belegId }, {
        fall: 'archiviert', grund: 'absender_nicht_mehr_fremd', bekannter_name_id: ergebnis.name_id,
      });
    }
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
