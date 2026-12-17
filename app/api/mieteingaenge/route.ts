// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das Fenster „Mieteingänge“ und die Kachel der Zentrale: lesen, und Monate
// auf „bezahlt“ setzen oder zuruecknehmen. ADR 0458, ADR 0466, Issue #1539.

import { ladeMieteingaenge, setzeMieteingaenge } from '@/lib/server/mieteingang';
import type { Mieteingangseingabe } from '@/lib/server/mieteingang';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const ergebnis = await ladeMieteingaenge(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function PUT(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  // Die Form des Rumpfs prueft der Server; ohne Rumpf fehlen die Angaben.
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const eingabe = (rumpf ?? {}) as Mieteingangseingabe;
  const ergebnis = await setzeMieteingaenge(angemeldet, eingabe);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'mieteingang.gesetzt', { art: 'miete_monat' }, {
      bezahlt: eingabe.bezahlt,
      monate: eingabe.monate.map((m) => ({ mietverhaeltnis_id: m.mietverhaeltnis_id, monat: m.monat })),
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
