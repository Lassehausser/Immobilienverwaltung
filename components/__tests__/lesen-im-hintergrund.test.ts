import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Seit #819 (ADR 0310, 0311) liest der Server eine Station nach dem
   Abschicken selbst. Die Oberflaeche stoesst an und fragt den Lesestand ab,
   statt Blatt fuer Blatt zu lesen; ein endgueltig gescheitertes Foto hat
   "Noch einmal lesen".
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const lv = lies("../lesevorgang.tsx");

describe("Gegen den Server nur beobachten", () => {
  it("nach dem Abschicken wird beobachtet, im Nachbau weiter gelesen", () => {
    expect(lv).toContain('if (amServer("uploadLesestand")) beobachte(stufe, belegIds);');
    expect(lv).toContain("else einreihen(stufe, belegIds);");
  });
  it("die Schleife fragt den Lesestand ab und meldet nicht lesbare Fotos", () => {
    expect(lv).toContain("const ls = await api().uploadLesestand();");
    expect(lv).toContain("for (const id of s.nicht_lesbar) {");
  });
  it("keine Rueckfrage beim Schliessen, wenn der Server weiterliest", () => {
    expect(lv).toContain('if (stand.stufe === null || amServer("uploadLesestand")) return;');
  });
  it("die Anbindung kennt den Lesestand", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.uploadLesestand)");
  });
});

describe("Noch einmal lesen", () => {
  it("steht an Vertrag und Abrechnung, wenn das Lesen gescheitert ist", () => {
    expect(lies("../pruefbildschirm.tsx")).toContain("<NochEinmalLesen belegId={beleg.id} onGelesen={onArtGeaendert} />");
    expect(lies("../abrechnungspruefung.tsx")).toContain("<NochEinmalLesen belegId={beleg.id} onGelesen={onArtGeaendert} />");
    expect(lies("../noch-einmal-lesen.tsx")).toContain("await api().belegAuslesen(belegId);");
  });
});
