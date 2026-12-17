import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { einKlickMoeglich } from "../sauber-gelesen";
import type { Belegentwurf, Belegvorbelegung } from "@/lib/vertrag";

/* ===========================================================================
   Issue #793, 2026-10-14: die Bedingung fuer den Ein-Klick-Knopf an den
   offenen Karten steht einmal in `einKlickMoeglich`. Eine ohne Klick
   uebernommene Rechnung (ADR 0315) bekommt ihn nicht, solange der Server
   beim Bestaetigen festgelegte Schluessel und Antworten verwerfen kann.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const entwurf: Belegentwurf = {
  objekt_id: "o1", lieferant: "Stadtwerke", rechnungsnummer: "R-1", rechnungsdatum: "2025-02-01",
  zahlungsdatum: null, bezahlt_im_jahr: 2025, bruttobetrag_cent: 12000, nettobetrag_cent: null, notiz: null,
  positionen: [{
    kostenart_code: "wasserversorgung", betrag_cent: 12000,
    leistungszeitraum_von: "2025-01-01", leistungszeitraum_bis: "2025-12-31",
    umlageschluessel: null, einheit_id: null, betraege_je_einheit: [],
  }],
};
const sauber: Belegvorbelegung = { entwurf, zeilen: [], unklar: [] };

describe("Ein-Klick-Knopf: die Bedingung", () => {
  it("sauber gelesen, ohne Doppel und ohne gleiche Datei: Knopf", () => {
    expect(einKlickMoeglich({}, sauber)).toBe(true);
    expect(einKlickMoeglich({ dieselbe_datei: null, doppelverdacht: null }, sauber)).toBe(true);
  });
  it("unklar, keine Aussage oder keine Vorbelegung: kein Knopf", () => {
    expect(einKlickMoeglich({}, { ...sauber, unklar: ["lieferant"] })).toBe(false);
    /* Ohne Klick uebernommen: nie, auch wenn sauber gelesen. */
    expect(einKlickMoeglich({ uebernahme: "ungeprueft" }, sauber)).toBe(false);
    expect(einKlickMoeglich({ uebernahme: "geprueft" }, sauber)).toBe(true);
    expect(einKlickMoeglich({}, { ...sauber, unklar: null })).toBe(false);
    expect(einKlickMoeglich({}, null)).toBe(false);
    expect(einKlickMoeglich({}, undefined)).toBe(false);
  });
  it("Doppelverdacht oder dieselbe Datei: kein Knopf, auch wenn sauber gelesen", () => {
    expect(einKlickMoeglich({ doppelverdacht: { fruehere: [] } }, sauber)).toBe(false);
    expect(einKlickMoeglich({ dieselbe_datei: { beleg_id: "b2" } }, sauber)).toBe(false);
  });
});

describe("Ohne Klick uebernommen in der Sammelpruefung: kein Knopf", () => {
  /* Der Knopf schickt die Lesung (lib/belegvorbelegung.ts), nicht die seither
     festgelegten Schluessel und Antworten, und der Server ersetzt die Zeilen
     der Uebernahme. Was der Vermieter
     seither an ihnen festgelegt hat, ginge verloren; die Oberflaeche sieht es
     nicht sicher (#793, Pruefung am 2026-10-14). */
  const seite = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
  const anfang = seite.indexOf("Ohne Klick übernommen</h2>");
  /* Seit ADR 0477 steht „Erledigt“ oben; der Abschnitt endet mit sich. */
  const ende = seite.indexOf("</section>", anfang);
  const abschnitt = seite.slice(anfang, ende);
  it("findet den Abschnitt", () => {
    expect(anfang).toBeGreaterThan(0);
    expect(ende).toBeGreaterThan(anfang);
  });
  it("holt fuer sie keine Vorbelegung", () => {
    /* Seit ADR 0477 (#1605) eine nach der anderen, nur aus der Reihe. */
    expect(seite).toContain("reihe.find((b) => b.id !== aktuelle && einKlickDenkbar(b) && !(b.id in vorbelegungen))");
    expect(seite).not.toContain("...ohneKlick]");
  });
  it("zeigt im Abschnitt nur Ansehen, keinen Ein-Klick-Knopf", () => {
    expect(abschnitt).toContain(">Ansehen</Textverweis>");
    expect(abschnitt).not.toContain("<SauberGelesen");
  });
});
