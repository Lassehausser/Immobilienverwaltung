import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { beiKostenartwechsel } from "../kostenart-wechsel";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Runde 6, Befund 1: Wechselte die
   Kostenart einer Zeile, blieb der Vorschlag „nicht umlegen“ (ADR 0360)
   stehen. Er stand dann mit seinem Knopf unter einer anderen Kostenart mit
   Rueckfrage, etwa „Gesammelte Versicherungen“. Jetzt setzt jeder Wechsel
   ihn auf null, ueber die Kostenartwahl wie ueber einen Kandidaten.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

const vorschlag = {
  messdienst_beleg_id: "m1", hausgeld_gesamt_cent: 97647, messdienst_cent: 97647, posten: [],
  kennung: "nicht_umlegen_wie_messdienst" as const, werte: { betrag: "976,47 €", posten: null }, satz: "Nicht umlegen.",
};
const zeile = {
  kostenart_code: "abrechnungsdienst", klaerung_antwort: "nicht_umlagefaehig", warum: "unklar", kandidaten: ["a"],
  nichtUmlegen: vorschlag, betrag: "976,47",
};

describe("beiKostenartwechsel", () => {
  it("nimmt den Vorschlag „nicht umlegen“ weg, mit Antwort, Satz und Kandidaten", () => {
    const neu = { ...zeile, ...beiKostenartwechsel("versicherung_gesamt") };
    expect(neu.nichtUmlegen).toBeNull();
    expect(neu.kostenart_code).toBe("versicherung_gesamt");
    expect(neu.klaerung_antwort).toBe("");
    expect(neu.warum).toBeNull();
    expect(neu.kandidaten).toEqual([]);
    /* Was nicht zur Kostenart gehoert, bleibt. */
    expect(neu.betrag).toBe("976,47");
  });

  it("auch eine geleerte Kostenart nimmt ihn weg", () => {
    expect({ ...zeile, ...beiKostenartwechsel("") }.nichtUmlegen).toBeNull();
  });
});

describe("in der Maske", () => {
  it("beide Wege nehmen es: die Kostenartwahl und die Knoepfe unter „Infrage kommen“", () => {
    /* Seit #1192 gehen beide Wege durch `kostenartGewaehlt` und
       `kostenartSetzen`, das `beiKostenartwechsel` einmal ruft. */
    expect(maske).toContain("...beiKostenartwechsel(code),");
    expect(maske).toContain("onClick={() => kostenartGewaehlt(p, i, c)}");
    expect(maske).toContain("kostenartGewaehlt(p, i, codes[0] ?? \"\");");
  });
});
