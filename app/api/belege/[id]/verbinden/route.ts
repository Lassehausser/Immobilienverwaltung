// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Zwei Dokumente derselben Station von Hand verbinden, am Kopf des vorderen,
// mit `{ "mit": "<Kopf des zweiten>" }`. Das Gegenstueck zu `aufteilen`.
// Festlegung von Lasse vom 2026-10-06, ADR 0302, Issue #682.
//
// Neu gelesen wird nicht hier: sagt die Antwort `nachzulesen`, stoesst die
// Oberflaeche `POST /api/belege/[id]/auslesen` am Kopf an, bis
// `noch_nachzulesen` null ist, wie nach dem Zusammenfuegen einer Station.

import { verbindeVonHand } from '@/lib/server/zusammenfuegen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await verbindeVonHand(angemeldet, id, rumpf as Record<string, unknown>, (einzelheiten) => vermerke(
    angemeldet, 'stapel.von_hand_verbunden', { art: 'beleg', id }, einzelheiten,
  ));
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
