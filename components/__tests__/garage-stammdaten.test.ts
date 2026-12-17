import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Garagenfrage, alsEingabe, ausBestand, garagenverbindung } from "../mietverhaeltnisse-erfassung";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   ADR 0346, Punkt 6, Issues #981 und #937: endet eine Wohnung, an der eine
   Garage aus eigenem Vertrag haengt, fragt der Server (`garage_frage`), ob
   sie mitendet. Der Schritt Mieter beantwortet das mit Ja oder Nein und
   zeigt Garage und Wohnung desselben Mieters aneinander.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const objekt = {
  id: "o1",
  einheiten: [
    { id: "e1", bezeichnung: "EG links", nutzungsart: "wohnen", wird_vermietet: true, mietverhaeltnisse: [{
      id: "w1", einheit_id: "e1", beleg_id: null, beginn: "2020-01-01", ende: null, verbunden_mit: null,
      hauptmieter: { vorname: "Erika", nachname: "Beispiel", iban: null, email: null, telefon: null },
      mieter: [], kaltmiete_cent: 50000, kaltmieten: [{ id: "k1", gueltig_ab: "2020-01-01", betrag_cent: 50000 }],
      mietsachen: [], kaution_cent: 0, vorauszahlungen: [], personenzahlen: [],
    }] },
    { id: "e2", bezeichnung: "Garage 3", nutzungsart: "garage", wird_vermietet: true, mietverhaeltnisse: [{ id: "g1", beginn: "2020-01-01", ende: null, verbunden_mit: "w1" }] },
  ],
} as unknown as Objekt;

describe("Garage und Wohnung aneinander", () => {
  it("an der Garage die Wohnung, an der Wohnung die Garage", () => {
    expect(garagenverbindung(objekt, objekt.einheiten[1], "g1")).toEqual({ bezeichnung: "Gehört zu", wert: "EG links" });
    expect(garagenverbindung(objekt, objekt.einheiten[0], "w1")).toEqual({ bezeichnung: "Garage", wert: "Garage 3" });
  });
});

describe("Die Frage beim Ende", () => {
  it("Ja und Nein, mit dem Satz des Servers", () => {
    const html = renderToStaticMarkup(createElement(Garagenfrage, { satz: "Endet sie am 31.12.2025 mit?", onAntwort: () => {}, onAbbrechen: () => {} }));
    expect(html).toContain("Endet sie am 31.12.2025 mit?");
    expect(html).toContain("Ja, endet mit");
    expect(html).toContain("Nein, läuft weiter");
  });
  it("die Antwort geht mit dem Mietverhaeltnis hinaus, sonst nichts", () => {
    const m = ausBestand({ ...objekt, einheiten: [objekt.einheiten[0]] })["e1"][0];
    expect("garage_endet_mit" in alsEingabe(m)).toBe(false);
    expect(alsEingabe({ ...m, garageEndetMit: true }).garage_endet_mit).toBe(true);
    expect(alsEingabe({ ...m, garageEndetMit: false }).garage_endet_mit).toBe(false);
  });
  it("garage_frage ist eine Frage, kein Fehler, auf beiden Wegen des Speicherns", () => {
    const q = lies("../mietverhaeltnisse-erfassung.tsx");
    expect(q).toContain('if (f instanceof ApiFehler && f.code === "garage_frage") {');
    expect(q).toContain('f instanceof ApiFehler && f.code === "garage_frage" ? Number(');
    expect(q).toContain("blockSpeichern(einheitId, schluessel, false, { garageEndetMit: ja });");
  });
});
