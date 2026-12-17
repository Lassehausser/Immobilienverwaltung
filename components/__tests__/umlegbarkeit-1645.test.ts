import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { belegOffen, type Beleg } from "@/app/anbindung/typen";
import { satzZu } from "@/lib/meldungen";
import { vorschlagsknopf } from "../rechnungsmaske";

/* ===========================================================================
   #1645 (ADR 0495): die Umlegbarkeit an der Rechnung.
   - Die Rueckfrage heisst „Darf die Rechnung auf den Mieter umgelegt
     werden?“, Ja oder Nein, die Erklaerung im Infoknopf.
   - Bei „nicht umlagefaehig“ keine Frage, und die Kostenart ist freiwillig.
   - Die Vertragsfrage geht in einem Aufruf an die Rechnung.
   - „Reparatur, trage ich selbst“ neben „Übernehmen“, nur an einer Rechnung.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const lage = lies("../vertragslage.tsx");
const http = lies("../../app/anbindung/http.ts");

function beleg(positionen: Partial<Beleg["positionen"][number]>[]): Beleg {
  return {
    objekt_id: "o1", lieferant: "Dachdecker", rechnungsdatum: "2026-03-01", bruttobetrag_cent: 50_000, vom_nutzer_geprueft: true,
    positionen: positionen.map((p) => ({ kostenart_code: "", umlageschluessel: null, klaerung_antwort: null, einheit_id: null, ...p })),
  } as unknown as Beleg;
}

describe("Die Rueckfrage", () => {
  it("fragt in einem Satz des Katalogs", () => {
    expect(satzZu("umlegbar_frage", {})).toBe("Darf die Rechnung auf den Mieter umgelegt werden?");
    expect(maske).toContain('satzZu("umlegbar_frage", {})');
  });
  it("erklaert im Infoknopf, nicht als Satz darunter", () => {
    expect(maske).toContain('<Info beschriftung="Warum diese Frage?" text={k.klaerungshinweis} />');
  });
  it("steht nicht bei „nicht umlagefaehig“ und nicht bei erlassener Rueckfrage", () => {
    expect(maske).toContain('&& p.umlageschluessel !== "nicht_umlagefaehig" && !rueckfrageErlassen.includes(p.kostenart_code) ? (');
  });
});

describe("Kostenart bei „nicht umlagefaehig“", () => {
  it("ist keine Pflicht am Feld", () => {
    expect(maske).toContain('pflicht: p.umlageschluessel !== "nicht_umlagefaehig",');
  });
  it("die Position geht trotzdem an den Server", () => {
    expect(maske).toContain('return p.kostenart_code !== "" || p.umlageschluessel === "nicht_umlagefaehig";');
    expect(maske).not.toContain('.filter((p) => p.kostenart_code !== "")\n        .map');
  });
  it("und gilt nicht als offen", () => {
    expect(belegOffen(beleg([{ umlageschluessel: "nicht_umlagefaehig" }]))).toEqual([]);
    expect(belegOffen(beleg([{ umlageschluessel: null }]))).toEqual(["Position 1: Kostenart auswählen"]);
  });
});

describe("Die Vertragsfrage", () => {
  it("geht in einem Aufruf an die Rechnung", () => {
    expect(maske).toContain("api().vertragsfrageBeantworten(belegId, {");
    expect(http).toContain("ZUGANG.vertragsfrageBeantworten");
    expect(lage).not.toContain("umlageBeantworten");
  });
  it("steht nicht bei „nicht umlagefaehig“, und nach der Rueckfrage erst nach „Ja“", () => {
    expect(maske).toContain('if (p.umlageschluessel === "nicht_umlagefaehig") return false;');
    expect(maske).toContain('return !lage.frage.nach_rueckfrage || p.klaerung_antwort === "umlagefaehig";');
  });
});

describe("„Reparatur, trage ich selbst“", () => {
  it("nur an einer Rechnung, die noch nicht uebernommen ist", () => {
    expect(maske).toContain('const selbstTragenMoeglich = !neu && !uebersichtMoeglich && !!beleg && geltendeArt(beleg) === "rechnung";');
  });
  it("und nur, wenn eine Position mitgeht; sonst wuerde still normal uebernommen (Pruefung)", () => {
    expect(maske.match(/\{selbstTragenMoeglich && bruttoCent !== 0 && positionen\.some\(gehtMit\) \? \(/g)?.length).toBe(2);
  });
  it("ein Mangel nach dem Zusammenfassen steht nicht an einer falschen Zeile", () => {
    expect(maske).toContain("const gesendet = bruttoCent === 0 || selbst ? [] :");
  });
  it("geht denselben Weg wie Uebernehmen, an die eigene Route", () => {
    expect(maske).toContain("? await api().belegSelbstTragen(id, alsEingabe(true))");
    expect(http).toContain("ZUGANG.belegSelbstTragen");
  });
  it("steht am Rechner und in der Leiste am Handy", () => {
    expect(maske.match(/void speichern\(true, true\)/g)?.length).toBe(2);
  });
});

describe("Vorschlag unter „Wie wird verteilt?“ (Nico, 2026-11-12)", () => {
  it("der Knopf ist kurz", () => {
    expect(vorschlagsknopf("wohnflaeche")).toBe("Vorschlag: nach Wohnfläche");
    expect(vorschlagsknopf("nicht_umlagefaehig")).toBe("Vorschlag: nicht umlagefähig");
  });
  it("die Bedingung steht im Infoknopf", () => {
    expect(maske).toContain('"Der Vorschlag gilt, wenn im Mietvertrag nichts anderes vereinbart ist."');
  });
});

describe("Uebersicht im Haus mit einer Einheit (#1646)", () => {
  it("fragt wie die Maske", () => {
    expect(maske).toContain("einzigeEinheit={!!einzigeEinheit}");
    expect(maske).toContain("beschriftung: UMLEGEN_FRAGE, wert: umlegenWort(p.umlageschluessel) }");
  });
});
