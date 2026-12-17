// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Einen Beleg aus dem Eingang einem Haus zuordnen. Eine eigene Route und kein
// Feld an der Bestaetigung: die Zuordnung ist eine Entscheidung des Nutzers
// ueber die Zugehoerigkeit und nicht ueber die Zahlen.
//
// Seit dem 2026-10-02 nimmt auch die Bestaetigung ein Objekt an, wenn der
// Beleg im Eingang liegt (`objekt_id` in `BestaetigungEingang`, Issue #578):
// die Seite "Neue Rechnung" kannte diese Route nicht, und das gewaehlte Objekt
// ging verloren. Beide Wege nehmen dieselbe Regel (`setzeObjekt`); diese Route
// bleibt fuer das Zuordnen und Umhaengen ohne Bestaetigung.

import { ordneBelegZu } from '@/lib/server/belege';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as { objekt_id?: unknown; objekt_vorbelegt?: unknown } | null;
  const objektId = typeof rumpf?.objekt_id === 'string' ? rumpf.objekt_id : '';
  if (!objektId) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'objekt_id'), anfrage);
  }
  // Nur fuer die Messung (Migration 0103): was kein Wahrheitswert ist, gilt
  // als nicht gemeldet.
  const vorbelegt = typeof rumpf?.objekt_vorbelegt === 'boolean' ? rumpf.objekt_vorbelegt : null;

  const ergebnis = await ordneBelegZu(angemeldet, id, objektId, vorbelegt);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.zugeordnet', { art: 'beleg', id }, { objekt_id: objektId });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
