// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Wann eine Rechnung bezahlt wurde: der Monat ("bezahlt im August 2025",
// ADR 0355), das gespeicherte Abrechnungsjahr von vorher und, freiwillig, das
// genaue Datum. Der Bezahlt-Haken
// der Rechnungsliste und das Feld am Beleg schreiben hierher, bei einem
// ungeprueften wie bei einem bestaetigten Beleg; die Bestaetigung bleibt, wie
// sie ist. Was zulaessig ist, entscheidet lib/server/belegzahlung.ts.
//
// Siehe ADR 0355 (ersetzt ADR 0253), Issues #582 und #1034.

import { setzeBelegzahlung } from '@/lib/server/belegzahlung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  const ergebnis = await setzeBelegzahlung(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.zahlung_gesetzt', { art: 'beleg', id }, {
      bezahlt_im_monat: ergebnis.bezahlt_im_monat ?? null,
      bezahlt_im_jahr: ergebnis.bezahlt_im_jahr,
      zahlungsdatum: ergebnis.zahlungsdatum,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
