import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { abrechnungFertig } from "@/components/abrechnung-an-mieter";

/* #1194: „Alle neu erzeugen“, Pille „Neu erstellt“, PDF im Hintergrund
   vorgeladen, die Nachfrage zum Versand in einem Satz. */
const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const a = lies("../abrechnung-an-mieter.tsx");
const s = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");

describe("Alle neu erzeugen (#1194)", () => {
  it("ein Knopf ueber der Liste, jede Zeile erzeugt wie mit ihrem eigenen", () => {
    expect(s).toContain("onClick={() => setAlleErzeugen((n) => n + 1)}");
    expect(s).toContain("alleErzeugen={alleErzeugen}");
    expect(a).toContain("if (alleErzeugen === letzterAuftrag.current) return;");
    expect(a).toContain("void erzeugenRef.current();");
  });
  it("nach dem Erzeugen die Pille und das PDF im Hintergrund", () => {
    expect(a).toContain('<Statusmarke art="erfolg" className="ml-a2 align-middle">Neu erstellt</Statusmarke>');
    /* Nur dieselbe Datei: die Kennung des Entwurfs bleibt beim Neuerstellen gleich. */
    expect(a).toContain("if (schon && schon.fassungId === f.id && schon.pruefsumme === f.pruefsumme) return schon;");
  });
  it("die Nachfrage zum Versand in einem Satz, ohne „Fassung N“", () => {
    /* Sollwert 6: ein Satz, der freigegeben und Versand nicht eingetragen nennt. */
    expect(a).toContain("titel={`Die Abrechnung vom ${datum(offenOb.datum || null)} ist freigegeben, ihr Versand aber nicht eingetragen – haben Sie sie schon verschickt?`}");
    expect(a).not.toContain("<p>War sie schon beim Mieter");
    expect(a).not.toContain("Fassung {offenOb.fassung} ist freigegeben");
  });
});

describe("Durchsicht vom 2026-10-19 (Lasse an #1246)", () => {
  const f = (zustand: "entwurf" | "geprueft" | "versendet" | "ersetzt") => ({ zustand }) as never;
  it("fertige Abrechnungen ueberspringt der Knopf, nach derselben Regel wie die Zeile", () => {
    expect(abrechnungFertig(null)).toBe(false);
    expect(abrechnungFertig({ entwurf: null, fassungen: [f("versendet")] })).toBe(true);
    expect(abrechnungFertig({ entwurf: null, fassungen: [f("geprueft"), f("ersetzt")] })).toBe(true);
    expect(abrechnungFertig({ entwurf: f("entwurf"), fassungen: [f("geprueft")] })).toBe(false);
    expect(abrechnungFertig({ entwurf: null, fassungen: [f("ersetzt")] })).toBe(false);
    expect(a).toContain("if (fertigRef.current) return;");
    expect(s).toContain("{liste && offeneZeilen >= 2 && befund.stand && !kontovorschlag ? (");
  });
  it("„erstellen“ statt „erzeugen“ im Wortlaut", () => {
    expect(s).toContain("Alle neu erstellen");
    for (const alt of ["Neu erzeugen", "Abrechnung erzeugen", "Wird erzeugt", "noch nicht erzeugt", "Speichern und erzeugen"]) {
      expect(a).not.toContain(`"${alt}`);
    }
  });
});

