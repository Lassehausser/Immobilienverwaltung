// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was eine nachgereichte Seite einer uebernommenen Rechnung Neues liefert,
// und mit `POST` das Liegenlassen der neuen Werte. Eingetragen wird nicht
// hier, sondern ueber die Maske (ADR 0359). ADR 0446, Issue #1464.

import { erledigeRechnungsnachtrag, rechnungsnachtragZu } from '@/lib/server/nachtrag';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const { id } = await zusammenhang.params;
  const ergebnis = await rechnungsnachtragZu(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const { id } = await zusammenhang.params;
  const ergebnis = await erledigeRechnungsnachtrag(angemeldet, id);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'beleg.nachtrag_liegen_gelassen', { art: 'beleg', id: ergebnis.kopf_id }, {
    blaetter: ergebnis.blaetter,
  });
  return Response.json(ergebnis, { status: 200 });
}
