import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { rueckzielText } from "@/app/rueckziel";

/* ===========================================================================
   #1719 und #1721, ADR 0504: In „Rechnungen prüfen“ fuehrte „Abbrechen“ aus
   der Reihe, „Erledigt“ ging verloren, und aus der Zentrale fuehrte nichts
   zurueck zu „Objekt anlegen“. Ein Dokument ohne Objekt ging im neuen Tab
   auf, die Handlungen standen hinter „Weitere“, und es gab keine Objektwahl.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const sammel = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
const dokument = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
const zentrale = lies("../../app/(anwendung)/start/page.tsx");

describe("Rechnungen prüfen ohne Ausgang in der Karte (ADR 0504, Punkte 1 bis 3)", () => {
  it("zeigt „Abbrechen“ als Verweis nur ausserhalb der Reihe", () => {
    const verweise = maske.match(/\) : eingebettet \? null : \(/g) ?? [];
    expect(verweise).toHaveLength(2);
    expect(maske.match(/<Verweisknopf href="\/dokumente\?art=rechnung"[^>]*>Abbrechen<\/Verweisknopf>/g)).toHaveLength(2);
  });
  it("hat oben einen Knopf als Ausgang", () => {
    expect(sammel).toMatch(/const zurueck = \(\n\s*<Verweisknopf href=\{vonDokumenten/);
  });
  it("merkt sich „Erledigt“ im Speicher des Tabs", () => {
    expect(sammel).toContain('const ERLEDIGT_SPEICHER = "hausverwaltung.rechnungen-pruefen.erledigt.v1";');
    expect(sammel).toContain("useState<Erledigt[]>(erledigtGemerkt)");
    expect(sammel).toContain("window.sessionStorage.setItem(ERLEDIGT_SPEICHER");
  });
});

describe("Dokument mit offener Arbeit (ADR 0504, Punkte 4 bis 7)", () => {
  it("öffnet aus „Rechnungen prüfen“ im selben Tab, mit der ganzen Adresse als Rückziel", () => {
    expect(sammel).toContain("rueckziel={hierMitAbfrage} className=\"text-klein\">Ansehen</Textverweis>");
    expect(sammel).toContain("() => window.location.pathname + window.location.search");
  });
  it("nennt den Rückweg „Zurück zu Rechnungen prüfen“", () => {
    expect(rueckzielText("/belege/pruefen?von=objekt-neu&alle=1")).toBe("Zurück zu Rechnungen prüfen");
    expect(rueckzielText("/belege/123")).toBe("Zurück zur Rechnung");
  });
  it("hat eine Werkzeugspalte mit Objektwahl statt „Weitere“", () => {
    expect(dokument).toContain('<aside aria-label="Werkzeuge"');
    expect(dokument).toContain("<ObjektWaehlen beleg={beleg} objekte={objekte}");
    expect(dokument).toContain("{weitereKnoepfe.length > 0 && !spalte ? (");
  });
  it("sagt im Kopf „ohne Objekt“", () => {
    expect(dokument).toContain('objekt?.bezeichnung ?? (beleg.objekt_id ? null : "ohne Objekt")');
  });
  it("führt unten mit Rückziel dorthin zurück", () => {
    expect(dokument).toContain('<Suspense fallback={null}><Rueckknopf className="mr-auto" /></Suspense>');
  });
});

describe("Zentrale führt zurück zu „Objekt anlegen“ (ADR 0504, Punkt 8)", () => {
  it("fragt den Server, ob dort etwas offen ist", () => {
    expect(zentrale).toContain("st.wiederaufnehmen || st.liest || st.nachzuordnen.length > 0");
    expect(zentrale).toContain('<Verweisknopf href="/objekte/neu" art="sekundaer" groesse="klein">{ZENTRALE_OFFEN_KNOPF}</Verweisknopf>');
  });
});
