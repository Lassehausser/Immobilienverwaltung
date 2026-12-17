import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Flaechenabweichungen, flaechenantworten } from "../flaechenabweichungen";
import { flaechenabweichungZeile } from "@/app/texte/wohnflaeche";
import type { Flaechenabweichungseinheit } from "@/app/anbindung";

/* ===========================================================================
   #1163 (ADR 0385): die abweichende Wohnflaeche steht in Schritt 1 der
   Abrechnung, je Einheit mit „übernehmen“, „behalten“ oder einer eigenen
   Zahl. Bei einer Einheit zwei Knoepfe, bei mehreren eine Liste mit einem
   Speichern (ADR 0374). Mit Nico am 2026-10-23 abgestimmt.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const einheit = (teil: Partial<Flaechenabweichungseinheit> = {}): Flaechenabweichungseinheit => ({
  einheit_id: "e1", bezeichnung: "EG links", eingetragen_hundertstel: 7000, wohnflaeche_herkunft: "hand",
  wohnflaeche_aus_beleg_id: null, abrechnung_hundertstel: 7250, beleg_id: "b1",
  zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31", ...teil,
});

describe("Die Zeile je Einheit", () => {
  it("nennt beide Zahlen, die Herkunft nur, wenn sie nicht von Hand kommt", () => {
    expect(flaechenabweichungZeile(einheit())).toBe("Eingetragen 70,00 m² · Abrechnung 01.01.2024 – 31.12.2024: 72,50 m²");
    expect(flaechenabweichungZeile(einheit({ wohnflaeche_herkunft: "vertrag" }))).toContain("70,00 m² (aus dem Vertrag) ·");
    expect(flaechenabweichungZeile(einheit({ wohnflaeche_herkunft: "abrechnung" }))).toContain("(aus einer Abrechnung)");
  });
});

describe("Die Anfrage aus den Zeilen", () => {
  const zwei = [einheit(), einheit({ einheit_id: "e2", bezeichnung: "OG", beleg_id: "b2" })];
  it("je Einheit eine Antwort, die eigene Zahl gelesen wie im Objektformular", () => {
    expect(flaechenantworten(zwei, [{ wahl: "uebernehmen", zahl: "" }, { wahl: "eigene", zahl: "41,5" }])).toEqual({
      antworten: [
        { einheit_id: "e1", beleg_id: "b1", antwort: "uebernehmen" },
        { einheit_id: "e2", beleg_id: "b2", antwort: "eigene", wohnflaeche_m2: 41.5 },
      ],
    });
  });
  it("ohne Antwort oder ohne Zahl ein Satz, der die Einheit nennt, und keine Anfrage", () => {
    expect(flaechenantworten(zwei, [{ wahl: "behalten", zahl: "" }, { wahl: "", zahl: "" }])).toEqual({ fehler: "Bei OG fehlt die Antwort." });
    expect(flaechenantworten(zwei, [{ wahl: "eigene", zahl: "" }, { wahl: "behalten", zahl: "" }])).toEqual({ fehler: "Bei EG links fehlt die Wohnfläche." });
    expect(flaechenantworten(zwei, [{ wahl: "eigene", zahl: "0" }, { wahl: "behalten", zahl: "" }])).toEqual({ fehler: "Bei EG links fehlt die Wohnfläche." });
  });
});

describe("Die Darstellung", () => {
  const zeige = (einheiten: Flaechenabweichungseinheit[]) =>
    renderToStaticMarkup(createElement(Flaechenabweichungen, { objektId: "o1", einheiten, onErledigt: () => {} }));
  it("eine Einheit: zwei Knoepfe mit den Zahlen und „Andere Zahl“, kein Speichern", () => {
    const html = zeige([einheit()]);
    expect(html).toContain("72,50 m² übernehmen");
    expect(html).toContain("70,00 m² behalten");
    expect(html).toContain("Andere Zahl");
    expect(html).not.toContain("Speichern");
    expect(html).not.toContain('type="radio"');
    expect(html).toContain('href="/dokumente/b1');
  });
  it("mehrere Einheiten: je Einheit drei Wahlen, nichts vorgewaehlt, ein Speichern", () => {
    const html = zeige([einheit(), einheit({ einheit_id: "e2", bezeichnung: "OG" })]);
    expect(html.match(/type="radio"/g)?.length).toBe(6);
    expect(html).not.toContain("checked=\"\"");
    expect(html.match(/Speichern/g)?.length).toBe(1);
    expect(html).not.toContain("Alle ");
  });
});

describe("Verdrahtung", () => {
  it("die Pruefseite stellt die Frage, die Objektseite nicht mehr", () => {
    const q = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");
    expect(q).toContain("<Flaechenabweichungen");
    expect(q).toContain('satzZu("wohnflaeche_weicht_ab", h.werte)');
  });
  it("der Aufruf geht an die Route des Servers, der Nachbau sagt, dass er es nicht kann", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.flaechenabweichungenBeantworten, { id: objektId })");
    expect(lies("../flaechenabweichungen.tsx")).toContain('kennungVon(f) === "wohnflaeche_abweichung_entfallen"');
    expect(lies("../../app/anbindung/mock.ts")).toContain("async flaechenabweichungenBeantworten(): Promise<FlaechenabweichungenBeantwortet> {");
  });
});
