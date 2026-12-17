// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Vermieter beantwortet einen Hinweis des Pruefbildschirms, etwa dass der
// Vertrag von einem frueheren Eigentuemer stammt oder dass eine Zeile nicht
// zur monatlichen Miete gehoert. Rumpf: `{ schluessel, antwort }`, mit
// `antwort: null` nimmt er sie zurueck. Was zulaessig ist, entscheidet
// lib/server/hinweisantworten.ts; hier wird es nur weitergereicht und im
// Protokoll vermerkt.
//
// Siehe ADR 0256 und 0257.

import { beantworteHinweis } from '@/lib/server/hinweisantworten';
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
  const ergebnis = await beantworteHinweis(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.hinweis_beantwortet', { art: 'beleg', id: ergebnis.beleg_id }, {
      schluessel: ergebnis.schluessel, antwort: ergebnis.antwort?.antwort ?? null,
      // Eine Rolle gilt fuer den Namen in allen Dokumenten (ADR 0389).
      bekannter_name_id: ergebnis.name?.id ?? null,
    });
    // „Jemand anderes“ als Absender: die Abrechnungen dieses Absenders im
    // Archiv (ADR 0391), je ein Vermerk wie ueber /abrechnung-archiv.
    for (const a of ergebnis.abrechnungen_archiviert ?? []) {
      await vermerke(angemeldet, 'beleg.archiviert', { art: 'beleg', id: a.beleg_id }, {
        grund: 'absender_fremd', war_uebernommen: a.war_uebernommen, praxis_weggefallen: a.praxis_weggefallen,
        schon_im_archiv: a.schon_im_archiv ?? false,
      });
    }
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
