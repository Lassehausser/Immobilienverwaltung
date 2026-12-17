import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MELDUNGEN, satzZu } from "@/lib/meldungen";

/* ===========================================================================
   Issue #987 (Lasse, 2026-10-11): auf der Pruefseite der Abrechnung stehen
   Frage und Auskunft nicht mehr als ein Block unter „Gut zu wissen“. Die
   Frage hat einen eigenen Kasten, die Auskuenfte stehen unter „Zur
   Kenntnis“, je Punkt durch eine Linie getrennt; der Satz zum laufenden
   Zeitraum ist kurz und steht im Katalog (ADR 0334).
   =========================================================================== */

const q = readFileSync(new URL("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx", import.meta.url), "utf8");

describe("Pruefseite der Abrechnung: Fragen und Auskuenfte", () => {
  it("der Satz zum laufenden Zeitraum ist kurz und steht im Katalog", () => {
    expect(satzZu("vorauszahlung_angenommen", {})).toBe("Der Abrechnungszeitraum läuft noch.");
    expect(MELDUNGEN.vorauszahlung_angenommen.stufe).toBe("zur_kenntnis");
    /* Seit dem 2026-11-09 wieder nur dieser eigene Satz: „Wann bezahlt?“
       steht als Frage im Schritt „Kosten“; sonst weiter `h.meldung`. */
    /* Seit dem 2026-11-12 ohne den langen Satz bei `belege_ungeprueft`:
       der steht dort im Infoknopf (Nico: „sehr viel Infotext“). */
    expect(q).toMatch(/h\.art === "vorauszahlung_angenommen"\s*\? satzZu\("vorauszahlung_angenommen", \{\}\)\s*: h\.art === "belege_ungeprueft" \? null : h\.meldung\}/);
  });
  it("die Frage steht als eigene Benachrichtigung, mit ihr als Ueberschrift", () => {
    /* Seit dem 2026-10-28 kein Kasten ueber den Angaben mehr, sondern eine
       Benachrichtigung oben rechts (Testlauf Abrechnung, Notizen 1 und 3). */
    expect(q).toContain('satz: h.art === "wohnflaeche_weicht_ab" ? satzZu("wohnflaeche_weicht_ab", h.werte) : h.meldung,');
    expect(q).toContain("...fragen.map((h) => ({");
    expect(q).toContain("const auskuenfte = (p.hinweise_abrechnung ?? []).filter((h) => !istFrage(h) && !imSchrittKosten(h));");
  });
  it("die Auskuenfte unter „Zur Kenntnis“, getrennt durch Linien", () => {
    expect(q).not.toContain('titel="Gut zu wissen"');
    expect(q).toContain('<ul className="flex flex-col divide-y divide-beige-32">');
  });
});
