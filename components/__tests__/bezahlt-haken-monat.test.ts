import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { HAKEN_GESPERRT_SATZ, hakenGesetzt, zahlungZumHaken } from "../bezahlt-haken";
import { mockClient } from "@/app/anbindung/mock";
import { neueZahlungsangabe } from "@/lib/abfluss";
import { SITZUNG, bestandAus, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Befund 5: Der Haken „Bezahlt“ in der
   Dokumentliste kannte den Monat der Zahlung nicht (ADR 0355). Eine Rechnung
   mit Monat stand ohne Haken da, und die Antwort der Route ging ohne Monat in
   die Liste.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const seite = readFileSync(new URL("../../app/(anwendung)/dokumente/page.tsx", import.meta.url), "utf8");
const AUGUST = { monat: 8, tag: 1 };

describe("hakenGesetzt", () => {
  it("auch mit dem Monat allein", () => {
    expect(hakenGesetzt({ zahlungsdatum: null, bezahlt_im_monat: "2025-08", bezahlt_im_jahr: null })).toBe(true);
    expect(hakenGesetzt({ zahlungsdatum: "2025-08-04", bezahlt_im_monat: null, bezahlt_im_jahr: null })).toBe(true);
    expect(hakenGesetzt({ zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: 2025 })).toBe(true);
    expect(hakenGesetzt({ zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: null })).toBe(false);
  });
});

describe("was ein Klick schickt, nach der Regel in lib/abfluss.ts", () => {
  const gespeichert = { zahlungsdatum: "2025-08-04", bezahltImMonat: "2025-08", bezahltImJahr: null };

  it("Abnehmen leert Datum, Monat und Jahr", () => {
    const r = neueZahlungsangabe(gespeichert, zahlungZumHaken({ abflussjahr: 2025 }, false), AUGUST, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null });
  });

  it("Setzen an einer Rechnung ohne Angabe: das vorbelegte Jahr", () => {
    const r = neueZahlungsangabe({ zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null }, zahlungZumHaken({ abflussjahr: 2025 }, true), AUGUST, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: 2025 });
  });

  it("Setzen laesst Datum und Monat aus dem Rumpf weg", () => {
    expect(zahlungZumHaken({ abflussjahr: 2025 }, true)).toEqual({ bezahlt_im_jahr: 2025 });
  });
});

describe("im Nachbau, mit derselben Regel", () => {
  it("eine Rechnung mit Monat: Abnehmen leert ihn, die Antwort traegt ihn", async () => {
    const { speicher, fenster } = mockFenster({
      sitzung: SITZUNG, objekte: [mockObjekt()],
      belege: [mockBeleg({ bezahlt_im_monat: "2025-08", vom_nutzer_geprueft: true })],
    });
    vi.stubGlobal("window", fenster);
    const g = await mockClient().belegZahlungSetzen("r1", zahlungZumHaken({ abflussjahr: 2025 }, false));
    expect(g.bezahlt_im_monat).toBeNull();
    expect(g.bezahlt_im_jahr).toBeNull();
    expect(g.zahlungsdatum).toBeNull();
    expect(bestandAus(speicher).belege[0].bezahlt_im_monat).toBeNull();
  });

  it("Setzen an einer Rechnung ohne Angabe: Jahr gesetzt, Haken danach gesetzt", async () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [mockBeleg({})] });
    vi.stubGlobal("window", fenster);
    const g = await mockClient().belegZahlungSetzen("r1", zahlungZumHaken({ abflussjahr: 2025 }, true));
    expect(g.bezahlt_im_jahr).toBe(2025);
    expect(hakenGesetzt({ zahlungsdatum: g.zahlungsdatum, bezahlt_im_monat: g.bezahlt_im_monat ?? null, bezahlt_im_jahr: g.bezahlt_im_jahr })).toBe(true);
  });
});

describe("der Satz am gesperrten Haken (Runde 3, Befund 4)", () => {
  it("ohne „Bitte“, mit dem Monat, hoechstens zwei Saetze (ADR 0334)", () => {
    expect(HAKEN_GESPERRT_SATZ).not.toMatch(/bitte/i);
    expect(HAKEN_GESPERRT_SATZ).toContain("Monat");
    expect(HAKEN_GESPERRT_SATZ.split(/(?<=\.) /).length).toBeLessThanOrEqual(2);
  });
  it("die Liste nimmt ihn, der alte Satz ist weg", () => {
    expect(seite).toContain("? HAKEN_GESPERRT_SATZ : undefined}");
    expect(seite).not.toContain("Kein Jahr bekannt. Bitte auf der Rechnung angeben.");
  });
});

describe("die Liste", () => {
  it("haengt Haken und Sperre an hakenGesetzt", () => {
    expect(seite).toContain("checked={hakenGesetzt(b)}");
    expect(seite).toContain("disabled={!hakenGesetzt(b) && (b.abflussjahr ?? null) === null}");
  });
  it("schickt zahlungZumHaken und uebernimmt den Monat aus der Antwort", () => {
    expect(seite).toContain("const zahlung = zahlungZumHaken(b, bezahlt);");
    expect(seite).toContain("bezahlt_im_monat: gesetzt.bezahlt_im_monat !== undefined ? gesetzt.bezahlt_im_monat : x.bezahlt_im_monat,");
  });
});
