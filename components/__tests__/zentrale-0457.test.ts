import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOECHSTENS, MINDESTENS, VORGABE, begrenze } from "@/app/leistenbreite";

/* ADR 0457 bis 0459 (Lasse, 2026-11-03 und 2026-11-04): Mieteingang als
   dritte Kachel, das Fenster „Mieteingänge“ je Monat, die Seitenleiste fest
   schmal. Gelesen wird der Quelltext, wie in zentrale-0454.test.ts; das
   Fenster selbst hat noch keinen Server. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const start = lies("../start-uebersicht.tsx");
const fenster = lies("../mieteingaenge-karte.tsx");

describe("Zentrale (ADR 0457)", () => {
  it("die Kacheln heissen „Monatliche Gesamtkaltmiete“, am Objekt „Monatliche Kaltmiete“", () => {
    expect(start).toContain(">Monatliche Gesamtkaltmiete<");
    expect(start).toContain(">Monatliche Kaltmiete<");
    expect(start).not.toContain("Kaltmiete im Monat");
  });
  it("der Mieteingang steht nur mit einer Angabe vom Server da und oeffnet das Fenster ohne eigenen Knopf", () => {
    expect(start).toContain("{mieteingang ? <MieteingangKachel");
    expect(start).toContain('aria-haspopup="dialog"');
    expect(start).not.toMatch(/Mieteingang[^"\n]*">\s*Bestätigen/);
    /* Keine Namen in der Kachel: „x von n“ sagt es. */
    expect(start).not.toContain("`Fehlt: ");
    expect(start).not.toContain('"laut Bankkonto"');
  });
  it("lange Woerter im To-do-Titel trennen sich, der letzte Ort bricht nicht in sich um", () => {
    expect(start).toContain("[text-wrap:balance] hyphens-auto break-words");
    expect(start).toMatch(/whitespace-nowrap align-bottom \[mask-image/);
  });
});

describe("Fenster Mieteingänge (ADR 0458)", () => {
  it("kein Übernehmen: jeder Klick auf „bezahlt“ geht sofort an onBezahlt", () => {
    expect(fenster).not.toMatch(/>\s*Übernehmen\s*</);
    expect(fenster).toContain("aria-pressed={z.vonHand}");
    expect(fenster).toContain("onBezahlt([{ mietverhaeltnisId: z.mietverhaeltnisId, monat: m }], !z.vonHand)");
  });
  it("Bankeingang als „überwiesen“, Zeit- und Objektliste mit „Alle …“ zuerst, Kreuz zum Schliessen", () => {
    expect(fenster).toContain("überwiesen {z.bankAm}");
    expect(fenster).toContain('{ wert: OFFEN, text: "Alle offenen Monate" }');
    expect(fenster).toContain('{ wert: "", text: "Alle Objekte" }');
    expect(fenster).toContain('beschriftung="Schließen"');
  });
});

describe("Seitenleiste (ADR 0461, ersetzt 0459)", () => {
  it("steht zuerst schmal und laesst sich bis 420 px breiter ziehen", () => {
    expect([MINDESTENS, VORGABE, HOECHSTENS]).toEqual([184, 184, 420]);
    expect(begrenze(260)).toBe(260);
    expect(begrenze(500)).toBe(420);
    expect(begrenze(150)).toBe(184);
  });
  it("zeigt den Griff, weil es eine Spanne gibt, und merkt sich die Breite neu", () => {
    expect(HOECHSTENS).toBeGreaterThan(MINDESTENS);
    expect(lies("../hauptnavigation.tsx")).toContain("{HOECHSTENS > MINDESTENS ? (");
    expect(lies("../../app/globals.css")).toContain("--breite-navigation: 184px;");
    expect(lies("../../app/leistenbreite.ts")).toContain("'hausverwaltung.leistenbreite.v2'");
  });
});
