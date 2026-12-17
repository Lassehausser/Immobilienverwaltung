import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Rueckfragen } from "../rueckfragen";
import type { Rueckfrage, Rueckfragestand } from "@/app/anbindung";

/* ===========================================================================
   #911 (ADR 0390), die Anzeige zur Serverhaelfte aus #1231 und #1232:
   - die Postleitzahl aus einem anderen Vertrag derselben Anschrift als
     Vorschlag, in der Kurzabfrage und auf der Pruefseite, nie still;
   - die Seite, die der Vordruck offen laesst, als Wahl;
   - keine Etage mehr in den Masken.
   Knapp, mit Nico am 2026-10-23 abgestimmt.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
function frage(teil: Partial<Rueckfrage>): Rueckfrage {
  return {
    schluessel: "x", art: "rueckfrage_wert", feld: "objekt_plz", satz: "Welche Postleitzahl?", gelesen: null, form: "text",
    kandidat: null, auswahl: [], abweichungen: [], berichtigen: false, antworten: ["anders"], antwort: null, zaehlt: true,
    ...teil,
  } as Rueckfrage;
}
const stand = (f: Rueckfrage): Rueckfragestand => ({ weg: "fragen", rueckfragen: [f], offen: 1, felder: [], gruende: [] });
const karte = (f: Rueckfrage) => renderToStaticMarkup(createElement(Rueckfragen, {
  belegId: "v1", stand: stand(f), onBeantwortet: () => {}, onAllesPruefen: () => {},
}));
const VORSCHLAG = { wert: "76133", beleg_id: "v2", ausschnitt: "Musterstraße 1, 76133 Karlsruhe", satz: "Ein anderer Vertrag nennt 76133." };

describe("Kurzabfrage: Postleitzahl aus einem anderen Vertrag", () => {
  it("fragt mit dem Vorschlag, zuerst „Ja“, daneben „Andere“ und woher", () => {
    const html = karte(frage({ vorschlag: VORSCHLAG }));
    expect(html).toContain("Postleitzahl des Objekts: 76133?");
    expect(html).toContain(">Ja<");
    expect(html).toContain(">Andere<");
    expect(html).toContain('href="/dokumente/v2"');
    /* Das Eingabefeld steht noch nicht offen. */
    expect(html).not.toContain("Richtig ist");
  });
  it("ohne Vorschlag wie bisher", () => {
    const html = karte(frage({}));
    expect(html).toContain("Welche Postleitzahl?");
    expect(html).toContain("Richtig ist");
  });
  it("„Ja“ schickt die Zahl als Antwort anders", () => {
    expect(lies("../rueckfragen.tsx")).toContain('onClick={() => antworte("anders", plzVorschlag.wert)}>Ja</Knopf>');
  });
});

describe("Kurzabfrage: Seite offen", () => {
  it("je Seite ein Knopf, dazu „keine“, die Lage nur in der Frage", () => {
    const html = karte(frage({ feld: "einheit_bezeichnung", gelesen: "DG", seiten: ["links", "Mitte", "rechts"], antworten: ["stimmt", "anders"] }));
    expect(html).toContain("DG – welche Seite?");
    for (const s of ["links", "Mitte", "rechts", "keine"]) expect(html).toContain(`>${s}<`);
    expect(html).not.toContain("Nein, richtig ist");
  });
  it("die Seite geht mit der Lage als Antwort anders, „keine“ ist stimmt", () => {
    const q = lies("../rueckfragen.tsx");
    expect(q).toContain('antworte("anders", `${lageOhneSeite} ${seite}`.trim())');
    expect(q).toContain('onClick={() => antworte("stimmt")}>keine</Knopf>');
  });
});

describe("Pruefseite", () => {
  const p = lies("../pruefbildschirm.tsx");
  it("ein Knopf neben der leeren Postleitzahl, der sie ins Feld traegt", () => {
    expect(p).toContain('felder.objekt_plz?.vorschlag_aus_dokument && wert("objekt_plz").trim() === ""');
    expect(p).toContain("onClick={() => void plzGetippt({ target: { value: felder.objekt_plz!.vorschlag_aus_dokument!.wert } })}");
  });
  it("die Seiten als kleine Knoepfe neben der Lage, solange keine gewaehlt ist", () => {
    /* Nicht nach einer Antwort der Kurzabfrage (Pruefung, Runde 1). */
    expect(p).toContain('const seiten = name === "einheit_bezeichnung" && !felder.einheit_bezeichnung?.aus_antwort ? felder.einheit_bezeichnung?.seite_offen ?? [] : [];');
    expect(p).toContain("if (seiten.length > 0 && wert(name).trim() === ohneSeite) {");
  });
});

describe("Keine Etage mehr in den Masken", () => {
  it("Objektformular, Uebersicht und Abschluss zeigen sie nicht", () => {
    expect(lies("../objektformular.tsx")).not.toContain('beschriftung="Etage"');
    expect(lies("../objekt-uebersicht.tsx")).not.toContain('bezeichnung="Etage"');
    expect(lies("../../app/einrichtung/abschluss/page.tsx")).not.toContain('bezeichnung="Etage"');
  });
});
