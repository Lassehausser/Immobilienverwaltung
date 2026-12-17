import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Issue #1196, Teil Kostenliste: Zeilen, die im Brief eine sind, stehen in
   der Kostenliste als eine, mit der Summe vom Server; eine Wahl gilt fuer
   alle ihre Zeilen. */
const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Gruppen in der Kostenliste (#1196)", () => {
  const t = lies("../positionstabelle.tsx");
  it("eine Zeile je Gruppe, an der Stelle der ersten, nicht im Ausschnitt am Hindernis", () => {
    expect(t).toContain("const sichtbar = nurZeilen ? abrechnung.positionen : abrechnung.positionen.filter((p) => !p.gruppe || p.gruppe.erste === p.id);");
    expect(t).toContain("{sichtbar.map((p) => {");
  });
  it("die Summe vom Server, nicht selbst addiert", () => {
    expect(t).toContain("{betrag(gruppe ? gruppe.summe_cent : p.betrag_cent)}");
  });
  it("eine Wahl gilt fuer alle Zeilen der Gruppe", () => {
    expect(t).toContain("const aendere = (a: Positionsaenderung) => onAendern(p, a, gruppe ? gruppe.ids : undefined);");
    for (const seite of ["../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx"]) {
      expect(lies(seite)).toContain("for (const pid of (ids ?? []).slice(1)) neu = await api().abrechnungPositionAendern(id, pid, aenderung);");
    }
  });
});
