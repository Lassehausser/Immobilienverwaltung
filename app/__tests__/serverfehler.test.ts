import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SERVERFEHLER_SATZ, istRoherServerfehler } from "@/app/texte/serverfehler";

/* ===========================================================================
   Die rohe Antwort der Datenbank erreicht den Vermieter nicht (Issue #348).
   =========================================================================== */

const HTTP = readFileSync(new URL("../anbindung/http.ts", import.meta.url), "utf8");
const START = readFileSync(new URL("../(anwendung)/start/page.tsx", import.meta.url), "utf8");

describe("Welche Absage ersetzt wird", () => {
  it("der Code serverfehler", () => {
    expect(istRoherServerfehler("serverfehler", 500)).toBe(true);
  });

  it("eine 5xx-Antwort ohne Code", () => {
    expect(istRoherServerfehler(undefined, 502)).toBe(true);
  });

  it("nicht die Codes, die einen eigenen Satz tragen", () => {
    /* 502 mit Code: der Satz ist fuer den Vermieter geschrieben. */
    expect(istRoherServerfehler("nicht_lesbar", 502)).toBe(false);
    expect(istRoherServerfehler("angaben_unvollstaendig", 422)).toBe(false);
    expect(istRoherServerfehler(undefined, 404)).toBe(false);
  });
});

describe("Der Satz", () => {
  /* Seit dem 2026-10-10 ohne „neu laden“ (Lasse in #798): der Server weiss
     nicht, ob der Fehler wiederkommt, also verspricht der Satz nichts. */
  it("ist deutsch und verspricht kein Neuladen", () => {
    expect(SERVERFEHLER_SATZ).toBe("Beim Server ist etwas schiefgegangen, nicht bei Ihren Angaben.");
    expect(SERVERFEHLER_SATZ).not.toMatch(/neu laden|laden Sie/);
    expect(SERVERFEHLER_SATZ).not.toMatch(/schema|table|cache|public\./i);
  });
});

describe("Die Anbindung", () => {
  /* Seit Issue #559 drei: Anfragen, Hochladen und das Holen einer Datei
     (`holeDatei`, das PDF einer Abrechnung). */
  it("ersetzt den Satz auf jedem Weg zum Server", () => {
    const treffer = HTTP.match(/roh \? SERVERFEHLER_SATZ : f\?\.meldung/g) ?? [];
    expect(treffer.length).toBe(3);
  });
});

describe("Die Startseite", () => {
  it("nennt nicht mehr nur ihren Namen", () => {
    expect(START).not.toContain('titel="Start nicht geladen"');
    expect(START).toContain("Neu laden");
  });
});
