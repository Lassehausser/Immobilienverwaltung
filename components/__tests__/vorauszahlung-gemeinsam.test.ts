import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { befundfelderDerZeile, uebernahmeeingabe, type Formularstand } from "../pruefbildschirm";

/* ===========================================================================
   Issue #908, ADR 0344: Betriebs- und Heizkosten in einem Betrag. Die Maske
   schickt beide Felder, wie sie stehen, und `vorauszahlung_gemeinsam`; der
   Server waehlt nach `gemeinsamerBetrag`. Bis zum 2026-10-12 gingen die
   Heizkosten als null hinaus, und ein Betrag nur bei ihnen war verloren.
   =========================================================================== */

const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

const stand = (werte: Record<string, string>, gemeinsam: boolean): Formularstand => ({
  felder: {}, werte: { beginn: "2020-01-01", mieter_vorname: "A", mieter_nachname: "B", ...werte },
  gemeinsam, unbefristet: true, auszug: null, hausWahl: "vorhanden", objektId: "o1",
  wohnungWahl: "vorhanden", einheitId: "e1", istWeg: false, anschriftBestaetigt: false,
  zusammenlegungBestaetigt: false, mietanpassungen: null, weitere: [], angesehen: true, sachen: null,
});

describe("Ein Betrag fuer Betriebs- und Heizkosten", () => {
  it("beide Felder gehen hinaus, wie sie stehen, mit dem Kennzeichen", () => {
    const e = uebernahmeeingabe(stand({ vorauszahlung_betriebskosten_cent: "", vorauszahlung_heizkosten_cent: "160,00" }, true));
    expect(e.vorauszahlung_gemeinsam).toBe(true);
    expect(e.mietverhaeltnis.vorauszahlungen).toEqual([{ gueltig_ab: "2020-01-01", betriebskosten_cent: 0, heizkosten_cent: 16000 }]);
  });
  it("ohne Kaestchen kein Kennzeichen", () => {
    const e = uebernahmeeingabe(stand({ vorauszahlung_betriebskosten_cent: "120,00", vorauszahlung_heizkosten_cent: "60,00" }, false));
    expect("vorauszahlung_gemeinsam" in e).toBe(false);
    expect(e.mietverhaeltnis.vorauszahlungen[0]).toMatchObject({ betriebskosten_cent: 12000, heizkosten_cent: 6000 });
  });
  it("das Kaestchen waehlt mit der Regel des Servers und nennt, was wegfaellt", () => {
    expect(pruef).toContain('import { gemeinsamerBetrag } from "@/lib/vorauszahlung-gemeinsam";');
    /* Seit dem 2026-10-28 eine Stelle fuer Feld und fertige Zeile
       (weitereMoeglichkeiten), vorher zwei. */
    expect(pruef.match(/onChange=\{\(e\) => gemeinsamSetzen\(e\.target\.checked\)\}/g)?.length).toBe(1);
    expect(pruef).toContain("Die Heizkosten von {betragEur(wegfall.cent)} fallen weg");
  });
  it("der Hinweis der Heizkosten steht an der Zeile fuer beides", () => {
    const bk = { schluessel: "vorauszahlung_betriebskosten_cent", z: { befundfelder: ["vorauszahlung_betriebskosten"] } };
    const hk = { schluessel: "vorauszahlung_heizkosten_cent", z: { befundfelder: ["vorauszahlung_heizkosten"] } };
    expect(befundfelderDerZeile(bk, true)).toEqual(["vorauszahlung_betriebskosten", "vorauszahlung_heizkosten"]);
    expect(befundfelderDerZeile(bk, false)).toEqual(["vorauszahlung_betriebskosten"]);
    /* Die Zeile der Heizkosten selbst behaelt ihre Felder; sie steht im
       gemeinsamen Betrag nur nicht mehr da. */
    expect(befundfelderDerZeile(hk, true)).toEqual(["vorauszahlung_heizkosten"]);
    expect(befundfelderDerZeile({ schluessel: "kaltmiete_cent", z: {} }, true)).toEqual([]);
    /* Die Seite nimmt die Regel fuer die Zeilen und fuer die Restliste. */
    expect(pruef).toContain("befundfelderDerZeile(g, gemeinsam)");
    expect(pruef).toContain("flatMap((g) => befundfelderDer(g))");
  });
});
