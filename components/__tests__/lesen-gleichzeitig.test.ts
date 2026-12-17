import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #1035: Rechnungen werden gleichzeitig gelesen, die Leiste nennt
   Dokument und Grund, und eine nicht lesbare Rechnung hat „Wiederholen“.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Gleichzeitig lesen", () => {
  it("PDFs laufen zu viert nebeneinander, alles andere allein", () => {
    const q = lies("../lesevorgang.tsx");
    expect(q).toContain("export const GLEICHZEITIG_PDF = 4;");
    expect(q).toContain("Promise.race");
  });
  it("die Rechnungsmaske meldet PDF und Dateiname", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain('name: datei.name });');
    expect(lies("../upload.tsx")).toContain("danach(angenommen, datei)");
  });
});

describe("Die Leiste nennt Dokument und Grund", () => {
  /* Seit dem 2026-10-13 ein Eintrag mit Kennung, Dokument und Grund statt
     eines fertigen Satzes; den Satz setzt `problemsatz` zusammen
     (leiste-fragt-nach.test.ts). */
  it("das Problem trägt den Namen des Dokuments", () => {
    expect(lies("../lesevorgang.tsx")).toContain("problem = { belegId: id, dokument: name ?? null, grund, naechsterVersuch: naechster };");
  });
  it("ein Problem steht vor der Zahl der Funde", () => {
    const q = lies("../leseleiste.tsx");
    expect(q.indexOf("? problemsatz(probleme[0], uhrzeit)")).toBeGreaterThan(-1);
    /* Seit #1035 (Frage 15) gibt es die Zahl der Funde gar nicht mehr. */
    expect(q).not.toContain("Angaben gefunden");
  });
});

describe("Wiederholen", () => {
  it("die Einzelseite sagt, dass die Rechnung nicht lesbar war, und bietet „Wiederholen“", () => {
    const q = lies("../rechnungsmaske.tsx");
    expect(q).toContain("Die Rechnung ließ sich nicht lesen");
    expect(q).toContain("<NochEinmalLesen belegId={beleg.id}");
    expect(lies("../noch-einmal-lesen.tsx")).toContain("Wiederholen");
    expect(lies("../noch-einmal-lesen.tsx")).not.toMatch(/>\s*Noch einmal lesen\s*</);
  });
  it("die Dokumentliste nennt sie „nicht lesbar“", () => {
    /* Seit dem 2026-10-14 steht der Stand in components/dokumentstand.ts. */
    expect(lies("../dokumentstand.ts")).toContain('if (b.lesefehler) return { art: "fehler", text: "nicht lesbar" };');
  });
});
