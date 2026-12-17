import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { vertragOhneBlick } from "../pruefbildschirm";
import { Rueckfragen } from "../rueckfragen";
import type { Objekt, Rueckfrage, Rueckfragestand, Vertragsfeld, Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   #936 (ADR 0390), die Anzeige zur Serverhaelfte aus #1231 und #1232:
   - ein neues Objekt ohne Frage (`objekt_neu`) geht ohne Pruefseite;
   - „Ist das dasselbe Objekt wie …?“ als Ja/Nein.
   =========================================================================== */

const klar = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, fundstelle: null } as unknown as Vertragsfeld);
const haus = (id: string) => ({ id, strasse: "Burgstraße", hausnummer: "3", plz: "76133", ort: "Karlsruhe", einheiten: [] }) as unknown as Objekt;
function frage(teil: Partial<Rueckfrage>): Rueckfrage {
  return {
    schluessel: "x", art: "rueckfrage_haus", feld: "objekt", satz: "Gelesen: Bergstraße 3. Ist das dasselbe Objekt wie Burgstraße 3?",
    gelesen: "Bergstraße 3, 76133 Karlsruhe", form: null, kandidat: { objekt_id: "o1", name: "Burgstraße 3" },
    auswahl: [{ objekt_id: "o1", name: "Burgstraße 3" }], abweichungen: [], berichtigen: false,
    antworten: ["dieses", "neu"], antwort: null, zaehlt: true, dasselbe_objekt: true,
    ...teil,
  } as Rueckfrage;
}
function vorschlag(stand: Rueckfragestand): Vertragsvorschlag {
  return {
    beleg_id: "v1", seitenzahl: 3, objekt_id: null, objekt_vorschlag: null,
    einheit_vorschlag: null, mietanpassungen: [], uebernahme: "nicht_uebernommen", mieter: [],
    felder: {
      beginn: klar("2019-10-01"), mieter_vorname: klar("Maria"), mieter_nachname: klar("Schulz"),
      einheit_bezeichnung: klar("Erdgeschoss links"), nutzungsart: klar("wohnen"),
      objekt_strasse: klar("Bergstraße"), objekt_hausnummer: klar("3"), objekt_plz: klar("76133"), objekt_ort: klar("Karlsruhe"),
    },
    befunde: [], konfidenz: 0.9, ist_mietvertrag: true, rueckfragen: stand,
  } as unknown as Vertragsvorschlag;
}
const ohneFrage = (teil: Partial<Rueckfragestand> = {}): Rueckfragestand =>
  ({ weg: "ohne_pruefseite", rueckfragen: [], offen: 0, felder: [], gruende: [], ...teil });

describe("Ein neues Objekt ohne Frage", () => {
  it("mit objekt_neu geht der Vertrag ohne Pruefseite, mit dem Objekt aus den Feldern", () => {
    const e = vertragOhneBlick(vorschlag(ohneFrage({ objekt_neu: true })), [haus("o1")]);
    expect(e).not.toBeNull();
    expect(e!.objekt_id).toBeNull();
    expect(e!.objekt).toMatchObject({ strasse: "Bergstraße", hausnummer: "3", plz: "76133", ort: "Karlsruhe" });
  });
  it("ohne objekt_neu und ohne Antwort wie bisher ueber die Pruefseite", () => {
    expect(vertragOhneBlick(vorschlag(ohneFrage()), [haus("o1")])).toBeNull();
  });
});

describe("Ist das dasselbe Objekt?", () => {
  const karte = (f: Rueckfrage) => renderToStaticMarkup(createElement(Rueckfragen, {
    belegId: "v1", stand: ohneFrage({ weg: "fragen", rueckfragen: [f], offen: 1 }), onBeantwortet: () => {}, onAllesPruefen: () => {},
  }));
  it("Ja und „Nein, ein anderes Objekt“, keine Liste", () => {
    const html = karte(frage({}));
    expect(html).toContain("Ist das dasselbe Objekt wie Burgstraße 3?");
    expect(html).toContain(">Ja<");
    expect(html).toContain(">Nein, ein anderes Objekt<");
    expect(html).not.toContain("Neues Objekt anlegen");
    expect(html).not.toContain("<select");
  });
  it("ohne dasselbe_objekt bleibt die gewohnte Frage", () => {
    const html = karte(frage({ dasselbe_objekt: undefined }));
    expect(html).toContain("Ja, Burgstraße 3");
    expect(html).toContain("Neues Objekt anlegen");
  });
});
