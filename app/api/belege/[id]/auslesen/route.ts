// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das abgelegte Blatt lesen. Eine eigene Route und kein Nebeneffekt des
// Hochladens: der Aufruf kostet Geld, und ausgeloest wird er vom Vermieter,
// wenn er seinen Teilschritt abschickt. Siehe ADR 0079.
//
// Je Beleg einer. Seit ADR 0311 liest der Server eine abgeschickte Station
// ohnehin selbst; dieser Anstoss bleibt, damit die Oberflaeche ein einzelnes
// Blatt lesen lassen kann und damit sie, bis sie umgestellt ist, richtig
// bleibt. Liest der Server das Blatt gerade, wartet die Anfrage darauf und
// liest nicht noch einmal. Scheitert der erste Versuch, sagt die Antwort
// `naechster_versuch`, und die Wiederholungen laufen nach der Antwort.
//
// Zusammengefuegt, nachgelesen und uebernommen wird eine Station in ihrer
// Arbeit im Hintergrund, die dieser Anstoss anstoesst (ADR 0311, Punkt 6),
// und seit ADR 0362 ebenso der Stapel ohne Station. `eigene_abrechnung` und
// `rechnungen_uebernommen` tragen deshalb nichts mehr; was uebernommen ist,
// sagt die Belegliste.
// Alles Weitere in lib/server/lesen.ts.

import { after } from 'next/server';
import { liesAufAnstoss, type Nacharbeit } from '@/lib/server/lesen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

/**
 * Der erste Versuch steht in der Anfrage: ein Blatt lesen dauert beim
 * Anbieter rund 20 Sekunden, mit Wiederholungen beim Anbieter laenger. Wartet
 * die Anfrage auf ein Blatt, das der Server gerade liest, hoechstens vier
 * Minuten. Was danach im Hintergrund laeuft (Wiederholungen, die Arbeit der
 * Station), traegt dieselbe Grenze. Ohne diese Angabe gilt die Vorgabe des
 * Hosters. ADR 0278, ADR 0311.
 */
export const maxDuration = 300;

/**
 * Was nach der Antwort laeuft. Ausserhalb einer Anfrage wirft `after()`;
 * dann laeuft nichts im Hintergrund (ADR 0311, lib/server/lesen.ts).
 */
const nachDerAntwort: Nacharbeit = (aufgabe) => {
  try {
    after(aufgabe);
    return true;
  } catch {
    return false;
  }
};

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const { ergebnis, eigene, rechnungen } = await liesAufAnstoss(angemeldet, id, nachDerAntwort);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json({
    ...ergebnis, ...(eigene ? { eigene_abrechnung: eigene.stand, eigene_abrechnungen: eigene.alle } : {}),
    rechnungen_uebernommen: rechnungen,
  }, { status: 200 });
}
