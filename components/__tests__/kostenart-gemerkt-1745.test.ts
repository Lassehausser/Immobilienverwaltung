// ADR 0517, Punkt 5 (#1745): eine klar gemerkte Kostenart nennt ihre
// Herkunft im Infoknopf der Kostenart, nicht als Satz unter dem Feld
// (Nico, 2026-11-17). Mit „pruefen“ steht der Satz schon ueber `warum`.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const maske = readFileSync(join(__dirname, "../rechnungsmaske.tsx"), "utf8");
const nachbau = readFileSync(join(__dirname, "../../app/anbindung/mock.ts"), "utf8");

describe("Gemerkte Kostenart", () => {
  it("uebernimmt nur die klare Herkunft an die Position", () => {
    expect(maske).toContain("gemerkt: zeile?.kostenart_gemerkt?.klar && p.kostenart_code");
  });

  it("steht im Infoknopf, solange die Kostenart unveraendert ist, vor der Grundlage", () => {
    expect(maske).toContain("p.gemerkt && p.gemerkt.code === p.kostenart_code ? p.gemerkt.satz : null,");
    expect(maske.match(/info=\{kostenartInfo\}/g) ?? []).toHaveLength(1);
    expect(maske).toContain("info: kostenartInfo,");
  });

  it("hat im Nachbau ein Beispiel", () => {
    expect(nachbau).toContain('satzZu("kostenart_wie_rechnung", { datum: "01.03.2025" })');
  });
});
