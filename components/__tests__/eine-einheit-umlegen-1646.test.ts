import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { UMLEGEN_FRAGE } from "@/app/texte/umlagevereinbarung";

/* ===========================================================================
   #1646 (ADR 0496): Im Haus mit einer Einheit fragt die Rechnungsmaske je
   Position nur „Auf den Mieter umlegen?“ mit Ja und Nein statt „Wie wird
   verteilt?“. Die Einheit zaehlt der Server (`einzige_einheit`).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");

describe("Haus mit einer Einheit: Ja oder Nein", () => {
  it("die Frage heisst so", () => {
    expect(UMLEGEN_FRAGE).toBe("Auf den Mieter umlegen?");
  });
  it("die Einheit kommt vom Server, die Maske zaehlt nicht", () => {
    expect(maske).toContain("setEinzigeEinheit(stand.einzige_einheit)");
    expect(maske).not.toMatch(/einheiten\.length === 1/);
  });
  it("Ja geht direkt auf die eine Einheit, mit Antwort der Rueckfrage", () => {
    expect(maske).toContain('umlageschluessel: "direktzuordnung", einheit_id: einzigeEinheit, ...(rueckfrage ? { klaerung_antwort: "umlagefaehig" as const } : {})');
  });
  it("Nein ist nicht umlagefaehig, mit Antwort der Rueckfrage", () => {
    expect(maske).toContain('umlageschluessel: "nicht_umlagefaehig", ...(rueckfrage ? { klaerung_antwort: "nicht_umlagefaehig" as const } : {})');
  });
  it("zurueck gelesen: nicht umlagefaehig ist Nein, jeder andere Schluessel Ja, keiner offen", () => {
    expect(maske).toContain('return !s ? null : s === "nicht_umlagefaehig" ? "Nein" : "Ja";');
  });
  it("kein zweiter Kasten fuer die Rueckfrage", () => {
    expect(maske).toContain('k?.umlagefaehigkeit === "klaerung_erforderlich" && !einzigeEinheit\n');
  });
  it("sonst bleibt die Liste", () => {
    expect(maske).toContain('beschriftung: "Wie wird verteilt?",');
  });
  it("der Nachbau nennt die eine Einheit wie der Server", () => {
    const mock = lies("../../app/anbindung/mock.ts");
    expect(mock).toContain("einzige_einheit: einzigeEinheitImMock(");
    expect(mock).toContain("o.einheiten.length === 1 ? o.einheiten[0].id : null");
  });
});
