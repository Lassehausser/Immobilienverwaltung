import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung";
import { uhrzeit } from "@/app/anbindung/format";
import { satzZu } from "@/lib/meldungen";
import { lesefehlerText, wiederholenAntwort } from "../noch-einmal-lesen";

/* ===========================================================================
   #1321, Anzeige Punkt 5 (ADR 0420): bei einem Ausfall des Lesedienstes
   steht an der Karte der Satz des Servers ohne den Rat „neu hochladen,
   entfernen“, und „Wiederholen“ sagt sofort, wie es weitergeht.
   =========================================================================== */

const AUSFALL = satzZu("lesedienst_ausgefallen", {});
const RAT = "Beim Lesen ist etwas schiefgegangen.";

describe("Lesefehler an der Karte (#1321)", () => {
  it("bei Ausfall nur der Satz des Servers, sonst der Rat der Seite", () => {
    expect(lesefehlerText(AUSFALL, RAT)).toBe(AUSFALL);
    expect(lesefehlerText("Das Dokument ließ sich auch nach mehreren Versuchen nicht lesen.", RAT)).toBe(RAT);
    expect(lesefehlerText(null, RAT)).toBe(RAT);
  });
  it("Vertrag und Abrechnung benutzen es", () => {
    const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
    expect(lies("../pruefbildschirm.tsx")).toContain("{lesefehlerText(beleg.lesefehler, LESEFEHLER_SATZ)}");
    expect(lies("../abrechnungspruefung.tsx")).toContain("{lesefehlerText(beleg.lesefehler, ");
  });
});

describe("Antwort auf „Wiederholen“ (#1321)", () => {
  it("Ausfall: der Satz des Servers, ohne neu zu laden", () => {
    const f = new ApiFehler("nicht_lesbar", AUSFALL, undefined, undefined, { kennung: "lesedienst_ausgefallen" });
    expect(wiederholenAntwort(f)).toEqual({ satz: AUSFALL, neuLaden: false });
  });
  it("laufende Reihe: der nächste Versuch mit Uhrzeit, und die Seite holt den Stand", () => {
    const iso = "2026-10-30T14:05:00Z";
    const f = new ApiFehler("nicht_lesbar", "Das Dokument wird gleich noch einmal gelesen.", undefined, undefined, { kennung: "lesen_naechster_versuch", naechster_versuch: iso });
    expect(wiederholenAntwort(f)).toEqual({ satz: `Das Dokument wird um ${uhrzeit(iso)} Uhr noch einmal gelesen.`, neuLaden: true });
  });
  it("liest gerade: Satz des Servers, Stand neu", () => {
    const f = new ApiFehler("nicht_lesbar", "Das Dokument wird gerade gelesen.", undefined, undefined, { kennung: "lesen_laeuft" });
    expect(wiederholenAntwort(f)).toEqual({ satz: "Das Dokument wird gerade gelesen.", neuLaden: true });
  });
  it("Serverfehler oder Unbekanntes: eigener Satz", () => {
    expect(wiederholenAntwort(new ApiFehler("serverfehler", "x")).satz).toBe("Es ließ sich wieder nicht lesen.");
    expect(wiederholenAntwort(new Error("x")).satz).toBe("Es ließ sich wieder nicht lesen.");
  });
});
