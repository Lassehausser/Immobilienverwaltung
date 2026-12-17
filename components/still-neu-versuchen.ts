/* ===========================================================================
   Einmal still neu versuchen, wenn der Server oder das Netz gescheitert ist.

   Seit dem 2026-10-09 (Issue #944, Lauf vom 2026-10-08, Befund B3): die
   Vorschau eines Dokuments auf dem Pruefbildschirm stand nach einem einzigen
   Serverfehler fest auf "Die Seite ist nicht zu holen", ohne zweiten Versuch
   und ohne Knopf. Die Anbindung wiederholt selbst nur bei 401 und 503
   (app/anbindung/http.ts) - und das bleibt so: ein stiller Neuversuch fuer
   jede Anfrage wuerde auch Schreibanfragen treffen, die dann zweimal anlegen
   koennten. Hier geht es nur um das Holen des Blatts, also ein Lesen.

   Genau **ein** zweiter Versuch. Scheitert auch der, steht der Fehler da, mit
   "Erneut laden" daneben (components/blattpruefer.tsx). Kein Kreislauf: wer
   mehr will, drueckt den Knopf.

   Rein, ohne React und ohne Anbindung, damit es sich ohne Browser pruefen
   laesst. Gewartet wird ueber eine uebergebene Funktion. Ob der Aufrufer noch
   da ist, sagt `abgebrochen`: wird die Seite abgebaut, waehrend der erste
   Abruf laeuft oder gewartet wird, geht der zweite nicht mehr hinaus, und der
   erste Fehler kommt an (der Aufrufer verwirft ihn).
   =========================================================================== */

/* Wie lange vor dem zweiten Versuch gewartet wird. Lang genug, dass ein
   kurzer Aussetzer am Server vorbei ist, kurz genug, dass der Vermieter den
   Fehler gar nicht erst sieht. */
export const STILL_WARTEN_MS = 1500;

/** Ob ein Fehler am Server oder am Netz lag und ein zweiter Versuch helfen kann.
 *
 * Die Codes stammen aus app/anbindung/http.ts: `netz_nicht_erreichbar`, wenn
 * die Anfrage gar nicht ankam, `serverfehler` und `http_5xx` bei einer
 * 5xx-Antwort. Eine Absage mit eigenem Code (nicht gefunden, kein Zugriff)
 * wird beim zweiten Mal nicht anders und wird nicht wiederholt. Ein Fehler
 * ohne Code kam nicht von der Anbindung und gilt als voruebergehend. */
export function istServerfehler(fehler: unknown): boolean {
  const code = typeof fehler === "object" && fehler !== null ? (fehler as { code?: unknown }).code : undefined;
  if (typeof code !== "string") return true;
  return code === "netz_nicht_erreichbar" || code === "serverfehler" || /^http_5\d\d$/.test(code);
}

/** Holt einmal; scheitert das am Server, nach einer kurzen Pause genau noch
 * einmal - ausser der Aufrufer ist inzwischen weg (`abgebrochen`). */
export async function mitEinemStillenVersuch<T>(
  holen: () => Promise<T>,
  warten: (ms: number) => Promise<void>,
  abgebrochen: () => boolean = () => false,
): Promise<T> {
  try {
    return await holen();
  } catch (fehler) {
    if (!istServerfehler(fehler) || abgebrochen()) throw fehler;
    await warten(STILL_WARTEN_MS);
    if (abgebrochen()) throw fehler;
    return holen();
  }
}
