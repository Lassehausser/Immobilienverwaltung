import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { uebernahmeeingabe, type Formularstand } from "../pruefbildschirm";
import { Eigentuemergemeinschaftsfrage } from "../eigentuemergemeinschaft-frage";
import { nenntBeide } from "../einheitshinweis";

/* ===========================================================================
   Issue #914, ADR 0337: ob ein Haus in einer Eigentuemergemeinschaft liegt,
   ist „noch offen“, bis jemand antwortet. Die Pruefseite fragt nicht mehr,
   das Objektformular behauptet kein „nein“, die Abrechnung fragt mit einem
   Klick. Dazu #936, B2: der Hinweis zur Einheit steht einmal da.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const stand = (istWeg?: boolean): Formularstand => ({
  felder: {}, werte: { beginn: "2020-01-01", mieter_vorname: "A", mieter_nachname: "B", objekt_strasse: "Weg", objekt_hausnummer: "1", objekt_plz: "12345", objekt_ort: "Ort" },
  gemeinsam: false, unbefristet: true, auszug: null, hausWahl: "neu", objektId: "",
  wohnungWahl: "neu", einheitId: "", ...(istWeg === undefined ? {} : { istWeg }), anschriftBestaetigt: false,
  zusammenlegungBestaetigt: false, mietanpassungen: null, weitere: [], angesehen: true, sachen: null,
});

describe("Eigentuemergemeinschaft noch offen", () => {
  it("ein neues Haus aus der Pruefseite ist offen, nie „nein“", () => {
    expect(uebernahmeeingabe(stand()).objekt?.ist_weg).toBeNull();
    expect(uebernahmeeingabe(stand(false)).objekt?.ist_weg).toBeNull();
  });
  it("eine fruehere Antwort „ja“ bleibt ja", () => {
    expect(uebernahmeeingabe(stand(true)).objekt?.ist_weg).toBe(true);
  });
  it("die Pruefseite hat kein Kaestchen mehr", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q).not.toContain('<Kontrollkaestchen beschriftung="Das Objekt liegt in einer Eigentümergemeinschaft"');
    expect(q).not.toContain("antworten?.istWeg ?? false");
  });
  it("das Objektformular beginnt offen und sagt ohne Wahl nicht „nein“", () => {
    const q = lies("../objektformular.tsx");
    expect(q).toContain('baujahr: "", ist_weg: null,');
    /* Seit der Nachpruefung zu #914 Ja und Nein ohne Vorwahl statt eines
       Hakens, der „nein“ nicht kannte (nachpruefung-einrichtung.test.ts). */
    expect(q).toContain("onWaehlen={() => onObjekt({ ist_weg: false })}");
  });
  it("die Uebersicht zeigt offen als „noch offen“", () => {
    expect(lies("../objekt-uebersicht.tsx")).toContain(': o.ist_weg === false ? "nein" : "noch offen"}');
  });
  it("die Abrechnung fragt mit Ja und Nein und zeigt die Hausgeldabrechnung", () => {
    const html = renderToStaticMarkup(createElement(Eigentuemergemeinschaftsfrage, { objektId: "o1", belegId: "h1", onErledigt: () => {} }));
    expect(html).toContain(">Ja<");
    expect(html).toContain(">Nein<");
    expect(html).toContain('href="/dokumente/h1"');
    const ohne = renderToStaticMarkup(createElement(Eigentuemergemeinschaftsfrage, { objektId: "o1", belegId: null, onErledigt: () => {} }));
    expect(ohne).not.toContain("Hausgeldabrechnung");
    expect(lies("../eigentuemergemeinschaft-frage.tsx")).toContain("api().eigentuemergemeinschaftSetzen(objektId, { ist_weg: istWeg })");
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.eigentuemergemeinschaftSetzen, { id: objektId })");
    /* Seit #987 als eigener Kasten, die Frage als Ueberschrift. */
    // Seit #1163 zusammen mit der abweichenden Wohnflaeche.
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx")).toContain('const istFrage = (h: { art: string }) => h.art === "eigentuemergemeinschaft_offen" || h.art === "wohnflaeche_weicht_ab";');
  });
  it("der Nachbau stellt die Folgefrage nicht mehr", () => {
    expect(lies("../../app/anbindung/mock.ts")).not.toContain('art: "rueckfrage_weg", feld: "ist_weg"');
  });
});

describe("Der Hinweis zur Einheit einmal (#936, B2)", () => {
  it("die Zeile entfaellt, wenn der Satz beide Werte nennt", () => {
    const a = { gelesen: "2. OG links", bestand: "2.OG Mitte links" };
    expect(nenntBeide("Im Vertrag steht „2. OG links“, im Bestand „2.OG Mitte links“. Ist das dieselbe Einheit?", a)).toBe(true);
    expect(nenntBeide("Mehrere Einheiten kommen in Frage.", a)).toBe(false);
  });
  it("auf Vertrag und Abrechnung", () => {
    expect(lies("../pruefbildschirm.tsx")).toContain("!nenntBeide(einheitErkennung.satz, einheitErkennung.abweichungen[0])");
    expect(lies("../abrechnungspruefung.tsx")).toContain("!nenntBeide(einheitErkennung.satz, einheitErkennung.abweichungen[0])");
  });
});
