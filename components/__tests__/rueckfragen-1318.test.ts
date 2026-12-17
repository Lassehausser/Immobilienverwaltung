import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Rueckfragen, zweiBetraege } from "../rueckfragen";
import type { Rueckfrage, Rueckfragestand } from "@/app/anbindung";

/* ===========================================================================
   Zweig 3 aus dem Plan vom 2026-10-28, Entwurf A bis C von Nico:
   #1239  zwei Betraege an einer Stelle zur Wahl (Rueckfrage und Pruefseite),
   #1241  „Neue Einheit“ antwortet sofort (Test in antwort-auf-pruefseite-351),
   #1318  Antworten nur speichern, den Stand einmal danach,
   #1367  Antworten auf dieselbe Frage nacheinander, es gilt der letzte Klick.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const kaution: Rueckfrage = {
  schluessel: "rueckfrage_wert|kaution_cent|200000/126000", art: "rueckfrage_wert", feld: "kaution_cent",
  satz: "Das System hat zwei verschiedene Werte für die Kaution gefunden. Welcher gilt: 2.000,00 € oder 1.260,00 €?",
  gelesen: null, form: "cent", kandidat: null, auswahl: [], abweichungen: [], berichtigen: false,
  antworten: ["anders"], antwort: null, zaehlt: true, betraege: [200000, 126000],
} as unknown as Rueckfrage;
const stand = (rueckfragen: Rueckfrage[]): Rueckfragestand =>
  ({ weg: "fragen", rueckfragen, offen: rueckfragen.length, felder: [], sperrend: [], gruende: [] }) as unknown as Rueckfragestand;
const zeige = (f: Rueckfrage) => renderToStaticMarkup(createElement(Rueckfragen, {
  belegId: "v1", stand: stand([f]), onBeantwortet: () => {}, onAllesPruefen: () => {},
}));

describe("Zwei Beträge zur Wahl (#1239, Entwurf A)", () => {
  it("erkennt die Frage an zwei Beträgen", () => {
    expect(zweiBetraege(kaution)).toBe(true);
    expect(zweiBetraege({ ...kaution, betraege: [126000] })).toBe(false);
    expect(zweiBetraege({ ...kaution, art: "rueckfrage_haus" } as Rueckfrage)).toBe(false);
  });
  it("zeigt beide Beträge als Knöpfe und „Anderer Betrag“, das Feld noch nicht", () => {
    const html = zeige(kaution);
    expect(html).toMatch(/>2\.000,00\s(€|EUR)<\/button>/);
    expect(html).toMatch(/>1\.260,00\s(€|EUR)<\/button>/);
    expect(html).toContain("Anderer Betrag");
    expect(html).not.toContain("Richtig ist");
  });
  it("ein Klick schickt den Betrag in Cent als Antwort „anders“", () => {
    expect(lies("../rueckfragen.tsx")).toContain('onClick={() => antworte("anders", String(cent))}>{betragEur(cent)}</Knopf>');
  });
});

describe("Zwei Beträge auf der Prüfseite (#1239, Entwurf B)", () => {
  const q = lies("../pruefbildschirm.tsx");
  it("unter dem leeren Feld beide zum Anklicken, bei Kaution, Vorauszahlung und den übrigen Beträgen", () => {
    expect(q).toContain("Im Dokument stehen zwei:");
    expect(q.match(/\{zurWahl\(name\)\}/g)?.length).toBe(3);
  });
  it("ein Klick trägt den Betrag ein, ist einer gewählt, verschwindet die Zeile", () => {
    expect(q).toContain("onClick={() => setzen(name)({ target: { value: texte[i]! } })}");
    expect(q).toContain("if (texte.includes(wert(name))) return null;");
  });
});

describe("Antworten nur speichern und der Reihe nach (#1318, #1367)", () => {
  const r = lies("../rueckfragen.tsx");
  it("die Prüfseite schickt ohne Stand, nicht beim früheren Vertrag", () => {
    expect(lies("../pruefbildschirm.tsx")).toMatch(/<Rueckfragen[\s\S]*?ohneStand\s*\/>/);
    expect(r).toContain('if (!ohneStand || f.art === "rueckfrage_frueher") {');
    expect(r).toContain("ohne_stand: true,");
  });
  it("eine neuere Antwort ersetzt die wartende, die nie losgeht", () => {
    expect(r).toContain("eintrag.wartend?.fertig(null);");
    expect(r).toContain("eintrag.wartend = neu;");
  });
  it("den Stand holt die Seite erst, wenn keine Antwort mehr unterwegs ist", () => {
    expect(r).toContain("if (r && unterwegs.current === 0) {");
  });
  it("ohne `ohneStand` (Abrechnungsprüfung) wie bisher: nach jeder Antwort `onBeantwortet`, Fehler an der Frage", () => {
    expect(r).toContain("await beantwortet.current(r);\n        return r;");
  });
  it("„Ändern“ geht über dieselbe Reihe", () => {
    expect(r).toContain("void senden(frage, null, null).catch(() => {});");
  });
});
