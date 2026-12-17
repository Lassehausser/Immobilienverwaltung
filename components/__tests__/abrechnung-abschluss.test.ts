import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Das Ende des Abrechnungslaufs, nach ADR 0283 (#643) und ADR 0282 (#642).

   #643: ob eine Abrechnung abgeschlossen ist, sagt der Server an ihr
   (`abgeschlossen`), nicht `status` - der bleibt "entwurf". Startseite,
   Tagesgruss, Liste, Kopf, Objektseite und Abschluss lesen es dort.

   #642: Berichtigen ist ein Ruecksprung in den Lauf. Die Route `korrektur`
   gab es nie; der Knopf ruft nichts mehr auf.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Abgeschlossen statt Entwurf (#643, ADR 0283)", () => {
  it("die Anbindung reicht `abgeschlossen` vom Server durch", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("abgeschlossen: e.abgeschlossen,");
  });

  it("nichts zaehlt mehr `status === \"entwurf\"` als faellig", () => {
    for (const datei of ["../start-uebersicht.tsx", "../rueckblick.ts", "../../app/(anwendung)/start/page.tsx"]) {
      const q = lies(datei);
      expect(q, datei).not.toMatch(/a\.status === "entwurf" && a\.zeitraum_bis/);
      expect(q, datei).toContain("!a.abgeschlossen && a.zeitraum_bis");
    }
  });

  it("Liste, Kopf und Objektseite nennen den Abschluss", () => {
    /* Seit dem 2026-10-05 ohne Marke rechts: der Stand steht im Zeichen
       links, mit Text fuer Vorlesegeraete und beim Ueberfahren. */
    expect(lies("../../app/(anwendung)/abrechnungen/page.tsx")).toContain('zeichenText={a.abgeschlossen ? "abgeschlossen" : stand[a.status].text}');
    /* Der Lauf nennt unter dem Titel seit dem 2026-11-05 nur das Objekt
       (Nico); den Stand zeigen Liste und Objektseite. Die eigene Seite der
       Abrechnung leitet seit dem 2026-11-09 in den Lauf. */
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx")).toContain("unterzeile={abrechnung?.objekt_bezeichnung}");
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain('a.abgeschlossen ? "abgeschlossen"');
  });

  it("der gruene Haken im Abschluss haengt an der Freigabe, nicht am Versand", () => {
    const q = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");
    expect(q).toContain("const abgeschlossen = befund.ok && abrechnung.abgeschlossen;");
    expect(q).not.toContain("alleVerschickt");
  });
});

describe("Berichtigen ueber den Lauf (#642, ADR 0282)", () => {
  const seite = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");

  /* Seit dem 2026-11-05 ohne eigenen Wegweiser (Nico): zurueck fuehrt die
     Leiste, wie berichtigt wird, sagt der Info-Knopf. */
  it("kein Wegweiser „Etwas berichtigen?“ mehr, der Weg steht im Info-Knopf", () => {
    expect(seite).not.toContain("Schritt öffnen");
    expect(seite).not.toContain('titel="Etwas berichtigen?"');
    expect(seite).not.toContain("Ab dort neu laufen");
    expect(seite).toContain("gehen Sie oben in den Schritt");
  });

  it("der Erklaertext verspricht keine Ruecknahme der Freigaben mehr", () => {
    expect(seite).not.toContain("die Freigaben werden dabei zurückgenommen");
  });

  it("die Route `korrektur` ist aus der Anbindung verschwunden", () => {
    for (const datei of ["../../app/anbindung/http.ts", "../../app/anbindung/mock.ts"]) {
      expect(lies(datei), datei).not.toContain("abrechnungKorrigieren(");
    }
    expect(lies("../../app/anbindung/http.ts")).not.toContain("/korrektur");
  });

  it("an der Zeile des Mieters heisst es \"Berichtigte Abrechnung erstellen\"", () => {
    expect(lies("../abrechnung-an-mieter.tsx")).toContain("Berichtigte Abrechnung erstellen");
  });
});
