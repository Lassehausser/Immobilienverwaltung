// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Den Verteilerschluessel einer einzelnen Kostenzeile aendern.
//
// **An der Position und nicht an der Abrechnung.** Der Browser baute bis zum
// 2026-09-20 die Adresse `/abrechnungen/{id}/positionen/{positionId}` von Hand,
// und es gab sie nicht: bedient wurde sie nur vom Uebungsbestand, in der echten
// Stellung brach sie mit "Diese Position gibt es nicht." ab. Eine Abrechnung
// ist aber ein Entwurf und keine Zeile (ADR 0054) -- eine Adresse, die eine
// Abrechnung nennt, die es als Zeile nicht gibt, schickte den Leser in die
// Irre. Die Kostenposition dagegen hat eine eigene Kennung und haengt am Beleg.
//
// Siehe Issue #110 und ADR 0146.

import { aenderePosition, type Positionsaenderung } from '@/lib/server/bestaetigen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function PATCH(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as Positionsaenderung | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await aenderePosition(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'kostenposition.schluessel_geaendert',
      { art: 'beleg', id: ergebnis.beleg_id },
      { position: ergebnis.id, schluessel: ergebnis.umlageschluessel },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
