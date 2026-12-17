import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { centAusMitVorzeichen } from "@/app/anbindung/format";
import { anteilHerkunftSatz } from "@/components/anteile";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Feld, zahlenfeldEingabe } from "@/components/feld";

/* #1192 (gleiche Positionen, „steht schon“ weg, Anteile in Euro) und #1092
   (Rabatt mit Minus) in der Rechnungsmaske. */
const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("#1192: gleiche Positionen und Kostenart", () => {
  it("nach der Wahl der Vorschlag aus dem Kern, nie still gesetzt", () => {
    expect(q).toContain("const g = code ? gleicheZeilen(zeilen, i) : null;");
    expect(q).toContain("if (q && !q.kostenart_code && centAusMitVorzeichen(q.betrag) === vorschlagHier.betrag_cent) {");
    expect(q).toContain("kostenartSetzen(q, vorschlagHier.code);");
    expect(q).toContain("gleichVorschlag.code === p.kostenart_code ? gleichVorschlag : null;");
    expect(q).toContain(">Nein</Textknopf>");
  });
  it("„… steht schon in Position N“ ist aus der Rechnungsmaske weg", () => {
    expect(q).not.toContain("steht schon in Position ${");
    expect(q).not.toContain("hinweis={doppelt}");
  });
  it("Anteile aus der Abrechnung als Euro (Notiz 32), gemerkte unveraendert", () => {
    const v = { anteile: [{ einheit_id: "a", anteil: 1390 }, { einheit_id: "b", anteil: 927 }, { einheit_id: "c", anteil: 0 }], herkunft: "abrechnung" as const, gemerkt: false, zeitraum_von: "2024-08-01", zeitraum_bis: "2025-07-31", quelle_beleg_ids: [], noch_nicht_geprueft: true };
    expect(anteilHerkunftSatz(v)).toBe("13,90 € / 9,27 € aus Ihrer Abrechnung 01.08.2024–31.07.2025, noch nicht geprüft. Sie können sie ändern.");
    expect(anteilHerkunftSatz({ ...v, herkunft: "hand" })).toBe("Anteile wie bei einer früheren Rechnung dieser Kostenart. Sie können sie ändern.");
  });
});

describe("#1092: Rabatt mit Minus", () => {
  it("liest ein Minus nur hier, sonst wie centAus", () => {
    expect(centAusMitVorzeichen("-15,00")).toBe(-1500);
    expect(centAusMitVorzeichen("− 9,52")).toBe(-952);
    expect(centAusMitVorzeichen("95,20")).toBe(9520);
    expect(centAusMitVorzeichen("-")).toBeNull();
  });
  it("die Rabattzeile geht mit Minus hinaus, nicht als 0", () => {
    expect(q).toContain("betrag_cent: (einzeln ? bruttoCent : centAusMitVorzeichen(p.betrag)) ?? 0,");
    expect(q).toContain("centAusMitVorzeichen(p.betrag)),");
  });
  it("gerechneter Rabatt traegt „prüfen“, ein weiterer Teil misst an seiner Ausgangszeile", () => {
    expect(q).toContain('if (teil[2] === "betrag" && p?.nachlass?.gerechnet) return "schwach";');
    expect(q).toContain('const nr = teil[2] === "betrag" && p?.nachlass?.aus_zeile ? p.nachlass.aus_zeile : p?.lesung;');
    expect(q).toContain('beschriftung: rabatt ? "Rabatt" : "Betrag",');
  });
});

describe("Durchsicht vom 2026-10-19 (Lasse an #1243)", () => {
  it("das Betragsfeld laesst ein getipptes Minus stehen, jedes andere Zahlenfeld nicht", () => {
    /* Die Funktion, durch die jede Eingabe des Feldes geht (`beiEingabe`). */
    expect(zahlenfeldEingabe("-15,00", "decimal", true)).toBe("-15,00");
    expect(zahlenfeldEingabe("-9,5x2", "decimal", true)).toBe("-9,52");
    expect(zahlenfeldEingabe("-15,00", "decimal")).toBe("15,00");
    expect(zahlenfeldEingabe("1-5", "decimal", true)).toBe("15");
  });
  it("mit Vorzeichen die volle Tastatur, sonst die Zahlentastatur", () => {
    const mit = renderToStaticMarkup(createElement(Feld, { beschriftung: "Betrag", inputMode: "decimal", mitVorzeichen: true, value: "-9,52", onChange: () => {} }));
    const ohne = renderToStaticMarkup(createElement(Feld, { beschriftung: "Betrag", inputMode: "decimal", value: "9,52", onChange: () => {} }));
    expect(mit).toContain('inputMode="text"');
    expect(ohne).toContain('inputMode="decimal"');
    expect(q).toContain("inputMode=\"decimal\"\n            mitVorzeichen");
  });
  it("auch „Infrage kommen“ fragt nach gleichen Positionen, und „Ja“ zaehlt als Aenderung", () => {
    expect(q).toContain("onClick={() => kostenartGewaehlt(p, i, c)}");
    expect(q).toContain("fasse(`position.${j + 1}.kostenart`);");
  });
});

