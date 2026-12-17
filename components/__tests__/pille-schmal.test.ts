import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* Nachpruefung 2026-10-30: in einem schmalen Feld deckte die Pille den Wert
   zu („1560,0“). Ab 15 rem steht sie im Feld, darunter seit dem 2026-11-02
   unter dem Feld: neben der Beschriftung brach diese um, und das Feld stand
   tiefer als sein Nachbar (Testlauf, Notizen 5 bis 7). */

const f = readFileSync(new URL("../feld.tsx", import.meta.url), "utf8");

describe("Pille im schmalen Feld", () => {
  it("das Feld ist ein Container", () => {
    expect(f).toContain('<div className={`${pilleAn ? "@container/feld " : ""}${className}`}>');
  });
  it("im Feld nur ab 15 rem, sonst unter dem Feld", () => {
    expect(f).toContain("hidden items-center @min-[15rem]/feld:flex`}><Pruefpille art={pillenArt} /></span>");
    expect(f).toContain('<span className="mt-a2 flex @min-[15rem]/feld:hidden"><Pruefpille art={pillenArt} /></span>');
    /* Die Kopfzeile traegt keine Pille mehr, sonst stuenden zwei Felder
       nebeneinander wieder auf verschiedenen Hoehen. */
    const kopf = f.slice(f.indexOf("<div data-feldkopf"), f.indexOf('<div className="relative flex items-center">'));
    expect(kopf).not.toContain("Pruefpille");
    expect(f).toContain('"@min-[15rem]/feld:pr-[7.25rem]!"');
  });
});
