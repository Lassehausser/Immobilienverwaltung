import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { kartenname, ohneKarte, mitKarte, nachZusammenfassen, zusammenfassbar, TRENNGRUND_SATZ } from "../positionswerkzeuge";
import { katalogVorschlag, vorschlagsknopf, bisNachVon } from "../rechnungsmaske";
import { rechnungsstelle } from "@/app/texte/rechnungsstellen";
import { fasseZeilenZusammen, KALENDERJAHR } from "@/lib/rechnen";
import type { PositionEntwurf } from "@/lib/vertrag";

const lies = (d: string) => readFileSync(join(__dirname, d), "utf8");

describe("#1039 Punkt 1: Karten mit Namen und Rückgängig", () => {
  it("nennt Kostenart und Betrag, sonst den Wortlaut, zuletzt die Nummer", () => {
    expect(kartenname({ kostenart_code: "gebaeudereinigung", betrag: "95,20" }, 3)).toBe("Gebäudereinigung und Ungezieferbekämpfung · 95,20 €");
    expect(kartenname({ kostenart_code: "", betrag: "12,00", wortlaut: "Fahrtkosten" }, 2)).toBe("Fahrtkosten · 12,00 €");
    expect(kartenname({ kostenart_code: "", betrag: "" }, 4)).toBe("Position 4");
  });
  it("setzt eine entfernte Karte an dieselbe Stelle zurück", () => {
    const liste = [{ schluessel: "a" }, { schluessel: "b" }, { schluessel: "c" }];
    const { liste: ohne, entfernt } = ohneKarte(liste, "b", (_k, i) => `Nr ${i}`);
    expect(ohne.map((k) => k.schluessel)).toEqual(["a", "c"]);
    expect(entfernt?.name).toBe("Nr 2");
    expect(mitKarte(ohne, entfernt!).map((k) => k.schluessel)).toEqual(["a", "b", "c"]);
    expect(mitKarte([], entfernt!).map((k) => k.schluessel)).toEqual(["b"]);
  });
});

describe("#1039 Punkt 2: „Unser Vorschlag“ nur ohne bekannten Schlüssel", () => {
  const vorlage = (code: string, k: string | null) => ({ kostenart_code: code, vorbelegung: null, ohne_vorbelegung: null, katalog_vorschlag: k });
  it("folgt dem Server, sobald er Vorlagen schickt", () => {
    const praxis = { vorlagen: [vorlage("grundsteuer", null), vorlage("gebaeudereinigung", "wohnflaeche")] } as never;
    expect(katalogVorschlag(praxis, "grundsteuer")).toBeNull();
    expect(katalogVorschlag(praxis, "gebaeudereinigung")).toBe("wohnflaeche");
    expect(katalogVorschlag(praxis, "unbekannt")).toBeNull();
  });
  it("beschriftet den Knopf mit dem Schlüssel", () => {
    expect(vorschlagsknopf("wohnflaeche")).toBe("Vorschlag: nach Wohnfläche");
    expect(lies("../rechnungsmaske.tsx")).not.toContain("Unser Vorschlag:");
  });
});

describe("#1039 Punkt 5: „bis“ folgt „von“", () => {
  it("füllt „bis“, solange es leer oder gleich dem alten „von“ ist", () => {
    expect(bisNachVon({ von: "", bis: "" }, "2025-09-06")).toEqual({ bis: "2025-09-06" });
    expect(bisNachVon({ von: "2025-09-06", bis: "2025-09-06" }, "2025-09-08")).toEqual({ bis: "2025-09-08" });
    expect(bisNachVon({ von: "2025-09-06", bis: "2025-12-31" }, "2025-09-08")).toEqual({});
    expect(bisNachVon({ von: "2025-09-06", bis: "2025-09-10" }, "2025-09-20")).toEqual({ bis: "2025-09-20" });
  });
  it("sagt am Feld, dass es leer bleiben darf", () => {
    /* Seit #1198 nur „bis“: gleicher Tag heisst ein Tag (Lasse, Frage 9). */
    expect(lies("../rechnungsmaske.tsx")).toContain('beschriftung="bis"');
  });
});

describe("#1039 Punkt 7: Zeilen zusammenfassen", () => {
  const zeile = (betrag: number, von: string, bis: string): PositionEntwurf => ({
    kostenart_code: "gebaeudereinigung", betrag_cent: betrag, leistungszeitraum_von: von, leistungszeitraum_bis: bis,
    umlageschluessel: "wohnflaeche", einheit_id: null, klaerung_antwort: null, betraege_je_einheit: [],
  } as PositionEntwurf);
  it("ersetzt die Zeilen einer Gruppe durch eine neue und lässt die übrigen stehen", () => {
    const eingabe = [zeile(9520, "2025-09-08", "2025-09-08"), zeile(9520, "2025-10-08", "2025-10-08")];
    const ergebnis = fasseZeilenZusammen(eingabe, KALENDERJAHR);
    const formular = ["f0", "f1"];
    const raus = nachZusammenfassen(formular, ergebnis, (z) => `neu:${z.betrag_cent}`);
    expect(raus).toEqual(["neu:19040"]);
  });
  it("bietet den Knopf nur bei zwei Zeilen derselben Kostenart an", () => {
    expect(zusammenfassbar([{ kostenart_code: "a" }, { kostenart_code: "b" }])).toBe(false);
    expect(zusammenfassbar([{ kostenart_code: "a" }, { kostenart_code: "a" }])).toBe(true);
  });
  it("hat einen Satz je Trenngrund, ohne „Bitte“", () => {
    for (const s of Object.values(TRENNGRUND_SATZ)) expect(s).not.toMatch(/Bitte/);
  });
});

describe("#1038 und #793", () => {
  it("zeigt den Hinweis zur Aufstellung", () => {
    /* Wortlaut seit dem 2026-10-21 (ADR 0409). */
    expect(lies("../rechnungsmaske.tsx")).toContain("Gelesen als Aufstellung mehrerer Rechnungen.");
  });
  it("gibt dem Zeitraum einer Zeile einen Rahmen", () => {
    expect(rechnungsstelle("position.2.zeitraum")).toBe("Position 2, Zeitraum");
    expect(rechnungsstelle("position.2.betrag")).toBe("Position 2");
  });
});
