import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Nachtrag zu ADR 0454 (2026-11-03): der Rundgang-Film zeigt die neue
   Zentrale, am Tablet steht ohne Ueberfahren, was sonst nur die Maus zeigt,
   und der Kostenbalken hat kein Stueck ohne Legende. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const zentrale = lies("../start-uebersicht.tsx");
const film = lies("../tour-film.tsx");

describe("Rundgang-Film", () => {
  it("zeigt Ueberblick und To-dos statt der alten Abschnitte", () => {
    const seite = film.slice(film.indexOf("function ZentraleSeite"), film.indexOf("function Abschied"));
    expect(seite).toContain(">Überblick</h2>");
    expect(seite).toContain("To-dos");
    expect(film).not.toContain("Was Ihre Aufmerksamkeit braucht\n");
    expect(film).not.toContain("AUF_EINEN_BLICK");
  });
});

describe("Zentrale ohne Maus", () => {
  it("nennt am Tablet die Kosten je Objekt in der Unterzeile", () => {
    expect(zentrale).toContain('{kostenVon(o) > 0 ? <span className="hidden [@media(hover:none)]:inline"> · Kosten');
  });
  it("nennt am Tablet das Datum der Frist unter der Marke", () => {
    expect(zentrale).toContain('{a.marke?.titel ? <span className="hidden [@media(hover:none)]:block">{a.marke.titel}</span> : null}');
  });
});

describe("Kostenbalken", () => {
  it("zeigt nur die Haeuser der Liste einzeln, die weiteren als ein Stueck mit Legende", () => {
    expect(zentrale).toContain("{objekteSortiert.slice(0, KURZ).map((o, i) => {");
    expect(zentrale).toContain("const weitereCent = summeCent(weitere.map(kostenVon));");
    expect(zentrale).toContain("{weitereCent > 0 ? <span aria-hidden=\"true\" className={`size-[10px] shrink-0 rounded-full ${WEITERE_FARBE}`} /> : null}");
  });
});
