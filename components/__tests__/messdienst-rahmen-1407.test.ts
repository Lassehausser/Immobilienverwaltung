import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { rechnungsrahmen } from "@/app/texte/rechnungsstellen";
import type { Fundstelle } from "@/app/anbindung";

/* #1407: Darueberfahren an einer Position der Messdienstabrechnung zeigte
   links nichts. Der Server nennt je vorbelegter Zeile `fundstelle_schluessel`
   (ADR 0447), etwa "gesamtkosten.2"; die Maske fuehrt es an der Position mit
   und verbindet Kostenart und Betrag mit dem Rahmen dort. Ohne Schluessel
   oder ohne Rahmen bleibt die Markierung leer (Lasse, 2026-10-30). */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const stelle = { seite: 1, beleg_id: "b", kasten: { links: 0.1, oben: 0.2, breite: 0.3, hoehe: 0.05 } } as unknown as Fundstelle;

describe("Rahmen an der Kostenzeile (#1407)", () => {
  it("die Zeile der Gesamtkosten bekommt einen Rahmen", () => {
    expect(rechnungsrahmen({ "gesamtkosten.2": stelle }).map((r) => [r.schluessel, r.beschriftung]))
      .toEqual([["gesamtkosten.2", "Kostenzeile"]]);
  });

  it("die Position traegt den Schluessel aus der Vorbelegung", () => {
    const q = lies("../rechnungsmaske.tsx");
    expect(q).toContain("...(zeile?.fundstelle_schluessel ? { fundstelle: zeile.fundstelle_schluessel } : {}),");
  });

  it("Kostenart und Betrag zeigen auf die Zeile, sonst bleibt es leer", () => {
    const q = lies("../rechnungsmaske.tsx");
    expect(q).toContain("/^position\\.(\\d+)\\.(kostenart|betrag)$/");
    expect(q).toContain("return stelle ? verbunden(stelle) : leert;");
    expect(q).toContain('(a.k.startsWith("position.") ? positionsstelle(a.k) : verbunden(a.k))');
  });

  it("auf dem Blatt steht eine Kostenzeile nur, wenn eine Position auf sie zeigt", () => {
    const q = lies("../rechnungsmaske.tsx");
    expect(q).toContain('!/^(gesamtkosten|zwischensumme)\\./.test(r.schluessel) || positionen.some((p) => p.fundstelle === r.schluessel)');
    expect(q).toContain("rahmen={gezeigteRahmen}");
  });

  it("der Schluessel geht nicht zum Server", () => {
    const q = lies("../rechnungsmaske.tsx");
    const entwurf = q.slice(q.indexOf("function alsEntwurf"), q.indexOf("function alsEntwurf") + 4000);
    expect(entwurf).not.toContain("fundstelle");
  });
});
