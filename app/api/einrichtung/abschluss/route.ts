// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Abschluss ist die Nutzerhandlung aus Regel 8. Er hat eine eigene Route,
// damit er nicht nebenbei mitgesetzt werden kann — wie die Freigabe.
//
// Seit ADR 0206 bestaetigt er dabei jeden Mietvertrag, der ohne
// Pruefbildschirm uebernommen und noch ungeprueft ist.
//
// Der Stand der Einrichtung wird abgefragt, solange sie auf das Lesen wartet.
// Seit ADR 0311 (Punkt 5) nimmt der Abruf deshalb nach der Antwort wieder
// auf, was beim Lesen liegengeblieben ist.

import { after } from 'next/server';
import { schliesseAbUndBestaetige } from '@/lib/server/abschluss';
import { type Nacharbeit } from '@/lib/server/lesen';
import { nimmLesenWiederAufNachDemHochladen } from '@/lib/server/vormerkung';
import { ladeEinrichtungsstand } from '@/lib/server/profil';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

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

/** Ob die Einrichtung abgeschlossen ist. Liest die Startseite. */
export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await ladeEinrichtungsstand(angemeldet);
  // Nicht, solange hochgeladen wird oder eben wurde (ADR 0489, Punkt 5).
  nachDerAntwort(() => nimmLesenWiederAufNachDemHochladen(angemeldet, nachDerAntwort));
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null) as { bestaetigt?: unknown } | null;
  const ergebnis = await schliesseAbUndBestaetige(angemeldet, rumpf?.bestaetigt === true);
  if (ergebnis.ok) {
    for (const beleg of ergebnis.bestaetigte_vertraege ?? []) {
      await vermerke(angemeldet, 'beleg.uebernahme_bestaetigt', { art: 'beleg', id: beleg }, { am: 'abschluss' });
    }
    await vermerke(angemeldet, 'einrichtung.abgeschlossen');
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
