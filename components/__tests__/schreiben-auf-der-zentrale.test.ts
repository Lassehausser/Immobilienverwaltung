import { describe, expect, it } from "vitest";
import { aufgabenBilden } from "@/components/start-uebersicht";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   Issue #906: Mieterhoehungsschreiben, die eine Entscheidung brauchen,
   stehen nicht mehr in der Einrichtung, sondern danach als Aufgabe auf der
   Zentrale.
   =========================================================================== */

const objekte = [] as Objekt[];

describe("Offene Schreiben auf der Zentrale (Issue #906)", () => {
  const bilden = (schreiben: Parameters<typeof aufgabenBilden>[0]["schreiben"]) => aufgabenBilden({
    objekte, belege: [], abrechnungen: [], zustimmungen: [], schreiben, fristen: {}, lueckenZahl: 0,
    onLuecken: () => undefined, onErstesMv: () => undefined,
  }).aufgaben.filter((a) => a.schluessel === "schreiben");
  const s = (id: string) => ({
    beleg_id: id, archiv: false as const, grund: "kein_mietverhaeltnis" as never, grund_text: "",
    satz: "Ändert ab dem 01.01.2010 die Miete in der Einheit „Erdgeschoss“.", objekt_id: "o1", mietverhaeltnis_id: null, vertrag_id: null,
  });

  it("eines mit seinem Satz und dem Weg zum Dokument", () => {
    const [a] = bilden([s("s1")]);
    expect(a.titel).toBe("Ein Schreiben braucht Ihre Entscheidung");
    expect(a.text).toBe("Ändert ab dem 01.01.2010 die Miete in der Einheit „Erdgeschoss“.");
    expect(a.href).toBe("/dokumente/s1");
  });
  it("mehrere gezaehlt, mit dem Weg zur Liste", () => {
    const [a] = bilden([s("s1"), s("s2"), s("s3")]);
    expect(a.titel).toBe("3 Schreiben brauchen Ihre Entscheidung");
    expect(a.text).toContain("Dazu 2 weitere.");
    /* Seit dem 2026-10-30 vorgefiltert auf die Art (Nico: „immer genau da landen“). */
    expect(a.href).toBe("/dokumente?art=mietanpassung");
  });
  it("ohne keine Aufgabe", () => {
    expect(bilden([])).toHaveLength(0);
  });
});
