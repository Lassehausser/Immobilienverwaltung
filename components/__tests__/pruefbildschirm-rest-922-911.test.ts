import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { NUTZUNG_FEHLT, markenzustand, nutzungDerEinheit, nutzungOffen, uebernahmeeingabe, vertragOhneBlick, zeilenton, type Formularstand } from "../pruefbildschirm";
import { MARKE, marke } from "../blattpruefer";
import type { Objekt, Vertragsfeld, Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Drei Reste am Pruefbildschirm.

   #922, Befund A-B1: die Karte nennt ein Blatt, das nicht gelesen werden
   konnte, „Dokument“ - die Art steht dann nicht fest, und unter
   „Mietverträge“ kommen auch Schreiben herein.

   #937: eine leere Nutzung bleibt leer und wird gewaehlt (Nico am
   2026-10-13, wie das Abrechnungsprinzip nach ADR 0348). Bis dahin wurde
   daraus still „Wohnen“.

   #911, Befund B9: die gelesene Etage geht weiter mit, ohne eigene Zeile
   (Lasse in #217, von Nico am 2026-10-14 bestaetigt); leer verlor das
   Geschoss, wenn der Vertrag es getrennt von der Lage nennt.
   =========================================================================== */

const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

const stand = (felder: Formularstand["felder"], werte: Record<string, string> = {}): Formularstand => ({
  felder,
  werte: { beginn: "2020-01-01", mieter_vorname: "A", mieter_nachname: "B", einheit_bezeichnung: "links", nutzungsart: "wohnen", ...werte },
  gemeinsam: false, unbefristet: true, auszug: null, hausWahl: "vorhanden", objektId: "o1",
  wohnungWahl: "neu", einheitId: "", istWeg: false, anschriftBestaetigt: false,
  zusammenlegungBestaetigt: false, mietanpassungen: null, weitere: [], angesehen: true, sachen: null,
});

const fundstelle = { seite: 1, beleg_id: "v1", kasten: { x: 0, y: 0, b: 1, h: 1 }, sicherheit: 0.99, woerter: 1, text: "x", art: "text" };
const klar = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, fundstelle } as unknown as Vertragsfeld);
const haus = { id: "o1", strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe", einheiten: [] } as unknown as Objekt;
const vorschlag = (felder: Record<string, Vertragsfeld>): Vertragsvorschlag => ({
  beleg_id: "v1", seitenzahl: 1, objekt_id: null,
  objekt_vorschlag: { objekt_id: "o1", grund: "strasse_hausnummer_und_plz", ungefaehr: false, satz: "" },
  einheit_vorschlag: null, mietanpassungen: [], uebernahme: "nicht_uebernommen",
  felder: {
    beginn: klar("2019-10-01"), mieter_vorname: klar("Maria"), mieter_nachname: klar("Schulz"),
    einheit_bezeichnung: klar("Erdgeschoss links"), kaltmiete_cent: klar(62000), ...felder,
  },
  befunde: [], konfidenz: 0.9, ist_mietvertrag: true,
} as unknown as Vertragsvorschlag);

describe("Lesefehler: die Karte legt die Art nicht fest (#922, A-B1)", () => {
  it("„Das Dokument“ statt „Der Mietvertrag“", () => {
    expect(pruef).not.toContain("Der Mietvertrag konnte nicht gelesen werden");
    expect(pruef).toContain('<Hinweis art="fehler" titel="Das Dokument konnte nicht gelesen werden" className="mt-a3">');
  });
  it("auch solange gelesen wird, kein „Vertrag“", () => {
    expect(pruef).not.toContain("steht hier, was im Vertrag steht.");
    expect(pruef).toContain("Sobald das Lesen fertig ist, steht hier, was im Dokument steht.");
  });
});

describe("Nutzung ohne Vorwahl (#937)", () => {
  it("kein stilles „wohnen“ mehr im Anfangswert und in der Uebernahme", () => {
    expect(pruef).not.toContain(': "wohnen";');
    expect(pruef).not.toContain('as "gewerbe" | "garage" : "wohnen"');
    expect(pruef).toContain('nutzungsart: wert("nutzungsart") as Nutzungsart,');
  });
  it("die Pflicht gilt bei einer neuen Einheit und traegt den Satz", () => {
    expect(pruef).toContain('{ felder: ["nutzungsart"], gilt: wohnungWahl === "neu", satz: NUTZUNG_FEHLT, kurz: "Nutzung" },');
    /* Wie die anderen Pflichtfelder: der Satz steht nur im Kasten. */
    expect(pruef).not.toContain("? NUTZUNG_FEHLT : undefined}");
    expect(pruef).toContain('...(wert(name) === "" ? [{ wert: "", text: "Nutzung wählen" }] : [])');
  });
  it("ADR 0354: eine klar gelesene, aber unbekannte Nutzung klappt nicht zu", () => {
    expect(pruef).toContain("if (offenePflichtNutzung(g)) return false;");
  });
  it("ADR 0354: klar gelesenes „sonstiges“ - kein gruener Rahmen, eine Marke", () => {
    const offen = nutzungOffen({ eingabe: "nutzungsart", pflicht: true, wert: "" });
    expect(offen).toBe(true);
    const basis = { geaendert: false, leer: true, mussBestaetigt: false, befunde: 0, serverOffen: false, nurUnsicher: false, zustand: "klar" as const };
    expect(zeilenton({ ...basis, offenePflicht: offen })).toBe("pruefen");
    expect(markenzustand("klar", offen)).toBe("schwach");
    /* Gegenprobe: gewaehlt oder keine Pflicht, dann wie bisher. */
    expect(nutzungOffen({ eingabe: "nutzungsart", pflicht: true, wert: "wohnen" })).toBe(false);
    expect(nutzungOffen({ eingabe: "nutzungsart", pflicht: false, wert: "" })).toBe(false);
    expect(zeilenton({ ...basis, leer: false, offenePflicht: false })).toBe("erfolg");
    expect(markenzustand("klar", false)).toBe("klar");
  });
  it("nicht gelesen: ohne Farbe, wie der leere Mietbeginn (ADR 0251, Regel 4)", () => {
    const basis = { geaendert: false, leer: true, mussBestaetigt: false, befunde: 0, serverOffen: false, nurUnsicher: false };
    expect(zeilenton({ ...basis, offenePflicht: true, zustand: "nicht_gefunden" })).toBeUndefined();
    expect(markenzustand("nicht_gefunden", true)).toBe("nicht_gefunden");
  });
  it("gelb nur mit einer Marke „prüfen“, in jedem Zustand", () => {
    const basis = { geaendert: false, leer: true, mussBestaetigt: false, befunde: 0, serverOffen: false, nurUnsicher: false, offenePflicht: true };
    for (const zustand of ["klar", "schwach", "ohne_aussage", "nicht_gefunden"] as const) {
      const ton = zeilenton({ ...basis, zustand });
      const m = marke(markenzustand(zustand, true), "im Mietvertrag");
      if (ton === "pruefen") expect(m).toEqual(MARKE.schwach);
      else expect(ton).toBeUndefined();
    }
  });
  it("der Satz: einer, ohne „Bitte“", () => {
    expect(NUTZUNG_FEHLT).toBe("Wählen Sie, wie die Einheit genutzt wird.");
    expect(NUTZUNG_FEHLT.split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length).toBe(1);
  });
  it("die gewaehlte Nutzung geht mit, wie sie steht", () => {
    expect(uebernahmeeingabe(stand({}, { nutzungsart: "gewerbe" })).einheit?.nutzungsart).toBe("gewerbe");
    expect(uebernahmeeingabe(stand({}, { nutzungsart: "garage" })).einheit?.nutzungsart).toBe("garage");
  });
  it("ohne Blick: eine neue Einheit ohne gelesene Nutzung bleibt fuer die Pruefseite", () => {
    expect(vertragOhneBlick(vorschlag({}), [haus])).toBeNull();
    expect(vertragOhneBlick(vorschlag({ nutzungsart: klar("gewerbe") }), [haus])?.einheit?.nutzungsart).toBe("gewerbe");
  });
  /* Sollwert seit ADR 0354 (Nico, 2026-10-14): ein gelesenes „sonstiges“
     bleibt leer und ist Pflicht, wie ein nicht gelesenes. */
  it("ADR 0354: ein gelesenes „sonstiges“ bleibt leer", () => {
    expect(vertragOhneBlick(vorschlag({ nutzungsart: klar("sonstiges") }), [haus])).toBeNull();
    expect(pruef.match(/ADR 0354, entschieden am 2026-10-14: ein gelesenes „sonstiges“ bleibt/g)?.length).toBe(2);
    expect(pruef).not.toContain("OFFEN (ADR 0354");
  });
});

describe("Nutzung bei einer vorhandenen Einheit (#937, Runde 3)", () => {
  it("fertige Zeile ohne Auswahl, wie die Anschrift bei einem vorhandenen Objekt", () => {
    expect(pruef).toContain('|| (g.z.eingabe === "nutzungsart" && wohnungWahl === "vorhanden");');
  });
  it("die Zeile zeigt die Nutzung der Einheit, ohne gewaehlte Einheit nichts", () => {
    expect(nutzungDerEinheit("gewerbe")).toBe("Gewerbe");
    expect(nutzungDerEinheit("garage")).toBe("Garage");
    expect(nutzungDerEinheit("gemischt")).toBe("Gemischt");
    expect(nutzungDerEinheit(undefined)).toBeNull();
  });
  it("die Uebernahme an eine vorhandene Einheit schickt keine Nutzung; Pflicht nur bei einer neuen", () => {
    const vorhanden = uebernahmeeingabe({ ...stand({}, { nutzungsart: "" }), wohnungWahl: "vorhanden", einheitId: "e1" });
    expect(vorhanden.einheit).toBeNull();
    expect(pruef).toContain('{ felder: ["nutzungsart"], gilt: wohnungWahl === "neu", satz: NUTZUNG_FEHLT, kurz: "Nutzung" },');
  });
});

/* Seit ADR 0390 (#911, Lasse am 2026-10-16) geht keine Etage mehr mit: sie
   ist nur Hilfsmittel zur Lage, und der Server setzt sie beim Uebernehmen
   leer. Bis zum 2026-10-23 ging die gelesene hier unsichtbar mit. */
describe("Etage einer neuen Einheit (#911, B9)", () => {
  it("geht nie mit, auch wenn der Vertrag das Geschoss getrennt nennt", () => {
    const e = uebernahmeeingabe(stand({
      einheit_etage: { wert: "2. OG", sicherheit: 0.9 } as Formularstand["felder"][string],
    }));
    expect(e.einheit?.etage).toBeNull();
    expect(e.einheit?.bezeichnung).toBe("links");
  });
  it("ohne gelesene Etage ebenso leer", () => {
    expect(uebernahmeeingabe(stand({})).einheit?.etage).toBeNull();
  });
  it("der Kommentar nennt die Entscheidung", () => {
    expect(pruef).toContain("Keine Etage mehr (ADR 0390, #911)");
  });
});
