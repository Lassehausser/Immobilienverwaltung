import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SCHLUESSEL_HILFE } from "@/lib/katalog";

/* ===========================================================================
   Issue #505, Teil der Oberflaeche: bei Miteigentumsanteilen sagt die
   Belegseite, dass der Betrag aus der Spalte „Ihr Anteil“ gehoert (ADR 0230).
   =========================================================================== */

describe("Der Hinweis zur Spalte „Ihr Anteil“", () => {
  const seite = readFileSync(new URL("../../components/rechnungsmaske.tsx", import.meta.url), "utf8");

  it("der Katalog nennt die Spalte", () => {
    expect(SCHLUESSEL_HILFE.miteigentumsanteile).toContain("„Ihr Anteil“");
  });

  it("die Belegseite zeigt den Satz aus dem Katalog, nur bei Miteigentumsanteilen", () => {
    expect(seite).toContain('p.umlageschluessel === "miteigentumsanteile" ? (');
    expect(seite).toContain("{SCHLUESSEL_HILFE.miteigentumsanteile}");
  });
});
