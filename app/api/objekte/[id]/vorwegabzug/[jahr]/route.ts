// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was je Kostenart auf eine gewerbliche Einheit entfaellt und vor der Umlage
// abgezogen wird (ADR 0148, Issue #158).
//
// PUT ersetzt, was da war, und nimmt den vollstaendigen Stand des Jahres
// entgegen — dieselbe Bauart wie die Mietverhaeltnisse einer Wohnung. Eine
// leere Liste loescht alle Abzuege: so nimmt der Vermieter einen zurueck.
//
// Das Jahr steht im Pfad und nicht im Rumpf, wie bei den Nachbarrouten.

import { ersetzeVorwegabzug, liesVorwegabzug, type Vorwegabzugseingaben } from '@/lib/server/vorwegabzug';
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

  const ergebnis = await liesVorwegabzug(angemeldet, id, zahl);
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

  const rumpf = await anfrage.json().catch(() => null) as Vorwegabzugseingaben | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await ersetzeVorwegabzug(angemeldet, id, zahl, rumpf);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'vorwegabzug.gespeichert',
      { art: 'objekt', id },
      { jahr: zahl, zeilen: ergebnis.zeilen.length },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
