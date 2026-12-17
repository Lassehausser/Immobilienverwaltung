import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  alsEingabe,
  ausBestand,
  ausVertrag,
  neuesMv,
  PERSONENZAHL_FEHLT,
  personenzahlFehlt,
  stehtZu,
  unsicherSatz,
  vorauszahlungOeffnen,
  LESEDATEN_FEHLEN,
  type MvForm,
} from "@/components/mietverhaeltnisse-erfassung";
import { unsichereAngaben } from "@/components/leseguete";
import { objekteUndOffeneLaden } from "@/app/(anwendung)/start/frisch-laden";
import type { Feldabgleich, Feldabgleichzeile, Objekt, OffenePunkteJeObjekt } from "@/app/anbindung";

/* ===========================================================================
   ADR 0328, Punkte 3 bis 5 (#943, Notizen 23, 24, 28):
   - Mietverhaeltnisse aus uebernommenen Vertraegen stehen im Schritt Mieter
     zugeklappt mit gruenem Haken; offen nur von Hand angelegte oder solche,
     denen eine Pflichtangabe fehlt.
   - Die fehlende Personenzahl haelt keine Karte offen. Bis zum 2026-10-12
     stand sie als Verweis „Personenzahl eintragen“ da; seit ADR 0338 fragt
     die Einrichtung nicht nach ihr (Issue #915).
   - Die Zentrale holt nach dem Ergaenzen auch die offenen Punkte neu.
   Namen sind erfunden.
   =========================================================================== */

const q = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");
const start = readFileSync(new URL("../../app/(anwendung)/start/page.tsx", import.meta.url), "utf8");

function objekt(mv: Record<string, unknown> = {}): Objekt {
  return {
    id: "o1",
    einheiten: [{
      id: "e1", wird_vermietet: true, nutzungsart: "wohnen",
      mietverhaeltnisse: [{
        id: "m1", einheit_id: "e1", beleg_id: "b1", beginn: "2015-04-01", ende: null,
        hauptmieter: { vorname: "Erika", nachname: "Beispiel", iban: null, email: null, telefon: null },
        mieter: [], kaltmiete_cent: 50000,
        kaltmieten: [{ id: "k1", gueltig_ab: "2015-04-01", betrag_cent: 50000 }],
        mietsachen: [], kaution_cent: 0,
        vorauszahlungen: [], personenzahlen: [],
        ...mv,
      }],
    }],
  } as unknown as Objekt;
}

const leer = { aufgeklappt: new Set<string>(), angefasst: new Set<string>(), gesucht: false };
const ersteKarte = (o: Objekt): MvForm => ausBestand(o)["e1"][0];

describe("Zugeklappt mit Haken (ADR 0328, Punkt 3)", () => {
  it("ein Mietverhaeltnis aus einem Vertrag steht zu, auch ohne Personenzahl und Vorauszahlung", () => {
    const m = ersteKarte(objekt());
    expect(ausVertrag(m)).toBe(true);
    expect(personenzahlFehlt(m)).toBe(true);
    expect(stehtZu(m, leer)).toBe(true);
  });
  it("ein Hinweis haelt es nicht offen, etwa eine hohe Kaution", () => {
    const m = ersteKarte(objekt({ kaution_cent: 500000 }));
    expect(stehtZu(m, leer)).toBe(true);
  });
  it("ein von Hand angelegtes steht offen, auch gespeichert", () => {
    expect(stehtZu(ersteKarte(objekt({ beleg_id: null })), leer)).toBe(false);
    expect(stehtZu({ ...neuesMv(), vorname: "Max", nachname: "Beispiel", beginn: "2020-01-01" }, leer)).toBe(false);
  });
  it("fehlt eine Pflichtangabe, steht es offen", () => {
    const ohneName = ersteKarte(objekt({ hauptmieter: { vorname: "", nachname: "Beispiel", iban: null, email: null, telefon: null } }));
    expect(stehtZu(ohneName, leer)).toBe(false);
    expect(stehtZu(ersteKarte(objekt({ beginn: "" })), leer)).toBe(false);
  });
  it("aufgeklappt, angefasst oder aus der Lueckenliste: offen", () => {
    const m = ersteKarte(objekt());
    expect(stehtZu(m, { ...leer, aufgeklappt: new Set(["m1"]) })).toBe(false);
    expect(stehtZu(m, { ...leer, angefasst: new Set(["m1"]) })).toBe(false);
    expect(stehtZu(m, { ...leer, gesucht: true })).toBe(false);
  });
  it("die Seite nutzt die Regel, nur in der Einrichtung, und zeigt den Haken", () => {
    expect(q).toContain("const zu = !uebersicht && stehtZu(m, { aufgeklappt, angefasst, gesucht: gesuchtesFeld !== null, unsicher });");
    expect(q).toMatch(/\{zu \? \(\s*<span className="self-center inline-flex text-green">\s*<IconHaken/);
  });
  it("„Entfernen“ an einer zugeklappten Karte wirkt nur ueber den Streifen aus #946", () => {
    const kopf = q.indexOf("bestehend.has(m.schluessel)\n                            ? setZuEntfernen(");
    const zuweig = q.indexOf("{zu ? (\n                      <>");
    const streifen = q.indexOf("{!uebersicht && entfernenWartet ? (");
    const speichern = q.indexOf("{/* Speichern je Mietverhältnis, nur in der Anwendung. */}");
    /* Der Knopf steht im Kopf, vor der Weiche zu/offen; der Streifen danach,
       ausserhalb der Weiche - er erscheint also auch an einer zugeklappten. */
    expect(kopf).toBeGreaterThan(0);
    expect(kopf).toBeLessThan(zuweig);
    expect(streifen).toBeGreaterThan(zuweig);
    expect(streifen).toBeLessThan(speichern);
  });
});

describe("Unsicher oder nicht bestaetigt (ADR 0328, Punkte 6 und 7)", () => {
  const zeile = (feld: string, sicherheit = 0.99): Feldabgleichzeile => ({
    id: feld, extraktion_id: "x", bogen: "mietvertrag", feld, gelesen: "w", vorgeschlagen: "w", eingegeben: "w",
    ausgang: "bestaetigt", sicherheit, verankert: true, fundstelle: null,
  }) as Feldabgleichzeile;
  const abgleich = (zeilen: Feldabgleichzeile[]) => ({ ok: true, beleg_id: "b1", zeilen }) as Feldabgleich;
  const klar = ["mieter_vorname", "mieter_nachname", "beginn"].map((f) => zeile(f));

  it("klar gelesen: nichts haelt die Karte offen, auch nicht eine schwache Vorauszahlung", () => {
    const m = ersteKarte(objekt());
    const u = unsichereAngaben(m, abgleich([...klar, zeile("vorauszahlung_betriebskosten_cent", 0.2)]));
    expect(u).toEqual([]);
    expect(stehtZu(m, { ...leer, unsicher: u })).toBe(true);
  });
  it("auf dem Pruefbildschirm bestaetigt, auch schwach gelesen: erledigt, die Karte steht zu (Punkt 7)", () => {
    const m = ersteKarte(objekt());
    const u = unsichereAngaben(m, abgleich([zeile("mieter_vorname"), zeile("mieter_nachname"), zeile("beginn", 0.2)]));
    expect(u).toEqual([]);
    expect(stehtZu(m, { ...leer, unsicher: u })).toBe(true);
  });
  it("fehlt die Abgleichzeile zum Beginn, haelt genau diese Karte offen und wird genannt", () => {
    const m = ersteKarte(objekt());
    const u = unsichereAngaben(m, abgleich([zeile("mieter_vorname"), zeile("mieter_nachname")]));
    expect(u).toEqual(["Beginn"]);
    expect(stehtZu(m, { ...leer, unsicher: u })).toBe(false);
    expect(unsicherSatz(u)).toBe("Noch nicht bestätigt: Beginn. Vergleichen Sie die Angabe mit dem Vertrag.");
  });
  it("ohne Abgleich (nicht geladen oder fehlend) ist die Herkunft unbekannt: offen", () => {
    const m = ersteKarte(objekt());
    expect(unsichereAngaben(m, null)).toEqual(["Vorname", "Nachname", "Beginn"]);
  });
  it("selbst geaendert gilt als erledigt; fehlt der Abgleich, ein neutraler Satz (Durchsicht 2, D)", () => {
    expect(q).toContain("bestehend.has(m.schluessel) && !angefasst.has(m.schluessel);");
    expect(q).toContain("const lesedatenFehlen = pruefbar && m.beleg_id !== null && !abgleiche.has(m.beleg_id);");
    expect(q).toContain("{lesedatenFehlen ? LESEDATEN_FEHLEN : unsicherSatz(unsicher)}");
    expect(LESEDATEN_FEHLEN).toContain("Die Lesedaten ließen sich nicht laden.");
  });
  it("die Seite zeigt den Satz und stellt die Karten erst mit den Abgleichen auf", () => {
    expect(q).toContain("const bereit = objekte !== null && (uebersicht || abgleicheDa);");
    expect(q).toContain("{(bereit ? objekte : []).map((o, oi) => (");
  });
});

describe("Vorauszahlung im zugeklappten Eintrag (ADR 0328, Punkt 3)", () => {
  it("der Verweis oeffnet die Karte und nennt das Feld, ohne „Weitere Angaben“", () => {
    const m = ersteKarte(objekt());
    const r = vorauszahlungOeffnen(m, new Set());
    expect(r.aufgeklappt.has("m1")).toBe(true);
    expect(r.neueStufe).toBeNull();
    expect(r.feld).toBe("vorauszahlung-m1");
  });
  it("ohne Stufe kommt eine leere dazu, die nicht mitgeht", () => {
    const m = { ...ersteKarte(objekt()), vorauszahlungen: [] };
    const r = vorauszahlungOeffnen(m, new Set());
    expect(r.neueStufe?.a).toBe("");
    expect(alsEingabe({ ...m, vorauszahlungen: [r.neueStufe!] }).vorauszahlungen).toEqual([]);
  });
  it("steht im zugeklappten Eintrag, wenn sie fehlt, und setzt den Sprung", () => {
    expect(q).toMatch(/vorauszahlungFehlt\(m\) \? \(\s*<Textknopf onClick=\{\(\) => vorauszahlungEintragen\(e\.id, m\)\}[^>]*>\s*Vorauszahlung eintragen/);
    expect(q).toContain("name={si === 0 ? `vorauszahlung-${m.schluessel}` : undefined}");
    expect(q).toMatch(/function vorauszahlungEintragen[\s\S]*?springziel\.current = r\.feld;/);
  });
});

describe("Personenzahl (ADR 0328, Punkt 4)", () => {
  it("ohne Stufe steht ein leeres Feld da, das beim Speichern nicht mitgeht", () => {
    const m = ersteKarte(objekt());
    expect(m.personenzahlen).toHaveLength(1);
    expect(m.personenzahlen[0].a).toBe("");
    expect(alsEingabe(m).personenzahlen).toEqual([]);
    expect(m.id).toBe("m1");
  });
  it("eine gespeicherte Stufe bleibt, wie sie ist", () => {
    const m = ersteKarte(objekt({ personenzahlen: [{ id: "p1", gueltig_ab: "2015-04-01", personen_hundertstel: 200 }] }));
    expect(m.personenzahlen.map((s) => s.a)).toEqual(["2"]);
    expect(personenzahlFehlt(m)).toBe(false);
  });
  /* Seit ADR 0338 (Issue #915): in der Einrichtung weder Feld noch Verweis
     noch Hinweis. In der Anwendung bleiben Feld und Hinweis. */
  it("in der Einrichtung kein Verweis „Personenzahl eintragen“ und kein Hinweis", () => {
    expect(q).not.toContain("Personenzahl eintragen\n");
    expect(q).not.toContain("personenzahlEintragen(");
    expect(q).toContain("if (mitPersonen && personenzahlFehlt(m)) raus.push(PERSONENZAHL_FEHLT);");
    expect(q).toContain('plausibilitaet(m, e.nutzungsart, umfang !== "einrichtung" && e.nutzungsart !== "garage")');
  });
  it("das Feld steht nur noch einmal da, im Formular der Anwendung", () => {
    expect(q.split("name={`personen-${s.schluessel}`}").length - 1).toBe(1);
  });
  it("der Hinweistext bleibt derselbe", () => {
    expect(PERSONENZAHL_FEHLT).toContain("Die Personenzahl fehlt.");
  });
});

describe("Zentrale (ADR 0328, Punkt 5)", () => {
  const objekte = [{ id: "o1" }] as unknown as Objekt[];
  const offene = [{ objekt_id: "o1" }] as unknown as OffenePunkteJeObjekt[];

  it("holt Objekte und offene Punkte", async () => {
    const r = await objekteUndOffeneLaden({
      objekteLaden: async () => objekte,
      offenePunkteLesen: async () => offene,
    });
    expect(r).toEqual({ objekte, offene });
  });
  it("faellt die Abfrage der offenen Punkte aus, bleibt der alte Stand (undefined)", async () => {
    const r = await objekteUndOffeneLaden({
      objekteLaden: async () => objekte,
      offenePunkteLesen: async () => { throw new Error("weg"); },
    });
    expect(r.offene).toBeUndefined();
    expect(r.objekte).toBe(objekte);
  });
  it("alle drei Ergaenzungskarten laden ueber diesen Weg neu", () => {
    expect(start.match(/const frisch = await neuLaden\(\);/g)?.length).toBe(3);
    expect(start).not.toMatch(/const frisch = await api\(\)\.objekteLaden\(\);/);
    expect(start).toContain("if (op !== undefined) setOffene(op);");
  });
  it("die offenen Punkte gelten erst, wenn die Karten zu sind (sonst ginge ihre Meldung verloren)", () => {
    expect(start).toContain("if (op !== undefined) offeneNachher.current = op;");
    const lade = start.slice(start.indexOf("async function neuLaden()"), start.indexOf("function kartenZu()"));
    expect(lade).not.toContain("setOffene(");
    expect(start.match(/kartenZu\(\); \}\}/g)?.length).toBe(3);
  });
});
