/* Das Haus auf der Objektkarte.

   Es ist Schmuck, aber nicht nur: die Fenster tragen den Zustand des Objekts
   in derselben Farbe wie die Statusmarke daneben. Rot heisst offen, gruen
   heisst erledigt - die Festlegung des Projektinhabers vom 2026-09-10, hier
   ein zweites Mal sichtbar gemacht.

   **Die Farbe allein sagt nichts.** Wer sie nicht unterscheiden kann, liest
   die Statusmarke; das Haus traegt `aria-hidden` und taucht in keiner
   Vorlesereihenfolge auf. Es ist Beiwerk zu einer Aussage, die daneben in
   Worten steht - nie ihr Ersatz.

   Strichstaerke: die Icons in `icons.tsx` liegen bei 1,5px auf 20px, also
   0,075 der Kantenlaenge. Das Haus ist mehr als doppelt so gross; derselbe
   Faktor gaebe einen Klotz. 2px auf 48px sind 0,042 - optisch dieselbe
   Leichtigkeit bei groesserer Flaeche.

   Bewegung: die Fenster gehen nacheinander an, nicht alle zugleich. Der Takt
   ist `--auftritt-takt`, dieselbe Groesse wie beim Auftritt einer Seite. Beim
   Zeigen auf die Karte wird das Licht waermer. Kein Federn, keine Bewegung
   der Umrisse - das Haus steht still, nur das Licht arbeitet.

   Wer Bewegung abgestellt hat, bekommt das fertige Bild: der globale Block in
   `globals.css` setzt jede Animationsdauer auf 0,01ms, und alle Zustaende
   hier enden bei voller Deckkraft. Es gibt nichts, was dann unsichtbar
   bliebe. */

type Zustand = "fehler" | "erfolg";

export function Haus({
  zustand,
  groesse = 48,
  className = "",
}: {
  zustand: Zustand;
  groesse?: number;
  className?: string;
}) {
  /* Die Lichtfarbe kommt aus denselben Variablen wie die Statusmarke, damit
     Hell- und Dunkelmodus ohne zweite Pflegestelle mitlaufen. */
  const licht = zustand === "erfolg" ? "var(--color-green)" : "var(--color-red)";

  return (
    <svg
      width={groesse}
      height={groesse}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`haus ${className}`}
      style={{ ["--haus-licht" as string]: licht }}
      aria-hidden="true"
      focusable="false"
    >
      {/* Dach. Ein Strich von Traufe zu First zu Traufe - kein geschlossenes
          Dreieck, damit die Linie wie gezeichnet wirkt und nicht wie ein
          gefuelltes Zeichen. */}
      <path className="haus-umriss" d="M6 22 24 8l18 14" />

      {/* Wand. Sitzt unter der Traufe und laesst das Dach ueberstehen. */}
      <path className="haus-umriss" d="M10 21v19h28V21" />

      {/* Schornstein, rechts der Mitte, damit das Bild nicht symmetrisch
          erstarrt. */}
      <path className="haus-umriss" d="M32 13.5V9h4v7.6" />

      {/* Tuer. Sie bleibt Umriss und bekommt kein Licht: sonst konkurriert
          sie mit den Fenstern um denselben Blick. */}
      <path className="haus-umriss" d="M20.5 40v-9h7v9" />

      {/* Die drei Fenster. Sie sind gefuellt statt gestrichelt, weil Licht
          eine Flaeche ist und keine Kontur. Die Reihenfolge im Markup ist die
          Reihenfolge des Angehens - links oben, rechts oben, dann das
          Dachfenster. */}
      <rect className="haus-fenster haus-fenster-1" x="14" y="25" width="6" height="6" rx="1" />
      <rect className="haus-fenster haus-fenster-2" x="28" y="25" width="6" height="6" rx="1" />
      <rect className="haus-fenster haus-fenster-3" x="21" y="15.5" width="6" height="5" rx="1" />
    </svg>
  );
}
