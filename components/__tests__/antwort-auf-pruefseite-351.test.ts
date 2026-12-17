import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { antwortvermerk, nachRueckfragen, vertragOhneBlick, wohnungsantwort } from "../pruefbildschirm";
import { Rueckfragen, letzteAntwortKlapptZu, wohnungstext } from "../rueckfragen";
import type { Objekt, Rueckfrage, Rueckfragestand, Vertragsfeld, Vertragsvorschlag, Zusammenlegung } from "@/app/anbindung";

/* ===========================================================================
   ADR 0351, Issue #912: Nicos Teil zu Lasses Server aus #1072. Die Antworten
   der Kurzabfrage stehen auf der Pruefseite schon in den Feldern, daneben
   was gelesen war: geprueft am Mietbeginn und an der Lage, dort mit der
   geleerten Etage, einmal bei einer neuen und einmal bei einer vorhandenen
   Einheit. Dazu die Frage nach derselben Einheit mit „Ja“ und
   „Andere Einheit“, und nach einem Ja zu einem frueheren Vertrag das
   Ablegen wie auf der Pruefseite.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const klar = (wert: string | number | null): Vertragsfeld =>
  ({ wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null });
const ausAntwort = (wert: string | number | null, gelesen: string | number | null): Vertragsfeld =>
  ({ ...klar(wert), sicherheit: null, aus_antwort: { gelesen } });
const antwort = (a: string, wert: string | null = null) => ({ antwort: a, wert, am: "2026-10-14T10:00:00Z" });

const WOHNUNG = { einheit_id: "e1", name: "Erdgeschoss", mieter: "Karl Alt", beginn: "2012-05-01" };
const ANDERE = [
  { einheit_id: "e2", name: "1. Obergeschoss, links", mieter: "Eva Berg", beginn: "2020-01-01" },
  { einheit_id: "e3", name: "Dachgeschoss", mieter: null, beginn: null },
];
function wohnungsfrage(teil: Partial<Rueckfrage> = {}): Rueckfrage {
  return {
    schluessel: "rueckfrage_wohnung|1 Geschoss|e1", art: "rueckfrage_wohnung", feld: "einheit",
    satz: "Ist das dieselbe Einheit wie die von Karl Alt (Vertrag ab 01.05.2012)?",
    gelesen: null, form: null, kandidat: null, auswahl: [], abweichungen: [], berichtigen: false,
    antworten: ["ja", "andere", "neu"], antwort: null, zaehlt: true, wohnung: WOHNUNG, wohnungen: ANDERE,
    ...teil,
  } as Rueckfrage;
}
const stand = (rueckfragen: Rueckfrage[], weg: Rueckfragestand["weg"] = "ohne_pruefseite"): Rueckfragestand =>
  ({ weg, rueckfragen, offen: rueckfragen.filter((f) => f.antwort === null).length, felder: [], sperrend: [], gruende: [] });
const haus = { id: "o1", strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe", einheiten: [] } as unknown as Objekt;
const NACHFOLGE: Zusammenlegung = {
  art: "anhaengen", ende: null, ende_gekuerzt: false, aendert: true, satz: "Vorher: Karl Alt, bis zum 30.09.2019.",
  vorgaenger: { id: "mv-alt", mieter: "Karl Alt", ende_bisher: null, ende_neu: "2019-09-30" },
};
function vorschlag(s: Rueckfragestand | null, zusammenlegung: Zusammenlegung | null): Vertragsvorschlag {
  return {
    beleg_id: "v1", seitenzahl: 3, objekt_id: null,
    objekt_vorschlag: { objekt_id: "o1", grund: "strasse_hausnummer_und_plz", ungefaehr: false, satz: "" },
    einheit_vorschlag: { einheit_id: "e1", satz: "Sie haben die Einheit genannt.", grund: "lage", zusammenlegung },
    einheit_erkennung: null, mietanpassungen: [], uebernahme: "nicht_uebernommen", mieter: [],
    felder: {
      beginn: klar("2019-10-01"), mieter_vorname: klar("Maria"), mieter_nachname: klar("Schulz"),
      einheit_bezeichnung: ausAntwort("1 Geschoss", "21. Geschoss"), einheit_etage: ausAntwort(null, "21. Obergeschoss"),
      nutzungsart: klar("wohnen"),
      objekt_strasse: klar("Musterstraße"), objekt_hausnummer: klar("12a"), objekt_plz: klar("76133"), objekt_ort: klar("Karlsruhe"),
    },
    befunde: [], konfidenz: 0.9, ist_mietvertrag: true, rueckfragen: s,
  } as unknown as Vertragsvorschlag;
}

describe("Die Antwort auf der Pruefseite (ADR 0351, Punkte 1 und 2)", () => {
  const lage = { felder: ["einheit_bezeichnung"], form: "text" as const };
  it("nennt neben der Antwort, was gelesen war", () => {
    expect(antwortvermerk({ felder: ["beginn"], form: "datum" }, { beginn: ausAntwort("2019-10-01", "2019-01-10") }))
      .toBe("Aus Ihrer Antwort, gelesen war „10.01.2019“.");
  });
  const lagefelder = { einheit_bezeichnung: ausAntwort("1 Geschoss", "21. Geschoss"), einheit_etage: ausAntwort(null, "21. Obergeschoss") };
  /* Seit #911 (ADR 0390) geht keine Etage mehr mit, und der Satz zu ihr
     entfaellt, bei neuer wie vorhandener Einheit. */
  it("an der Lage ohne den Satz zur Etage", () => {
    expect(antwortvermerk(lage, lagefelder)).toBe("Aus Ihrer Antwort, gelesen war „21. Geschoss“.");
    /* „Etage“ wie im Objektformular, nicht „Stockwerk“ (ADR 0145). */
    expect(lies("../pruefbildschirm.tsx")).not.toContain("Das Stockwerk");
  });
  it("ohne Antwort kein Satz, und ohne Lesung nur die Herkunft", () => {
    expect(antwortvermerk(lage, { einheit_bezeichnung: klar("Erdgeschoss links") })).toBeNull();
    expect(antwortvermerk(lage, { einheit_bezeichnung: ausAntwort("Erdgeschoss", null) })).toBe("Aus Ihrer Antwort.");
  });
  it("die Felder kommen vom Server, die Oberflaeche setzt nichts selbst ein", () => {
    const p = lies("../pruefbildschirm.tsx");
    /* Vorbelegt wird aus `felder`, wie bisher; eine zweite Fassung von
       `felderNachAntworten` gibt es hier nicht. */
    expect(p).toContain("const [werte, setWerte] = useState<Record<string, string>>(() => anfangswerte(felder));");
    expect(p).toContain("unveraendert(g) && antwortvermerk(g.z, felder)");
    expect(p).not.toContain("felderNachAntworten(");
    expect(lies("../../app/anbindung/typen.ts")).toContain("aus_antwort?: { gelesen: string | number | null };");
  });
});

describe("Die Frage nach derselben Einheit (ADR 0351, Punkte 3 bis 5)", () => {
  const zeige = (f: Rueckfrage) => renderToStaticMarkup(createElement(Rueckfragen, {
    belegId: "v1", stand: stand([f], "fragen"), onBeantwortet: () => {}, onAllesPruefen: () => {},
  }));
  it("mit dem Satz des Servers und den Knoepfen Ja und Andere Einheit", () => {
    const html = zeige(wohnungsfrage());
    expect(html).toContain("Ist das dieselbe Einheit wie die von Karl Alt (Vertrag ab 01.05.2012)?");
    expect(html).toContain(">Ja</button>");
    expect(html).toContain(">Andere Einheit</button>");
    /* „Neue Einheit“ antwortet sofort, ein eigener Knopf (#1241, Punkt 2). */
    expect(html).toContain(">Neue Einheit</button>");
  });
  it("die Auswahl nennt jede Einheit mit Mieter und Beginn, ohne Neue Einheit", () => {
    expect(wohnungstext(ANDERE[0])).toBe("1. Obergeschoss, links, Eva Berg (ab 01.01.2020)");
    expect(wohnungstext(ANDERE[1])).toBe("Dachgeschoss");
    const q = lies("../rueckfragen.tsx");
    expect(q).not.toContain("NEUE_EINHEIT");
    expect(q).toContain('<Knopf groesse="klein" disabled={laeuft} onClick={() => antworte("neu")}>Neue Einheit</Knopf>');
    expect(q).toContain('antworte("andere", einheitWahl)');
    expect(q).toContain('antworte("neu")');
    expect(q).not.toMatch(/"[^"]*wählen", *\.\.\.\(f\.wohnungen/);
  });
  it("die beantwortete Frage sagt, was gilt", () => {
    expect(zeige(wohnungsfrage({ antwort: antwort("ja") }))).toContain("Ihre Antwort: dieselbe Einheit.");
    expect(zeige(wohnungsfrage({ antwort: antwort("andere", "e2") }))).toContain("Ihre Antwort: 1. Obergeschoss, links, Eva Berg (ab 01.01.2020).");
    expect(zeige(wohnungsfrage({ antwort: antwort("neu") }))).toContain("Ihre Antwort: eine neue Einheit.");
  });
  it("die letzte Antwort klappt die Karte zu, wie jede, die zur Uebernahme fuehrt", () => {
    expect(letzteAntwortKlapptZu(true, "rueckfrage_wohnung", "ja")).toBe(true);
  });
  it("die Antwort ist kein Feldwert", () => {
    expect(nachRueckfragen(stand([wohnungsfrage({ antwort: antwort("andere", "e2") })])).werte).toEqual({});
    expect(wohnungsantwort(stand([wohnungsfrage({ antwort: antwort("andere", "e2") })]))).toBe("andere");
    expect(wohnungsantwort(stand([wohnungsfrage()]))).toBeNull();
    expect(wohnungsantwort(stand([]))).toBeNull();
  });
});

describe("Ohne Pruefseite nach einem Ja (ADR 0351, Frage 29)", () => {
  it("ohne Antwort haelt eine Zusammenlegung, die ein Ende aendert, weiter an", () => {
    expect(vertragOhneBlick(vorschlag(stand([]), NACHFOLGE), [haus])).toBeNull();
  });
  it("nach Ja geht der Vertrag in genau diese Einheit, ohne Bestaetigung", () => {
    const e = vertragOhneBlick(vorschlag(stand([wohnungsfrage({ antwort: antwort("ja") })]), NACHFOLGE), [haus]);
    expect(e?.einheit_id).toBe("e1");
    expect(e?.angesehen).toBe(false);
    expect(e?.zusammenlegung_bestaetigt).not.toBe(true);
    /* Die Lage ist die Antwort; die Etage bleibt leer (Punkt 6). */
    expect(e?.mietverhaeltnis.beginn).toBe("2019-10-01");
  });
  it("nach Ja zu einem aelteren Vertrag geht die Uebernahme hinaus, und die Einrichtung legt ab", () => {
    const frueher: Zusammenlegung = { art: "frueherer_vertrag", nachfolger_id: "mv-neu", satz: "Er wird als früherer Mietvertrag abgelegt." };
    expect(vertragOhneBlick(vorschlag(stand([]), frueher), [haus])).toBeNull();
    expect(vertragOhneBlick(vorschlag(stand([wohnungsfrage({ antwort: antwort("ja") })]), frueher), [haus])).not.toBeNull();
    const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    expect(seite).toContain('f.code === "frueherer_vertrag" && v?.rueckfragen');
    expect(seite).toContain("const a = await api().vertragFrueherAblegen(b.id, {");
  });
  it("sagt der Server Pruefseite, bleibt es dabei, auch nach Ja", () => {
    expect(vertragOhneBlick(vorschlag(stand([wohnungsfrage({ antwort: antwort("ja") })], "pruefseite"), NACHFOLGE), [haus])).toBeNull();
  });
});

describe("Im Nachbau", () => {
  const mock = lies("../../app/anbindung/mock.ts");
  it("die Frage mit der Lage aus dem Lauf, und die Felder nach den Antworten", () => {
    expect(mock).toContain('const WOHNUNG_LAGE_GELESEN = "21. Geschoss";');
    expect(mock).toContain('art: "rueckfrage_wohnung", feld: "einheit"');
    expect(mock).toContain("felderNachAntwortenImMock(x, b, beleg)");
    expect(mock).toContain("aus_antwort: { gelesen: bisher.wert }");
  });
  it("prueft die Wahl wie der Server", () => {
    expect(mock).toContain('frage.art === "rueckfrage_wohnung" && eingabe.antwort === "andere"');
  });
});
