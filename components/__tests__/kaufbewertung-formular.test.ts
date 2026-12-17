// Das Formular der Bewertung vor dem Kauf: Lesen der Eingaben und der Weg
// zurueck. ADR 0349.

import { describe, expect, it } from "vitest";
import {
  artKommtVor, baujahrGesetzt, formularAus, landGewaehlt, zinsGesetzt, leeresFormular, mitPunkten, pruefe, schrittVon, zehntelAus,
} from "../kaufbewertung-formular";
import { vorgabeKaufbewertung } from "@/lib/finanzen/kaufbewertung-vorgaben";

describe("Kaufbewertungsformular", () => {
  it("verlangt Bezeichnung und Kaufpreis und fuehrt zu ihrem Schritt", () => {
    const { rumpf, fehler } = pruefe(leeresFormular("2026-10-13"));
    expect(rumpf).toBeNull();
    expect(Object.keys(fehler).sort()).toEqual(["bezeichnung", "grenzsteuersatz", "kaufpreis", "objektart", "tilgung", "zins", "zinsbindung"]);
    expect(schrittVon("bezeichnung")).toBe("objekt");
    expect(schrittVon("kaufpreis")).toBe("kauf");
    expect(schrittVon("wohnungen.miete")).toBe("miete");
    expect(schrittVon("stellplaetze.ruecklage")).toBe("kosten");
    expect(schrittVon("zins")).toBe("finanzierung");
    expect(schrittVon("grenzsteuersatz")).toBe("steuer");
  });

  it("liest Betraege, Saetze und Flaechen in Cent, Hundertstel und Zehntel", () => {
    const f = { ...leeresFormular("2026-10-13"), bezeichnung: "Musterstraße 1", kaufpreis: "285.000", "wohnungen.flaeche": "72,5", "wohnungen.miete": "11,50", zins: "3,8", tilgung: "2", zinsbindung: "10", anschlusszins: "4,8", grenzsteuersatz: "42", objektart: "objekt" };
    const { rumpf } = pruefe(f);
    expect(rumpf!.eingaben.kaufpreisCent).toBe(28_500_000);
    expect(rumpf!.eingaben.wohnungen.flaecheZehntel).toBe(725);
    expect(rumpf!.eingaben.wohnungen.mieteCent).toBe(1150);
    expect(rumpf!.eingaben.zinsHundertstel).toBe(380);
    // Die Vorbelegung bleibt, wo nichts getippt ist.
    expect(rumpf!.eingaben.notarHundertstel).toBe(100);
    expect(rumpf!.eingaben.zinsbindungJahre).toBe(10);
    expect(rumpf!.eingaben.kontofuehrungMonatCent).toBe(0);
  });

  it("nennt einen Fehler am Feld statt still mit null zu rechnen", () => {
    const f = { ...leeresFormular("2026-10-13"), bezeichnung: "x y", kaufpreis: "1", zins: "drei", "wohnungen.flaeche": "72,55" };
    const { fehler } = pruefe(f);
    expect(fehler.zins).toBeDefined();
    expect(fehler["wohnungen.flaeche"]).toBeDefined();
  });

  it("kommt aus einer gespeicherten Eingabe unveraendert zurueck", () => {
    const e = {
      ...vorgabeKaufbewertung("2024-06-01"),
      bundesland: "NW" as const,
      kaufpreisCent: 120_000_000,
      maklerHundertstel: 357,
      wohnungen: { ...vorgabeKaufbewertung("2024-06-01").wohnungen, anzahl: 6, flaecheZehntel: 4205, mieteCent: 1150, ruecklageCent: 80 },
    };
    const { rumpf } = pruefe(formularAus("Musterstraße 12", e));
    expect(rumpf).toEqual({ bezeichnung: "Musterstraße 12", eingaben: e });
  });

  it("zeigt eine Nutzungsart nur, wenn es sie gibt", () => {
    const f = { ...leeresFormular("2026-10-13"), "stellplaetze.anzahl": "2" };
    expect(artKommtVor(f, "stellplaetze")).toBe(true);
    expect(artKommtVor(f, "wgZimmer")).toBe(false);
    expect(zehntelAus("72")).toBe(720);
    expect(zehntelAus("abc")).toBeNull();
  });

  it("setzt ab tausend Punkte und laesst die Stellen nach dem Komma", () => {
    expect(mitPunkten("999")).toBe("999");
    expect(mitPunkten("1000")).toBe("1.000");
    expect(mitPunkten("1000000")).toBe("1.000.000");
    expect(mitPunkten("1.0000")).toBe("10.000");
    expect(mitPunkten("12345,67")).toBe("12.345,67");
    expect(mitPunkten("")).toBe("");
    expect(zehntelAus("1.250,5")).toBe(12505);
  });

  it("ersetzt die Grunderwerbsteuer beim Land nur, solange sie nicht selbst geaendert ist", () => {
    const nrw = landGewaehlt(leeresFormular("2026-10-13"), "NW");
    expect(nrw.grunderwerbsteuer).toBe("6,50");
    expect(landGewaehlt(nrw, "BY").grunderwerbsteuer).toBe("3,50");
    const eigen = { ...nrw, grunderwerbsteuer: "6,00" };
    expect(landGewaehlt(eigen, "BY").grunderwerbsteuer).toBe("6,00");
  });

  it("laesst den Anschlusszins dem Sollzins folgen, bis er selbst geaendert ist", () => {
    const f = { ...leeresFormular("2026-10-13"), zins: "3,50", anschlusszins: "4,50" };
    expect(zinsGesetzt(f, "3,8").anschlusszins).toBe("4,80");
    expect(zinsGesetzt({ ...f, anschlusszins: "6,00" }, "3,8").anschlusszins).toBe("6,00");
  });

  it("laesst die persoenlichen Angaben leer und verlangt sie", () => {
    const f = leeresFormular("2026-10-13");
    expect([f.zins, f.tilgung, f.zinsbindung, f.anschlusszins, f.grenzsteuersatz]).toEqual(["", "", "", "", ""]);
    expect(f.notar).toBe("1,00");
    const ohneBindung = pruefe({ ...f, zinsbindung: "0" }).fehler;
    expect(ohneBindung.anschlusszins).toBeUndefined();
    expect(pruefe({ ...f, zinsbindung: "10" }).fehler.anschlusszins).toBeDefined();
  });

  it("verlangt bei einer Eigentumswohnung das Hausgeld und liest es", () => {
    const f = { ...leeresFormular("2026-10-13"), objektart: "wohnung" };
    expect(pruefe(f).fehler.hausgeld).toBeDefined();
    const g = { ...f, bezeichnung: "x y", kaufpreis: "200.000", zins: "3", tilgung: "2", zinsbindung: "0", grenzsteuersatz: "42",
      hausgeld: "350", hausgeldUmlagefaehig: "200", hausgeldRuecklage: "80" };
    const e = pruefe(g).rumpf!.eingaben;
    expect([e.objektart, e.hausgeldCent, e.hausgeldUmlagefaehigCent, e.hausgeldRuecklageCent]).toEqual(["wohnung", 35_000, 20_000, 8_000]);
  });

  it("laesst die Gebaeudeabschreibung dem Baujahr folgen, bis sie selbst geaendert ist", () => {
    const f = leeresFormular("2026-10-13");
    expect(baujahrGesetzt(f, "1910").afaGebaeude).toBe("2,50");
    expect(baujahrGesetzt(baujahrGesetzt(f, "1910"), "2024").afaGebaeude).toBe("3,00");
    expect(baujahrGesetzt({ ...f, afaGebaeude: "4,00" }, "2024").afaGebaeude).toBe("4,00");
  });

  it("begrenzt die Steigerungen auf 10 Prozent im Jahr", () => {
    expect(pruefe({ ...leeresFormular("2026-10-13"), wertsteigerung: "20" }).fehler.wertsteigerung).toBe("Höchstens 10 Prozent im Jahr.");
    expect(pruefe({ ...leeresFormular("2026-10-13"), wertsteigerung: "2,0" }).fehler.wertsteigerung).toBeUndefined();
  });
});
