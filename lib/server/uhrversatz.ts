// Ein frisches Anmeldezeichen, das die Datenbank fuer eines aus der Zukunft
// haelt. Issue #944, Punkt 5.
//
// Im Lauf vom 2026-10-08 kam unmittelbar nach einer Erneuerung der Anmeldung
// die Vorschau eines Vertrags mit 500 zurueck: "JWT issued at future". Der
// Anmeldedienst hatte das Zeichen eben ausgestellt und auch geprueft; die
// Datenbank-Schnittstelle lehnte dasselbe Zeichen ab, weil ihre Uhr den
// Ausstellungszeitpunkt noch nicht erreicht hatte. Die Uhr des Rechners war es
// nicht (+0,02 s gegen einen Zeitserver). Vermutet: ein kurzer Versatz
// zwischen den beiden Diensten bei Supabase, nicht belegt.
//
// Der Fall heilt sich nach einem Augenblick von selbst. Deshalb sitzt die
// Regel einmal hier, als `fetch` des Clients wie `ohneAbschneiden`: eine
// Sekunde warten und dieselbe Anfrage einmal wiederholen. Hilft das nicht,
// antwortet die Route mit 503 statt 500 (`alsUhrversatz` in ./supabase.ts),
// und bei GET versucht die Oberflaeche es selbst noch einmal.

/** Wie lange vor der Wiederholung gewartet wird. */
export const WARTEN_MS = 1000;

/** Der Wortlaut der Absage. Erkannt am Text, weil der Code allein auch ein abgelaufenes Zeichen meint. */
const AUS_DER_ZUKUNFT = /JWT issued at future/i;

/** Ob die Absage der Datenbank eine aus der Zukunft ist. */
export function istAusDerZukunft(meldung: string): boolean {
  return AUS_DER_ZUKUNFT.test(meldung);
}

/**
 * Ob sich die Anfrage noch einmal schicken laesst. Ein Rumpf als Datenstrom
 * ist nach dem ersten Senden verbraucht; dann bleibt es bei der Absage.
 */
function wiederholbar(eingabe: Parameters<typeof fetch>[0], init?: RequestInit): boolean {
  if (eingabe instanceof Request && eingabe.body !== null) return false;
  return !(init?.body instanceof ReadableStream);
}

/**
 * Ein `fetch`, das eine Absage "JWT issued at future" einmal nach
 * `WARTEN_MS` wiederholt. Jede andere Antwort geht unveraendert durch.
 *
 * `grund` ist das `fetch`, das eigentlich fragt; in den Tests ein
 * nachgebautes. `warte` ebenso.
 */
export function nachUhrversatz(
  grund: typeof fetch = fetch,
  warte: (ms: number) => Promise<void> = (ms) => new Promise((fertig) => setTimeout(fertig, ms)),
): typeof fetch {
  return async (eingabe, init) => {
    const erste = await grund(eingabe, init);
    // Die Schnittstelle lehnt ein Zeichen mit 401 ab. Nur dann den Rumpf
    // ansehen, an einer Kopie: die Antwort selbst bleibt fuer den Aufrufer.
    if (erste.status !== 401 || !wiederholbar(eingabe, init)) return erste;
    const text = await erste.clone().text().catch(() => '');
    if (!istAusDerZukunft(text)) return erste;
    await erste.body?.cancel();
    await warte(WARTEN_MS);
    return grund(eingabe, init);
  };
}
