import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   „Für alle: vollständig gezahlt“ im Schritt Prüfen (components/hinderniswege.tsx,
   `AlleGezahlt`). Nach dem Speichern laedt der Knopf die Pruefung neu. Bis
   zum 2026-10-14 stand `await onErledigt()` ungefangen im `finally`, und der
   Knopf ruft `void alle()`: scheiterte das Neuladen, blieb die Ablehnung
   unbehandelt, und auf dem Bildschirm stand kein Satz.
   =========================================================================== */

const wege = readFileSync(new URL("../hinderniswege.tsx", import.meta.url), "utf8");
const anfang = wege.indexOf("function AlleGezahlt(");
const ende = wege.indexOf("function Weg(", anfang);
const block = wege.slice(anfang, ende);

describe("AlleGezahlt: das Neuladen ist gefangen", () => {
  it("der Block ist gefunden", () => {
    expect(anfang).toBeGreaterThan(-1);
    expect(ende).toBeGreaterThan(anfang);
  });

  it("onErledigt steht in einem eigenen try, nicht nackt im finally", () => {
    const fin = block.indexOf("} finally {");
    expect(fin).toBeGreaterThan(-1);
    const nachFinally = block.slice(fin);
    const versuch = nachFinally.indexOf("try {");
    const aufruf = nachFinally.indexOf("await onErledigt();");
    expect(versuch).toBeGreaterThan(-1);
    expect(aufruf).toBeGreaterThan(versuch);
    expect(nachFinally.indexOf("} catch {", aufruf)).toBeGreaterThan(aufruf);
  });

  it("ein Fehler beim Neuladen bekommt einen Satz, ein Speicherfehler geht vor", () => {
    expect(block).toContain("setFehler((f) => f ?? \"Gespeichert, aber die Prüfung ließ sich danach nicht neu laden. Laden Sie die Seite neu.\");");
  });

  it("der Satz steht sichtbar am Knopf", () => {
    expect(block).toContain('{fehler ? <p role="alert" className="basis-full text-klein text-red">{fehler}</p> : null}');
  });
});
