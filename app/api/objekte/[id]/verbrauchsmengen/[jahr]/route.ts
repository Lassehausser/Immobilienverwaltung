// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die selbst abgelesenen Wassermengen eines Hauses und Jahres, fuer den
// Schluessel `verbrauch` (ADR 0289, Issue #671).
//
// PUT ersetzt, was da war, und nimmt den vollstaendigen Stand des Jahres
// entgegen, wie beim Vorwegabzug. Eine leere Liste loescht alle Mengen.
//
// Das Jahr steht im Pfad und nicht im Rumpf, wie bei den Nachbarrouten.

import {
  ersetzeVerbrauchsmengen, liesVerbrauchsmengen, type Verbrauchsmengeneingaben,
} from '@/lib/server/verbrauchsmengen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

function jahrAus(roh: string): number | null {
  return /^\d{4}$/.test(roh) ? Number(roh) : null;
}

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const zahl = jahrAus(jahr);
  if (zahl === null) {
    return antwortFehler(absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr'), anfrage);
  }

  const ergebnis = await liesVerbrauchsmengen(angemeldet, id, zahl);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const zahl = jahrAus(jahr);
  if (zahl === null) {
    return antwortFehler(absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr'), anfrage);
  }

  const rumpf = await anfrage.json().catch(() => null) as Verbrauchsmengeneingaben | null;
  if (rumpf === null || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await ersetzeVerbrauchsmengen(angemeldet, id, zahl, rumpf);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'verbrauchsmengen.gespeichert',
      { art: 'objekt', id },
      { jahr: zahl, mengen: ergebnis.mengen.length, hauptzaehler: ergebnis.hauptzaehler_liter !== null },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
