import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #491: die Frist kommt mit der Abrechnungsliste, nicht aus einer
   Pruefung je Objekt. Am Server seit #506 (`GET /api/abrechnungen`).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Die Frist aus der Liste", () => {
  const http = lies("../anbindung/http.ts");
  const mock = lies("../anbindung/mock.ts");
  const start = lies("../(anwendung)/start/page.tsx");

  it("die Anbindung reicht die drei Felder durch, statt sie fallen zu lassen", () => {
    expect(http).toContain("frist_ende: e.frist_ende,");
    expect(http).toContain("frist_abgelaufen: e.frist_abgelaufen,");
    expect(http).toContain("tage_bis_frist: e.tage_bis_frist,");
  });

  it("der Nachbau setzt sie mit derselben Regel wie seine Pruefung", () => {
    expect(mock).toContain("const fristEnde = fristAus(z.bis);");
    expect(mock).toContain("tage_bis_frist: tageZwischen(heute, fristEnde),");
  });

  it("die Startseite laedt keine Pruefung mehr, um die Frist zu kennen", () => {
    expect(start).not.toContain("abrechnungPruefungLaden");
    expect(start).toContain("{ tage: a.tage_bis_frist, ende: a.frist_ende }");
  });
});
