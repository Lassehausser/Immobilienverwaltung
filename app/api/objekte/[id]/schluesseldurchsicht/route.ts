// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die gesammelte Durchsicht der Verteilerschluessel bei der Abrechnung
// bestaetigen. ADR 0254, Issue #581.
//
// Bis ADR 0368 galt ein Schluessel, der aus der alten Abrechnung uebernommen
// wurde, erst danach, und solange hielt die Abrechnung an. Seither gilt er mit
// der Uebernahme der Rechnung; der Vermerk wird noch gespeichert, gelesen wird
// er nicht mehr. Die Route bleibt, bis die Oberflaeche sie nicht mehr ruft.
// Am Objekt und nicht an einer Abrechnung: die Abrechnung ist bis zum
// Festhalten keine Zeile (ADR 0054), die Kostenzeilen haengen am Objekt.
//
// Rumpf: `{ "position_ids": [...] }`, die Zeilen, die der Vermieter gesehen hat.

import { bestaetigeSchluesseldurchsicht, type SchluesseldurchsichtEingang } from '@/lib/server/bestaetigen';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as SchluesseldurchsichtEingang | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await bestaetigeSchluesseldurchsicht(angemeldet, id, rumpf);
  // Nur, wenn etwas vermerkt wurde: ein wiederholter Aufruf aendert nichts
  // und hinterlaesst keine Spur.
  if (ergebnis.ok && ergebnis.durchgesehen > 0) {
    await vermerke(
      angemeldet,
      'kostenposition.schluessel_durchgesehen',
      { art: 'objekt', id },
      // Die tatsaechlich vermerkten Zeilen, nicht der Rumpf: eine Zeile ohne
      // Schluessel oder eine schon durchgesehene steht nicht darin.
      { durchgesehen: ergebnis.durchgesehen, positionen: ergebnis.vermerkt },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
