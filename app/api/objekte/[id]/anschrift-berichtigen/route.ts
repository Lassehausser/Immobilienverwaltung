// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Postleitzahl und Ort eines Objekts nach einem Dokument berichtigen. Rumpf
// nur `{ beleg_id }`: welche Werte, und ob ueberhaupt, entscheidet der Server
// an der Erkennung fuer dieses Dokument (lib/server/anschrift-berichtigen.ts).
// Lasse, 2026-10-06 (ADR 0294), Issue #729.
//
// Die alten Werte haelt der Verlauf (Ausloeser `verlauf_haelt_fest`, ADR 0265);
// die Seite zeigt vor dem Absenden beide Werte.
//
// Der Vermerk nennt, was berichtigt ist und nach welchem Dokument, nie die
// Werte -- wie bei 'objekt.geaendert', der die Bezeichnung nennt und keine
// Anschrift.

import { berichtigeAnschrift } from '@/lib/server/anschrift-berichtigen';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await berichtigeAnschrift(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'objekt.anschrift_berichtigt', { art: 'objekt', id }, {
    beleg_id: (rumpf as { beleg_id?: string }).beleg_id ?? null,
    felder: ergebnis.berichtigt,
  });
  return Response.json(ergebnis, { status: 200 });
}
