import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Nico, 2026-10-27: „Jedes Mal, wenn rechts über ein Feld gehovert wird,
   sollte das links im Dokument angezeigt werden. Es ist nur dann okay, dass
   links nicht der richtige Ort angezeigt wird, wenn das System wirklich gar
   nichts für das Feld gelesen hat.“

   Eine Zeile ohne Fundstelle hatte keinen Ausloeser. Wer von einer Zeile mit
   Stelle auf sie fuhr, sah links weiter den Rahmen der vorigen - eine
   falsche Stelle. Jetzt waehlt jede Zeile beim Zeigen und beim Fokus: ihre
   Stelle oder keine. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const DATEIEN = ["../pruefbildschirm.tsx", "../vertragsmieter.tsx", "../blattpruefer.tsx", "../rueckfragen.tsx"];

describe("Darüberfahren ohne gelesene Stelle", () => {
  it("keine Zeile lässt die Stelle der vorigen stehen", () => {
    for (const d of DATEIEN) {
      const q = lies(d);
      expect(q, d).not.toMatch(/onMouseEnter=\{(?!onWaehle \?)[^}]*\? \(\) => onWaehle[^}]*\) : undefined\}/);
      expect(q, d).not.toMatch(/onFocus=\{(?!onWaehle \?)[^}]*\? \(\) => onWaehle[^}]*\) : undefined\}/);
    }
  });
  it("ohne Stelle wird keine gewählt, nicht die vorige behalten", () => {
    expect(lies("../pruefbildschirm.tsx")).toContain("onMouseEnter={() => onWaehle(g.fundstelle ? g.schluessel : null)}");
    expect(lies("../blattpruefer.tsx")).toContain("onMouseEnter={() => onWaehle(fundstelle ? schluessel : null)}");
    expect(lies("../vertragsmieter.tsx")).toContain("onMouseEnter={() => onWaehle(m?.fundstelle ? p.schluessel : null)}");
    expect(lies("../rueckfragen.tsx")).toContain("return !onWaehle ? {} : { onMouseEnter: () => onWaehle(s), onFocus: () => onWaehle(s) };");
  });
});
