import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { serverhindernisText } from "../../app/texte/serverhindernisse";

/* ===========================================================================
   Issue #757 (ADR 0303, 0304): abgezogen wird, was gezahlt wurde. Der Knopf
   "Vollstaendig gezahlt" im Schritt Kosten und die Frage am Hindernis.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Schritt Kosten", () => {
  const seite = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx");
  it("ein Knopf je Mieter, der vollstaendig: true schickt", () => {
    expect(seite).toContain("api().abrechnungZahlungSetzen(id, z.mietverhaeltnis_id, { vollstaendig: true })");
    expect(seite).toContain("Vollständig gezahlt");
  });
  it("sagt nicht mehr, die Abrechnung rechne mit der vereinbarten Vorauszahlung", () => {
    expect(seite).not.toContain("Die Abrechnung rechnet mit der vereinbarten Vorauszahlung");
    expect(seite).toContain("Abgezogen wird, was eingegangen ist.");
  });
  it("die Anbindung schickt vollstaendig ohne Betrag", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("{ mietverhaeltnis_id: mietverhaeltnisId, vollstaendig: true }");
  });
});

describe("Das Hindernis", () => {
  it("fragt nach, mit Ja und dem Weg zum Betrag", () => {
    expect(serverhindernisText({ art: "vorauszahlung_geleistet_offen", mietverhaeltnis: "m1" })).toContain("Wurde die Vorauszahlung vollständig gezahlt?");
    const wege = lies("../hinderniswege.tsx");
    expect(wege).toContain('case "vorauszahlung_geleistet_offen":');
    expect(wege).toContain("Ja, vollständig gezahlt");
    expect(wege).toContain("Nein, Betrag eintragen");
  });
});

describe("Alte Abrechnung und Bestaetigen", () => {
  it("der Hinweis zur alten Abrechnung fuehrt zum Uebernehmen, nicht zur Rechnung", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx")).toContain('h.art === "alte_abrechnung_nicht_uebernommen"');
  });
  it("gezahlte Vorauszahlungen heissen so", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx")).toContain('"Gezahlte Vorauszahlungen"');
  });
});
