import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #658, Oberflaechenhaelfte: B3 (was entfernt ist, wird nicht mehr
   gelesen, und ein 404 beim Lesen ist kein Problem) und B5 (eine Station
   geht einmal hinaus, nicht zweimal).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("B3: Entferntes wird nicht gelesen", () => {
  const lesen = lies("../lesevorgang.tsx");
  it("die Schlange ueberspringt gemeldete Dokumente", () => {
    expect(lesen).toContain("export function entferntMelden(id: string)");
    expect(lesen).toContain("if (!entfernt.has(id)) {");
  });
  it("ein 404 beim Lesen steht nicht als Problem in der Leiste", () => {
    expect(lesen).toContain('f.code === "beleg_nicht_gefunden"');
  });
  it("jeder Weg zum Entfernen meldet es", () => {
    for (const datei of ["../upload.tsx", "../dokument-entfernen.tsx", "../blatt-entfernen.tsx", "../dokument-dateien.tsx"]) {
      expect(lies(datei), datei).toContain("entferntMelden(");
    }
    expect(lies("../dokument-dateien.tsx")).toContain("a.entfernt.forEach(entferntMelden);");
  });
});

describe("B5: einmal abschicken", () => {
  const upload = lies("../upload.tsx");
  const vertraege = lies("../../app/einrichtung/upload/mietvertraege/page.tsx");
  it("ein zweiter Aufruf waehrend des Abschickens tut nichts", () => {
    expect(upload).toContain("if (schicktRef.current) return false;");
  });
  it("nach geglücktem Abschicken bleibt der Knopf gesperrt, frei wird er nur nach einem Fehler", () => {
    const rumpf = upload.slice(upload.indexOf("async function abschicken("), upload.indexOf("const knopftext"));
    expect(rumpf).toContain("if (!ging) {");
    expect(rumpf.indexOf("setSchickt(false)")).toBeGreaterThan(rumpf.indexOf("if (!ging) {"));
  });
  it("die Vertragsseite sperrt schon vor dem Vermerk davor", () => {
    expect(vertraege).toContain("if (weiterLaeuft.current) return;");
  });
});
