import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { istGefiltert, leerSatz } from "../dokumente-leer-satz";

const seite = readFileSync(new URL("../../app/(anwendung)/dokumente/page.tsx", import.meta.url), "utf8");
const leer = { suche: "", objektFilter: "", schalter: "alle" };

describe("Leer-Satz der Dokumentseite", () => {
  it("ohne Suche und Filter: es gibt noch nichts", () => {
    expect(leerSatz("rechnung", istGefiltert({ ...leer, schalter: "rechnung" }, "rechnung"))).toBe("Noch keine Rechnung erfasst.");
    expect(leerSatz("dokument", istGefiltert(leer, "dokument"))).toBe("Noch kein Dokument abgelegt.");
  });

  it("Leerraum im Suchfeld ist keine Suche", () => {
    expect(istGefiltert({ ...leer, suche: "   " }, "dokument")).toBe(false);
  });

  it("mit Suche, Objekt oder Art: der alte Satz", () => {
    expect(leerSatz("rechnung", istGefiltert({ ...leer, suche: "x" }, "rechnung"))).toBe("Keine Rechnung passt zum Filter.");
    expect(leerSatz("rechnung", istGefiltert({ ...leer, objektFilter: "o1" }, "rechnung"))).toBe("Keine Rechnung passt zum Filter.");
    expect(leerSatz("dokument", istGefiltert({ ...leer, schalter: "mietvertrag" }, "dokument"))).toBe("Kein Dokument passt zum Filter.");
  });

  it("die Seite benutzt die Funktion statt fester Saetze", () => {
    expect(seite).toContain('leerSatz("rechnung"');
    expect(seite).toContain('leerSatz("dokument"');
    expect(seite).not.toContain('leer="Keine Rechnung');
  });
});
