import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #1395, ADR 0416 Punkt 5: die Pruefseite schickt mit jeder Uebernahme die
   Haeuser mit, die sie beim Laden kannte, und setzt die Liste nach einer
   Uebernahme nicht neu. Sonst fragte der zweite Vertrag eines eben
   angelegten Hauses wieder nach dem zweiten Gebaeude.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const karte = lies("../pruefbildschirm.tsx");
const einrichtung = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
const dokument = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");

describe("Bekannte Häuser bei der Übernahme (#1395)", () => {
  it("die Eingabe trägt bekannte_objekte, wenn die Seite sie kennt", () => {
    expect(lies("../../app/anbindung/typen.ts")).toContain("bekannte_objekte?: Kennung[] | null;");
    expect(karte).toContain("return bekannteObjekte ? { ...mitAngaben, bekannte_objekte: bekannteObjekte } : mitAngaben;");
    expect(karte).toContain("bekannteObjekte={bekannteObjekte}");
  });

  it("die Einrichtung hält die Liste beim ersten Laden fest, nicht nach einer Übernahme", () => {
    expect(einrichtung).toContain("setBekannteObjekte((b) => b ?? os.map((o) => o.id));");
    expect(einrichtung).toContain("bekannteObjekte={bekannteObjekte}");
    /* Nach der Uebernahme waechst nur `objekte`, nicht die Liste. */
    const nach = einrichtung.slice(einrichtung.indexOf("async function nachUebernahme"));
    expect(nach.slice(0, 1500)).not.toContain("setBekannteObjekte");
  });

  it("die Dokumentseite bindet die Liste an das Dokument", () => {
    expect(dokument).toContain("setBekannteObjekte((x) => (x?.id === id ? x : { id, liste: objekte.map((o) => o.id) }));");
    expect(dokument).toContain("bekannteObjekte={bekannteObjekte?.id === id ? bekannteObjekte.liste : null}");
  });
});
