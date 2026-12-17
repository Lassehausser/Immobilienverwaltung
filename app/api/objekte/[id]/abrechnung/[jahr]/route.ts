// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.

import { ladeRechenansicht } from '@/lib/server/schnappschuss';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const zahl = Number(jahr);
  if (!Number.isInteger(zahl) || zahl < 1900 || zahl > 2200) {
    return antwortFehler(absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr'), anfrage);
  }

  // Rechnet einmal und schreibt nichts, auch keinen Entwurf. Die Antwort
  // traegt den Fingerabdruck, den jede Handlung mitschickt. ADR 0231.
  const befund = await ladeRechenansicht(angemeldet, id, zahl);
  return befund.ok ? Response.json(befund, { status: 200 }) : antwortFehler(befund, anfrage);
}
