import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { musterBelege, musterObjekte } from "@/app/anbindung/musterbestand";
import { hartBelege, hartObjekte } from "@/app/anbindung/musterbestand-hart";

const vorTagen = (n: number) => `2026-10-${String(30 - Math.min(n, 29)).padStart(2, "0")}`;
const MUSTER_BELEGE = musterBelege(vorTagen);
const MUSTER_OBJEKTE = musterObjekte(vorTagen);

/* Der Musterbestand fuer den Nachbau (Lasse, 2026-11-05): jeder Fall ist da,
   und jedes Dokument zeigt auf ein Objekt, das es gibt. */
describe("Musterbestand", () => {
  it("jede Kennung einmal, jedes Objekt eines aus dem Muster", () => {
    const ids = MUSTER_BELEGE.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    const namen = new Set(MUSTER_OBJEKTE.map((o) => o.bezeichnung));
    for (const b of MUSTER_BELEGE) if (b.objekt) expect(namen.has(b.objekt), b.id).toBe(true);
  });

  it("deckt die Faelle ab", () => {
    const hat = (f: (b: (typeof MUSTER_BELEGE)[number]) => boolean) => MUSTER_BELEGE.some(f);
    expect(hat((b) => b.vom_nutzer_geprueft === true)).toBe(true);
    expect(hat((b) => !!b.lesefehler)).toBe(true);
    expect(hat((b) => b.ohne_datei === true)).toBe(true);
    expect(hat((b) => b.frueherer_vertrag === true)).toBe(true);
    expect(hat((b) => b.dokumentart === "mietanpassung")).toBe(true);
    expect(hat((b) => (b.lieferant ?? "").length > 60)).toBe(true);
    expect(MUSTER_OBJEKTE.some((o) => o.wirtschaftsjahr_beginn_monat !== 1)).toBe(true);
    expect(MUSTER_OBJEKTE.some((o) => o.einheiten.some((e) => e.mietverhaeltnisse.length > 0 && e.mietverhaeltnisse.every((m) => m.ende !== null)))).toBe(true);
    expect(MUSTER_OBJEKTE.some((o) => o.bezeichnung.length > 40)).toBe(true);
  });

  it("laedt nur im Nachbau, mit ?muster=neu oder ?muster=hart", () => {
    const m = readFileSync(new URL("../../app/anbindung/mock.ts", import.meta.url), "utf8");
    expect(m).toContain('(process.env.NEXT_PUBLIC_API_MODUS ?? "mock") === "mock"');
    expect(m).toContain('["neu", "hart"].includes(new URLSearchParams(window.location?.search ?? "").get("muster") ?? "")');
  });
});

/* Der harte Bestand (Nico, 2026-11-10): viele Dokumente, jede Kennung einmal,
   auch die der Positionen, und jedes Dokument zeigt auf ein Objekt, das es gibt. */
describe("harter Musterbestand", () => {
  const belege = hartBelege(vorTagen);
  const objekte = hartObjekte();

  it("jede Kennung einmal, jedes Objekt eines aus dem Bestand", () => {
    const ids = belege.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    const positionen = belege.flatMap((b) => (b.positionen ?? []).map((p) => p.id));
    expect(new Set(positionen).size).toBe(positionen.length);
    const namen = new Set(objekte.map((o) => o.bezeichnung));
    for (const b of belege) if (b.objekt) expect(namen.has(b.objekt), b.id).toBe(true);
  });

  it("traegt die Menge: 70 gelesene Dokumente, 12 ohne Objekt, ein Haus mit 25 Einheiten", () => {
    expect(belege.filter((b) => b.status === "gelesen").length).toBe(70);
    expect(belege.filter((b) => b.status === "gelesen" && b.dokumentart === "rechnung" && !b.objekt).length).toBe(12);
    expect(objekte.some((o) => o.einheiten.length === 25)).toBe(true);
    expect(objekte.map((o) => o.hausnummer)).toEqual(expect.arrayContaining(["18", "18/1"]));
  });
});
