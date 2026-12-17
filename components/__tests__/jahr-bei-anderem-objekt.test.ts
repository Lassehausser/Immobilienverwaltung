import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { jahrFuerEingabe } from "../zahlungsfrage";
import { neueZahlungsangabe } from "@/lib/abfluss";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Runde 4: `jahrFuerEingabe` schickte
   `bezahlt_im_jahr: null` nur bei geaendertem Datum. Wechselt aber das
   Objekt, rechnet der Server mit dessen Jahresbeginn (lib/server/bestaetigen.ts,
   `jahresbeginn` vor `neueZahlungsangabe`), und das alte Jahr wird ein
   Mangel, den der Vermieter ohne Jahresfeld nicht beheben kann.

   Fall: ungepruefte Rechnung, Datum 15.03.2025, Jahr 2025, zugeordnet einem
   Objekt mit Wirtschaftsjahr ab 1. Juli. Der 15.03.2025 liegt dort im
   Abrechnungsjahr 2024 (01.07.2024–30.06.2025).
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const JULI = { monat: 7, tag: 1 };
const gespeichert = { zahlungsdatum: "2025-03-15", bezahltImMonat: null, bezahltImJahr: 2025 };
const fall = (teil: { geprueft: boolean; objektGleich: boolean; zahlungsdatum?: string }) => jahrFuerEingabe({
  bruttoCent: 2374, zahlungsdatum: teil.zahlungsdatum ?? "2025-03-15", gespeichertesDatum: "2025-03-15",
  geprueft: teil.geprueft, objektGleich: teil.objektGleich, monat: "", jahr: 2025, gespeichertesJahr: 2025,
});

describe("jahrFuerEingabe mit Datum im Formular", () => {
  it("anderes Objekt: null, auch bei unveraendertem Datum", () => {
    expect(fall({ geprueft: true, objektGleich: false })).toBeNull();
  });

  it("ungepruefter Beleg: null, auch bei gleichem Objekt und unveraendertem Datum", () => {
    expect(fall({ geprueft: false, objektGleich: true })).toBeNull();
    expect(fall({ geprueft: false, objektGleich: false })).toBeNull();
  });

  it("gepruefte Rechnung, gleiches Objekt, unveraendertes Datum: das Feld fehlt (Runde 2, Befund 1)", () => {
    expect(fall({ geprueft: true, objektGleich: true })).toBeUndefined();
  });

  it("gepruefte Rechnung, gleiches Objekt, neues Datum: null", () => {
    expect(fall({ geprueft: true, objektGleich: true, zahlungsdatum: "2025-04-01" })).toBeNull();
  });
});

describe("der Fall gegen neueZahlungsangabe, Wirtschaftsjahr ab 1. Juli", () => {
  it("ohne das null: ein Mangel, den der Vermieter nicht beheben kann", () => {
    const r = neueZahlungsangabe(gespeichert, { zahlungsdatum: "2025-03-15", bezahlt_im_monat: null }, JULI, 2026);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.maengel.join(" ")).toContain("liegt nicht im Abrechnungsjahr 2025");
  });

  it("mit dem null, wie die Maske es jetzt schickt: angenommen, das Jahr leer", () => {
    const jahr = fall({ geprueft: false, objektGleich: false });
    const r = neueZahlungsangabe(gespeichert, { zahlungsdatum: "2025-03-15", bezahlt_im_monat: null, bezahlt_im_jahr: jahr }, JULI, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: "2025-03-15", bezahltImMonat: null, bezahltImJahr: null });
  });
});

describe("die Maske", () => {
  it("gibt Pruefstand und Objektvergleich mit", () => {
    expect(maske).toContain("geprueft: beleg?.vom_nutzer_geprueft === true, objektGleich: (objektId || null) === (beleg?.objekt_id ?? null),");
  });
});
