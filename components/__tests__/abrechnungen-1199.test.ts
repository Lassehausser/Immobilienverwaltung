import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { abrechnungsziel } from "@/app/abrechnungsziel";

/* Issue #1199, Lasse zu Frage 12: eine fertige Abrechnung oeffnet die Briefe,
   ohne die vier Stufen, mit einem ruhigen Weg „Kosten ansehen“. */
const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Wohin eine Abrechnung fuehrt", () => {
  it("fertig in den Abschluss, sonst in den Lauf an den erreichten Schritt", () => {
    expect(abrechnungsziel({ id: "o1:2025", abgeschlossen: true })).toBe("/abrechnungen/o1%3A2025/abschluss");
    expect(abrechnungsziel({ id: "o1:2025", abgeschlossen: true, lauf_schritt: "kosten" })).toBe("/abrechnungen/o1%3A2025/abschluss");
    /* Seit dem 2026-11-09 ohne eigene Seite davor (Nico). */
    expect(abrechnungsziel({ id: "o1:2025", abgeschlossen: false })).toBe("/abrechnungen/o1%3A2025/pruefen");
    expect(abrechnungsziel({ id: "o1:2025", abgeschlossen: false, lauf_schritt: null })).toBe("/abrechnungen/o1%3A2025/pruefen");
    expect(abrechnungsziel({ id: "o1:2025", abgeschlossen: false, lauf_schritt: "bestaetigen" })).toBe("/abrechnungen/o1%3A2025/bestaetigen");
  });
  it("die alte Adresse leitet dorthin weiter, ohne eigene Tabelle", () => {
    const seite = lies("../../app/(anwendung)/abrechnungen/[id]/page.tsx");
    expect(seite).toContain("router.replace(abrechnungsziel(a))");
    expect(seite).not.toContain("<Positionstabelle");
    expect(seite).not.toContain("Abrechnung erstellen");
  });
  it("Liste der Abrechnungen und Seite des Hauses nehmen es", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/page.tsx")).toContain("href={abrechnungsziel(a)}");
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain("href={abrechnungsziel(a)}");
  });
});

describe("Der Abschluss einer fertigen Abrechnung", () => {
  const l = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx");
  it("leitet nicht zurueck, ohne Stufen und ohne Fusszeile", () => {
    expect(l).toContain('const fertigImAbschluss = abrechnung?.abgeschlossen === true && aktuell === "abschluss";');
    expect(l).toContain("if (!abrechnung || abrechnung.abgeschlossen) return;");
    expect(l).toContain("{fertigImAbschluss ? null : <Schrittleiste");
    expect(l).toContain("{abrechnung && !fertigImAbschluss ? (");
  });
  it("oben „Kosten ansehen“, in den Schritt „Kosten“", () => {
    expect(l).toContain('{fertigImAbschluss ? "Kosten ansehen" : "Alle Abrechnungen"}');
    expect(l).toContain('href={fertigImAbschluss ? `${basis}/kosten` : "/abrechnungen"}');
  });
});
