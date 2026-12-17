import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fassungensaetze } from "../../app/texte/freigegebene-fassungen";
import type { GetroffeneFassung } from "@/lib/vertrag";

/* ===========================================================================
   Issue #674 (ADR 0287): aendert sich ein Beleg, der in einer freigegebenen
   Abrechnung steht, sagt die Seite es - ein Hinweis, keine Sperre.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const fassung = (teil: Partial<GetroffeneFassung>): GetroffeneFassung => ({
  fassung_id: "f1", abrechnung_id: "a1", jahr: 2025, zeitraum_von: "2025-01-01", zeitraum_bis: "2025-12-31",
  mietverhaeltnis_id: "m1", bezeichnung: "EG links, Maria Schulz", fassung: 1, zustand: "geprueft", beleg: "enthalten",
  ...teil,
});

describe("Die Saetze", () => {
  it("je Jahr einer, die Mieter zusammen", () => {
    const s = fassungensaetze([fassung({}), fassung({ mietverhaeltnis_id: "m2", bezeichnung: "OG, Ben Kraus" })], "entfernen");
    expect(s).toHaveLength(1);
    expect(s[0]).toContain("in die freigegebene Abrechnung 2025 für EG links, Maria Schulz und OG, Ben Kraus");
    expect(s[0]).toContain("erstellen Sie dort eine neue Fassung");
  });
  it("beim Schluessel und bei der Zahlung je eigener Wortlaut", () => {
    expect(fassungensaetze([fassung({})], "schluessel")[0]).toMatch(/^Die freigegebene Abrechnung 2025 .* bisherigen Schlüssel/);
    expect(fassungensaetze([fassung({ beleg: "fehlt", jahr: 2026 })], "zahlung")[0]).toContain("fällt jetzt in das Jahr 2026");
  });
  it("leer, wenn nichts getroffen ist", () => {
    expect(fassungensaetze([], "entfernen")).toEqual([]);
  });
});

describe("Die Stellen", () => {
  it("Entfernen haelt nach dem Zuruecknehmen an, wenn eine Fassung getroffen ist", () => {
    const k = lies("../dokument-entfernen.tsx");
    expect(k).toContain('setFassungen(fassungensaetze(getroffen, "entfernen"))');
    expect(k).toContain("Trotzdem entfernen");
    expect(k).not.toContain('f.code === "bereits_freigegeben"');
  });
  it("Schluessel und Zahlung zeigen den Hinweis", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx")).toContain('fassungensaetze(neu.freigegebene_fassungen ?? [], "schluessel")');
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).toContain('fassungensaetze(gesetzt.freigegebene_fassungen ?? [], "zahlung")');
  });
});
