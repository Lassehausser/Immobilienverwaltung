import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { inReihenfolge } from "@/app/einrichtung/upload/mietvertraege/pruefen/anfragen";

/* ===========================================================================
   #1318, Punkt 2: beim Oeffnen der Pruefseite zuerst die oberen Karten, der
   Rest danach in kleinen Gruppen, statt alle Vorschlaege auf einmal.
   =========================================================================== */

/* Ein Holen, das man von aussen fertig meldet, und ein Protokoll. */
function versuch() {
  const offen = new Map<number, () => void>();
  const begonnen: number[] = [];
  let zugleich = 0;
  let hoechstens = 0;
  const holen = (x: number) => new Promise<void>((fertig) => {
    begonnen.push(x);
    zugleich++;
    hoechstens = Math.max(hoechstens, zugleich);
    offen.set(x, () => { zugleich--; offen.delete(x); fertig(); });
  });
  const beende = async (x: number) => { offen.get(x)?.(); await new Promise((r) => setTimeout(r, 0)); };
  return { holen, begonnen, offen, beende, hoechstens: () => hoechstens };
}

describe("Ladereihenfolge der Prüfseite (#1318, Punkt 2)", () => {
  it("die ersten drei gleichzeitig, der Rest erst danach, zu zweit", async () => {
    const v = versuch();
    const lauf = inReihenfolge([1, 2, 3, 4, 5, 6, 7], v.holen);
    await new Promise((r) => setTimeout(r, 0));
    expect(v.begonnen).toEqual([1, 2, 3]);
    await v.beende(1);
    await v.beende(2);
    expect(v.begonnen).toEqual([1, 2, 3]);
    await v.beende(3);
    expect(v.begonnen).toEqual([1, 2, 3, 4, 5]);
    await v.beende(4);
    expect(v.begonnen).toEqual([1, 2, 3, 4, 5, 6]);
    for (const x of [5, 6, 7]) await v.beende(x);
    await lauf;
    expect(v.begonnen).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(v.hoechstens()).toBe(3);
  });

  it("ein Fehler hält die Reihe nicht an", async () => {
    const begonnen: number[] = [];
    await inReihenfolge([1, 2, 3, 4, 5], async (x) => { begonnen.push(x); if (x % 2) throw new Error("x"); });
    expect(begonnen).toEqual([1, 2, 3, 4, 5]);
  });

  it("hört auf, wenn die Seite weg ist", async () => {
    const begonnen: number[] = [];
    let aktiv = true;
    await inReihenfolge([1, 2, 3, 4, 5, 6], async (x) => { begonnen.push(x); if (x === 4) aktiv = false; }, { weiter: () => aktiv });
    /* Nach dem Abbruch beginnt kein weiteres, auch nicht das zweite der Gruppe. */
    expect(begonnen).toEqual([1, 2, 3, 4]);
  });

  it("die Prüfseite der Verträge benutzt sie", () => {
    const q = readFileSync(new URL("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx", import.meta.url), "utf8");
    expect(q).toContain("void inReihenfolge(zuHolen, (b) => {");
    expect(q).toContain("}, { weiter: () => aktiv });");
  });
});
