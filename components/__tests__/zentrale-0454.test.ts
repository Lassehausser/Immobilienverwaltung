import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Beleg, Objekt, OffenePunkteJeObjekt } from "@/app/anbindung";
import { objektWarnungen } from "../objekt-punkte";

/* ADR 0454 (Testlauf 2026-11-02): die Zentrale aus Ueberblick und To-dos, und
   das Warndreieck nur mit dem, was die Abrechnung anhaelt. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const haus = {
  id: "o1",
  bezeichnung: "Haus",
  heizungsart: null,
  einheiten: [
    { id: "e1", bezeichnung: "EG", wird_vermietet: true, mietverhaeltnisse: [{ id: "m1", aktuell: true, beendet: false }] },
    { id: "e2", bezeichnung: "OG", wird_vermietet: true, mietverhaeltnisse: [{ id: "m2", aktuell: false, beendet: true }, { id: "m3", aktuell: true, beendet: false }] },
    { id: "e3", bezeichnung: "OG", wird_vermietet: true, mietverhaeltnisse: [] },
  ],
} as unknown as Objekt;

const offen = (hindernisse: unknown[]) =>
  [{ objekt_id: "o1", jahr: 2025, zeitraum: { von: "2025-01-01", bis: "2025-12-31" }, laufend: false, hindernisse }] as unknown as OffenePunkteJeObjekt[];

describe("Warndreieck (ADR 0454, Punkt 5)", () => {
  it("Heizung, doppelter Name und Einheit ohne Mietverhaeltnis zaehlen nicht", () => {
    expect(objektWarnungen(haus, [], [])).toEqual([]);
  });
  it("gleiche Punkte als eine Zeile, jede Einheit einmal", () => {
    const w = objektWarnungen(haus, offen([
      { art: "vorauszahlung_geleistet_offen", mietverhaeltnis: "m1" },
      { art: "vorauszahlung_geleistet_offen", mietverhaeltnis: "m2" },
      { art: "vorauszahlung_geleistet_offen", mietverhaeltnis: "m3" },
      { art: "keine_rechnung" },
    ]), []);
    expect(w.map((x) => x.text)).toEqual([
      "Geleistete Vorauszahlung offen: EG und OG",
      "Im Abrechnungszeitraum ist noch keine Rechnung erfasst.",
    ]);
    expect(w[0].jahr).toBe(2025);
  });
  it("eine Rechnung, die der Server schon nennt, zaehlt nicht ein zweites Mal", () => {
    const rechnung = { id: "b1", objekt_id: "o1", kostenbeleg: true, lieferant: "Stadtwerke", bruttobetrag_cent: null, kostenart: null, positionen: [] } as unknown as Beleg;
    const genannt = objektWarnungen(haus, offen([{ art: "beleg_ungeprueft", beleg: "b1", lieferant: "Stadtwerke" }]), [rechnung]);
    expect(genannt.filter((x) => x.rechnungen)).toEqual([]);
  });
});

describe("Aufbau der Zentrale (ADR 0454)", () => {
  /* Ohne Kommentare: die Begruendungen nennen die alten Abschnitte. */
  const start = lies("../start-uebersicht.tsx").replace(/\/\*[\s\S]*?\*\//g, "");
  it("Ueberblick und To-dos, ohne die weggefallenen Abschnitte", () => {
    expect(start).toContain(">Überblick</h2>");
    expect(start).toContain("To-dos");
    for (const weg of ["Was Ihre Aufmerksamkeit braucht", "Auf einen Blick", "Zuletzt erfasst", "Zu einem Objekt …", "Nächste Abrechnung"]) {
      expect(start).not.toContain(weg);
    }
  });
  it("die Summe der Kosten kommt aus dem Kern", () => {
    expect(start).toContain('import { summeCent } from "@/lib/rechnen";');
  });
  it("die Seitenleiste zeigt keinen Anzeigenamen", () => {
    expect(lies("../hauptnavigation.tsx")).not.toContain("setAnzeigename");
  });
});
