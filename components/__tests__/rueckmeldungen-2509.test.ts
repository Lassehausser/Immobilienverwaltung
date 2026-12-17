import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Die kleinen Rueckmeldungen vom 2026-09-25 und 2026-09-27, gebaut am
   2026-09-28.

   Je Issue eine Zusicherung, damit keine davon still zurueckkommt. Die
   Dateien ziehen React herein; geprueft wird deshalb an der Quelle, wie in
   rueckmeldungen-2309.test.ts.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Issue #429: der Hilfetext am Umlageschluessel ist kurz", () => {
  const q = lies("../rechnungsmaske.tsx");
  /* Seit ADR 0254 (Issue #581, Lasses Entscheidung 2) kein Satz mehr unter
     dem Feld, sondern ein Knopf, der den Vorschlag erst bei Klick eintraegt. */
  it("bietet den Vorschlag aus dem Katalog als Knopf an", () => {
    expect(q).toContain("{vorschlagsknopf(vorschlag)}");
    expect(q).not.toContain("`Vorschlag aus dem Katalog: ${");
  });
  it("erklaert keine Entwurfsentscheidung mehr", () => {
    expect(q).not.toContain("Wählen Sie selbst");
    expect(q).not.toContain("Eine Vorbelegung sähe aus wie eine Entscheidung");
  });
});

describe("Issue #434: eine eingetragene 0,00 je Einheit geht mit", () => {
  const q = lies("../rechnungsmaske.tsx");
  it("laesst erst leere Felder weg und wandelt dann um", () => {
    /* Seit #668 nimmt der Filter auch die je Mieter getrennten Einheiten aus. */
    expect(q).toContain('.filter(([k, v]) => v.trim() !== "" && !p.je_mieter?.[k]).map(([k, v]) => [k, centAus(v) ?? 0])');
  });
  it("wirft keine umgewandelte Null mehr weg", () => {
    expect(q).not.toContain(".filter(([, v]) => v !== 0)");
  });
});

describe("Issue #428: der Rahmen verdeckt den Text nicht", () => {
  const q = lies("../blattpruefer.tsx");
  it("liegt aussen, mit Luft", () => {
    expect(q).toContain("outline-offset-[3px]");
  });
  it("hat weder Kante noch Toenung auf dem Kasten", () => {
    expect(q).not.toContain('"absolute cursor-pointer rounded-[2px] border-2');
    expect(q).not.toContain("border-navy bg-navy-08");
  });
});

describe("Issue #427: das Datum passt ganz hinein", () => {
  it("setzt das Kalendersymbol dicht an den Text", () => {
    expect(lies("../../app/globals.css")).toMatch(/input\[type="date"\]::-webkit-calendar-picker-indicator \{\s*margin-inline-start: 0\.25rem;/);
  });
  it("bricht die Zeile mit den Datumsfeldern um, statt sie zu quetschen", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain("grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]");
  });
});

describe("Issue #426: die Seitenleiste laesst sich einklappen", () => {
  const nav = lies("../hauptnavigation.tsx");
  it("mit Knopf in beide Richtungen", () => {
    expect(nav).toContain('beschriftung="Seitenleiste ausblenden"');
    expect(nav).toContain('beschriftung="Seitenleiste einblenden"');
  });
  it("mit Strg/Cmd + B und nicht mit Cmd + S", () => {
    expect(nav).toContain('e.key.toLowerCase() !== "b"');
  });
  it("und merkt sich den Zustand ueber den Seitenwechsel", () => {
    expect(nav).toContain('const SCHLUESSEL_EINGEKLAPPT = "hausverwaltung.leiste-zu";');
    expect(nav).toContain('document.documentElement.dataset.leiste = "zu"');
  });
  it("der Inhalt liest den Rand aus derselben Variablen wie die Leiste", () => {
    expect(lies("../anwendungsrahmen.tsx")).toContain("desktop:ml-[var(--leiste-belegt)]"); // seit #1448 ab Desktop
    expect(lies("../../app/globals.css")).toContain('html[data-leiste="zu"] {');
  });
});

/* Bis Issue #559 setzte der Abschluss die Abrechnung an den Mieter selbst
   zusammen und liess die Zeilen ueber 0,00 EUR dort aus. Seither zeigt er das
   PDF vom Server, und was darauf steht, entscheidet der Server. Der Test haelt
   fest, dass die Seite keine eigene Fassung mehr baut, die vom PDF abweichen
   koennte. */
describe("Issue #433: die Abrechnung an den Mieter setzt der Server, nicht die Seite", () => {
  const q = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");
  it("keine eigene Aufstellung im Abschluss", () => {
    expect(q).not.toContain("m.zeilen.filter(");
    expect(q).toContain("<AbrechnungAnMieter");
  });
});
