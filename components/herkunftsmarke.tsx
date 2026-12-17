import type { Herkunft } from "./leseguete";

/* Woher eine Angabe kommt, als Marke unter dem Feld. → ADR 0202
 *
 * **Zwei Marken und nicht vier Zustaende.** `klar` heisst: aus dem Vertrag
 * gelesen, sicher genug und dort wiedergefunden. Alles andere, was nicht der
 * Vermieter selbst eingetragen hat, laeuft auf dieselbe Handlung hinaus —
 * ansehen. Ob das Modell unsicher war (`unklar`) oder ob sich gar nicht mehr
 * feststellen laesst, woher der Wert kommt (`unbekannt`), aendert daran
 * nichts, und zwei Woerter fuer dieselbe Handlung sind eines zu viel.
 *
 * **"Pruefen" und nicht "nachsehen".** Wortlaut des Projektinhabers vom
 * 2026-09-24. Seit demselben Tag sagt auch der Pruefbildschirm "prüfen"
 * (`MARKE` in blattpruefer.tsx), dort mit dem Dokument beim Namen: "im
 * Mietvertrag prüfen".
 *
 * **Selbst eingetragen traegt keine Marke.** Wer tippt, weiss, woher es
 * kommt; eine Marke daneben waere eine Auskunft ueber seine eigene Eingabe.
 *
 * **Leere Felder traegt der Aufrufer nicht herein.** Eine Angabe, die es nicht
 * gibt, hat keine Herkunft — und `nicht_gefunden` als "Pruefen" zu zeigen,
 * hiesse jedes freiwillige Feld anzumahnen, das der Vertrag nicht hergibt.
 *
 * Kein Baustein mehr, sondern Art und Text: `Feld` setzt daraus die Marke
 * **und** den Ton seines Rahmens. Rot bleibt dem Fehler vorbehalten.
 */
export function herkunftsmarke(herkunft: Herkunft): { art: "erfolg" | "pruefen"; text: string } | undefined {
  if (herkunft === "selbst") return undefined;
  return herkunft === "klar"
    ? { art: "erfolg", text: "klar gelesen" }
    : { art: "pruefen", text: "Prüfen" };
}
