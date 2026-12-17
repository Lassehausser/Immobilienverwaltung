import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mitSatz } from "@/app/texte/vertragsbefunde";

/* ===========================================================================
   Die kleinen Rueckmeldungen vom Testen am 2026-09-22 und 2026-09-23.

   Je Issue eine Zusicherung, damit keine davon still zurueckkommt. Wo die
   Datei React hereinzieht, wird an der Quelle geprueft.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Issue #350: der Satz zur gestrichenen Lage", () => {
  const kern = {
    feld: "einheit_lage",
    gewicht: "hinweis",
    text: 'Die Lage ist eine Auswahl "links – rechts", von der eines gestrichen ist. Bitte die Seite selbst ergaenzen.',
  } as const;

  it("nennt die Auswahl und sagt, was zu tun ist", () => {
    const b = mitSatz(kern as never);
    /* Seit dem 2026-09-30 ohne Streichung: der Kern erkennt keine (#472). */
    expect(b.text).toBe(
      "Im Vertrag steht bei der Lage eine Auswahl („links – rechts“). "
        + "Welche gilt, war nicht sicher zu erkennen. Wählen Sie die Lage.",
    );
  });

  it("bleibt ein ganzer Satz, wenn der Kern keine Auswahl nennt", () => {
    const b = mitSatz({ ...kern, text: "Lage unklar." } as never);
    expect(b.text).toBe(
      "Im Vertrag steht bei der Lage eine Auswahl. "
        + "Welche gilt, war nicht sicher zu erkennen. Wählen Sie die Lage.",
    );
  });

  it("laesst jeden anderen Befund, wie er ist", () => {
    const anders = { feld: "beginn", gewicht: "hinweis", text: "Unveraendert." };
    expect(mitSatz(anders as never)).toBe(anders);
  });

  it("haengt den Befund an die Zeile der Lage", () => {
    expect(lies("../pruefbildschirm.tsx")).toContain('befundfelder: ["einheit_lage", "einheit"]');
  });
});

describe("Issue #351: kein Satz ueber ungenaue Rahmen in PDF-Dateien", () => {
  it("steht nicht mehr neben dem Blatt", () => {
    expect(lies("../blattpruefer.tsx")).not.toContain("In einer PDF-Datei liegen die Rahmen nur ungefähr");
  });
});

describe("Issue #356: gross steht der Anteil der Einheit", () => {
  const q = lies("../abrechnungspruefung.tsx");

  it("zeigt zuerst den Anteil, sonst den Betrag fuer das Objekt", () => {
    expect(q).toContain("{p.betrag_einheit_cent !== null\n                ? betragEur(p.betrag_einheit_cent)");
    expect(q).toContain('{nurObjekt ? <span className="block text-klein text-text/60">für das ganze Objekt</span> : null}');
  });

  it("nennt den Objektbetrag hinter dem Info-Knopf, wenn es beide gibt", () => {
    /* Seit dem 2026-10-03 nicht mehr klein darunter: zu viel Text unter
       jeder Kostenart, Rueckmeldung des Projektinhabers. */
    expect(q).toContain("Gesamt für das Objekt ${betragEur(p.gesamt_cent)}.");
  });
});

describe("Issue #332: liegt etwas, ist Weiter der Hauptknopf", () => {
  /* Seit dem 2026-09-24 laesst der Knopf die Unterlagen lesen, statt ins
     leere Formular zu fuehren (ADR 0210, Issue #333). Die Form bleibt die
     primaere - das war der Inhalt von #332. */
  it("traegt nach dem Hochladen die primaere Form", () => {
    const q = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(q).toMatch(/<Knopf art="primaer" onClick=\{\(\) => setLiest\(hochgeladen\.map\(\(b\) => b\.id\)\)\}[^>]*>\s*Unterlagen lesen lassen/);
  });
});

describe("Issue #334: der Erfolg geht von selbst", () => {
  const q = lies("../leseleiste.tsx");

  it("nach vier Sekunden", () => {
    expect(q).toContain("export const ERFOLG_STEHT_MS = 4000;");
    expect(q).toContain("window.setTimeout(quittiere, ERFOLG_STEHT_MS)");
  });

  it("nur ohne Probleme, und nicht, solange der Zeiger darauf liegt", () => {
    /* Seit #652 haelt auch ein Hinweis die Leiste. */
    expect(q).toContain("const nurErfolg = fertigGelesen && probleme.length === 0 && hinweise.length === 0 && bereitHin.length === 0;");
    expect(q).toContain("if (!nurErfolg || gehalten) return;");
    expect(q).toContain("onMouseEnter={() => setGehalten(true)}");
  });
});

describe("Issue #335: die Leseleiste deckt", () => {
  it("traegt den Grund der schwebenden Ebenen", () => {
    expect(lies("../leseleiste.tsx")).toContain("glas glas-deckt");
    expect(lies("../../app/globals.css")).toMatch(/\.glas\.glas-deckt \{\s*background-color: var\(--glas-schwebend\);/);
  });
});
