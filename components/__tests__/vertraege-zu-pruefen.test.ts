import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { vertragZuPruefen } from "../dokumentstand";
import type { Beleg } from "@/app/anbindung";

/* Nico, 2026-10-28: „Wo finde ich diese Verträge, die hochgeladen wurden,
   aber nicht geprüft oder als Einheit angelegt wurden?“ */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const beleg = (x: Partial<Beleg>) => ({ kostenbeleg: false, vom_nutzer_geprueft: false, frueherer_vertrag: false, dokumentart: "mietvertrag", ...x }) as Beleg;

describe("Mietverträge prüfen", () => {
  it("nimmt gelesene, ungeprüfte Mietverträge und sonst nichts", () => {
    expect(vertragZuPruefen(beleg({}))).toBe(true);
    expect(vertragZuPruefen(beleg({ vom_nutzer_geprueft: true }))).toBe(false);
    expect(vertragZuPruefen(beleg({ frueherer_vertrag: true }))).toBe(false);
    expect(vertragZuPruefen(beleg({ dokumentart: null }))).toBe(false);
    expect(vertragZuPruefen(beleg({ kostenbeleg: true }))).toBe(false);
  });
  it("die Seite prüft ohne zu lesen", () => {
    const seite = lies("../../app/(anwendung)/dokumente/vertraege/page.tsx");
    expect(seite).toContain("alle.filter(vertragZuPruefen)");
    expect(seite).toContain("<ObjektAusUnterlagen belegIds={ids} ohneLesen />");
    const lesen = lies("../objekt-aus-unterlagen.tsx");
    expect(lesen).toContain("const [lesen, setLesen] = useState(!ohneLesen);");
    expect(lesen.indexOf("if (ohneLesen) {")).toBeLessThan(lesen.indexOf('await api().uploadStufeAbschliessen("stammdaten");'));
  });
  it("die Dokumente führen dorthin, wenn etwas wartet", () => {
    const dokumente = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(dokumente).toContain("const vertraegeOffen = gezeigt.some(vertragZuPruefen);");
    /* Seit dem 2026-10-28 kein eigener Schalter mehr, sondern ueber
       „nicht übernommen“, wie „Alle prüfen“ ueber „zu prüfen“. */
    expect(dokumente).not.toMatch(/<Link href="\/dokumente\/vertraege"/);
    /* Seit #1197 ueber „offen“, neben „Alle Rechnungen prüfen“. */
    /* Seit dem 2026-11-05 beide als kleiner Nebenknopf (Lasse, ADR 0468). */
    /* Seit #1578 (2026-11-09) nicht am Handy: Vertraege prueft man am Computer. */
    expect(dokumente).toMatch(/\{vertraegeOffen \? \([\s\S]*?<Verweisknopf href="\/dokumente\/vertraege" art="sekundaer" groesse="klein" className=\{"nicht-am-handy " \+ PRUEFKNOPF\}>\s*Alle Mietverträge prüfen/);
  });
});

describe("„zu prüfen“ filtert, und „Alle prüfen“ fragt nicht nach Objekten", () => {
  it("die Sammelprüfung nimmt die Auswahl aus der Adresse", () => {
    const s = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
    expect(s).toContain('return q.get("objekt") ? `objekt:${q.get("objekt")}` : q.get("alle") === "1" ? "alle" : "";');
    expect(s).toContain('const auswahl: Auswahl | null = auswahlGesetzt');
  });
});
