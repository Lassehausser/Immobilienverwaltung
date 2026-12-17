// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Eine Station des gefuehrten Uploads abschicken. Eine eigene Route, wie der
// Abschluss der Einrichtung: sie gibt das Lesen der abgelegten Blaetter frei,
// und das kostet Geld. Was zaehlt, ist ein eigener Schritt und kein Feld an
// einer anderen Schreibbewegung. Siehe ADR 0080.
//
// Seit ADR 0311 stoesst das Abschicken das Lesen selbst an: der Server liest
// die Blaetter der Station nach der Antwort, so viele zugleich, wie der Takt
// fuer alle Konten zulaesst (ADR 0489), fuegt zusammen und uebernimmt
// (lib/server/lesen.ts). Jedes Abschicken stoesst an, auch ein zweites: es
// kann neue Blaetter in die Station gebracht haben.
//
// Seit ADR 0489, Punkt 5, mit `sobald_hochgeladen`: „Es kommen keine
// Dokumente mehr“. Der Server schickt ab, sobald kein Hochladen dieses Kontos
// mehr im Gang ist (lib/server/vormerkung.ts); mit `false` nimmt er die
// Vormerkung zurueck.

import { after } from 'next/server';
import { type Nacharbeit } from '@/lib/server/lesen';
import { ladeStationen, merkeVor, schickeAbUndLies } from '@/lib/server/vormerkung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

/** Die Arbeit der Station laeuft nach der Antwort; dieselbe Grenze wie beim Lesen. ADR 0311. */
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

/** Welche Stationen abgeschickt sind. */
export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ladeStationen(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null) as { stufe?: unknown; sobald_hochgeladen?: unknown } | null;
  const roh = typeof rumpf?.stufe === 'string' ? rumpf.stufe : null;

  if (typeof rumpf?.sobald_hochgeladen === 'boolean') {
    const vorgemerkt = await merkeVor(angemeldet, roh, rumpf.sobald_hochgeladen, nachDerAntwort);
    return vorgemerkt.ok ? Response.json(vorgemerkt, { status: 200 }) : antwortFehler(vorgemerkt, anfrage);
  }
  const ergebnis = await schickeAbUndLies(angemeldet, roh, nachDerAntwort);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
