import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #921 (Lasse, 2026-10-09, Frage M): Entfernen gibt sofort Rueckmeldung,
   und ein Dokument aus mehreren Dateien laesst sich auf einmal entfernen.
   Das Zurueckholen ist noch offen (Weg ueber die Oberflaeche oder den Server).
   =========================================================================== */

const upload = readFileSync(new URL("../upload.tsx", import.meta.url), "utf8");
const dateien = readFileSync(new URL("../dokument-dateien.tsx", import.meta.url), "utf8");

describe("Entfernen auf dem Upload-Bildschirm (Notiz 1)", () => {
  it("graut die Zeile sofort aus und sperrt das Kreuz", () => {
    expect(upload).toContain("setWirdEntfernt((s) => new Set(s).add(id));");
    expect(upload).toContain('(wirdEntfernt.has(d.id) ? "opacity-50 " : "")');
    expect(upload).toContain("disabled={wirdEntfernt.has(d.id)}");
    expect(upload).toContain('{wirdEntfernt.has(d.id) ? "wird entfernt …" : groesseLesbar(d.groesse_bytes)}');
  });
  it("ein zweiter Klick schickt nichts", () => {
    expect(upload).toContain("if (wirdEntfernt.has(id)) return;");
  });
  it("die Zeile geht mit der Antwort, ohne auf das Neuladen zu warten", () => {
    expect(upload).toContain("setEntfernt((s) => new Set(s).add(id));\n    void onGeaendert();");
    expect(upload).toContain("dateien.filter((d) => !entfernt.has(d.id))");
  });
  it("scheitert es, steht die Zeile wieder bedienbar da", () => {
    expect(upload).toMatch(/legeAb\(absage\([^\n]*\n\s*setWirdEntfernt\(\(s\) => \{ const n = new Set\(s\); n\.delete\(id\); return n; \}\);/);
  });
});

describe("Ganzes Dokument entfernen (Notiz 30)", () => {
  it("entfernt alle Dateien in einem Aufruf", () => {
    expect(dateien).toContain("api().belegAufteilen(beleg.id, { entfernen: dateien })");
    expect(dateien).toContain("a.entfernt.forEach(entferntMelden);");
  });
  /* Seit ADR 0330 ohne Rueckfrage; an ihre Stelle tritt „entfernt – Zurückholen“. */
  it("ohne Rueckfrage, mit dem Hinweis zum Zurueckholen", () => {
    expect(dateien).toContain("Ganzes Dokument entfernen");
    expect(dateien).not.toContain("Ja, alle entfernen");
    expect(dateien).toContain("meldeEntfernt(beleg.name, a.wiederherstellen, onGeaendert);");
  });
});
