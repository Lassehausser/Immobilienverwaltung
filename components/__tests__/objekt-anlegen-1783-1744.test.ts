import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { kartenkopf, offeneReihe } from "../rechnungsreihe";
import { zurAbrechnung } from "@/app/texte/pruefenseite";
import { kostenart, type Beleg } from "@/app/anbindung";

/* ===========================================================================
   „Objekt anlegen“ bis zur Abrechnung (#1783, #1744 Teil 2, Nico am
   2026-11-18).
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const anlegen = lies("../objekt-aus-unterlagen.tsx");
const pruefen = lies("../../app/(anwendung)/belege/pruefen/page.tsx");

function beleg(teil: Partial<Beleg>): Beleg {
  return {
    id: "b", erstellt_am: "2026-01-01T00:00:00Z", kostenbeleg: true, vom_nutzer_geprueft: false, status: "gelesen",
    lesefehler: null, dokumentart: "rechnung", lieferant: "", rechnungsdatum: null, bruttobetrag_cent: null, positionen: [],
    objekt_id: "o1", ...teil,
  } as unknown as Beleg;
}

describe("Objekt anlegen (#1744, Teil 2)", () => {
  it("die Karte zur letzten Abrechnung steht vor dem Knopf „Rechnungen prüfen“", () => {
    expect(anlegen.indexOf("{abrechnungKarte ? (")).toBeGreaterThan(0);
    expect(anlegen.indexOf("{abrechnungKarte ? (")).toBeLessThan(anlegen.indexOf("<Verweisknopf href={`/belege/pruefen?von=objekt-neu${rechnungenPruefenFilter}`}"));
  });
  it("der Knopf erscheint erst, wenn die Abrechnung gelesen oder uebersprungen ist", () => {
    expect(anlegen).toContain("const abrechnungKarte = haeuser.length > 0 && alleEntschieden && !abrechnungWeg && ersteAbrechnung === null;");
    expect(anlegen).toContain("offeneRechnungen.length > 0 && !abrechnungKarte");
  });
  it("Ueberspringen holt die Zahlen neu, statt sie zu zaehlen", () => {
    expect(anlegen).toContain("setAbrechnungWeg(true); void rechnungenZuordnen();");
  });
});

describe("Rechnungen pruefen aus „Objekt anlegen“ (#1783)", () => {
  it("Punkt 1: nur das neue Objekt, bei mehreren fragt die Seite", () => {
    expect(anlegen).toContain("`&objekt=${encodeURIComponent(imKasten[0]!.id)}`");
    expect(anlegen).not.toContain('href="/belege/pruefen?von=objekt-neu&alle=1"');
  });
  it("Hausgeld- und Messdienstabrechnungen stehen vorn, sonst die aelteste zuerst", () => {
    const reihe = offeneReihe([
      beleg({ id: "r1", erstellt_am: "2026-01-01T00:00:00Z", lieferant: "" }),
      beleg({ id: "h1", erstellt_am: "2026-03-01T00:00:00Z", dokumentart: "hausgeldabrechnung" }),
      beleg({ id: "r2", erstellt_am: "2026-02-01T00:00:00Z" }),
      beleg({ id: "m1", erstellt_am: "2026-02-15T00:00:00Z", dokumentart: "messdienstabrechnung" }),
    ]);
    expect(reihe.map((b) => b.id)).toEqual(["m1", "h1", "r1", "r2"]);
  });
  it("Punkt 4: Lieferant, sonst Kostenart, nie der gebildete Name", () => {
    const mit = kartenkopf(beleg({ lieferant: "Stadtwerke", rechnungsdatum: "2026-03-15", bruttobetrag_cent: 34120, positionen: [{ kostenart_code: "allgemeinstrom" }] as never }));
    expect(mit.titel).toBe("Stadtwerke");
    const strom = kostenart("allgemeinstrom")!.bezeichnung;
    expect(mit.zeile).toBe(`15.03.2026 · 341,20 EUR · ${strom}`);
    const ohne = kartenkopf(beleg({ rechnungsdatum: "2026-03-15", bruttobetrag_cent: 34120, positionen: [{ kostenart_code: "allgemeinstrom" }] as never }));
    expect(ohne.titel).toBe(strom);
    expect(ohne.zeile).toBe("15.03.2026 · 341,20 EUR");
    expect(kartenkopf(beleg({})).titel).toBe("Rechnung ohne Absender");
    expect(pruefen).not.toContain("b.lieferant.trim() || b.name");
  });
  it("Punkt 5: am Ende ein Knopf zur Abrechnung, das Jahr vom Server", () => {
    expect(zurAbrechnung("2025/26")).toBe("Zur Abrechnung 2025/26");
    expect(zurAbrechnung(null)).toBe("Zur Abrechnung");
    expect(pruefen).toContain('<ZurAbrechnung objektId={einObjektFertig} rueckziel={hierMitAbfrage} />');
    expect(pruefen).toContain('auswahl.ids.length === 1 && gruppen.length === 0 && !ohneObjektAuf');
    expect(anlegen).toContain('<ZurAbrechnung objektId={imKasten[0]!.id} rueckziel="/objekte/neu" />');
    const knopf = lies("../zur-abrechnung.tsx");
    expect(knopf).toContain("api().offenePunkteLesen()");
    expect(knopf).toContain("x.zeitraum_von === p.zeitraum.von");
    expect(knopf).toContain("`/abrechnungen?objekt=${encodeURIComponent(objektId)}`");
  });
});
