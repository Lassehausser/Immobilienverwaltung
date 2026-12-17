import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GarageAngaben, KEINE_WOHNUNG, garageneingabe, garagenformAus } from "../garage-angaben";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   Issues #981 und #937, ADR 0346: ein Vertrag ueber eine Garage. Die
   Pruefseite bietet „Garage“ als Nutzung, zeigt die Verbindung zur Wohnung
   aus dem Vorschlag (waehlbar, auch „keine“), die Pauschale, und schickt
   `garage` mit.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const objekte = [{
  id: "o1",
  einheiten: [{ id: "e1", bezeichnung: "EG links", mietverhaeltnisse: [{ id: "m1", hauptmieter: { vorname: "Erika", nachname: "Beispiel" } }] }],
}] as unknown as Objekt[];

describe("Anfangswerte aus dem Vorschlag", () => {
  it("genau eine Wohnung ist vorgewaehlt, die Pauschale eingetragen", () => {
    expect(garagenformAus({ verbindung: { art: "verbunden", mietverhaeltnis_id: "m1", einheit_id: "e1" }, betriebskostenpauschale_cent: 1500 }))
      .toEqual({ verbunden: "m1", mitPauschale: true, pauschale: "15,00" });
  });
  it("bei mehreren und beim Warten ist nichts gewaehlt, „keine“ ist eine Wahl", () => {
    expect(garagenformAus({ verbindung: { art: "mehrere", kandidaten: [] }, betriebskostenpauschale_cent: null }).verbunden).toBe("");
    expect(garagenformAus({ verbindung: { art: "wartet", vertrag_id: "v1" }, betriebskostenpauschale_cent: null }).verbunden).toBe("");
    expect(garagenformAus({ verbindung: { art: "keine" }, betriebskostenpauschale_cent: null }).verbunden).toBe(KEINE_WOHNUNG);
  });
});

describe("Was die Uebernahme schickt", () => {
  it("die gewaehlte Wohnung und die Pauschale in Cent", () => {
    expect(garageneingabe({ verbunden: "m1", mitPauschale: true, pauschale: "15,00" })).toEqual({ verbunden_mit: "m1", betriebskostenpauschale_cent: 1500 });
  });
  it("„keine“ ausdruecklich als null, ohne Haken eine Pauschale von 0", () => {
    expect(garageneingabe({ verbunden: KEINE_WOHNUNG, mitPauschale: false, pauschale: "" })).toEqual({ verbunden_mit: null, betriebskostenpauschale_cent: 0 });
  });
  it("ohne Wahl fehlt die Verbindung, dann gilt der Vorschlag", () => {
    expect("verbunden_mit" in garageneingabe({ verbunden: "", mitPauschale: false, pauschale: "" })).toBe(false);
  });
});

describe("Anzeige", () => {
  /* Seit #1322 (Nico am 2026-10-28): erkannt und so gewaehlt steht ein Satz
     mit „Ändern“, die Liste erst danach. */
  it("erkannt: ein Satz mit „Ändern“ statt der Liste", () => {
    const html = renderToStaticMarkup(createElement(GarageAngaben, {
      vorschlag: { verbindung: { art: "verbunden", mietverhaeltnis_id: "m1", einheit_id: "e1" }, betriebskostenpauschale_cent: null },
      objekte, form: { verbunden: "m1", mitPauschale: false, pauschale: "" }, onAendern: () => {},
    }));
    expect(html).toContain("Zu EG links, Erika Beispiel");
    expect(html).toContain(">Ändern</button>");
    expect(html).not.toContain("Nein, der Mieter mietet hier sonst nichts");
  });
  it("anders gewählt: die Liste nennt die Wohnung mit Mieter und bietet „keine“", () => {
    const html = renderToStaticMarkup(createElement(GarageAngaben, {
      vorschlag: { verbindung: { art: "verbunden", mietverhaeltnis_id: "m1", einheit_id: "e1" }, betriebskostenpauschale_cent: null },
      objekte, form: { verbunden: "__keine__", mitPauschale: false, pauschale: "" }, onAendern: () => {},
    }));
    expect(html).toContain("Ja, zu Erika Beispiel, EG links");
    expect(html).toContain("Nein, der Mieter mietet hier sonst nichts");
  });
  it("sagt beim Warten, dass zuerst der Vertrag der Wohnung kommt", () => {
    const html = renderToStaticMarkup(createElement(GarageAngaben, {
      vorschlag: { verbindung: { art: "wartet", vertrag_id: "v1" }, betriebskostenpauschale_cent: null },
      objekte, form: { verbunden: "", mitPauschale: false, pauschale: "" }, onAendern: () => {},
    }));
    expect(html).toContain("Zuerst der Vertrag der Einheit");
  });
  it("die Pruefseite bietet die Garage als Nutzung und schickt `garage` nur beim Garagenvertrag", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q).toContain('{ wert: "garage", text: "Garage" }');
    expect(q).toContain("...(istGaragenvertrag ? { garage: garageneingabe(garagenform) } : {}),");
    /* Seit #937 bleibt eine nicht gelesene Nutzung leer; die Garage bleibt. */
    expect(q).toContain('if (art === "nutzungsart") return typeof roh === "string" && NUTZUNGSARTEN.some((n) => n.wert === roh) ? roh : "";');
  });
});
