import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { nachEntfernen, nachZusammenfassen } from "../positionswerkzeuge";
import { einheitWahltext } from "@/app/texte/einheitwahl";
import { fasseZeilenZusammen, KALENDERJAHR } from "@/lib/rechnen";
import type { PositionEntwurf } from "@/lib/vertrag";

/* Die Anzeige zu #1600, #1601, #1602, #1603 und #1607 in der Rechnungsmaske.
   Die Rechnungen kommen vom Server (lib/belegvorbelegung.ts); hier steht nur,
   dass die Maske sie zeigt und nichts selbst rechnet. */

const maske = readFileSync(join(__dirname, "../rechnungsmaske.tsx"), "utf8");

describe("#1601: Einheit als „Name (Lage)“", () => {
  const mv = (vorname: string, nachname: string, aktuell: boolean) => ({ aktuell, hauptmieter: { vorname, nachname } });
  it("nennt den Hauptmieter des aktuellen Mietverhältnisses und die Lage in Klammern", () => {
    expect(einheitWahltext({ bezeichnung: "Erdgeschoss", mietverhaeltnisse: [mv("Erika", "Muster", true)] }, 1)).toBe("Erika Muster (Erdgeschoss)");
  });
  it("nimmt nur das aktuelle, nicht das erste", () => {
    expect(einheitWahltext({ bezeichnung: "DG", mietverhaeltnisse: [mv("Alt", "Mieter", false), mv("Neu", "Mieterin", true)] }, 2)).toBe("Neu Mieterin (DG)");
  });
  it("ohne aktuelles Mietverhältnis nur die Lage, ohne Lage „Einheit N“", () => {
    expect(einheitWahltext({ bezeichnung: "UG", mietverhaeltnisse: [mv("Alt", "Mieter", false)] }, 3)).toBe("UG");
    expect(einheitWahltext({ bezeichnung: " ", mietverhaeltnisse: [] }, 4)).toBe("Einheit 4");
    expect(einheitWahltext({ bezeichnung: "", mietverhaeltnisse: [mv("Erika", "Muster", true)] }, 5)).toBe("Erika Muster (Einheit 5)");
  });
  it("jede Auswahl einer Einheit in der Maske nimmt den Text daraus", () => {
    expect(maske).not.toMatch(/e\.bezeichnung\.trim\(\) \|\| `Einheit \$\{ei \+ 1\}`/);
    /* Seit #1653 tragen die Wahlen mit Position den Leistungstag mit. */
    expect((maske.match(/einheitWahltext\(e, ei \+ 1(, werAmLeistungstag\(e, p\))?\)/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });
});

describe("#1602 Punkt 3: Zusammenfassen behält Lohnkosten und Zeitraum", () => {
  const zeile = (betrag: number, von: string, bis: string | null, lohn?: number): PositionEntwurf => ({
    kostenart_code: "gartenpflege", betrag_cent: betrag, leistungszeitraum_von: von, leistungszeitraum_bis: bis,
    umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], ...(lohn !== undefined ? { lohnkosten_cent: lohn } : {}),
  });
  it("die Summe der Lohnkosten und der Zeitraum vom ersten bis zum letzten Tag kommen aus dem Kern", () => {
    const zeilen = [zeile(1000, "2025-03-04", null, 400), zeile(2000, "2025-05-10", null, 600), zeile(500, "2025-04-01", "2025-04-02")];
    const ergebnis = fasseZeilenZusammen(zeilen, KALENDERJAHR);
    const raus = nachZusammenfassen<PositionEntwurf, PositionEntwurf>(zeilen, ergebnis, (z) => z);
    expect(raus).toHaveLength(1);
    expect(raus[0]).toMatchObject({ betrag_cent: 3500, lohnkosten_cent: 1000, leistungszeitraum_von: "2025-03-04", leistungszeitraum_bis: "2025-05-10" });
  });
});

describe("#1607: Leistungstag und fehlende Seiten", () => {
  it("bei einem Tag ein Feld „Leistungstag“ und „Zeitraum angeben“", () => {
    expect(maske).toContain('beschriftung="Leistungstag"');
    expect(maske).toContain("Zeitraum angeben");
    expect(maske).toMatch(/\(p\.bis === "" \|\| p\.bis === p\.von\) && !zeitraumAuf\.has\(p\.schluessel\)/);
  });
  it("die Zeile zu fehlenden Seiten steht im Raster rechts über den Angaben", () => {
    const rechts = maske.indexOf('<div data-dicht="an"');
    expect(rechts).toBeGreaterThan(0);
    expect(maske.slice(rechts, rechts + 200)).toContain("fehlendeSeite(");
    expect(maske).toContain('{!imRaster ? fehlendeSeite("mt-a4") : null}');
  });
});

describe("ADR 0475: Positionen messen an ihrer gelesenen Zeile", () => {
  it("die Nummer der Lesung ist `stelle`, sonst die Stelle der Position", () => {
    expect(maske).toContain("v.zeilen[i]?.stelle ?? i + 1");
    expect(maske).toContain("zeilen[i]?.stelle ?? i + 1");
  });
});

describe("#1600 und #1602: Einzelzeilen, Weggefallenes und die Sätze am Betrag", () => {
  it("zeigt Einzelzeilen und weggefallene Zeilen aufklappbar, mit dem Grund aus WEGFALL_TEXT", () => {
    expect(maske).toContain("Einzelzeilen (${");
    expect(maske).toContain("Nicht übernommen (${");
    expect(maske).toContain("WEGFALL_TEXT[z.wegfall]");
  });
  it("die Sätze kommen aus dem Katalog", () => {
    expect(maske).toContain('satzZu("betrag_netto_auf_brutto"');
    expect(maske).toContain('satzZu("betrag_gezahlt"');
  });
  it("der gezahlte Betrag trägt „prüfen“, solange er unverändert ist", () => {
    expect(maske).toMatch(/betragUnveraendert\(p\) && p\.betragAus === "gezahlt"\) return "schwach"/);
  });
});

describe("#1603: Hinweise an einer Rechnungsposition", () => {
  it("stehen auch ausserhalb des Messdienstes, und eine Karte mit Hinweis wird keine Zeile", () => {
    expect(maske).toContain('p.umlageschluessel !== "externe_abrechnung" && (p.hinweise ?? []).length > 0');
    expect(maske).toContain("if ((p.hinweise ?? []).length > 0 || (p.einzelzeilen ?? []).length > 0) return false;");
  });
});

describe('Entfernen verliert Datum und Lohnkosten nicht (#1602, Punkt 3)', () => {
  const karte = (von: string, bis: string, lohnkosten = '') => ({ schluessel: von + lohnkosten, von, bis, lohnkosten });

  it('gibt Datum und Lohnkosten an die erste verbleibende Karte, wo sie leer ist', () => {
    const raus = nachEntfernen([karte('', ''), karte('2026-05-08', '2026-05-08')], karte('2026-05-08', '2026-05-08', '48,00'));
    expect(raus[0]).toMatchObject({ von: '2026-05-08', bis: '2026-05-08', lohnkosten: '48,00' });
  });

  it('ueberschreibt nichts, was dort schon steht', () => {
    const raus = nachEntfernen([karte('2026-05-01', '2026-05-02', '10,00')], karte('2026-05-08', '2026-05-08', '48,00'));
    expect(raus[0]).toMatchObject({ von: '2026-05-01', bis: '2026-05-02', lohnkosten: '10,00' });
  });
});
