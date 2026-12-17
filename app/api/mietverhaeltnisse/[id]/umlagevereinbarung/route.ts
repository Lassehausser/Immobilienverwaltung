// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was der Mietvertrag zur Umlage vereinbart: lesen (GET) und von Hand setzen
// (PUT mit `{ umlagevereinbarung: 'pauschal' | 'einzeln' | 'keine' | null }`).
// Aendert sich die Art, entfallen die Antworten des Vermieters. ADR 0433.

import { ladeUmlagestand, setzeUmlagevereinbarung } from '@/lib/server/umlagevereinbarung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await ladeUmlagestand(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await setzeUmlagevereinbarung(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'mietverhaeltnis.umlagevereinbarung_gesetzt', { art: 'mietverhaeltnis', id }, {
    umlagevereinbarung: ergebnis.umlagevereinbarung,
  });
  return Response.json(ergebnis);
}
