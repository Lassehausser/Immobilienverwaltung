// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.

import { halteFest } from '@/lib/server/schnappschuss';
import { ladeEntwuerfe } from '@/lib/server/pruefung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

/**
 * Die Entwuerfe je Objekt und Jahr, aus den Belegen abgeleitet.
 *
 * Nicht die festgehaltenen Staende: die zeigt `listeAbrechnungen`, und die
 * Seite Abrechnungen braucht das, was da ist, und nicht das, was schon
 * gerechnet wurde. Der Zustand eines festgehaltenen Standes reist mit.
 */
export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ladeEntwuerfe(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

/**
 * Rechnet und legt das Ergebnis als Entwurf ab. Nie als freigegeben.
 *
 * Nur mit `fingerabdruck`, und nur, wenn das Ergebnis noch dasselbe ist.
 * Ohne ihn seit dem 2026-10-06 abgelehnt, wie jede Handlung (ADR 0231,
 * Issue #701).
 */
export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null) as
    { objekt_id?: unknown; jahr?: unknown; fingerabdruck?: unknown } | null;
  const objektId = typeof rumpf?.objekt_id === 'string' ? rumpf.objekt_id : '';
  const jahr = Number(rumpf?.jahr);
  if (!objektId || !Number.isInteger(jahr)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }
  const abdruck = rumpf?.fingerabdruck;
  if (typeof abdruck !== 'string') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'fingerabdruck'), anfrage);
  }

  const ergebnis = await halteFest(angemeldet, objektId, jahr, abdruck);
  // Vermerkt wird nur, was geschrieben wurde. Ein Entwurf mit gleichem
  // Ergebnis, der stehen blieb, ist kein Ereignis; bis zum 2026-09-30 stand
  // jedes Oeffnen von Bestaetigen und Abschluss im Protokoll. ADR 0231
  if (ergebnis.ok && !ergebnis.beibehalten) {
    await vermerke(angemeldet, 'abrechnung.festgehalten', { art: 'abrechnung', id: ergebnis.abrechnung_id }, {
      objekt_id: objektId,
      jahr,
      positionen: ergebnis.positionen,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
