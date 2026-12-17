import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Issue #1186: an einer geprueften Rechnung mit mehreren Kostenarten fehlten
   die Lohnkosten in der Tabelle. Jetzt eine Spalte „davon Lohnkosten“, nur
   wo eine Zeile welche traegt oder ihre Kostenart sie ueblich hat. */
const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Lohnkosten in der Tabelle der Kostenarten", () => {
  it("die Spalte nur bei Anlass, nach derselben Regel wie die einzelne Zeile", () => {
    expect(q).toContain("const lohnSpalte = b.positionen.some((p) => p.lohnkosten_cent != null || LOHNKOSTEN_UEBLICH.has(p.kostenart_code));");
    expect(q).toContain('{lohnSpalte ? <th className="py-a2 pl-a3 text-right font-medium">davon Lohnkosten</th> : null}');
  });
  it("der Betrag vom Server, leer ein Gedankenstrich", () => {
    expect(q).toContain('{p.lohnkosten_cent != null ? betragEur(p.lohnkosten_cent) : "—"}');
  });
  it("der Fuss bekommt die leere Zelle dazu", () => {
    expect(q.match(/\{lohnSpalte \? <td \/> : null\}/g)?.length).toBe(2);
  });
});
