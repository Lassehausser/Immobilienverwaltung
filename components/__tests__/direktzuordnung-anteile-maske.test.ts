import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  anteileAlsText, anteileAusVorlage, anteileFuerEingabe, anteileFuerEntwurf, anteilHerkunftSatz, anteilsEinheiten,
  mitAnteilsvorlage, ohneVorbelegteAnteile,
} from "../anteile";
import { belegOffen, type Beleg } from "@/app/anbindung/typen";
import type { Anteilsvorbelegung } from "@/lib/vertrag";

/* ===========================================================================
   Direktzuordnung an mehrere Einheiten mit Anteilen in der Rechnungsmaske
   (ADR 0357, Issue #864, Server #1095). Sollwert aus dem lokalen Testfall:
   Wartung der Rauchwarnmelder, Anteile aus der Abrechnung 08/2024–07/2025,
   2. Geschoss 1.390, DG 927, EG 0. Die Maske zeigt und schickt nur die
   Anteile; die Betraege je Einheit rechnet der Server.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

const ausAbrechnung: Anteilsvorbelegung = {
  anteile: [
    { einheit_id: "eg", anteil: 0 },
    { einheit_id: "og2", anteil: 1390 },
    { einheit_id: "dg", anteil: 927 },
  ],
  herkunft: "abrechnung",
  gemerkt: false,
  zeitraum_von: "2024-08-01",
  zeitraum_bis: "2025-07-31",
  quelle_beleg_ids: ["a", "b", "c"],
  noch_nicht_geprueft: false,
};

/* Die Vorlagen eines Objekts: Wasser mit Anteilen aus der Abrechnung,
   Abwasser mit anderen, die Rauchwarnmelder ohne. */
const abwasser: Anteilsvorbelegung = { ...ausAbrechnung, anteile: [{ einheit_id: "eg", anteil: 5 }, { einheit_id: "dg", anteil: 5 }] };
const praxis = {
  vorlagen: [
    { kostenart_code: "wasser", anteile: ausAbrechnung },
    { kostenart_code: "abwasser", anteile: abwasser },
    { kostenart_code: "rauchwarnmelder_wartung", anteile: null },
  ],
};

/* Pruefung von rechnungsmaske-server, Runde 7: bei einem Wechsel von
   Kostenart oder Objekt blieben vorbelegte Anteile stehen, und
   `mitAnteilsvorlage` fuellte nichts nach. Die Wasser-Anteile erschienen
   unter Abwasser. So geht es jetzt, wie in der Maske zusammengesetzt. */
describe("Wechsel von Kostenart oder Objekt (Runde 7)", () => {
  const vorbelegt = {
    kostenart_code: "wasser", umlageschluessel: "direktzuordnung", einheit_id: "",
    anteile: anteileAusVorlage(ausAbrechnung), anteileHerkunft: ausAbrechnung as Anteilsvorbelegung | null,
  };
  const wechsel = (p: typeof vorbelegt, code: string, vorlagen = praxis) =>
    ({ ...p, ...mitAnteilsvorlage(vorlagen, p, { kostenart_code: code, ...ohneVorbelegteAnteile(p) }) });

  it("vorbelegte Anteile weichen denen der neuen Kostenart, mit deren Herkunft", () => {
    const neu = wechsel(vorbelegt, "abwasser");
    expect(neu.anteile).toEqual({ eg: "5", dg: "5" });
    expect(neu.anteileHerkunft).toBe(abwasser);
  });

  it("kennt die neue Kostenart keine Anteile, steht keiner und kein Herkunftssatz", () => {
    const neu = wechsel(vorbelegt, "rauchwarnmelder_wartung");
    expect(neu.anteile).toBeUndefined();
    expect(neu.anteileHerkunft).toBeNull();
  });

  it("ein anderes Objekt: dessen Anteile derselben Kostenart, oder keine", () => {
    const anderesObjekt = { vorlagen: [{ kostenart_code: "wasser", anteile: abwasser }] };
    const p = { ...vorbelegt, ...mitAnteilsvorlage(anderesObjekt, vorbelegt, ohneVorbelegteAnteile(vorbelegt)) };
    expect(p.anteile).toEqual({ eg: "5", dg: "5" });
    const ohne = { ...vorbelegt, ...mitAnteilsvorlage({ vorlagen: [] }, vorbelegt, ohneVorbelegteAnteile(vorbelegt)) };
    expect(ohne.anteile).toBeUndefined();
  });

  it("von Hand geaenderte Anteile bleiben stehen", () => {
    /* So setzt die Maske ein Feld: `anteileHerkunft: null`. */
    const vonHand = { ...vorbelegt, anteile: { ...vorbelegt.anteile, eg: "2" }, anteileHerkunft: null };
    const neu = wechsel(vonHand, "abwasser");
    expect(neu.anteile).toEqual({ eg: "2", og2: "1390", dg: "927" });
    expect(neu.anteileHerkunft).toBeNull();
  });

  it("aus Entwurf oder gespeicherter Rechnung geladene Anteile (ohne Herkunft) bleiben", () => {
    const geladen: { anteile: Record<string, string>; anteileHerkunft?: Anteilsvorbelegung | null } = { anteile: { eg: "3" } };
    expect(ohneVorbelegteAnteile(geladen)).toEqual({});
  });

  it("die Maske: ein Feld setzt die Herkunft auf null, und alle drei Wege verwerfen vorbelegte", () => {
    expect(maske).toMatch(/anteile: \{ \.\.\.p\.anteile, \[e\.id\]: ev\.target\.value \},\s+anteileHerkunft: null,/);
    expect(maske).toContain("...ohneVorbelegteAnteile(p),");
    /* Seit #1192 ein Weg fuer Kostenartwahl und Kandidaten (`kostenartSetzen`). */
    expect(maske.match(/\.\.\.ohneVorbelegteAnteile\(p\),/g)).toHaveLength(1);
    expect(maske).toContain("return { ...pos, ...mitAnteilsvorlage(p, pos, ohneVorbelegteAnteile(pos)) };");
  });
});

describe("Umfuellen", () => {
  it("die Vorbelegung als Text je Einheit, auch die 0", () => {
    expect(anteileAusVorlage(ausAbrechnung)).toEqual({ eg: "0", og2: "1390", dg: "927" });
  });

  it("gespeicherte Anteile aus Liste (Entwurf) und Abbildung (Beleg)", () => {
    expect(anteileAlsText([{ einheit_id: "a", anteil: 3 }, { einheit_id: "b", anteil: null }])).toEqual({ a: "3", b: "" });
    expect(anteileAlsText({ a: 3, b: 2 })).toEqual({ a: "3", b: "2" });
    expect(anteileAlsText([])).toBeUndefined();
    expect(anteileAlsText({})).toBeUndefined();
    expect(anteileAlsText(undefined)).toBeUndefined();
  });

  it("fuers Bestaetigen nur ausgefuellte, ganze Zahlen; falsche werden genannt", () => {
    expect(anteileFuerEingabe({ eg: "0", og2: "1390", dg: " 927 ", leer: "" })).toEqual({
      anteile: { eg: 0, og2: 1390, dg: 927 }, falsch: [],
    });
    expect(anteileFuerEingabe({ a: "2,5", b: "-1", c: "3" })).toEqual({ anteile: { c: 3 }, falsch: ["2,5", "-1"] });
  });

  it("fuer den Entwurf jede Einheit mit Feld, leer oder falsch als null", () => {
    expect(anteileFuerEntwurf({ a: "3", b: "", c: "x" })).toEqual([
      { einheit_id: "a", anteil: 3 }, { einheit_id: "b", anteil: null }, { einheit_id: "c", anteil: null },
    ]);
  });

  /* `hatAnteil` ist seit Runde 5 der Pruefung entfernt: niemand rief es. Dass
     ein Anteil ueber 0 genuegt, prueft `belegOffen` weiter unten. */
});

describe("die Herkunft als Satz", () => {
  it("aus der Abrechnung mit Zeitraum", () => {
    expect(anteilHerkunftSatz(ausAbrechnung)).toBe("13,90 € / 9,27 € aus Ihrer Abrechnung 01.08.2024–31.07.2025. Sie können sie ändern."); // seit #1192 in Euro
  });
  it("noch nicht geprueft (ADR 0280)", () => {
    expect(anteilHerkunftSatz({ ...ausAbrechnung, noch_nicht_geprueft: true })).toContain(", noch nicht geprüft.");
  });
  it("vom Vermieter bei einer frueheren Rechnung", () => {
    expect(anteilHerkunftSatz({ ...ausAbrechnung, herkunft: "hand", gemerkt: true })).toBe("Anteile wie bei einer früheren Rechnung dieser Kostenart. Sie können sie ändern.");
  });
});

describe("in der Maske", () => {
  it("still vorbelegt, wenn die Zeile Direktzuordnung ohne Einheit wird", () => {
    /* Seit Runde 7 der Pruefung in components/anteile.ts, am Verhalten unten. */
    const p = { kostenart_code: "wasser", umlageschluessel: "", einheit_id: "" };
    expect(mitAnteilsvorlage(praxis, p, { umlageschluessel: "direktzuordnung" })).toEqual({
      umlageschluessel: "direktzuordnung", anteile: { eg: "0", og2: "1390", dg: "927" }, anteileHerkunft: ausAbrechnung,
    });
  });

  it("an jedem Weg zur Direktzuordnung: Praxis, Kostenart, Kandidat, Liste, Vorschlag", () => {
    /* Fuenf Aufrufe seit #1192 (Kostenart und Kandidat teilen `kostenartSetzen`);
       die Funktion selbst steht seit Runde 7 in anteile.ts. */
    expect(maske.match(/mitAnteilsvorlage\(/g)?.length).toBeGreaterThanOrEqual(5);
  });

  it("die Einheitenwahl kennt „mehrere Einheiten“, und eine Aenderung nimmt die Herkunft weg", () => {
    expect(maske).toContain("{ wert: MEHRERE_EINHEITEN, text: ANTEILE_TEXT.mehrere },");
    expect(maske).toContain("value={p.anteile ? MEHRERE_EINHEITEN : p.einheit_id}");
    expect(maske).toContain("anteileHerkunft: null,");
  });

  it("Garagen tragen keinen Anteil: kein Feld, und nichts geht mit", () => {
    expect(maske).toContain(".filter(({ e }) => mitAnteil.has(e.id))");
    expect(maske).toContain("const mitAnteil = anteilsEinheiten(einheiten);");
  });

  /* Pruefung, Runde 3, Befund 1: beim Wechsel auf „mehrere Einheiten“ ging
     eine gewaehlte Garage mit Anteil 1 mit, ohne Feld, und der Server lehnte
     ab (`anteil_an_garage`). */
  it("die bisher gewaehlte Einheit kommt nur mit, wenn sie ein Feld hat", () => {
    expect(maske).toContain('anteile: vorlage ? anteileAusVorlage(vorlage) : mitAnteil.has(p.einheit_id) ? { [p.einheit_id]: "1" } : {},');
  });

  it("nur angezeigte Einheiten gehen mit: ohne Garage, ohne Einheit eines anderen Objekts", () => {
    const angezeigt = anteilsEinheiten([
      { id: "eg", nutzungsart: "wohnen" }, { id: "dg", nutzungsart: "gewerbe" }, { id: "ga", nutzungsart: "garage" },
    ]);
    expect([...angezeigt]).toEqual(["eg", "dg"]);
    const texte = { eg: "3", dg: "2", ga: "1", fremd: "4" };
    expect(anteileFuerEingabe(texte, angezeigt)).toEqual({ anteile: { eg: 3, dg: 2 }, falsch: [] });
    expect(anteileFuerEntwurf(texte, angezeigt)).toEqual([{ einheit_id: "eg", anteil: 3 }, { einheit_id: "dg", anteil: 2 }]);
    /* Ein falscher Wert an einer versteckten Einheit haelt nichts an. */
    expect(anteileFuerEingabe({ eg: "3", ga: "x" }, angezeigt).falsch).toEqual([]);
  });

  it("geschickt als anteile_je_einheit, dann ohne einheit_id; ein falscher Anteil haelt vorher an", () => {
    expect(maske).toContain('einheit_id: p.umlageschluessel === "direktzuordnung" && !p.anteile ? p.einheit_id || null : null,');
    expect(maske).toContain('...(p.umlageschluessel === "direktzuordnung" && p.anteile ? { anteile_je_einheit: anteileFuerEingabe(p.anteile, mitAnteil).anteile } : {}),');
    expect(maske).toContain('...(p.umlageschluessel === "direktzuordnung" && p.anteile ? { anteile_je_einheit: anteileFuerEntwurf(p.anteile, mitAnteil) } : {}),');
    expect(maske).toContain("anteileFuerEingabe(p.anteile, mitAnteil).falsch");
    expect(maske).toContain("ist kein Anteil. Ein Anteil ist eine ganze Zahl, etwa 3.");
  });

  it("kein Betrag je Einheit: die Maske rechnet nicht", () => {
    const block = maske.slice(maske.indexOf("{p.anteile ? ("), maske.indexOf("})() : null}", maske.indexOf("{p.anteile ? (")));
    expect(block).not.toMatch(/betrag|cent|\/ /i);
  });
});

describe("noch offen", () => {
  const beleg = (p: Partial<Beleg["positionen"][number]>): Beleg => ({
    id: "b", erstellt_am: "", name: "R", original_dateiname: null, groesse_bytes: null, medientyp: null, status: "abgelegt",
    ocr_konfidenz: null, erklaerte_art: null, kostenbeleg: true, dokumentart: null, lesefehler: null, paket: null,
    objekt_id: "o", lieferant: "L", rechnungsnummer: null, rechnungsdatum: "2026-01-01", zahlungsdatum: null,
    bruttobetrag_cent: 2374, notiz: null, vom_nutzer_geprueft: true,
    positionen: [{
      id: "p", beleg_id: "b", kostenart_code: "hausmeister", betrag_cent: 2374, leistungszeitraum_von: "2026-01-01",
      leistungszeitraum_bis: "2026-12-31", umlageschluessel: "direktzuordnung", einheit_id: null, klaerung_antwort: "",
      betraege_je_einheit: {}, ...p,
    }],
  } as Beleg);

  it("mit einem Anteil ueber 0 ist keine Einheit mehr zu nennen", () => {
    expect(belegOffen(beleg({ anteile_je_einheit: { og2: 1390, dg: 927 } }))).not.toContain("Position 1: Einheit nennen");
  });
  it("ohne Einheit und ohne Anteil weiter", () => {
    expect(belegOffen(beleg({}))).toContain("Position 1: Einheit nennen");
    expect(belegOffen(beleg({ anteile_je_einheit: { eg: 0 } }))).toContain("Position 1: Einheit nennen");
  });
});
