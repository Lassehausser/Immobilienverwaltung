import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { kartenansicht } from "../pruefbildschirm";

/* ===========================================================================
   #1716, ADR 0502: unter „Objekt anlegen“ holt die Seite nach jeder Antwort
   den Vorschlag neu, klappt nach der letzten Antwort zu und legt selbst an.
   Ein Vertrag ohne eigene Antwort zeigt weiter die Zusammenfassung mit
   „Anlegen“ (ADR 0417, Punkt 1).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const seite = lies("../objekt-aus-unterlagen.tsx");

const basis = { nachAntwort: false, ohneBlick: true, ohneBlickAbgelehnt: false, allesPruefen: false, fest: null } as const;

describe("Objekt anlegen: nach der Antwort weiter (#1716)", () => {
  it("gibt der Karte den Weg nach der Antwort mit", () => {
    expect(seite).toContain("onVorschlagNeu={(stand) => vorschlagNeu(b.id, stand)}");
    expect(seite).toContain("ohneBlick={ohneBlickFuer(b)}");
    expect(seite).toContain("async function vorschlagNeu(belegId: string, stand?: Rueckfragestand | null) {");
  });

  it("legt nur nach einer eigenen Antwort selbst an", () => {
    expect(seite).toContain("if (!nachAntwortJetzt.current.has(b.id) || erledigt(b)");
    expect(seite).toContain(".vertragUebernehmen(b.id, eingabe)");
    expect(seite).toContain("unmoeglich: !nachAntwort.has(b.id) || unmoeglich(b),");
  });

  it("nach der letzten Antwort: die Karte ist zu", () => {
    expect(kartenansicht({ ...basis, nachAntwort: true, weg: "ohne_pruefseite" })).toBe("zu_nach_antwort");
  });

  it("ohne eigene Antwort und klar gelesen: Zusammenfassung, nie still zu", () => {
    expect(kartenansicht({ ...basis, weg: "ohne_pruefseite", ohneBlickUnmoeglich: true })).toBe("zusammenfassung");
  });

  it("mit einer offenen Frage: die Frage", () => {
    expect(kartenansicht({ ...basis, weg: "fragen", ohneBlickUnmoeglich: true })).toBe("fragen");
  });

  it("die Gruende nach der Antwort stehen an einer Stelle fuer beide Seiten", () => {
    const einrichtung = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    expect(einrichtung).toContain('from "@/app/texte/nach-antwort"');
    expect(seite).toContain('from "@/app/texte/nach-antwort"');
    expect(einrichtung).not.toContain("const GRUND_NOCH_BLICK");
  });
});
