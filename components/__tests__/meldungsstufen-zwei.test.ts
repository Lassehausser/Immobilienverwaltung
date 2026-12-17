import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   ADR 0307, Issue #798, zweites Paket: Finanzen, Objekte, Einstellungen,
   Mietverhaeltnisse.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Zur Kenntnis statt zu pruefen", () => {
  it("Hinweise zu den Kosten eines Objekts sind neutral", () => {
    expect(lies("../../app/(anwendung)/finanzen/[id]/page.tsx")).toContain('<Hinweis art="neutral" titel="Zu den Kosten dieses Objekts"');
  });
  it("ohne Angaben fuehrt das Zahlungskonto zu den Angaben", () => {
    const z = lies("../../app/(anwendung)/einstellungen/zahlungskonto/page.tsx");
    expect(z).toContain('art="neutral"');
    expect(z).toContain('href="/einstellungen/konto"');
  });
});

describe("Zu pruefen ohne Kasten", () => {
  it("Flaeche und auffaellige Mietvertraege als Zeilen", () => {
    expect(lies("../objektformular.tsx")).not.toContain('<Hinweis art="pruefen" className="mt-a3">{flaechenhinweis(e)}</Hinweis>');
    expect(lies("../mietverhaeltnisse-erfassung.tsx")).not.toContain('titel="Bitte kurz prüfen"');
  });
});

describe("Rote Kaesten ohne nichtssagenden Titel", () => {
  it("Antwort, Einstellungen, Zuordnung, Bankverbindungen", () => {
    /* Nur am roten Kasten; die Seitenueberschriften heissen weiter so. */
    expect(lies("../zustimmung.tsx")).not.toContain('<Hinweis art="fehler" titel="Antwort"');
    expect(lies("../../app/(anwendung)/einstellungen/page.tsx")).not.toContain('<Hinweis art="fehler" titel="Einstellungen"');
    expect(lies("../../app/(anwendung)/einstellungen/zuordnung/page.tsx")).not.toContain('<Hinweis art="fehler" titel="Zuordnung"');
    expect(lies("../../app/(anwendung)/einstellungen/bankverbindungen/page.tsx")).not.toContain('<Hinweis art="fehler" titel="Bankverbindungen"');
  });
});
