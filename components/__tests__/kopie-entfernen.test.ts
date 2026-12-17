import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { schonDaSatz, schonErledigt, stapelSatz } from "../upload";
import type { Beleg } from "@/app/anbindung";

/* ADR 0425: eine eben hochgeladene Kopie einer vorhandenen Datei wird
   sofort wieder entfernt, und das vorhandene Exemplar tritt an ihre Stelle. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const ablage = lies("../upload.tsx");
const b = (x: Partial<Beleg>) => ({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: null, ...x }) as Beleg;

describe("Kopie gleich wieder entfernen (ADR 0425)", () => {
  it("entfernt nur bei `hochgeladen` und meldet das vorhandene Exemplar", () => {
    /* Seit dem 2026-10-28 in `ohneKopie`, die jeder Weg nimmt
       (kopie-ueberall.test.ts). */
    expect(ablage).toContain('if (gleich?.grund !== "hochgeladen" || gleich.beleg_id === angenommen.beleg_id) return { angenommen };');
    expect(ablage).toContain("await api().belegEntfernen(angenommen.beleg_id)");
    expect(ablage).toContain("return { angenommen: { ...angenommen, beleg_id: gleich.beleg_id, dieselbe_datei: null }, schonDa: { vorhanden } };");
    // Scheitert das Entfernen, bleibt der bisherige Weg.
    expect(ablage).toContain("if (!weg) return { angenommen };");
    expect(ablage).toContain("await danach(ohne.angenommen, datei, ohne.schonDa);");
  });

  it("zeigt jede Datei, die schon vorlag, mit einem Satz", () => {
    expect(schonDaSatz(b({}))).toContain("lag schon vor");
    expect(schonDaSatz(b({ vom_nutzer_geprueft: true }))).toContain("ist geprüft");
    expect(schonDaSatz(null)).toContain("weiter geht es mit dem vorhandenen Dokument");
    for (const satz of [schonDaSatz(b({})), schonDaSatz(b({ vom_nutzer_geprueft: true }))]) {
      expect(satz.split(". ").length).toBeLessThanOrEqual(2);
      expect(satz).not.toMatch(/Bitte/);
    }
  });

  it("ein geprüftes oder übernommenes geht nicht noch einmal in die Prüfung", () => {
    expect(schonErledigt(b({}))).toBe(false);
    expect(schonErledigt(b({ vom_nutzer_geprueft: true }))).toBe(true);
    expect(schonErledigt(b({ automatisch_uebernommen_am: "2026-10-28T10:00:00Z" }))).toBe(true);
    expect(schonErledigt(null)).toBe(false);
    const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(seite).toContain("if (schonDa && schonErledigt(schonDa.vorhanden)) {");
    expect(lies("../rechnungsmaske.tsx")).toContain("if (schonDa && schonErledigt(schonDa.vorhanden)) return;");
  });

  it("sagt über dem Stapel, was aus ihm geworden ist", () => {
    expect(stapelSatz({ a: "neu", b: "neu" })).toBeNull();
    expect(stapelSatz({ a: "neu", b: "schon_da", c: "uebernommen" })).toBe("3 Dateien: 1 neu, 1 schon da und noch zu prüfen, 1 schon übernommen.");
    expect(stapelSatz({ a: "uebernommen" })).toBe("1 Datei: 1 schon übernommen.");
  });

  it("der Nachbau meldet dieselbe Datei schon beim Hochladen", () => {
    expect(lies("../../app/anbindung/mock.ts")).toContain("dieselbe_datei: alsZeile?.dieselbe_datei ?? null");
  });
});
