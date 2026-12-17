// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Hinweis auf eine fehlende Seite des ganzen Dokuments, vor und nach der
// Uebernahme, und sein Wegklicken mit `{ "schluessel": "..." }`. ADR 0446,
// Punkte 12 und 13, Issue #1464.

import { fehlendeSeiteZu, klickeFehlendeSeiteWeg } from '@/lib/server/fehlende-seiten';
import { absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const { id } = await zusammenhang.params;
  const ergebnis = await fehlendeSeiteZu(angemeldet, id);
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
  const ergebnis = await klickeFehlendeSeiteWeg(angemeldet, id, rumpf as Record<string, unknown>);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'beleg.hinweis_beantwortet', { art: 'beleg', id: ergebnis.kopf_id }, {
    schluessel: ergebnis.schluessel, antwort: 'weggeklickt',
  });
  return Response.json(ergebnis, { status: 200 });
}
