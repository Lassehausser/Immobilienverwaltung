import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Nachpruefung von #910/#945 (2026-10-30), Testfall A1: nach einer Rolle im
   Vermieter-Fenster fragt kein weiterer Vertrag mit demselben Namen. Die
   Seite holt alle offenen Vorschlaege neu, und das Fenster geht erst danach
   zu; vorher stand das naechste Fenster mit dem alten Vorschlag sofort da.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const karte = lies("../pruefbildschirm.tsx");
const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");

describe("Eine Rolle gilt für alle Verträge desselben Namens (#910, A1)", () => {
  it("das Fenster wartet auf das Neuladen und geht erst dann zu", () => {
    const block = karte.slice(karte.indexOf("onBeantwortet={async ({ ausgezogen }) => {"), karte.indexOf("onBeantwortet={async ({ ausgezogen }) => {") + 1200);
    const neu = block.indexOf("await (onNamensrolle ?? onNeuLaden)();");
    const zu = block.lastIndexOf("abgleichZu();");
    expect(neu).toBeGreaterThan(-1);
    expect(zu).toBeGreaterThan(neu);
  });

  it("die Prüfseite holt dafür alle offenen Vorschläge neu und wartet auf sie", () => {
    expect(seite).toContain('onNamensrolle={async () => { await vorschlaegeNeuHolen(""); await neuLaden(); }}');
    expect(seite).toContain("function vorschlaegeNeuHolen(ausser: string): Promise<unknown> {");
    expect(seite).toContain("return Promise.allSettled(laufend);");
  });

  it("die Karte reicht die Eigenschaft bis zum Fenster durch", () => {
    expect(karte).toContain("onNamensrolle={onNamensrolle}");
    expect(karte.match(/onNamensrolle\?: \(\) => void \| Promise<void>;/g)?.length).toBe(2);
  });
});
