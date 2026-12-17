import type { Beleg } from "@/app/anbindung";

/* ===========================================================================
   Ein Duplikat an der Zeile der Dokumentliste (#1037, Notiz 26).

   Der Server kennt es schon in der Liste, als `dieselbe_datei` (Issue #436)
   oder `doppelverdacht`. Bis zum 2026-10-13 sah man es erst nach dem
   Oeffnen. Dieselbe Bedingung wie die Hinweise auf der Rechnungsseite:
   solange das Dokument nicht geprueft ist. Welches Dokument die Angabe
   traegt, entscheidet der Server; seit ADR 0365 (#1100) jedes unbestaetigte
   Exemplar, nicht mehr nur das spaetere. Die Oberflaeche leitet hier nichts
   ab, sie liest nur.

   Das Wort (ADR 0365, Punkt 1; ADR 0367, Folgen, von Nico abgenommen):
   "Duplikat" bei derselben Datei im selben Objekt (Grund `hochgeladen`),
   "Ist das ein Duplikat?" bei derselben Datei aus einem anderen Objekt
   (Grund `uebernommen`), weil eine je Objekt hochgeladene Rechnung nach
   ADR 0130 ("Viertens") kein Duplikat sein muss, und "vermutlich Duplikat"
   beim Doppelverdacht. Traegt ein Dokument `uebernommen` und einen
   Verdacht, gilt "vermutlich Duplikat" (Nico am 2026-10-14).

   Die Marke fuehrt auf die Duplikat-Seite (ADR 0367, Punkt 1; `Doppelmarke`
   in app/(anwendung)/dokumente/page.tsx). Welcher Fall dort gilt, folgt
   demselben Vorrang (`duplikatfall` in components/duplikat.ts).
   =========================================================================== */

type Zeile = Pick<Beleg, "vom_nutzer_geprueft" | "dieselbe_datei" | "doppelverdacht">;

export function vermutlichDoppelt(b: Zeile): boolean {
  return !b.vom_nutzer_geprueft && (Boolean(b.dieselbe_datei) || Boolean(b.doppelverdacht));
}

/** Der Text der Marke, oder null ohne Marke. */
export function doppelmarkeText(b: Zeile): "Duplikat" | "Ist das ein Duplikat?" | "vermutlich Duplikat" | null {
  if (!vermutlichDoppelt(b)) return null;
  if (b.dieselbe_datei?.grund === "hochgeladen") return "Duplikat";
  /* Der Verdacht im eigenen Objekt geht der Datei aus einem anderen vor: er
     ist fuer die Abrechnung das groessere Risiko (Nico am 2026-10-14). */
  if (b.doppelverdacht) return "vermutlich Duplikat";
  return "Ist das ein Duplikat?";
}
