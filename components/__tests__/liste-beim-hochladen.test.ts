import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Beleg } from "@/app/anbindung";
import { hausVon, naechsteOffene, offeneReihe, wirdGelesen } from "../rechnungsreihe";

/* ===========================================================================
   Issue #1036, Ablaeufe A4, A5, C4 und E4: die Liste beim Hochladen der
   Rechnungen, die Sammelpruefung, die Einzelseite und die Objektseite.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const offen = { kostenbeleg: true, vom_nutzer_geprueft: false, uebernahme: null, status: "gelesen", lesefehler: null, lieferant: "", bruttobetrag_cent: null, rechnungsdatum: null, positionen: [] };
const b = (id: string, erstellt: string, mehr: Partial<Beleg> = {}) =>
  ({ ...offen, id, erstellt_am: erstellt, objekt_id: null, objekt_fall: "keines", vorschlag_objekt: null, ...mehr }) as unknown as Beleg;

describe("Die Reihe der offenen Rechnungen", () => {
  it("das Haus ist das zugeordnete, sonst das sicher erkannte", () => {
    expect(hausVon(b("a", "1", { objekt_id: "h1" }))).toBe("h1");
    expect(hausVon(b("a", "1", { objekt_fall: "sicher", vorschlag_objekt: { objekt_id: "h2", grund: "strasse_und_hausnummer" } as never }))).toBe("h2");
    expect(hausVon(b("a", "1", { objekt_fall: "nicht_sicher", vorschlag_objekt: null }))).toBeNull();
  });
  it("noch nicht gelesene stehen nicht in der Reihe", () => {
    expect(wirdGelesen(b("a", "1", { status: "abgelegt" as never }))).toBe(true);
    expect(wirdGelesen(b("a", "1", { status: "abgelegt" as never, lesefehler: "x" }))).toBe(false);
  });
  it("die naechste offene: erst im selben Haus, sonst die aelteste", () => {
    const bs = [b("x", "2026-10-12T20:00", { objekt_id: "h9" }), b("y", "2026-10-12T21:00", { objekt_id: "h1" }), b("z", "2026-10-12T19:00", { status: "abgelegt" as never, objekt_id: "h1" })];
    expect(offeneReihe(bs).map((x) => x.id).every((id) => id !== "z")).toBe(true);
    expect(naechsteOffene(bs, b("jetzt", "1", { objekt_id: "h1" }))?.id).toBe("y");
    expect(naechsteOffene(bs, b("jetzt", "1", { objekt_id: "h5" }))?.id).toBe("x");
    expect(naechsteOffene([], b("jetzt", "1"))).toBeNull();
  });
});

describe("Anzeige", () => {
  it("die Warteanzeige sitzt in der Anwendung ueber dem Inhalt (A4)", () => {
    expect(lies("../leseleiste.tsx")).toContain('mitSeitenleiste ? " desktop:left-[var(--leiste-belegt)]'); // seit #1448 ab Desktop
    expect(lies("../../app/(anwendung)/layout.tsx")).toContain("<Leseleiste mitSeitenleiste />");
  });
  it("die Liste steht wie gelesen, „Prüfen“ ist grau, solange gelesen wird (A4)", () => {
    const q = lies("../offene-rechnungen.tsx");
    expect(q).toContain(".sort((x, y) => (x.erstellt_am < y.erstellt_am ? -1 : 1))");
    /* Seit dem 2026-11-06 am Handy rechtsbuendig und flacher (Lasse). */
    expect(q).toContain('<Knopf art="sekundaer" groesse="klein" className={ZEILENKNOPF} disabled>Prüfen</Knopf>');
    expect(q).toContain('<div className="flex shrink-0 items-center justify-between gap-a3 tablet:justify-start">');
  });
  it("die Auswahl zaehlt nach dem erkannten Haus und nennt die uebrigen (A5)", () => {
    const q = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
    expect(q).toContain("const offenJe = (id: string) => offenAlle.filter((b) => hausVon(b) === id).length;");
    expect(q).toContain("Objekt nicht erkannt: {ohneObjekt.length} offen");
  });
  it("nach dem Speichern die naechste offene Rechnung (C4)", () => {
    // Seit #1195 ohne den Kasten „Gespeichert“, der Knopf steht allein.
    expect(lies("../rechnungsmaske.tsx")).toContain("<NaechsteOffeneRechnung gespeichert={beleg} />");
  });
  it("die leere Karte laedt mit dem Haus hoch (E4)", () => {
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain("href={`/belege/neu?objekt=${encodeURIComponent(id)}`}");
    expect(lies("../rechnungsmaske.tsx")).toContain("objektId={hochladenAn}");
  });
});
