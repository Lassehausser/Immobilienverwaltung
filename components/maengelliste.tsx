"use client";

import { Hinweis } from "./schale";
import { ApiFehler } from "@/app/anbindung";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import { ordneMaengel } from "./maengel-am-feld";

/* ===========================================================================
   Die Absage des Servers, so angezeigt, dass sie etwas sagt.

   **Warum es diesen Baustein gibt.** Der Server schickt bei unvollstaendigen
   Angaben nicht nur einen Satz, sondern eine Liste: `MaengelGefunden` traegt
   `maengel: string[]`, je Mangel ein fertiger deutscher Satz. `ApiFehler` hat
   das Feld, `app/anbindung/http.ts` fuellt es — und bis zum 2026-09-14 hat es
   **keine Seite gelesen**. Auf dem Bildschirm stand nur "Die Angaben sind
   nicht vollstaendig." ohne zu sagen, welche.

   In der Testsitzung vom 2026-09-13 war das einer der Gruende, warum aus einem
   Schritt 73 Minuten wurden: die Absage kam, sie war richtig, und sie half
   nicht.

   Das Muster stand schon im Haus — `components/pruefbildschirm.tsx` zeigt die
   Liste seit ADR 0092. Es wurde nur nicht kopiert. Damit die vier Fangbloecke
   der Einrichtung und der Stammdaten nicht viermal leicht verschieden
   aussehen, steht es jetzt an einer Stelle.
   =========================================================================== */

export function Maengelliste({
  fehler,
  titel,
  className = "",
  stelle,
}: {
  /** Die gefangene Absage. Ein Text reicht, wo es keinen ApiFehler gibt. */
  fehler: ApiFehler | string | null;
  /** Ueberschrift. Sie gewinnt: wer sie setzt, hat mehr Zusammenhang als
      dieser Baustein — etwa welches von drei Haeusern es betrifft. */
  titel?: string;
  className?: string;
  /** Welches Feld der Seite ein Feld des Servers meint (ADR 0334, #983). Wer
      es setzt, zeigt die zugeordneten Maengel rot am Feld; hier stehen dann
      nur die uebrigen, und ohne uebrige steht hier nichts. */
  stelle?: (teile: (string | number)[]) => string | null;
}) {
  if (!fehler) return null;

  const mitFeld = stelle ? maengelMitFeld(fehler) : [];
  const maengel = mitFeld.length > 0
    ? ordneMaengel(mitFeld, stelle!).uebrig
    : fehler instanceof ApiFehler ? (fehler.maengel ?? []) : [];
  if (mitFeld.length > 0 && maengel.length === 0) return null;
  const satz = typeof fehler === "string" ? fehler : fehler.message;

  return (
    <Hinweis
      art="fehler"
      titel={titel ?? (maengel.length > 0 ? "Es fehlt noch etwas" : undefined)}
      className={className}
    >
      {maengel.length > 0 ? (
        <ul className="list-disc pl-a4">
          {maengel.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      ) : (
        satz
      )}
    </Hinweis>
  );
}
