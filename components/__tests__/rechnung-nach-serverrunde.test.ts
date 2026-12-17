import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { belegOffen, type Beleg } from "@/app/anbindung";

/* ===========================================================================
   Die Rechnungsseite nach Lasses Serverrunde aus dem Lauf vom 2026-10-02:
   Objekt aus dem Eingang (#578), Vorbelegung aus der Lesung (#584), Entwurf
   am Server (#580), Schluessel freiwillig (#581), "bezahlt im
   Abrechnungsjahr" (#582), 0,00 € und Aufteilung (#586).

   Geprueft an den Quelldateien wie in den Nachbartests, dazu `belegOffen`
   als reine Funktion.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const SEITE = lies("../rechnungsmaske.tsx");
const HTTP = lies("../../app/anbindung/http.ts");
const LISTE = lies("../../app/(anwendung)/dokumente/page.tsx");

const beleg = (teil: Partial<Beleg>): Beleg => ({
  id: "b1",
  erstellt_am: "2026-10-02",
  name: "Rechnung",
  objekt_id: "o1",
  lieferant: "Stadtwerke",
  rechnungsnummer: null,
  rechnungsdatum: "2025-01-08",
  zahlungsdatum: null,
  bruttobetrag_cent: 6306,
  notiz: null,
  vom_nutzer_geprueft: true,
  original_dateiname: null,
  groesse_bytes: null,
  medientyp: null,
  status: "gelesen",
  ocr_konfidenz: null,
  positionen: [],
  erklaerte_art: null,
  kostenbeleg: true,
  dokumentart: "rechnung",
  lesefehler: null,
  paket: null,
  ...teil,
});

describe("belegOffen", () => {
  const position = {
    id: "p1",
    beleg_id: "b1",
    kostenart_code: "wasserversorgung",
    betrag_cent: 6306,
    leistungszeitraum_von: "2025-01-01",
    leistungszeitraum_bis: "2025-12-31",
    umlageschluessel: null,
    einheit_id: null,
    klaerung_antwort: "" as const,
    betraege_je_einheit: {},
  };

  it("zaehlt den fehlenden Verteilerschluessel nicht mehr (ADR 0254)", () => {
    expect(belegOffen(beleg({ positionen: [position] }))).toEqual([]);
  });

  it("verlangt bei 0,00 € keine Kostenart (ADR 0260)", () => {
    expect(belegOffen(beleg({ bruttobetrag_cent: 0, positionen: [] }))).toEqual([]);
    expect(belegOffen(beleg({ bruttobetrag_cent: 100, positionen: [] }))).toContain("Mindestens eine Kostenart");
  });

  it("zaehlt ein fehlendes Objekt weiter als offen (#578)", () => {
    expect(belegOffen(beleg({ objekt_id: null, positionen: [position] }))).toContain("Objekt auswählen");
  });
});

describe("Entwurf am Server (#580, ADR 0255)", () => {
  it("speichert ohne Haken als Entwurf, nicht mehr nur als Zuruecknehmen", () => {
    expect(SEITE).toContain("api().belegEntwurfSpeichern(id, alsEntwurf())");
    expect(SEITE).toContain("Als Entwurf speichern");
    expect(SEITE).toContain("speichern(false)");
  });

  it("haelt Lasses Reihenfolge ein: erst der Entwurf, nur bei 409 zuruecknehmen", () => {
    const stelle = HTTP.indexOf("async belegEntwurfSpeichern");
    const rumpf = HTTP.slice(stelle, stelle + 900);
    expect(rumpf.indexOf("return await schreiben()")).toBeLessThan(rumpf.indexOf("belegBestaetigungZuruecknehmen"));
    expect(rumpf).toContain('e.code !== "bereits_bestaetigt"');
  });

  it("bleibt nach dem Speichern auf der Seite und sagt, was geschah", () => {
    expect(SEITE).toContain("Gespeichert und als geprüft markiert.");
    expect(SEITE).toContain("Als Entwurf gespeichert.");
    const anfang = SEITE.indexOf("async function speichern()");
    const rumpf = SEITE.slice(anfang, SEITE.indexOf("const maengelDerPosition"));
    expect(rumpf).not.toContain("router.push");
  });
});

describe("Vorbelegung aus der Lesung (#584, ADR 0261)", () => {
  it("liest beim Oeffnen Entwurf vor Vorbelegung", () => {
    const entwurf = SEITE.indexOf("if (stand.entwurf)");
    const vorbelegung = SEITE.indexOf("else if (stand.vorbelegung)");
    expect(entwurf).toBeGreaterThan(-1);
    expect(vorbelegung).toBeGreaterThan(entwurf);
  });

  it("zeigt eine Kostenart ohne Unterkasten und ohne eigenes Betragsfeld", () => {
    expect(SEITE).toContain("if (!einzeln) {");
    expect(SEITE).toContain("betrag_cent: (einzeln ? bruttoCent : centAusMitVorzeichen(p.betrag)) ?? 0"); // seit #1092
  });

  it("nennt, warum keine Kostenart vorgeschlagen ist, und bietet die Kandidaten an", () => {
    expect(SEITE).toContain("{p.warum}");
    expect(SEITE).toContain("Infrage kommen:");
  });
});

describe("Objekt aus dem Eingang (#578)", () => {
  it("fragt, wenn kein Objekt zugeordnet ist", () => {
    expect(SEITE).toContain("Zu welchem Objekt gehört diese Rechnung?");
  });

  it("haengt um, bevor bestaetigt wird, statt am Server abgewiesen zu werden", () => {
    expect(SEITE).toContain("await api().belegZuordnen(id, objektId);");
  });
});

describe("Bezahlt im Abrechnungsjahr (#582, ADR 0253)", () => {
  it("fragt kein Pflichtdatum mehr ab", () => {
    expect(SEITE).not.toContain("Pflicht bei diesem Objekt.");
    /* Seit ADR 0355 (#1081) nach dem Monat gefragt, nicht nach dem Jahr. */
    expect(SEITE).toContain("beschriftung={ZAHLUNGSFRAGE_TEXT.frage}");
    expect(SEITE).not.toContain("`Bezahlt im Abrechnungsjahr ${");
  });

  it("der Haken in der Liste geht ueber die eigene Route, nicht ueber das Bestaetigen", () => {
    expect(LISTE).toContain("api().belegZahlungSetzen(neu.id, zahlung)");
    expect(LISTE).not.toContain("api().belegSpeichern(");
  });
});
