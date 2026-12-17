import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Der Vorwegabzug fuer Gewerbe hat einen Ort und wird ausgewiesen.

   ADR 0148 hat den Serverteil entschieden, ADR 0180 den Ort in der
   Oberflaeche: eingetragen im Schritt Kosten, ausgewiesen in jeder
   Aufstellung. Ein vorgenommener, aber nicht ausgewiesener Vorwegabzug ist
   ein formeller Fehler der Abrechnung - deshalb haelt dieser Test die beiden
   Aufstellungen daran fest, den umgelegten Betrag zu nennen (Issue #158).

   Geprueft an den Quelldateien, wie in den Nachbartests: die Seiten tragen
   "use client" und ziehen React herein.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const KOSTEN = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx");
const BESTAETIGEN = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx");

describe("Der Vorwegabzug fuer Gewerbe", () => {
  it("wird im Schritt Kosten geladen und geschrieben", () => {
    expect(KOSTEN).toContain("api().vorwegabzugLaden(id)");
    expect(KOSTEN).toContain("api().vorwegabzugSchreiben(id, zeilen)");
  });

  it("wird nur angeboten, wenn der Server Gewerbe meldet oder Zeilen stehen", () => {
    expect(KOSTEN).toContain("vorweg.hat_gewerbe || vorweg.zeilen.length > 0");
  });

  /* Seit Issue #559 zeigt der Abschluss keine eigene Aufstellung mehr,
     sondern das PDF vom Server; dort weist lib/ausgang/
     betriebskostenabrechnung.ts den Abzug aus. Am Bildschirm bleibt die
     Aufstellung im Schritt Bestaetigen. */
  it("wird in der Aufstellung mit dem umgelegten Betrag ausgewiesen", () => {
    expect(BESTAETIGEN).toContain("z.vorwegabzugCent > 0");
    expect(BESTAETIGEN).toContain("betrag(z.umgelegtCent)");
  });
});
