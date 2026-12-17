import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gueltigesRueckziel, mitRueckziel, rueckzielAus, rueckzielText } from "@/app/rueckziel";

/* #1041, ADR 0373: ein Rückziel ist nur ein Pfad im Produkt. */
describe("Rückziel", () => {
  it("nimmt nur Pfade der bekannten Bereiche", () => {
    expect(gueltigesRueckziel("/abrechnungen/o1:2025/pruefen")).toBe("/abrechnungen/o1:2025/pruefen");
    expect(gueltigesRueckziel("/abrechnungen/o1%3A2025/pruefen")).toBe("/abrechnungen/o1%3A2025/pruefen");
  });
  it("verwirft fremde Adressen", () => {
    for (const x of ["https://boese.example", "//boese.example", "/\\boese", "/agb", "javascript:alert(1)", "", null]) expect(gueltigesRueckziel(x)).toBeNull();
    expect(gueltigesRueckziel("/start")).toBe("/start");
    expect(gueltigesRueckziel("/objekte/o1/mietverhaeltnisse")).toBe("/objekte/o1/mietverhaeltnisse");
    // Befund 10 der zweiten Sicherheitspruefung: Punkte und doppelte
    // Schraegstriche mitten im Pfad, auch kodiert.
    for (const x of [
      "/start/../..//boese.example", "/start/..", "/start/./x", "/start//boese.example",
      "/start/%2e%2e/%2e%2e//boese.example", "/start/%2E%2E", "/start/%2F%2Fboese.example",
      "/start/%5Cboese", "/start/%0d%0aSet-Cookie:x", "/start/%E0%A4%A",
    ]) expect(gueltigesRueckziel(x), x).toBeNull();
    // Punkte in einem Abschnitt, Anfrage und Anker bleiben erlaubt.
    expect(gueltigesRueckziel("/belege/r.pdf")).toBe("/belege/r.pdf");
    expect(gueltigesRueckziel("/start?a=..//x#y")).toBe("/start?a=..//x#y");
  });
  it("hängt an und liest zurück, ?zurueck=abschluss geht darin auf", () => {
    expect(mitRueckziel("/belege/neu", "/start")).toBe("/belege/neu?rueckziel=%2Fstart");
    expect(mitRueckziel("/objekte/o1?einheit=e1", "/start")).toBe("/objekte/o1?einheit=e1&rueckziel=%2Fstart");
    expect(mitRueckziel("/belege/neu", "https://boese.example")).toBe("/belege/neu");
    expect(rueckzielAus(new URLSearchParams("rueckziel=%2Fstart"))).toBe("/start");
    expect(rueckzielAus(new URLSearchParams("zurueck=abschluss"))).toBe("/einrichtung/abschluss");
    expect(rueckzielText("/abrechnungen/x/pruefen")).toBe("Zurück zur Abrechnung");
  });
});

describe("Im Abrechnungslauf", () => {
  const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  it("der Rahmen zeigt den Knopf, die Hinderniswege tragen das Rückziel", () => {
    expect(lies("../../app/(anwendung)/layout.tsx")).toContain("<Rueckknopf />");
    expect(lies("../hinderniswege.tsx").match(/rueckziel="hier"/g)?.length).toBeGreaterThanOrEqual(10);
    expect(lies("../abrechnung-an-mieter.tsx").match(/rueckziel="hier"/g)).toHaveLength(3);
  });
});
