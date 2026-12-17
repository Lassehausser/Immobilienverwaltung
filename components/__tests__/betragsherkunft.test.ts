import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BETRAGSHERKUNFT_SATZ, NACHLASS_GERECHNET_SATZ } from "@/app/texte/betragsherkunft";

/* ===========================================================================
   Was die Maschine an einem Betrag getan hat, steht unter ihm (Schritt 5,
   Nico, 2026-11-10). Netto auf brutto und der gezahlte Betrag hatten ihren
   Satz seit #1602; still waren die Summe einer Messdienstabrechnung und der
   aus dem Prozentsatz gerechnete Rabatt, der nur „prüfen“ trug.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const texte = readFileSync(new URL("../../app/texte/betragsherkunft.ts", import.meta.url), "utf8");

describe("Herkunft eines Betrags", () => {
  it("die zwei stillen Fälle haben ihren Satz", () => {
    expect(BETRAGSHERKUNFT_SATZ.messdienst).toBe("Summe der Zeilen dieser Kostenart auf der Messdienstabrechnung.");
    expect(NACHLASS_GERECHNET_SATZ).toBe("Aus dem Prozentsatz auf dem Dokument gerechnet.");
  });

  it("jede Herkunft ohne Satz nennt ihren Grund", () => {
    for (const [herkunft, satz] of Object.entries(BETRAGSHERKUNFT_SATZ)) {
      if (satz !== null) continue;
      const zeile = texte.split("\n").findIndex((z) => z.trim().startsWith(`${herkunft}: null`));
      expect(zeile, herkunft).toBeGreaterThan(0);
      expect(texte.split("\n")[zeile - 1], `Grund über „${herkunft}: null“`).toMatch(/\*\/\s*$/);
    }
  });

  it("die Sätze folgen den Satzregeln", () => {
    for (const satz of [...Object.values(BETRAGSHERKUNFT_SATZ), NACHLASS_GERECHNET_SATZ].filter((s): s is string => s !== null)) {
      expect(satz).not.toMatch(/Bitte/);
      expect(satz.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(2);
      expect(satz).not.toMatch(/\d/);
    }
  });

  it("die Maske zeigt sie unter dem Betrag, solange er der vorbelegte ist", () => {
    const fn = maske.slice(maske.indexOf("function betragssaetze("), maske.indexOf("/* Eine Position des Entwurfs oder der Vorbelegung"));
    expect(fn).toContain("if (!betragUnveraendert(p)");
    expect(fn).toContain("BETRAGSHERKUNFT_SATZ[p.betragAus]");
    expect(fn).toContain("p.nachlass?.gerechnet");
  });
});
