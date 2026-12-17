import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #920 (Wahl Nico am 2026-10-12): in der Einrichtung faengt das Dokument
   vergroessert an, der Vertrag hat die Lupe, ein Mieterhoehungsschreiben steht
   links statt des Vertrags, und „Mit anderem Dokument zusammenfügen“ ist ein
   Knopf mit einem Satz, was danach passiert.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Vergroessert als Vorgabe (Notiz 8)", () => {
  const b = lies("../blattpruefer.tsx");
  it("eine eigene Wahl gilt vor der Vorgabe der Seite", () => {
    expect(b).toContain('fokusGewuenscht = w === "an" ? true : w === "aus" ? false : null;');
    expect(b).toContain("return fokusGewuenscht ?? vorgabeDa > 0;");
    expect(b).toContain("export function useFokusVorgabe(an: boolean)");
  });
  it("beide Pruefseiten der Einrichtung setzen die Vorgabe", () => {
    expect(lies("../pruefbildschirm.tsx")).toContain("useFokusVorgabe(einrichtung);");
    expect(lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx")).toContain("useFokusVorgabe(true);");
  });
});

describe("Lupe und Schreiben links (Notizen 27 und 15)", () => {
  const p = lies("../pruefbildschirm.tsx");
  it("das Blatt des Vertrags hat die Lupe", () => {
    expect(p).toMatch(/onNeuLaden=\{neuLaden\}\s*\/\* Die Lupe wie an der Rechnung[^*]*\*\/\s*lupe/);
  });
  it("ein Schreiben steht links statt des Vertrags, mit dem Weg zurueck", () => {
    expect(p).toContain("{schreibenLinks ? (");
    expect(p).toContain("Zurück zum Vertrag");
    expect(p).toContain('dokument="des Schreibens"');
    expect(p).toContain("onSchreibenAnsehen={schreibenAnsehen}");
  });
  it("„Schreiben ansehen“ ist ein Knopf und schaltet die linke Spalte", () => {
    const v = lies("../vertragsanpassungen.tsx");
    expect(v).toContain('<Knopf art="sekundaer" groesse="klein" className="mt-a3" onClick={links.umschalten} aria-pressed={links.gezeigt}>');
    expect(v).toContain('{links.gezeigt ? "Vertrag ansehen" : "Schreiben ansehen"}');
  });
});

describe("Zusammenfuegen (Notiz 18)", () => {
  const d = lies("../dokumente-verbinden.tsx");
  it("ein Knopf, und der Satz sagt, was danach passiert und wie es zurueckgeht", () => {
    expect(d).toContain('<Knopf art="sekundaer" groesse="klein" onClick={oeffnen} disabled={laeuft}>');
    expect(d).toContain("Beide werden ein Dokument, dieses steht vorne, und es wird neu gelesen.");
    expect(d).toContain("„Dateien dieses Dokuments“");
  });
});
