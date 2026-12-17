import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mitAntwort } from "../mit-antwort";

/* ===========================================================================
   Der Vorschlag „nicht umlegen“ an einer Zeile Abrechnungsdienst (ADR 0360,
   Issue #858, Server #1088). Lasse: der Knopf neben der Rueckfrage setzt nur
   die Antwort in der Maske; der Vorschlag beantwortet die Rueckfrage nicht,
   Bestaetigen verlangt sie weiter. Die Antwort auf das Speichern traegt den
   Vorschlag nie; wer ihn daraus neu setzt, verliert ihn.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("woher der Vorschlag kommt", () => {
  it("aus der Zeile der Vorbelegung, sonst neben dem gespeicherten Entwurf", () => {
    expect(maske).toContain("nichtUmlegen: zeile?.nicht_umlegen ?? nichtUmlegen ?? null,");
    expect(maske).toContain("formAusEntwurf(stand.entwurf, undefined, true, stand.nicht_umlegen, stand.vertragslage);");
    /* Seit ADR 0475 mit der Nummer der gelesenen Zeile (`stelle`). */
    expect(maske).toContain("positionAusEntwurf(p, zeilen?.[i], zeilen ? zeilen[i]?.stelle ?? i + 1 : undefined, nichtUmlegen?.[i])");
  });

  it("nicht aus der Antwort auf das Speichern", () => {
    const speichern = maske.slice(maske.indexOf("async function speichern("), maske.indexOf("/* Der Satz an einer Angabe"));
    expect(speichern).not.toContain("nicht_umlegen");
    expect(speichern).not.toContain("formAusEntwurf(");
  });

  it("die Vorbelegung zu einem gewaehlten Objekt nimmt ihn mit der Zeile mit", () => {
    expect(maske).toContain("v.entwurf.positionen.map((pos, i) => positionAusEntwurf(pos, v.zeilen[i], v.zeilen[i]?.stelle ?? i + 1))");
  });
});

describe("was der Knopf tut", () => {
  const anfang = maske.indexOf("{p.nichtUmlegen ? (");
  const block = maske.slice(anfang, maske.indexOf("<Radiogruppe", anfang));

  it("steht in der Rueckfrage, vor den Antworten", () => {
    const rueckfrage = maske.indexOf('<Hinweis art="pruefen" titel="Rückfrage"');
    expect(anfang).toBeGreaterThan(rueckfrage);
    expect(block.length).toBeGreaterThan(0);
  });

  it("zeigt den Satz des Servers und heisst nach seiner Wirkung", () => {
    expect(block).toContain("{p.nichtUmlegen.satz}");
    expect(block).toContain("Nicht umlegen");
  });

  /* Pruefung von rechnungsmaske-server, Befund 6: bis dahin setzte der
     Knopf nur die Antwort, und neben einem verteilenden Schluessel wies das
     Bestaetigen ab. Jetzt wie die Wahl „nicht umlagefaehig“ im Schluessel. */
  it("setzt Antwort und Schluessel ueber mitAntwort, und speichert nichts", () => {
    expect(block).toContain('onClick={() => aenderePosition(p.schluessel, mitAntwort(p, "nicht_umlagefaehig"))}');
    expect(block).not.toContain("speichern(");
  });

  it("aus einem verteilenden Schluessel wird „nicht umlagefaehig“, mit Antwort", () => {
    const zeile = { kostenart_code: "abrechnungsdienst", umlageschluessel: "wohnflaeche" };
    expect({ ...zeile, ...mitAntwort(zeile, "nicht_umlagefaehig") }).toEqual({
      kostenart_code: "abrechnungsdienst", umlageschluessel: "nicht_umlagefaehig", klaerung_antwort: "nicht_umlagefaehig",
    });
  });

  it("an einer Kostenart ohne Rueckfrage keine Antwort, wie bisher", () => {
    expect(mitAntwort({ kostenart_code: "schornsteinfeger" }, "nicht_umlagefaehig")).toEqual({ umlageschluessel: "nicht_umlagefaehig" });
  });

  it("bei „nicht umlagefaehig“ steht der Kasten gar nicht da (#1645)", () => {
    expect(maske).toContain('&& p.umlageschluessel !== "nicht_umlagefaehig" && !rueckfrageErlassen.includes(p.kostenart_code) ? (');
  });

  it("die Antwort bleibt Pflicht: das Formular bestaetigt nichts von selbst", () => {
    /* `aenderePosition` setzt den Merker wie jede Aenderung. */
    expect(maske).toMatch(/function aenderePosition\(schluessel: string, teil: Partial<PositionForm>\) \{\s+geaendert\(\);/);
  });
});
