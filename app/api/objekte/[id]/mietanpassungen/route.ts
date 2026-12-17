// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Eine Mietanpassung eintragen, **ohne** dass ein Schreiben vorliegt. Der
// Gegenstueck-Weg zu `/api/belege/[id]/anpassung`: dort kommt sie aus einem
// hochgeladenen Blatt, hier aus der Hand des Vermieters.
//
// Am Objekt und nicht am Mietverhaeltnis: das Mietverhaeltnis steht im Rumpf
// und wird gegen die Mietverhaeltnisse **dieses** Hauses gehalten. Eine
// falsch zugeordnete Anpassung aendert die Miete eines fremden Mieters, und
// auffallen wuerde es erst bei seiner naechsten Abrechnung. → ADR 0119,
// ADR 0156, Issue #209

import { legeAnpassungAn, type Anpassungseingabe } from '@/lib/server/mietanpassung';
import {
  absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage,
} from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null);
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'mietanpassung'), anfrage);
  }

  /* Ungeprueft weitergereicht: was an der Eingabe fehlt, sagt
     `anpassungsmaengel()` im Server, und zwar alles auf einmal. Eine zweite,
     halbe Pruefung hier liefe mit der Zeit auseinander. */
  const { id } = await zusammenhang.params;
  const ergebnis = await legeAnpassungAn(angemeldet, id, rumpf as Anpassungseingabe);
  if (ergebnis.ok) {
    const e = rumpf as Anpassungseingabe;
    await vermerke(angemeldet, 'mietanpassung.eingetragen', { art: 'mietanpassung', id: ergebnis.mietanpassung_id }, {
      objekt_id: id, mietverhaeltnis_id: e.mietverhaeltnis_id, anlass: e.anlass, gilt_ab: e.gilt_ab,
    });
  }

  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
