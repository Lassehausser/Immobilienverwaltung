import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Issue #1146: die Zeile einer mitvermieteten Sache darf neben dem Blatt
   nicht zu schmal werden. Seit #1650 steht die Sache als ganze Zeile in der
   Hauptliste, das Feld ueber die volle Breite wie die Kaltmiete, ohne
   eigene Spalten; „Entfernen“ steht klein auf der Hoehe der Beschriftung. */
describe("Mitvermietet bei schmaler Spalte", () => {
  const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  it("ein Feld über die ganze Zeile, keine eigenen Spalten", () => {
    const anfang = q.indexOf("function sacheZeile(");
    const fn = q.slice(anfang, q.indexOf("\n  }\n", anfang));
    expect(fn).toContain('"relative flex flex-col py-a3 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien tablet:col-span-2 "');
    expect(fn).toContain('className="absolute right-a2 top-a3 text-klein text-text/70"');
    expect(fn).not.toMatch(/grid-cols-\[/);
    expect(q).not.toContain("tablet:grid-cols-[minmax(0,1fr)_12rem_auto]");
  });
});
