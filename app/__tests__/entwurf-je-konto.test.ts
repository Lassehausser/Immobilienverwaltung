import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Die Entwuerfe der Einrichtung (app/entwurf.ts) tragen keine Kontokennung.
   Damit ein Konto nie die halb getippten Angaben eines anderen sieht, werden
   sie an drei Stellen geraeumt: beim Abmelden, beim Anlegen eines Kontos und
   bei der Anmeldung eines anderen Kontos als zuletzt. Seit dem 2026-09-24. */

const http = readFileSync(new URL("../anbindung/http.ts", import.meta.url), "utf8");

function rumpf(name: string): string {
  const start = http.indexOf(`async ${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  const naechste = http.indexOf("\n    async ", start + 1);
  return http.slice(start, naechste === -1 ? undefined : naechste);
}

describe("Entwuerfe je Konto", () => {
  it("raeumt beim Anlegen eines Kontos", () => {
    expect(rumpf("kontoAnlegen")).toContain("loescheAlleEntwuerfe()");
  });

  it("raeumt bei der Anmeldung nur, wenn sich das Konto aendert", () => {
    /* Seit #699 in `angenommen`, das `anmelden` und `passwortSetzen` teilen. */
    expect(rumpf("anmelden")).toContain("return angenommen(s);");
    expect(rumpf("passwortSetzen")).toContain("return angenommen(s);");
    const r = http.slice(http.indexOf("function angenommen("), http.indexOf("\n}\n", http.indexOf("function angenommen(")));
    expect(r).toContain("const vorher = window.localStorage.getItem(EMAIL_SCHLUESSEL);");
    expect(r).toContain("if (vorher !== s.email) void loescheAlleEntwuerfe();");
  });
});
