import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FEHLT_OHNE_ENTFERNEN, entfernungenFuer, fehlenOhneEntfernen } from "@/components/mietverhaeltnisse-erfassung";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   Issue #933 (Nico, 2026-10-09, „wichtig“): Im Schritt Mieter verschwand ein
   gespeichertes Mietverhaeltnis beim „Weiter“, ohne dass das Entfernen
   bestaetigt war. Darf nicht: eine Liste fuer „Weiter“, in der ein
   gespeichertes Mietverhaeltnis ohne bestaetigtes Entfernen fehlt.
   =========================================================================== */

const q = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");

const objekte = [{
  id: "o1",
  einheiten: [
    { id: "e1", mietverhaeltnisse: [{ id: "m1" }, { id: "m2" }] },
    { id: "e2", mietverhaeltnisse: [{ id: "m3" }] },
  ],
}] as unknown as Objekt[];

describe("Die Probe vor dem Speichern", () => {
  it("findet ein gespeichertes Mietverhaeltnis, das in der Liste fehlt", () => {
    expect(fehlenOhneEntfernen(objekte, { e1: [{ schluessel: "m1" }], e2: [{ schluessel: "m3" }] }, new Set())).toEqual(["m2"]);
  });
  it("eine leere Liste fuer eine Einheit mit Mietverhaeltnis faellt auf", () => {
    expect(fehlenOhneEntfernen(objekte, { e1: [{ schluessel: "m1" }, { schluessel: "m2" }], e2: [] }, new Set())).toEqual(["m3"]);
  });
  it("ein bestaetigtes Entfernen ist erlaubt", () => {
    expect(fehlenOhneEntfernen(objekte, { e1: [{ schluessel: "m1" }], e2: [{ schluessel: "m3" }] }, new Set(["m2"]))).toEqual([]);
  });
  it("eine Einheit, die gar nicht geschickt wird, loescht nichts und zaehlt nicht", () => {
    expect(fehlenOhneEntfernen(objekte, { e1: [{ schluessel: "m1" }, { schluessel: "m2" }] }, new Set())).toEqual([]);
  });
  it("„Weiter“ speichert dann nichts und sagt es", () => {
    expect(q).toMatch(/if \(fehlenOhneEntfernen\(objekte \?\? \[\], formulare, bestaetigtEntfernt\)\.length > 0\) \{\n\s*setFehler\(FEHLT_OHNE_ENTFERNEN\);\n\s*return;/);
    expect(FEHLT_OHNE_ENTFERNEN).toContain("Gespeichert wurde nichts");
  });
});

describe("Entfernen in der Einrichtung", () => {
  it("fragt bei einem gespeicherten Mietverhaeltnis nach, wie in der Anwendung", () => {
    expect(q).toContain("bestehend.has(m.schluessel)\n                            ? setZuEntfernen((z) => new Set(z).add(m.schluessel))");
    expect(q).toContain("{!uebersicht && entfernenWartet ? (");
    expect(q).toContain("Dieses Mietverhältnis wird entfernt, wenn Sie weitergehen.");
  });
  it("erst die Bestaetigung vermerkt das Entfernen", () => {
    expect(q).toContain("setBestaetigtEntfernt((b) => new Set(b).add(m.schluessel));");
  });
});

/* ADR 0331 (Lasse, 2026-10-09): der Server loescht nur noch, was die Liste
   ausdruecklich zum Entfernen nennt. Ohne diese Eintraege bliebe ein
   bestaetigt entferntes Mietverhaeltnis stehen. */
describe("Entfernen wird ausdruecklich geschickt", () => {
  it("nennt die bestaetigt entfernten gespeicherten Mietverhaeltnisse der Einheit", () => {
    const e1 = objekte[0].einheiten[0];
    expect(entfernungenFuer(e1, new Set(["m2", "neu-ohne-kennung", "m3"]))).toEqual([{ id: "m2", entfernen: true }]);
    expect(entfernungenFuer(undefined, new Set(["m2"]))).toEqual([]);
  });
  it("„Weiter“ schickt sie mit", () => {
    expect(q).toContain("...entfernungenFuer(einheiten.find((x) => x.id === einheitId), bestaetigtEntfernt)");
  });
  it("„Entfernen bestätigen“ in der Anwendung schickt das Mietverhaeltnis zum Entfernen", () => {
    expect(q).toContain("entfernen && ids.has(schluessel) ? [{ id: schluessel, entfernen: true }] : []");
    expect(q).toContain("[...liste.map(alsEingabe), ...weg]");
  });
});
