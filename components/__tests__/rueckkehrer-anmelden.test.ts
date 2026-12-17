import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #1042, Ablauf E1: wer in diesem Browser schon angemeldet war und
   dessen Sitzung abgelaufen ist, landet auf „Anmelden“ mit eingetragener
   Adresse, nicht auf „Konto erstellen“. Fremde kommen weiter dorthin.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Rueckkehrer", () => {
  it("die Weiche schickt sie auf „Anmelden“, Fremde auf „Konto erstellen“", () => {
    expect(lies("../../app/page.tsx")).toContain('router.replace(angemeldeteEmail() || warAngemeldet() || nurImNachbau("kontoAnlegen") ? "/anmeldung" : "/einrichtung/konto")');
  });
  it("die Anmeldung belegt die Adresse vor und setzt den Fokus ins Passwort", () => {
    const q = lies("../../app/anmeldung/page.tsx");
    expect(q).toContain("const bekannt = angemeldeteEmail();");
    expect(q).toContain('querySelector<HTMLInputElement>(\'input[type="password"]\')?.focus()');
  });
  it("Token und Erneuerungsschein gehen nur zusammen, also wird vorher erneuert", () => {
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toMatch(/schreibe\(TOKEN_SCHLUESSEL, null\);\s*schreibe\(ERNEUERUNG_SCHLUESSEL, null\);/);
    /* Seit der Pruefrunde zu #617 ueber sitzungspflege(): ohne Sitzung, im
       zweiten Versuch und beim Schliessen (keepalive) nicht. */
    expect(http).toContain("if (antwort.status === 401 && pflege.nach401Erneuern && tokenLesen() !== null) {");
    expect(http).toContain("nach401Erneuern: pflegt && !o.zweiterVersuch");
  });
});
