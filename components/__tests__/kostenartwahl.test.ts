import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Katalognamen, Kostenartwahl, KostenartwahlAnsicht, ansageNach, beschreibungText, gewaehlteNamen, nachTaste, nachVerlassen, nachWahl, schritt, stelle, trifft, type Ereignis, type Stand, type Wahlzustand } from "../kostenartwahl";
import { KATALOG, kostenart, suchwoerter } from "@/lib/katalog";
import WORTLISTE from "@/lib/beleg/zuordnung-worte.json" with { type: "json" };
import AUSZUG from "@/lib/kostenart-suchwoerter.json" with { type: "json" };

/* ===========================================================================
   Die Kostenart waehlen: suchen statt scrollen (Issues #448, #442, #445).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const eintrag = (code: string) => ({ code, bezeichnung: kostenart(code)!.bezeichnung });

describe("Die Suche", () => {
  it("findet ueberall im Namen und nicht nur am Anfang", () => {
    const treffer = KATALOG.filter((k) => trifft({ code: k.code, bezeichnung: k.bezeichnung }, "versicherung")).map((k) => k.code);
    expect(treffer).toEqual(expect.arrayContaining(["versicherung_gebaeude", "versicherung_feuer", "versicherung_haftpflicht", "versicherung_gesamt"]));
  });

  it("kennt die Woerter der Wortliste", () => {
    expect(suchwoerter("entwaesserung")).toContain("abwasser");
    expect(trifft(eintrag("entwaesserung"), "Abwasser")).toBe(true);
  });

  it("findet im Namen", () => {
    expect(trifft(eintrag("hauswart"), "hausmeister")).toBe(true);
  });

  it("sieht von Umlauten ab", () => {
    expect(trifft(eintrag("muellbeseitigung"), "muell")).toBe(true);
    expect(trifft(eintrag("muellbeseitigung"), "Müll")).toBe(true);
  });

  it("trifft nichts, was nicht passt, und leer trifft alles", () => {
    expect(trifft(eintrag("grundsteuer"), "aufzug")).toBe(false);
    expect(trifft(eintrag("grundsteuer"), "  ")).toBe(true);
  });
});

describe("Der Auszug der Wortliste", () => {
  /* Die Oberflaeche liest die Woerter aus einem Auszug, nicht aus lib/beleg/
     (Punkt 6 der Durchsicht zu #452). Weicht er von der Quelle ab, wird er
     neu erzeugt: node scripts/suchwoerter.mjs */
  it("folgt der Wortliste der Zuordnung Wort fuer Wort", () => {
    const quelle = Object.fromEntries(Object.entries(WORTLISTE.kostenart).map(([code, e]) => [code, e.worte]));
    expect(AUSZUG).toEqual(quelle);
  });
  it("ist nicht leer, auch wenn die Form der Liste sich aendert", () => {
    expect(Object.keys(AUSZUG).length).toBeGreaterThan(20);
    expect(suchwoerter("hauswart").length).toBeGreaterThan(0);
  });
  it("traegt nur die Woerter, keine Aufnahmenamen", () => {
    expect(JSON.stringify(AUSZUG)).not.toContain("IMG_");
  });
});

describe("Die Auswahl rät nichts", () => {
  const q = lies("../kostenartwahl.tsx");
  it("stellt die Kandidaten abgetrennt oben, den Katalog darunter ohne sie", () => {
    expect(q).toContain("Vorschläge zu dieser Zeile");
    expect(q).toContain("!kandidaten.includes(e.code)");
  });
  it("nennt nicht, ueber welches Wort der Liste sie fand (Lasse, 2026-09-28, D in #452)", () => {
    expect(q).not.toContain("gefunden über");
  });
  it("sagt ausdruecklich, wenn nichts passt", () => {
    expect(q).toContain("Keine Kostenart passt zu");
  });
});

describe("Die Hervorhebung", () => {
  it("trifft die Stelle im Original, auch hinter einem Umlaut (Punkt 8 in #452)", () => {
    expect(stelle("Wasserversorgung", "vers")).toEqual([6, 10]);
    expect(stelle("Müllbeseitigung", "muell")).toEqual([0, 4]);
    expect(stelle("Müllbeseitigung", "Müll")).toEqual([0, 4]);
    expect(stelle("Gebäudereinigung", "reinigung")).toEqual([7, 16]);
    expect(stelle("Entwässerung", "ässer")).toEqual([4, 9]);
  });
  it("hebt nichts hervor, was nicht im Namen steht", () => {
    expect(stelle("Entwässerung, Schmutzwasser", "abwasser")).toBeNull();
    expect(stelle("Grundsteuer", "  ")).toBeNull();
  });
});

describe("Die Bedienung", () => {
  const zu: Wahlzustand = { offen: false, aktiv: 0, suche: "" };
  const auf: Wahlzustand = { offen: true, aktiv: 0, suche: "gr" };

  it("oeffnet beim ersten Pfeil runter und bleibt auf dem ersten Eintrag (Punkt 5 in #452)", () => {
    const f = nachTaste({ ...zu, aktiv: 3 }, "ArrowDown", 10, false);
    expect(f.zustand).toMatchObject({ offen: true, aktiv: 0 });
    expect(f.abfangen).toBe(true);
  });
  it("geht bei offener Liste weiter und bleibt am Ende stehen", () => {
    expect(nachTaste(auf, "ArrowDown", 10, false).zustand.aktiv).toBe(1);
    expect(nachTaste({ ...auf, aktiv: 9 }, "ArrowDown", 10, false).zustand.aktiv).toBe(9);
    expect(nachTaste(auf, "ArrowUp", 10, false).zustand.aktiv).toBe(0);
  });
  it("nimmt mit Enter nur bei offener Liste und nur, was da ist", () => {
    expect(nachTaste({ ...auf, aktiv: 2 }, "Enter", 10, false).nimm).toBe(2);
    expect(nachTaste({ ...auf, aktiv: 7 }, "Enter", 3, false).nimm).toBe(2);
    expect(nachTaste(zu, "Enter", 10, false).nimm).toBeNull();
    expect(nachTaste(auf, "Enter", 0, false).nimm).toBeNull();
  });
  it("schliesst mit Escape und laesst die Taste sonst durch", () => {
    expect(nachTaste(auf, "Escape", 10, false)).toMatchObject({ zustand: { offen: false }, abfangen: true });
    expect(nachTaste(zu, "Escape", 10, false).abfangen).toBe(false);
  });
  it("nimmt mit Backspace im leeren Feld die letzte Marke weg, sonst nicht", () => {
    expect(nachTaste({ ...auf, suche: "" }, "Backspace", 10, true).letzteWeg).toBe(true);
    expect(nachTaste(auf, "Backspace", 10, true).letzteWeg).toBe(false);
    expect(nachTaste({ ...auf, suche: "" }, "Backspace", 10, false).letzteWeg).toBe(false);
  });
  it("leert beim Verlassen, was getippt und nicht gewaehlt wurde, und nimmt nichts (Befund 1 in #452)", () => {
    expect(nachVerlassen({ offen: true, aktiv: 0, suche: "Grundsteuer" })).toEqual({ offen: false, aktiv: 0, suche: "" });
    expect(lies("../kostenartwahl.tsx")).toContain('geh({ art: "verlassen" });');
  });
  it("laeuft mit der Markierung mit (Punkt 4 in #452)", () => {
    expect(lies("../kostenartwahl.tsx")).toContain('scrollIntoView({ block: "nearest" })');
  });
});

describe("Eine Wahl steht sofort im Feld (#940, Testfall A8)", () => {
  const zu: Stand = { offen: false, aktiv: 0, suche: "", werte: [] };
  const folge = (start: Stand, ereignisse: Ereignis[], mehrfach = true) => ereignisse.reduce((s, e) => schritt(s, e, mehrfach), start);
  const html = (werte: string[], mehrfach = true) =>
    renderToStaticMarkup(createElement(Kostenartwahl, { beschriftung: "Kostenart im Katalog", werte, onAendern: () => {}, mehrfach }));
  /* Die Namen der gewaehlten Zeilen im Feld, in ihrer Reihenfolge: je Zeile
     ein Name, daneben nur das Kreuz. */
  const name = (h: string) => [...h.matchAll(/<li class="group[^"]*"><span[^>]*>([^<]*)<\/span><button/g)].map((m) => m[1]);

  it("ein Klick waehlt, schliesst die Liste und leert die Suche", () => {
    const s = folge(zu, [{ art: "oeffnen" }, { art: "tippen", text: "müll" }, { art: "waehlen", code: "muellbeseitigung" }]);
    expect(s).toEqual({ offen: false, aktiv: 0, suche: "", werte: ["muellbeseitigung"] });
    expect(nachWahl([], "grundsteuer", false)).toEqual({ werte: ["grundsteuer"], zustand: { offen: false, aktiv: 0, suche: "" } });
  });

  it("der gewaehlte Wert steht danach im Feld, ohne Klick daneben", () => {
    const h = html(["muellbeseitigung"]);
    expect(name(h)).toEqual(["Müllbeseitigung"]);
    expect(h).toContain('aria-expanded="false"');
  });

  it("Enter waehlt ebenso und schliesst", () => {
    const s = folge(zu, [{ art: "oeffnen" }, { art: "taste", taste: "Enter", reihe: ["grundsteuer", "aufzug"] }]);
    expect(s).toMatchObject({ offen: false, werte: ["grundsteuer"] });
  });

  it("eine zweite Kostenart nur nach erneutem Oeffnen", () => {
    const eins = folge(zu, [{ art: "oeffnen" }, { art: "waehlen", code: "direktkosten_eigentuemer" }]);
    /* Ein weiterer Klick ohne offene Liste trifft nichts. */
    expect(schritt(eins, { art: "waehlen", code: "entwaesserung" }, true)).toBe(eins);
    const zwei = folge(eins, [{ art: "oeffnen" }, { art: "waehlen", code: "entwaesserung" }]);
    expect(zwei.werte).toEqual(["direktkosten_eigentuemer", "entwaesserung"]);
    expect(zwei.offen).toBe(false);
  });

  it("ein Name mit Komma bleibt eine Kostenart, je Kostenart eine Zeile", () => {
    expect(kostenart("entwaesserung")!.bezeichnung).toContain(",");
    expect(gewaehlteNamen(["direktkosten_eigentuemer", "entwaesserung"])).toEqual(["Direktkosten Eigentümer", "Entwässerung, Schmutzwasser"]);
    const h = html(["direktkosten_eigentuemer", "entwaesserung"]);
    expect(name(h)).toEqual(["Direktkosten Eigentümer", "Entwässerung, Schmutzwasser"]);
    expect(h).not.toContain("Direktkosten Eigentümer, Entwässerung");
  });

  it("kein Katalogname wird zu einem Text verbunden", () => {
    const q = lies("../kostenartwahl.tsx");
    expect(q).not.toMatch(/bezeichnung \?\? c\)\.join\(/);
    expect(lies("../abrechnungspruefung.tsx")).not.toContain('codes.map((c) => kostenart(c)?.bezeichnung ?? c).join(", ")');
  });

  it("waehlt bei Maus- und Tastenfolge nichts mit", () => {
    /* Maus: mousedown waehlt, danach geht der Fokus (blur). Das letzte
       "waehlen" prueft den Schutz in `schritt`; in der Oberflaeche gibt es
       ohne offene Liste keinen Eintrag, den man treffen koennte. */
    const maus = folge(zu, [{ art: "oeffnen" }, { art: "waehlen", code: "aufzug" }, { art: "verlassen" }, { art: "waehlen", code: "heizung" }]);
    expect(maus.werte).toEqual(["aufzug"]);
    /* Tastatur: Enter waehlt; ein zweites Enter bei geschlossener Liste nimmt nichts. */
    const reihe = ["grundsteuer", "aufzug", "heizung"];
    const taste = folge(zu, [
      { art: "oeffnen" },
      { art: "taste", taste: "ArrowDown", reihe },
      { art: "taste", taste: "Enter", reihe },
      { art: "taste", taste: "Enter", reihe },
      { art: "verlassen" },
    ]);
    expect(taste.werte).toEqual(["aufzug"]);
  });

  it("ein Klick auf eine schon gewaehlte in der Liste nimmt nichts heraus, nur die Liste schliesst (Nachpruefung #940)", () => {
    const vorher = ["aufzug", "heizung"];
    const s = folge({ ...zu, werte: vorher }, [{ art: "oeffnen" }, { art: "waehlen", code: "aufzug" }]);
    expect(s).toMatchObject({ offen: false, werte: ["aufzug", "heizung"] });
    /* Dieselbe Liste, damit `geh` keine Aenderung meldet und nichts ansagt. */
    expect(nachWahl(vorher, "aufzug", true).werte).toBe(vorher);
  });

  it("das Kreuz an einer Zeile nimmt genau diese heraus, auch bei geschlossener Liste", () => {
    const zwei: Stand = { ...zu, werte: ["direktkosten_eigentuemer", "entwaesserung"] };
    expect(schritt(zwei, { art: "entfernen", code: "direktkosten_eigentuemer" }, true)).toEqual({ ...zu, werte: ["entwaesserung"] });
    expect(schritt({ ...zwei, offen: true, suche: "mü" }, { art: "entfernen", code: "entwaesserung" }, true))
      .toEqual({ ...zu, werte: ["direktkosten_eigentuemer"] });
    expect(ansageNach(zwei.werte, ["entwaesserung"])).toBe("Direktkosten Eigentümer entfernt");
  });

  it("das Kreuz steht an jeder Zeile, mit Namen fuer Bildschirmleser, und erscheint erst beim Darueberfahren (Nico, 2026-10-13)", () => {
    const h = html(["direktkosten_eigentuemer", "entwaesserung"]);
    expect(h).toContain('aria-label="Direktkosten Eigentümer entfernen"');
    expect(h).toContain('aria-label="Entwässerung, Schmutzwasser entfernen"');
    const knopf = h.slice(h.indexOf('aria-label="Direktkosten Eigentümer entfernen"'));
    const klasse = knopf.match(/class="([^"]+)"/)![1];
    expect(klasse).toContain("opacity-0");
    expect(klasse).toContain("group-hover:opacity-100");
    expect(klasse).toContain("focus-visible:opacity-100");
    expect(klasse).toContain("[@media(hover:none)]:opacity-100");
    /* In der Liste steht nur noch „gewählt“, ohne Kreuz: der Klick dort nimmt nichts heraus. */
    const offen = ansicht(["aufzug"], { offen: true, aktiv: 0, suche: "auf" });
    const liste = offen.slice(offen.indexOf('role="listbox"'));
    expect(liste).toContain(">gewählt</span>");
    expect(liste).not.toContain("<svg");
  });

  /* Die Ansicht mit einem gesetzten Stand rendern: so ist das Bild bei
     offener Liste pruefbar, ohne DOM-Umgebung im Baum. */
  const ansicht = (werte: string[], zustand: Wahlzustand, fokus = false, ansage = "") =>
    renderToStaticMarkup(
      createElement(KostenartwahlAnsicht, {
        beschriftung: "Kostenart im Katalog", werte, onAendern: () => {}, mehrfach: true,
        zustand, fokus, ansage, geh: () => {}, zeige: () => {}, setFokus: () => {},
      }),
    );

  it("zeigt das Gewaehlte auch bei offener Liste, ueber der Suche (Render)", () => {
    const h = ansicht(["aufzug", "entwaesserung"], { offen: true, aktiv: 0, suche: "gr" });
    expect(h).toContain('role="listbox"');
    expect(h).toContain('aria-expanded="true"');
    const zeilen = h.slice(0, h.indexOf("<input"));
    expect(name(zeilen)).toEqual(["Aufzug", "Entwässerung, Schmutzwasser"]);
    expect(h).toContain('placeholder="weitere Kostenart suchen"');
  });

  it("laesst die Suche sichtbar, solange der Fokus darin steht, auch bei geschlossener Liste (N1)", () => {
    const zu2: Wahlzustand = { offen: false, aktiv: 0, suche: "" };
    const suchfeld = (h: string) => h.slice(h.indexOf("<input"), h.indexOf(">", h.indexOf("<input")));
    expect(suchfeld(ansicht(["aufzug"], zu2, false))).toContain('class="sr-only"');
    expect(suchfeld(ansicht(["aufzug"], zu2, true))).not.toContain('class="sr-only"');
  });

  it("sagt Bildschirmlesern die Wahl einzeln mit Anzahl, und jede Aenderung an (M2)", () => {
    expect(beschreibungText(["aufzug", "entwaesserung"])).toBe("2 Kostenarten gewählt: Aufzug; Entwässerung, Schmutzwasser");
    expect(beschreibungText(["aufzug"])).toBe("1 Kostenart gewählt: Aufzug");
    expect(KATALOG.some((k) => k.bezeichnung.includes(";"))).toBe(false);
    expect(ansageNach([], ["muellbeseitigung"])).toBe("Müllbeseitigung gewählt");
    expect(ansageNach(["aufzug", "heizung"], ["heizung"])).toBe("Aufzug entfernt");
    expect(ansageNach(["aufzug"], ["aufzug"])).toBe("");
    const h = ansicht(["aufzug", "entwaesserung"], { offen: false, aktiv: 0, suche: "" }, false, "Entwässerung, Schmutzwasser gewählt");
    expect(h).toMatch(/aria-describedby="([^"]+)"/);
    const ziel = h.match(/aria-describedby="([^"]+)"/)![1];
    expect(h).toContain(`id="${ziel}" class="sr-only">2 Kostenarten gewählt: Aufzug; Entwässerung, Schmutzwasser<`);
    expect(h).toContain('role="status" aria-live="polite" class="sr-only">Entwässerung, Schmutzwasser gewählt<');
  });

  it("nimmt mit der Ruecktaste bei geschlossener Liste nichts heraus, und Escape leert die Suche (N1)", () => {
    const gewaehlt: Stand = { offen: false, aktiv: 0, suche: "", werte: ["aufzug", "heizung"] };
    expect(schritt(gewaehlt, { art: "taste", taste: "Backspace", reihe: [] }, true).werte).toEqual(["aufzug", "heizung"]);
    expect(schritt({ ...gewaehlt, offen: true }, { art: "taste", taste: "Backspace", reihe: [] }, true).werte).toEqual(["aufzug"]);
    expect(schritt({ ...gewaehlt, offen: true, suche: "mü" }, { art: "taste", taste: "Escape", reihe: [] }, true)).toMatchObject({ offen: false, suche: "" });
  });

  it("nimmt mit einer gehaltenen Ruecktaste keine Kostenart heraus, nur mit einem einzelnen Druck (B2)", () => {
    const offen: Stand = { offen: true, aktiv: 0, suche: "", werte: ["aufzug", "heizung"] };
    expect(schritt(offen, { art: "taste", taste: "Backspace", reihe: [], wiederholt: true }, true).werte).toEqual(["aufzug", "heizung"]);
    expect(schritt(offen, { art: "taste", taste: "Backspace", reihe: [], wiederholt: false }, true).werte).toEqual(["aufzug"]);
    expect(lies("../kostenartwahl.tsx")).toContain("wiederholt: e.repeat");
  });

  it("trennt die Namen in der bestaetigten Zeile wie im Feld, der Schluessel in eigener Zeile darunter (M1, B3)", () => {
    const zwei = renderToStaticMarkup(createElement(Katalognamen, { namen: gewaehlteNamen(["direktkosten_eigentuemer", "messdienst"]), schluessel: "Personen" }));
    expect(zwei).toContain('role="list" aria-label="2 Kostenarten" class="block divide-y divide-beige-32"');
    expect(zwei.match(/role="listitem"/g)?.length).toBe(2);
    expect(zwei).toContain(">Messdienst: Ablesung, Berechnung, Aufteilung</span>");
    /* Der Schluessel steht hinter der Liste, nicht in ihrem letzten Eintrag. */
    expect(zwei).toMatch(/<\/span><span class="block pt-a1 text-text\/70">Schlüssel: Personen<\/span>$/);
    expect(zwei).not.toContain("· Personen");
    const eine = renderToStaticMarkup(createElement(Katalognamen, { namen: ["Aufzug"], schluessel: "Personen" }));
    expect(eine).toBe('Aufzug<span class="text-text/70"> · Personen</span>');
    expect(renderToStaticMarkup(createElement(Katalognamen, { namen: ["Aufzug", "Heizkosten"] }))).not.toContain("Schlüssel:");
    expect(lies("../abrechnungspruefung.tsx")).toContain("<Katalognamen namen={katalognamen} schluessel=");
  });

  it("verlassen behaelt die Wahl", () => {
    expect(schritt({ offen: true, aktiv: 2, suche: "x", werte: ["aufzug"] }, { art: "verlassen" }, true)).toEqual({ offen: false, aktiv: 0, suche: "", werte: ["aufzug"] });
  });
});

describe("Pruefbildschirm der alten Abrechnung", () => {
  const q = lies("../abrechnungspruefung.tsx");
  it("waehlt mehrere Kostenarten je Zeile und schickt die Liste, den einzelnen Code leer (ADR 0215)", () => {
    expect(q).toContain("mehrfach");
    expect(q).toContain("kostenart_code: null,");
    expect(q).toContain("kostenart_codes: formular[i]?.kostenartCodes ?? [],");
  });
  it("kreuzt nichts vor, wenn die Zeile mehrdeutig ist", () => {
    expect(q).toContain("const kostenartCodes = p.kostenart_mehrdeutig.length > 0 || p.kostenart_code === null ? [] : [p.kostenart_code];");
  });
  it("markiert jede Zeile ohne Vorschlag und zeigt den Satz des Servers (#445)", () => {
    /* Ungedeutet heisst mindestens „prüfen“; seit #1375 als Pille im Feld
       ueber den Ton, ein Hinweis an der Zeile ebenso. */
    expect(q).toContain("tonAus(zustand, ohneVorschlag || befunde.length > 0)");
    expect(q).toContain("p.kostenart_warum");
  });
  it("nennt eine schon vergebene Kostenart, ohne aufzuhalten", () => {
    expect(q).toContain("steht schon in Zeile ${j + 1}");
  });
});

describe("Umlagepraxis", () => {
  const q = lies("../umlagepraxis.tsx");
  it("bietet die Kostenart an jeder Zeile an, und unterscheidet leer an der Liste, nicht am einzelnen Code", () => {
    /* Seit dem 2026-10-04 immer, nicht nur bei leerer Liste: eine falsch
       zugeordnete Kostenart liess sich sonst nirgends berichtigen. */
    expect(q).not.toMatch(/v\.kostenartCodes\.length === 0 \? \(\s*<Kostenartwahl/);
    expect(q).toContain("info={v.kostenartCodes.length === 0");
    expect(q).not.toContain("v.kostenartCode === null ? (");
  });
  it("schickt je Kostenart der Zeile eine Zeile", () => {
    expect(q).toContain("return f.kostenartCodes.map((code) => ({");
  });
  it("haelt dieselbe Kostenart mit verschiedenem Schluessel vor dem Absenden an, mit beiden Zeilen beim Namen (Punkt 2 in #452)", () => {
    expect(q).toContain("mit verschiedenem Schlüssel oder Grundanteil. Eine Kostenart wird nach einem Schlüssel verteilt: gleichen Sie den Schlüssel an, oder übernehmen Sie eine der beiden Zeilen nicht.");
    expect(q).toContain("vorschlag.zeilen[j].kostenartText");
  });
});
