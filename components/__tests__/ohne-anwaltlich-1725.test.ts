import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";

/* ===========================================================================
   Issue #1725, Teil A: „(nicht anwaltlich geprüft)“ steht nirgends mehr im
   Nutzertext. Der Prüfstand bleibt in der Karte („Rechtlich ungeprüft“,
   ADR 0034); der Paragraph bleibt im Infoknopf. Kommentare zählen nicht.
   =========================================================================== */

describe("Kein Prüfstand im Nutzertext (#1725)", () => {
  it("findet „anwaltlich geprüft“ nur in Kommentaren", () => {
    const treffer = execSync("git grep -n 'anwaltlich geprüft' -- app components lib/meldungen.ts || true", { encoding: "utf8" })
      .split("\n")
      .filter((z) => z && !z.includes("__tests__/"))
      .filter((z) => !/:\d+:\s*(\/\/|\/?\*)/.test(z));
    expect(treffer).toEqual([]);
  });
});
