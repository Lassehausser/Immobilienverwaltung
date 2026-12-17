// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Antwort auf "Hat der Mieter der Mieterhoehung zugestimmt?".
//
// Sie hat drei Gestalten, nicht zwei: ja, nein-mit-anderer-Zahl, und
// nein-bleibt-beim-alten. Der Rumpf trennt die beiden Nein ueber
// `stattdessen_kaltmiete_cent` — eine Zahl heisst "man hat sich geeinigt",
// `null` heisst "es bleibt beim alten Preis". Fehlt das Feld beim Nein ganz,
// wird gefragt und nicht geraten: die beiden Faelle fuehren zu verschiedenen
// Mietstufen, und welche gemeint ist, weiss nur der Vermieter. ADR 0119.

import { beantworteZustimmung, type Zustimmungsantwort } from '@/lib/server/mietanpassung';
import {
  absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, fehler,
} from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null) as {
    zugestimmt?: unknown;
    am?: unknown;
    stattdessen_kaltmiete_cent?: unknown;
  } | null;

  if (typeof rumpf?.zugestimmt !== 'boolean') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'zugestimmt'), anfrage);
  }
  if (typeof rumpf.am !== 'string' || !DATUM.test(rumpf.am)) {
    return antwortFehler(absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'antworttag' }, 'am'), anfrage);
  }

  let antwort: Zustimmungsantwort;
  if (rumpf.zugestimmt) {
    antwort = { art: 'erteilt', am: rumpf.am };
  } else {
    /* Beim Nein muss das Feld **dastehen**, auch wenn es null ist. Fehlt es,
       ist nicht zu unterscheiden, ob es beim alten Preis bleibt oder ob
       jemand vergessen hat, die vereinbarte Zahl zu nennen. */
    if (!('stattdessen_kaltmiete_cent' in rumpf)) {
      return antwortFehler(fehler(
        'rumpf_ungueltig',
        'Beim Nein fehlt die Angabe, ob eine andere Kaltmiete vereinbart wurde. '
          + 'Null heißt: es bleibt beim bisherigen Betrag.',
        'stattdessen_kaltmiete_cent',
      ), anfrage);
    }
    const wert = rumpf.stattdessen_kaltmiete_cent;
    if (wert !== null && (typeof wert !== 'number' || !Number.isInteger(wert) || wert < 0)) {
      return antwortFehler(absage('rumpf_ungueltig', 'kein_betrag', { angabe: 'vereinbarte_kaltmiete' }, 'stattdessen_kaltmiete_cent'), anfrage);
    }
    antwort = { art: 'verweigert', am: rumpf.am, stattdessen_kaltmiete_cent: wert };
  }

  const { id } = await zusammenhang.params;
  const ergebnis = await beantworteZustimmung(angemeldet, id, antwort);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'mietanpassung.zustimmung_beantwortet', { art: 'mietanpassung', id }, {
      zugestimmt: antwort.art === 'erteilt', am: antwort.am,
      stattdessen_kaltmiete_cent: antwort.art === 'verweigert' ? antwort.stattdessen_kaltmiete_cent : null,
    });
  }

  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
