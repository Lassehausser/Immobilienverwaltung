import { describe, expect, it } from "vitest";
import { HALTBARKEIT_MS, istFrisch } from "../entwurf";

/* ===========================================================================
   Die Haltbarkeit eines Entwurfs.

   Bis zum 2026-09-23 stand ueber FASSUNG der Satz „Sie leben Minuten, nicht
   Wochen" - und nichts hielt ihn ein. Der Entwurf liegt im `localStorage`,
   der Zeitstempel wurde geschrieben und nie gelesen. Ein halb getipptes
   Formular von vorgestern kam wieder hoch, als waere es von eben.

   Geprueft wird die reine Entscheidung, nicht der Browser: `istFrisch` nimmt
   den Zeitstempel und das Jetzt entgegen. Kein `Date.now()` im Inneren, sonst
   liesse sich die Regel nicht pruefen.
   =========================================================================== */

const JETZT = Date.parse("2026-09-23T16:00:00.000Z");
const vorMinuten = (m: number) => new Date(JETZT - m * 60_000).toISOString();

describe("istFrisch", () => {
  it("nimmt einen Entwurf von eben", () => {
    expect(istFrisch(vorMinuten(0), JETZT)).toBe(true);
  });

  it("nimmt einen Entwurf von vor einer Stunde", () => {
    expect(istFrisch(vorMinuten(60), JETZT)).toBe(true);
  });

  it("nimmt ihn genau an der Grenze noch", () => {
    expect(istFrisch(new Date(JETZT - HALTBARKEIT_MS).toISOString(), JETZT)).toBe(true);
  });

  it("verwirft ihn eine Sekunde danach", () => {
    expect(istFrisch(new Date(JETZT - HALTBARKEIT_MS - 1000).toISOString(), JETZT)).toBe(false);
  });

  it("verwirft einen von gestern", () => {
    expect(istFrisch(vorMinuten(24 * 60), JETZT)).toBe(false);
  });

  describe("was kein Alter nennt, gilt als alt", () => {
    it("verwirft einen fehlenden Zeitstempel", () => {
      expect(istFrisch(undefined, JETZT)).toBe(false);
      expect(istFrisch(null, JETZT)).toBe(false);
    });

    it("verwirft etwas, das kein Text ist", () => {
      expect(istFrisch(12345, JETZT)).toBe(false);
      expect(istFrisch({ }, JETZT)).toBe(false);
    });

    it("verwirft einen unlesbaren Text", () => {
      expect(istFrisch("neulich", JETZT)).toBe(false);
      expect(istFrisch("", JETZT)).toBe(false);
    });
  });

  it("verwirft einen Zeitstempel aus der Zukunft", () => {
    /* Eine verstellte Uhr, kein frischer Entwurf. Ohne diese Regel waere ein
       Eintrag mit dem Jahr 2099 fuer immer gueltig. */
    expect(istFrisch(vorMinuten(-5), JETZT)).toBe(false);
  });

  it("haelt die Haltbarkeit bei zwei Stunden", () => {
    /* Die Zahl steht im Test, damit ihre Aenderung eine Entscheidung ist und
       kein Nebeneffekt. → ADR 0186 */
    expect(HALTBARKEIT_MS).toBe(2 * 60 * 60 * 1000);
  });
});
