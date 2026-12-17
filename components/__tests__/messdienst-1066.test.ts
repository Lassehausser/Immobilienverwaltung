import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { messdienstAktion } from "../messdienst-hinweis";

/* #1066 (ADR 0372, Punkt 7; ADR 0376): Kosten im Messdienst, der Knopf heißt
   so, wie der Satz es verlangt, und ruft den passenden Weg. */
describe("Knopf je Stand", () => {
  it("eindeutig, gewählt, doch umgelegt, Zweifel", () => {
    expect(messdienstAktion("im_messdienst_enthalten", false)).toEqual({ text: "Doch umlegen", ruf: "dochUmlegen" });
    expect(messdienstAktion("im_messdienst_enthalten", true)).toEqual({ text: "Wahl zurücknehmen", ruf: "nichtUmlegenZuruecknehmen" });
    expect(messdienstAktion("im_messdienst_doch_umgelegt", false)).toEqual({ text: "Zurücknehmen", ruf: "dochUmlegenZuruecknehmen" });
    expect(messdienstAktion("im_messdienst_zweifel", false)).toEqual({ text: "Nicht umlegen", ruf: "nichtUmlegen" });
  });
});

describe("Wo er steht", () => {
  const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  it("in Schritt 1 an ausgelassenen Zeilen und an den Hinweisen, an der Rechnung je Zeile", () => {
    const seite = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");
    expect(seite).toContain('a.grund === "im_messdienst_enthalten"');
    expect(seite).toContain('gewaehlt={a.gewaehlt_am !== null}');
    expect(seite).toContain('h.art === "im_messdienst_zweifel" || h.art === "im_messdienst_doch_umgelegt"');
    const maske = lies("../rechnungsmaske.tsx");
    expect(maske).toContain("beleg.im_messdienst.map((m) =>");
    expect(maske).toContain("gewaehlt={m.nicht_umlegen_am !== null}");
  });
});
