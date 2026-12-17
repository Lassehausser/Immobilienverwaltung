import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #1554 (ADR 0493): eine Einheit mit Mietverhaeltnis entfernen.
   - Zuerst fragt der Server und nennt die Mieter; geschrieben wird nichts.
   - Nach „Entfernen bestaetigen“ geht dieselbe Aenderung mit
     `entfernen_bestaetigt` noch einmal, die Schluessel unveraendert.
   - Die Einheit verschwindet erst, wenn der Server zustimmt.
   - Eine Absage steht an der Einheit.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
const typen = lies("../../app/anbindung/typen.ts");

describe("Einheit entfernen", () => {
  it("die alte Ankuendigung ist weg", () => {
    expect(seite).not.toContain("Die Einheit geht mit");
  });
  it("mit Mietverhaeltnis fragt zuerst der Server", () => {
    expect(seite).toContain("if (mvZahl > 0) einheitEntfernenSenden(form);");
    expect(seite).toContain('e.code === "einheit_entfernen_frage"');
  });
  it("der Satz kommt vom Server, die Schluessel gehen unveraendert zurueck", () => {
    expect(seite).toContain("frage ? frage.meldung");
    expect(seite).toContain("einheitEntfernenSenden(form, frage?.schluessel)");
    expect(seite).toContain("...(bestaetigt ? { entfernen_bestaetigt: bestaetigt } : {})");
    expect(typen).toContain("entfernen_bestaetigt?: string[];");
  });
  it("keine sofortige Vorschau: ausgeblendet wird erst nach der Antwort", () => {
    const f = seite.slice(seite.indexOf("function einheitEntfernenSenden"), seite.indexOf("/* Speichern und Abbrechen unter einem geöffneten Block."));
    expect(f).not.toContain("vorschau(");
    expect(f.indexOf("await api().objektSpeichern(")).toBeLessThan(f.indexOf("setBearbeitung((b)"));
  });
  it("eine Absage steht an der Einheit", () => {
    expect(seite).toContain("<Maengelliste fehler={absage} />");
  });
  it("die Antwort gilt nur fuer die Einheit, an der gefragt wurde (Pruefung)", () => {
    expect(seite).toContain("const frage = entfernenFrage?.fuer === form.schluessel ? entfernenFrage : null;");
    expect(seite).toContain('setBearbeitung((b) => (b?.art === "einheit" && b.schluessel === fuer ? null : b));');
  });
  it("der Knopf sagt, was er tut", () => {
    expect(seite).toContain('"Entfernen bestätigen"');
    expect(seite).toContain('"Wird geprüft …"');
  });
});
