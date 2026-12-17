import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { nochNichtGeprueft } from "@/app/texte/pruefenseite";

/* Nico, 2026-11-12: unter „Zur Kenntnis“ stand der lange Satz des Servers
   und darunter jede ungepruefte Rechnung. Jetzt eine Zeile mit Infoknopf,
   ein Knopf zur Sammelpruefung, die Liste erst auf „Anzeigen“. */
const seite = readFileSync(new URL("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx", import.meta.url), "utf8");
const zeile = seite.slice(seite.indexOf("function UngeprueftZeile"));

describe("Zur Kenntnis: ungepruefte Rechnungen kurz", () => {
  it("eine Zeile mit der Zahl, der lange Satz im Infoknopf", () => {
    expect(nochNichtGeprueft(1)).toBe("Eine Rechnung ist noch nicht geprüft.");
    expect(nochNichtGeprueft(10)).toMatch(/^10 Rechnungen sind noch nicht geprüft\.$/);
    expect(zeile).toContain("<Info beschriftung=\"Was heißt „noch nicht geprüft“?\" text={meldung} />");
    expect(seite).toContain('h.art === "belege_ungeprueft" ? null : h.meldung');
  });
  it("ein Knopf zur Sammelpruefung des Objekts", () => {
    expect(zeile).toContain('<Verweisknopf href={rechnungenPruefenPfad(objektId)} rueckziel="hier" groesse="klein">Prüfen</Verweisknopf>');
  });
  it("die einzelnen Rechnungen erst auf „Anzeigen“", () => {
    expect(zeile).toContain("const [offen, setOffen] = useState(false);");
    expect(zeile).toContain("{offen ? (");
    expect(zeile).toContain("aria-expanded={offen}");
  });
});
