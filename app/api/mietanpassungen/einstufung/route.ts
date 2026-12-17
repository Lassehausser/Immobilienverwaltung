// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Wie die Mieterhoehungsschreiben heute eingestuft sind: im Archiv, mit Grund
// und Satz, oder offene Aufgabe, mit Satz -- fuer die Ansicht "Archiv", die
// Aufgaben und den Zaehler der Oberflaeche. Berechnet bei jedem Aufruf gegen
// den heutigen Stand, und der Bestand wird dafuer einmal je Anfrage geladen.
//
// Ein eigener Aufruf und keine Beigabe der Belegliste: die wird beim Hochladen
// oft abgefragt und soll so schnell bleiben, wie sie ist. GET: es aendert sich
// nichts. ADR 0227.

import { ladeEinstufungen } from '@/lib/server/archiv';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ladeEinstufungen(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
