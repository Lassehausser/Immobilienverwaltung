import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { einheitWahltext, mieterDerVertraege, mieterHeute } from "@/app/texte/einheitwahl";

/* #1653, mit Nico am 2026-11-11 abgestimmt:
   1. Nach „Übernehmen“ klappt die Rechnung zu und leuchtet kurz gruen, die
      naechste klappt auf; unter 0,3 s. Bei reduzierter Bewegung nur das Gruen.
   2. Der Verweis zur Praxis sagt, wohin er fuehrt: „In der Abrechnung
      nachsehen“, beim Vorjahr „… des Vorjahres …“, sonst keiner.
   4. In der Einheitenwahl alle Mieter am Leistungstag, Hauptmieter zuerst,
      mehrere Mietverhaeltnisse mit „danach“. */

const person = (vorname: string, nachname: string, rolle: string) => ({ vorname, nachname, rolle });

describe("Einheitenwahl: wer am Leistungstag dort wohnte (#1653, Punkt 4)", () => {
  const paar = {
    hauptmieter: { vorname: "Anna", nachname: "Muster" },
    mieter: [person("Ben", "Muster", "mitmieter"), person("Anna", "Muster", "hauptmieter")],
  };

  it("alle Mieter, Hauptmieter zuerst", () => {
    expect(einheitWahltext({ bezeichnung: "1. OG mitte" }, 1, mieterDerVertraege([paar])))
      .toBe("Anna Muster und Ben Muster (1. OG mitte)");
  });

  it("zwei Mietverhältnisse im Zeitraum: „danach“", () => {
    const spaeter = { hauptmieter: { vorname: "Carl", nachname: "Beispiel" } };
    expect(einheitWahltext({ bezeichnung: "EG" }, 1, mieterDerVertraege([paar, spaeter])))
      .toBe("Anna Muster und Ben Muster, danach Carl Beispiel (EG)");
  });

  it("dieselben Mieter in zwei Verträgen hintereinander nur einmal", () => {
    expect(mieterDerVertraege([paar, paar])).toEqual(["Anna Muster und Ben Muster"]);
  });

  it("niemand im Zeitraum: nur die Lage", () => {
    expect(einheitWahltext({ bezeichnung: "EG" }, 1, mieterDerVertraege([]))).toBe("EG");
  });

  it("ohne Leistungszeitraum: alle Mieter von heute", () => {
    expect(mieterHeute({ bezeichnung: "EG", mietverhaeltnisse: [{ ...paar, aktuell: true }] })).toEqual(["Anna Muster", "Ben Muster"]);
  });

  it("die Maske übergibt an jeder Wahl mit Position, wer am Leistungstag dort wohnte", () => {
    const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
    expect(maske.match(/einheitWahltext\(e, ei \+ 1, werAmLeistungstag\(e, p\)\)/g)?.length).toBe(5); // seit ADR 0510 auch beim Herausnehmen
    /* Welche Mietverhaeltnisse, sagt der Kern. */
    const fn = maske.slice(maske.indexOf("function werAmLeistungstag"), maske.indexOf("const MEHRERE_EINHEITEN"));
    expect(fn).toContain("zeitraeumeJeMieter(e.mietverhaeltnisse, { von: p.von, bis: p.bis })");
  });
});

describe("Verweis zur Praxis (#1653, Punkt 2)", () => {
  const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
  it("sagt, wohin er führt, und fehlt ohne Abrechnung", () => {
    expect(maske).not.toContain("Zum Dokument, aus dem die Praxis stammt");
    expect(maske).toContain('g?.quelleBelegId && (g.herkunft === "eigene_abrechnung" || g.herkunft === "vorjahr")');
    expect(maske).toContain('g.herkunft === "vorjahr" ? "In der Abrechnung des Vorjahres nachsehen" : "In der Abrechnung nachsehen"');
  });
});

describe("Übernehmen: zuklappen, grün, die nächste klappt auf (#1653, Punkt 1)", () => {
  const seite = readFileSync(new URL("../../app/(anwendung)/belege/pruefen/page.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

  it("die Seite setzt beide Klassen", () => {
    expect(seite).toContain('(frisch === e.id ? " uebernommen-leuchtet" : "")');
    expect(seite).toContain('className={auf ? "aufklappen" : "hidden"}');
    expect(seite).toMatch(/function weiterNach\(id: string\) \{\s*if \(id !== aktuelle\) return;\s*setFrisch\(id\);/);
  });

  it("zusammen unter 0,3 s", () => {
    const dauer = (klasse: string) => {
      const block = css.slice(css.indexOf(`.${klasse} {`), css.indexOf("}", css.indexOf(`.${klasse} {`)));
      return Math.max(...[...block.matchAll(/(\d+)ms(?:\s+[^,;]*?\s+(\d+)ms)?/g)].map((m) => Number(m[1]) + Number(m[2] ?? 0)));
    };
    expect(dauer("uebernommen-leuchtet")).toBeLessThan(300);
    expect(dauer("aufklappen")).toBeLessThan(300);
  });

  it("bei reduzierter Bewegung bleibt das Grün, ohne Ablauf", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.uebernommen-leuchtet \{\s*background-color:/);
  });
});
