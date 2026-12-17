import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #626 (ADR 0266): der Vorwegabzug je Kostenart und Einheit, mit
   "in der Pauschalmiete inbegriffen". Die Einheit wird nur gefragt, wenn es
   mehr als eine gewerbliche gibt; eine Zeile ohne Einheit wird gezeigt.
   =========================================================================== */

const seite = readFileSync(new URL("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx", import.meta.url), "utf8");

describe("Kostenschritt", () => {
  it("fragt die Einheit nur bei mehreren Gewerbeeinheiten oder einer verschwundenen", () => {
    expect(seite).toContain("gewerbeeinheiten.length > 1 || (z.einheit_id !== \"\" && !gewerbeeinheiten.some((g) => g.id === z.einheit_id))");
    expect(seite).toContain('beschriftung="Einheit, die den Abzug trägt"');
  });
  it("erlaubt eine Zeile je Kostenart und Einheit", () => {
    expect(seite).toContain("gesehen.has(`${z.kostenart_code}|${einheit}`)");
    expect(seite).not.toContain("Je Kostenart gilt ein Vorwegabzug.`");
  });
  it("schickt Einheit und Pauschalmiete mit", () => {
    expect(seite).toContain("...(z.einheit_id ? { einheit_id: z.einheit_id } : {}),");
    expect(seite).toContain("in_pauschalmiete: z.in_pauschalmiete,");
    expect(seite).toContain('beschriftung="In der Pauschalmiete inbegriffen"');
  });
  it("zeigt gespeicherte Zeilen ohne Einheit an, damit der Schritt nicht haengt", () => {
    expect(seite).toContain("vorweg.zeilen.filter((z) => z.einheit_id === null).length");
  });
});
