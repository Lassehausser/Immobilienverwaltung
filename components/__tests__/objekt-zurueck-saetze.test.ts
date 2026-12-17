import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { einKlickMoeglich } from "../sauber-gelesen";
import {
  KOSTENZEILEN_WARNUNG,
  saetzeNachDemKlick,
  UNGESPEICHERT_WARNUNG,
  warnungZumZuruecklegen,
} from "../objekt-zurueck";
import type { Belegvorbelegung } from "@/lib/vertrag";

/* ===========================================================================
   ADR 0352, Pruefung von objekt-zurueck, Runde 4: Saetze mit Gegenstand und
   Objekt (ADR 0334, Punkt 4), kein Ein-Klick an einer umgehaengten Rechnung,
   und die Frage vor dem Zuruecklegen einer ohne Karte uebernommenen
   Rechnung. Alles am Verhalten der reinen Funktionen.
   =========================================================================== */

describe("(1) die Saetze nach dem Klick nennen Gegenstand und Objekt", () => {
  it("an der Rechnung", () => {
    const t = saetzeNachDemKlick("rechnung", "Hausweg 2");
    expect(t.nachziehen).toBe("Ihr gespeicherter Entwurf nennt noch Hausweg 2.");
    expect(t.neuLaden).toBe("Die Rechnung ließ sich danach nicht neu laden.");
    expect(t.zuruecklegen).toBe("Die Rechnung ließ sich nicht zurücklegen.");
  });
  it("in der Liste bei einem Dokument, das keine Rechnung ist", () => {
    const t = saetzeNachDemKlick("dokument", "Hausweg 2");
    expect(t.neuLaden).toBe("Das Dokument ließ sich danach nicht neu laden.");
    expect(t.zuruecklegen).toBe("Das Dokument ließ sich nicht zurücklegen.");
  });
});

describe("(2) kein Ein-Klick an einer umgehaengten Rechnung", () => {
  const sauber = { unklar: [] } as unknown as Belegvorbelegung;
  it("solange der Hinweis „Zurück“ zu zeigen ist, erst die Karte oeffnen", () => {
    expect(einKlickMoeglich({ objekt_id: "neu", objekt_umgehaengt_von: "alt", vom_nutzer_geprueft: false }, sauber)).toBe(false);
  });
  it("ohne Umhaengen, oder schon zurueck, bleibt der Ein-Klick", () => {
    expect(einKlickMoeglich({}, sauber)).toBe(true);
    expect(einKlickMoeglich({ objekt_id: "alt", objekt_umgehaengt_von: null }, sauber)).toBe(true);
    expect(einKlickMoeglich({ objekt_id: "alt", objekt_umgehaengt_von: "alt" }, sauber)).toBe(true);
  });
});

describe("(3) Frage vor dem Zuruecklegen", () => {
  it("ohne Karte uebernommen: die Kostenzeilen gehen weg, das sagt die Frage", () => {
    expect(warnungZumZuruecklegen({ ungespeichert: false, uebernahme: "ungeprueft" })).toBe("Die übernommenen Kostenzeilen werden dabei entfernt.");
  });
  it("mit ungespeicherten Eingaben dazu: beide Saetze, nicht mehr", () => {
    const w = warnungZumZuruecklegen({ ungespeichert: true, uebernahme: "ungeprueft" });
    expect(w).toBe(`${UNGESPEICHERT_WARNUNG} ${KOSTENZEILEN_WARNUNG}`);
    expect(w!.split(". ").length).toBe(2);
  });
  it("nur ungespeichert: nur der erste Satz; sonst keine Frage", () => {
    expect(warnungZumZuruecklegen({ ungespeichert: true, uebernahme: "nicht_uebernommen" })).toBe(UNGESPEICHERT_WARNUNG);
    expect(warnungZumZuruecklegen({ ungespeichert: false, uebernahme: "nicht_uebernommen" })).toBeNull();
    expect(warnungZumZuruecklegen({ ungespeichert: false })).toBeNull();
  });
});

describe("Frage bleibt stehen, wenn sich die Warnung waehrend des Fensters aendert (Runde 6)", () => {
  it("der Satz wird beim Oeffnen festgehalten, nicht bei jedem Zeichnen neu gelesen", () => {
    const q = readFileSync(new URL("../objekt-zurueck.tsx", import.meta.url), "utf8");
    expect(q).toContain("const [frage, setFrage] = useState<string | null>(null);");
    expect(q).toContain('? setFrage(warnung) : zurueck()');
    expect(q).toContain("satz={frage}");
    expect(q).not.toContain("fragt && warnung");
  });
});
