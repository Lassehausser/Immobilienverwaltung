import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { satzZu } from "@/lib/meldungen";

/* Issue #1196, Teil Namen: Absender und Kontoinhaber verschieden heisst ein
   Hinweis in Schritt 1 und in den Einstellungen, der nichts anhaelt. */
const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Hinweis bei verschiedenem Kontoinhaber (#1196)", () => {
  it("der Satz kommt aus dem Katalog, ohne „Bitte“, hoechstens zwei Saetze", () => {
    const s = satzZu("kontoinhaber_weicht_ab", { absender: "A und B eGbR", kontoinhaber: "B und A eGbR" });
    expect(s).toContain("„B und A eGbR“");
    expect(s).not.toMatch(/Bitte/);
    expect(s.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(2);
  });
  it("Schritt 1 zeigt ihn mit dem Weg zum Konto", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx")).toContain("kontoAbweichung={p.kontoinhaber_weicht_ab ?? null}");
    const v = lies("../versandangaben.tsx");
    expect(v).toContain('{satzZu("kontoinhaber_weicht_ab", kontoAbweichung)}');
    expect(v).toContain('href="/einstellungen/zahlungskonto" rueckziel="hier"');
  });
  it("die Einstellungen zeigen ihn als Hinweis zur Kenntnis und laden nach dem Speichern neu", () => {
    const e = lies("../../app/(anwendung)/einstellungen/zahlungskonto/page.tsx");
    expect(e).toContain('<Hinweis art="neutral" className="mt-a4">{satzZu("kontoinhaber_weicht_ab", profil.kontoinhaber_weicht_ab)}</Hinweis>');
    expect(e).toContain("api().profilLaden().then((p) => { if (p) setProfil(p); }).catch(() => {});");
  });
});
