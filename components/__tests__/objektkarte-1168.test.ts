import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { zuTun } from "../objektkarte";

/* Die Objektkarte (#1168, Mischung aus J5 und J6): „Zu tun“ aus den offenen
   Punkten des Servers, nicht aus einer Zaehlung der Belege in der Seite. */

describe("Zu tun auf der Objektkarte", () => {
  it("fasst je Text zusammen und zaehlt einen Beleg einmal, auch wenn er mehrfach genannt ist", () => {
    const z = zuTun([
      { art: "beleg_ungeprueft", beleg: "b1", lieferant: null },
      { art: "beleg_ungeprueft", beleg: "b1", lieferant: null },
      { art: "beleg_ungeprueft", beleg: "b2", lieferant: null },
      { art: "keine_vorauszahlung", mietverhaeltnis: "m1" },
    ] as never);
    expect(z).toEqual([
      { text: "Belege prüfen", art: "beleg_ungeprueft", faelle: 2 },
      { text: "Vorauszahlung fehlt", art: "keine_vorauszahlung", faelle: 1 },
    ]);
  });

  it("zaehlt ein Mietverhaeltnis einmal, auch wenn derselbe Vertrag zwei nennt", () => {
    const z = zuTun([
      { art: "mietverhaeltnis_ungeprueft", mietverhaeltnis: "m1", beleg: "v1" },
      { art: "mietverhaeltnis_ungeprueft", mietverhaeltnis: "m2", beleg: "v1" },
    ] as never);
    expect(z).toEqual([{ text: "Mietverhältnis prüfen", art: "mietverhaeltnis_ungeprueft", faelle: 2 }]);
  });

  it("zaehlt nichts an einem Punkt fuer das ganze Haus (Nachpruefung 2026-10-30)", () => {
    expect(zuTun([{ art: "keine_rechnung" }] as never)).toEqual([{ text: "Keine geprüfte Rechnung", art: "keine_rechnung", faelle: null }]);
  });

  it("ohne offene Punkte gibt es keine Zeile", () => {
    expect(zuTun([])).toEqual([]);
  });
});

describe("Objektliste", () => {
  const seite = readFileSync("app/(anwendung)/objekte/page.tsx", "utf8");
  const karte = readFileSync("components/objektkarte.tsx", "utf8");

  it("liest die offenen Punkte vom Server und zaehlt keine Belege selbst", () => {
    expect(seite).toContain("api().offenePunkteLesen()");
    expect(seite).not.toContain("belegOffen");
    expect(seite).not.toContain("belegeAuflisten");
  });

  it("nimmt Frist und Namen des Jahres von der Abrechnung zum faelligen Zeitraum", () => {
    expect(seite).toContain("a.zeitraum_von === p.zeitraum.von");
    expect(karte).toContain("abrechnung?.frist_ende");
    expect(karte).toContain("abrechnungsjahr(abrechnung)");
  });

  it("sagt bei einem laufenden Jahr nicht, dass die Abrechnung erstellt werden kann", () => {
    expect(karte).toContain("punkte?.laufend ? NICHTS_OFFEN : ALLES_GEPRUEFT");
    expect(karte).toContain("punkte?.laufend ? jahrLaeuft(datum(punkte.zeitraum.bis)) : NICHTS_FEHLT");
  });
});
