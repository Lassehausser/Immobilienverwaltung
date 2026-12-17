import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { amHandyErlaubt, satzGesperrt, SATZ_OHNE_OBJEKT } from "../handy";

/* Am Handy wird jedes Dokument hochgeladen und gelesen, nicht nur Rechnungen
   (#1578, Nico 2026-11-09). Am Computer und Tablet bleibt es bei „Rechnung“,
   dort fuehrt die Seite weiter zur Eingabe von Hand. */

const wurzel = join(__dirname, "..", "..");
const lies = (pfad: string) => readFileSync(join(wurzel, pfad), "utf8");

describe("Am Handy heisst Hochladen Dokument (#1578)", () => {
  it("die Hochladen-Seite nennt am Handy ein Dokument", () => {
    const quelle = lies("components/rechnungsmaske.tsx");
    /* Per CSS, nicht per `useHandy`: sonst stand beim ersten Zeichnen kurz
       „Rechnung erfassen“ (ADR 0472, offener Punkt 1). */
    expect(quelle).toContain('neu ? <AmHandyAnders sonst="Rechnung erfassen" amHandy="Dokument hochladen" />');
    expect(quelle).toContain('beschriftung={<AmHandyAnders sonst="Rechnung fotografieren oder Datei auswählen" amHandy="Dokument fotografieren oder Datei auswählen" />}');
    expect(quelle).not.toMatch(/handy \? "Dokument/);
    const handy = lies("components/handy.tsx");
    expect(handy).toContain('<span className="handy:hidden">{sonst}</span>');
    expect(handy).toContain('<span className="hidden handy:inline">{amHandy}</span>');
  });

  it("„Zu den Rechnungen“ steht am Handy nicht, dort führt die Leiste zu den Dokumenten (ADR 0472, offener Punkt 2)", () => {
    const quelle = lies("components/rechnungsmaske.tsx");
    expect(quelle).toMatch(/href="\/dokumente\?art=rechnung" className="[^"]*handy:hidden">\s*<IconPfeilLinks groesse=\{16\} \/>\s*Zu den Rechnungen/);
    expect(quelle).not.toContain("Zu den Dokumenten");
  });

  it("Zentrale und Dokumentseite sagen am Handy „Dokument hinzufügen“, sonst „Rechnung hinzufügen“", () => {
    const handy = lies("components/handy.tsx");
    expect(handy).toContain('<span className="handy:hidden">Rechnung hinzufügen</span>');
    expect(handy).toContain('<span className="hidden handy:inline">Dokument hinzufügen</span>');
    const dok = lies("app/(anwendung)/dokumente/page.tsx");
    expect(dok.match(/<RechnungOderDokument \/>/g)).toHaveLength(2);
    expect(dok).not.toMatch(/^\s*Rechnung hinzufügen\s*$/m);
    const start = lies("components/start-uebersicht.tsx");
    expect(start.match(/<RechnungOderDokument \/>/g)).toHaveLength(1);
  });

  it("die Sperre ohne Objekt spricht von Dokumenten", () => {
    expect(SATZ_OHNE_OBJEKT).toBe("Legen Sie Ihr Objekt am Computer oder Tablet an. Danach lassen sich Dokumente hier zuordnen.");
  });
});

describe("Mietverträge prüft man am Computer (#1578)", () => {
  it("die Prüfseite der Verträge ist am Handy gesperrt und sagt, warum", () => {
    expect(amHandyErlaubt("/dokumente/vertraege")).toBe(false);
    expect(amHandyErlaubt("/dokumente/abc")).toBe(true);
    expect(satzGesperrt("/dokumente/vertraege")).toBe("Das Prüfen der Dokumente findet am Computer oder Tablet statt.");
  });

  it("„Alle Mietverträge prüfen“ steht am Handy nicht", () => {
    const dok = lies("app/(anwendung)/dokumente/page.tsx");
    expect(dok).toContain('<Verweisknopf href="/dokumente/vertraege" art="sekundaer" groesse="klein" className={"nicht-am-handy " + PRUEFKNOPF}>');
  });
});
