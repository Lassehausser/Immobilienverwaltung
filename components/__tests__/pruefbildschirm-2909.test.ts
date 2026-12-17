import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #472, Teil 1: kleine Rueckmeldungen aus Lasses Durchlauf vom
   2026-09-29 zum Pruefbildschirm der Vertraege. Die Dateien ziehen React
   herein; geprueft wird an der Quelle.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
const pruef = lies("../pruefbildschirm.tsx");
const blatt = lies("../blattpruefer.tsx");

describe("Punkt 1: nach dem Uebernehmen", () => {
  it("faehrt nicht mehr ans Ende der Liste", () => {
    expect(seite).not.toContain("stand_am_ende.current?.scrollIntoView");
  });
  /* Seit ADR 0333 sanft, bei reduzierter Bewegung ohne. */
  it("steht am Anfang des naechsten offenen Vertrags", () => {
    expect(seite).toContain('document.querySelector("[data-offener-vertrag]")?.scrollIntoView({ block: "start", behavior: ruhig ? "auto" : "smooth" })');
  });
});

describe("Punkt 2, 4 und 7 auf der Karte", () => {
  it("die Ueberschrift behauptet nicht mehr, der Vertrag nenne es nicht", () => {
    expect(pruef).not.toContain('titel="Was der Vertrag nicht nennt"');
    expect(pruef).toContain('<Abschnitt titel="Zuordnung"');
  });
  it("die Wohnflaeche ist eine freiwillige Angabe", () => {
    expect(pruef).toMatch(/beschriftung: "Wohnfläche",[^\n]*optional: true/);
  });
  it("eine Angabe, die nicht uebernommen wird, steht als Text und nicht als gesperrtes Feld", () => {
    const lesezeile = pruef.slice(pruef.indexOf("function Lesezeile"), pruef.indexOf("function Lesezeile") + 400);
    expect(lesezeile).not.toContain("readOnly");
  });
});

describe("Punkt 6: ein Blatt, das nicht laedt", () => {
  it("behauptet kein Formatproblem, wo keines sein muss", () => {
    expect(blatt).not.toContain('"Dieses Bild kann der Browser nicht anzeigen. Die gelesenen Angaben');
    expect(blatt).toContain("Die Seite ließ sich nicht laden.");
  });
  it("laesst sich erneut laden, mit frischen Adressen", () => {
    expect(blatt).toContain("setNichtDarstellbar(new Set());");
    /* Seit Issue #944 nimmt neuLaden dabei auch den alten Fehler weg. */
    expect(blatt).toMatch(/neuLaden: \(\) => \{[^}]*setVersuch\(\(v\) => v \+ 1\);/);
  });
  it("oeffnet die Datei in einem neuen Tab, damit die Seite stehen bleibt", () => {
    expect(blatt).toContain('target="_blank" rel="noopener noreferrer"');
  });
  it("jede Stelle mit einem Blatt reicht das Neuladen weiter", () => {
    for (const datei of ["../pruefbildschirm.tsx", "../abrechnungspruefung.tsx", "../anpassungspruefung.tsx", "../feldabgleich.tsx", "../rechnungsmaske.tsx", "../../app/(anwendung)/dokumente/[id]/page.tsx"]) {
      expect(lies(datei), datei).toContain("onNeuLaden={neuLaden}");
    }
  });
});
