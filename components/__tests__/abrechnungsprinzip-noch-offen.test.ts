import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Objekt } from "@/app/anbindung";
import { uebernahmeeingabe, type Formularstand } from "../pruefbildschirm";
import { alsObjektaenderung, ausObjekt, fehlendeEinrichtungspflicht, neuesObjektForm, prinzipFehlt, PRINZIP_OFFEN } from "../objektformular";
import { ObjektBlock } from "../objekt-uebersicht";
import { Abrechnungsprinzipfrage } from "../abrechnungsprinzip-frage";
import { Hinderniswege } from "../hinderniswege";

/* ===========================================================================
   ADR 0353, Issue #1044: das Abrechnungsprinzip kennt „noch offen“. Ein Haus
   aus einem Vertrag hat keines, die Oberflaeche zeigt „noch offen“ und macht
   daraus nie still „Wann bezahlt wurde“, und die erste Abrechnung fragt mit
   beiden Antworten ohne Vorwahl.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const offen = {
  id: "o1", bezeichnung: "Weg 1", strasse: "Weg", hausnummer: "1", plz: "12345", ort: "Ort",
  heizungsart: null, warmwasser_verbunden: false, verbrauchsanteil_heizung: 0.7, verbrauchsanteil_warmwasser: 0.7,
  ist_wohngebaeude: true, baujahr: null, ist_weg: null, miteigentumsanteile_gesamt: null,
  abrechnungsprinzip: null, wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, einheiten: [],
} as unknown as Objekt;

const stand: Formularstand = {
  felder: {}, werte: { beginn: "2020-01-01", mieter_vorname: "A", mieter_nachname: "B", objekt_strasse: "Weg", objekt_hausnummer: "1", objekt_plz: "12345", objekt_ort: "Ort" },
  gemeinsam: false, unbefristet: true, auszug: null, hausWahl: "neu", objektId: "",
  wohnungWahl: "neu", einheitId: "", anschriftBestaetigt: false,
  zusammenlegungBestaetigt: false, mietanpassungen: null, weitere: [], angesehen: true, sachen: null,
};

describe("Haus aus einem Vertrag", () => {
  it("die Pruefseite schickt kein Prinzip mehr", () => {
    expect(uebernahmeeingabe(stand).objekt?.abrechnungsprinzip).toBeNull();
  });
});

describe("Objektformular", () => {
  it("leer fehlt beim Speichern ganz und wird nie abfluss", () => {
    const { objekt, einheiten } = ausObjekt(offen);
    expect(objekt.abrechnungsprinzip).toBe("");
    /* Fehlen statt null: der Server laesst das Prinzip dann, wie es ist. Ein
       veraltetes Formular setzt so keine gegebene Antwort zurueck. */
    expect("abrechnungsprinzip" in alsObjektaenderung(objekt, einheiten)).toBe(false);
    expect(JSON.stringify(alsObjektaenderung(objekt, einheiten))).not.toContain("abrechnungsprinzip");
    expect(lies("../objektformular.tsx")).not.toContain('o.abrechnungsprinzip || "abfluss"');
  });
  it("eine Wahl geht mit", () => {
    const { objekt, einheiten } = ausObjekt(offen);
    expect(alsObjektaenderung({ ...objekt, abrechnungsprinzip: "leistung" }, einheiten).abrechnungsprinzip).toBe("leistung");
  });
  it("der Nachbau laesst ein fehlendes Prinzip stehen", () => {
    expect(lies("../../app/anbindung/mock.ts"))
      .toContain("abrechnungsprinzip: felder.abrechnungsprinzip === undefined ? alt?.abrechnungsprinzip ?? null : felder.abrechnungsprinzip,");
  });
  it("Pflicht nur beim Anlegen von Hand, ein gespeichertes Haus darf offen bleiben", () => {
    const gespeichert = ausObjekt(offen).objekt;
    expect(prinzipFehlt(gespeichert)).toBe(false);
    expect(fehlendeEinrichtungspflicht(gespeichert)).toEqual([]);
    expect(prinzipFehlt(neuesObjektForm("h"))).toBe(true);
  });
  it("ein offenes Haus sagt es unter der Auswahl", () => {
    expect(lies("../objektformular.tsx")).toContain('hilfe={o.id && o.abrechnungsprinzip === "" ? PRINZIP_OFFEN : undefined}');
    expect(PRINZIP_OFFEN).toMatch(/^Noch offen\./);
  });
});

describe("Anzeige", () => {
  it("die Uebersicht des Objekts zeigt „noch offen“", () => {
    const html = renderToStaticMarkup(createElement(ObjektBlock, { objekt: offen }));
    expect(html).toContain("noch offen");
    expect(html).not.toContain("wann bezahlt wurde");
    expect(html).not.toContain("wann die Leistung erbracht wurde");
  });
  it("der Abschluss der Einrichtung zeigt „noch offen“", () => {
    expect(lies("../../app/einrichtung/abschluss/page.tsx"))
      .toContain('wert={objekt.abrechnungsprinzip ? PRINZIP[objekt.abrechnungsprinzip] : "noch offen"}');
  });
});

describe("Hindernis in der Abrechnung", () => {
  it("beide Antworten als Knoepfe ohne Vorwahl, mit Info-Knopf, ohne „Antwort speichern“", () => {
    /* Seit dem 2026-10-28 (Testlauf Abrechnung, Notiz 1): die Antworten sind
       die Knoepfe (ADR 0334, Punkt 5); derselbe Aufruf, derselbe Rumpf. */
    const html = renderToStaticMarkup(createElement(Abrechnungsprinzipfrage, { objektId: "o1", onErledigt: () => undefined }));
    expect(html).toMatch(/<button[^>]*>Wann bezahlt wurde<\/button>/);
    expect(html).toMatch(/<button[^>]*>Wann die Leistung erbracht wurde<\/button>/);
    expect(html).not.toMatch(/checked=""|aria-pressed="true"/);
    expect(html).not.toContain("Antwort speichern");
    expect(lies("../abrechnungsprinzip-frage.tsx")).toContain("text={PRINZIP_INFO}");
  });
  it("gespeichert ueber den eigenen Aufruf", () => {
    expect(lies("../abrechnungsprinzip-frage.tsx")).toContain("api().abrechnungsprinzipSetzen(objektId, { abrechnungsprinzip: wahl })");
    expect(lies("../abrechnungsprinzip-frage.tsx")).toContain('onClick={() => void antworten("abfluss")}');
    expect(lies("../abrechnungsprinzip-frage.tsx")).toContain('onClick={() => void antworten("leistung")}');
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.abrechnungsprinzipSetzen, { id: objektId })");
    expect(lies("../../app/anbindung/index.ts")).toContain('"abrechnungsprinzipSetzen"');
  });
  it("der Nachbau sagt bei einem unbekannten Objekt dasselbe wie der Server", () => {
    const m = lies("../../app/anbindung/mock.ts");
    expect(m).toContain('throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });');
    expect(m).toContain('throw absage("rumpf_ungueltig", "angabe_fehlt", { angabe: "abrechnungsprinzip" }, "abrechnungsprinzip");');
    expect(m).toContain('throw new ApiFehler("objekt_nicht_gefunden", "Zu diesem Objekt gibt es nichts."');
  });
  it("der Weg steht am Hindernis", () => {
    const html = renderToStaticMarkup(createElement(Hinderniswege, {
      abrechnungId: "o1:2025", befunde: [{ art: "abrechnungsprinzip_offen" }], texte: ["Satz"], onErledigt: () => undefined,
    }));
    expect(html).toContain("Was zählt für das Abrechnungsjahr?");
    expect(html).toContain("Wann die Leistung erbracht wurde");
  });
});
