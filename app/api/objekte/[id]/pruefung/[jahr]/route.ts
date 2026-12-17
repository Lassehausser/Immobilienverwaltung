// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Schritt Pruefen haengt an Objekt und Jahr und nicht an einer Abrechnung:
// er kommt vor dem Rechnen, und die Zeile entsteht erst beim Festhalten.

import { ladePruefung, setzePruefbestaetigung } from '@/lib/server/pruefung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import type { Pruefbestaetigung } from '@/lib/server/pruefung';
import { vermerke } from '@/lib/server/protokoll';

function alsJahr(wert: string): number | null {
  const zahl = Number(wert);
  return Number.isInteger(zahl) && zahl >= 1900 && zahl <= 2200 ? zahl : null;
}

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const zahl = alsJahr(jahr);
  if (zahl === null) {
    return antwortFehler(absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr'), anfrage);
  }

  const ergebnis = await ladePruefung(angemeldet, id, zahl);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const zahl = alsJahr(jahr);
  if (zahl === null) {
    return antwortFehler(absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr'), anfrage);
  }

  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await setzePruefbestaetigung(angemeldet, id, zahl, rumpf as Pruefbestaetigung);
  if (ergebnis.ok) {
    const b = rumpf as Pruefbestaetigung;
    await vermerke(
      angemeldet,
      b.art === 'vorauszahlung_behalten' ? 'abrechnung.vorauszahlung_behalten'
        : 'mietverhaeltnis_id' in b ? 'abrechnung.mietverhaeltnis_bestaetigt' : 'abrechnung.luecke_bestaetigt',
      { art: 'objekt', id },
      { jahr: zahl, ...b },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
