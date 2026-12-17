import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { STEHT_MS } from "@/components/mitteilung";

/* ADR 0388: Erledigtes meldet eine Mitteilung oben rechts, die von selbst
   wieder geht. */
const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const m = lies("../mitteilung.tsx");

describe("Die Mitteilung (ADR 0388)", () => {
  it("oben rechts, auf schmalen Geraeten ueber die ganze Breite", () => {
    // Seit ADR 0404 zwei Bereiche (hoeflich und sofort) mit derselben Klasse.
    expect(m).toContain('const klasse = "pointer-events-none fixed inset-x-0 top-0 z-[var(--ebene-schwebend)] flex justify-end p-a4";');
    expect(m).toContain('<div className="w-full tablet:w-[26rem]">');
  });
  it("Zeichen, „Tectum · jetzt“, ein Satz, hoechstens ein Knopf, schliessbar", () => {
    expect(m).toContain("Tectum · jetzt");
    expect(m).toContain("knopf?: Mitteilungsknopf");
    expect(m).toContain('aria-label="Mitteilung schließen"');
  });
  it("sechs Sekunden, haelt unter Maus und Fokus", () => {
    expect(STEHT_MS).toBe(6000);
    expect(m).toContain("const halte = () => setHaelt(fokus.current || maus.current);");
    // Seit ADR 0404 bleibt eine rote Mitteilung stehen, wenn die Antwort ausblieb.
    expect(m).toContain("if (haelt || e.bleibt) return;");
  });
  it("ersetzt statt zu stapeln, angesagt ohne Fokuswechsel", () => {
    expect(m).toContain("let aktuell: Eintrag | null = null;");
    expect(m).toContain('role="status"');
    expect(m).toContain('aria-live="polite"');
  });
  it("steht im Wurzel-Layout, also auch in der Einrichtung", () => {
    expect(lies("../../app/layout.tsx")).toContain("<Mitteilungen />");
  });
  it("das Zusammenfassen meldet sich so, Rueckgaengig nimmt sie weg", () => {
    const r = lies("../rechnungsmaske.tsx");
    expect(r).toContain('mitteilen("Positionen zusammengefasst.");');
    expect(r).toContain("mitteilungWeg(); }}");
  });
});

describe("Nachpruefung auf localhost:3000 (2026-10-16)", () => {
  it("das Zeichen gruen wie jede Erfolgsmarke, der Knopf in den Farben des Hauptknopfs", () => {
    /* Seit ADR 0505 mit einer dritten Stufe „wird gespeichert“ davor (#1724). */
    expect(m).toContain('(e.art === "gescheitert" ? "bg-red-08 text-red" : e.art === "laeuft" ? "bg-beige-08 text-text/40" : "bg-green-08 text-green")');
    expect(m).toContain("bg-knopf px-a4 py-a2 text-klein font-semibold text-knopf-text");
    expect(m).not.toContain("bg-navy text-white");
  });
  it("„Rückgängig“ bleibt, auch wenn alles zu einer Position wurde", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain("{bruttoCent !== 0 && ((!einzeln && zusammenfassbar(positionen)) || vorZusammenfassen?.nach === positionen) ? (");
  });
  it("gleiche Saetze zu getrennten Positionen ohne doppelten Schluessel", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain("{getrenntSaetze.map((t, i) => <li key={i}");
  });
});
