import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { hindernisSchluessel, mieterKopf } from "@/components/hinderniswege";
import type { Serverhindernis } from "@/lib/vertrag";

/* ===========================================================================
   Issue #1040, der Teil der Anzeige, der nicht auf den Server wartet
   (Testlauf Abrechnung 2026-10-12, Lasse am 2026-10-13, Fragen 23 und 24).

   - Die Fragen in `Hinderniswege` tragen einen Schluessel je Punkt statt des
     Index: sonst erbte nach "Speichern" die naechste Frage Feld und Betrag
     der vorigen (Notiz 30, D5).
   - Ueber jeder Frage "vollstaendig gezahlt?" steht zuerst der Mieter.
   - Im Schritt Pruefen gibt es kein "Stimmt" je Mietverhaeltnis mehr.
   - Der Abschluss zeigt weder "Mietverhaeltnisse nicht bestaetigt" noch die
     Hinweise der Abrechnung.
   - Schritt Kosten sagt nichts, wenn kein Schluessel durchzusehen ist.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const lauf = "../../app/(anwendung)/abrechnungen/[id]/(lauf)/";

const gezahlt = (mv: string): Serverhindernis => ({ art: "vorauszahlung_geleistet_offen", mietverhaeltnis: mv });

describe("Schluessel der Punkte", () => {
  it("bleibt fuer denselben Punkt gleich, wenn ein anderer davor wegfaellt", () => {
    const vorher = hindernisSchluessel([gezahlt("eg"), gezahlt("dg"), gezahlt("og2")]);
    const nachher = hindernisSchluessel([gezahlt("dg"), gezahlt("og2")]);
    expect(nachher[0]).toBe(vorher[1]);
    expect(nachher[1]).toBe(vorher[2]);
    expect(nachher[0]).not.toBe(vorher[0]);
  });

  it("unterscheidet Punkte nach Art und Kennung", () => {
    const s = hindernisSchluessel([
      { art: "keine_vorauszahlung", mietverhaeltnis: "eg" },
      gezahlt("eg"),
      { art: "kein_schluessel", position: "p1", beleg: "b1", lieferant: null, kostenart_code: "muell" },
      { art: "kein_schluessel", position: "p2", beleg: "b1", lieferant: null, kostenart_code: "muell" },
      { art: "keine_rechnung" },
    ]);
    expect(new Set(s).size).toBe(5);
  });

  it("ist nie doppelt, auch wenn zwei Punkte gleich aussehen", () => {
    const s = hindernisSchluessel([{ art: "keine_rechnung" }, { art: "keine_rechnung" }]);
    expect(s[0]).not.toBe(s[1]);
  });

  it("die Liste nimmt ihn statt des Index", () => {
    const wege = lies("../hinderniswege.tsx");
    expect(wege).toContain("<li key={schluessel[i]}");
    expect(wege).not.toContain("<li key={i}");
  });
});

describe("Je Mieter zuerst der Name", () => {
  const mv = [{ id: "dg", einheit_bezeichnung: "Dachgeschoss", bezeichnung: "Mieterin DG" }];
  it("nennt Einheit und Mieter ueber der Frage nach der Zahlung", () => {
    expect(mieterKopf(gezahlt("dg"), mv)).toBe("Dachgeschoss, Mieterin DG");
  });
  it("nennt ihn auch ueber der fehlenden Personenzahl (2026-11-05)", () => {
    expect(mieterKopf({ art: "keine_personenzahl", mietverhaeltnis: "dg", ab: "2024-08-01", vorschlag: null, folgende_personen_hundertstel: null }, mv)).toBe("Dachgeschoss, Mieterin DG");
  });
  it("schweigt bei anderen Punkten und bei unbekanntem Mietverhaeltnis", () => {
    expect(mieterKopf({ art: "keine_rechnung" }, mv)).toBeNull();
    expect(mieterKopf(gezahlt("eg"), mv)).toBeNull();
  });
  it("der Name steht dann nicht noch einmal in der Zeile darunter", () => {
    const wege = lies("../hinderniswege.tsx");
    expect(wege).toContain("{nameOben ? null : <>");
  });
});

describe("Schritt Pruefen ohne „Stimmt“", () => {
  const q = lies(`${lauf}pruefen/page.tsx`);
  it("kein Knopf und kein Aufruf je Mietverhaeltnis", () => {
    expect(q).not.toMatch(/^\s*"Stimmt"\s*$/m);
    expect(q).not.toContain("aria-pressed={m.bestaetigt}");
    expect(q).not.toContain("abrechnungMietverhaeltnisBestaetigen");
    expect(q).not.toContain("mvSetzen");
  });
  it("die Mietverhaeltnisse zaehlen nicht als offen", () => {
    /* Seit dem 2026-10-28 ohne Summe: offen ist nur, was Hindernis oder
       Kostenart ohne Antwort ist, kein Mietverhaeltnis. */
    /* Seit dem 2026-11-04 gibt es die Zeile zum Stand nicht mehr (Nico),
       und mit ihr kein `nichtsOffen`; gezaehlt wird nur im Kasten. */
    expect(q).not.toContain("const nichtsOffen");
    expect(q).not.toMatch(/mietverhaeltnisse\.length[^\n]*nichtsOffen|nichtsOffen[^\n]*mietverhaeltnisse/);
  });
  it("die Zahl sagt, dass sie die Vorauszahlung ist", () => {
    /* Die Zeile liegt seit dem 2026-10-14 in app/texte (#1080, Stufen). */
    expect(lies("../../app/texte/mietverhaeltniszeile.ts")).toContain("`Vorauszahlung ${betragEur(m.vorauszahlung_monat_cent)} im Monat`");
  });
});

describe("Abschluss kuerzer", () => {
  const a = lies(`${lauf}abschluss/page.tsx`);
  it("keine nicht bestaetigten Mietverhaeltnisse und keine Hinweise der Abrechnung", () => {
    expect(a).not.toContain("nicht bestätigt.`");
    expect(a).not.toContain("hinweise_abrechnung");
  });
  /* Seit dem 2026-10-15 faellt der Kasten ganz weg (Lasse, #1040, Punkt 2;
     ADR 0369). */
  it("der Kasten „Vor der Freigabe nachsehen“ ist weg", () => {
    expect(a).not.toContain('titel="Vor der Freigabe nachsehen"');
    expect(a).not.toContain("Die Frist für den Versand ist abgelaufen.");
    expect(a).not.toContain("<OffenVorDerFreigabe");
  });
});

describe("Schritt Kosten", () => {
  /* Seit dem 2026-10-15 gibt es die Durchsicht gar nicht mehr (ADR 0368). */
  it("keine Durchsicht der Verteilerschlüssel mehr", () => {
    const k = lies(`${lauf}kosten/page.tsx`);
    expect(k).not.toContain("Alle übernommenen Verteilerschlüssel sind durchgesehen");
    expect(k).not.toContain("schluesseldurchsichtBestaetigen");
  });
});
