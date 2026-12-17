import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { seitlich } from "../knopf";

/* ===========================================================================
   2026-10-06: `px-a4` stand im gemeinsamen Teil jedes Knopfes und setzte
   sich in der Stilvorlage gegen `px-a2` und `px-a3` durch. Der stille Knopf
   hatte 24px statt 8px, und ein Abstand von aussen wirkte nie.
   =========================================================================== */

describe("Seitlicher Innenabstand der Knoepfe", () => {
  it("je Art einer", () => {
    expect(seitlich("primaer", "")).toBe("px-a4");
    expect(seitlich("sekundaer", "text-klein")).toBe("px-a4");
    expect(seitlich("still", "")).toBe("px-a2");
  });
  it("keiner, wenn der Aufrufer selbst einen mitgibt", () => {
    expect(seitlich("sekundaer", "px-a3 text-klein")).toBe("");
    expect(seitlich("still", "text-klein pl-a3")).toBe("");
    expect(seitlich("still", "-ml-a2")).toBe("px-a2");
  });
  it("der gemeinsame Teil traegt keinen", () => {
    const q = readFileSync(new URL("../knopf.tsx", import.meta.url), "utf8");
    const gemeinsam = q.slice(q.indexOf("const gemeinsam ="), q.indexOf("const nachArt"));
    expect(gemeinsam).not.toMatch(/px-a\d/);
  });
});
