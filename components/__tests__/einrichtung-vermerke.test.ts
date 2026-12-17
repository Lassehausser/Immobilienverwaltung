import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/* ===========================================================================
   Issue #617, Server #965: Vermerke aus der Einrichtung fuer Testlaeufe.
   Sie halten nichts auf, gehen ohne Anmeldung nicht hinaus und nennen nur
   Seiten, die der Server kennt.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

function seitenUnter(ordner: string, praefix: string): string[] {
  const raus: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) raus.push(...seitenUnter(pfad, `${praefix}/${name}`));
    else if (name === "page.tsx") raus.push(praefix);
  }
  return raus;
}

describe("Vermerke der Einrichtung (#617)", () => {
  it("ohne Anmeldung geht kein Vermerk hinaus", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("if (tokenLesen() === null) return;");
  });
  it("jede besuchte Seite einmal, und ein Fehler haelt nichts auf", () => {
    const r = lies("../seitenrahmen.tsx");
    expect(r).toContain('api().einrichtungVermerken({ art: "seite_besucht", seite: pfad }).catch(() => {})');
    expect(r).toContain("vermerkt.current !== pfad");
  });
  it("Spaeter weitermachen mit der Seite, von der es kam", () => {
    expect(lies("../../app/einrichtung/spaeter/page.tsx")).toContain('art: "spaeter_weitermachen", seite: von');
  });
  it("die Pruefseite der Abrechnungen vermerkt, was beim Verlassen offen war", () => {
    const a = lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx");
    expect(a).toContain('usePruefseiteVerlassen("/einrichtung/upload/abrechnung/pruefen", offen.map((b) => b.id));');
    expect(lies("../pruefseite-verlassen.ts")).toContain('art: "pruefseite_verlassen", seite, beleg_id: id');
  });
  it("auch die Pruefseite der Mietvertraege, nicht die Warteseite davor", () => {
    const v = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    expect(v).toContain('usePruefseiteVerlassen("/einrichtung/upload/mietvertraege/pruefen"');
    expect(v.indexOf("usePruefseiteVerlassen(\"")).toBeGreaterThan(v.indexOf("function VertraegePruefseite"));
  });
  it("jede Seite der Einrichtung steht in der Liste des Servers", () => {
    const server = lies("../../lib/server/einrichtungsvermerk.ts");
    const seiten = seitenUnter(new URL("../../app/einrichtung", import.meta.url).pathname, "/einrichtung");
    for (const s of seiten) expect(server).toContain(`'${s}'`);
  });
});
