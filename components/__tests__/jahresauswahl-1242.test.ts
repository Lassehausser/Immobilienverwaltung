import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { REITER, teileJahre } from "../jahresauswahl";

/* #1242: 25 Wirtschaftsjahre brachen als Reiter in zwei Zeilen um. Die
   juengsten bleiben Reiter, die aelteren stehen in der Liste „Früher“. */
const von = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

describe("Jahresauswahl der Finanzen", () => {
  it("bis zu fünf Jahre: nur Reiter, keine Liste", () => {
    expect(teileJahre(von(2022, 2026))).toEqual({ reiter: von(2022, 2026), aeltere: [] });
    expect(teileJahre([2026])).toEqual({ reiter: [2026], aeltere: [] });
  });

  it("2002 bis 2026: die jüngsten fünf als Reiter, die älteren absteigend in der Liste", () => {
    const { reiter, aeltere } = teileJahre(von(2002, 2026));
    expect(REITER).toBe(5);
    expect(reiter).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(aeltere[0]).toBe(2021);
    expect(aeltere[aeltere.length - 1]).toBe(2002);
    expect(aeltere).toHaveLength(20);
  });

  it("die Reihenfolge des Servers spielt keine Rolle", () => {
    expect(teileJahre([2026, 2019, 2024, 2025, 2020, 2023]).reiter).toEqual([2020, 2023, 2024, 2025, 2026]);
  });

  it("beide Finanzseiten nehmen die Jahresauswahl statt eigener Reiter", () => {
    for (const seite of ["../../app/(anwendung)/finanzen/page.tsx", "../../app/(anwendung)/finanzen/[id]/page.tsx"]) {
      const q = readFileSync(new URL(seite, import.meta.url), "utf8");
      expect(q).toContain("<Jahresauswahl");
      expect(q).not.toContain('beschriftung="Wirtschaftsjahr"');
    }
  });
});
