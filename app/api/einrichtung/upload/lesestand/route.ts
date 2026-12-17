// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Wie weit das Lesen je Station ist: der Zaehler, mit dem die Einrichtung
// wartet, bis alles gelesen und zusammengefuegt ist.
//
// Seit ADR 0311 (Punkt 5) nimmt der Abruf nach der Antwort wieder auf, was
// liegengeblieben ist: eine Station mit ungelesenen Blaettern, deren Arbeit
// abgebrochen ist (Server neu gestartet, Rechner zugeklappt). Die Antwort
// selbst bleibt lesend.
//
// Siehe ADR 0278, Issue #652, ADR 0311.

import { after } from 'next/server';
import { type Nacharbeit } from '@/lib/server/lesen';
import { nimmLesenWiederAufNachDemHochladen } from '@/lib/server/vormerkung';
import { ladeLesestand } from '@/lib/server/upload';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export const maxDuration = 300;

/**
 * Was nach der Antwort laeuft. Ausserhalb einer Anfrage wirft `after()`;
 * dann laeuft nichts im Hintergrund (ADR 0311, lib/server/lesen.ts).
 */
const nachDerAntwort: Nacharbeit = (aufgabe) => {
  try {
    after(aufgabe);
    return true;
  } catch {
    return false;
  }
};

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ladeLesestand(angemeldet);
  // Nicht, solange hochgeladen wird oder eben wurde (ADR 0489, Punkt 5).
  nachDerAntwort(() => nimmLesenWiederAufNachDemHochladen(angemeldet, nachDerAntwort));
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
