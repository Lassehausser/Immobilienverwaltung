import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { anzahlDokumente, dokumentname, problemsatz, type Leseproblem } from "@/components/lesevorgang";

/* ===========================================================================
   Issue #1035, Nico-Teil 2 (Bauauftrag Punkt 2): ein Problem in der Leiste
   ist ein Eintrag mit Dokument und Grund, der Titel zaehlt Dokumente, und fuer
   einen Beleg ohne Station fragt die Leiste nach der ersten Absage nach, bis
   der Server ihn gelesen oder aufgegeben hat.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const uhr = () => "21:01";
const problem = (p: Partial<Leseproblem>): Leseproblem => ({ belegId: "b1", dokument: null, grund: "Grund.", naechsterVersuch: null, ...p });

describe("Der Satz eines Problems", () => {
  it("nennt Dokument und Grund", () => {
    expect(problemsatz(problem({ dokument: "Messdienst.pdf", grund: "Das Lesen hat zu lange gedauert." }), uhr))
      .toBe("Messdienst.pdf: Das Lesen hat zu lange gedauert.");
  });
  it("ohne bekanntes Dokument nur den Grund", () => {
    expect(problemsatz(problem({ grund: "Das Lesen hat zu lange gedauert." }), uhr)).toBe("Das Lesen hat zu lange gedauert.");
  });
  it("solange der Server es noch einmal versucht, den vorhandenen Satz mit der Uhrzeit", () => {
    expect(problemsatz(problem({ dokument: "Messdienst.pdf", naechsterVersuch: "2026-10-12T19:01:00Z" }), uhr))
      .toBe("Messdienst.pdf ließ sich nicht lesen. Wir versuchen es um 21:01 Uhr noch einmal.");
    expect(problemsatz(problem({ naechsterVersuch: "2026-10-12T19:01:00Z" }), uhr))
      .toBe("Ein Dokument ließ sich nicht lesen. Wir versuchen es um 21:01 Uhr noch einmal.");
  });
  it("hält ADR 0334: kein „Bitte“, höchstens zwei Sätze", () => {
    const q = lies("../lesevorgang.tsx");
    const saetze = [...q.matchAll(/"((?:Auch|Ein Dokument)[^"]*nicht lesbar[^"]*|Ein Dokument ließ sich auch[^"]*)"/g)].map((m) => m[1]);
    expect(saetze.length).toBeGreaterThan(0);
    for (const s of saetze) {
      expect(s).not.toContain("Bitte");
      expect(s.split(/[.!?](?:\s|$)/).filter((t) => t.trim()).length).toBeLessThanOrEqual(2);
    }
  });
});

describe("Der Titel zählt Dokumente", () => {
  it("zwei Absagen an einem Dokument sind eines, ohne Kennung zählt jedes", () => {
    expect(anzahlDokumente([problem({ belegId: "a" }), problem({ belegId: "a" }), problem({ belegId: "b" })])).toBe(2);
    expect(anzahlDokumente([problem({ belegId: null }), problem({ belegId: null })])).toBe(2);
  });
  it("die Leiste nutzt die Zählung", () => {
    expect(lies("../leseleiste.tsx")).toContain("anzahlDokumente(probleme) === 1");
  });
});

describe("Wie das Dokument heißt", () => {
  it("der Absender, sonst der Dateiname", () => {
    expect(dokumentname({ lieferant: "Messdienst GmbH", original_dateiname: "hk.pdf" })).toBe("Messdienst GmbH");
    expect(dokumentname({ lieferant: "  ", original_dateiname: "hk.pdf" })).toBe("hk.pdf");
    expect(dokumentname({ lieferant: "", original_dateiname: null })).toBeNull();
  });
});

describe("Die Leiste fragt nach (B9-A)", () => {
  const q = lies("../lesevorgang.tsx");
  it("nur Belege ohne Station, nur gegen den Server, im Takt von `beobachte`", () => {
    expect(q).toContain('einreihen("rechnung", belegIds, true, art?.name, true)');
    expect(q).toContain("if (nachfragen) frageNach(id, naechster !== null);");
    expect(q).toContain('if (!amServer("belegeAuflisten") || !amServer("belegAuslesen")) return;');
    expect(q).toContain("alle = await api().belegeAuflisten();");
    expect(q).toContain("await new Promise((r) => setTimeout(r, ABFRAGE_MS));");
  });
  it("wertet naechster_versuch und lesefehler aus, kein neuer Serverwert", () => {
    expect(q).toContain("if (b.naechster_versuch) {");
    expect(q).toContain('} else if (b.lesefehler || b.status === "nicht_lesbar") {');
    expect(q).toContain('} else if (b.status !== "abgelegt") {');
  });
  it("gelesen streicht das Problem, ein geglückter neuer Versuch ebenso", () => {
    expect(q).toContain(".filter((p) => p.belegId === null || !weg.includes(p.belegId))");
    expect(q).toContain("probleme: [...s.probleme.filter((p) => p.belegId !== id), ...(problem === null ? [] : [problem])],");
  });
  it("hört nach einer ganzen Reihe auf", () => {
    expect(q).toContain("const NACHFRAGEN_HOECHSTENS_MS = 30 * 60_000;");
  });
});

describe("Stationen nennen das Dokument, wenn sein Name bekannt ist", () => {
  it("fragt die Belegliste nach Absender und Dateiname", () => {
    const q = lies("../lesevorgang.tsx");
    const ab = q.indexOf("for (const id of s.nicht_lesbar)");
    expect(ab).toBeGreaterThan(-1);
    expect(q.indexOf("const dokument = b ? dokumentname(b) : null;", ab)).toBeGreaterThan(ab);
  });
});
