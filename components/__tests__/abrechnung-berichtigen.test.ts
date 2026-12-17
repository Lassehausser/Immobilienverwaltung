import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { berichtigungAus, praxisSaetze } from "../blatteckdaten";
import type { Blatteckdaten } from "@/app/anbindung";

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

/* ===========================================================================
   Issue #529 (ADR 0240) und #570 (ADR 0263): die gespeicherten Werte einer
   uebernommenen Abrechnung berichtigen. Hinaus geht nur, was sich geaendert
   hat; wechselt das Haus, geht die Wohnung immer mit.
   =========================================================================== */

const e = {
  beleg_id: "a1", eigene_abrechnung_id: "ea1", einheit_id: "e1",
  zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31",
  vorauszahlung_cent: 276000, saldo_cent: 18455, uebernahme: "geprueft",
  positionen: [{ kostenart_text: "Grundsteuer", kostenart_codes: ["grundsteuer"], schluessel_text: null, schluessel: null, grundanteil_hundertstel: null, gesamt_cent: 124000, betrag_einheit_cent: 25833 }],
} as unknown as Blatteckdaten;

const form = (teil: Partial<Parameters<typeof berichtigungAus>[2]> = {}) => ({
  hausId: "o1", einheitId: "e1", von: "2024-01-01", bis: "2024-12-31",
  vorauszahlung: "2.760,00", saldo: "184,55", zeilen: [{ gesamt: "1.240,00", einheit: "258,33" }],
  ...teil,
});

describe("Was hinausgeht", () => {
  it("nichts, wenn nichts geaendert ist", () => {
    expect(berichtigungAus(e, "o1", form())).toEqual({ berichtigung: {}, fehler: [] });
  });
  it("nur der geaenderte Betrag einer Zeile, ueber ihren Text", () => {
    const { berichtigung } = berichtigungAus(e, "o1", form({ zeilen: [{ gesamt: "1.240,00", einheit: "260,00" }] }));
    expect(berichtigung).toEqual({ positionen: [{ kostenart_text: "Grundsteuer", betrag_einheit_cent: 26000 }] });
  });
  it("ein Guthaben mit Minus, ein geleertes Feld als null", () => {
    const { berichtigung } = berichtigungAus(e, "o1", form({ saldo: "-50,00", vorauszahlung: "" }));
    expect(berichtigung).toEqual({ saldo_cent: -5000, vorauszahlung_cent: null });
  });
  it("wechselt das Haus, geht die Wohnung mit, auch leer", () => {
    expect(berichtigungAus(e, "o1", form({ hausId: "o2", einheitId: "" })).berichtigung).toEqual({ objekt_id: "o2", einheit_id: null });
  });
  it("haelt an bei unlesbarem Betrag oder verdrehtem Zeitraum", () => {
    expect(berichtigungAus(e, "o1", form({ saldo: "viel" })).fehler).toHaveLength(1);
    expect(berichtigungAus(e, "o1", form({ von: "2025-01-01" })).fehler).toEqual(["Das Ende des Abrechnungszeitraums liegt vor seinem Anfang."]);
  });
});

describe("An der Quelle", () => {
  const umlage = readFileSync(new URL("../../app/einrichtung/upload/abrechnung/umlage/page.tsx", import.meta.url), "utf8");
  const objekt = readFileSync(new URL("../../app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx", import.meta.url), "utf8");
  it("beide Seiten bieten Berichtigen an und laden danach neu", () => {
    expect(umlage).toContain("onBerichtigt={(_, satz) => nachBerichtigung(satz)}");
    expect(objekt).toContain("setRunde((n) => n + 1);");
  });
});

/* Issue #632, ADR 0272: der Nutzungszeitraum, vorbelegt aus dem
   Gespeicherten des Vorschlags (Variante 1 von Lasse). */
describe("Der Nutzungszeitraum", () => {
  const alt = { von: "2024-01-01", bis: "2024-06-30" };
  it("geht nicht mit, solange er nicht geladen ist", () => {
    expect(berichtigungAus(e, "o1", form()).berichtigung).toEqual({});
  });
  it("geht nicht mit, wenn er unveraendert ist", () => {
    expect(berichtigungAus(e, "o1", form({ nutzung: { von: "2024-01-01", bis: "2024-06-30", alt } })).berichtigung).toEqual({});
  });
  it("geht mit beiden Daten, wenn einer sich aendert", () => {
    expect(berichtigungAus(e, "o1", form({ nutzung: { von: "2024-01-01", bis: "2024-07-31", alt } })).berichtigung)
      .toEqual({ nutzung_von: "2024-01-01", nutzung_bis: "2024-07-31" });
  });
  it("leert beide, wenn beide Felder leer sind", () => {
    expect(berichtigungAus(e, "o1", form({ nutzung: { von: "", bis: "", alt } })).berichtigung)
      .toEqual({ nutzung_von: null, nutzung_bis: null });
  });
  it("setzt einen neuen, wo vorher keiner war", () => {
    expect(berichtigungAus(e, "o1", form({ nutzung: { von: "2024-07-01", bis: "2024-12-31", alt: { von: null, bis: null } } })).berichtigung)
      .toEqual({ nutzung_von: "2024-07-01", nutzung_bis: "2024-12-31" });
  });
  it("haelt an bei halbem, verdrehtem oder ueberstehendem Zeitraum", () => {
    expect(berichtigungAus(e, "o1", form({ nutzung: { von: "2024-01-01", bis: "", alt } })).fehler)
      .toEqual(["Der Nutzungszeitraum braucht Anfang und Ende, oder er bleibt leer."]);
    expect(berichtigungAus(e, "o1", form({ nutzung: { von: "2024-08-01", bis: "2024-07-01", alt } })).fehler)
      .toEqual(["Das Ende des Nutzungszeitraums liegt vor seinem Anfang."]);
    expect(berichtigungAus(e, "o1", form({ nutzung: { von: "2023-12-01", bis: "2024-06-30", alt } })).fehler)
      .toEqual(["Der Nutzungszeitraum liegt nicht ganz im Abrechnungszeitraum."]);
  });
});

/* Issue #732 und #621, ADR 0309: Kostenart und Schluessel je Zeile,
   nachgetragene und entfernte Zeilen. */
describe("Kostenart, Schluessel und nachgetragene Zeilen", () => {
  const zeile = (teil: object = {}) => [{ gesamt: "1.240,00", einheit: "258,33", codes: ["grundsteuer"], schluessel: "", ...teil }];
  it("schickt nichts, wenn Kostenart und Schluessel bleiben", () => {
    expect(berichtigungAus(e, "o1", form({ zeilen: zeile() })).berichtigung).toEqual({});
  });
  it("schickt die ganze Liste der Kostenarten, nicht nur die neue", () => {
    expect(berichtigungAus(e, "o1", form({ zeilen: zeile({ codes: ["grundsteuer", "strassenreinigung"] }) })).berichtigung)
      .toEqual({ positionen: [{ kostenart_text: "Grundsteuer", kostenart_codes: ["grundsteuer", "strassenreinigung"] }] });
  });
  it("schickt einen geaenderten Schluessel, ein geleerter wird null", () => {
    expect(berichtigungAus(e, "o1", form({ zeilen: zeile({ schluessel: "wohnflaeche" }) })).berichtigung)
      .toEqual({ positionen: [{ kostenart_text: "Grundsteuer", schluessel: "wohnflaeche" }] });
  });
  it("entfernt eine Zeile, ohne sie zugleich zu berichtigen", () => {
    expect(berichtigungAus(e, "o1", form({ zeilen: zeile({ entfernt: true, schluessel: "wohnflaeche" }) })).berichtigung)
      .toEqual({ entfernte_positionen: ["Grundsteuer"] });
  });
  it("traegt eine Zeile nach, mit Kostenart, Schluessel und Betrag", () => {
    const neu = [{ text: "Rauchmelder", gesamt: "120,00", einheit: "", codes: ["rauchwarnmelder_wartung"], schluessel: "einheiten" }];
    expect(berichtigungAus(e, "o1", form({ zeilen: zeile(), neu })).berichtigung).toEqual({
      neue_positionen: [{ kostenart_text: "Rauchmelder", kostenart_codes: ["rauchwarnmelder_wartung"], schluessel: "einheiten", gesamt_cent: 12000 }],
    });
  });
  it("haelt eine nachgetragene Zeile ohne Namen, Kostenart, Schluessel oder Betrag an", () => {
    const neu = [{ text: "Grundsteuer", gesamt: "", einheit: "", codes: [], schluessel: "" }];
    expect(berichtigungAus(e, "o1", form({ zeilen: zeile(), neu })).fehler).toEqual(["Grundsteuer: eine Zeile mit diesem Namen steht schon in der Abrechnung."]);
    const leer = [{ text: "Neu", gesamt: "", einheit: "", codes: [], schluessel: "" }];
    expect(berichtigungAus(e, "o1", form({ zeilen: zeile(), neu: leer })).fehler).toEqual([
      "Neu: bitte die Kostenart wählen.", "Neu: bitte den Verteilerschlüssel wählen.", "Neu: bitte mindestens einen Betrag eintragen.",
    ]);
  });
});

describe("Was die Berichtigung an der Praxis aendert", () => {
  const r = (praxis: object, rechenprobe: boolean | null = null) =>
    ({ beleg_id: "a1", eigene_abrechnung_id: "ea1", geaendert: ["x"], uebernahme: "geprueft", praxis: { objekt_id: "o1", jahr: 2024, bestaetigt: [], bleibt: [], ausgelassen: [], fehler: null, ...praxis }, rechenprobe }) as Parameters<typeof praxisSaetze>[0];
  it("nennt einen Schluessel, der sich im Objekt geaendert hat", () => {
    expect(praxisSaetze(r({ bestaetigt: [{ kostenart_code: "grundsteuer", schluessel: "wohnflaeche", vorher: "einheiten" }] }))[0]).toContain("„Wohnfläche“ statt „Einheiten“");
  });
  it("schweigt, wenn nur bestaetigt wurde, was schon galt", () => {
    expect(praxisSaetze(r({ bestaetigt: [{ kostenart_code: "grundsteuer", schluessel: "wohnflaeche", vorher: "wohnflaeche" }] }))).toEqual([]);
  });
  it("nennt Ausgelassenes und eine Rechenprobe, die nicht aufgeht", () => {
    expect(praxisSaetze(r({ ausgelassen: [{ kostenart_text: "Hausmeister", kostenart_code: "hauswart", grund: "ohne_wohnung" }] }))[0]).toContain("Hausmeister (ohne Einheit)");
    expect(praxisSaetze(r({}, false))[0]).toContain("nicht mehr das Ergebnis");
  });
});

describe("Wieder oeffnen an der uebernommenen Karte", () => {
  it("fuehrt zur Berichtigung in der Umlagepraxis des Objekts", () => {
    const karte = lies("../abrechnungspruefung.tsx");
    expect(karte).toContain("href={`/objekte/${encodeURIComponent(beleg.objekt_id)}/umlagepraxis`}");
    expect(karte).toContain('aktion={<BerichtigenVerweis beleg={beleg} />}');
  });
});
