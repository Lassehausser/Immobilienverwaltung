import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* #1042: „Konto erstellen“ leitet eine angemeldete Person weiter. */
describe("Konto erstellen bei bestehender Sitzung", () => {
  const q = readFileSync(new URL("../../app/einrichtung/konto/page.tsx", import.meta.url), "utf8");
  it("fragt den Einrichtungsstand und geht weiter, ohne Sitzung bleibt die Seite", () => {
    expect(q).toContain(".einrichtungsstandLaden()");
    expect(q).toContain('router.replace(stand.weiter ? `/einrichtung/${stand.weiter}` : "/start");');
    /* Seit #705 mit Ausnahme: ohne Route fuer „Konto erstellen“ nach „Anmelden“. */
    expect(q).toContain('if (aktiv && nurImNachbau("kontoAnlegen")) router.replace("/anmeldung");');
  });
});
