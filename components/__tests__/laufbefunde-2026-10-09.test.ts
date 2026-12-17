import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { objektPunkteZahl, objektLuecken } from "../objekt-punkte";
import type { Beleg, Objekt } from "@/app/anbindung";

/* ===========================================================================
   Testlauf vom 2026-10-09 auf localhost:3000, die drei Befunde der Oberflaeche.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const objekt = {
  id: "o1", heizungsart: null,
  einheiten: [
    { id: "e1", bezeichnung: "EG", wird_vermietet: true, mietverhaeltnisse: [] },
    { id: "e2", bezeichnung: "OG", wird_vermietet: true, mietverhaeltnisse: [{ aktuell: true }] },
  ],
} as unknown as Objekt;

describe("Laufbefunde 2026-10-09", () => {
  it("Zentrale und Objektseite zaehlen die offenen Punkte gleich", () => {
    /* Heizung fehlt, eine Einheit ohne Mietverhaeltnis, eine offene Rechnung. */
    const rechnung = { id: "b1", objekt_id: "o1", kostenbeleg: true, vom_nutzer_geprueft: false, lieferant: "", rechnungsdatum: null, bruttobetrag_cent: null, positionen: [] } as unknown as Beleg;
    expect(objektLuecken(objekt).length).toBe(2);
    expect(objektPunkteZahl(objekt, [rechnung])).toBe(3);
    expect(lies("../start-uebersicht.tsx")).toContain("objektPunkteZahl(o, belege)");
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain('from "@/components/objekt-punkte"');
  });
  it("mehrere Fragen nach der gezahlten Vorauszahlung: einmal fuer alle", () => {
    const h = lies("../hinderniswege.tsx");
    expect(h).toContain("gezahltOffen.length >= 2 ?");
    expect(h).toContain("await api().abrechnungZahlungSetzen(abrechnungId, mv, { vollstaendig: true });");
  });
  it("kein doppelter Punkt nach einem Namen, der mit einem Punkt endet", () => {
    expect(lies("../tagesgruss.tsx")).toContain('${name}${name.endsWith(".") ? "" : "."}');
    expect(lies("../willkommen.tsx")).toContain('${name}${name.endsWith(".") ? "" : "."}');
  });
});
