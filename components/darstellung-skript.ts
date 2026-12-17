/* ===========================================================================
   Die Darstellung vor dem ersten Bild (ADR 0133).

   Diese Datei traegt kein "use client": app/layout.tsx ist ein
   Server-Baustein und braucht den Text des Skripts als Zeichenkette, nicht
   als Verweis auf einen Client-Baustein. Alles, was im Browser laeuft und
   React kennt, steht in components/darstellung.tsx; beide teilen sich nur
   den Schluessel und die drei Werte hier.

   Das Skript steht inline im <head>, bevor irgendetwas gezeichnet wird.
   Laege es im React-Baum, kaeme es nach dem ersten Bild - und wer dunkel
   arbeitet, saehe bei jedem Laden erst eine weisse Seite.
   =========================================================================== */

/* Was der Vermieter gewaehlt hat. "geraet" heisst: das Betriebssystem
   entscheidet. */
export type Darstellungswahl = "geraet" | "hell" | "dunkel";

/* **Wer nichts gewaehlt hat, bekommt die Darstellung seines Geraets.**

   Vom 2026-09-21 bis zum 2026-10-30 galt hier "dunkel" (ADR 0154: das
   Produkt ist fuer Dunkel entworfen, ADR 0153). Seit ADR 0448 wieder
   "geraet": wer abends dunkel arbeitet, sieht die App dunkel, wer hell
   arbeitet, hell (Lasse in #1326, Notiz 7).

   Eine schon gespeicherte Wahl bleibt (Nico am 2026-10-30): sie steht im
   Speicher und geht der Vorgabe vor, wie bisher. */
export const DARSTELLUNG_VORGABE: Darstellungswahl = "geraet";

export const DARSTELLUNG_SCHLUESSEL = "hausverwaltung.darstellung";

/* Der Name des Ereignisses, mit dem components/darstellung.tsx eine neue
   Wahl bekanntgibt - fuer jeden Baustein, der die Wahl gerade zeigt. */
export const DARSTELLUNG_EREIGNIS = "hausverwaltung:darstellung";

/* **Bewegung im Hintergrund: an oder aus** (Nico 2026-10-05).

   Der Schein hinter der Seite (components/dunkelgrund.tsx) bewegt sich
   unablaessig ueber den ganzen Bildschirm. Beim Teilen des Bildschirms in
   einer Videokonferenz zerreisst genau das das Bild: jeder Punkt aendert
   sich in jedem Bild ein wenig, und die Uebertragung wirft Bilder weg - beim
   Teilenden wie bei den Zuschauern. Wer teilt, stellt die Bewegung vorher
   aus; der Schein bleibt dann stehen, mit denselben Farben.

   Wie die Darstellung gehoert die Wahl zum Geraet, nicht zur Person, und
   wird vor dem ersten Bild an <html data-bewegung> geschrieben. */
export type Bewegungswahl = "an" | "aus";

export const BEWEGUNG_VORGABE: Bewegungswahl = "an";

export const BEWEGUNG_SCHLUESSEL = "hausverwaltung.bewegung";

/* Liest die Wahl, rechnet sie auf "hell" oder "dunkel" um und schreibt sie an
   <html data-darstellung>. Bei "geraet" hoert es ausserdem auf das
   Betriebssystem, damit ein Wechsel am Abend ohne Neuladen ankommt.

   Bewusst schlicht und ohne Abhaengigkeit: kein try/catch um alles, sondern
   nur um den Speicher - ein privates Fenster darf ihn verweigern, und dann
   gilt die Vorgabe. Als Zeichenkette, weil es so in den HTML-Kopf kommt. */
export const DARSTELLUNG_SKRIPT = `(function () {
  var vorgabe = ${JSON.stringify(DARSTELLUNG_VORGABE)};
  var wahl = vorgabe;
  try { wahl = localStorage.getItem(${JSON.stringify(DARSTELLUNG_SCHLUESSEL)}) || vorgabe; } catch (e) {}
  var medien = window.matchMedia("(prefers-color-scheme: dark)");
  function anwenden() {
    var dunkel = wahl === "dunkel" || (wahl === "geraet" && medien.matches);
    document.documentElement.setAttribute("data-darstellung", dunkel ? "dunkel" : "hell");
  }
  anwenden();
  medien.addEventListener("change", function () {
    try { wahl = localStorage.getItem(${JSON.stringify(DARSTELLUNG_SCHLUESSEL)}) || vorgabe; } catch (e) {}
    anwenden();
  });
  var bewegung = ${JSON.stringify(BEWEGUNG_VORGABE)};
  try { bewegung = localStorage.getItem(${JSON.stringify(BEWEGUNG_SCHLUESSEL)}) || bewegung; } catch (e) {}
  document.documentElement.setAttribute("data-bewegung", bewegung === "aus" ? "aus" : "an");
})();`;
