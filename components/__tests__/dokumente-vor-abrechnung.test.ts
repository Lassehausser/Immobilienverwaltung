import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Wunsch von Nico am 2026-10-05: Dokumente, die vor der Abrechnung noch
   geprueft werden muessen, sind in der Liste markiert. Die Seite zieht React
   und Next herein; geprueft wird deshalb an der Quelle.
   =========================================================================== */

const liste = readFileSync(new URL("../../app/(anwendung)/dokumente/page.tsx", import.meta.url), "utf8");
/* Die Regel steht seit dem 2026-10-14 in components/dokumentstand.ts (fuer
   die Duplikat-Seite); die Zahl oben bleibt in der Liste. */
const seite = readFileSync(new URL("../dokumentstand.ts", import.meta.url), "utf8");

describe("Dokumente vor der Abrechnung pruefen", () => {
  it("markiert einen ungeprueften Mietvertrag und ein Kostendokument mit offener Art", () => {
    expect(seite).toContain('return gruppe === "mietvertrag" || gruppe === "rechnung";');
    /* Seit dem 2026-11-02 ueber `zuPruefen`, das dazu alte Abrechnung und
       Mieterhoehungsschreiben nimmt (Testlauf, Notiz 15). */
    expect(seite).toContain('if (vorDerAbrechnungZuPruefen(b)) return true;');
    expect(seite).toContain('if (zuPruefen(b)) return { art: "pruefen", text: "zu prüfen" };');
  });

  it("nimmt Geprueftes, fruehere Vertraege und Rechnungen aus, die ihren eigenen Stand haben", () => {
    /* Seit dem 2026-11-11 nach der geltenden Art (Nachpruefung #1609). */
    expect(seite).toContain("if (b.kostenbeleg || b.vom_nutzer_geprueft || b.frueherer_vertrag || !art) return false;");
  });

  it("steht vor \"gelesen\", damit es nicht grau bleibt", () => {
    expect(seite.indexOf('text: "zu prüfen"')).toBeLessThan(seite.indexOf('text: "gelesen"'));
  });

  it("nimmt die Gruppe aus dem Vertrag, nicht aus einer eigenen Liste", () => {
    expect(seite).toContain('import { DOKUMENTGRUPPE } from "@/lib/vertrag";');
  });

  it("sagt oben, wie viele es sind", () => {
    /* Seit ADR 0307 eine Zeile statt eines Kastens, seit dem 2026-10-07 ein
       Schalter mit der Zahl; die Zahl bleibt. */
    /* Seit #1197 zusammen mit den offenen Rechnungen unter „offen“. */
    expect(liste).toContain('text="offen" n={offen} stand');
    /* Seit dem 2026-11-02 nur, was Art und Objekt zeigen (Testlauf, Notiz 3). */
    expect(liste).toContain("const offen = imFilter.filter(istOffen).length;");
  });
});
