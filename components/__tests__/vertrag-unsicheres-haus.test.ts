import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #729 Punkt 2, ADR 0294: vermutet der Server ein Haus nur
   (`objekt_erkennung` nicht sicher, mit Kandidat) oder nennt er mehrere,
   waehlt die Pruefseite der Vertraege nicht mehr "Ein neues Objekt" vor.
   Vorgewaehlt wird aber auch kein Haus: das Feld steht auf "bitte waehlen".
   =========================================================================== */

const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

describe("Ein nur vermutetes Haus auf der Pruefseite der Vertraege", () => {
  it("nimmt den Kandidaten nur, wenn der Server keines vorschlaegt", () => {
    expect(q).toContain('const vermutet = !vorgeschlagen && erkennung?.antwort === "nicht_sicher" ? erkennung.kandidat : null;');
  });
  it("fragt dann nach einem vorhandenen Objekt, auch bei mehreren", () => {
    expect(q).toContain('|| vermutet || erkennung?.antwort === "mehrere" ? "vorhanden" : "neu")');
  });
  it("waehlt kein Haus vor und zeigt den Satz des Servers an der Wahl", () => {
    expect(q).toContain("const objektId = objektIdGesetzt ?? vorgeschlagen ?? \"\";");
    expect(q).toContain("{vermutet && objektId === \"\" ? (");
    expect(q).toContain("{erkennung?.satz} Ist es dasselbe Objekt, wählen Sie es aus;");
  });
  it("stellt das vermutete Haus an den Anfang der Liste", () => {
    expect(q).toContain("...(objekte ?? []).filter((o) => o.id === vermutet && !mehrereAnAnschrift.some((m) => m.id === o.id)),");
  });
});
