import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { schluesselauswahl } from "../schluesselmarke";

/* ===========================================================================
   Die bestaetigte Praxis belegt den Schluessel der Rechnung vor.

   ADR 0097 verlangt es, ADR 0146 hat den Server dafuer fertig gemacht, und
   die Rechnungsseite sagte trotzdem sechs Tage lang "Waehlen Sie selbst. Eine
   Vorbelegung saehe aus wie eine Entscheidung." - der Satz aus ADR 0021, der
   fuer den Katalog gilt und nicht fuer die Praxis (Issue #110, ADR 0176).

   Geprueft an den Quelldateien, wie in den Nachbartests.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const RECHNUNG = lies("../rechnungsmaske.tsx");
const TABELLE = lies("../positionstabelle.tsx");

describe("Die Rechnungsseite", () => {
  it("holt die geltende Praxis des gewaehlten Objekts, mit den Vorlagen dieser Rechnung", () => {
    /* `?beleg=` seit ADR 0254: dann kommen auch die Vorlagen aus der alten
       Abrechnung und vom Messdienst mit. */
    expect(RECHNUNG).toContain(".umlagepraxisStand(objektId, stichjahr, neu ? undefined : id)");
  });

  it("fuellt den Katalogwert nie ins Feld, sondern bietet ihn als Knopf an (ADR 0254)", () => {
    expect(RECHNUNG).toContain("{vorschlagsknopf(vorschlag)}");
    expect(RECHNUNG).toContain("Freiwillig. Die Abrechnung legt die Verteilerschlüssel gesammelt zur Durchsicht vor.");
  });

  it("nennt die alte Abrechnung als Herkunft (ADR 0254)", () => {
    expect(RECHNUNG).toContain("`${wort}, wie in Ihrer Abrechnung${v.jahr ? ` ${v.jahr}` : \"\"}");
  });

  it("belegt nur aus einer Zeile mit Bestaetigungsdatum vor", () => {
    /* ADR 0097: ohne sichtbare Quelle wird nicht vorbelegt. Eine Zeile ohne
       Datum gibt es in alten Uebungsbestaenden. */
    expect(RECHNUNG).toContain('z.bestaetigtAm !== ""');
  });

  it("nennt Schluessel und Herkunft in einem Satz, ohne Datum und ohne Begruendung (ADR 0506)", () => {
    expect(RECHNUNG).toContain('case "eigene_abrechnung": return `${wort}, wie in Ihrer Abrechnung ${g.giltAbJahr}.`;');
    expect(RECHNUNG).not.toContain("datum(g.bestaetigtAm)");
    expect(RECHNUNG).not.toContain("Begründung damals");
    expect(RECHNUNG).not.toContain("Sie können abweichen");
  });

  it("nennt eine Abweichung von der Praxis, statt sie zu sperren", () => {
    expect(RECHNUNG).toContain("Der gewählte Verteilerschlüssel weicht von Ihrem Verteilerschlüssel in der Abrechnung ${g.giltAbJahr} ab (${wort}).");
  });
});

describe("Die Positionstabelle", () => {
  it("fuehrt 'nicht umlagefaehig' in der Auswahl statt als Kaestchen", () => {
    /* Seit ADR 0410 aus der gemeinsamen, nach Art gruppierten Auswahl. */
    expect(TABELLE).toContain("const SCHLUESSEL = schluesselauswahl();");
    expect(schluesselauswahl()).toContainEqual({ wert: "nicht_umlagefaehig", text: "Nicht umlagefähig, trägt der Vermieter", gruppe: "Trägt der Vermieter" });
    expect(TABELLE).not.toContain("<Kontrollkaestchen");
  });

  /* Der Titel sagte bis zum 2026-10-04 "eine Position ohne Schluessel gibt es
     nicht". Seit Migration 0078 (ADR 0254) gibt es sie; geprueft wird hier
     nur noch, dass das Kaestchen nie "umlagefaehig: true" schickt. */
  it("schickt nie 'umlagefaehig: true'", () => {
    expect(TABELLE).not.toContain("umlagefaehig: true");
    /* Seit #1196 ueber `aendere`, das bei einer Gruppe alle Zeilen nimmt. */
    expect(TABELLE).toContain("aendere({ umlagefaehig: false })");
  });
});
