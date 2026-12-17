import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { lohnlage, messdienstlohnAusBeleg, messdienstlohnKlar, type Lohnzeile } from "../lohnkosten-der-rechnung";
import { rechnungsstelle } from "../rechnungsmaske";
import type { LohnkostenDesMessdienstesEntwurf } from "@/lib/vertrag";

/* ===========================================================================
   #1193: Lohnkosten einmal je Rechnung. #1172: Lohnkosten des Messdienstes.
   Die Regel steht im Kern (`lohnkostenDerRechnung`); hier wird geprueft, dass
   die Maske die richtige Form waehlt und schickt, was der Server erwartet.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

/* Der Hausmeister aus dem Issue: neun Einsaetze zu je 95,20 €, Lohn 71,40 €. */
const hausmeister = (lohn = ""): Lohnzeile[] =>
  Array.from({ length: 9 }, (_, i) => ({ schluessel: `z${i}`, kostenart_code: "hauswart", betrag_cent: 9520, lohnkosten: lohn }));

describe("#1193: Lohnkosten der Rechnung", () => {
  it("ohne Kostenart mit ueblichem Lohn und ohne Wert: kein Feld", () => {
    expect(lohnlage([{ schluessel: "a", kostenart_code: "grundsteuer", betrag_cent: 1000, lohnkosten: "" }], null)).toEqual({ art: "keine" });
  });

  it("eine Kostenart, unberuehrt: die Summe der Positionen steht im Feld, und nichts Eigenes geht mit", () => {
    const l = lohnlage(hausmeister("71,40"), null);
    expect(l).toMatchObject({ art: "rechnung", text: "642,60", fehler: null, gesendet: undefined });
  });

  it("eine Kostenart, eingetragen: der Kern verteilt im Verhaeltnis der Betraege, und der Betrag geht mit", () => {
    const l = lohnlage(hausmeister(), "642,60");
    if (l.art !== "rechnung") throw new Error(l.art);
    expect(l.gesendet).toBe(64260);
    expect(Object.values(l.jePosition ?? {})).toEqual(Array(9).fill(7140));
  });

  it("geleert heisst keine Lohnkosten: 0, nicht weggelassen", () => {
    const l = lohnlage(hausmeister("71,40"), "");
    if (l.art !== "rechnung") throw new Error(l.art);
    expect(l.gesendet).toBe(0);
    expect(Object.values(l.jePosition ?? {})).toEqual(Array(9).fill(null));
  });

  it("hoeher als die Positionen: der Satz aus dem Katalog am Feld", () => {
    const l = lohnlage([{ schluessel: "a", kostenart_code: "hauswart", betrag_cent: 9520, lohnkosten: "" }], "100,00");
    expect(l).toMatchObject({ art: "rechnung", fehler: "Die Lohnkosten von 100,00 EUR sind höher als die Summe der Positionen.", jePosition: null });
  });

  it("kein Betrag: der Fehler am Feld, nichts geht mit", () => {
    expect(lohnlage(hausmeister(), "abc")).toMatchObject({ art: "rechnung", fehler: "Kein Betrag in Euro.", gesendet: undefined });
  });

  it("verschiedene Kostenarten: je Position, im Kopf die Summe zum Lesen", () => {
    const l = lohnlage([
      { schluessel: "a", kostenart_code: "gartenpflege", betrag_cent: 18000, lohnkosten: "80,00" },
      { schluessel: "b", kostenart_code: "strassenreinigung", betrag_cent: 13000, lohnkosten: "40,00" },
    ], null);
    expect(l).toEqual({ art: "je_position", summeCent: 12000 });
  });

  it("die Maske schickt die Lohnangaben beim Bestaetigen und im Entwurf, je Position aus dem Kern", () => {
    expect(maske).toContain("lohnkosten_cent: lohnFuer(p),\n        })),\n      ...lohnangaben,");
    expect(maske).toContain("lohnkosten_cent: lohnFuer(p),\n      })),\n      ...lohnangaben,");
    expect(maske).toContain('lage.art === "rechnung" && lage.gesendet !== undefined ? { lohnkosten_rechnung_cent: lage.gesendet } : {}');
  });

  it("ein Mangel des Servers steht am Feld der Rechnung und an der Position", () => {
    expect(rechnungsstelle(["lohnkosten_rechnung_cent"], ["a"], false)).toBe("lohnkosten_rechnung");
    expect(rechnungsstelle(["position", 2, "lohnkosten_cent"], ["a", "b"], false)).toBe("b.lohnkosten");
  });

  it("kein Betrag im Feld haelt das Speichern an, statt alte Werte je Position zu schicken", () => {
    expect(maske).toContain('if (lage.art === "rechnung" && lage.fehler && lage.gesendet === undefined) {');
  });

  it("eine Zeile ohne Kostenart zaehlt nicht, wie beim Senden", () => {
    expect(maske).toContain('lohnlage(positionen.filter((p) => p.kostenart_code !== "").map((p) => ({');
  });

  it("der Hinweis „wie Umsatzsteuer“ nach dem Speichern wird gezeigt", () => {
    expect(maske).toContain("setLohnHinweis(gespeichert.lohnkosten_hinweis?.satz ?? null);");
  });
});

const eintrag = (teil: Partial<LohnkostenDesMessdienstesEntwurf> = {}): LohnkostenDesMessdienstesEntwurf => ({
  einheit_id: "e1", bezeichnung: "Kaminreinigung", art: "handwerk", gesamt_cent: 15550, lohnkosten_cent: 15550, anteil_cent: 1907,
  nutzung_von: "2025-01-01", nutzung_bis: "2025-12-31", quellen: { lesung: "l1", zeilen: ["lohnkosten35a.1"] }, lesezustand: "klar", ...teil,
});

describe("#1172: Lohnkosten des Messdienstes", () => {
  it("klar nur klar gelesen und mit Einheit und Art", () => {
    expect(messdienstlohnKlar(eintrag())).toBe(true);
    expect(messdienstlohnKlar(eintrag({ einheit_id: null }))).toBe(false);
    expect(messdienstlohnKlar(eintrag({ art: null }))).toBe(false);
    expect(messdienstlohnKlar(eintrag({ lesezustand: "schwach" }))).toBe(false);
  });

  it("die uebernommene Form wird zur Zeile des Formulars, die Quellen bleiben", () => {
    const [z] = messdienstlohnAusBeleg([{ einheit_id: "e1", bezeichnung: "Wartung Heizung", art: "haushaltsnah", anteil_cent: 3001, quellen: { lesung: "l1", zeilen: ["lohnkosten35a.2"] } }]);
    expect(z).toMatchObject({ einheit_id: "e1", gesamt_cent: null, lohnkosten_cent: null, anteil_cent: 3001, quellen: { lesung: "l1", zeilen: ["lohnkosten35a.2"] } });
  });

  it("ein Mangel `lohnkosten_messdienst.N.feld` steht an der Zeile N", () => {
    expect(rechnungsstelle(["lohnkosten_messdienst", 2, "art"], ["a"], false)).toBe("messdienstlohn.2");
    expect(rechnungsstelle(["lohnkosten_messdienst"], ["a"], false)).toBe("messdienstlohn");
  });

  it("die Liste geht ganz mit, sobald sie bekannt ist, und kommt aus Entwurf, Vorbelegung und Beleg", () => {
    expect(maske).toContain("...(messdienstlohn && bruttoCent !== 0 ? { lohnkosten_messdienst: messdienstlohn } : {}),");
    expect(maske).toContain("if (e.lohnkosten_messdienst !== undefined) setMessdienstlohn(e.lohnkosten_messdienst);");
    expect(maske).toContain("if (v.entwurf.lohnkosten_messdienst !== undefined) setMessdienstlohn(v.entwurf.lohnkosten_messdienst);");
    expect(maske).toContain("setMessdienstlohn(b.lohnkosten_messdienst ? messdienstlohnAusBeleg(b.lohnkosten_messdienst) : null);");
  });
});
