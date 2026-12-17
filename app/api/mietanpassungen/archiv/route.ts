// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das "Fertig" der Vertragspruefung. Die Oberflaeche ruft es auf, wenn der
// Vermieter die Pruefung seiner Vertraege abschliesst: der Server stuft die
// Mieterhoehungsschreiben gegen den heutigen Stand ein und antwortet mit
// `eingeordnet` (von der Software ins Archiv eingeordnet, mit Grund und Satz)
// und `offen` (was eine Wirkung haben koennte, mit Satz und berechneter
// Zuordnung). Er schreibt nichts ausser dem Vermerk: kein Objekt, keine
// Stufe, keinen Haken (Durchsicht vom 2026-09-30).
//
// Eine eigene Route, weil beim "Fertig" bis dahin kein Aufruf an den Server
// ging, und `upload_abschluss` das Abschicken einer Station vor dem Lesen ist:
// dort sind die Schreiben noch nicht gelesen. ADR 0227.

import { ordneSchreibenEin } from '@/lib/server/archiv';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ordneSchreibenEin(angemeldet);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'mietanpassungen.eingeordnet', undefined, {
      eingeordnet: ergebnis.eingeordnet.length,
      offen: ergebnis.offen.length,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
