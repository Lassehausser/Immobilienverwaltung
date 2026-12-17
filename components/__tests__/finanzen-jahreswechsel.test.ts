import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Gesamtpruefung vom 2026-10-19: scheitert der Wechsel des Jahres, standen
   die Zahlen des vorigen Jahres unter dem neuen; waehrend des Ladens liess
   sich "Vollständig gezahlt" fuer das falsche Jahr druecken. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const seiten = ["../../app/(anwendung)/finanzen/page.tsx", "../../app/(anwendung)/finanzen/[id]/page.tsx"];

describe("Finanzen beim Wechsel des Jahres", () => {
  for (const p of seiten) {
    const q = lies(p);
    describe(p.split("finanzen/")[1], () => {
      it("nach einem Fehler stehen keine Zahlen eines anderen Jahres", () => {
        expect(q).toContain("const zeigen = daten !== null && (fehler === null || daten.jahr === jahr);");
        expect(q).toMatch(/\{daten && (objekt && zeigen|zeigen && objekte\.length > 0) \? \(/);
      });
      it("der Wechsel nimmt den alten Fehler mit", () => {
        expect(q).toContain("const wechseln = (j: number) => { setFehler(null); setJahr(j); };");
        expect(q).toContain("onWechsel={wechseln}");
        expect(q).not.toContain("onWechsel={setJahr}");
      });
      it("der Fehler bietet Wiederholen", () => {
        expect(q).toMatch(/titel="Finanzen nicht geladen"[\s\S]{0,80}aktion=\{<Knopf art="sekundaer" groesse="klein" onClick=\{nochmal\}>Wiederholen<\/Knopf>\}/);
      });
      it("waehrend des Ladens ist der Bereich gesperrt", () => {
        expect(q).toContain('aria-busy={laedt} inert={laedt}>');
      });
      it("bestaetigt wird fuer das Jahr der Zahlen, nicht des Reiters", () => {
        expect(q).toMatch(/mietgruppeVon\((o|objekt), daten\.jahr\)/);
        expect(q).not.toMatch(/mietgruppeVon\((o|objekt), jahr\)/);
        expect(q).toMatch(/<FinanzenAnsicht\s+k=\{[^}]+\}\s+jahr=\{daten\.jahr\}/);
      });
    });
  }

  it("auf der Seite des Objekts steht der Reiter ausserhalb des gesperrten Bereichs", () => {
    const q = lies(seiten[1]);
    const reiter = q.indexOf("<Jahresauswahl");
    const bereich = q.indexOf("inert={laedt}");
    expect(reiter).toBeGreaterThan(-1);
    expect(reiter).toBeLessThan(bereich);
  });
});
