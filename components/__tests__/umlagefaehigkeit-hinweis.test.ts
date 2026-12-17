import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { serverhindernisText } from "../../app/texte/serverhindernisse";

/* ===========================================================================
   Issue #670 (ADR 0288): ein Hinweis an jeder Zeile mit Pruefhinweis, und
   zwei Auswege, wenn eine nie umlagefaehige Kostenart verteilt wird.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Pruefhinweis an der Zeile", () => {
  const tabelle = lies("../positionstabelle.tsx");
  it("Lasses Frage, auf Klick der Satz aus dem Katalog", () => {
    expect(tabelle).toContain("{p.pruefhinweis ? <Pruefhinweis hinweis={p.pruefhinweis} /> : null}");
    expect(tabelle).toContain("Sind alle Anteile dieser Kostenposition umlagefähig?");
  });
  it("nennt keinen Pruefstand im Nutzertext (#1725)", () => {
    expect(tabelle).not.toContain("nicht anwaltlich geprüft");
  });
});

describe("Nie umlagefaehig und trotzdem verteilt", () => {
  const wege = lies("../hinderniswege.tsx");
  it("hat einen Satz und zwei Auswege", () => {
    const satz = serverhindernisText({ art: "nicht_umlagefaehig_verteilt", position: "p1", beleg: "b1", lieferant: "Firma Bau", kostenart_code: "instandhaltung", schluessel: "wohnflaeche" });
    expect(satz).toContain("Firma Bau");
    expect(wege).toContain('case "nicht_umlagefaehig_verteilt":');
    expect(wege).toContain("api().abrechnungPositionAendern(abrechnungId, h.position, { umlagefaehig: false })");
    expect(wege).toContain("api().umlageBestaetigen(h.position)");
  });
  it("die Bestaetigung geht ohne Rumpf an den Server", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain('ruf<Umlagebestaetigt>(pfad(ZUGANG.umlageBestaetigen, { id: positionId }), { methode: "POST" })');
  });
});
