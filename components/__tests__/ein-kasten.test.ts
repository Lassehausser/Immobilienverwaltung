import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Rueckmeldung des Projektinhabers vom 2026-10-06: "drei Fehlermeldungen auf
   einmal, das ist zu viel fuer einen User". Auf den Pruefbildschirmen von
   Vertrag und Abrechnung steht ueber den Angaben EIN Kasten; der Zweifel an
   der Art, die Gruende der Pruefseite (ADR 0297) und beim Vertrag der
   fehlende Anfang sind Punkte seiner Liste.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const vertrag = lies("../pruefbildschirm.tsx");
const abrechnung = lies("../abrechnungspruefung.tsx");

describe("Ein Kasten ueber den Angaben", () => {
  it("kein eigener Kasten mehr fuer die Gruende der Pruefseite", () => {
    expect(vertrag).not.toContain('titel="Warum Sie hier alles sehen"');
    expect(abrechnung).not.toContain('titel="Warum Sie hier alles sehen"');
  });

  it("der Zweifel an der Art steht als eigener Kasten nur noch bei den Rueckfragen", () => {
    expect(vertrag).toContain('{!vorschlag.ist_mietvertrag && ansicht === "fragen" ? (');
    expect(abrechnung).toContain("{!vorschlag.ist_eigene_abrechnung && fragenZeigen && rueckfragen ? (");
  });

  it("der fehlende Vertragsanfang ist ein Punkt der Liste", () => {
    expect(vertrag).not.toContain('titel="Der Vertragsanfang fehlt"');
    expect(vertrag).toContain("const alleGruende = [");
  });

  it("die Gruende stehen als Liste im Stand-Kasten", () => {
    /* Seit #874 kann ein Punkt der Liste ein Satz sein, der zum Feld
       springt; er bleibt ein Punkt derselben Liste im selben Kasten. */
    expect(abrechnung).toMatch(/standgruende\.map\(\(g, i\) => \{[\s\S]*?<li key=\{i\}>/);
    expect(vertrag).toMatch(/alleGruende\.map\(\(g, k\) => \{[\s\S]*?<li key=\{k\}>/);
  });
});
