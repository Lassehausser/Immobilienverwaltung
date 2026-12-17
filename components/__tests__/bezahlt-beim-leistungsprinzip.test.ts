import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { bezahltZeileSichtbar } from "../bezahlt-zeile";

/* ===========================================================================
   Issue #1034, Notiz 17 des Laufs vom 2026-10-12: Beim Leistungsprinzip
   fragt die Rechnung nicht mehr "Bezahlt im Abrechnungsjahr". Abrechnung und
   Finanzen lesen die Zahlung dann nicht (lib/server/abrechnung.ts nur bei
   `=== 'abfluss'`, lib/server/finanzen.ts bei `!== 'leistung'`). Bei noch
   offenem Prinzip (ADR 0353) ordnen die Finanzen nach der Zahlung zu; dort
   und ohne Objekt bleibt die Frage.
   =========================================================================== */

const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Bezahlt im Abrechnungsjahr beim Leistungsprinzip (#1034)", () => {
  it("haengt am ausdruecklichen Leistungsprinzip, nicht an \"nicht Abfluss\"", () => {
    expect(q).toContain('const leistung = objekt?.abrechnungsprinzip === "leistung";');
  });

  it("das Formular fragt die Regel, mit dem Mangel an \"bezahlt\"", () => {
    /* Seit ADR 0355 (#1081) mit der Antwort des Servers, ob gefragt wird. */
    expect(q).toContain('...(!bezahltZeileSichtbar({ leistung, bruttoCent, fehlerAmFeld: bezahltOffen, gestellt }) ? [] : [{');
  });

  it("der Mangel haelt die Zeile ueber das Speichern hinweg offen, erst der Erfolg schliesst sie", () => {
    /* `speichern()` leert die Maengel beim Klick; die Zeile haengt deshalb
       an einem eigenen Zustand. */
    expect(q).toContain('if ((orte.amFeld["bezahlt"] ?? []).length > 0) setBezahltOffen(true);');
    /* Seit ADR 0359 nach dem Weg des Servers (`gespeichertSatzNach`). */
    const erfolg = q.indexOf("setGespeichertSatz(satz);");
    expect(erfolg).toBeGreaterThan(-1);
    expect(q.indexOf("setBezahltOffen(false);", erfolg)).toBeGreaterThan(erfolg);
    expect(q.match(/setBezahltOffen\(false\)/g)?.length).toBe(1);
  });

  it("entfaellt auch in der Uebersicht der geprueften Rechnung", () => {
    expect(q).toContain('...(b.bruttobetrag_cent === 0 || o?.abrechnungsprinzip === "leistung" ? [] : [{');
  });

  it("der Info-Text behauptet ohne Prinzip kein Leistungsprinzip mehr", () => {
    expect(q).not.toContain("Dieses Objekt rechnet nach dem Leistungsprinzip ab");
    /* Seit ADR 0355 genuegt der Monat; die Saetze stehen in zahlungsfrage.ts. */
    expect(q).toContain("info={abfluss ? ZAHLUNGSFRAGE_TEXT.datumInfoAbfluss : ZAHLUNGSFRAGE_TEXT.datumInfo}");
  });

  it("eine gespeicherte Angabe geht beim Speichern weiter mit", () => {
    /* Das Ausblenden leert nichts: die Eingabe nimmt weiter Monat und Datum.
       Seit ADR 0355 der Monat ohne Jahr (#1081): ein mitgeschicktes Jahr
       leerte beim Server den Monat. */
    expect(q).toContain("bezahlt_im_monat: bezahltMonatFuerEingabe(),");
    expect(q).not.toMatch(/bezahlt_im_jahr: bezahlt/);
    expect(q).toContain("zahlungsdatum: bruttoCent === 0 ? null : zahlungsdatum || null,");
  });
});

describe("bezahltZeileSichtbar", () => {
  it("beim Abflussprinzip und bei offenem Prinzip steht die Zeile da", () => {
    expect(bezahltZeileSichtbar({ leistung: false, bruttoCent: 12000, fehlerAmFeld: false })).toBe(true);
    expect(bezahltZeileSichtbar({ leistung: false, bruttoCent: null, fehlerAmFeld: false })).toBe(true);
  });

  it("beim Leistungsprinzip ohne Mangel nicht", () => {
    expect(bezahltZeileSichtbar({ leistung: true, bruttoCent: 12000, fehlerAmFeld: false })).toBe(false);
  });

  it("beim Leistungsprinzip mit Mangel an Jahr oder Datum doch, damit er sich beheben laesst", () => {
    /* Fall aus der Pruefung: Haken gesetzt, Jahr 2026, Datum 16.04.2026,
       danach ein Objekt mit Leistungsprinzip und Beginn 01.08. gewaehlt. Der
       Server meldet, das Datum liege im Abrechnungsjahr 2025. */
    expect(bezahltZeileSichtbar({ leistung: true, bruttoCent: 12000, fehlerAmFeld: true })).toBe(true);
  });

  it("bei 0,00 € nie, auch nicht mit Mangel: dann geht weder Jahr noch Datum mit", () => {
    expect(bezahltZeileSichtbar({ leistung: false, bruttoCent: 0, fehlerAmFeld: false })).toBe(false);
    expect(bezahltZeileSichtbar({ leistung: true, bruttoCent: 0, fehlerAmFeld: true })).toBe(false);
  });

  it("noch offenes Prinzip (null, ADR 0353) und kein Objekt: die Zeile steht da", () => {
    /* Dieselbe Bedingung wie `leistung` in der Maske. */
    const istLeistung = (o: { abrechnungsprinzip: "abfluss" | "leistung" | null } | null) =>
      o?.abrechnungsprinzip === "leistung";
    for (const o of [{ abrechnungsprinzip: null }, null]) {
      expect(bezahltZeileSichtbar({ leistung: istLeistung(o), bruttoCent: 12000, fehlerAmFeld: false })).toBe(true);
    }
    expect(q).toContain('const leistung = objekt?.abrechnungsprinzip === "leistung";');
  });
});
