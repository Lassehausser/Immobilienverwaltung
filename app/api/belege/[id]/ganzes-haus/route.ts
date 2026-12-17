// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das Kaestchen „Das ganze Haus ist an einen Mieter vermietet“ an einem
// gelesenen Mietvertrag (ADR 0507, Issue #1717). Rumpf: `{ ganzes_haus }`,
// `true` setzt es, `false` waehlt es ab, `null` nimmt die Angabe zurueck. Was
// zulaessig ist und was daraus folgt, entscheidet lib/server/ganzes-haus.ts;
// hier wird es nur weitergereicht und im Protokoll vermerkt.

import { setzeGanzesHaus } from '@/lib/server/ganzes-haus';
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
  const ergebnis = await setzeGanzesHaus(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    // Derselbe Vermerk wie zu einem Hinweis: die Angabe liegt in derselben
    // Spalte (`beleg.hinweis_antworten`), unter ihrem Schluessel.
    await vermerke(angemeldet, 'beleg.hinweis_beantwortet', { art: 'beleg', id: ergebnis.beleg_id }, {
      schluessel: ergebnis.schluessel, antwort: ergebnis.antwort,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
