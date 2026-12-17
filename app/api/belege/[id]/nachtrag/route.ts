// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was eine nachgereichte Seite einem uebernommenen Mietvertrag hinzufuegt,
// und das Eintragen der gewaehlten Ergaenzungen mit
// `{ "uebernehmen": ["kaution_cent", ...] }`. ADR 0435, Issue #1379.

import { nachtragZu, trageNachtragEin } from '@/lib/server/nachtrag';
import { absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const { id } = await zusammenhang.params;
  const ergebnis = await nachtragZu(angemeldet, id);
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
    return antwortFehler(absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'uebernehmen'), anfrage);
  }
  const ergebnis = await trageNachtragEin(angemeldet, id, rumpf as Record<string, unknown>);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'mietverhaeltnis.nachtrag_uebernommen', { art: 'mietverhaeltnis', id: ergebnis.mietverhaeltnis_id }, {
    beleg_id: id, eingetragen: ergebnis.eingetragen, geblieben: ergebnis.geblieben,
  });
  return Response.json(ergebnis, { status: 200 });
}
