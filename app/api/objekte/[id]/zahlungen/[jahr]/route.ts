// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.

import { ladeZahlungen, setzeZahlung } from '@/lib/server/pruefung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import type { Zahlungseingang } from '@/lib/server/pruefung';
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

  const ergebnis = await ladeZahlungen(angemeldet, id, zahl);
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

  const ergebnis = await setzeZahlung(angemeldet, id, zahl, rumpf as Zahlungseingang);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'abrechnung.zahlung_gesetzt', { art: 'objekt', id }, {
      jahr: zahl,
      ...(rumpf as Zahlungseingang),
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
