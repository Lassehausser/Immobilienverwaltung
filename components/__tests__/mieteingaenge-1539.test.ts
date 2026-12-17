import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { alsKartenzeilen } from "../mieteingaenge-karte";
import { ANGEBUNDEN } from "@/app/anbindung";
import type { Mieteingangszeile } from "@/lib/vertrag";

/* ===========================================================================
   #1539 (ADR 0458, ADR 0466): Kachel „Mieteingang“ und Fenster
   „Mieteingänge“ waren gebaut, aber ohne Daten. Jetzt vom Server, mit den
   Fallen aus Lasses Kommentar vom 2026-11-05.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const karte = lies("../mieteingaenge-karte.tsx");
const start = lies("../../app/(anwendung)/start/page.tsx");
const finanzen = lies("../finanzen-ansicht.tsx");

const zeile = (z: Partial<Mieteingangszeile>): Mieteingangszeile => ({
  mietverhaeltnis_id: "mv1", monat: "2026-11", objekt_id: "o1", objekt: "Haus", einheit_id: "e1", einheit: "EG",
  mieter: "Anna Beispiel", soll_cent: 95000, faellig: true, bezahlt: false, bank_am: null, von_hand: false,
  aus_jahresbestaetigung: false, geaendert_am: null, ...z,
});

describe("Mieteingänge angebunden", () => {
  it("Lesen und Setzen sind angebunden", () => {
    expect(ANGEBUNDEN).toContain("mieteingaengeLesen");
    expect(ANGEBUNDEN).toContain("mieteingaengeSetzen");
  });
  it("Falle 3: snake_case und der Tag der Überweisung als TT.MM.", () => {
    const [z] = alsKartenzeilen([zeile({ bank_am: "2026-11-04", bezahlt: true })]);
    expect(z).toMatchObject({ mietverhaeltnisId: "mv1", objektId: "o1", sollCent: 95000, bankAm: "04.11.", bezahlt: true });
  });
  it("Falle 2: ohne Kaltmiete kein Betrag, kein Absturz", () => {
    expect(alsKartenzeilen([zeile({ soll_cent: null })])[0].sollCent).toBeNull();
    expect(karte).toContain('z.sollCent === null ? "–" : betragEur(z.sollCent)');
  });
  it("Falle 1: „Alle offenen Monate“ nur fällige und unbezahlte", () => {
    expect(karte).toContain("z.faellig && !bezahlt(z)");
  });
  it("die Zentrale zeigt die Kachel und öffnet das Fenster", () => {
    expect(start).toContain("mieteingang={mieteingaenge.kachel}");
    expect(start).toContain("onMieteingang={() => setMieteingaengeOffen(true)}");
    expect(start).toContain("<MieteingaengeFenster");
  });
  it("kein zweiter Klick, solange der erste gespeichert wird", () => {
    expect(karte).toContain("disabled={laeuft}");
    expect(lies("../mieteingaenge.tsx")).toContain("laeuft={laeuft}");
  });
  it("Falle 7: die Jahresfrage in den Finanzen entfällt, sobald angebunden", () => {
    expect(finanzen).toContain('onMiete && !amServer("mieteingaengeLesen") ? <MieteBestaetigen');
  });
});
