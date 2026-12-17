import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* ===========================================================================
   ADR 0409, #1198: in der Prüfmaske der Rechnung steht „prüfen“ als Pille
   rechts im Feld, über den Angaben ein Kasten, und eine Aufstellung zeigt
   die leere Rechnungsnummer mit einem Strich. Nur diese Maske schaltet es
   ein; die übrigen Prüfbildschirme bleiben, wie sie sind.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const feld = lies("../feld.tsx");
const status = lies("../status.tsx");
const kostenart = lies("../kostenartwahl.tsx");

describe("„prüfen“ als Pille im Feld (ADR 0409)", () => {
  it("schaltet nur die Rechnungsmaske ein", () => {
    expect(maske).toContain("<PilleImFeld.Provider value={true}>");
    expect(feld).toContain("export const PilleImFeld = createContext(false);");
  });

  it("zeigen Feld, Liste und Kostenartwahl, sobald der Ton „pruefen“ ist", () => {
    expect(feld).toContain('const pilleAn = useContext(PilleImFeld) && (marke?.art ?? ton) === "pruefen";');
    expect(feld).toContain('const pilleAn = useContext(PilleImFeld) && ton === "pruefen";');
    expect(kostenart).toContain('const pilleAn = useContext(PilleImFeld) && ton === "pruefen";');
  });

  it("ersetzt die Marke unter dem Feld, statt sie zu verdoppeln", () => {
    expect(feld).toContain('{marke && marke.art !== "erfolg" && !pilleAn ? (');
    expect(maske).not.toMatch(/<Lesemarke zustand=\{z\} fehlt=\{null\}/);
  });

  it("heißt „prüfen“, „nicht gefunden“ oder „nicht gelesen“ und sitzt mittig in der Pille", () => {
    expect(status).toContain('<span className="relative top-[-0.085em]">{PILLENTEXT[art]}</span>');
    expect(status).toContain('nicht_gefunden: "nicht gefunden",');
    expect(status).toContain('nicht_gelesen: "nicht gelesen",');
    expect(status).toContain("h-[1.25rem]");
  });

  it("nimmt den Lesezustand mit: nicht gefunden ist eine eigene, graue Pille (Nico in #1302)", () => {
    expect(maske).toContain('<PillenArt.Provider value={ungelesen ? "nicht_gelesen" : z === "nicht_gefunden" ? "nicht_gefunden" : "pruefen"}>');
    expect(status).toContain('"border-beige/50 bg-beige-08 text-text/60"');
    expect(feld).toContain("<Pruefpille art={pillenArt}");
    expect(kostenart).toContain("<Pruefpille art={pillenArt}");
  });
});

describe("Kasten, Erfolg und Aufstellung (ADR 0409)", () => {
  it("„Prüfen Sie die markierten Angaben.“ im Kasten, die Aufstellung darin", () => {
    expect(maske).toContain('<Hinweis art="pruefen" titel="Prüfen Sie die markierten Angaben.">');
    expect(maske).toContain('{aufstellung ? "Gelesen als Aufstellung mehrerer Rechnungen." : null}');
  });

  it("Erfolg heißt nur „Klar gelesen“", () => {
    expect(maske).toContain('<Hinweis art="erfolg" titel="Klar gelesen" />');
    expect(maske).not.toContain('titel="Alles Wichtige ist klar gelesen"');
  });

  it("die leere Rechnungsnummer einer Aufstellung: Strich, Satz, keine Marke", () => {
    expect(maske).toContain('hilfe={aufstellung && nummer.trim() === "" ? "Das Dokument nennt mehrere."');
    expect(maske).toContain('ton={aufstellung && nummer.trim() === "" ? undefined : ton}');
  });

  /* #1376, ADR 0429: auch das Datum ist bei einer Aufstellung keine Pflicht. */
  it("das leere Datum einer Aufstellung: keine Pflicht, Satz mit Strich, keine Marke, auch in der Übersicht", () => {
    expect(maske).toContain("pflicht: !aufstellung,");
    expect(maske).toContain('ton={aufstellung && rechnungsdatum === "" ? undefined : ton}');
    expect(maske).toContain('hilfe={aufstellung && rechnungsdatum === "" ? "— Das Dokument nennt mehrere." : undefined}');
    expect(maske).toContain("const offen = belegOffen(vorschau, { aufstellung });");
    expect(maske).toContain("pflicht: !aufstellung },");
  });
});
