import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gemeinsamesZiel, offeneRechnungenPfad } from "../start-uebersicht";

/* ===========================================================================
   Nico, 2026-10-30: aus der Zentrale landet man immer genau da, wo etwas zu
   tun ist. Eine Sache: sie selbst. Mehrere: die Liste, vorgefiltert. Und die
   Pille „Duplikat“ steht in der Dokumentliste in jeder Zeile auf derselben
   Hoehe.
   =========================================================================== */

const zentrale = readFileSync(new URL("../start-uebersicht.tsx", import.meta.url), "utf8");

describe("Ziele der Zentrale", () => {
  it("mehrere Rechnungen: nur die offenen, bei einem Objekt auch nur dessen", () => {
    expect(offeneRechnungenPfad(["o1", "o2"])).toBe("/dokumente?art=rechnung&stand=offen");
    expect(offeneRechnungenPfad(["o1", null])).toBe("/dokumente?art=rechnung&stand=offen");
    expect(offeneRechnungenPfad(["o1", "o1"])).toBe("/dokumente?art=rechnung&stand=offen&objekt=o1");
    expect(offeneRechnungenPfad([null, null])).toBe("/dokumente?art=rechnung&stand=offen");
  });

  it("ein Sammelpunkt führt zum gemeinsamen Ziel seiner Teile, sonst zur Übersicht", () => {
    expect(gemeinsamesZiel([{ href: "/objekte/a/mietverhaeltnisse" }, { href: "/objekte/a/mietverhaeltnisse" }], "/objekte")).toBe("/objekte/a/mietverhaeltnisse");
    expect(gemeinsamesZiel([{ href: "/objekte/a" }, { href: "/objekte/b" }], "/objekte")).toBe("/objekte");
    expect(gemeinsamesZiel([{ href: undefined }, { href: undefined }], "/objekte")).toBe("/objekte");
  });

  it("keine Aufgabe führt mehr auf eine ungefilterte Liste", () => {
    expect(zentrale).not.toContain(': "/dokumente?art=rechnung",');
    expect(zentrale).not.toContain(': "/dokumente",');
    expect(zentrale).not.toMatch(/\n {4}href: "\/objekte",\n/);
    expect(zentrale).toContain('"/dokumente?art=mietanpassung"');
    expect(zentrale.match(/href: gemeinsamesZiel\(l, "\/objekte"\)/g)?.length).toBe(3);
  });
});

describe("Pille „Duplikat“ auf einer Höhe", () => {
  it("die Tabelle setzt `danach` rechtsbündig, am Handy umbrechend", () => {
    const t = readFileSync(new URL("../datentabelle.tsx", import.meta.url), "utf8");
    expect(t).toContain('<div className="flex flex-wrap items-center justify-between gap-x-a3 gap-y-a1 tablet:flex-nowrap">');
  });
});
