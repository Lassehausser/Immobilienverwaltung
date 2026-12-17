import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ADR 0473: Zielseiten mit Speichern fuehren nach Erfolg selbst ins
   Rueckziel zurueck, alle ueber denselben Baustein. */
const lies = (p: string) => readFileSync(p, "utf8");

describe("Speichern fuehrt zurueck (ADR 0473)", () => {
  it("der Baustein liest das Rueckziel nur ueber rueckzielAus", () => {
    const q = lies("app/nach-speichern.ts");
    expect(q).toContain("rueckzielAus(");
    expect(q).not.toContain("useSearchParams(");
  });
  it.each([
    "app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx",
    "app/(anwendung)/belege/pruefen/page.tsx",
    "app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx",
    "app/(anwendung)/einstellungen/zahlungskonto/page.tsx",
    "app/(anwendung)/einstellungen/konto/page.tsx",
    "app/(anwendung)/objekte/[id]/mietverhaeltnisse/page.tsx",
    "app/(anwendung)/dokumente/[id]/page.tsx",
    "components/rechnungsmaske.tsx",
  ])("%s nimmt den Baustein", (p) => {
    expect(lies(p)).toContain("useNachSpeichern()");
  });
  it("Wassermengen heisst der Knopf nur noch Speichern", () => {
    expect(lies("app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx")).not.toContain("Wassermengen speichern");
  });
});
