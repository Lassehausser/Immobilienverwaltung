import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Reitertitel: überall "Tectum", in der Einrichtung "Einrichtung · Tectum". */
const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Fenstertitel", () => {
  it("die Wurzel heißt Tectum", () => {
    expect(lies("../../app/layout.tsx")).toMatch(/title:\s*"Tectum"/);
  });
  it("die Einrichtung heißt Einrichtung · Tectum, als Server-Layout", () => {
    const q = lies("../../app/einrichtung/layout.tsx");
    expect(q).toMatch(/metadata[^=]*=\s*\{\s*title:\s*"Einrichtung · Tectum"/);
    expect(q).not.toMatch(/use client/);
  });
  it("der alte Titel ist weg", () => {
    expect(lies("../../app/layout.tsx")).not.toContain("Nebenkostenabrechnung, Einrichtung");
  });
});
