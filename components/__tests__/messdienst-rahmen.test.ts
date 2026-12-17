import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { rechnungsrahmen, rechnungsstelle } from "@/app/texte/rechnungsstellen";
import type { Fundstelle } from "@/app/anbindung";

/* Nico, 2026-10-30, an einer Messdienstabrechnung (Minol): Darueberfahren
   zeigte links nichts. Der Server liest sie mit dem Fragebogen
   `messdienstabrechnung` (lib/beleg/verankerung.ts), dessen Stellen anders
   heissen als die einer Rechnung: `einheitsbetrag.3`, nicht
   `position.1.betrag`. Die Seite kannte nur die Rechnungsnamen; ausser dem
   Lieferanten bekam nichts einen Rahmen. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const stelle = { seite: 1, beleg_id: "b", kasten: { links: 0.1, oben: 0.2, breite: 0.3, hoehe: 0.05 } } as unknown as Fundstelle;

describe("Rahmen einer Messdienstabrechnung", () => {
  it("Betrag je Einheit und Kostenzeile haben einen Rahmen, die Nutzer nicht", () => {
    expect(rechnungsstelle("einheitsbetrag.3")).toBe("Betrag je Einheit");
    /* Seit #1407 auch die Zeile der Gesamtkosten: auf sie zeigt die Position. */
    expect(rechnungsstelle("gesamtkosten.1")).toBe("Kostenzeile");
    expect(rechnungsstelle("nutzer.1")).toBeNull();
    expect(rechnungsrahmen({ lieferant: stelle, "einheitsbetrag.2": stelle }).map((r) => r.schluessel)).toEqual(["lieferant", "einheitsbetrag.2"]);
  });

  it("das Feld zeigt auf die eine Zeile, aus der der Betrag unverändert stammt", () => {
    const q = lies("../rechnungsmaske.tsx");
    expect(q).toContain("const quelle = gleich && lesung.quellen?.zeilen.length === 1 ? lesung.quellen.zeilen[0] : null;");
    /* Ohne Quelle leert es die Markierung, statt die vorige stehen zu lassen. */
    expect(q).toContain("(quelle ? verbunden(quelle) : leert)");
    expect(q.match(/<div \{\.\.\.griffe\} className=\{"px-a2 -mx-a2 " \+ aktivKlasse\}>/g)).toHaveLength(2);
  });
});
