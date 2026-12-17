import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #440: zu einem geprueften Dokument steht auf seiner Seite, was daraus
   gelesen und uebernommen wurde, und wohin es gegangen ist. Die Seite zieht
   React und Next herein; geprueft wird deshalb an der Quelle.
   =========================================================================== */

const seite = readFileSync(new URL("../../app/(anwendung)/dokumente/[id]/page.tsx", import.meta.url), "utf8");

describe("Die Dokumentseite nach der Uebernahme", () => {
  it("zeigt den Feldabgleich, und nur bei einem geprueften Dokument", () => {
    expect(seite).toContain("{beleg?.vom_nutzer_geprueft ? (\n        <Feldabgleichansicht");
  });

  it("zeigt das Blatt nicht doppelt, wenn der Abgleich es mit Rahmen zeigt", () => {
    expect(seite).toContain("onGeladen={setAbgleichZeigtBlatt}");
    /* Seit #656 auch nicht, wenn die Karte einer eigenen Abrechnung es zeigt. */
    /* Seit ADR 0504 heisst die Bedingung `spalte` (Werkzeugspalte). */
    expect(seite).toContain("const spalte = beleg !== null && !beleg.ohne_datei && !abgleichZeigtBlatt && !karte;");
    expect(seite).toContain(") : beleg && spalte ? (");
  });

  it("findet das Mietverhaeltnis ueber seine beleg_id, nicht ueber Namen oder Anschrift", () => {
    expect(seite).toContain(".find((m) => m.beleg_id === b.id)");
  });

  it("nennt den Mieter aus dem Hauptmieter, weil der Server keine Bezeichnung fuehrt", () => {
    expect(seite).toContain("const p = mv.mieter?.[0] ?? mv.hauptmieter;");
  });

  it("sagt, dass der Wert am Mietverhaeltnis gilt und nicht der gelesene", () => {
    expect(seite).toContain("Was dort heute steht, gilt");
  });
});

/* Rueckmeldung von Nico am 2026-10-05: "Alles steht doppelt." Je Angabe steht
   der uebernommene Wert einmal; das Gelesene nur, wo es abweicht, und was
   gar nicht im Dokument stand, gesammelt in einem Satz. */
const abgleich = readFileSync(new URL("../feldabgleich.tsx", import.meta.url), "utf8");

describe("Der Feldabgleich, einfach", () => {
  it("zeigt nicht mehr Gelesen und Uebernommen nebeneinander", () => {
    expect(abgleich).not.toContain('<dt className="text-text/60">Gelesen</dt>');
    expect(abgleich).not.toContain('<dt className="text-text/60">Übernommen</dt>');
    expect(abgleich).not.toContain("übernommen wie gelesen");
  });
  it("nennt das Gelesene nur bei einer Abweichung", () => {
    expect(abgleich).toContain('case "bestaetigt":\n      return null;');
    expect(abgleich).toContain("von Ihnen berichtigt.");
  });
  it("sammelt, was nicht im Dokument stand, statt je eine leere Zeile", () => {
    expect(abgleich).toContain("const fehlend = juengste.filter(leer);");
    expect(abgleich).toContain("gefunden: {fehlend.map((z) => beschriftung(z.feld)).join(\", \")}.");
  });
  it("hat keine Lesemarke mehr an einem gepruefen Dokument", () => {
    expect(abgleich).not.toContain("<Lesemarke");
  });
});
