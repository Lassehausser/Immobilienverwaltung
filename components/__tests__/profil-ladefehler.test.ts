import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Gesamtpruefung vom 2026-10-19: `profilLaden().catch(() => null)`
   verschluckte den Ladefehler. Er sah aus wie "kein Profil", es stand ein
   leeres Formular da, und "Weiter" ueberschrieb das gespeicherte Profil.
   Dasselbe Muster wie unter Einstellungen › Konto (konto-ladefehler.test.ts). */
const q = readFileSync(new URL("../../app/einrichtung/profil/page.tsx", import.meta.url), "utf8");

describe("Einrichtung › Persönliche Angaben, wenn das Laden scheitert", () => {
  it("der Fehler wird nicht verschluckt", () => {
    expect(q).not.toContain(".catch(() => null)");
    expect(q).toContain('if (aktiv) setLadefehler(e instanceof ApiFehler ? e.message : "Ihre Angaben konnten nicht geladen werden.");');
  });
  it("geladen heisst nur nach einer Antwort, nicht nach einem Fehler", () => {
    expect(q).not.toContain(".finally(");
    expect(q).toMatch(/\.then\(\(\[p, entwurf\]\) => \{[\s\S]*?setGeladen\(true\);\s*\}\)\s*\.catch/);
  });
  it("der Entwurf gewinnt weiter vor dem Gespeicherten", () => {
    expect(q).toMatch(/if \(p !== null\) setWerte\(ausProfil\(p\)\);[\s\S]*?if \(entwurf && [^\n]*\) setWerte\(entwurf\);/);
  });
  it("statt des Formulars steht der Fehler mit Wiederholen", () => {
    expect(q).toContain('titel="Ihre Angaben ließen sich nicht laden"');
    expect(q).toContain("onClick={() => { setLadefehler(null); setLadeversuch((n) => n + 1); }}");
    expect(q).toContain("}, [ladeversuch]);");
    /* Der Fehler steht vor dem Formular: kein Formular, also kein Weiter. */
    expect(q).toMatch(/\{ladefehler \? \([\s\S]*?\) : \(\s*<form/);
  });
  it("Weiter sendet erst nach dem Laden", () => {
    expect(q).toContain("if (!geladen || laeuft) return;");
  });
});
