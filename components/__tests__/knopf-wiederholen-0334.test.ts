import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { NETZ_SATZ } from "@/app/texte/serverfehler";

/* ===========================================================================
   ADR 0334, Punkte 4 und 5, Issue #983: ein Knopf hat ein oder zwei Woerter,
   „Wiederholen“ statt „Erneut versuchen“; kein Satz mit „Bitte“.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const MIT_KNOPF = [
  "../../app/page.tsx",
  "../../app/einrichtung/abschluss/page.tsx",
  "../../app/einrichtung/objekt/page.tsx",
  "../../app/einrichtung/upload/abrechnung/umlage/page.tsx",
  "../../app/einrichtung/upload/objekte/page.tsx",
  "../anmeldeweg.tsx",
  "../mietverhaeltnisse-erfassung.tsx",
];

describe("Knopf nach einem Ladefehler", () => {
  it.each(MIT_KNOPF)("%s sagt „Wiederholen“", (pfad) => {
    const q = lies(pfad);
    expect(q).toContain("Wiederholen");
    expect(q).not.toContain("Erneut versuchen");
  });
});

describe("Satz ohne Verbindung", () => {
  it("ein Satz, ohne „Bitte“", () => {
    expect(NETZ_SATZ).toBe("Der Server ist gerade nicht erreichbar.");
  });
  it("die Anbindung nimmt ihn an allen drei Stellen", () => {
    const h = lies("../../app/anbindung/http.ts");
    expect(h.match(/"netz_nicht_erreichbar",\s*NETZ_SATZ,/g)).toHaveLength(3);
    expect(h).not.toContain("Bitte später erneut versuchen");
  });
});
