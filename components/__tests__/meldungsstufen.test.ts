import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   ADR 0307, Issue #798: Meldungen haben vier Stufen. Was nur zur Kenntnis
   ist, steht neutral; was nur zu pruefen ist, steht als Zeile oder Marke
   statt als Kasten; technische Saetze erreichen den Vermieter nicht.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Bereich Rechnung", () => {
  const m = lies("../rechnungsmaske.tsx");
  it("Verdacht und Entwurf sind zur Kenntnis, Offenes eine Zeile", () => {
    expect(m).toContain('<Hinweis art="neutral" titel="Entwurf nicht wiederhergestellt"');
    expect(m).not.toContain('<Hinweis art="pruefen" titel="Noch offen">');
    /* Seit #1198 ohne Zahl und mit dem Verb vorn; seit ADR 0409 im Kasten,
       nicht mehr als Zeile, und „Klar gelesen“ als Erfolg. */
    expect(m).toContain('<Hinweis art="pruefen" titel="Prüfen Sie die markierten Angaben.">');
    expect(m).toContain('<Hinweis art="erfolg" titel="Klar gelesen" />');
  });
  it("in der Dokumentenliste eine Zahl statt eines Kastens", () => {
    /* Seit dem 2026-10-07 ein Schalter mit der Zahl statt einer Zeile. */
    const d = lies("../../app/(anwendung)/dokumente/page.tsx");
    /* Seit dem 2026-10-28 als Filter: die Zahl traegt der Schalterknopf. */
    /* Seit #1197 „offen“, zusammen mit „nicht übernommen“. */
    expect(d).toContain('text="offen" n={offen} stand');
  });
  it("der fehlende Euro-Betrag steht am Feld", () => {
    const a = lies("../anpassungspruefung.tsx");
    expect(a).not.toContain('titel="Kein Betrag in Euro gelesen"');
    expect(a).toContain("Kein Betrag in Euro gelesen. Bitte eintragen.");
  });
});

describe("Pruefseiten", () => {
  it("kein technischer Lesefehler, sondern was zu tun ist", () => {
    expect(lies("../pruefbildschirm.tsx")).not.toContain("{beleg.lesefehler}");
    expect(lies("../abrechnungspruefung.tsx")).not.toContain("{beleg.lesefehler}");
  });
  it("Abweichungen der Anschrift ohne Kasten", () => {
    const p = lies("../pruefbildschirm.tsx");
    expect(p).not.toContain('titel="Der Ort ist anders geschrieben"');
    expect(p).not.toContain('titel="Die Straße ist nur fast gleich"');
  });
});

describe("Abrechnung und Einrichtung", () => {
  it("Hinweise, die nichts anhalten, sind neutral", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx")).toContain('<Hinweis art="neutral" titel="Zur Kenntnis"');
    expect(lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx")).toContain('<Hinweis art="neutral" titel="Kein Vertrag hochgeladen">');
  });
});

describe("Erzeugen der Mieterabrechnung", () => {
  it("nur die Wege, die zum Mangel passen", () => {
    const a = lies("../abrechnung-an-mieter.tsx");
    /* Seit #796 je Mangel ein Weg nach seiner Kennung (ADR 0316); am Satz
       nur noch, wenn die Kennung fehlt. */
    expect(a).toContain('{e.art === "kein_zahlungskonto" ? (');
    expect(a).toContain(': e.art === "profil_fehlt" ? (');
    expect(a).toContain(': e.art === "kein_mieter" && objektId ? (');
  });
});
