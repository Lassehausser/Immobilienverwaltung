import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Nico, 2026-10-27: „Ich will, dass das bei jedem Wert, bei jeder Abfrage,
   in jedem Prüfbildschirm in der gesamten Anwendung ist. Egal wo.“ Gemeint
   ist die Lupe auf der Stelle im Dokument, wie im Mietvertrag. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const MIT_RAHMEN = [
  "../abrechnungspruefung.tsx",
  "../anpassungspruefung.tsx",
  "../feldabgleich.tsx",
  "../vertragsanpassungen.tsx",
  "../pruefbildschirm.tsx",
  "../rechnungsmaske.tsx",
];

describe("Lupe in jeder Blattansicht", () => {
  it("ist an, wo nichts anderes gesagt ist", () => {
    expect(lies("../blattpruefer.tsx")).toMatch(/onNeuLaden,\s*lupe = true,/);
  });
  it("keine Prüfseite schaltet sie aus", () => {
    for (const d of MIT_RAHMEN) expect(lies(d), d).not.toContain("lupe={false}");
  });
});
