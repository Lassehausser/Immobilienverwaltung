import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Gesamtpruefung vom 2026-10-19: `profilLaden().catch(() => undefined)`
   verschluckte den Ladefehler. Es stand ein leeres Formular da, und
   "Speichern" ueberschrieb das gespeicherte Profil. */
const q = readFileSync(new URL("../../app/(anwendung)/einstellungen/konto/page.tsx", import.meta.url), "utf8");

describe("Einstellungen › Konto, wenn das Laden scheitert", () => {
  it("der Fehler wird nicht verschluckt", () => {
    expect(q).not.toContain(".catch(() => undefined)");
    expect(q).toContain('if (aktiv) setLadefehler(e instanceof ApiFehler ? e.message : "Ihre Angaben konnten nicht geladen werden.");');
  });
  it("geladen heisst nur nach einer Antwort, nicht nach einem Fehler", () => {
    expect(q).not.toContain(".finally(");
    expect(q).toMatch(/\.then\(\(p\) => \{[\s\S]*?if \(aktiv\) setGeladen\(true\);\s*\}\)\s*\.catch/);
  });
  it("statt des Formulars steht der Fehler mit Wiederholen", () => {
    expect(q).toContain('titel="Ihre Angaben ließen sich nicht laden"');
    expect(q).toContain("onClick={() => { setLadefehler(null); setLadeversuch((n) => n + 1); }}");
    expect(q).toContain("}, [ladeversuch]);");
    /* Der Fehler steht vor jedem anderen Zweig: kein Formular, also kein Speichern. */
    expect(q).toMatch(/\{ladefehler \? \([\s\S]*?\) : geladen && stand && !bearbeiten \? \(/);
  });
  it("Speichern sendet erst nach dem Laden", () => {
    expect(q).toContain("if (!geladen) return;");
  });
});
