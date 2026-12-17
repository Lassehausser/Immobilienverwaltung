import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   ADR 0312, Issue #730: eine andere Schreibweise des eigenen Namens aendert
   das Profil nicht. Testlauf vom 2026-10-05, Notiz 2 und Befund B2: "Das bin
   ich" schrieb den Namen vom Blatt ins Profil.

   Seit ADR 0389 (#918, 2026-10-30) aendert das Fenster das Profil gar nicht
   mehr: "Das bin ich oder meine Gesellschaft" ist die Rolle `bin_ich` und
   gilt fuer alle Abrechnungen dieses Absenders.
   =========================================================================== */

const fenster = readFileSync(new URL("../abgleich-absender.tsx", import.meta.url), "utf8");

describe("Das Absender-Fenster", () => {
  it("bietet vorneweg \"Das bin ich oder meine Gesellschaft\", ohne das Profil zu aendern", () => {
    expect(fenster).toContain('{ wert: "bin_ich", titel: "Das bin ich oder meine Gesellschaft", hilfe: "Nur anders geschrieben. Ihr Profil bleibt, wie es ist." }');
    expect(fenster).not.toContain("profilSpeichern");
    expect(fenster).not.toContain("vorschlagAusVermieter");
  });

  it("gilt auf der Karte als geklaert, sobald eine Rolle gespeichert ist", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).toContain("onBeantwortet={async (rolle, archiviert) => {");
    expect(karte).toContain("setAbsenderGeklaert(true);");
  });
});
