import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* #1197, Entwurf B (Nico am 2026-10-30): eine Zeile je Dokument, „Alle“ und
   „offen“ als Pillen, Art und Objekt als Auswahl rechts, keine Suche. */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const seite = lies("../../app/(anwendung)/dokumente/page.tsx");

describe("Dokumentliste", () => {
  it("hat keine Suche mehr", () => {
    expect(seite).not.toContain('beschriftung="Suchen"');
    expect(seite).toContain('const suche = "";');
  });

  it("waehlt die Art in einer Auswahl rechts neben dem Objekt", () => {
    expect(seite).toContain('beschriftung="Art"');
    expect(seite).toContain('text: x.wert === "alle" ? "Alle Arten" : `${x.text} (${anzahl(x.n)})`');
    expect(seite).toContain('<div className="flex w-full gap-a2 tablet:ml-auto tablet:w-auto">');
  });

  it("zeigt die Zeilen dicht, mit Duplikat und Nummer in derselben Zeile", () => {
    expect(seite.match(/\bdicht\b\n/g)?.length).toBe(2);
    /* Seit dem 2026-10-30 rechtsbuendig am Ende der Spalte (Nico). */
    expect(seite).toContain('<span className="inline-block shrink-0 align-middle">');
    expect(seite.match(/danachRechts: true,/g)?.length).toBe(2);
    expect(seite).toContain('<span className="ml-a2 text-klein text-text/60 zahlen">Nr. {b.rechnungsnummer}</span>');
  });

  it("die Tabelle kennt die dichte Fassung", () => {
    expect(lies("../datentabelle.tsx")).toContain('(dicht ? "px-a3 py-a2 text-klein align-middle " : "px-a3 py-a3 align-middle ")');
  });
});
