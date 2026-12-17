import { describe, expect, it } from "vitest";
import { aufgabenBilden } from "../start-uebersicht";
import type { OffeneRueckfragen } from "@/app/anbindung";

/* ===========================================================================
   Issue #744 (ADR 0297, Entscheidung 3): ein Dokument, das auf eine Antwort
   wartet, steht auf dem Start wie ein offener Punkt.
   =========================================================================== */

const stand = (weg: "fragen" | "pruefseite" | "ohne_pruefseite") => ({ weg, rueckfragen: [], offen: weg === "fragen" ? 1 : 0, felder: [], gruende: [] });
const bilden = (rueckfragen: OffeneRueckfragen["dokumente"]) => aufgabenBilden({
  objekte: [], belege: [], abrechnungen: [], zustimmungen: [], rueckfragen, fristen: {}, lueckenZahl: 0,
  onLuecken: () => undefined, onErstesMv: () => undefined,
}).aufgaben.filter((a) => a.schluessel === "rueckfragen");

describe("Wartende Dokumente auf dem Start", () => {
  it("ein Punkt mit dem Weg zur Pruefseite der Art", () => {
    const [a] = bilden([{ beleg_id: "v1", art: "mietvertrag", stand: stand("fragen") }]);
    expect(a.titel).toBe("Ein Dokument wartet auf Ihre Antwort");
    expect(a.href).toBe("/einrichtung/upload/mietvertraege/pruefen");
    expect(a.aktion).toBe("Beantworten");
  });
  it("gezaehlt, mit Fragen und Pruefseite getrennt", () => {
    const [a] = bilden([
      { beleg_id: "a1", art: "eigene_abrechnung", stand: stand("fragen") },
      { beleg_id: "v2", art: "mietvertrag", stand: stand("pruefseite") },
    ]);
    expect(a.titel).toBe("2 Dokumente warten auf Ihre Antwort");
    /* Ohne „kurze“ seit dem 2026-10-12 (#922, Notizen 24 und 43). */
    expect(a.text).toBe("1 mit Fragen, 1 zum Prüfen.");
    expect(a.href).toBe("/einrichtung/upload/abrechnung/pruefen");
  });
  it("nichts, wenn keines wartet", () => {
    expect(bilden([])).toEqual([]);
    expect(bilden([{ beleg_id: "v1", art: "mietvertrag", stand: stand("ohne_pruefseite") }])).toEqual([]);
  });
});

describe("Auch waehrend der Einrichtung", () => {
  it("die Zentrale zeigt denselben Punkt unter der Hauptkarte", async () => {
    const { readFileSync } = await import("node:fs");
    const seite = readFileSync(new URL("../../app/(anwendung)/start/page.tsx", import.meta.url), "utf8");
    expect(seite).toContain("const wartet = rueckfrageAufgabe(rueckfragen);");
    expect(seite).toContain("api().offeneRueckfragen()");
  });
});
