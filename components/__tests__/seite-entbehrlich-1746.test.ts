// ADR 0513 (#1746): fehlt einem Bescheid nur, was fuer die Abrechnung nicht
// noetig ist, steht am Dokument ein leiser Satz, ohne „pruefen“, ohne
// Nachreichen und ohne Wegklicken (Regel 9).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { satzZu } from "@/lib/meldungen";

const zeile = readFileSync(join(__dirname, "../fehlende-seite.tsx"), "utf8");
const nachbau = readFileSync(join(__dirname, "../../app/anbindung/mock.ts"), "utf8");

describe("Fehlende Seite, die nicht noetig ist", () => {
  it("zeigt nur den Satz des Servers, wenn kein Hinweis da ist", () => {
    expect(zeile).toContain("setEntbehrlich(r.entbehrlich);");
    expect(zeile).toContain('return entbehrlich ? <p className={"text-klein text-text/70 " + className}>{entbehrlich.text}</p> : null;');
  });

  it("hat keinen Knopf und kein Zeichen am leisen Satz", () => {
    const stelle = zeile.indexOf("return entbehrlich ?");
    const satz = zeile.slice(stelle, zeile.indexOf("\n", stelle));
    expect(satz).not.toContain("Textknopf");
    expect(satz).not.toContain("IconDreieck");
  });

  it("hat im Nachbau einen Fall mit dem Satz der Kennung", () => {
    expect(nachbau).toContain('satzZu("seite_entbehrlich", { blattseiten: [2] })');
    expect(satzZu("seite_entbehrlich", { blattseiten: [2] })).toBe("Seite 2 fehlt, für die Abrechnung ist sie nicht nötig.");
  });
});
