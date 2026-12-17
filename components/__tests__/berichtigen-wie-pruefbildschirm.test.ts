import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Berichtigen einer erzeugten Abrechnung, im Aufbau des Pruefbildschirms der
   eigenen Abrechnung (Nico, 2026-11-05). Bis dahin machte „Neu erstellen“
   bzw. „Berichtigte Abrechnung erstellen“ aus denselben Angaben dasselbe PDF.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const b = lies("../abrechnung-berichtigen.tsx");
const zeile = lies("../abrechnung-an-mieter.tsx");

describe("Der Bildschirm", () => {
  it("wie der Pruefbildschirm: PDF links, Angaben rechts als Zeilen mit Stift", () => {
    expect(b).toContain('grid gap-a5 tablet:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]');
    expect(b).toContain("<iframe");
    expect(b).toContain("<Klarzeile");
    expect(b).toContain('titel="Welche Angabe stimmt nicht?"');
  });
  it("jede Kostenzeile vom Server, nichts selbst gerechnet", () => {
    expect(b).toContain("m.zeilen.map((z) =>");
    expect(b).toContain("betragEur(z.umgelegtCent)");
    expect(b).toContain("betragEur(z.anteilCent)");
  });
  it("berichtigt an der Quelle: Schluessel an der Position, fuer die ganze Gruppe", () => {
    expect(b).toContain("const ids = p.gruppe?.ids ?? [p.id];");
    expect(b).toContain("api().abrechnungPositionAendern(abrechnungId, id, { umlageschluessel: wert as Umlageschluessel })");
  });
  it("Betrag an der Rechnung, Vorauszahlung am Zahlungsstand, Mietverhaeltnis und Profil auf ihrer Seite", () => {
    expect(b).toContain("Betrag an der Rechnung ändern");
    expect(b).toContain("api().abrechnungZahlungSetzen(abrechnungId, m.mietverhaeltnisId, { ist_cent: cent })");
    expect(b).toContain("/mietverhaeltnisse?mv=");
    expect(b).toContain(': "/einstellungen/zahlungskonto")');
  });
  /* Nico, 2026-11-09: hat das Haus ein eigenes Bankkonto, steht das im Brief
     (ADR 0243), und die Zeile zeigte trotzdem das aus den Profildaten. */
  it("das Bankkonto des Hauses vor dem aus den Profildaten, der Stift zum geltenden", () => {
    expect(b).toContain("api().objekteLaden()");
    expect(b).toContain("if (haus) setKonto({ iban: haus.iban, amHaus: true });");
    expect(b).toContain("else if (profil?.zahlungskonto) setKonto({ iban: profil.zahlungskonto.iban, amHaus: false });");
    expect(b).toContain("zu(konto?.amHaus && objektId");
  });
  /* Nico, 2026-11-09: eine Zeile im Brief kann mehrere Rechnungen tragen
     (ADR 0371); jede ist einzeln zu aendern, nicht nur die erste. */
  it("eine zusammengefasste Zeile nennt jede ihrer Rechnungen", () => {
    expect(b).toContain("(z.zusammengefasstAus ?? [z.kostenzeileId])");
    expect(b).toContain("{rechnungen.map((r) => (");
    expect(b).toContain("{r.lieferant} · {betragEur(r.betrag_cent)}");
  });
  it("nach jeder Aenderung neu gerechnet, damit neu erstellt den neuen Stand nimmt", () => {
    expect(b).toContain("await onGeaendert();");
    expect(zeile).toContain("onGeaendert={async () => { await onStandGeaendert(); await onGeaendert(); }}");
  });
});

describe("An der Zeile", () => {
  it("unter dem Entwurf „Etwas falsch? Berichtigen“ statt „Neu erstellen“", () => {
    const pdf = zeile.slice(zeile.indexOf("{entwurf && ansicht.fassungId === entwurf.id ? ("), zeile.indexOf("Unter einer freigegebenen oder alten Fassung"));
    expect(pdf).toContain("Etwas falsch?");
    expect(pdf).toContain("setBerichtigen(true)");
    expect(pdf).not.toContain('"Neu erstellen"');
  });
  it("die freigegebene auch: Berichtigen oeffnet den Bildschirm, dort steht Lasses Wortlaut", () => {
    expect(zeile).toContain('entwurf ? "Neu erstellen" : "Berichtigte Abrechnung erstellen"');
    expect(zeile).toContain("<AbrechnungBerichtigen");
  });
});

/* Nico, 2026-11-06: in der Auswahl stand der gewaehlte Schluessel kleiner
   als „Schlüssel wählen“. */
describe("Der gewaehlte Schluessel in einer Auswahl", () => {
  const marke = lies("../schluesselmarke.tsx");
  it("in der Schriftgroesse der Auswahl, im Fliesstext klein", () => {
    expect(marke).toContain('${imFeld ? "text-fliess" : "text-klein"}');
    expect(marke).toContain("export function markeFuer(wert: string | null | undefined, imFeld = true)");
    expect(lies("../umlagepraxis.tsx")).toContain("markeFuer(f.schluessel, false)");
  });
});
