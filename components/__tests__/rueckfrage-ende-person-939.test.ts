import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { nachRueckfragen, vertragOhneBlick } from "../pruefbildschirm";
import { keinesText, letzteAntwortKlapptZu, Rueckfragen } from "../rueckfragen";
import type { Objekt, Rueckfrage, Rueckfragestand, Vertragsfeld, Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Issue #939, ADR 0345: Rueckfragen zum unsicheren Ende und zu einer
   unsicheren weiteren Person, mit der Antwort `keines` (kein Ende, gehoert
   nicht dazu). Die Karte bietet sie an, die Uebernahme ohne Blick schickt
   das Ende leer und laesst die Person weg.
   =========================================================================== */

const klar = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, fundstelle: null } as unknown as Vertragsfeld);
const haus = (id: string) => ({ id, strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe", einheiten: [] }) as unknown as Objekt;
const antwort = (a: string, wert: string | null = null) => ({ antwort: a, wert, am: "2026-10-12T10:00:00Z" });
function frage(teil: Partial<Rueckfrage>): Rueckfrage {
  return {
    schluessel: "x", art: "rueckfrage_wert", feld: "ende", satz: "Frage?", gelesen: null, form: "datum",
    kandidat: null, auswahl: [], abweichungen: [], berichtigen: false, antworten: [], antwort: null, zaehlt: true,
    ...teil,
  } as Rueckfrage;
}
const stand = (rueckfragen: Rueckfrage[]): Rueckfragestand =>
  ({ weg: "ohne_pruefseite", rueckfragen, offen: rueckfragen.filter((f) => !f.antwort).length, felder: [], gruende: [] });
function vorschlag(s: Rueckfragestand, mieter: unknown[] = [], felder: Record<string, Vertragsfeld> = {}): Vertragsvorschlag {
  return {
    beleg_id: "v1", seitenzahl: 3, objekt_id: null,
    objekt_vorschlag: { objekt_id: "o1", grund: "strasse_hausnummer_und_plz", ungefaehr: false, satz: "" },
    einheit_vorschlag: null, mietanpassungen: [], uebernahme: "nicht_uebernommen",
    mieter,
    felder: {
      beginn: klar("2019-10-01"), mieter_vorname: klar("Maria"), mieter_nachname: klar("Schulz"),
      einheit_bezeichnung: klar("Erdgeschoss links"),
      // Seit #937 ohne Vorwahl: eine neue Einheit braucht die gelesene Nutzung.
      nutzungsart: klar("wohnen"),
      objekt_strasse: klar("Musterstraße"), objekt_hausnummer: klar("12a"), objekt_plz: klar("76133"), objekt_ort: klar("Karlsruhe"),
      ...felder,
    },
    befunde: [], konfidenz: 0.9, ist_mietvertrag: true, rueckfragen: s,
  } as unknown as Vertragsvorschlag;
}
const ZWEI = [{ vorname: "Maria", nachname: "Schulz", rolle: "hauptmieter" }, { vorname: "Erika", nachname: "Muster", rolle: "mitmieter" }];
const karte = (f: Rueckfrage) => renderToStaticMarkup(createElement(Rueckfragen, {
  belegId: "v1", stand: stand([f]), onBeantwortet: () => {}, onAllesPruefen: () => {},
}));

describe("Die Karte bietet „keines“ an", () => {
  it("beim Ende: Stimmt, Nein, Kein Ende", () => {
    const html = karte(frage({ gelesen: "2025-12-31", antworten: ["stimmt", "anders", "keines"] }));
    expect(html).toContain(">Stimmt<");
    expect(html).toContain("Nein, richtig ist …");
    expect(html).toContain(">Kein Ende, unbefristet<");
  });
  it("beim Ende ohne gelesenes Datum: das Datumsfeld steht gleich offen, daneben „Kein Ende“", () => {
    const html = karte(frage({ antworten: ["anders", "keines"] }));
    expect(html).toContain('type="date"');
    expect(html).toContain(">Kein Ende, unbefristet<");
    expect(html).not.toContain(">Stimmt<");
  });
  it("bei einer weiteren Person: „Gehört nicht dazu“ und der ganze Name in einem Feld", () => {
    expect(keinesText("mieter.2")).toBe("Gehört nicht dazu");
    const html = karte(frage({ feld: "mieter.2", form: "text", gelesen: "Erika Muster", antworten: ["stimmt", "anders", "keines"] }));
    expect(html).toContain(">Gehört nicht dazu<");
  });
  it("die letzte Antwort „keines“ klappt die Karte zu, ausser beim Objekt", () => {
    expect(letzteAntwortKlapptZu(true, "rueckfrage_wert", "keines")).toBe(true);
    expect(letzteAntwortKlapptZu(true, "rueckfrage_haus", "keines")).toBe(false);
  });
});

describe("Die Uebernahme ohne Blick", () => {
  it("`keines` ist die leere Zeichenkette, wie am Server", () => {
    expect(nachRueckfragen(stand([frage({ antwort: antwort("keines") })])).werte).toEqual({ ende: "" });
  });
  it("kein Ende: unbefristet, auch wenn die Lesung befristet sagt", () => {
    const e = vertragOhneBlick(vorschlag(stand([frage({ antwort: antwort("keines") })]), [], {
      ende: klar("2025-12-31"), befristung: klar("befristet"),
    }), [haus("o1")]);
    expect(e?.mietverhaeltnis.ende).toBeNull();
  });
  it("ein beantwortetes Ende geht genau so mit", () => {
    const e = vertragOhneBlick(vorschlag(stand([frage({ antwort: antwort("anders", "2026-03-31") })]), [], {
      befristung: klar("unbefristet"),
    }), [haus("o1")]);
    expect(e?.mietverhaeltnis.ende).toBe("2026-03-31");
  });
  it("„gehört nicht dazu“: die Person faellt weg", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ feld: "mieter.2", form: "text", gelesen: "Erika Muster", antwort: antwort("keines") }),
    ]), ZWEI), [haus("o1")]);
    expect(e).not.toBeNull();
    expect(JSON.stringify(e?.mietverhaeltnis)).not.toContain("Muster");
  });
  it("ein anderer Name: am letzten Leerzeichen geteilt", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ feld: "mieter.2", form: "text", gelesen: "Erika Muster", antwort: antwort("anders", "Erika Maria Mustermann") }),
    ]), ZWEI), [haus("o1")]);
    const zweite = e?.mietverhaeltnis.mieter?.find((m) => m.nachname === "Mustermann");
    expect(zweite?.vorname).toBe("Erika Maria");
  });
  it("die Antwort zur Person steht nicht in den Feldern des Vertrags", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ feld: "mieter.2", form: "text", gelesen: "Erika Muster", antwort: antwort("stimmt") }),
    ]), ZWEI), [haus("o1")]);
    expect(JSON.stringify(e?.mietverhaeltnis.mieter)).toContain("Muster");
  });
});
