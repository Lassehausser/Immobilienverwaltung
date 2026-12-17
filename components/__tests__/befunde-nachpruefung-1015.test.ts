import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { profilstand } from "@/app/einrichtung/upload/profilpflicht";

/* ===========================================================================
   Nachprüfung des Projektinhabers vom 2026-10-15.

   - Die Marke eines schweren Befunds heißt „prüfen“ in Rot, nicht mehr
     „bitte kurz prüfen“ (ADR 0334, Punkt 4: kein „Bitte“).
   - Die Upload-Seiten der Einrichtung zeigen ohne Profil statt der
     Ablagefläche den Weg zu den Profildaten. Scheitert die Abfrage, bleibt
     alles wie bisher.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Marke bei schwerem Befund", () => {
  it("heißt „prüfen“ und bleibt rot", () => {
    const q = lies("../blattpruefer.tsx");
    expect(q).toContain('? { art: "fehler" as Statusart, text: "prüfen" }');
    expect(q).not.toContain('text: "bitte kurz prüfen"');
  });
});

describe("Profil vor dem Hochladen", () => {
  it("fehlt nur bei der ausdrücklichen Antwort „kein Profil“", () => {
    expect(profilstand(null, false)).toBe("fehlt");
    expect(profilstand({ id: "p1" } as never, false)).toBe("da");
  });
  it("lädt, solange keine Antwort da ist", () => {
    expect(profilstand(undefined, false)).toBe("laedt");
  });
  it("scheitert die Abfrage, geht es weiter wie bisher", () => {
    expect(profilstand(undefined, true)).toBe("da");
  });
  it("beide Upload-Seiten zeigen ohne Profil den Hinweis statt der Ablagefläche", () => {
    for (const pfad of [
      "../../app/einrichtung/upload/mietvertraege/page.tsx",
      "../../app/einrichtung/upload/abrechnung/page.tsx",
    ]) {
      const q = lies(pfad);
      expect(q).toContain("const profil = useProfilstand();");
      expect(q).toMatch(/\{profil === "fehlt" \? \(\s*<ZuerstProfildaten \/>/);
    }
  });
  it("der Hinweis verweist auf die Profildaten der Einrichtung", () => {
    const q = lies("../../app/einrichtung/upload/profilpflicht.tsx");
    expect(q).toContain('titel="Zuerst Ihre Profildaten"');
    expect(q).toContain('href="/einrichtung/profil"');
    expect(q).toContain(">Zu den Profildaten</Verweisknopf>");
  });
});
