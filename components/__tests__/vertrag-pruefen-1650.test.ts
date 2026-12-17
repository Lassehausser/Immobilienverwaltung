import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kurzsatz } from "@/app/texte/vertragsbefunde";
import { listeWieImVertrag, personenText, wieImVertrag } from "../pruefbildschirm";
import { HAKEN_INFO } from "../vertragsanpassungen";

/* #1650, Entwurf mit Nico am 2026-11-11 (Punkt 4: der Satz in den
   Infoknopf). Sollwerte aus dem Issue. */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const pruef = lies("../pruefbildschirm.tsx");

describe("1. Kopf mit Rangfolge", () => {
  it("Name und „prüfen“ vorne, die Werkzeuge leise in einer Zeile darunter", () => {
    expect(pruef).toContain('<div className="flex basis-full flex-wrap items-baseline gap-x-a5 gap-y-a1">');
    expect(pruef).toContain("<DateienDesDokuments beleg={beleg} onGeaendert={onEntfernt} leise />");
    const verbinden = lies("../dokumente-verbinden.tsx");
    expect(verbinden).toMatch(/leise \? \(\s*<Textknopf[^>]*className="text-klein text-text\/70">\s*Zusammenfügen/);
    /* Auf der Dokumentseite bleibt der Knopf aus #920. */
    expect(verbinden).toContain('<Knopf art="sekundaer" groesse="klein" onClick={oeffnen} disabled={laeuft}>');
    expect(lies("../dokument-dateien.tsx")).toContain("leise ? `Dateien (${dateien.length})`");
  });
});

describe("2. Hinweise ohne „Mehr“", () => {
  it("der Prüfbildschirm des Vertrags zeigt den Satz ganz", () => {
    expect(pruef).toMatch(/text=\{kurztext\}\s*ganz/);
    expect(lies("../klarzeile.tsx")).toContain("const lang = ganz ? undefined");
  });

  it("Kaution: ein kurzer Satz mit dem Grund", () => {
    const b = {
      art: "vertrag_kaution_hoch",
      text: "Die Kaution ist 1.950,00 € bei 500,00 € Kaltmiete, also mehr als drei Monatsmieten. Entweder ist eine Ziffer verlesen, oder die Klausel ist nach § 551 BGB unwirksam.",
    } as never;
    expect(kurzsatz(b)).toBe("1.950,00 € Kaution sind mehr als drei Kaltmieten zu je 500,00 €. Ist eine Ziffer verlesen?");
  });
});

describe("3. Reihenfolge des Vertrags", () => {
  const z = (schluessel: string, seite?: number, oben?: number) =>
    ({ schluessel, fundstelle: seite === undefined ? null : { seite, kasten: { oben: oben ?? 0 } } });

  it("Anschrift und Lage oben, dann nach Seite und Höhe, ohne Stelle am Ende", () => {
    const zeilen = [
      z("vermieter", 1, 5), z("objekt_strasse", 1, 30), z("einheit_bezeichnung", 1, 35),
      z("beginn", 1, 70), z("kaltmiete_cent", 1, 50), z("kaution_cent", 2, 10),
      z("mieter_vorname", 1, 12), z("vorauszahlung_betriebskosten_cent", 1, 55), z("zimmer"),
    ];
    expect(wieImVertrag(zeilen).map((g) => g.schluessel)).toEqual([
      "objekt_strasse", "einheit_bezeichnung",
      "vermieter", "mieter_vorname", "kaltmiete_cent", "vorauszahlung_betriebskosten_cent", "beginn",
      "kaution_cent",
      "zimmer",
    ]);
  });

  it("die Garage steht an ihrer Stelle zwischen den Beträgen, ohne Stelle nach der Kaltmiete", () => {
    const sache = (art_code: string, seite?: number, oben?: number) =>
      ({ art_code, bezeichnung: null, betrag: "", schluessel: `mietsache.${art_code}`, fundstelle: seite === undefined ? null : { seite, kasten: { oben, links: 0, breite: 1, hoehe: 1 } } }) as never;
    const zeilen = [z("objekt_strasse", 1, 30), z("kaltmiete_cent", 1, 50), z("vorauszahlung_betriebskosten_cent", 1, 60), z("kaution_cent", 2, 10)];
    expect(listeWieImVertrag(zeilen, [sache("garage", 1, 55)]).map((e) => e.schluessel))
      .toEqual(["objekt_strasse", "kaltmiete_cent", "sache:mietsache.garage", "vorauszahlung_betriebskosten_cent", "kaution_cent"]);
    expect(listeWieImVertrag(zeilen, [sache("keller")]).map((e) => e.schluessel))
      .toEqual(["objekt_strasse", "kaltmiete_cent", "sache:mietsache.keller", "vorauszahlung_betriebskosten_cent", "kaution_cent"]);
  });

  it("die Hauptliste steht so", () => {
    expect(pruef).toContain("const hauptzeilen = wieImVertrag(hauptzeilenFest);");
    /* Nebeneinander nur die Paare aus ZEILEN. */
    expect(pruef).toContain("bloeckeDerListe(hauptliste, hauptpaare).map(");
  });
});

describe("4. Kästchen der Mieterhöhung", () => {
  const q = lies("../vertragsanpassungen.tsx");
  it("sagt, was es tut, ohne „vorbelegt“; der Rest im Infoknopf", () => {
    expect(q).toContain("beschriftung={`${schreibenName(a)} gehört zu diesem Vertrag`}");
    expect(q).not.toContain("vorbelegt\" : \"\"");
    expect(q).toContain("<Info beschriftung=\"Was der Haken bewirkt\" text={HAKEN_INFO} />");
    expect(HAKEN_INFO).toContain("Ohne Haken wird es nicht mit diesem Vertrag übernommen");
  });
});

describe("5. Zusammenfassung", () => {
  it("nennt alle Personen", () => {
    expect(personenText(["Anna Muster", "Ben Muster"])).toBe("Anna Muster und Ben Muster");
    expect(personenText(["Anna Muster", "", "Ben Muster", "Carl Beispiel"])).toBe("Anna Muster, Ben Muster und Carl Beispiel");
    expect(personenText([""])).toBe("");
    expect(pruef).toContain('["Mieter", personenText([`${vorname} ${nachname}`.trim(), ...weitere.map((p) => `${p.vorname} ${p.nachname}`.trim())]) || "—"]');
  });

  it("„Alle Angaben ansehen“ als Knopf neben „Anlegen“", () => {
    expect(pruef).toContain('<Knopf art="sekundaer" onClick={zusammenfassung.onAendern}>Alle Angaben ansehen</Knopf>');
    expect(pruef).not.toContain("<Textknopf onClick={zusammenfassung.onAendern}>Ändern</Textknopf>");
  });
});
