import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fassungensaetze } from "@/app/texte/freigegebene-fassungen";
import { kennungVon } from "@/app/anbindung/meldung";
import { ApiFehler } from "@/app/anbindung/typen";
import type { GetroffeneFassung } from "@/lib/vertrag";

/* ===========================================================================
   Speichern an einer uebernommenen Rechnung (ADR 0359, ADR 0358; Issue
   #1039, Server #1084). Lasse in #1039: den Modus nur aus der Maske und nur,
   wenn die Rechnung dort als uebernommen geladen ist; Fehler und Hinweis am
   Knopf; `stand_geaendert` und `schon_uebernommen` laden neu;
   `betrag_gelesen_cent` unveraendert mitschicken; ein Satz fuer freigegebene
   Fassungen beim Anlass „aendern“.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const http = lies("../../app/anbindung/http.ts");
const einKlick = lies("../sauber-gelesen.tsx");

describe("der Modus neu_uebernehmen", () => {
  it("geht nur mit, wenn die Seite es verlangt", () => {
    expect(http).toContain('...(optionen?.neuUebernehmen ? { modus: "neu_uebernehmen" } : {})');
    expect(http).not.toContain('koerper: { ...eingabe, positionen, modus: "neu_uebernehmen" }');
  });

  it("die Maske verlangt es nur an einer als uebernommen geladenen Rechnung", () => {
    /* Seit Runde 3 der Pruefung auch ungeprueft mit Kostenzeilen (neu-laden.ts). */
    expect(maske).toContain("alsEingabe(true), { neuUebernehmen: neuUebernehmenFuer(beleg), ...(neu ? { neueKennung } : {}) });");
  });

  it("der Ein-Klick-Knopf nie", () => {
    expect(einKlick).toContain("api().belegSpeichern(belegId, eingabe!)");
    expect(einKlick).not.toContain("neuUebernehmen");
  });
});

describe("Fehler und Hinweis am Knopf", () => {
  it("oben steht nur noch der Ladefehler", () => {
    expect(maske).toContain("{ladefehler ? (");
    expect(maske).not.toMatch(/setFehler\("Diesen Beleg gibt es nicht\."\)/);
    expect(maske).toContain('setLadefehler(satzZu("gibt_es_nicht_mehr", { gegenstand: "dokument" }));');
  });

  it("der Fehler beim Speichern steht unter der Karte, vor den Knoepfen", () => {
    const fehlerAmKnopf = maske.indexOf("{fehler && !hatMaengel ? (");
    const knoepfe = maske.indexOf('<div className="mt-a4 flex flex-wrap items-center justify-between gap-a3">');
    const karteEnde = maske.lastIndexOf("</Karte>", fehlerAmKnopf);
    expect(fehlerAmKnopf).toBeGreaterThan(-1);
    expect(knoepfe).toBeGreaterThan(fehlerAmKnopf);
    expect(karteEnde).toBeGreaterThan(-1);
  });

  it("die freigegebenen Abrechnungen stehen nach dem Speichern am Knopf, in beiden Ansichten", () => {
    expect(maske).toContain('setFassungshinweis(fassungensaetze(gespeichert.freigegebene_fassungen ?? [], "aendern"));');
    expect(maske.match(/\{nachSpeichern\}/g)).toHaveLength(2);
  });

  it("der Satz nach dem Speichern folgt dem Weg des Servers", () => {
    expect(maske).toContain('if (aenderung === "kopf") return "Gespeichert. Die Kostenzeilen sind unverändert.";');
    expect(maske).toContain('if (aenderung === "neu_uebernommen") return');
    expect(maske).toContain("const satz = gespeichertSatzNach(gespeichert.aenderung, gespeichert.unveraendert);");
  });
});

describe("neu laden bei stand_geaendert und schon_uebernommen", () => {
  it("die Kennung kommt aus dem Rumpf der Absage, nicht aus dem Code", () => {
    const f = new ApiFehler("bereits_bestaetigt", "Die Rechnung hat sich inzwischen geändert.", undefined, undefined, { kennung: "stand_geaendert" });
    expect(kennungVon(f)).toBe("stand_geaendert");
    expect(kennungVon(new ApiFehler("bereits_bestaetigt", "x"))).toBeNull();
    expect(kennungVon(new Error("x"))).toBeNull();
  });

  it("die Maske laedt mit dem Satz neu, der den Neuaufbau ueberlebt", () => {
    /* Seit Befund 2 der Pruefung in components/neu-laden.ts, mit dem Fall ohne Kennung. */
    expect(maske).toContain("maskeNeuLaden(neuLadenSatz(e));");
    expect(maske).toContain("const [nachNeuladen, setNachNeuladen] = useState<string | null>(null);");
  });

  it("der Weg zurueck zum Objekt laedt ohne Satz", () => {
    expect(maske).toMatch(/await onObjektZurueck\?\.\(beleg\.id\);\s+maskeNeuLaden\(\);/);
  });
});

describe("betrag_gelesen_cent (ADR 0358)", () => {
  it("kommt aus der Vorbelegung in die Zeile und geht unveraendert mit, beim Bestaetigen und im Entwurf", () => {
    expect(maske).toContain("betrag_gelesen_cent: p.betrag_gelesen_cent ?? null,");
    expect(maske.match(/\.\.\.\(p\.betrag_gelesen_cent != null \? \{ betrag_gelesen_cent: p\.betrag_gelesen_cent \} : \{\}\),/g)).toHaveLength(2);
  });
});

describe("Saetze zu freigegebenen Fassungen beim Aendern", () => {
  const fassung = (teil: Partial<GetroffeneFassung>): GetroffeneFassung => ({
    fassung_id: "f", abrechnung_id: "a", jahr: 2025, zeitraum_von: "2025-01-01", zeitraum_bis: "2025-12-31",
    mietverhaeltnis_id: "m", bezeichnung: "Einheit 1, Muster", fassung: 1, zustand: "geprueft", beleg: "enthalten", ...teil,
  });

  it("enthalten: mit dem bisherigen Stand gerechnet", () => {
    expect(fassungensaetze([fassung({})], "aendern")).toEqual([
      "Die freigegebene Abrechnung 2025 für Einheit 1, Muster ist mit dem bisherigen Stand dieser Rechnung gerechnet. Soll die Änderung gelten, erstellen Sie dort eine neue Fassung.",
    ]);
  });

  it("fehlt: faellt jetzt in das Jahr", () => {
    expect(fassungensaetze([fassung({ beleg: "fehlt", jahr: 2026 })], "aendern")[0]).toContain("fällt jetzt in das Jahr 2026");
  });

  it("hoechstens zwei Saetze (ADR 0334)", () => {
    for (const s of fassungensaetze([fassung({}), fassung({ beleg: "fehlt", jahr: 2026 })], "aendern")) {
      expect(s.split(/(?<=\.) /).length).toBeLessThanOrEqual(2);
    }
  });
});
