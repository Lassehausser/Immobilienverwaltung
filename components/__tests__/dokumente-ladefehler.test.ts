import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Laesst sich die Dokumentliste nicht laden, sagt die Seite das unter eigenem
   Titel und bietet "Wiederholen". Bis zum 2026-10-19 stand der Ladefehler unter
   "Nicht gespeichert", ohne Weg zu einem neuen Versuch (Gesamtpruefung).
   Geprueft an der Quelle: der Fehler entsteht nur bei einem echten
   Netz- oder Serverfehler. */

const seite = readFileSync(new URL("../../app/(anwendung)/dokumente/page.tsx", import.meta.url), "utf8");

describe("Dokumentliste, Ladefehler", () => {
  it("steht nicht unter \"Nicht gespeichert\"", () => {
    expect(seite).toContain('setLadefehler(e instanceof ApiFehler ? e.message : "Die Dokumente konnten nicht geladen werden.")');
    expect(seite).not.toContain('setFehler(e instanceof ApiFehler ? e.message : "Die Dokumente konnten nicht geladen werden.")');
  });

  it("bietet einen neuen Versuch", () => {
    const block = seite.slice(seite.indexOf("{ladefehler ? ("), seite.indexOf("{fehler ? ("));
    expect(block).toContain("setRunde((n) => n + 1)");
    expect(block).toContain("Wiederholen");
  });
});
