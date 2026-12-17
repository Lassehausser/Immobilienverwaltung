import { describe, expect, it } from "vitest";
import { eingabeAus } from "../sauber-gelesen";
import { neueZahlungsangabe } from "@/lib/abfluss";
import type { Belegentwurf } from "@/app/anbindung";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Befund 9: Der Ein-Klick-Knopf schickte
   `bezahlt_im_jahr` aus der Vorbelegung ohne Monatsfeld. Nach der Regel in
   lib/abfluss.ts leert `bezahlt_im_jahr: null` ohne Monatsfeld auch den
   Monat; ein Monat, den der Haken in der Liste gesetzt hat, ging beim
   Uebernehmen verloren. Jetzt geht der Monat aus der Vorbelegung mit.
   =========================================================================== */

const entwurf = (teil: Partial<Belegentwurf>): Belegentwurf => ({
  objekt_id: "haus", lieferant: "Stadtwerke", rechnungsnummer: null, rechnungsdatum: "2026-04-16", zahlungsdatum: null,
  bezahlt_im_jahr: null, bruttobetrag_cent: 2374, nettobetrag_cent: null, notiz: null,
  positionen: [{
    kostenart_code: "schornsteinfeger", betrag_cent: 2374, leistungszeitraum_von: "2026-04-16", leistungszeitraum_bis: "2026-04-16",
    umlageschluessel: "wohnflaeche", einheit_id: null, betraege_je_einheit: [],
  }],
  ...teil,
});

const zahlungsfelder = (e: Belegentwurf) => {
  const ein = eingabeAus(e)!;
  return { zahlungsdatum: ein.zahlungsdatum, bezahlt_im_monat: ein.bezahlt_im_monat, bezahlt_im_jahr: ein.bezahlt_im_jahr };
};

describe("der Monat geht mit", () => {
  it("ein gespeicherter Monat steht in der Eingabe", () => {
    expect(eingabeAus(entwurf({ bezahlt_im_monat: "2025-08" }))?.bezahlt_im_monat).toBe("2025-08");
  });

  it("ohne Monat in der Vorbelegung als null, das Feld fehlt nie", () => {
    const e = eingabeAus(entwurf({}))!;
    expect("bezahlt_im_monat" in e).toBe(true);
    expect(e.bezahlt_im_monat).toBeNull();
  });

  it("am Server bleibt der Monat, den der Haken gesetzt hat", () => {
    const gespeichert = { zahlungsdatum: null, bezahltImMonat: "2025-08", bezahltImJahr: null };
    const r = neueZahlungsangabe(gespeichert, zahlungsfelder(entwurf({ bezahlt_im_monat: "2025-08" })), { monat: 8, tag: 1 }, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: "2025-08", bezahltImJahr: null });
  });

  it("vorher, ohne das Feld, haette das Jahr null den Monat geleert", () => {
    const gespeichert = { zahlungsdatum: null, bezahltImMonat: "2025-08", bezahltImJahr: null };
    const r = neueZahlungsangabe(gespeichert, { zahlungsdatum: null, bezahlt_im_jahr: null }, { monat: 8, tag: 1 }, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null });
  });

  it("ein gespeichertes Jahr ohne Monat bleibt ebenso", () => {
    const gespeichert = { zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: 2025 };
    const r = neueZahlungsangabe(gespeichert, zahlungsfelder(entwurf({ bezahlt_im_jahr: 2025 })), { monat: 8, tag: 1 }, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: 2025 });
  });
});
