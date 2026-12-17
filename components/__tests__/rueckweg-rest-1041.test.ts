import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   ADR 0373, Issue #1041, Teil ausserhalb des Abrechnungslaufs: Verweise von
   Start, Objekt, Dokument, Finanzen und Leseleiste tragen ihr Rueckziel; die
   Einrichtung hat den Knopf zurueck; feste Rueckwege stehen nur ohne
   Rueckziel; ein neues Objekt fuehrt nach dem Anlegen dorthin zurueck.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Verweise mit Rueckziel", () => {
  it("Aufgaben der Zentrale und Tagesgruss fuehren zurueck auf den Start", () => {
    expect(lies("../start-uebersicht.tsx")).toContain('<Link href={mitRueckziel(a.href, "/start")}');
    expect(lies("../../app/(anwendung)/start/page.tsx")).toContain('href={mitRueckziel(p.pfad, "/start")}');
    /* Derselbe Schritt in der Hauptkarte (Nachpruefung 2026-10-16). */
    expect(lies("../../app/(anwendung)/start/page.tsx")).toContain('<Verweisknopf href={naechster.pfad} rueckziel="hier" art="primaer">');
    expect(lies("../tagesgruss.tsx")).toContain('mitRueckziel(ziel, "/start")');
  });
  it("offene Punkte und „Rechnung hochladen“ am Objekt", () => {
    expect(lies("../objekt-ansicht.tsx")).toContain("<Link href={mitRueckziel(p.href, hier)}");
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain('rueckziel="hier" art="sekundaer" groesse="klein">Rechnung hochladen');
  });
  it("Finanzen, Ausgaben-Karte, Dokumentseite, Objekt aus einem Dokument", () => {
    expect(lies("../finanzen-ansicht.tsx")).toContain('href="/einstellungen/bankverbindungen" rueckziel="hier"');
    expect(lies("../ausgaben-karte.tsx")).toContain('mitRueckziel("/belege/neu", hier)');
    expect(lies("../../app/(anwendung)/dokumente/[id]/page.tsx")).toContain('<Textverweis href={ziel.href} rueckziel="hier">');
    expect(lies("../objekt-fall.tsx")).toContain('mitRueckziel("/objekte/neu", hier)');
  });
  it("„Jetzt prüfen“ nur ausserhalb der Einrichtung mit Rueckziel", () => {
    expect(lies("../leseleiste.tsx")).toContain('rueckziel={hier.startsWith("/einrichtung") ? undefined : "hier"}');
  });
});

describe("Zielseiten", () => {
  it("die Einrichtung hat den Knopf zurueck im Rahmen", () => {
    const r = lies("../seitenrahmen.tsx");
    expect(r).toContain("<Rueckknopf />");
    expect(r).toContain("<Suspense fallback={null}>");
  });
  it("„Zu den Einstellungen“ steht nur ohne Rueckziel", () => {
    expect(lies("../einstellungen.tsx")).toContain("if (rueckzielAus(useSearchParams()) !== null) return null;");
  });
  it("ein neues Objekt fuehrt nach dem Anlegen zum Rueckziel, sonst in die Liste", () => {
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain('router.push(rueckziel ?? "/objekte");');
  });
});

describe("Mit Rueckweg kein zweites Zurueck in der Fusszeile (Nico, 2026-10-16)", () => {
  it("die Fusszeile laesst ihr Zurueck weg, wenn oben der Rueckknopf steht", () => {
    const r = lies("../seitenrahmen.tsx");
    expect(r).toContain("<OhneNebenRueckknopf>{zurueck}</OhneNebenRueckknopf>");
    expect(r).toContain("return useRueckknopfZiel() ? null : <>{children}</>;");
  });
  it("Knopf und Fusszeile fragen dieselbe Bedingung", () => {
    const k = lies("../rueckknopf.tsx");
    expect(k).toContain("export function useRueckknopfZiel(): string | null {");
    expect(k).toContain("const ziel = useRueckknopfZiel();");
  });
});
