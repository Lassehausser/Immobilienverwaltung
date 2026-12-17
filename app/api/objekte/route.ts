// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.

import { ladeObjektbaeume, legeObjektAn } from '@/lib/server/stammdaten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import type { Objektaenderung } from '@/lib/server/stammdaten';
import { vermerke } from '@/lib/server/protokoll';

/** Alle Objekte des Nutzers, als Baum mit Wohnungen und Mietverhaeltnissen. */
export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ladeObjektbaeume(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await legeObjektAn(angemeldet, rumpf as Objektaenderung);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'objekt.angelegt', { art: 'objekt', id: ergebnis.objekt.id }, {
      bezeichnung: ergebnis.objekt.bezeichnung,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
