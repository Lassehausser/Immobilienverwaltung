/* Auf dem Papier abgeschnitten (#1747, ADR 0520) und die Kostenart aus der
   letzten Abrechnung (#1744, ADR 0525): beides nur Hinweis. Die Papierkante
   steht als eigene ruhige Zeile neben der Bildkante und sperrt nichts; der
   Satz zur letzten Abrechnung steht im Infoknopf der Kostenart, nicht unter
   dem Feld (Nico, 2026-11-18). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { papierkanteSatz } from "@/app/texte/abgeschnitten";

const maske = readFileSync("components/rechnungsmaske.tsx", "utf8");

describe("Papierkante (#1747)", () => {
  it("kurzer Satz, Einzahl und Mehrzahl", () => {
    expect(papierkanteSatz([1])).toBe("Seite 1 ist auf dem Papier abgeschnitten. Neu kopieren wäre besser.");
    expect(papierkanteSatz([1, 3])).toBe("Die Seiten 1 und 3 sind auf dem Papier abgeschnitten. Neu kopieren wäre besser.");
  });

  it("eigener Zustand, getrennt von der Bildkante", () => {
    expect(maske).toContain("setPapierkante(v.papierkante?.seiten ?? [])");
    expect(maske).toContain("setPapierkante(stand.vorbelegung.papierkante?.seiten ?? [])");
    expect(maske).toContain("kantenzeile(papierkante, papierkanteSatz, className)");
    // Kein Zusammenlegen: die Papierkante setzt nichts auf „prüfen“.
    expect(maske).not.toMatch(/setAbgeschnitten\([^)]*papierkante/);
  });
});

describe("Kostenart aus der letzten Abrechnung (#1744)", () => {
  it("nur bei klar, und nur solange die Kostenart dieselbe ist", () => {
    expect(maske).toContain("vorjahr: zeile?.kostenart_vorjahr?.klar && p.kostenart_code");
    expect(maske).toContain("p.vorjahr && p.vorjahr.code === p.kostenart_code ? p.vorjahr.satz : null");
  });

  it("im Infoknopf, nicht als Satz unter dem Feld", () => {
    expect(maske).not.toMatch(/kostenart_vorjahr\.satz\s*}\s*<\/p>/);
    const info = maske.slice(maske.indexOf("const kostenartInfo = ["), maske.indexOf("].filter(Boolean).join(\" \") || undefined;"));
    expect(info).toContain("p.vorjahr.satz");
  });
});
