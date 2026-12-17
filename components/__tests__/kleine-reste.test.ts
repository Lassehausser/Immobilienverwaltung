import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Drei kleine Reste der Serverrunden: #511 (die Summe kommt vom Server),
   #591 (Hinweise am Haus in den Finanzen), #582 (Bezahlt-Haken unter "Alle").
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("#511: die Tabelle addiert nicht", () => {
  const tabelle = lies("../positionstabelle.tsx");
  it("zeigt die Summe des Servers und keine eigene", () => {
    expect(tabelle).toContain("betragEur(abrechnung.umlagefaehig_gesamt_cent)");
    expect(tabelle).not.toMatch(/\.reduce\(/);
  });
  it("den Vorwegabzug als zweite Zeile, nur wenn er nicht 0 ist", () => {
    expect(tabelle).toContain("abrechnung.vorwegabzug_gesamt_cent > 0");
  });
  it("die Anbindung reicht beide Felder durch", () => {
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toContain("umlagefaehig_gesamt_cent: e.umlagefaehig_gesamt_cent");
    expect(http).toContain("vorwegabzug_gesamt_cent: e.vorwegabzug_gesamt_cent");
  });
});

describe("#591: Hinweise am Haus", () => {
  it("stehen ueber den Kosten", () => {
    const seite = lies("../../app/(anwendung)/finanzen/[id]/page.tsx");
    expect(seite).toContain("(objekt.hinweise ?? []).map((h, i) => <p key={i}>{h}</p>)");
    expect(seite.indexOf("objekt.hinweise")).toBeLessThan(seite.indexOf('titel="Betriebskosten nach Art"'));
  });
});

describe("#582: Bezahlt auch unter Alle", () => {
  it("dieselbe Zelle wie bei den Rechnungen, nur an Kosten", () => {
    const seite = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(seite).toContain("zelle: (b) => (b.kostenbeleg ? bezahltSpalte.zelle(b) : \"—\"),");
  });
});
