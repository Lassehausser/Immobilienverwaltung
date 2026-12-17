import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { paketAus } from "../anbindung/typen";

/* ===========================================================================
   Das Messdienstpaket kommt typisiert an und hat seinen Bildschirm.

   ADR 0179, Issue #267: die Belegliste traegt die Extraktion ungetypt;
   `paketAus()` erkennt das Paket an `form` und sonst nichts. Der
   Bildschirm uebernimmt die Heizungsart nie still.
   =========================================================================== */

describe("paketAus", () => {
  it("erkennt das Paket an seiner Form", () => {
    const p = paketAus({ form: "messdienstabrechnung", istMessdienstabrechnung: true, proben: [], befunde: [], konfidenz: 0.8 });
    expect(p?.form).toBe("messdienstabrechnung");
  });

  it("gibt fuer alles andere null", () => {
    expect(paketAus(null)).toBeNull();
    expect(paketAus(undefined)).toBeNull();
    expect(paketAus("messdienstabrechnung")).toBeNull();
    expect(paketAus({ form: "rechnung" })).toBeNull();
    expect(paketAus({ form: "mietvertrag", felder: {} })).toBeNull();
  });
});

describe("Der Pruefbildschirm des Pakets", () => {
  const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
  const SEITE = lies("../(anwendung)/dokumente/[id]/page.tsx");
  const BILDSCHIRM = lies("../../components/paketpruefung.tsx");

  it("steht auf der Dokumentseite, nur wenn ein Paket da ist", () => {
    expect(SEITE).toContain("{beleg?.paket ? (");
    expect(SEITE).toContain("<Paketpruefung");
  });

  it("uebernimmt die Heizungsart nur auf Bestaetigung, und nie bei Widerspruch", () => {
    expect(BILDSCHIRM).toContain("Nicht übernehmen");
    expect(BILDSCHIRM).toContain("objekt.heizungsart === null ? (");
    /* Der Schreibweg steht genau einmal, im Zweig der Bestaetigung. */
    expect(BILDSCHIRM.match(/objektSpeichern\(/g)).toHaveLength(1);
    expect(BILDSCHIRM).toContain("geändert\n            wird hier nichts");
  });
});
