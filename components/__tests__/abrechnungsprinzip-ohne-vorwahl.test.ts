import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { einrichtungspflichtFehler, fehlendeEinrichtungspflicht, neuesObjektForm, PRINZIP_FEHLT } from "../objektformular";

/* ===========================================================================
   Issue #1044: das Abrechnungsprinzip ohne Vorwahl und ohne Wertung. Lasse
   am 2026-10-13: keine Vorwahl, das Prinzip wird bewusst gewaehlt; Nico:
   beim Anlegen Pflicht, keine Untertitel, nur ein Info-Knopf.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const voll = { ...neuesObjektForm("h"), strasse: "A", hausnummer: "1", plz: "80331", ort: "München" };

describe("Abrechnungsprinzip", () => {
  it("ein neues Haus hat keine Vorwahl", () => {
    expect(neuesObjektForm("h").abrechnungsprinzip).toBe("");
  });
  it("ohne Wahl laesst es sich nicht anlegen", () => {
    expect(fehlendeEinrichtungspflicht(voll)).toEqual(["abrechnungsprinzip"]);
    expect(einrichtungspflichtFehler(voll)).toEqual({ abrechnungsprinzip: PRINZIP_FEHLT });
    expect(fehlendeEinrichtungspflicht({ ...voll, abrechnungsprinzip: "leistung" })).toEqual([]);
  });
  it("kein „häufigster Fall“ und keine Untertitel, die Erklaerung hinter dem Info-Knopf", () => {
    for (const datei of ["../objektformular.tsx", "../aenderungskarte.tsx"]) {
      const q = lies(datei);
      expect(q).not.toContain('hilfe="Abflussprinzip, der häufigste Fall"');
      expect(q).not.toContain('hilfe="Leistungsprinzip"');
      expect(q).toContain("info={PRINZIP_INFO}");
    }
  });
  it("die Objektseite speichert ein neues Haus erst nach der Wahl", () => {
    /* Seit ADR 0353 ueber `prinzipFehlt`: ein gespeichertes Haus darf „noch
       offen“ bleiben (abrechnungsprinzip-noch-offen.test.ts). */
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain("&& !prinzipFehlt(objekt)");
  });
});
