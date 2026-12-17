import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { letzteAntwortKlapptZu, Rueckfragen } from "../rueckfragen";
import type { Rueckfrage, Rueckfragestand } from "@/app/anbindung";

/* ===========================================================================
   #913 und #1150: die Rueckfrage `rueckfrage_frueher`. Ja legt den Vertrag
   am Server als frueheren ab; die Seite geht weiter wie nach jeder Ablage und
   stoesst keine Uebernahme an. Nein oeffnet die Pruefseite.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const frage = {
  schluessel: "x", art: "rueckfrage_frueher", feld: "einheit", satz: "Ist das ein früherer Vertrag der Einheit „EG links“, vor dem von Maria Schulz ab 01.03.2024?",
  gelesen: null, form: null, kandidat: null, auswahl: [], abweichungen: [], berichtigen: false,
  antworten: ["ja", "nein"], antwort: null, zaehlt: true,
} as unknown as Rueckfrage;
const stand: Rueckfragestand = { weg: "fragen", rueckfragen: [frage], offen: 1, felder: [], gruende: [] };

describe("Die Frage nach dem frueheren Vertrag", () => {
  it("steht mit Ja und Nein da", () => {
    const html = renderToStaticMarkup(createElement(Rueckfragen, { belegId: "v1", stand, onBeantwortet: () => {}, onAllesPruefen: () => {} }));
    expect(html).toContain("Ist das ein früherer Vertrag der Einheit");
    expect(html).toContain(">Ja, früherer Vertrag<");
    expect(html).toContain(">Nein<");
  });
  it("klappt die Karte nie zur Uebernahme zu, weder bei Ja noch bei Nein", () => {
    expect(letzteAntwortKlapptZu(true, "rueckfrage_frueher", "ja")).toBe(false);
    expect(letzteAntwortKlapptZu(true, "rueckfrage_frueher", "nein")).toBe(false);
    expect(letzteAntwortKlapptZu(true, "rueckfrage_wert", "stimmt")).toBe(true);
  });
  it("nach Ja geht die Seite weiter wie nach einer Ablage, ohne den Vorschlag neu zu holen", () => {
    const p = lies("../pruefbildschirm.tsx");
    const start = p.indexOf("async function nachAntwort(r: Rueckfragebeantwortet) {");
    const teil = p.slice(start, p.indexOf("\n  }\n", start));
    expect(teil).toContain("if (r.frueherer_vertrag) {");
    expect(teil.indexOf("onAbgelegt({")).toBeLessThan(teil.indexOf("onVorschlagNeu"));
    expect(teil).toContain("nachfolger_id: r.frueherer_vertrag.nachfolger_id,");
  });
});
