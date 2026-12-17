// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die eigene Abrechnung gehoert zu keinem Objekt des Vermieters und geht ins
// Archiv: die Antwort „gehört zu keinem meiner Objekte“ auf der Pruefseite.
// Uebernommen oder nicht; danach gibt es keine gespeicherten Werte, keine
// Umlagepraxis aus ihr und kein Objekt. POST ohne Rumpf, wiederholbar.
// Zurueck ueber `POST /api/belege/[id]/zurueckholen`.
//
// Siehe ADR 0391, Issue #942. Was das heisst, entscheidet
// `legeAbrechnungInsArchiv` in lib/server/eigene-abrechnung.ts.

import { legeAbrechnungInsArchiv } from '@/lib/server/eigene-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await legeAbrechnungInsArchiv(angemeldet, id);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.archiviert', { art: 'beleg', id: ergebnis.beleg_id }, {
      grund: 'kein_objekt', war_uebernommen: ergebnis.war_uebernommen, praxis_weggefallen: ergebnis.praxis_weggefallen,
      schon_im_archiv: ergebnis.schon_im_archiv ?? false,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
