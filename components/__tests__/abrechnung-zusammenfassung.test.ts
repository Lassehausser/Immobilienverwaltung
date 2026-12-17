import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #656, ADR 0279 und ADR 0313: eine ohne Klick uebernommene eigene
   Abrechnung steht zugeklappt, mit dem Satz des Servers, was auf ihr steht,
   und "Gelesenes überprüfen". "Weiter" haelt einmal an, solange eine noch
   gelesen wird, und die Dokumentseite zeigt ihre Karte statt nur das Blatt.
   Die Seiten ziehen React herein; geprueft wird an der Quelle.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const karte = lies("../abrechnungspruefung.tsx");
const einrichtung = lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx");
const dokument = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");

describe("Die zugeklappte Karte", () => {
  /* Seit dem 2026-10-12 auch die abgeloeste, uebernommen oder nicht
     (Issue #918, Notiz 38). */
  it("klappt die ohne Klick uebernommene und die abgeloeste zu", () => {
    expect(karte).toContain('const ohneKlick = beleg.uebernahme === "ungeprueft" && !beleg.vom_nutzer_geprueft;');
    expect(karte).toContain("const zuklappbar = ohneKlick || Boolean(gelesenerVorschlag?.abgeloest_durch_jahr);");
    expect(karte).toContain("const zugeklappt = zuklappbar && !aufgeklappt;");
    expect(karte).toContain("{zugeklappt ? null : (<>");
  });
  it("stellt die abgeloeste ans Ende ihrer Gruppe", () => {
    const seite = readFileSync(new URL("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx", import.meta.url), "utf8");
    expect(seite).toContain("[...liste].sort((a, b) => abgeloest(a) - abgeloest(b) || ende(b).localeCompare(ende(a)))");
  });
  it("nimmt den Satz vom Server und rechnet nichts", () => {
    expect(karte).toContain("zusammenfassung={gelesenerVorschlag?.zusammenfassung ?? null}");
    expect(karte).toContain('const satz = zusammenfassung?.satz.replace(/^Alle Angaben wurden zuverlässig gelesen\\.\\s*/, "").trim() || null;');
  });
  it("verweist fuer die Schluessel auf die Abrechnung, nicht mehr auf die Umlagepraxis", () => {
    expect(karte).not.toContain("Ihre Werte bestätigen Sie bei der\n        Umlagepraxis Ihres Objekts.");
    expect(karte).toContain("Sie bestätigen sie später in der Abrechnung, zusammen mit den übrigen.");
  });
  it("oeffnet mit Gelesenes ueberpruefen", () => {
    expect(karte).toContain('{aufgeklappt ? "Zuklappen" : "Gelesenes überprüfen"}');
  });
});

describe("Weiter, solange noch gelesen wird", () => {
  it("haelt einmal an bei einem Blatt, das weder gelesen noch gescheitert ist", () => {
    expect(einrichtung).toContain('const wirdGelesen = blaetter.filter((b) => b.status === "abgelegt" && !b.lesefehler);');
    expect(einrichtung).toContain("(offen.length > 0 || wirdGelesen.length > 0) && !fragtWeiter");
  });
});

describe("Die Dokumentseite einer eigenen Abrechnung", () => {
  it("zeigt die Karte statt nur das Blatt, solange sie nicht geprueft ist", () => {
    // Seit #942 nicht, wenn sie im Archiv liegt (ADR 0391).
    expect(dokument).toContain('const eigeneAbrechnung = beleg !== null && geltendeArt(beleg) === "eigene_abrechnung" && !beleg.vom_nutzer_geprueft && !beleg.abrechnung_im_archiv;');
    expect(dokument).toContain("<Abrechnungspruefung");
    // Seit dem 2026-10-07 steht die eigene Abrechnung in `karte`, mit dem
    // Mietvertrag; seit dem 2026-10-19 auch das Mieterhoehungsschreiben.
    expect(dokument).toContain("const karte = eigeneAbrechnung || vertragOffen || anpassungOffen;");
    /* Seit ADR 0504 heisst die Bedingung `spalte` (Werkzeugspalte). */
    expect(dokument).toContain("const spalte = beleg !== null && !beleg.ohne_datei && !abgleichZeigtBlatt && !karte;");
    expect(dokument).toContain(") : beleg && spalte ? (");
  });
});
