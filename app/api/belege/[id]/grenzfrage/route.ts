// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Frage „Gehören diese beiden Seiten zusammen?“ an einem Dokument, und
// ihre Antwort mit `{ "schluessel": "...", "antwort": "ja" | "nein" }`.
// „ja“ verbindet die beiden Dokumente wie `verbinden`. ADR 0524, Issue #1777.

import { beantworteGrenzfrage, grenzfragenZu } from '@/lib/server/grenzfragen';
import { absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const { id } = await zusammenhang.params;
  const ergebnis = await grenzfragenZu(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'schluessel'), anfrage);
  }
  const ergebnis = await beantworteGrenzfrage(angemeldet, id, rumpf as Record<string, unknown>, (einzelheiten) => vermerke(
    angemeldet, 'stapel.von_hand_verbunden', { art: 'beleg', id }, einzelheiten,
  ));
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'beleg.hinweis_beantwortet', { art: 'beleg', id: ergebnis.kopf_id }, {
    schluessel: ergebnis.schluessel, antwort: ergebnis.antwort,
  });
  return Response.json(ergebnis, { status: 200 });
}
