import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/* Nico, 2026-10-28: „Das soll überall sein, dass die einfach rausfliegen,
   wenn sie doppelt sind.“ Jeder Aufruf von `belegHochladen` in der
   Oberflaeche geht durch `ohneKopie` (components/upload.tsx, ADR 0425).
   Kommt ein neuer Weg dazu, der hochlaedt, wird dieser Test rot, bis er es
   auch tut. */
const WURZEL = process.cwd();
function dateien(ordner: string): string[] {
  return readdirSync(join(WURZEL, ordner)).flatMap((n) => {
    const pfad = join(ordner, n);
    if (n === "__tests__" || n === "node_modules" || n === "api" || n === "anbindung") return [];
    return statSync(join(WURZEL, pfad)).isDirectory() ? dateien(pfad) : /\.tsx?$/.test(n) ? [pfad] : [];
  });
}

describe("Doppelte fliegen überall raus (ADR 0425)", () => {
  it("jeder Aufruf von belegHochladen steht in ohneKopie", () => {
    const ohne: string[] = [];
    for (const pfad of [...dateien("app"), ...dateien("components")]) {
      const q = readFileSync(join(WURZEL, pfad), "utf8");
      const aufrufe = q.match(/api\(\)\.belegHochladen\(/g)?.length ?? 0;
      const gefasst = (q.match(/ohneKopie\(await api\(\)\.belegHochladen\(/g)?.length ?? 0)
        + (pfad.endsWith("components/upload.tsx") && q.includes("const ohne = await ohneKopie(angenommen);") ? 1 : 0);
      if (aufrufe > gefasst) ohne.push(`${pfad}: ${aufrufe - gefasst}`);
    }
    expect(ohne, "Diese Stellen laden hoch, ohne die Kopie zu entfernen").toEqual([]);
  });

  it("das andere Objekt bleibt ein Hinweis", () => {
    const q = readFileSync(join(WURZEL, "components/upload.tsx"), "utf8");
    expect(q).toContain('if (gleich?.grund !== "hochgeladen" || gleich.beleg_id === angenommen.beleg_id) return { angenommen };');
  });
});
