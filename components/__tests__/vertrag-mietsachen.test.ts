import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { sachenAusVorschlag, sachenname, uebernahmeeingabe, type Formularstand } from "../pruefbildschirm";

/* ===========================================================================
   Issue #96 (ADR 0181): die mitvermieteten Sachen einzeln auf dem
   Pruefbildschirm und als `mietverhaeltnis.mietsachen` in der Uebernahme.
   Dazu zwei Reste aus #472: der Hinweis an `dokument` und die Absage mit
   `stehen_geblieben`.
   =========================================================================== */

const stand = (sachen: Formularstand["sachen"]): Formularstand => ({
  felder: {}, werte: { beginn: "2020-01-01", mieter_vorname: "A", mieter_nachname: "B" },
  gemeinsam: false, unbefristet: true, auszug: null, hausWahl: "vorhanden", objektId: "o1",
  wohnungWahl: "vorhanden", einheitId: "e1", istWeg: false, anschriftBestaetigt: false,
  zusammenlegungBestaetigt: false, mietanpassungen: null, weitere: [], angesehen: true, sachen,
});

describe("Mietsachen", () => {
  it("aus dem Vorschlag, mit dem Betrag als Text", () => {
    expect(sachenAusVorschlag({ mietsachen: [
      { art_code: "garage", bezeichnung: "Nr. 4", betrag_cent: 8000, sicherheit: 0.9, verankert: true, fundstelle: null },
    ] })).toEqual([{ art_code: "garage", bezeichnung: "Nr. 4", betrag: "80,00", schluessel: "sache-ohne-stelle@garage:8000", fundstelle: null }]);
    expect(sachenAusVorschlag({})).toBeNull();
  });
  it("gehen als Liste mit Stufe ab Beginn hinaus, ohne Betrag ohne Stufe", () => {
    const e = uebernahmeeingabe(stand([
      { art_code: "garage", bezeichnung: "Nr. 4", betrag: "80,00" },
      { art_code: "keller", bezeichnung: null, betrag: "" },
    ]));
    expect(e.mietverhaeltnis.mietsachen).toEqual([
      { art_code: "garage", bezeichnung: "Nr. 4", betraege: [{ gueltig_ab: "2020-01-01", betrag_cent: 8000 }] },
      { art_code: "keller", bezeichnung: null, betraege: [] },
    ]);
  });
  it("eine leere Liste heisst nichts mitvermietet, keine Liste heisst keine Angabe", () => {
    expect(uebernahmeeingabe(stand([])).mietverhaeltnis.mietsachen).toEqual([]);
    expect("mietsachen" in uebernahmeeingabe(stand(null)).mietverhaeltnis).toBe(false);
  });
  it("heisst nach Art und Lage", () => {
    expect(sachenname({ art_code: "garage", bezeichnung: "Nr. 4" })).toBe("Garage, Nr. 4");
    expect(sachenname({ art_code: "keller", bezeichnung: null })).toBe("Keller");
  });
});

describe("An der Quelle", () => {
  const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  it("die Zeile Sonstige Miete faellt weg, wenn die Liste da ist", () => {
    expect(pruef).toContain('.filter((g) => sachen === null || g.schluessel !== "sonstige_miete_cent")');
  });
  it("ein Hinweis an der ganzen Datei faellt nicht mehr still weg (#472)", () => {
    expect(pruef).toContain('b.feld === "dokument"');
  });
  it("stehen_geblieben laedt neu, damit das Objekt in der Auswahl steht (#472)", () => {
    expect(pruef).toContain("stehen_geblieben?: unknown");
    expect(pruef).toContain("void onNeuLaden();");
  });
});
