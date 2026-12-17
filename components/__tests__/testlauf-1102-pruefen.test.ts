import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { kartenansicht } from "../pruefbildschirm";

/* ===========================================================================
   Testlauf 2026-11-02, Pruefbildschirme. Die Seiten ziehen React und Next
   herein; geprueft wird an der Quelle.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Notiz 11: in einem Betrag", () => {
  it("das Haekchen steht immer da, nicht hinter „Anders?“", () => {
    const q = lies("../pruefbildschirm.tsx");
    const weitere = q.slice(q.indexOf("function weitereMoeglichkeiten"), q.indexOf("function betragGeaendert("));
    expect(weitere).toContain("        {gemeinsamHaken}\n        {zuklappbar ? (");
  });
});

describe("Notiz 17: das Abrechnungsjahr hinter dem Info-Knopf", () => {
  it("der Satz geht an den Info-Knopf der Monatsauswahl", () => {
    const r = lies("../rechnungsmaske.tsx");
    expect(r).toContain("info={zeitraumJetzt ? `${ZAHLUNGSFRAGE_TEXT.info}\\n\\n${zeitraumSatz(zeitraumJetzt)}` : ZAHLUNGSFRAGE_TEXT.info}");
    expect(r).toContain("{zeitraumJetzt && !(zahlungsfrage && zahlungsfrage.monate.length > 0) ? <p");
  });
});

describe("Notiz 2: Erfolgsmeldung nach dem Uebernehmen", () => {
  it("die Dokumentseite meldet oben rechts, mit dem Weg zu den offenen", () => {
    const d = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(d).toContain('mitteilen(satz, { text: "Weitere offene Dokumente", href: "/dokumente?stand=offen" });');
    expect(d).toContain('onUebernommen={() => uebernommen("Übernommen. Das Mietverhältnis ist angelegt.")}');
  });
});

describe("Notiz 4: die Leiste unten", () => {
  it("Zusammenfuegen, Dateien und Entfernen hinter „Weitere“", () => {
    const d = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(d).toContain("aria-expanded={weitere}");
    expect(d).toContain("{weitere ? <div");
  });
});

describe("Notiz 10: keine Kaesten ueber den Angaben des Vertrags", () => {
  it("weder „Die Beträge stehen in Mark“ noch „Prüfen Sie die markierten Angaben.“", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q).not.toContain('titel="Die Beträge stehen in Mark"');
    expect(q).not.toContain('"Prüfen Sie die markierten Angaben."');
  });
});

describe("Notiz 14: die gelesene Art bestaetigen", () => {
  it("die gelesene Art steht in der Liste und als Knopf", () => {
    const a = lies("../artwahl.tsx");
    expect(a).toContain("const wahl = BESTAETIGBARE_ARTEN.filter((a) => a !== erwartet);");
    expect(a).toContain("`Als ${DOKUMENTART_TEXT[gelesenAls]} bestätigen`");
  });
});

describe("Notiz 16: die Mitteilung bricht nicht Wort fuer Wort", () => {
  it("der Knopf steht unter dem Satz", () => {
    const m = lies("../mitteilung.tsx");
    const satz = m.indexOf("{e.satz}</span>");
    const knopf = m.indexOf("{e.knopf ? (", satz);
    const schliessen = m.indexOf('aria-label="Mitteilung schließen"');
    expect(satz).toBeGreaterThan(0);
    expect(knopf).toBeGreaterThan(satz);
    expect(knopf).toBeLessThan(schliessen);
  });
});

describe("Notiz 13: die Karte klappt nach der letzten Antwort zu", () => {
  const grund = { nachAntwort: false, weg: "fragen", ohneBlick: false, ohneBlickAbgelehnt: false, ohneBlickUnmoeglich: false, allesPruefen: false, fest: null } as const;
  it("auf der Seite eines Dokuments kommt die Zusammenfassung mit „Anlegen“", () => {
    expect(kartenansicht({ ...grund, alleBeantwortet: true })).toBe("zusammenfassung");
  });
  it("solange eine Frage offen ist, bleiben die Fragen stehen", () => {
    expect(kartenansicht({ ...grund, alleBeantwortet: false })).toBe("fragen");
  });
  it("in der Einrichtung uebernimmt weiter die Seite selbst", () => {
    expect(kartenansicht({ ...grund, ohneBlick: true, alleBeantwortet: true })).toBe("fragen");
  });
});

describe("Notiz 9: die Betraege im Satz zeigen ihre Stelle", () => {
  const klar = lies("../klarzeile.tsx");
  const pruef = lies("../pruefbildschirm.tsx");
  it("Grundsatz macht die genannten Woerter zu Knoepfen", () => {
    expect(klar).toContain("{mitVerweisen(lang && offen ? lang : kurz)}");
  });
  it("Kaltmiete, Betriebs- und Heizkosten verweisen, nur mit Fundstelle", () => {
    expect(pruef).toContain('["Kaltmiete", "kaltmiete_cent"]');
    expect(pruef).toContain('["Heizkosten", "vorauszahlung_heizkosten_cent"]');
    expect(pruef).toContain("ziel?.fundstelle && ziel.schluessel !== g.schluessel");
    expect(pruef).toContain("verweise={verweiseImSatz(g)}");
  });
});

describe("#1525: die Gesamtmiete zeigt ihre Stelle (ADR 0455)", () => {
  const pruef = lies("../pruefbildschirm.tsx");
  it("der Rahmen kommt aus `pruefwerte`, das Wort im Satz fuehrt hin", () => {
    expect(pruef).toContain("vorschlag?.pruefwerte?.gesamtmiete.fundstelle ? [{");
    expect(pruef).toContain('[{ wort: "Gesamtmiete", zeigen: () => onWaehle(GESAMTMIETE) }]');
  });
  it("der Nachbau sagt den Hinweis zur Mark nur an der Kaltmiete, im Wortlaut des Servers", () => {
    const mock = lies("../../app/anbindung/mock.ts");
    expect(mock).toContain('"Der Vertrag steht in DM. Die heutige Miete steht meist in einer späteren Mietanpassung."');
    expect(mock).not.toContain("Bitte selbst eintragen.\",\n");
  });
});

describe("#1530: die Aenderung der Vorauszahlung zeigt ihre Stelle", () => {
  it("Satz und Stichtag bekommen einen Rahmen, solange ihr Abschnitt dasteht", () => {
    const a = lies("../abrechnungspruefung.tsx");
    expect(a).toContain('["vorauszahlungsaenderung", "Änderung der Vorauszahlung"], ["vorauszahlungsaenderung.gilt_ab", "Neue Vorauszahlung gilt ab"]');
  });
});
