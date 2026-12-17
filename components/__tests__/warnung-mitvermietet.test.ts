import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Nico, 2026-10-27: Die rote Warnung „Mitvermietete Sache: bitte prüfen“
   stand oben bei Miete und weiteren Personen, der Abschnitt „Mitvermietet“
   weiter unten. „Das macht keinen Sinn, sowas darf nie passieren.“ */
const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

describe("Warnungen zu mitvermieteten Sachen", () => {
  it("stehen im Abschnitt Mitvermietet, oben nur der Rest", () => {
    expect(q).toContain('const befundeDerSachen = befundeOhneZeile.filter((b) => /^mietsache\\.\\d+$/.test(b.feld));');
    /* Seit #1464 mit „Seite nachreichen“ am Hinweis „Seiten“. */
    expect(q).toMatch(/<Zeilenhinweise\n\s*befunde=\{befundeOben\}/);
    const abschnitt = q.slice(q.indexOf('titel="Mitvermietet"'), q.indexOf("<Einmalzahlungen"));
    expect(abschnitt).toContain('<Zeilenhinweise befunde={befundeDerSachen} className="mt-a3" />');
  });
  it("der Abschnitt erscheint auch, wenn nur eine Warnung zu einer Sache da ist", () => {
    expect(q).toContain("(vorschlag.vermerke?.length ?? 0) > 0 || befundeDerSachen.length > 0 || leereSachen.length > 0 ? (");
  });
  it("oben steht keine Liste aller Befunde ohne Zeile mehr", () => {
    expect(q).not.toContain("befundeOhneZeile.map(");
  });
});
