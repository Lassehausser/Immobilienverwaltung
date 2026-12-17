import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formatiert } from "../blattpruefer";

/* ===========================================================================
   Issue #1651, ADR 0487: Wohnungen ohne Anschluss an die Zentralheizung.
   Zwei Angaben an der Wohnung, das gelesene Nein auf dem Pruefbildschirm des
   Vertrags (immer „prüfen“, nur an eine neue Einheit), und die Wartungsfrage
   der eigenen Therme in der Abrechnung. Entwurf mit Nico am 2026-11-12.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const formular = lies("../objektformular.tsx");
const pruef = lies("../pruefbildschirm.tsx");
const wege = lies("../hinderniswege.tsx");
const http = lies("../../app/anbindung/http.ts");

describe("Zentralheizung an der Wohnung", () => {
  it("das Formular laedt den Stand und schickt ihn zurueck, Vorgabe ja", () => {
    expect(formular).toContain("an_zentralheizung: e.an_zentralheizung !== false, warmwasser_zentral: e.warmwasser_zentral !== false");
    expect(formular).toContain("an_zentralheizung: e.an_zentralheizung, warmwasser_zentral: e.warmwasser_zentral,");
    expect(formular).toContain("an_zentralheizung: true, warmwasser_zentral: true,");
  });
  it("die beiden Kaestchen stehen nur bei einer zentralen Heizung im Haus", () => {
    expect(formular).toMatch(/\{mitHeizung \? \(\s*<>\s*<Kontrollkaestchen className="mt-a2" beschriftung="Hängt an der Zentralheizung"/);
    expect(formular).toContain('beschriftung="Warmwasser kommt aus der zentralen Anlage"');
  });
});

describe("Das Nein auf dem Pruefbildschirm des Vertrags", () => {
  it("zwei freiwillige Zeilen, nur bei einer neuen Einheit", () => {
    expect(pruef).toContain('{ beschriftung: "Zentralheizung", felder: ["an_zentralheizung"], form: "janein", eingabe: "janein", optional: true }');
    expect(pruef).toContain('{ beschriftung: "Warmwasser zentral", felder: ["warmwasser_zentral"], form: "janein", eingabe: "janein", optional: true }');
    expect(pruef).toContain('.filter((g) => g.z.eingabe !== "janein" || wohnungWahl === "neu")');
  });
  it("uebernommen wird nur, was dasteht", () => {
    expect(pruef).toMatch(/janein\(wert\("an_zentralheizung"\)\) !== null \? \{ an_zentralheizung:/);
    expect(pruef).toMatch(/janein\(wert\("warmwasser_zentral"\)\) !== null \? \{ warmwasser_zentral:/);
  });
  it("Ja und Nein stehen als Wort da", () => {
    expect(formatiert("janein", "nein")).toBe("Nein");
    expect(formatiert("janein", "ja")).toBe("Ja");
  });
});

describe("Die Wartungsfrage in der Abrechnung", () => {
  it("die Frage des Rechenkerns bekommt zwei Antworten", () => {
    expect(wege).toContain('h.kennung === "therme_wartung_frage" && h.mietverhaeltnis_id');
    expect(wege).toContain('thermeWartungSetzen(mietverhaeltnisId, antwort)');
    expect(wege).toContain("Mieter tragen selbst");
  });
  it("die Anbindung schickt die Antwort an die Route des Servers", () => {
    expect(http).toContain("pfad(ZUGANG.thermeWartungSetzen, { id: mietverhaeltnisId })");
    expect(http).toContain("koerper: { wartung_eigene_therme: antwort }");
  });
});
