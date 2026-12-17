import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gemeinsamerBetrag } from "@/lib/vorauszahlung-gemeinsam";
import { GEMEINSAM_BESCHRIFTUNG, gemeinsamesFeld } from "../vertragsanpassungen";

/* ===========================================================================
   Issue #1649: „Betriebs- und Heizkosten zusammen“ gilt auch fuer die
   Mieterhoehung. Das Schreiben zeigt eine Zeile statt zwei, und zwar das
   Feld, das der Server nach `gemeinsamerBetrag` nimmt.
   =========================================================================== */

const anp = readFileSync(new URL("../vertragsanpassungen.tsx", import.meta.url), "utf8");
const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

const BK = "vorauszahlung_betriebskosten_cent";

describe("Mieterhoehung mit gemeinsamem Betrag", () => {
  it("zeigt das Feld, das der Server nimmt", () => {
    const faelle: [number | null, number | null][] = [
      [18000, 6000], [null, 16000], [null, null], [12000, null], [0, 16000], [0, null], [16000, 16000],
    ];
    for (const [bk, hk] of faelle) {
      const feld = gemeinsamesFeld(bk, hk);
      const gezeigt = feld === BK ? bk : hk;
      expect((gezeigt ?? 0) > 0 ? gezeigt : null).toBe(gemeinsamerBetrag(bk, hk).betriebskostenCent);
    }
  });
  it("gewaehlt wird aus dem Gelesenen, nicht aus dem Getippten", () => {
    expect(anp).toContain("gemeinsamesFeld(a.neu[BK] ?? null, a.neu[HK] ?? null)");
    expect(anp).not.toMatch(/gemeinsamesFeld\(form\./);
  });
  it("Befund und Rahmen des weggefallenen Feldes gehen nicht verloren", () => {
    expect(anp).toContain("feld={feldDerZeile(g.lesung, g.form)}");
    expect(anp).toContain("rahmen={rahmen}");
  });
  it("eine Zeile unter dem Namen vom Vertrag", () => {
    expect(GEMEINSAM_BESCHRIFTUNG).toBe("Vorauszahlung Betriebs- und Heizkosten");
    expect(pruef).toContain(`"${GEMEINSAM_BESCHRIFTUNG}"`);
    expect(anp).toMatch(/angaben\.map\(/);
    expect(anp).toMatch(/betraegeKurz\.filter\(/);
  });
  it("der Pruefbildschirm reicht das Kaestchen durch", () => {
    expect(pruef).toMatch(/<MieterhoehungenZumVertrag[\s\S]{0,600}gemeinsam=\{gemeinsam\}/);
  });
});
