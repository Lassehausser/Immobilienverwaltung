import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FlaechenUndAnteileListe, listenantworten } from "../flaechen-und-anteile";

/* ===========================================================================
   #976 (ADR 0374): fehlende Wohnflaechen und Miteigentumsanteile als Liste
   im Schritt, ein Feld je Einheit und ein Speichern. Einheiten mit Vorschlag
   aus der eigenen Abrechnung behalten „Übernehmen“ und bekommen kein Feld
   (Nico, 2026-10-23).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const name = (id: string) => ({ e1: "EG links", e2: "OG" } as Record<string, string>)[id] ?? id;

describe("Die Anfrage aus den Feldern", () => {
  it("nimmt nur gefuellte Felder, gelesen wie im Objektformular", () => {
    expect(listenantworten("wohnflaeche", ["e1", "e2"], ["72,50", ""], name))
      .toEqual({ antworten: [{ einheit_id: "e1", wohnflaeche_m2: 72.5 }] });
    expect(listenantworten("miteigentumsanteil", ["e1", "e2"], ["125", "1.000"], name))
      .toEqual({ antworten: [{ einheit_id: "e1", miteigentumsanteil: 125 }, { einheit_id: "e2", miteigentumsanteil: 1000 }] });
  });
  it("ohne Zahl oder mit null ein Satz, und keine Anfrage", () => {
    expect(listenantworten("wohnflaeche", ["e1", "e2"], ["", ""], name)).toEqual({ fehler: "Tragen Sie mindestens eine Wohnfläche ein." });
    expect(listenantworten("wohnflaeche", ["e1", "e2"], ["72,5", "0"], name)).toEqual({ fehler: "Bei OG ist die Wohnfläche keine Zahl über null." });
    expect(listenantworten("miteigentumsanteil", ["e1"], ["abc"], name)).toEqual({ fehler: "Bei EG links ist der Anteil keine Zahl über null." });
  });
});

describe("Die Darstellung", () => {
  const zeige = (einheiten: string[]) =>
    renderToStaticMarkup(createElement(FlaechenUndAnteileListe, { art: "wohnflaeche", objektId: "o1", einheiten, onErledigt: () => {} }));
  it("je Einheit ein Feld, ein Speichern", () => {
    const html = zeige(["e1", "e2", "e3"]);
    expect(html.match(/<input/g)?.length).toBe(3);
    expect(html.match(/Speichern/g)?.length).toBe(1);
  });
  it("ohne Einheiten nichts", () => {
    expect(zeige([])).toBe("");
  });
});

describe("Verdrahtung", () => {
  const wege = lies("../hinderniswege.tsx");
  it("die Wohnflaeche: eine Frage, je Einheit ein Feld, ein Speichern (seit dem 2026-11-05)", () => {
    expect(wege).toContain("<Flaechenfrage ");
    const frage = lies("../flaechenfrage.tsx");
    expect(frage).toContain('listenantworten("wohnflaeche", einheiten, vonHand, name)');
    expect(frage).toContain("api().flaechenUndAnteileSetzen(objektId, { antworten: liste.antworten })");
  });
  it("die Anteile: die Liste statt des Verweises in die erste Einheit", () => {
    expect(wege).toContain('art="miteigentumsanteil" objektId={objektId} einheiten={h.einheiten}');
    expect(wege).not.toContain('"Miteigentumsanteile eintragen"');
  });
  it("der Aufruf geht an die Route des Servers, der Nachbau schreibt mit", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.flaechenUndAnteileSetzen, { id: objektId })");
    expect(lies("../../app/anbindung/mock.ts")).toContain("async flaechenUndAnteileSetzen(objektId: string, eingabe: FlaechenUndAnteile): Promise<FlaechenUndAnteileGesetzt> {");
  });
});
