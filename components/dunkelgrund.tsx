/* ===========================================================================
   Der Hintergrund der dunklen Darstellung (Entwurf 2026-09-29).

   Nachgebaut aus der Vorlage "Elegant Dark Pattern": oben links ein
   Lichthof aus dunklem Grau, darin fuenf schraege, verblassende Streifen
   in hellem Marineblau. Das Punktraster der Vorlage ist weggelassen.
   Steht fest im Fenster hinter allem und faengt keinen Klick ab.

   Seit dem 2026-09-29 in beiden Darstellungen, mit umgekehrten Farben: im
   Dunkeln ein grauer Hof auf Schwarz mit hellen Streifen, am Tag ein
   blaugrauer Hof auf hellem Grund mit dunklen Marineblau-Streifen. Die
   Werte stehen als `--schein-*` in globals.css. Die Rauschtextur der Vorlage lud
   ein Bild von cdn.21st.dev - sie ist weggelassen, damit die Anwendung
   keine Datei von einem fremden Server holt. Der Ton der Streifen steht
   als `--dunkelgrund-streifen` in globals.css.
   =========================================================================== */

import { Bewegungswaechter } from "./bewegungswaechter";

const STREIFEN = [
  "linear-gradient(90deg, rgba(0,0,0,0) 0%, rgb(0,0,0) 20%, rgba(0,0,0,0) 36%, rgb(0,0,0) 55%, rgba(0,0,0,0.13) 67%, rgb(0,0,0) 78%, rgba(0,0,0,0) 97%)",
  "linear-gradient(90deg, rgba(0,0,0,0) 11%, rgb(0,0,0) 25%, rgba(0,0,0,0.55) 41%, rgba(0,0,0,0.13) 67%, rgb(0,0,0) 78%, rgba(0,0,0,0) 97%)",
  "linear-gradient(90deg, rgba(0,0,0,0) 9%, rgb(0,0,0) 20%, rgba(0,0,0,0.55) 28%, rgba(0,0,0,0.424) 40%, rgb(0,0,0) 48%, rgba(0,0,0,0.267) 54%, rgba(0,0,0,0.13) 78%, rgb(0,0,0) 88%, rgba(0,0,0,0) 97%)",
  "linear-gradient(90deg, rgba(0,0,0,0) 0%, rgb(0,0,0) 17%, rgba(0,0,0,0.55) 26%, rgb(0,0,0) 35%, rgba(0,0,0,0) 47%, rgba(0,0,0,0.13) 69%, rgb(0,0,0) 79%, rgba(0,0,0,0) 97%)",
  "linear-gradient(90deg, rgba(0,0,0,0) 0%, rgb(0,0,0) 20%, rgba(0,0,0,0.55) 27%, rgb(0,0,0) 42%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.13) 67%, rgb(0,0,0) 74%, rgb(0,0,0) 82%, rgba(0,0,0,0.47) 88%, rgba(0,0,0,0) 97%)",
];

/* Seit dem 2026-09-30 bewegt sich das Licht, wie Licht unter Wasser: jeder
   Streifen pendelt mit eigener Dauer und eigenem Versatz, damit sie nie im
   Gleichschritt laufen. Dauern in Sekunden; die Bewegung steht als
   `.schein-streifen` und `.schein-fleck` in globals.css. Der Hof und seine
   Maske stehen still, damit der Rand des Scheins sich nicht bewegt. */
const TAKT = [
  { dauer: 17, versatz: 0 },
  { dauer: 23, versatz: -6 },
  { dauer: 19, versatz: -11 },
  { dauer: 29, versatz: -3 },
  { dauer: 21, versatz: -15 },
];

/* Vier Lichtflecken, die durch den Hof treiben. Sie liegen unter derselben
   Maske wie die Streifen und laufen deshalb zum Rand hin von selbst aus. */
const FLECKEN = [
  { links: "-5vw", oben: "-5vh", dauer: 26, versatz: 0, farbe: "var(--schein-fleck-1)" },
  { links: "15vw", oben: "10vh", dauer: 34, versatz: -17, farbe: "var(--schein-fleck-2)" },
  { links: "30vw", oben: "-10vh", dauer: 31, versatz: -9, farbe: "var(--schein-fleck-3)", deckkraft: "var(--schein-fleck-farbig-deckkraft)" },
  { links: "0vw", oben: "25vh", dauer: 38, versatz: -24, farbe: "var(--schein-fleck-4)", deckkraft: "var(--schein-fleck-farbig-deckkraft)" },
];

export function Dunkelgrund() {
  return (
    <div aria-hidden="true" className="dunkelgrund fixed inset-0 -z-10 pointer-events-none overflow-hidden"
      style={{ background: "var(--schein-ende)" }}>
      <Bewegungswaechter />
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(100% 100% at 0% 0%, var(--schein-hof) 0%, var(--schein-ende) 100%)",
          mask: "radial-gradient(125% 100% at 0% 0%, rgb(0, 0, 0) 0%, rgba(0, 0, 0, 0.224) 88.2883%, rgba(0, 0, 0, 0) 100%)",
        }}
      >
        {FLECKEN.map((fleck) => (
          <div
            key={fleck.links}
            className="schein-fleck absolute rounded-full"
            style={{
              left: fleck.links,
              top: fleck.oben,
              width: "45vw",
              height: "35vh",
              opacity: fleck.deckkraft ?? "var(--schein-fleck-deckkraft)",
              background: `radial-gradient(closest-side, ${fleck.farbe} 0%, transparent 100%)`,
              animationDuration: `${fleck.dauer}s`,
              animationDelay: `${fleck.versatz}s`,
            }}
          />
        ))}
        {/* Die Grunddeckkraft sitzt an einer Huelle, damit die Bewegung die
            Deckkraft selbst atmen lassen kann statt ueber `filter`. Ein
            animierter Filter wird in jedem Bild neu gemalt, eine animierte
            Deckkraft nur neu zusammengesetzt (2026-10-05). */}
        {STREIFEN.map((maske, i) => (
          <div key={maske} className="absolute inset-0" style={{ opacity: "var(--schein-streifen-deckkraft)" }}>
            <div
              className="schein-streifen absolute inset-0"
              style={{
                background: "linear-gradient(var(--dunkelgrund-streifen) 0%, transparent 100%)",
                mask: maske,
                transform: "skewX(45deg)",
                animationDuration: `${TAKT[i].dauer}s`,
                animationDelay: `${TAKT[i].versatz}s`,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
