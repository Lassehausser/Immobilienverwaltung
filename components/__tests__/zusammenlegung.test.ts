import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wohnungsfrage } from "../pruefbildschirm";
import type { Einheitsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Vertraege einer Wohnung zusammenlegen, die Oberflaeche zu ADR 0213
   (Issue #432). Die Entscheidung, was gewaehlt ist und was der Vermieter
   bestaetigen muss, steckt in `wohnungsfrage` und wird hier direkt geprueft.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const ANHAENGEN: Einheitsvorschlag = {
  einheit_id: "e-eg",
  satz: "Die Lage „EG links“ passt zur vorhandenen Einheit „Erdgeschoss links“.",
  zusammenlegung: {
    art: "anhaengen",
    ende: null,
    ende_gekuerzt: false,
    vorgaenger: { id: "mv-alt", mieter: "Maria Schulz", ende_bisher: null, ende_neu: "2024-02-29" },
    aendert: true,
    satz: "Aktuell: Jonas Weber, seit dem 01.03.2024. Vorher: Maria Schulz, bis zum 29.02.2024.",
  },
};

const eingang = (teil: Partial<Parameters<typeof wohnungsfrage>[0]> = {}): Parameters<typeof wohnungsfrage>[0] => ({
  hausWahl: "vorhanden",
  objektId: "o-1",
  vorgeschlagen: "o-1",
  einheitVorschlag: ANHAENGEN,
  wohnungWahlGesetzt: null,
  einheitIdGesetzt: null,
  beginn: "2024-03-01",
  ende: "",
  beginnGelesen: "2024-03-01",
  endeGelesen: "",
  serverZusammenlegung: null,
  ...teil,
});

describe("Die Wohnung ist vorgewaehlt, wenn der Server sie wiedererkennt", () => {
  it("im vorgeschlagenen Haus: vorhanden, die erkannte Wohnung, und die Zusammenlegung will bestaetigt sein", () => {
    const w = wohnungsfrage(eingang());
    expect(w.wohnungWahl).toBe("vorhanden");
    expect(w.einheitId).toBe("e-eg");
    expect(w.vorgeschlageneWohnung).toBe(true);
    expect(w.brauchtBestaetigung).toBe(true);
    expect(w.alsFrueher).toBe(false);
  });

  it("in einem anderen Haus gibt es keinen Wohnungsvorschlag", () => {
    const w = wohnungsfrage(eingang({ objektId: "o-2" }));
    expect(w.wohnungWahl).toBe("neu");
    expect(w.einheitId).toBe("");
    expect(w.zusammenlegung).toBeNull();
  });

  it("bei einem neuen Haus auch nicht", () => {
    expect(wohnungsfrage(eingang({ hausWahl: "neu" })).wohnungWahl).toBe("neu");
  });

  it("was der Vermieter waehlt, gilt vor dem Vorschlag: getrennt ist getrennt", () => {
    const w = wohnungsfrage(eingang({ wohnungWahlGesetzt: "neu" }));
    expect(w.wohnungWahl).toBe("neu");
    expect(w.brauchtBestaetigung).toBe(false);
  });

  it("eine andere Wohnung im selben Haus traegt den Satz des Vorschlags nicht", () => {
    const w = wohnungsfrage(eingang({ einheitIdGesetzt: "e-og" }));
    expect(w.vorgeschlageneWohnung).toBe(false);
    expect(w.zusammenlegung).toBeNull();
  });
});

describe("Die Oberflaeche rechnet die Enden nicht nach", () => {
  it("ein berichtigter Beginn laesst den Vorschlag fallen; dann fragt der Server", () => {
    const w = wohnungsfrage(eingang({ beginn: "2024-04-01" }));
    expect(w.zusammenlegung).toBeNull();
    expect(w.brauchtBestaetigung).toBe(false);
  });

  it("die Rueckfrage des Servers gilt fuer die Auswahl, auf die sie kam", () => {
    const zuvor = wohnungsfrage(eingang({ beginn: "2024-04-01" }));
    const rueckfrage = { art: "bestaetigen" as const, satz: "Diese Einheit hat schon ein Mietverhältnis.", fuer: zuvor.auswahlSchluessel };
    expect(wohnungsfrage(eingang({ beginn: "2024-04-01", serverZusammenlegung: rueckfrage })).brauchtBestaetigung).toBe(true);
    // Andere Wohnung gewaehlt: die alte Rueckfrage ist gegenstandslos.
    expect(wohnungsfrage(eingang({ beginn: "2024-04-01", einheitIdGesetzt: "e-og", serverZusammenlegung: rueckfrage })).vomServer).toBeNull();
  });

  it("die Absage `frueherer_vertrag` fuehrt zum Ablegen", () => {
    const zuvor = wohnungsfrage(eingang({ beginn: "2012-05-01" }));
    const w = wohnungsfrage(eingang({ beginn: "2012-05-01", serverZusammenlegung: { art: "frueher", satz: "…", fuer: zuvor.auswahlSchluessel } }));
    expect(w.alsFrueher).toBe(true);
  });
});

describe("Die drei Faelle aus dem Vorschlag", () => {
  const mit = (z: Einheitsvorschlag["zusammenlegung"]) => wohnungsfrage(eingang({ einheitVorschlag: { ...ANHAENGEN, zusammenlegung: z } }));

  it("anhaengen, ohne dass sich ein Ende aendert: markiert, aber nichts zu bestaetigen", () => {
    const w = mit({ art: "anhaengen", ende: null, ende_gekuerzt: false, vorgaenger: null, aendert: false, satz: "Aktuell: Jonas Weber." });
    expect(w.zusammenlegung?.art).toBe("anhaengen");
    expect(w.brauchtBestaetigung).toBe(false);
  });

  it("frueherer Vertrag: ablegen statt uebernehmen", () => {
    expect(mit({ art: "frueherer_vertrag", nachfolger_id: "mv-neu", satz: "…" }).alsFrueher).toBe(true);
  });

  it("Ueberschneidung: gemeldet, nicht still gekuerzt", () => {
    const w = mit({ art: "ueberschneidung", satz: "…" });
    expect(w.ueberschneidung).toBe(true);
    expect(w.brauchtBestaetigung).toBe(false);
  });

  it("eine Wohnung ohne Mieter: wiedererkannt, sonst nichts", () => {
    const w = mit(null);
    expect(w.vorgeschlageneWohnung).toBe(true);
    expect(w.brauchtBestaetigung || w.alsFrueher || w.ueberschneidung).toBe(false);
  });
});

describe("Was an der Quelle stehen muss", () => {
  const pruef = lies("../pruefbildschirm.tsx");
  it("die Bestaetigung geht nur mit, wenn der Vermieter sie gesetzt hat", () => {
    /* Seit #390 baut `uebernahmeeingabe` die Nutzlast; der Bildschirm gibt
       die Bestaetigung nur mit, wenn sie noetig und gesetzt ist. */
    expect(pruef).toContain("zusammenlegungBestaetigt: brauchtBestaetigung && zusammenlegungBestaetigt,");
    expect(pruef).toContain("...(s.zusammenlegungBestaetigt ? { zusammenlegung_bestaetigt: true } : {})");
  });
  it("die Rueckfragen des Servers sind Rueckfragen und kein Abbruch", () => {
    expect(pruef).toContain('f.code === "zusammenlegung_unbestaetigt" || f.code === "frueherer_vertrag"');
  });

  it("die Einrichtung wartet nicht auf einen frueheren Vertrag", () => {
    const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    /* Seit #390 auch nicht auf einen ohne Pruefbildschirm uebernommenen. */
    expect(seite).toContain("const erledigt = (b: Beleg) => b.vom_nutzer_geprueft || b.frueherer_vertrag === true || b.uebernahme === \"ungeprueft\";");
    /* Seit #655 ueber `fertig`, das auf `erledigt` aufbaut und dazu die eben
       uebernommenen zaehlt. */
    expect(seite).toContain("const fertig = (b: Beleg) => erledigt(b) || uebernommen[b.id] !== undefined;");
    expect(seite).toContain("lesbare.every(fertig)");
  });

  it("nach einer Uebernahme holen beide Seiten die uebrigen Vorschlaege neu", () => {
    expect(lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx")).toContain("vorschlaegeNeuHolen(u.beleg_id);");
    expect(lies("../objekt-aus-unterlagen.tsx")).toContain("vorschlaegeNeuHolen(u.beleg_id);");
  });

  it("welches Mietverhaeltnis gilt, sagt die Marke aus `aktuell`, nicht die Stelle in der Liste", () => {
    expect(lies("../mietverhaeltnisse-erfassung.tsx")).toContain('m.aktuell ? <Statusmarke art="erfolg">aktuell</Statusmarke>');
  });
});
