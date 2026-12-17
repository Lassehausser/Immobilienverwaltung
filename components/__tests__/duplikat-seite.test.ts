import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { Beleg } from "@/app/anbindung";
import type { DieselbeDatei, GebuendelterDoppelverdacht } from "@/lib/vertrag";
import { mockClient } from "@/app/anbindung/mock";
import {
  GRUNDSATZ,
  HANDLUNGSSATZ,
  NEBENEINANDER,
  behaltenZiel,
  duplikatSeite,
  duplikatfall,
  duplikatsatz,
  entfernenText,
  handlungssatz,
  hatPruefung,
  uebernommenOhnePruefungSatz,
  kopfsatz,
  exemplare,
} from "../duplikat";
import { doppelmarkeText } from "../doppelmarke";
import { dokumentstand } from "../dokumentstand";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Die Duplikat-Seite (ADR 0367): welche Exemplare in welcher Reihenfolge,
   und welche Knoepfe an welchem Exemplar. Die Reihenfolge kommt aus
   `erstes_exemplar` und aus der Reihenfolge der Liste; verglichen wird
   nichts. Dazu die drei Faelle im Nachbau und die Verweise dorthin.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

type Zeile = Pick<Beleg, "id" | "vom_nutzer_geprueft" | "dieselbe_datei" | "doppelverdacht" | "kostenbeleg" | "uebernahme"
  | "dokumentart" | "geltende_art" | "frueherer_vertrag" | "erklaerte_art" | "bestaetigte_art">;
const zeile = (id: string, teil: Partial<Zeile> = {}): Zeile => ({
  id, vom_nutzer_geprueft: false, dieselbe_datei: null, doppelverdacht: null, kostenbeleg: true, dokumentart: "rechnung", erklaerte_art: null, ...teil,
});
const datei = (beleg_id: string, teil: Partial<DieselbeDatei> = {}): DieselbeDatei => ({
  grund: "hochgeladen", beleg_id, name: "Rechnung", original_dateiname: "messdienst.pdf",
  hochgeladen_am: "2026-10-12T10:00:00Z", objekt_id: "haus", objekt_name: null, ...teil,
});
const verdacht = (...ids: string[]): GebuendelterDoppelverdacht => ({
  fruehere: ids.map((belegId) => ({
    belegId, grund: "rechnungsnummer" as const, lieferant: "Messdienst", rechnungsnummer: "4711",
    rechnungsdatum: "2026-09-30", bruttobetragCent: 12345,
  })),
});

describe("Der Fall folgt dem Wort der Marke", () => {
  it("dieselbe Datei vor dem Verdacht, der Verdacht vor der Datei aus einem anderen Objekt", () => {
    const faelle = [
      zeile("a", { dieselbe_datei: datei("b") }),
      zeile("a", { dieselbe_datei: datei("b"), doppelverdacht: verdacht("c") }),
      zeile("a", { doppelverdacht: verdacht("c") }),
      zeile("a", { dieselbe_datei: datei("b", { grund: "uebernommen" }), doppelverdacht: verdacht("c") }),
      zeile("a", { dieselbe_datei: datei("b", { grund: "uebernommen" }) }),
    ];
    expect(faelle.map(duplikatfall)).toEqual(["dieselbe_datei", "dieselbe_datei", "verdacht", "verdacht", "uebernommen"]);
    const marke = { dieselbe_datei: "Duplikat", verdacht: "vermutlich Duplikat", uebernommen: "Ist das ein Duplikat?" } as const;
    for (const f of faelle) expect(doppelmarkeText(f)).toBe(marke[duplikatfall(f)!]);
  });
  it("bestaetigt oder ohne Hinweis: kein Fall", () => {
    expect(duplikatfall(zeile("a", { vom_nutzer_geprueft: true, dieselbe_datei: datei("b") }))).toBeNull();
    expect(duplikatfall(zeile("a"))).toBeNull();
  });
});

describe("Die Reihenfolge, nur aus Angaben des Servers", () => {
  it("dieselbe Datei, geoeffnet am ersten Exemplar: es steht links und heisst Erstes Exemplar", () => {
    const a = zeile("a", { dieselbe_datei: datei("b", { erstes_exemplar: true }) });
    const b = zeile("b", { dieselbe_datei: datei("a", { erstes_exemplar: false }) });
    const r = exemplare(a, [b, a]);
    expect(r.map((e) => [e.beleg.id, e.hier, e.erstes])).toEqual([["a", true, true], ["b", false, false]]);
  });
  it("dieselbe Datei, geoeffnet am spaeteren: das andere steht links", () => {
    const a = zeile("a", { dieselbe_datei: datei("b", { erstes_exemplar: true }) });
    const b = zeile("b", { dieselbe_datei: datei("a", { erstes_exemplar: false }) });
    expect(exemplare(b, [a, b]).map((e) => [e.beleg.id, e.hier, e.erstes])).toEqual([["a", false, true], ["b", true, false]]);
    /* Ohne die Angabe wie vor #1100: das geoeffnete ist das spaetere. */
    const ohne = zeile("b", { dieselbe_datei: datei("a") });
    expect(exemplare(ohne, [a, ohne]).map((e) => e.beleg.id)).toEqual(["a", "b"]);
  });
  it("aus einem anderen Objekt: dieselbe Reihenfolge, aber kein Erstes Exemplar", () => {
    const a = zeile("a", { vom_nutzer_geprueft: true });
    const b = zeile("b", { dieselbe_datei: datei("a", { grund: "uebernommen", erstes_exemplar: false }) });
    expect(exemplare(b, [a, b]).map((e) => [e.beleg.id, e.erstes])).toEqual([["a", false], ["b", false]]);
  });
  it("Verdacht: alle aus fruehere und das geoeffnete, in der Reihenfolge der Liste", () => {
    const b = zeile("b", { doppelverdacht: verdacht("c", "a") });
    const liste = [zeile("a"), zeile("x"), b, zeile("c")];
    expect(exemplare(b, liste).map((e) => [e.beleg.id, e.hier, e.erstes])).toEqual([["a", false, false], ["b", true, false], ["c", false, false]]);
  });
  it("ein eben entferntes anderes faellt weg; ohne Fall keine Exemplare", () => {
    const a = zeile("a", { dieselbe_datei: datei("b", { erstes_exemplar: true }) });
    expect(exemplare(a, [a]).map((e) => e.beleg.id)).toEqual(["a"]);
    expect(exemplare(zeile("a"), [zeile("a")])).toEqual([]);
  });
});

describe("Knoepfe je Exemplar", () => {
  it("Behalten fuehrt in die Pruefung: Rechnung in die Rechnung, sonst auf die Dokumentseite", () => {
    expect(behaltenZiel(zeile("r 1"))).toBe("/belege/r%201");
    expect(behaltenZiel(zeile("v1", { kostenbeleg: false, dokumentart: "mietvertrag" }))).toBe("/dokumente/v1");
    expect(behaltenZiel(zeile("r1", { vom_nutzer_geprueft: true }))).toBeNull();
  });
  it("Entfernen mit den Woertern der Hinweise, nie am bestaetigten, nie bei der Datei aus einem anderen Objekt", () => {
    expect(entfernenText(zeile("a"), "dieselbe_datei")).toBe("Diese Kopie entfernen");
    expect(entfernenText(zeile("a"), "verdacht")).toBe("Diese Rechnung entfernen");
    expect(entfernenText(zeile("a"), "uebernommen")).toBeNull();
    expect(entfernenText(zeile("a", { vom_nutzer_geprueft: true }), "dieselbe_datei")).toBeNull();
  });
  it("der Stand mit den Woertern der Liste: Angebot, frueherer Vertrag, nicht lesbar", () => {
    /* Dieselbe Regel wie die Liste der Dokumente (Pruefrunde 2, Befund 1). */
    const b = (teil: Record<string, unknown>) => mockBeleg({ kostenbeleg: false, dokumentart: "sonstiges", ...teil }) as unknown as Beleg;
    expect(dokumentstand(b({ dokumentart: "angebot" }))).toEqual({ art: "neutral", text: "gelesen" });
    expect(dokumentstand(b({ dokumentart: "mietvertrag", frueherer_vertrag: true }))).toEqual({ art: "neutral", text: "früherer Vertrag" });
    expect(dokumentstand(b({ kostenbeleg: true, dokumentart: "rechnung", lesefehler: "kaputt", lieferant: "" }))).toEqual({ art: "fehler", text: "nicht lesbar" });
    expect(dokumentstand(b({ dokumentart: "mietvertrag" }))).toEqual({ art: "pruefen", text: "zu prüfen" });
    expect(dokumentstand(b({ dokumentart: "angebot", vom_nutzer_geprueft: true }))).toEqual({ art: "erfolg", text: "geprüft" });
    expect(lies("../duplikat-seite.tsx")).toContain("const s = dokumentstand(b);");
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).toContain(
      'import { dokumentstand, rechnungsstand, vertragZuPruefen, zuPruefen } from "@/components/dokumentstand";',
    );
  });
  it("kein Ein-Klick und kein Bestaetigen auf der Seite (ADR 0367, Verworfene Alternativen)", () => {
    const seite = lies("../duplikat-seite.tsx");
    expect(seite).not.toMatch(/SauberGelesen|einKlickMoeglich|belegBestaetigen|bestaetigen\(/);
    expect(seite).toContain(">Behalten</Verweisknopf>");
  });
  it("die Saetze im Wortlaut", () => {
    expect(GRUNDSATZ).toEqual({
      dieselbe_datei: "Dieselbe Datei wurde mehr als einmal hochgeladen.",
      verdacht: "Diese Dokumente zu einem Objekt sehen aus wie dieselbe Rechnung.",
    });
    expect(HANDLUNGSSATZ).toEqual({
      alle: "„Behalten“ öffnet das Exemplar zum Prüfen; bestätigt wird dort.",
      gemischt: "„Behalten“ öffnet ein Exemplar zum Prüfen; die Exemplare ohne Prüfung lassen sich nur entfernen.",
      keins: "Ein nicht geprüftes Exemplar lässt sich hier nur entfernen.",
    });
  });
  it("die Saetze: hoechstens zwei, kein Bitte, kein Original", () => {
    for (const g of Object.values(GRUNDSATZ)) {
      for (const h of Object.values(HANDLUNGSSATZ)) {
        const s = `${g} ${h}`;
        expect(s.match(/[.?!](\s|$)/g)?.length).toBeLessThanOrEqual(2);
        expect(s).not.toMatch(/Bitte|Original|Beleg|Blatt/);
      }
    }
  });
});

describe("Behalten nur, wo es eine Pruefung gibt (Nico am 2026-10-14)", () => {
  const dok = (teil: Partial<Zeile>) => zeile("d", { kostenbeleg: false, ...teil });
  it("mit Pruefung: Rechnung, offener Vertrag, offene eigene Abrechnung, offene Art", () => {
    expect(hatPruefung(zeile("r"))).toBe(true);
    expect(hatPruefung(dok({ dokumentart: "mietvertrag" }))).toBe(true);
    expect(hatPruefung(dok({ dokumentart: "eigene_abrechnung" }))).toBe(true);
    expect(hatPruefung(dok({ dokumentart: "rechnung", erklaerte_art: "betriebskostenabrechnung", bestaetigte_art: null }))).toBe(true);
    /* Art schon bestaetigt, wie am Server: mit Kosten ist sie ein
       Kostenbeleg und wird in der Rechnung geprueft (`istKostenbeleg`). */
    expect(hatPruefung(zeile("r", { dokumentart: "hausgeldabrechnung", erklaerte_art: "betriebskostenabrechnung", bestaetigte_art: "hausgeldabrechnung" }))).toBe(true);
    /* Die geltende Art geht der gelesenen vor. */
    expect(hatPruefung(dok({ dokumentart: "sonstiges", geltende_art: "mietvertrag" }))).toBe(true);
  });
  it("ohne Pruefung: sonstiges, ungelesen, unlesbar, frueherer Vertrag, ohne Kosten, geprueft", () => {
    expect(hatPruefung(dok({ dokumentart: "sonstiges" }))).toBe(false);
    expect(hatPruefung(dok({ dokumentart: null }))).toBe(false);
    expect(hatPruefung(dok({ dokumentart: "unlesbar" }))).toBe(false);
    expect(hatPruefung(dok({ dokumentart: "mietvertrag", frueherer_vertrag: true }))).toBe(false);
    /* Eine Rechnung ohne Kosten (etwa ueber 0,00 EUR, ADR 0260): kein Kostenbeleg. */
    expect(hatPruefung(dok({ dokumentart: "rechnung" }))).toBe(false);
    expect(hatPruefung(zeile("r", { vom_nutzer_geprueft: true }))).toBe(false);
    for (const b of [dok({ dokumentart: "sonstiges" }), dok({ dokumentart: null })]) {
      expect(behaltenZiel(b)).toBeNull();
      expect(entfernenText(b, "dieselbe_datei")).toBe("Diese Kopie entfernen");
    }
  });
  it("der Satz stimmt fuer die ganze Seite; bestaetigte zaehlen nicht", () => {
    const e = (b: Zeile) => ({ beleg: b, hier: false, erstes: false });
    const rechnung = e(zeile("r"));
    const notiz = e(dok({ dokumentart: "sonstiges" }));
    const geprueft = e(zeile("g", { vom_nutzer_geprueft: true }));
    expect(handlungssatz([rechnung, geprueft])).toBe(HANDLUNGSSATZ.alle);
    expect(handlungssatz([rechnung, notiz])).toBe(HANDLUNGSSATZ.gemischt);
    expect(handlungssatz([notiz, e(dok({ dokumentart: null }))])).toBe(HANDLUNGSSATZ.keins);
    expect(handlungssatz([geprueft, notiz])).toBe(HANDLUNGSSATZ.keins);
    expect(duplikatsatz("dieselbe_datei", [notiz, notiz])).toBe(
      "Dieselbe Datei wurde mehr als einmal hochgeladen. Ein nicht geprüftes Exemplar lässt sich hier nur entfernen.",
    );
    expect(duplikatsatz("dieselbe_datei", [notiz, notiz])).not.toContain("bestätigt wird dort");
  });
  it("die Seite nimmt den Satz aus kopfsatz", () => {
    expect(lies("../duplikat-seite.tsx")).toContain("{kopfsatz(fall, beleg, reihe)}");
  });
});

describe("kopfsatz: der Satz unter dem Kopf, alle Faelle (Pruefrunde 3)", () => {
  const e = (b: Zeile, hier = false) => ({ beleg: b, hier, erstes: false });
  const rechnung = zeile("r");
  const notiz = zeile("n", { kostenbeleg: false, dokumentart: "sonstiges" });
  /* Eine Rechnung ueber 0,00 EUR ist kein Kostenbeleg (ADR 0260): keine
     Pruefung, aber in der Liste "zu prüfen". */
  const nullrechnung = zeile("z", { kostenbeleg: false, dokumentart: "rechnung" });
  const geprueft = zeile("g", { vom_nutzer_geprueft: true });
  const G = GRUNDSATZ;
  const H = HANDLUNGSSATZ;

  it("dieselbe Datei und Verdacht, mit und ohne Pruefung", () => {
    for (const fall of ["dieselbe_datei", "verdacht"] as const) {
      expect(kopfsatz(fall, rechnung, [e(rechnung, true), e(geprueft)])).toBe(`${G[fall]} ${H.alle}`);
      expect(kopfsatz(fall, rechnung, [e(rechnung, true), e(notiz)])).toBe(`${G[fall]} ${H.gemischt}`);
      expect(kopfsatz(fall, notiz, [e(notiz, true), e(nullrechnung)])).toBe(`${G[fall]} ${H.keins}`);
      expect(kopfsatz(fall, nullrechnung, [e(nullrechnung, true), e(geprueft)])).toBe(`${G[fall]} ${H.keins}`);
    }
  });
  it("keins nur, wenn jedes ungepruefte Exemplar Entfernen hat; kein Widerspruch zu einer Karte zu pruefen", () => {
    for (const reihe of [[e(notiz), e(nullrechnung)], [e(nullrechnung), e(geprueft)]]) {
      expect(handlungssatz(reihe)).toBe(H.keins);
      for (const fall of ["dieselbe_datei", "verdacht"] as const) {
        for (const x of reihe.filter((y) => !y.beleg.vom_nutzer_geprueft)) expect(entfernenText(x.beleg, fall)).not.toBeNull();
      }
    }
    expect(Object.values(H).join(" ")).not.toContain("Zu prüfen ist hier nichts");
  });
  it("Datei aus einem anderen Objekt: mit Pruefung der Satz des Hinweises, ohne der eigene; mit und ohne Objektname", () => {
    const d = (objekt_name: string | null) => datei("a", { grund: "uebernommen", objekt_name });
    const mit = (n: string | null) => ({ ...rechnung, dieselbe_datei: d(n) });
    const ohne = (n: string | null) => ({ ...nullrechnung, dieselbe_datei: d(n) });
    expect(kopfsatz("uebernommen", mit("Grünleswiesen 21 (2)"), [])).toBe(
      "Diese Rechnung wurde schon bei Grünleswiesen 21 (2) übernommen. Übernehmen Sie sie hier nur, wenn sie für beide Objekte gilt.",
    );
    expect(kopfsatz("uebernommen", mit(null), [])).toBe(
      "Diese Rechnung wurde schon bei einem anderen Objekt übernommen. Übernehmen Sie sie hier nur, wenn sie für beide Objekte gilt.",
    );
    expect(kopfsatz("uebernommen", ohne("Grünleswiesen 21 (2)"), [])).toBe("Dieselbe Datei liegt auch bei Grünleswiesen 21 (2).");
    expect(kopfsatz("uebernommen", ohne(null), [])).toBe("Dieselbe Datei liegt auch bei einem anderen Objekt.");
    expect(kopfsatz("uebernommen", { ...notiz, dieselbe_datei: d(null) }, [])).toBe("Dieselbe Datei liegt auch bei einem anderen Objekt.");
    expect(uebernommenOhnePruefungSatz({ objekt_name: null })).not.toMatch(/Übernehmen Sie|Bitte|Zu prüfen/);
    /* Die Dokumentseite behaelt ihren Hinweis. */
    expect(lies("../dieselbe-datei.tsx")).not.toContain("uebernommenOhnePruefungSatz");
  });
});

describe("Die Wege zur Seite", () => {
  it("die Marke in der Liste ist der Verweis, hinter dem Link der Zeile", () => {
    const seite = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(seite).toContain("href={duplikatSeite(b.id)}");
    expect(seite.match(/danach: \(b\) => <Doppelmarke b=\{b\} \/>/g)).toHaveLength(2);
    expect(lies("../datentabelle.tsx")).toContain("{s.danach ? s.danach(z) : null}");
  });
  it("beide Hinweise tragen den Verweis", () => {
    expect(lies("../dieselbe-datei.tsx").match(/href=\{duplikatSeite\(belegId\)\}/g)).toHaveLength(2);
    expect(lies("../doppelverdacht-hinweis.tsx")).toContain("href={duplikatSeite(belegId)}");
    expect(NEBENEINANDER).toBe("Nebeneinander ansehen");
    expect(duplikatSeite("a b")).toBe("/dokumente/a%20b/duplikat");
  });
  it("die Seite liegt unter dem Pfad aus betrifft der ADR", () => {
    expect(lies("../../app/(anwendung)/dokumente/[id]/duplikat/page.tsx")).toContain("<DuplikatSeite id=");
  });
});

describe("Die drei Faelle im Nachbau", () => {
  const bestand = (belege: Record<string, unknown>[], objekte = [mockObjekt()]) => ({
    sitzung: SITZUNG, objekte, upload: { mietvertraege: [], rechnungen: [] }, belege,
  });
  const exemplar = (id: string, erstellt_am: string, teil: Record<string, unknown> = {}) => mockBeleg({
    id, erstellt_am, original_dateiname: "messdienst.pdf", groesse_bytes: 1000, rechnungsnummer: `R-${id}`, ...teil,
  });
  async function liste(belege: Record<string, unknown>[], objekte?: Record<string, unknown>[]) {
    const { fenster } = mockFenster(bestand(belege, objekte as never));
    vi.stubGlobal("window", fenster);
    return mockClient().belegeAuflisten();
  }

  it("dieselbe Datei: vom ersten und vom spaeteren aus dieselbe Reihenfolge", async () => {
    const alle = await liste([exemplar("a", "2026-10-12T10:00:00Z"), exemplar("b", "2026-10-12T11:00:00Z")]);
    for (const id of ["a", "b"]) {
      const b = alle.find((x) => x.id === id)!;
      expect(duplikatfall(b)).toBe("dieselbe_datei");
      expect(exemplare(b, alle).map((e) => [e.beleg.id, e.erstes])).toEqual([["a", true], ["b", false]]);
    }
  });

  it("aus einem anderen Objekt uebernommen: das andere ist geprueft und hat keine Knoepfe", async () => {
    const alle = await liste(
      [exemplar("a", "2026-10-12T10:00:00Z", { objekt_id: "haus2", vom_nutzer_geprueft: true }), exemplar("b", "2026-10-12T11:00:00Z")],
      [mockObjekt(), mockObjekt({ id: "haus2", bezeichnung: "Zweithaus" })],
    );
    const b = alle.find((x) => x.id === "b")!;
    expect(duplikatfall(b)).toBe("uebernommen");
    const r = exemplare(b, alle);
    expect(r.map((e) => e.beleg.id)).toEqual(["a", "b"]);
    expect([behaltenZiel(r[0]!.beleg), entfernenText(r[0]!.beleg, "uebernommen")]).toEqual([null, null]);
    expect(behaltenZiel(r[1]!.beleg)).toBe("/belege/b");
  });

  it("Verdacht: alle Treffer, das bestaetigte ohne Knoepfe", async () => {
    const gleich = { original_dateiname: null, rechnungsnummer: "4711", bruttobetrag_cent: 12345 };
    const alle = await liste([
      exemplar("a", "2026-10-12T10:00:00Z", gleich), exemplar("b", "2026-10-12T11:00:00Z", gleich),
      exemplar("c", "2026-10-12T12:00:00Z", { ...gleich, vom_nutzer_geprueft: true }),
    ]);
    const b = alle.find((x) => x.id === "b")!;
    expect(duplikatfall(b)).toBe("verdacht");
    const r = exemplare(b, alle);
    expect(r.map((e) => e.beleg.id)).toEqual(["a", "b", "c"]);
    expect(r.map((e) => entfernenText(e.beleg, "verdacht"))).toEqual(["Diese Rechnung entfernen", "Diese Rechnung entfernen", null]);
  });
});
