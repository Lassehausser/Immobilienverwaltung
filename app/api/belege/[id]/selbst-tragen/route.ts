// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// „Reparatur, trage ich selbst“ (ADR 0495, Punkt 7): die Rechnung mit einer
// Position Instandhaltung, nicht umlagefaehig, bestaetigen. Rumpf wie beim
// Bestaetigen.

import { trageSelbst } from '@/lib/server/umlegbarkeit';
import type { BestaetigungEingang } from '@/lib/server/bestaetigen';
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
  if (!rumpf || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }
  const ergebnis = await trageSelbst(angemeldet, id, rumpf as BestaetigungEingang);
  if (ergebnis.ok) await vermerke(angemeldet, 'beleg.bestaetigt', { art: 'beleg', id }, { selbst_getragen: true });
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
