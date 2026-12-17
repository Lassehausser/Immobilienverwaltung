"use client";

import { Textknopf } from "./knopf";

/* ===========================================================================
   Von einer fehlenden Pflichtangabe im Stand-Kasten zu ihrem Feld, auf
   derselben Seite (Rueckmeldung Nico, 2026-10-07: „Da sollte ein klickbares
   Wort drin sein, das dorthin springt, wo man etwas ausfüllen muss“).

   Der Kasten nennt, was fehlt; jedes Wort darin ist ein Knopf. Der Klick
   rollt das Feld in die Mitte des Fensters und setzt den Cursor hinein. Ist
   dort kein Feld, nur eine fertige Zeile, wird nur gerollt.

   Das Ziel ist ein CSS-Selektor, den die Karte selbst kennt, mit der Kennung
   des Dokuments darin: in der Einrichtung stehen mehrere Karten
   untereinander, und der Sprung soll in seiner eigenen landen.
   =========================================================================== */

/* `stelle` (#935, Notizen 12 und 18): der Schluessel des Rahmens auf dem
   Blatt, an dem die Angabe steht oder stehen sollte - die Einheit an der
   Lage, das Objekt an der Anschrift. Faehrt man ueber das Wort, leuchtet sie,
   wie an einer Zeile der Pruefseite. */
export type Sprungziel = { kurz: string; ziel: string; stelle?: string | null };

export function springe(ziel: string) {
  const bereich = document.querySelector<HTMLElement>(ziel);
  if (!bereich) return;
  /* Wer weniger Bewegung eingestellt hat, wird ohne Gleiten hingesetzt. */
  const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  bereich.scrollIntoView({ behavior: ruhig ? "auto" : "smooth", block: "center" });
  const feld = bereich.matches("input, select, textarea")
    ? bereich
    : bereich.querySelector<HTMLElement>("input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)");
  feld?.focus({ preventScroll: true });
}

/* Die Namen dessen, was fehlt, als Knoepfe, mit Komma dazwischen - so, wie
   sie vorher als Text in der Ueberschrift standen.

   Seit dem 2026-10-10 unterstrichen, auch ohne Zeiger darauf (#935, Notiz
   12): vorher war das Wort nur an der Farbe als Verweis zu erkennen. Die
   Linie sitzt an einem inneren `span`, weil `Textknopf` sie sonst mit
   `no-underline` wegnimmt.

   `min-h-0!` mit Ausrufezeichen (Nico, 2026-10-27: „Das Ausrufezeichen ist
   nicht auf der gleichen Höhe wie der Satz“): ohne verlor `min-h-0` gegen
   die 44 px von `Textknopf`, der Knopf zog die Zeile der Überschrift auf
   44 px, und die Schrift sass unten, das Zeichen im Kasten oben. `onStelle` waehlt beim Darueberfahren und beim
   Fokus die Stelle auf dem Blatt und beim Verlassen keine; der Klick springt
   wie bisher zum Feld. */
export function Sprungliste({ fehlt, onStelle }: { fehlt: readonly Sprungziel[]; onStelle?: (schluessel: string | null) => void }) {
  return (
    <>
      {fehlt.map((f, i) => {
        const stelle = f.stelle && onStelle ? f.stelle : null;
        return (
          <span key={f.ziel}>
            {i > 0 ? ", " : ""}
            <Textknopf
              onClick={() => springe(f.ziel)}
              onMouseEnter={stelle ? () => onStelle!(stelle) : undefined}
              onFocus={stelle ? () => onStelle!(stelle) : undefined}
              onMouseLeave={stelle ? () => onStelle!(null) : undefined}
              onBlur={stelle ? () => onStelle!(null) : undefined}
              kompakt
              className="font-medium"
            >
              <span className="underline decoration-1 underline-offset-4">{f.kurz}</span>
            </Textknopf>
          </span>
        );
      })}
    </>
  );
}

/* Ein ganzer Satz im Stand-Kasten als Sprung zu seinem Feld (Issue #874):
   der Server nennt zu einem Grund das Feld, an dem er sich beheben laesst
   (`Rueckfragestand.sprungziele`), heute immer die Zuordnung zum Objekt.
   Unterstrichen wie die Woerter in `Sprungliste`, mit derselben Stelle auf
   dem Blatt beim Darueberfahren. */
export function Satzsprung({
  satz,
  ziel,
  stelle,
  onStelle,
}: {
  satz: string;
  ziel: string;
  stelle?: string | null;
  onStelle?: (schluessel: string | null) => void;
}) {
  const mitStelle = stelle && onStelle ? stelle : null;
  return (
    <Textknopf
      onClick={() => springe(ziel)}
      onMouseEnter={mitStelle ? () => onStelle!(mitStelle) : undefined}
      onFocus={mitStelle ? () => onStelle!(mitStelle) : undefined}
      onMouseLeave={mitStelle ? () => onStelle!(null) : undefined}
      onBlur={mitStelle ? () => onStelle!(null) : undefined}
      className="min-h-0! text-left font-normal"
    >
      <span className="underline decoration-1 underline-offset-4">{satz}</span>
    </Textknopf>
  );
}
