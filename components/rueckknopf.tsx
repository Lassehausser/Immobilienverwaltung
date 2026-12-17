"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { gueltigesRueckziel, rueckzielText } from "@/app/rueckziel";
import { Knopf, Verweisknopf } from "./knopf";

/* ===========================================================================
   Der Knopf zurueck nach einem Umweg (ADR 0373, Punkt 2; #1041).

   Sitzt im Rahmen der Anwendung ueber dem Inhalt und erscheint nur, wenn die
   Adresse ein gueltiges Rueckziel traegt (app/rueckziel.ts). So hat jede
   Zielseite ihn, ohne dass jede ihn selbst einbaut. Er steht von Anfang an da
   und nicht erst nach dem Speichern: wer nur nachsieht und nichts aendert,
   will ebenso zurueck.

   Fuehrt das Rueckziel auf die Seite, auf der man schon ist, steht er nicht.
   =========================================================================== */

/** Das Rueckziel, zu dem der Knopf gerade fuehrt, oder null, wenn keiner steht. */
export function useRueckknopfZiel(): string | null {
  const suche = useSearchParams();
  const pfad = usePathname();
  /* Nur `?rueckziel=`: `?zurueck=abschluss` hat auf seinen Seiten schon
     einen eigenen Knopf (useRueckweg, ADR 0174), sonst stuende er doppelt
     (Pruefung zu #1041). */
  const ziel = gueltigesRueckziel(suche.get("rueckziel"));
  return !ziel || ziel.split("?")[0] === pfad ? null : ziel;
}

/* `className` ersetzt den Abstand: unten auf der Dokumentseite steht er in
   der Zeile mit „Weitere“ (ADR 0504, Punkt 7). */
export function Rueckknopf({ className = "mb-a4" }: { className?: string } = {}) {
  const ziel = useRueckknopfZiel();
  const neuerTab = useSearchParams().get("tab") === "neu";
  if (!ziel) return null;
  /* Nur angesehen, in einem neuen Tab (ADR 0504, Punkt 4; #1721): der Knopf
     schliesst den Tab, die Pruefung steht im alten unveraendert da. Laesst
     der Browser das Schliessen nicht zu, fuehrt er dorthin. */
  if (neuerTab) {
    return (
      <div className={className}>
        <Knopf art="sekundaer" groesse="klein" onClick={() => tabSchliessen(ziel)}>
          Zurück zur Prüfung
        </Knopf>
      </div>
    );
  }
  return (
    <div className={className}>
      <Verweisknopf href={ziel} art="sekundaer" groesse="klein">
        {rueckzielText(ziel)}
      </Verweisknopf>
    </div>
  );
}

/** Schliesst den Tab; bleibt er offen, geht es zum Rueckziel. */
function tabSchliessen(ziel: string): void {
  window.close();
  window.setTimeout(() => {
    if (!window.closed) window.location.assign(ziel);
  }, 150);
}
