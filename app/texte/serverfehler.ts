// Was der Vermieter liest, wenn der Server selbst gescheitert ist.
//
// Der Code `serverfehler` (500, lib/vertrag.ts) traegt bis heute an vielen
// Stellen die rohe Antwort der Datenbank im Satz: am 2026-09-23 stand
// woertlich "Mitvermietetes lesen: Could not find the table
// 'public.mietsache' in the schema cache" auf dem Bildschirm (Issue #348).
// Englisch, mit Tabellennamen, und ohne ein Wort dazu, was der Vermieter tun
// kann.
//
// Der Satz gehoert der Oberflaeche (ADR 0049). Die Anbindung ersetzt ihn
// deshalb an der Grenze, in app/anbindung/http.ts, fuer genau diesen Code und
// fuer eine 5xx-Antwort ohne Code. Alle anderen Codes tragen einen Satz, der
// fuer den Vermieter geschrieben ist, und bleiben unberuehrt. Die rohe
// Ursache geht in die Konsole, fuer den, der den Fehler sucht.
//
// Dass der Server die rohe Antwort gar nicht erst in den Satz schreibt, ist
// die andere Haelfte von Issue #348 und liegt in lib/server/.

// Ohne „neu laden“ seit dem 2026-10-10 (Lasse in #798, Wortlaut Nico): ein
// Satz, der Neuladen verspricht, verspraeche zu viel. Ob ein neuer Versuch
// helfen kann, meldet der Server seit #979 getrennt im Feld `voruebergehend`
// (ADR 0334, Schritt 3); der Satz bleibt derselbe. Gelesen wird es seit dem
// 2026-10-13 mit `wiederholbar()` aus app/anbindung/meldung.ts. Den Knopf
// „Wiederholen“ nimmt der Wert heute nirgends weg: jede Seite mit Ladefehler
// hat sonst keinen Weg (ADR 0334, Punkt 5). Er entscheidet nur ueber den Satz
// der Startseite, bei `false` ohne „gerade“ (#983).
export const SERVERFEHLER_SATZ =
  'Beim Server ist etwas schiefgegangen, nicht bei Ihren Angaben.';

// Wenn keine Antwort kommt, weil die Leitung fehlt (`netz_nicht_erreichbar`).
// Ohne „Bitte später erneut versuchen“ seit dem 2026-10-12 (ADR 0334, Punkt 4:
// kein „Bitte“, ein Satz); den neuen Versuch bietet der Knopf an.
export const NETZ_SATZ = 'Der Server ist gerade nicht erreichbar.';

/** Ob eine Absage die rohe Serverantwort traegt und ersetzt werden muss. */
export function istRoherServerfehler(code: string | undefined, status: number): boolean {
  if (code === 'serverfehler') return true;
  return code === undefined && status >= 500;
}

/**
 * Der Satz einer Absage mit den Maengeln dahinter, wo der Server welche nennt.
 *
 * Seit dem 2026-10-04. Bis dahin zeigten die Seiten der Abrechnung nur
 * `message` - bei `angaben_unvollstaendig` also "Die Angaben sind nicht
 * vollstaendig." und nicht, welche. Die Maengel standen in `maengel` und
 * wurden nirgends gezeigt.
 */
export function absagesatz(e: { message: string; maengel?: string[] }): string {
  return e.maengel && e.maengel.length > 0 ? `${e.message} ${e.maengel.join(" ")}` : e.message;
}
