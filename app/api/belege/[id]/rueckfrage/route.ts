// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Vermieter beantwortet eine gezielte Rueckfrage zu einem gelesenen
// Mietvertrag, einer eigenen Abrechnung (ADR 0297, Issue #744) oder seit
// ADR 0522 einem Kostendokument (Issue #1742). Rumpf:
// `{ schluessel, antwort, wert? }`, mit `antwort: null` nimmt er sie zurueck.
// Ob die Frage gestellt ist und die Antwort passt, entscheidet
// lib/server/rueckfragen.ts; dort auch, dass eine eigene Abrechnung oder ein
// Kostendokument nach der letzten Antwort uebernommen wird. Hier wird es nur weitergereicht und im
// Protokoll vermerkt.

import { beantworteRueckfrage } from '@/lib/server/rueckfragen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

/** Nach der letzten Antwort kann die Abrechnung uebernommen werden; das dauert wie nach dem Lesen. */
export const maxDuration = 60;

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  const ergebnis = await beantworteRueckfrage(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.rueckfrage_beantwortet', { art: 'beleg', id: ergebnis.beleg_id }, {
      // Art und Feld, nicht der Schluessel: der traegt den gelesenen Namen
      // oder die Anschrift.
      art: ergebnis.art,
      feld: ergebnis.feld,
      antwort: ergebnis.antwort?.antwort ?? null,
      uebernommen: ergebnis.eigene_abrechnung?.uebernahme ?? (ergebnis.rechnung_uebernommen ? 'ungeprueft' : null),
    });
    // „Keines davon“ zum Objekt einer eigenen Abrechnung hat sie ins Archiv
    // gelegt (ADR 0391): derselbe Vermerk wie ueber /abrechnung-archiv.
    if (ergebnis.abrechnung_archiviert) {
      await vermerke(angemeldet, 'beleg.archiviert', { art: 'beleg', id: ergebnis.beleg_id }, {
        grund: 'kein_objekt', war_uebernommen: ergebnis.abrechnung_archiviert.war_uebernommen,
        praxis_weggefallen: ergebnis.abrechnung_archiviert.praxis_weggefallen,
        schon_im_archiv: ergebnis.abrechnung_archiviert.schon_im_archiv ?? false,
      });
    }
    // Ja zum frueheren Vertrag hat ihn abgelegt (#913, #1150): derselbe
    // Vermerk wie beim Ablegen ueber app/api/belege/[id]/frueherer-vertrag.
    // Ein wiederholtes Ja legt nichts mehr ab und vermerkt nichts.
    if (ergebnis.frueherer_vertrag && !ergebnis.frueherer_vertrag.schon_abgelegt) {
      await vermerke(angemeldet, 'beleg.frueher_abgelegt', { art: 'beleg', id: ergebnis.beleg_id }, {
        objekt_id: ergebnis.frueherer_vertrag.objekt_id,
        einheit_id: ergebnis.frueherer_vertrag.einheit_id,
        nachfolger_id: ergebnis.frueherer_vertrag.nachfolger_id,
        auszug: null,
        auszug_noch_offen: null,
      });
    }
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
