// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Wie es um ein gelesenes Dokument steht, das noch nicht uebernommen ist:
// ohne Pruefseite, gezielte Rueckfragen oder die Pruefseite mit den Feldern,
// die eine Eingabe brauchen (ADR 0297, Issue #744), seit ADR 0522 auch fuer
// ein Kostendokument (`art: 'kostendokument'`, Issue #1742). GET: es entsteht
// nichts.
// `stand` ist null, wenn das Dokument uebernommen ist oder seine Station noch
// gelesen wird.

import { rueckfragenZu } from '@/lib/server/rueckfragen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await rueckfragenZu(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
