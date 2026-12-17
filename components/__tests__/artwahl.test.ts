import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { geltendeArt, type Beleg } from "@/app/anbindung";
import { station } from "../upload";

/* ===========================================================================
   Issue #431 (ADR 0234): die bestaetigte Art geht der gelesenen vor - in der
   Station und an den Kaesten, an denen der Vermieter sie bestaetigt.
   =========================================================================== */

const beleg = (teil: Partial<Beleg>): Beleg => ({
  id: "b1", erklaerte_art: "mietvertrag", dokumentart: "sonstiges", kostenbeleg: false, objekt_id: null, ...teil,
}) as unknown as Beleg;

describe("Die geltende Art", () => {
  it("vom Server, wenn er sie nennt; sonst die gelesene", () => {
    expect(geltendeArt({ geltende_art: "mietvertrag", dokumentart: "sonstiges" })).toBe("mietvertrag");
    expect(geltendeArt({ dokumentart: "rechnung" })).toBe("rechnung");
    expect(geltendeArt({ geltende_art: null, dokumentart: "rechnung" })).toBeNull();
  });
});

describe("Die Station", () => {
  it("ein als Mietvertrag bestaetigtes Dokument steht bei den Vertraegen", () => {
    expect(station(beleg({ dokumentart: "rechnung", geltende_art: "mietvertrag", erklaerte_art: "rechnung" }))).toBe("mietvertrag");
  });
  it("eine als eigene Abrechnung bestaetigte mit Objekt bei den Abrechnungen", () => {
    expect(station(beleg({ dokumentart: "sonstiges", geltende_art: "eigene_abrechnung", objekt_id: "o1" }))).toBe("betriebskostenabrechnung");
  });
});

describe("An der Quelle", () => {
  const vertrag = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  const abrechnung = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
  it("beide Kaesten des Vertrags bieten die Wahl an", () => {
    expect(vertrag.match(/<ArtWahl beleg=\{beleg\} erwartet="mietvertrag"/g)?.length).toBe(2);
  });
  it("beide Kaesten der Abrechnung bieten die Wahl an", () => {
    expect(abrechnung.match(/<ArtWahl beleg=\{beleg\} erwartet="eigene_abrechnung"/g)?.length).toBe(2);
  });
});
