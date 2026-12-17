import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { spaeterSeite } from "@/app/spaeter-seite";

/* ===========================================================================
   #1150, letzter Teil:
   - #617: „Später weitermachen“ merkt sich der Server; die Startweiche und
     die Seite „Später“ fuehren auch ohne den Tab auf genau diese Seite.
   - #904: eine nie abgeschickte Station bekommt keine Leiste „wird gelesen“.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Die gemerkte Seite", () => {
  it("nur eine Seite der Einrichtung, nie „Später“ selbst", () => {
    expect(spaeterSeite({ spaeter_weitermachen: { seite: "/einrichtung/upload/mietvertraege/pruefen" } })).toBe("/einrichtung/upload/mietvertraege/pruefen");
    expect(spaeterSeite({ spaeter_weitermachen: { seite: "/einrichtung/spaeter" } })).toBeNull();
    expect(spaeterSeite({ spaeter_weitermachen: { seite: "/start" } })).toBeNull();
    expect(spaeterSeite({ spaeter_weitermachen: null })).toBeNull();
    expect(spaeterSeite({})).toBeNull();
  });
  it("die Startweiche nimmt sie nur, solange die Einrichtung offen ist", () => {
    const q = lies("../../app/page.tsx");
    expect(q).toContain("const gemerkt = stand.weiter ? spaeterSeite(stand) : null;");
    expect(q).toContain("router.replace(gemerkt ?? (stand.weiter ? `/einrichtung/${stand.weiter}` : \"/start\"));");
  });
  it("„Weitermachen“ fragt den Server, wenn der Tab die Seite nicht kennt", () => {
    const q = lies("../../app/einrichtung/spaeter/page.tsx");
    expect(q).toContain("if (ziel === null) ziel = await api().einrichtungsstandLaden().then(spaeterSeite).catch(() => null);");
  });
});

describe("Lesestand", () => {
  it("eine nie abgeschickte Station wird beim Laden nicht beobachtet", () => {
    expect(lies("../lesevorgang.tsx")).toContain("if (s.abgeschickt === false) continue;");
  });
});
