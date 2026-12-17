import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Die Rechnung in der Anwendung zeigt ihr Blatt neben den Werten (Issue #360,
   ADR 0117 Folgen vom 2026-09-23).

   Geprueft an der Quelldatei: die Seite traegt "use client" und laedt ueber
   die Anbindung.
   =========================================================================== */

const SEITE = readFileSync(new URL("../../components/rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Die Belegseite", () => {
  it("laedt das Blatt, sobald eine Datei liegt", () => {
    /* Bis zum 2026-10-06 nur, wenn der Feldabgleich es nicht schon zeigte.
       Seit ADR 0306 steht der Abgleich nur noch auf der Seite des Dokuments. */
    expect(SEITE).toContain("const mitDatei = Boolean(beleg?.original_dateiname);");
    expect(SEITE).toContain("useBlatt(id, mitDatei)");
  });

  it("zeigt den Feldabgleich nicht mehr ueber der Rechnung (ADR 0306)", () => {
    /* Er stand mit eigenem Blatt und eigener Liste ueber der Uebersicht, und
       dieselben Werte standen zweimal da. Die Seite des Dokuments zeigt ihn
       weiter und erfaehrt von ihm, ob er sein Blatt zeigt (ADR 0173). */
    expect(SEITE).not.toContain("<Feldabgleichansicht");
    const ABGLEICH = readFileSync(new URL("../../components/feldabgleich.tsx", import.meta.url), "utf8");
    expect(ABGLEICH).toContain("onGeladen?.(a.zeilen.length > 0);");
    expect(ABGLEICH).toContain("onGeladen?.(false);");
  });

  it("zeigt die Blattansicht nur mit Datei", () => {
    expect(SEITE).toMatch(/\{mitDatei \? \(\s*<div[^>]*>[\s\S]*?<Blattansicht/);
  });

  it("stellt Blatt und Maske ab Desktop-Breite nebeneinander", () => {
    /* Seit dem 2026-09-30 im Teilraster: nebeneinander ab Desktop-Breite,
       die Grenze zieht der Vermieter selbst. */
    expect(SEITE).toContain("<Teilraster");
    expect(SEITE).toContain('links={mitDatei ? (');
  });
});
