import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gestelltVomServer, type Zahlungsfrage } from "../zahlungsfrage";
import { bezahltZeileSichtbar } from "../bezahlt-zeile";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Runde 3, Befund 2: Stand am Server
   0,00 €, fragte er nicht (`gestellt: false`), und die Zeile „Bezahlt“ blieb
   weg, auch wenn im Formular schon ein Betrag stand. `gestellt` gilt jetzt
   nur fuer denselben Gesamtbetrag und dasselbe Objekt; sonst gilt die Regel
   der Maske.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const frage = (gestellt: boolean): Zahlungsfrage => ({
  gestellt, monat: null, grenzmonat: false, eingeordnet_nach: null, zeitraum: null, objekt_id: "haus", monate: [],
});
const sichtbar = (bruttoCent: number | null, gespeicherterBrutto: number | null, g: boolean) =>
  bezahltZeileSichtbar({
    leistung: false, bruttoCent, fehlerAmFeld: false,
    gestellt: gestelltVomServer({ frage: frage(g), objektId: "haus", bruttoCent, gespeicherterBrutto }),
  });

describe("gestelltVomServer", () => {
  it("gespeichert 0,00 €, im Formular ein Betrag: die Regel der Maske, die Zeile steht da", () => {
    expect(gestelltVomServer({ frage: frage(false), objektId: "haus", bruttoCent: 2374, gespeicherterBrutto: 0 })).toBeNull();
    expect(sichtbar(2374, 0, false)).toBe(true);
  });

  it("Unterlage gegen Kostenbeleg: eine Unterlage ueber 0,00 € ist am Server kein Kostenbeleg, mit Betrag im Formular gilt die Maske", () => {
    /* Der Server fragt bei einem Dokument ohne Kosten nicht; das kommt als
       `gestellt: false`, wie bei 0,00 €. */
    expect(sichtbar(1500, 0, false)).toBe(true);
    expect(sichtbar(0, 0, false)).toBe(false);
  });

  it("derselbe Betrag: die Antwort des Servers gilt, auch ein Nein", () => {
    expect(gestelltVomServer({ frage: frage(false), objektId: "haus", bruttoCent: 2374, gespeicherterBrutto: 2374 })).toBe(false);
    expect(sichtbar(2374, 2374, false)).toBe(false);
    expect(sichtbar(2374, 2374, true)).toBe(true);
  });

  it("im Formular 0,00 €, am Server ein Betrag: keine Zeile, nach der Regel der Maske", () => {
    expect(gestelltVomServer({ frage: frage(true), objektId: "haus", bruttoCent: 0, gespeicherterBrutto: 2374 })).toBeNull();
    expect(sichtbar(0, 2374, true)).toBe(false);
  });

  it("ein anderes Objekt oder keine Frage: null", () => {
    expect(gestelltVomServer({ frage: frage(true), objektId: "anderes", bruttoCent: 1, gespeicherterBrutto: 1 })).toBeNull();
    expect(gestelltVomServer({ frage: undefined, objektId: "haus", bruttoCent: 1, gespeicherterBrutto: 1 })).toBeNull();
  });

  it("die Maske vergleicht mit dem gespeicherten Betrag des Belegs", () => {
    expect(maske).toContain("const gestellt = gestelltVomServer({ frage: zahlungsfrage, objektId, bruttoCent, gespeicherterBrutto: beleg?.bruttobetrag_cent ?? null });");
  });
});
