import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung";
import { feldteile } from "@/app/anbindung/meldung";
import { objektfehlerVomServer, objektstelle } from "@/components/objektformular";
import { freierMangel, mangel } from "@/lib/meldungen";

/* ===========================================================================
   ADR 0334, Punkt 5; Issue #983: Maengel am Objekt rot an ihrem Feld. Die
   Felder des Servers sind die von `Objektaenderung`; eine Einheit zaehlt ab 1
   in der Reihenfolge, in der sie geschickt wurde.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const gesendet = ["e-a", "e-b"];

describe("Welche Stelle ein Feld des Servers meint", () => {
  it("Felder des Hauses", () => {
    expect(objektstelle(feldteile("verbrauchsanteil_heizung"), gesendet)).toBe("objekt.verbrauchsanteil_heizung");
    expect(objektstelle(feldteile("bezeichnung"), gesendet)).toBe("objekt.bezeichnung");
    expect(objektstelle(feldteile("strasse"), gesendet)).toBeNull();
  });
  it("Felder einer Einheit ueber ihren Schluessel", () => {
    expect(objektstelle(feldteile("einheiten.2.wohnflaeche_m2"), gesendet)).toBe("e-b.wohnflaeche_m2");
    expect(objektstelle(feldteile("einheiten.1.miteigentumsanteil"), gesendet)).toBe("e-a.miteigentumsanteil");
    expect(objektstelle(feldteile("einheiten.1.bezeichnung"), gesendet)).toBe("e-a.bezeichnung");
  });
  it("keine Stelle: unbekannte Einheit, Mietverhaeltnis, unbekanntes Feld", () => {
    expect(objektstelle(feldteile("einheiten.3.wohnflaeche_m2"), gesendet)).toBeNull();
    expect(objektstelle(feldteile("einheiten.1.mietverhaeltnisse.1.ende"), gesendet)).toBeNull();
    expect(objektstelle(feldteile("einheiten.1.etage"), gesendet)).toBeNull();
  });
});

describe("Die Saetze des Servers je Stelle", () => {
  it("aus maengel_mit_kennung", () => {
    const m = [
      freierMangel("Einheit „DG“: die Wohnfläche ist 0. Entweder eine Zahl größer null oder gar keine.", "einheiten.2.wohnflaeche_m2"),
      mangel("angabe_fehlt", { angabe: "objekt_bezeichnung" }, "bezeichnung"),
    ];
    const f = new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, m.map((x) => x.satz), { maengel_mit_kennung: m });
    expect(objektfehlerVomServer(f, gesendet)).toEqual({
      "e-b.wohnflaeche_m2": m[0].satz,
      "objekt.bezeichnung": "Die Bezeichnung des Objekts fehlt.",
    });
  });
});

describe("Formular und Seiten", () => {
  const formular = lies("../objektformular.tsx");
  it("das Formular zeigt den Satz des Servers, wo die eigene Pruefung nichts sagt", () => {
    expect(formular).toContain("fehler={serverFehler?.[`${e.schluessel}.wohnflaeche_m2`]}");
    expect(formular).toContain("fehler={serverFehler?.[`${e.schluessel}.miteigentumsanteil`]}");
    expect(formular).toContain('fehler={anteilFehler(o.verbrauchsanteil_heizung) ?? serverFehler?.["objekt.verbrauchsanteil_heizung"]}');
  });
  it.each([
    "../../app/einrichtung/objekt/page.tsx",
    "../../app/einrichtung/upload/objekte/page.tsx",
    "../../app/(anwendung)/objekte/[id]/page.tsx",
  ])("%s reicht die Saetze ans Formular, die uebrigen an die Liste, und springt ins erste rote Feld", (pfad) => {
    const q = lies(pfad);
    expect(q).toContain("objektfehlerVomServer(");
    expect(q).toContain("stelle={amFeld ? (t) => objektstelle(t, amFeld.gesendet) : undefined}");
    expect(q).toContain("document.querySelector<HTMLElement>('[aria-invalid=\"true\"]')");
  });
  it("auf der Objektseite zaehlt beim Speichern je Block die Reihenfolge, in der die Einheiten gingen", () => {
    const q = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(q).toContain("gesendet = einheitenFuer(ausObjekt(frisch).einheiten).map((x) => x.schluessel);");
  });
  it("das Mietende vor dem Mietbeginn benennt beides (ADR 0334, Punkt 4)", () => {
    expect(lies("../mietverhaeltnisse-erfassung.tsx")).toContain('"Das Mietende liegt vor dem Mietbeginn."');
  });
  it("der Nachbau meldet eine Wohnflaeche von null mit Feld", () => {
    expect(lies("../../app/anbindung/mock.ts")).toContain("`einheiten.${i + 1}.wohnflaeche_m2`");
  });
});
