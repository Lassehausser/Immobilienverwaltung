import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { EINMALARTEN, gespeicherteAntwort } from "../einmalzahlungen";
import { HINWEISANTWORTEN } from "@/lib/beleg/hinweisantworten";

/* ===========================================================================
   Die Knoepfe zur Einmalzahlungs-Frage (ADR 0257, Issue #590), seit dem
   2026-10-04.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Einmalzahlungen", () => {
  it("kennt genau die beiden Arten mit den Antworten des Kerns", () => {
    expect([...EINMALARTEN].sort()).toEqual(["vertrag_einmalzahlung", "vertrag_einmalzahlung_frage"]);
    expect(HINWEISANTWORTEN.vertrag_einmalzahlung).toEqual(["einmalig", "monatlich"]);
    expect(HINWEISANTWORTEN.vertrag_einmalzahlung_frage).toEqual(["einmalig", "monatlich"]);
  });

  it("liest die gespeicherte Antwort am Hinweis", () => {
    expect(gespeicherteAntwort({ antwort: { antwort: "monatlich", am: "x" } } as never)).toBe("monatlich");
    expect(gespeicherteAntwort({ antwort: null } as never)).toBeNull();
    expect(gespeicherteAntwort({ antwort: { antwort: "frueherer_eigentuemer_wohnt", am: "x" } } as never)).toBeNull();
  });

  it("schickt die Antwort an den Server und holt danach den Vorschlag neu", () => {
    const q = lies("../einmalzahlungen.tsx");
    expect(q).toContain("await api().hinweisBeantworten(belegId, { schluessel: s, antwort });");
    expect(q).toContain("await onBeantwortet?.();");
  });

  it("steht im Pruefbildschirm als eigener Abschnitt und nicht noch einmal an einer Zeile", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q).toContain('befunde={vorschlag.befunde.filter((b) => EINMALARTEN.has(b.art ?? ""))}');
    expect(q).toContain('&& !EINMALARTEN.has(b.art ?? ""));');
  });

  it("laedt nach der Antwort nur den Vorschlag neu, ohne die Karte zu leeren", () => {
    const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    /* Seit ADR 0333 mit dem Stand aus einer Rueckfrage, wenn es einen gibt. */
    expect(seite).toContain("async function vorschlagNeu(belegId: string, stand?: Rueckfragestand | null) {");
    expect(seite).toContain("onVorschlagNeu={(stand) => vorschlagNeu(b.id, stand)}");
  });
});
