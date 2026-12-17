import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mockClient } from "@/app/anbindung/mock";
import type { Mietverhaeltniseingabe } from "@/app/anbindung/typen";
import { SITZUNG, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Nachpruefung #909 (ADR 0339): Eine Sache ohne Betrag wird am Server ein
   Vermerk an der Wohnung (`schreibeMietsachen` in lib/server/stammdaten.ts),
   und `GET /api/objekte` traegt an jeder Einheit Vermerke, Wohnungsnummer
   und Messdienstnummern. Der Nachbau tut dasselbe. Im Schritt Mieter steht
   am leeren Betrag kein „0,00“ mehr.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const vorbereiten = () => {
  const { speicher, fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [] });
  vi.stubGlobal("window", fenster);
  return speicher;
};

const mv = (mietsachen: Mietverhaeltniseingabe["mietsachen"]): Mietverhaeltniseingabe => ({
  bezeichnung: "A B", hauptmieter: { vorname: "A", nachname: "B", iban: null, email: null, telefon: null },
  beginn: "2024-01-01", ende: null, kaltmiete_cent: 50000,
  kaltmieten: [{ gueltig_ab: "2024-01-01", betrag_cent: 50000 }], kaution_cent: 0,
  vorauszahlungen: [], personenzahlen: [], mietsachen,
} as Mietverhaeltniseingabe);

describe("Vermerke im Nachbau", () => {
  it("jede Einheit traegt die drei Angaben, auch leer", async () => {
    vorbereiten();
    const objekte = await mockClient().objekteLaden();
    const e = objekte[0].einheiten[0];
    expect(e.vermerke).toEqual([]);
    expect(e.wohnungsnummer).toBeNull();
    expect(e.messdienstnummern).toEqual([]);
  });

  it("eine Sache ohne Betrag wird beim Speichern ein Vermerk, die mit Betrag bleibt", async () => {
    vorbereiten();
    const objekte = await mockClient().mietverhaeltnisseSpeichern("eg", [mv([
      { art_code: "garage", bezeichnung: "Nr. 4", betraege: [{ gueltig_ab: "2024-01-01", betrag_cent: 6000 }] },
      { art_code: "keller", bezeichnung: null, betraege: [] },
      { art_code: "garten", bezeichnung: null, betraege: [{ gueltig_ab: "2024-01-01", betrag_cent: 0 }] },
    ])]);
    const e = objekte[0].einheiten.find((x) => x.id === "eg")!;
    expect(e.mietverhaeltnisse[0].mietsachen?.map((s) => s.art_code)).toEqual(["garage"]);
    expect(e.vermerke?.map((v) => v.art_code)).toEqual(["keller", "garten"]);
    expect(e.vermerke?.[0].beleg_id).toBeNull();
  });

  it("dieselbe Art mit derselben Nummer steht nur einmal da", async () => {
    vorbereiten();
    await mockClient().mietverhaeltnisseSpeichern("eg", [mv([{ art_code: "keller", bezeichnung: null, betraege: [] }])]);
    const objekte = await mockClient().mietverhaeltnisseSpeichern("eg", [mv([{ art_code: "keller", bezeichnung: null, betraege: [] }])]);
    expect(objekte[0].einheiten.find((x) => x.id === "eg")!.vermerke).toHaveLength(1);
  });

  it("im Schritt Mieter kein „0,00“ am ersten Betrag einer Sache", () => {
    const q = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");
    expect(q).toContain('placeholder={i === 0 ? undefined : "wie davor"}');
  });
});
