import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Anpassungsangabe, angabezustand, anpassungsrahmen } from "../anpassungsangabe";
import type { Anpassungsfeld } from "@/app/anbindung";

/* ===========================================================================
   #1177, Punkt 2 (ADR 0306, Punkt 1, 2 und 5): die Angaben eines
   Anpassungsschreibens nach Regel 9. Klar gelesen und unveraendert mit Haken
   und Stift, unsicher mit „prüfen“, nicht genannt als Satz; Rahmen auf dem
   Blatt aus den Fundstellen. Mit Nico am 2026-10-23 abgestimmt.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const feld = (klar: boolean, teil: Partial<Anpassungsfeld> = {}): Anpassungsfeld => ({
  wert: 68000, sicherheit: 0.98, verankert: true, zustand: klar ? "klar" : "schwach", befunde: [], klar,
  fundstelle: { seite: 1, beleg_id: "b1", kasten: { links: 10, oben: 20, breite: 30, hoehe: 4 }, sicherheit: 0.98 } as unknown as Anpassungsfeld["fundstelle"],
  ...teil,
});

describe("Wie eine Angabe dasteht", () => {
  it("klar nur unveraendert und mit klar vom Server", () => {
    expect(angabezustand(feld(true), "680,00", "680,00")).toBe("klar");
    expect(angabezustand(feld(false), "680,00", "680,00")).toBe("pruefen");
    expect(angabezustand(feld(true), "690,00", "680,00")).toBe("ohne");
    expect(angabezustand(undefined, "680,00", "680,00")).toBe("ohne");
    expect(angabezustand(feld(true), "", "")).toBe("nicht_genannt");
  });
  it("Rahmen nur fuer Angaben mit Fundstelle, unter dem Schluessel der Lesung", () => {
    const r = anpassungsrahmen({ kaltmiete_neu: feld(true), gilt_ab: feld(false, { fundstelle: null }) });
    expect(r).toEqual([expect.objectContaining({ schluessel: "kaltmiete_neu", beschriftung: "Kaltmiete je Monat", seite: 1 })]);
    expect(anpassungsrahmen(undefined)).toEqual([]);
  });
});

describe("Die Darstellung", () => {
  const zeige = (teil: Partial<Parameters<typeof Anpassungsangabe>[0]>) => renderToStaticMarkup(createElement(Anpassungsangabe, {
    beschriftung: "Kaltmiete je Monat", art: "betrag", text: "680,00", geladen: "680,00", feld: feld(true),
    offen: false, onOeffnen: () => {}, onText: () => {}, bisherCent: 62000, ...teil,
  }));
  it("klar: Zeile mit Stift, ohne Eingabefeld, mit dem bisherigen Betrag", () => {
    const html = zeige({});
    expect(html).not.toContain("<input");
    expect(html).toContain("680,00");
    expect(html).toContain("bisher 620,00");
  });
  it("unsicher: Feld mit „prüfen“", () => {
    const html = zeige({ feld: feld(false) });
    expect(html).toContain("<input");
    expect(html).toContain("prüfen");
  });
  it("mit Absage des Servers immer als Feld, mit dem Satz daran", () => {
    const html = zeige({ fehler: "Das Datum liegt vor dem Mietbeginn." });
    expect(html).toContain("<input");
    expect(html).toContain("Das Datum liegt vor dem Mietbeginn.");
    expect(html).toContain('aria-invalid="true"');
  });
  it("geoeffnet oder geaendert: Feld ohne Marke", () => {
    expect(zeige({ offen: true })).toContain("<input");
    expect(zeige({ text: "690,00" })).not.toContain("prüfen");
  });
  it("nicht genannt: ein Satz mit „Eintragen“, als Pflicht ein leeres Feld", () => {
    expect(zeige({ text: "", geladen: "", feld: undefined })).toContain("nicht genannt");
    expect(zeige({ text: "", geladen: "", feld: undefined, pflicht: true })).toContain("<input");
  });
});

describe("Verdrahtung", () => {
  it("die Belegseite zeigt jede Angabe einmal und Rahmen auf dem Blatt", () => {
    const q = lies("../anpassungspruefung.tsx");
    expect(q).toContain("rahmen={anpassungsrahmen(vorschlag.felder)}");
    expect(q).toContain("<Anpassungsangabe");
    expect(q).not.toContain('titel="Was angewendet wird"');
  });
  it("ohne gelesenen Betrag ist die Kaltmiete an beiden Stellen Pflicht, und der Fehler steht am Feld", () => {
    expect(lies("../anpassungspruefung.tsx")).toContain('pflicht={datumsangabe || (a.lesung === "kaltmiete_neu" && vorschlag.betrag_fehlt)}');
    expect(lies("../vertragsanpassungen.tsx")).toContain('pflicht={datumsangabe || (g.lesung === "kaltmiete_neu" && a.betrag_fehlt)}');
    expect(lies("../anpassungspruefung.tsx")).toContain('fehler={datumsangabe && feldfehler?.feld === "gilt_ab" ? feldfehler.text : undefined}');
  });
  it("unter dem Vertrag dieselben Angaben und Rahmen", () => {
    const q = lies("../vertragsanpassungen.tsx");
    expect(q).toContain("<Anpassungsangabe");
    /* Seit #1649 gefiltert und beim gemeinsamen Betrag umbenannt, die Quelle
       bleibt `anpassungsrahmen`. */
    expect(q).toContain("const alle = anpassungsrahmen(a.felder)");
    expect(q).toContain("rahmen={rahmen}");
  });
});
