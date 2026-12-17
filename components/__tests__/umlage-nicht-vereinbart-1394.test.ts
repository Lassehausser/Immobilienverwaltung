import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { serverhindernisText } from "@/app/texte/serverhindernisse";
import { umlageNichtVereinbartSatz, UMLAGE_ARTEN } from "@/app/texte/umlagevereinbarung";
import { mieterKopf } from "../hinderniswege";
import { ANGEBUNDEN } from "@/app/anbindung";

/* ===========================================================================
   #1394 und #1599 (ADR 0433): Eine Kostenart, die der Mietvertrag nicht
   vereinbart, haelt die Abrechnung an. Bis hierher gab es keinen Weg zu
   antworten. Jetzt je Kostenart „Nicht umlegen“ und „Umlegen“, der Mieter
   als Name darueber, und am Mietverhaeltnis das Feld „Umlage laut Vertrag“.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const wege = lies("../hinderniswege.tsx");
const erfassung = lies("../mietverhaeltnisse-erfassung.tsx");
const pruefen = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");

const h = { art: "umlage_nicht_vereinbart" as const, mietverhaeltnis: "mv1", vereinbarung: "einzeln" as const, kostenart_codes: ["gartenpflege", "hauswart"] };

describe("Umlage nicht vereinbart: antworten", () => {
  it("je Kostenart beide Antworten, gespeichert ueber umlageBeantworten", () => {
    expect(wege).toContain('case "umlage_nicht_vereinbart":');
    expect(wege).toContain("api().umlageBeantworten(h.mietverhaeltnis, [{ kostenart_code: kostenartCode, umlegen }])");
    expect(wege).toContain("{NICHT_UMLEGEN}");
    expect(wege).toContain("{UMLEGEN}");
  });
  it("nennt den Mieter ueber dem Satz", () => {
    expect(mieterKopf(h, [{ id: "mv1", einheit_bezeichnung: "EG links", bezeichnung: "Anna Beispiel" }])).toBe("EG links, Anna Beispiel");
  });
  it("kurzer Satz im Schritt, ohne Frage und ohne die Kostenarten", () => {
    expect(umlageNichtVereinbartSatz("einzeln")).toBe("Nicht im Mietvertrag vereinbart:");
    expect(umlageNichtVereinbartSatz("keine")).toBe("Der Mietvertrag vereinbart keine Umlage:");
  });
  it("ausserhalb des Schritts mit den Kostenarten, ein Satz", () => {
    const t = serverhindernisText(h as never);
    expect(t.startsWith("Nicht im Mietvertrag vereinbart: ")).toBe(true);
    expect(t).not.toContain("?");
  });
});

describe("Umlage laut Vertrag am Mietverhaeltnis", () => {
  it("ist angebunden", () => {
    expect(ANGEBUNDEN).toContain("umlagevereinbarungLesen");
    expect(ANGEBUNDEN).toContain("umlagevereinbarungSetzen");
  });
  it("vier Moeglichkeiten, unbekannt als null", () => {
    expect(UMLAGE_ARTEN.map((a) => a.wert)).toEqual(["pauschal", "einzeln", "keine", null]);
  });
  it("steht im Formular, nur an einem gespeicherten Mietverhaeltnis", () => {
    expect(erfassung.match(/m\.id \? <UmlageVereinbarungFeld mietverhaeltnisId=\{m\.id\} \/> : null/g)?.length).toBe(2);
  });
  it("der Hinweis „nicht bekannt“ fuehrt je Mietverhaeltnis dorthin", () => {
    expect(pruefen).toContain('h.art === "umlagevereinbarung_unbekannt"');
    expect(pruefen).toContain("/mietverhaeltnisse?mv=${encodeURIComponent(mv)}");
  });
});
