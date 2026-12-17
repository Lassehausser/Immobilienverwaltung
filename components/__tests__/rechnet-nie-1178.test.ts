import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { centAus } from "@/app/anbindung/format";

/* #1178, Punkte 3 und 6: die Oberfläche rechnet nie. */
describe("Prüfbildschirm des Mietvertrags liest Beträge genau", () => {
  const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  it("kein eigener Leser mit Gleitkomma mehr", () => {
    expect(q).not.toContain("Math.round(n * 100)");
    expect(q).toContain("centAus, datum, flaeche, uhrzeit } from \"@/app/anbindung/format\"");
  });
  it("„612,345“ ist nicht lesbar und hält die Übernahme an", () => {
    expect(centAus("612,345")).toBeNull();
    expect(centAus("612,35")).toBe(61235);
    expect(q).toContain("if (leer(feld) || centAus(wert(feld)) !== null) continue;");
  });
});

describe("Tote Fristrechnung", () => {
  it("ist weg; die Frist kommt vom Server (#491)", () => {
    expect(existsSync(new URL("../../app/einrichtung/abschluss/naechste-abrechnung.ts", import.meta.url))).toBe(false);
  });
});
