import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #744, Antwort von Lasse vom 2026-10-07: auf der Pruefseite
   (`weg: 'pruefseite'`) zwei Arten von Markierung. Was der Server in
   `felder` nennt, steht mit "prüfen" da; was nur unsicher gelesen ist, mit
   der grauen Marke "unsicher gelesen". Die zweite sperrt nie und zaehlt
   nicht als offen. Gewaehlt am 2026-10-07: graue Marke.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const vertrag = lies("../pruefbildschirm.tsx");
const abrechnung = lies("../abrechnungspruefung.tsx");

describe("Pruefseite des Mietvertrags", () => {
  it("nimmt die Felder nur bei weg pruefseite", () => {
    expect(vertrag).toContain('const serverOffen = vorschlag.rueckfragen?.weg === "pruefseite" ? new Set(vorschlag.rueckfragen.felder) : null;');
  });
  it("zeigt ein vom Server offenes Feld mit pruefen, auch klar gelesen", () => {
    expect(vertrag).toContain("if (vomServerOffen(g)) return false;");
    /* Seit #1375 als Pille im Feld ueber `zeilenton`. */
    expect(vertrag).toContain('if (e.serverOffen) return "pruefen";');
    expect(vertrag).toContain("serverOffen: vomServerOffen(g),");
  });
  it("zeigt nur unsicher Gelesenes grau und zaehlt es nicht", () => {
    expect(vertrag).toContain('<Statusmarke art="neutral">unsicher gelesen</Statusmarke>');
    expect(vertrag).toContain("!istKlar(g, befundeDer(g)) && !nurUnsicher(g)).length;");
  });
});

describe("Pruefseite der eigenen Abrechnung", () => {
  it("nennt die Anschrift am Server objekt", () => {
    expect(abrechnung).toContain('(k.z.schluessel === "objekt_strasse" && serverOffen.has("objekt"))');
  });
  it("macht eine vom Server offene Kopfangabe zu pruefen", () => {
    expect(abrechnung).toContain("if (kopfVomServerOffen(k)) return false;");
    expect(abrechnung).toContain('if (kopfVomServerOffen(k)) return "pruefen";');
  });
  it("zeigt nur unsicher Gelesenes grau, an Kopf und Kostenzeile, und zaehlt es nicht", () => {
    expect(abrechnung.match(/<Statusmarke art="neutral">unsicher gelesen<\/Statusmarke>/g)?.length).toBe(2);
    expect(abrechnung).toContain("!kopfKlar(k) && !kopfNurUnsicher(k)).length;");
    expect(abrechnung).toContain("!zeileNurUnsicher(zustand, sonstFertig) && codes.length > 0;");
  });
});
