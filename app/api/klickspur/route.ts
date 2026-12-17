// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Klickspur (ADR 0441, #1428). Kein Vermerk im Protokoll: die Spur ist
// selbst das Protokoll, und ein Vermerk je Paket verdoppelte sie.

import { legePaketAb, pruefeRumpf } from '@/lib/server/klickspur';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const paket = pruefeRumpf(await anfrage.text().catch(() => ''));
  if ('ok' in paket) return antwortFehler(paket, anfrage);

  const ergebnis = await legePaketAb(angemeldet, paket);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
