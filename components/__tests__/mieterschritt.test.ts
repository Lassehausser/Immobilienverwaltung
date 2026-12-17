import { describe, expect, it } from "vitest";
import { mietverhaeltnisseVollstaendig } from "../objektformular";
import type { Objekt } from "@/app/anbindung";

/* ===========================================================================
   Wann der Mieterschritt übersprungen wird. → ADR 0201

   Name und Mietbeginn. Bis zum 2026-10-10 auch die Vorauszahlung, gebunden an
   die Lückenliste des Abschlusses (ADR 0188). Seit der Abschluss nichts mehr
   sperrt (ADR 0273) und die Vorauszahlung im Mieterschritt nur markiert ist
   (ADR 0320), holt sie den Schritt nicht mehr herbei (ADR 0328, Punkt 8).
   =========================================================================== */

function mv(teil: Record<string, unknown> = {}) {
  return {
    id: "m1",
    einheit_id: "e1",
    bezeichnung: "",
    hauptmieter: { vorname: "Erika", nachname: "Mustermann", iban: null, email: null, telefon: null },
    mieter: [],
    beginn: "1998-03-01",
    ende: null,
    kaltmiete_cent: 74000,
    kaution_cent: 0,
    beleg_id: null,
    vorauszahlungen: [{ id: "v1", gueltig_ab: "1998-03-01", betriebskosten_cent: 23000, heizkosten_cent: 0 }],
    personenzahlen: [],
    ...teil,
  };
}

function objekt(mvs: unknown[]): Objekt {
  return {
    id: "o1",
    bezeichnung: "Haus",
    strasse: "Musterstraße", hausnummer: "12", plz: "10115", ort: "Berlin",
    einheiten: [{ id: "e1", objekt_id: "o1", bezeichnung: "Einheit 1", mietverhaeltnisse: mvs }],
  } as never;
}

describe("mietverhaeltnisseVollstaendig", () => {
  it("ist wahr, wenn Name, Beginn und Vorauszahlung dastehen", () => {
    expect(mietverhaeltnisseVollstaendig([objekt([mv()])])).toBe(true);
  });

  it("ist falsch ohne Bestand", () => {
    expect(mietverhaeltnisseVollstaendig(null)).toBe(false);
    expect(mietverhaeltnisseVollstaendig([])).toBe(false);
  });

  it("ist falsch, wenn es gar kein Mietverhältnis gibt", () => {
    /* Dann ist der Schritt der Ort, an dem eines entsteht. */
    expect(mietverhaeltnisseVollstaendig([objekt([])])).toBe(false);
  });

  it("ist falsch bei halbem Namen", () => {
    const ohne = mv({ hauptmieter: { vorname: "Erika", nachname: "", iban: null, email: null, telefon: null } });
    expect(mietverhaeltnisseVollstaendig([objekt([ohne])])).toBe(false);
  });

  it("ist falsch ohne Mietbeginn", () => {
    expect(mietverhaeltnisseVollstaendig([objekt([mv({ beginn: "" })])])).toBe(false);
  });

  it("ist wahr ohne Vorauszahlung (ADR 0328, Punkt 8)", () => {
    /* Bis zum 2026-10-10 falsch: die Vorauszahlung holte den Schritt herbei.
       Seit ADR 0320 ist sie dort nur markiert, und der Abschluss sperrt
       nichts mehr (ADR 0273). */
    expect(mietverhaeltnisseVollstaendig([objekt([mv({ vorauszahlungen: [] })])])).toBe(true);
  });

  it("nimmt eine Vorauszahlung von null als Angabe", () => {
    /* „Nichts vorausgezahlt" ist eine Antwort, „unbekannt" ist keine.
       → ADR 0200 */
    const null_ = mv({ vorauszahlungen: [{ id: "v1", gueltig_ab: "1998-03-01", betriebskosten_cent: 0, heizkosten_cent: 0 }] });
    expect(mietverhaeltnisseVollstaendig([objekt([null_])])).toBe(true);
  });

  it("liest den Hauptmieter aus der Liste, wenn sie dasteht", () => {
    /* Die Liste hat Vorrang vor `hauptmieter`, und der zweite Eintrag kann
       der Hauptmieter sein. → ADR 0142 */
    const ausListe = mv({
      hauptmieter: null,
      mieter: [
        { vorname: "Max", nachname: "", rolle: "mitmieter", iban: null, email: null, telefon: null },
        { vorname: "Erika", nachname: "Mustermann", rolle: "hauptmieter", iban: null, email: null, telefon: null },
      ],
    });
    expect(mietverhaeltnisseVollstaendig([objekt([ausListe])])).toBe(true);
  });

  /* Seit dem 2026-09-24 zaehlt die Lueckenliste des Abschlusses die vermietete
     Einheit ohne Mietverhaeltnis mit (ADR 0207). Diese Bedingung muss es
     auch, sonst springt der Ablauf am Mieterschritt vorbei und steht am Ende
     doch vor der Luecke. */
  it("ist falsch, wenn eine vermietete Einheit kein Mietverhältnis hat", () => {
    const voll = objekt([mv()]);
    const leer = { ...voll, einheiten: [...voll.einheiten, { ...voll.einheiten[0], id: "e2", wird_vermietet: true, mietverhaeltnisse: [] }] };
    expect(mietverhaeltnisseVollstaendig([leer as typeof voll])).toBe(false);
  });

  it("stoert sich nicht an einer Einheit, die nicht vermietet wird", () => {
    const voll = objekt([mv()]);
    const selbst = { ...voll, einheiten: [...voll.einheiten, { ...voll.einheiten[0], id: "e2", wird_vermietet: false, mietverhaeltnisse: [] }] };
    expect(mietverhaeltnisseVollstaendig([selbst as typeof voll])).toBe(true);
  });

  it("reicht nicht, wenn nur eines von zweien steht", () => {
    expect(mietverhaeltnisseVollstaendig([objekt([mv(), mv({ id: "m2", beginn: "" })])])).toBe(false);
  });
});

describe("naechsterSchrittNachUpload", () => {
  it("nennt den ersten Schritt, an dem noch etwas einzuholen ist", async () => {
    const { naechsterSchrittNachUpload } = await import("../upload");
    /* Ohne Blatt am Mietverhältnis ist alles selbst eingetragen; die
       Lesegüte hält dann nichts auf, und es zählt allein die
       Vollständigkeit. → ADR 0202 */
    const ohne = new Map();
    /* Kein Haus: die Objektmaske. */
    expect(naechsterSchrittNachUpload(null, ohne)).toBe("/einrichtung/objekt");
    /* Haus vollständig, Mietverhältnis nicht: der Mieterschritt. */
    expect(naechsterSchrittNachUpload([objekt([mv({ beginn: "" })])], ohne))
      .toBe("/einrichtung/mietverhaeltnisse");
    /* Beides vollständig: der Abschluss. Das ist der Sprung aus ADR 0201. */
    expect(naechsterSchrittNachUpload([objekt([mv()])], ohne)).toBe("/einrichtung/abschluss");
  });

  it("haelt den Mieterschritt, wenn ein Blatt dasteht und der Abgleich fehlt", async () => {
    /* Der Fall aus ADR 0202: das Mietverhältnis kommt aus einem Vertrag, aber
       zu seiner Güte liegt nichts vor. Unbekannt hält auf. */
    const { naechsterSchrittNachUpload } = await import("../upload");
    const ausVertrag = [objekt([mv({ beleg_id: "b1" })])];
    expect(naechsterSchrittNachUpload(ausVertrag, new Map()))
      .toBe("/einrichtung/mietverhaeltnisse");
  });
});
