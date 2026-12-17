import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { absagesatz } from "@/app/texte/serverfehler";

/* ===========================================================================
   Der Abrechnungslauf ohne Sackgassen (2026-10-04).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const http = lies("../../app/anbindung/http.ts");

describe("Anbindung", () => {
  it("laedt nach einem geaenderten Schluessel die Abrechnung, statt zu rechnen", () => {
    const stueck = http.slice(http.indexOf("async abrechnungPositionAendern("), http.indexOf("async abrechnungPositionAendern(") + 2000);
    /* Seit ADR 0287 (#674) mit den freigegebenen Fassungen aus der Antwort
       neben der neu geladenen Abrechnung. */
    expect(stueck).toContain("await this.abrechnungLaden(abrechnungId);");
    expect(stueck).not.toContain("ZUGANG.abrechnungRechnen");
  });

  it("macht aus 'nicht rechenbar' einen Befund mit Saetzen statt eines Fehlers", () => {
    expect(http).toContain('if (!(f instanceof ApiFehler) || f.code !== "nicht_rechenbar") throw f;');
    expect(http).toContain("return { ok: false, gruende };");
  });

  it("kennt die beiden Aufrufe, die bisher fehlten", () => {
    expect(http).toContain("pfad(ZUGANG.schluesseldurchsichtBestaetigen, { id: objektId })");
    expect(http).toContain("pfad(ZUGANG.vorauszahlungStichtag, { id, jahr })");
  });

  it("reicht die Hindernisse auch als Befunde durch", () => {
    expect(http).toContain("befunde: p.hindernisse,");
  });
});

describe("Seiten", () => {
  it("zeigt im Schritt Pruefen je Hindernis den Weg und die Hinweise des Servers", () => {
    const q = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");
    expect(q).toContain("<Hinderniswege");
    expect(q).toContain("p.hinweise_abrechnung");
    expect(q).toContain("p.ausgelassen");
  });

  it("hat fuer jede Art von Hindernis einen Zweig", () => {
    const w = lies("../hinderniswege.tsx");
    for (const art of ["objekt_fehlt", "keine_wohnung", "kein_mietverhaeltnis", "keine_vorauszahlung", "keine_personenzahl", "keine_rechnung",
      "beleg_ungeprueft", "zahlungsangabe_fehlt", "keine_wohnflaeche", "mietverhaeltnis_ungeprueft", "keine_miteigentumsanteile",
      "kein_schluessel", "schluessel_nicht_durchgesehen", "externe_ohne_betraege", "vorauszahlung_stichtag_offen", "bisheriger_betrag_offen", "rechenkern"]) {
      expect(w, art).toContain(`case "${art}":`);
    }
  });

  it("laesst im Abschluss die freigegebenen Fassungen erreichbar, auch ohne Ergebnis", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx")).toContain("{!befund.ok && liste ? <GeltendeFassungen liste={liste} /> : null}");
  });

  it("sagt bei den Zahlungen nicht mehr, dass sie ins Ergebnis eingehen", () => {
    const k = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx");
    expect(k).not.toContain("Sie fließen ins Ergebnis je Mietverhältnis ein.");
    /* Seit ADR 0303 (Issue #757) zieht die Abrechnung ab, was gezahlt wurde;
       der Satz "rechnet mit der vereinbarten Vorauszahlung" ist seitdem
       falsch. */
    expect(k).not.toContain("Die Abrechnung rechnet mit der vereinbarten Vorauszahlung");
    expect(k).toContain("Abgezogen wird, was eingegangen ist.");
  });
});

describe("absagesatz", () => {
  it("haengt die Maengel an", () => {
    expect(absagesatz({ message: "Die Angaben sind nicht vollständig.", maengel: ["A fehlt.", "B fehlt."] }))
      .toBe("Die Angaben sind nicht vollständig. A fehlt. B fehlt.");
    expect(absagesatz({ message: "Nur das." })).toBe("Nur das.");
  });
});
