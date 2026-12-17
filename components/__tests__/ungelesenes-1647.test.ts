import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #1647, Punkte 10 und 11, Entwurf mit Nico am 2026-11-12:
   - der Haken „Es kommen keine Dokumente mehr“ unter der Ablageflaeche, der
     Erklaertext im Infoknopf; ist er gesetzt und die letzte Datei oben,
     beginnt das Lesen ohne Klick;
   - was der Server nicht lesen konnte, steht mit Namen da, mit „Noch einmal
     lesen“ und „Entfernen“.
   =========================================================================== */

const seite = readFileSync(new URL("../../app/(anwendung)/objekte/[id]/page.tsx", import.meta.url), "utf8");
const unterlagen = readFileSync(new URL("../objekt-aus-unterlagen.tsx", import.meta.url), "utf8");
const texte = readFileSync(new URL("../../app/texte/objekt-anlegen.ts", import.meta.url), "utf8");

describe("Haken „Es kommen keine Dokumente mehr“", () => {
  it("steht als Kaestchen mit Infoknopf, nicht als grauer Satz", () => {
    expect(texte).toContain('KEINE_MEHR = "Es kommen keine Dokumente mehr"');
    expect(seite).toContain("beschriftung={KEINE_MEHR}");
    expect(seite).toContain("text={KEINE_MEHR_INFO}");
  });
  it("loest erst aus, wenn nichts mehr hochgeht, und nur einmal", () => {
    expect(seite).toMatch(/keineMehr && laufend === 0 && hochgeladen\.length > 0 && liest === null/);
  });
  it("gilt nur fuer einen Stapel: beide Rueckwege nehmen ihn weg", () => {
    expect(seite.match(/setKeineMehr\(false\)/g)?.length).toBe(2);
  });
});

describe("Ungelesenes mit Namen", () => {
  it("kommt aus dem Lesestand der Station, nur fuer diesen Stapel", () => {
    expect(unterlagen).toContain('?.nicht_lesbar_dokumente ?? []');
    expect(unterlagen).toContain("stapel.includes(u.beleg_id)");
  });
  it("traegt Zahl, Namen und beide Wege", () => {
    expect(texte).toContain('NICHT_GELESEN_EINS = "1 Dokument nicht gelesen"');
    expect(unterlagen).toContain("api().belegAuslesen(id)");
    expect(unterlagen).toContain("api().belegEntfernen(id)");
    expect(unterlagen).toContain("{NOCH_EINMAL_LESEN}");
    expect(unterlagen).toContain("{ENTFERNEN}");
  });
});

describe("Noch einmal lesen, und es scheitert wieder", () => {
  it("bleibt stehen, mit Satz, statt still zu verschwinden", () => {
    expect(unterlagen).toContain('!zeile.lesefehler && zeile.status !== "nicht_lesbar" && zeile.status !== "abgelegt"');
    expect(unterlagen).toContain("Der Stand des Dokuments konnte nicht geladen werden.");
    expect(unterlagen).toContain("Das Dokument ließ sich wieder nicht lesen.");
  });
  it("eine nun gelesene Rechnung wird zugeordnet", () => {
    expect(unterlagen).toContain("if (gelesen) void rechnungenZuordnen(ids)");
  });
});
