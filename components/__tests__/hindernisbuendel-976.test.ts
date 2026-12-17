import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Hindernisbuendel } from "@/app/anbindung";
import type { Serverhindernis } from "@/lib/vertrag";
import { buendelSatz, buendelSchluessel, ordnePunkte } from "@/components/hindernisbuendel";
import { katalogvorschlagText, schluesselSatz } from "@/app/texte/hindernisbuendel";

/* ===========================================================================
   ADR 0374, Issue #976: dieselbe Frage der Abrechnung einmal. Ein Buendel des
   Servers tritt an die Stelle seiner Einzelpunkte; mehrere ungepruefte
   Rechnungen werden ein Punkt mit dem Weg in die Sammelpruefung.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const befunde: Serverhindernis[] = [
  { art: "keine_vorauszahlung", mietverhaeltnis: "m1" },
  { art: "zahlungsangabe_fehlt", beleg: "b1", lieferant: "Stadtwerke" },
  { art: "kein_schluessel", position: "p1", beleg: "b1", lieferant: "Stadtwerke", kostenart_code: "wasser" },
  { art: "keine_vorauszahlung", mietverhaeltnis: "m2" },
  { art: "beleg_ungeprueft", beleg: "b3", lieferant: "Hausmeister" },
  { art: "zahlungsangabe_fehlt", beleg: "b2", lieferant: null },
  { art: "kein_schluessel", position: "p2", beleg: "b2", lieferant: null, kostenart_code: "muell" },
  { art: "beleg_ungeprueft", beleg: "b4", lieferant: null },
  { art: "keine_wohnung" } as unknown as Serverhindernis,
];

const gebuendelt: Hindernisbuendel[] = [
  { art: "vorauszahlungen_fehlen", mietverhaeltnisse: ["m1", "m2"] },
  { art: "zahlungsmonate_fehlen", belege: [{ beleg: "b1", lieferant: "Stadtwerke", betrag_cent: 12000 }, { beleg: "b2", lieferant: null, betrag_cent: null }], monate: [] },
  { art: "schluessel_je_kostenart", kostenart_code: "wasser", positionen: ["p1"], belege: [{ beleg: "b1", lieferant: "Stadtwerke" }], rueckfrage: false, katalog_vorschlag: null },
];

describe("Welche Punkte dastehen", () => {
  it("ein Buendel an der Stelle seines ersten Einzelpunkts, die uebrigen entfallen", () => {
    const p = ordnePunkte(befunde, gebuendelt);
    expect(p.map((x) => (x.art === "einzeln" ? `einzeln:${x.index}` : x.art === "buendel" ? buendelSchluessel(x.buendel) : "ungeprueft"))).toEqual([
      "buendel:vorauszahlungen_fehlen",
      "buendel:zahlungsmonate_fehlen",
      "buendel:schluessel_je_kostenart:wasser",
      "ungeprueft",
      /* Fuer „muell“ schickt der Server kein Buendel: der Punkt bleibt einzeln. */
      "einzeln:6",
      "einzeln:8",
    ]);
  });
  it("mehrere ungepruefte Rechnungen ein Punkt, jede einmal", () => {
    const p = ordnePunkte(befunde, gebuendelt).find((x) => x.art === "ungeprueft");
    expect(p).toEqual({ art: "ungeprueft", belege: [{ beleg: "b3", lieferant: "Hausmeister" }, { beleg: "b4", lieferant: null }] });
  });
  it("eine einzige ungepruefte Rechnung bleibt ein Einzelpunkt", () => {
    expect(ordnePunkte([{ art: "beleg_ungeprueft", beleg: "b3", lieferant: null }])).toEqual([{ art: "einzeln", index: 0 }]);
  });
  it("ohne Buendel (Nachbau) steht jeder Punkt fuer sich", () => {
    expect(ordnePunkte(befunde.slice(0, 4)).map((x) => x.art)).toEqual(["einzeln", "einzeln", "einzeln", "einzeln"]);
  });
});

describe("Die Saetze", () => {
  it("der Schluessel nennt die Kostenart, bei mehreren Rechnungen gilt er fuer alle", () => {
    expect(schluesselSatz("Wasser", 1)).toBe("„Wasser“ hat noch keinen Verteilerschlüssel.");
    expect(schluesselSatz("Wasser", 3)).toContain("in 3 Rechnungen");
    expect(buendelSatz(gebuendelt[1])).toBe("Bei diesen Rechnungen fehlt, in welchem Monat sie bezahlt wurden.");
  });
  it("der Vorschlag wie in der Rechnungsmaske", () => {
    expect(katalogvorschlagText("Wohnfläche")).toBe("Wenn nichts anderes vereinbart ist: nach Wohnfläche");
    expect(katalogvorschlagText(null)).toBe("Wenn nichts anderes vereinbart ist: nicht umlagefähig");
  });
});

describe("Die Wege", () => {
  const q = lies("../hindernisbuendel.tsx");
  it("je Liste ein Speichern ueber die Listenroute des Servers", () => {
    expect(q).toContain("await api().zahlungsmonateSetzen(objektId, { antworten });");
    expect(q).toContain("await api().vorauszahlungenEintragen(objektId, jahr, { antworten });");
    expect(q).toContain("await api().schluesselJeKostenartSetzen(objektId, jahr, wert === \"nicht_umlagefaehig\"");
  });
  it("ein unlesbarer Betrag geht nicht als 0 hinaus", () => {
    expect(q).toContain("if (Object.keys(falsch).length > 0) return;");
  });
  it("Maengel des Servers an ihre Zeile, gezaehlt ab 1, die Heizkosten an ihr Feld", () => {
    expect(q).toContain("const zeile = gesendet[t[1] - 1];");
    expect(q).toContain('return t[2] === "heizkosten_cent" ? `${zeile}:hk` : zeile;');
  });
  it("im Grenzmonat gehen Monat und Tag mit, damit der Server den Tag prueft", () => {
    expect(q).toContain("[{ beleg_id: r.beleg, bezahlt_im_monat: m, zahlungsdatum: tag[r.beleg] }]");
  });
  it("mehrere ungepruefte Rechnungen fuehren mit Rueckweg in die Sammelpruefung", () => {
    expect(q).toContain('<Textverweis rueckziel="hier" href="/belege/pruefen"');
  });
  it("der Pruefschritt gibt die Buendel weiter", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx")).toContain("gebuendelt={p.gebuendelt}");
    expect(lies("../hinderniswege.tsx")).toContain("gruppiere(ordnePunkte(befunde, gebuendelt)).map((punkt) => {");
  });
});

/* Testlauf Abrechnung vom 2026-11-04, Fassung 1: je Rechnung eine Gruppe,
   je Kostenart eine Zeile, der Vorschlag als Pille. */
describe("Schluessel je Rechnung gruppiert", () => {
  const schluessel = (code: string, belege: string[]): Hindernisbuendel => ({
    art: "schluessel_je_kostenart",
    kostenart_code: code,
    positionen: [`p-${code}`],
    belege: belege.map((b) => ({ beleg: b, lieferant: "Stadtkämmerei" })),
    rueckfrage: false,
    katalog_vorschlag: null,
  });

  it("dieselbe Rechnung wird eine Gruppe an der Stelle der ersten, die Reihenfolge sonst bleibt", async () => {
    const { gruppiere } = await import("@/components/hinderniswege");
    const punkte = [
      { art: "buendel" as const, buendel: schluessel("grundsteuer", ["b1"]) },
      { art: "einzeln" as const, index: 0 },
      { art: "buendel" as const, buendel: schluessel("muell", ["b1"]) },
      { art: "buendel" as const, buendel: schluessel("wasser", ["b2", "b1"]) },
    ];
    const g = gruppiere(punkte);
    expect(g.map((x) => x.art)).toEqual(["gruppe", "einzeln", "gruppe"]);
    expect(g[0].art === "gruppe" && g[0].buendel.map((b) => b.art === "schluessel_je_kostenart" && b.kostenart_code)).toEqual(["grundsteuer", "muell"]);
  });

  /* Seit dem 2026-11-09 eine Zeile je Kostenart, ohne Kopf je Rechnung
     (Nico): Absender und „Rechnung öffnen“ stehen unter der Kostenart. */
  it("eine Zeile je Kostenart, ohne Kopf darueber", () => {
    const quelle = readFileSync(new URL("../hindernisbuendel.tsx", import.meta.url), "utf8");
    expect(quelle).not.toContain("schluesselGruppenSatz");
    expect(quelle).toContain('{r.lieferant ?? "Rechnung"}');
    expect(quelle).toContain('<span className="font-semibold">{name}</span>');
  });

  it("die Pille", async () => {
    const { vorschlagPille } = await import("@/app/texte/hindernisbuendel");
    expect(vorschlagPille("Wohnfläche")).toBe("nach Wohnfläche übernehmen");
    expect(vorschlagPille(null)).toBe("nicht umlagefähig übernehmen");
  });
});

/* Seit dem 2026-11-09 bleibt ein gewaehlter Schluessel stehen, mit Haken und
   der Wahl in der Auswahl, solange die Seite offen ist (Nico). */
describe("Ein gewaehlter Schluessel bleibt sichtbar", () => {
  const zeile = readFileSync(new URL("../hindernisbuendel.tsx", import.meta.url), "utf8");
  const wege = readFileSync(new URL("../hinderniswege.tsx", import.meta.url), "utf8");
  it("die Zeile zeigt die Wahl und einen Haken", () => {
    expect(zeile).toContain("value={gewaehlt ?? \"\"}");
    expect(zeile).toContain("<IconHaken groesse={16} />");
    expect(zeile).toContain("onGewaehlt?.(b, wert);");
  });
  it("die Liste fuehrt erledigte Kostenarten unten weiter", () => {
    expect(wege).toContain("const erledigt = gewaehlt.filter((x) => !nochOffen.has(x.b.kostenart_code)).map((x) => x.b);");
    expect(wege).toContain('<li key="schluessel:gewaehlt"');
  });
});
