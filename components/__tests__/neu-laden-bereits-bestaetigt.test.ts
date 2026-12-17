import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { laedtNeuNach, neuLadenSatz } from "../neu-laden";
import { ApiFehler } from "@/app/anbindung/typen";
import { kennungVon } from "@/app/anbindung/meldung";
import { mockClient } from "@/app/anbindung/mock";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Befund 2: Der Server weist ein zweites
   Bestaetigen ohne `neu_uebernehmen` mit `bereits_bestaetigt` OHNE Kennung ab
   (lib/server/bestaetigen.ts, `fehler('bereits_bestaetigt', …)`). Das trifft
   eine Rechnung, die hier ungeprueft geladen und inzwischen anderswo
   uebernommen ist. Dann laedt die Maske neu wie bei `schon_uebernommen`.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const ohneKennung = new ApiFehler("bereits_bestaetigt", "Dieser Beleg ist bereits als geprüft gespeichert. Ein zweites Bestätigen würde die vorhandenen Positionen verdoppeln.");
const mitKennung = (kennung: string) => new ApiFehler("bereits_bestaetigt", "Die Rechnung hat sich inzwischen geändert.", undefined, undefined, { kennung });

describe("laedtNeuNach", () => {
  it("bereits_bestaetigt ohne Kennung (ungeprueft geladen), stand_geaendert und schon_uebernommen laden neu", () => {
    expect(laedtNeuNach(ohneKennung, true)).toBe(true);
    expect(laedtNeuNach(mitKennung("stand_geaendert"), true)).toBe(true);
    expect(laedtNeuNach(mitKennung("schon_uebernommen"), true)).toBe(true);
    expect(laedtNeuNach(mitKennung("stand_geaendert"), false)).toBe(true);
  });

  /* Runde 5: an einer als geprueft geladenen Rechnung kommt dieselbe Absage
     etwa vom Zuordnen zu einem anderen Objekt; neu laden naehme die Eingaben. */
  it("bereits_bestaetigt ohne Kennung an einer geprueft geladenen Rechnung nicht", () => {
    expect(laedtNeuNach(ohneKennung, false)).toBe(false);
  });

  /* Seit #1561 schickt der Server diese Faelle mit Kennung. Sie gelten wie
     die Absage ohne Kennung: neu nur an einer ungeprueft geladenen Rechnung,
     und mit dem Satz der Maske. */
  it("schon_geprueft und erst_bestaetigung_zuruecknehmen wie ohne Kennung", () => {
    for (const k of ["schon_geprueft", "erst_bestaetigung_zuruecknehmen"]) {
      expect(laedtNeuNach(mitKennung(k), true)).toBe(true);
      expect(laedtNeuNach(mitKennung(k), false)).toBe(false);
      expect(neuLadenSatz(mitKennung(k))).toBe("Die Rechnung ist inzwischen als geprüft gespeichert. Ihre Änderung ist nicht gespeichert; hier steht jetzt der aktuelle Stand.");
    }
  });

  it("eine andere Kennung oder ein anderer Code nicht", () => {
    expect(laedtNeuNach(mitKennung("aenderung_nicht_gespeichert"), true)).toBe(false);
    expect(laedtNeuNach(new ApiFehler("angaben_unvollstaendig", "x"), true)).toBe(false);
    expect(laedtNeuNach(new Error("x"), true)).toBe(false);
  });

  it("ohne Kennung spricht der Satz nicht vom Verdoppeln, sondern sagt, was gilt", () => {
    expect(neuLadenSatz(ohneKennung)).toBe("Die Rechnung ist inzwischen als geprüft gespeichert. Ihre Änderung ist nicht gespeichert; hier steht jetzt der aktuelle Stand.");
    expect(neuLadenSatz(mitKennung("stand_geaendert"))).toBe("Die Rechnung hat sich inzwischen geändert. Ihre Änderung ist nicht gespeichert; hier steht jetzt der aktuelle Stand.");
  });
});

describe("der Nachbau wie der Server", () => {
  const eingabe = {
    objekt_id: "haus", lieferant: "Schornsteinfeger", rechnungsnummer: "R-2", rechnungsdatum: "2026-04-16",
    zahlungsdatum: null, bruttobetrag_cent: 2374, notiz: null, vom_nutzer_geprueft: true,
    positionen: [{
      kostenart_code: "schornsteinfeger", betrag_cent: 2374, leistungszeitraum_von: "2026-04-16",
      leistungszeitraum_bis: "2026-04-16", umlageschluessel: "wohnflaeche" as const, einheit_id: null,
      klaerung_antwort: "" as const, betraege_je_einheit: {},
    }],
  };
  const vorbereiten = () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [mockBeleg({ vom_nutzer_geprueft: true })] });
    vi.stubGlobal("window", fenster);
  };

  it("ohne neuUebernehmen: bereits_bestaetigt mit schon_geprueft, und die Maske laedt neu", async () => {
    vorbereiten();
    const f = await mockClient().belegSpeichern("r1", eingabe).catch((e: unknown) => e);
    expect(f).toBeInstanceOf(ApiFehler);
    expect((f as ApiFehler).code).toBe("bereits_bestaetigt");
    expect(kennungVon(f)).toBe("schon_geprueft");
    /* Die Maske hatte sie ungeprueft geladen; am Server ist sie inzwischen geprueft. */
    expect(laedtNeuNach(f, true)).toBe(true);
  });

  it("mit neuUebernehmen wird gespeichert", async () => {
    vorbereiten();
    const g = await mockClient().belegSpeichern("r1", eingabe, { neuUebernehmen: true });
    expect(g.aenderung).toBe("neu_uebernommen");
  });
});

describe("in der Maske", () => {
  const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
  it("faengt mit laedtNeuNach ab und laedt mit dem Satz neu", () => {
    expect(maske).toContain("if (e instanceof ApiFehler && laedtNeuNach(e, !beleg?.vom_nutzer_geprueft)) {");
    expect(maske).toContain("maskeNeuLaden(neuLadenSatz(e));");
  });
  it("der Kommentar am Aufruf nennt den Fall ohne Kennung", () => {
    expect(maske).toContain("`bereits_bestaetigt` ab, ohne Kennung; die Maske laedt dann neu");
  });
});
