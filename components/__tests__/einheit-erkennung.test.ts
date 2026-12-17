import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wohnungsfrage } from "../pruefbildschirm";
import type { Wohnungserkennung } from "@/app/anbindung";

/* ===========================================================================
   Issue #740, ADR 0294: die Erkennung der Einheit am Vertrag und an der
   alten Abrechnung. Sicher vorgewaehlt, vermutet mit einem Klick, mehrere
   oben in der Auswahl, nicht sicher ohne Kandidat "Neu anlegen".
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const erkennung = (teil: Partial<Wohnungserkennung>): Wohnungserkennung => ({
  antwort: "nicht_sicher", kandidat: null, kandidaten: [], satz: "S", abweichungen: [], bestaetigt: [],
  berichtigen: false, sonst: "neu_anlegen", ...teil,
} as Wohnungserkennung);

const eingang = (teil: Partial<Parameters<typeof wohnungsfrage>[0]> = {}): Parameters<typeof wohnungsfrage>[0] => ({
  hausWahl: "vorhanden", objektId: "o-1", vorgeschlagen: "o-1", einheitVorschlag: null,
  wohnungWahlGesetzt: null, einheitIdGesetzt: null, beginn: "2024-03-01", ende: "",
  beginnGelesen: "2024-03-01", endeGelesen: "", serverZusammenlegung: null, ...teil,
});

describe("Was am Vertrag vorgewaehlt ist", () => {
  it("vermutet: eine vorhandene Einheit, aber keine bestimmte", () => {
    const r = wohnungsfrage(eingang({ erkennung: erkennung({ kandidat: "e-1" }) }));
    expect([r.wohnungWahl, r.einheitId]).toEqual(["vorhanden", ""]);
  });
  it("mehrere: ebenso", () => {
    const r = wohnungsfrage(eingang({ erkennung: erkennung({ antwort: "mehrere", kandidaten: ["e-1", "e-2"] }) }));
    expect([r.wohnungWahl, r.einheitId]).toEqual(["vorhanden", ""]);
  });
  it("nicht sicher ohne Kandidat: Neu anlegen", () => {
    expect(wohnungsfrage(eingang({ erkennung: erkennung({}) })).wohnungWahl).toBe("neu");
  });
  it("gilt nur im vorgeschlagenen Haus", () => {
    expect(wohnungsfrage(eingang({ objektId: "o-2", erkennung: erkennung({ kandidat: "e-1" }) })).wohnungWahl).toBe("neu");
  });
  it("die eigene Wahl geht vor", () => {
    expect(wohnungsfrage(eingang({ wohnungWahlGesetzt: "neu", erkennung: erkennung({ kandidat: "e-1" }) })).wohnungWahl).toBe("neu");
  });
});

describe("Am Bildschirm", () => {
  const vertrag = lies("../pruefbildschirm.tsx");
  const abrechnung = lies("../abrechnungspruefung.tsx");
  it("uebernimmt einen Vertrag mit nur vermuteter Einheit nicht ohne Blick", () => {
    expect(vertrag).toContain('if (wohnungWahl === "vorhanden" && einheitId === "") return null;');
  });
  it("nennt eine fehlende Einheit als Pflichtangabe mit Sprung", () => {
    expect(vertrag).toContain('pflichtFehlt.push("Einheit")');
    expect(vertrag).toContain('{ kurz: "Einheit", ziel: sprungziel("einheit"), stelle: stelleImVertrag("einheit") }');
  });
  it("bietet die vermutete Einheit mit einem Klick an, an beiden Seiten", () => {
    expect(vertrag).toContain("setEinheitId(vermuteteEinheit)");
    expect(abrechnung).toContain("setEinheitId(einheitVermutet)");
  });
  it("waehlt an der Abrechnung eine sicher erkannte Einheit vor, mit Grund", () => {
    expect(abrechnung).toContain('const einheitId = einheitGesetzt ?? einheitSicher ?? "";');
    expect(abrechnung).toContain("hilfe={einheitGesetzt === null && einheitSicher !== null && einheitErkennung ? einheitErkennung.satz : undefined}");
  });
});
