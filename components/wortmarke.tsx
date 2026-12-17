/* Die Wortmarke des Produkts: "TECTUM" unter einer flachen Dachlinie. → ADR 0366
 *
 * **Dieselbe Marke wie auf der Webseite.** Das Wort in gesperrten
 * Grossbuchstaben, darueber eine Dachlinie genau so breit wie das Wort. Wer
 * von der Webseite in die Anwendung kommt, sieht dasselbe Zeichen.
 *
 * **Farben aus der Anwendung, keine eigene Logofarbe.** Das Wort in der
 * Textfarbe, die Dachlinie in `--wortmarke-dach` (globals.css): hell das
 * Streifenblau des Hintergrunds, dunkel Navy.
 *
 * **Die Linie waechst mit dem Wort.** `width="1"` nimmt der Grafik ihre
 * eigene Grundbreite; sonst zoege sie das Raster auf 300px auseinander. Die
 * Breite kommt aus dem Wort darunter, die Hoehe aus dem Seitenverhaeltnis, und
 * `non-scaling-stroke` haelt die Linie bei jeder Groesse gleich stark.
 *
 * Gelesen wird nur das Wort; die Linie ist Schmuck und fuer Vorlesehilfen
 * ausgeblendet. */
export function Wortmarke({ className = "" }: { className?: string }) {
  return (
    <span className={"inline-grid gap-[0.18em] text-text " + className}>
      <svg
        width="1"
        viewBox="0 0 330 46"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block w-full h-auto aspect-[330/46] overflow-visible"
      >
        <path
          d="M4 42 L165 6 L326 42"
          fill="none"
          stroke="var(--wortmarke-dach)"
          strokeWidth={1.6}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="block text-[1.0625rem] font-semibold uppercase leading-none tracking-[0.28em] -mr-[0.28em]">
        Tectum
      </span>
    </span>
  );
}
