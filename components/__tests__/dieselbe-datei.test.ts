import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { artVon, dieselbeDateiSatz } from "../dieselbe-datei";
import type { DieselbeDatei } from "@/lib/vertrag";

/* ===========================================================================
   Issue #436 (ADR 0130): dieselbe Datei schon im Konto - ein Hinweis, keine
   Sperre, an den vier Stellen, an denen der Vermieter sie sieht.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const d = (teil: Partial<DieselbeDatei>): DieselbeDatei => ({
  grund: "hochgeladen", beleg_id: "b1", name: "Grundsteuerbescheid 2025", original_dateiname: "scan.pdf",
  hochgeladen_am: "2026-10-04T09:12:00Z", objekt_id: null, objekt_name: null, ...teil,
});

describe("Die Saetze", () => {
  it("hochgeladen: mit Name und Tag", () => {
    expect(dieselbeDateiSatz(d({}), "dokument")).toBe("Diese Datei liegt schon vor: Grundsteuerbescheid 2025, hochgeladen am 04.10.2026.");
    expect(dieselbeDateiSatz(d({ name: null }), "dokument")).toContain(": scan.pdf,");
  });
  it("uebernommen: Lasses Wortlaut mit dem Fuerwort der Art, Objekte statt Immobilien", () => {
    const v = dieselbeDateiSatz(d({ grund: "uebernommen", objekt_name: "Grünleswiesen 21" }), "mietvertrag");
    expect(v).toBe("Dieser Vertrag wurde schon bei Grünleswiesen 21 übernommen. Übernehmen Sie ihn hier nur, wenn er für beide Objekte gilt.");
    expect(dieselbeDateiSatz(d({ grund: "uebernommen", objekt_name: "X" }), "rechnung")).toContain("Diese Rechnung wurde");
  });
  it("die Art aus dem Beleg", () => {
    expect(artVon({ kostenbeleg: true, dokumentart: "rechnung" })).toBe("rechnung");
    expect(artVon({ kostenbeleg: false, dokumentart: "eigene_abrechnung" })).toBe("eigene_abrechnung");
  });
});

describe("Die Stellen", () => {
  it("Liste nach dem Hochladen, Vertrag, Abrechnung und Rechnung", () => {
    expect(lies("../upload.tsx")).toContain('d.dieselbe_datei?.grund === "hochgeladen"');
    expect(lies("../pruefbildschirm.tsx")).toContain("<DieselbeDateiHinweis d={vorschlag.dieselbe_datei}");
    expect(lies("../abrechnungspruefung.tsx")).toContain("<DieselbeDateiHinweis d={vorschlag.dieselbe_datei}");
    expect(lies("../rechnungsmaske.tsx")).toContain("d={beleg.dieselbe_datei}");
  });
  it("entfernt wird dieses, an dem der Hinweis steht (seit ADR 0365 auch das erste)", () => {
    expect(lies("../dieselbe-datei.tsx")).toContain("await api().belegEntfernen(belegId);");
  });
});
