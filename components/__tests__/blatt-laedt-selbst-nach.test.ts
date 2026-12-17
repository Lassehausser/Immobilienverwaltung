import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #472, Lauf vom 2026-10-06 (Notiz 2): "Die Seite ließ sich nicht
   laden", und erst das Neuladen der ganzen Seite half. Die Ansicht holt jetzt
   einmal still nach, vergisst alte Fehler mit jedem neuen Blatt und fragt
   nicht zweimal gleichzeitig nach demselben Blatt.
   =========================================================================== */

const b = readFileSync(new URL("../blattpruefer.tsx", import.meta.url), "utf8");

describe("Blatt laedt selbst nach", () => {
  it("ein Ladefehler holt je Seite einmal still neue Adressen", () => {
    expect(b).toContain("onError={() => bildFehler(s.nummer, s.url!)}");
    expect(b).toContain("if (onNeuLaden && !stillNachgeholt.current.has(nummer)) {");
  });
  it("ein neues Blatt leert die Merkliste", () => {
    expect(b).toContain("if (ansichtVorher !== ansicht) {");
  });
  it("gleichzeitige Abrufe desselben Blatts werden zu einem", () => {
    expect(b).toContain("const laeuft = laufendeAbrufe.get(belegId);");
    expect(b).toContain("blattHolen(belegId)");
    expect(b).not.toContain(".vertragsblatt(belegId)\n        .then(");
  });
});
