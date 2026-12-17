import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { abrechnungseingabe, anfangsformular, ausgelassenSaetze } from "../abrechnungspruefung";
import { praxisSaetze } from "../blatteckdaten";
import type { Abrechnungsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Die eigene Abrechnung auf ihrem Pruefbildschirm. Bis zum 2026-10-05 stand
   hier die Uebernahme ohne Karte (ADR 0216); seit ADR 0293 bekommt jede
   Abrechnung ihre Karte, der Schluessel wird dort geprueft, und das
   Uebernehmen bestaetigt die Praxis des Hauses.
   =========================================================================== */

/* Die Nutzlast, wie die Karte sie aus dem Vorschlag baut. */
function eingabeAus(v: Abrechnungsvorschlag) {
  return abrechnungseingabe(v, {
    objektId: "o1", einheitId: "", von: v.zeitraum_von ?? "", bis: v.zeitraum_bis ?? "",
    nutzungVon: v.nutzung_von ?? "", nutzungBis: v.nutzung_bis ?? "", formular: anfangsformular(v), angesehen: true,
  });
}

const stelle = { seite: 1, beleg_id: "a1", kasten: { x: 0, y: 0, b: 1, h: 1 }, sicherheit: 0.97, woerter: 1, text: "x", art: "text" };
const sicher = { sicherheit: 0.97, verankert: true };

function vorschlag(teil: Record<string, unknown> = {}): Abrechnungsvorschlag {
  return {
    beleg_id: "a1", seitenzahl: 1, objekt_id: "o1", ist_eigene_abrechnung: true,
    absender: "Verwaltung", absender_wie_profil: null,
    objekt_strasse: "Musterstraße", objekt_hausnummer: "12a", objekt_plz: "76133", objekt_ort: "Karlsruhe",
    einheit_bezeichnung: "EG links", zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31", erstellt_am: "2025-06-15",
    gesamtflaeche_hundertstel: 43500, personen_gesamt_hundertstel: 600, einheiten_gesamt: 3, bezugsgroesse_einheit_hundertstel: 7600,
    vorauszahlung_cent: 276000, saldo_cent: 18455,
    positionen: [{
      kostenart_text: "Grundsteuer", kostenart_code: "grundsteuer", kostenart_mehrdeutig: [], kostenart_warum: null,
      schluessel_text: "Wohnfläche", schluessel: "wohnflaeche", schluessel_mehrdeutig: [], schluessel_warum: null,
      grundanteil_hundertstel: null, gesamt_cent: 146188, betrag_einheit_cent: 30776,
      bezugsgroesse_gesamt_text: null, bezugsgroesse_einheit_text: null,
    }],
    befunde: [], konfidenz: 0.9, fehlend: [],
    fundstellen: {
      objekt_strasse: stelle, objekt_hausnummer: stelle, objekt_plz: stelle, objekt_ort: stelle,
      abrechnungszeitraum: stelle, "kostenart.1": stelle,
    },
    sicherheiten: {
      objekt_strasse: sicher, objekt_hausnummer: sicher, objekt_plz: sicher, objekt_ort: sicher,
      abrechnungszeitraum: sicher, "kostenart.1": sicher,
    },
    uebernahme: "nicht_uebernommen",
    ...teil,
  } as unknown as Abrechnungsvorschlag;
}

describe("Jede Abrechnung bekommt ihre Karte (ADR 0293)", () => {
  const seite = readFileSync(new URL("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx", import.meta.url), "utf8");
  it("die Seite uebernimmt nichts von selbst", () => {
    expect(seite).not.toContain("abrechnungOhneBlick");
    expect(seite).not.toContain("angesehen: false");
  });
  it("Weiter fuehrt zum naechsten Schritt der Einrichtung, nicht zur Umlage", () => {
    expect(seite).toContain("await verlassen();");
    expect(seite).not.toContain('"/einrichtung/upload/abrechnung/umlage"');
  });
});

describe("Der Schluessel am Blatt (ADR 0293)", () => {
  it("legt einen bestaetigten Schluessel des Hauses vor, wo die Lesung keinen kennt", () => {
    const ohne = vorschlag({ positionen: [{ ...vorschlag().positionen[0], schluessel: null }] });
    expect(anfangsformular(ohne)[0].schluessel).toBe("");
    expect(anfangsformular(ohne, { grundsteuer: { schluessel: "personen", jahr: 2023 } })[0].schluessel).toBe("personen");
  });

  it("laesst einen gelesenen Schluessel stehen, auch wenn das Haus einen anderen bestaetigt hat", () => {
    expect(anfangsformular(vorschlag(), { grundsteuer: { schluessel: "personen", jahr: 2023 } })[0].schluessel).toBe("wohnflaeche");
  });

  /* Seit #1178, Punkt 4 bestaetigt der Server die Praxis im selben Aufruf
     wie die Uebernahme und meldet sie als `praxis`; die Zeilen bildet die
     Maske nicht mehr selbst (bis zum 2026-10-22 `praxisAusAbrechnung`). */
  it("nennt, was der Server nicht in die Praxis genommen hat, mit Grund", () => {
    expect(ausgelassenSaetze(undefined)).toEqual([]);
    expect(ausgelassenSaetze({
      objekt_id: "o1", jahr: 2024, bestaetigt: [], bleibt: [], fehler: null,
      ausgelassen: [
        { kostenart_text: "Hausmeister", kostenart_code: "hauswart", grund: "ohne_wohnung" },
        { kostenart_text: "Grundsteuer B", kostenart_code: "grundsteuer", grund: "doppelt" },
        { kostenart_text: "Garage", kostenart_code: "sonstige", grund: "schluessel_nicht_moeglich" },
      ],
    })).toEqual([
      "Hausmeister: ohne Einheit.",
      "Grundsteuer B: doppelt mit anderem Schlüssel.",
      "Garage: Schlüssel noch nicht abbildbar.",
    ]);
  });

  it("die Berichtigung nennt einen Schluessel, den das System noch nicht abbilden kann, nicht mehr „doppelt“", () => {
    const r = { beleg_id: "a1", eigene_abrechnung_id: "ea1", geaendert: ["x"], uebernahme: "geprueft", rechenprobe: null,
      praxis: { objekt_id: "o1", jahr: 2024, bestaetigt: [], bleibt: [], fehler: null, ausgelassen: [{ kostenart_text: "Garage", kostenart_code: "sonstige", grund: "schluessel_nicht_moeglich" }] } } as unknown as Parameters<typeof praxisSaetze>[0];
    expect(praxisSaetze(r)[0]).toContain("Garage (Schlüssel noch nicht abbildbar)");
  });

  it("schickt keinen zweiten Aufruf an die Umlagepraxis, sondern liest `u.praxis`", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).not.toContain("umlagepraxisBestaetigen(");
    expect(karte).toContain("ausgelassen: ausgelassenSaetze(u.praxis),");
    expect(karte).toContain("praxisFehler: u.praxis?.fehler ?? null,");
  });

  it("verlangt den Schluessel vor dem Uebernehmen", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).toContain("bitte den Schlüssel wählen.");
  });
});

describe("Nutzungszeitraum", () => {
  it("geht mit, wenn das Blatt beide Daten nennt", () => {
    const e = eingabeAus(vorschlag({ nutzung_von: "2024-01-01", nutzung_bis: "2024-06-30" }));
    expect(e.nutzung_von).toBe("2024-01-01");
    expect(e.nutzung_bis).toBe("2024-06-30");
  });

  it("fehlt ganz, wenn das Blatt keinen nennt", () => {
    const e = eingabeAus(vorschlag());
    expect("nutzung_von" in e).toBe(false);
    expect("nutzung_bis" in e).toBe(false);
  });

  it("ein halber geht nicht mit, beide oder keiner (ADR 0272)", () => {
    const e = eingabeAus(vorschlag({ nutzung_von: "2024-01-01", nutzung_bis: null }));
    expect("nutzung_von" in e).toBe(false);
  });

  it("die Karte oeffnet ihn nach der Absage `ueberschneidung`", () => {
    const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
    expect(karte).toContain('f.code === "ueberschneidung"');
    expect(karte).toContain("setNutzungGefragt(true)");
  });
});

describe("Abgeloeste Abrechnung", () => {
  const seite = readFileSync(new URL("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx", import.meta.url), "utf8");
  const karte = readFileSync(new URL("../abrechnungspruefung.tsx", import.meta.url), "utf8");
  it("die neueste zuerst, nach dem Ende des Abrechnungszeitraums", () => {
    expect(seite).toContain("ende(b).localeCompare(ende(a))");
  });
  it("zaehlt nicht als offen und zeigt, welches Jahr gilt", () => {
    expect(seite).toContain("!eintrag(b).vorschlag?.abgeloest_durch_jahr");
    /* Seit #918 sagt es der Kopf der Karte, auch vor dem Uebernehmen. */
    expect(karte).toContain("titel={`Grundlage ist die Abrechnung ${abgeloest}`}");
  });
});
