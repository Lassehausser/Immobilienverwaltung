import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { aufgabenBilden } from "@/components/start-uebersicht";
import { stammdatenLuecken } from "@/components/stammdatenluecken";
import { Personenzahlfrage } from "@/components/hinderniswege";
import { mockClient } from "@/app/anbindung/mock";
import type { Objekt } from "@/app/anbindung";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Nachpruefung #913 (ADR 0336) und #915 (ADR 0338).

   #913: ein vorlaeufiges Ende traegt das Kennzeichen „vorläufig“ auch in den
   uebernommenen Angaben der Vertragskarte und auf der Startseite.
   #915: die Startseite meldet keine fehlende Personenzahl mehr - die fragt
   die Abrechnung; am Hindernis `keine_personenzahl` steht der Vorschlag des
   Servers mit Herkunft und einem Knopf; der Nachbau fragt wie der Server.
   =========================================================================== */

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mvRoh = (teil: Record<string, unknown> = {}) => ({
  id: "mv1", einheit_id: "eg", bezeichnung: "A B", hauptmieter: { vorname: "A", nachname: "B" },
  beginn: "2020-01-01", ende: null, kaltmiete_cent: 50000, kaltmieten: [], kaution_cent: 0, personenzahlen: [],
  vorauszahlungen: [{ id: "v1", mietverhaeltnis_id: "mv1", gueltig_ab: "2020-01-01", gueltig_bis: null, betriebskosten_cent: 15000, heizkosten_cent: 5000 }],
  ...teil,
});
const objektMit = (mvs: Record<string, unknown>[], teil: Record<string, unknown> = {}) => mockObjekt({
  einheiten: [{
    id: "eg", objekt_id: "haus", bezeichnung: "EG", etage: null, wohnflaeche_m2: 70, miteigentumsanteil: null, zimmer: 3,
    nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: mvs,
  }],
  ...teil,
});

describe("#913: vorlaeufiges Ende", () => {
  const bilden = (objekte: Objekt[]) => aufgabenBilden({
    objekte, belege: [], abrechnungen: [], zustimmungen: [], fristen: {}, lueckenZahl: 0,
    onLuecken: () => undefined, onErstesMv: () => undefined,
  }).aufgaben.filter((a) => a.schluessel.startsWith("leer-"));

  it("die leere Einheit nennt den Auszug als vorlaeufig", () => {
    const [a] = bilden([objektMit([mvRoh({ ende: "2024-03-31", ende_vorlaeufig: true })]) as unknown as Objekt]);
    expect(a.text).toBe("Testhaus, seit dem Auszug am 31.03.2024 (vorläufig).");
  });
  it("ein bekannter Auszug ohne Kennzeichen", () => {
    const [a] = bilden([objektMit([mvRoh({ ende: "2024-03-31" })]) as unknown as Objekt]);
    expect(a.text).toBe("Testhaus, seit dem Auszug am 31.03.2024.");
  });
  it("die Vertragskarte kennzeichnet das Mietende wie der Schritt Mieter", () => {
    const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
    expect(q).toContain("mv.ende_vorlaeufig ? ` (${VORLAEUFIG})` : \"\"");
  });
});

describe("#915: Personenzahl", () => {
  it("die Startseite zaehlt nur fehlende Vorauszahlungen", () => {
    const mitVz = objektMit([mvRoh()]) as unknown as Objekt;
    expect(stammdatenLuecken([mitVz])).toEqual([]);
    const ohneVz = objektMit([mvRoh({ vorauszahlungen: [] })]) as unknown as Objekt;
    expect(stammdatenLuecken([ohneVz]).map((l) => l.ziel.art)).toEqual(["vorauszahlung"]);
    const [a] = aufgabenBilden({
      objekte: [], belege: [], abrechnungen: [], zustimmungen: [], fristen: {}, lueckenZahl: 1,
      onLuecken: () => undefined, onErstesMv: () => undefined,
    }).aufgaben.filter((x) => x.schluessel === "luecken");
    expect(a.text).toBe("Ohne Vorauszahlung lässt sich nicht abrechnen.");
  });

  it("am Hindernis der Vorschlag mit Herkunft und ein Knopf", () => {
    const html = renderToStaticMarkup(createElement(Personenzahlfrage, {
      h: {
        art: "keine_personenzahl", mietverhaeltnis: "mv1", ab: "2025-01-01", folgende_personen_hundertstel: null,
        vorschlag: { personen_hundertstel: 200, quelle: "abrechnung", beleg_id: "b9", stand: "2024-12-31" },
      },
      mietverhaeltnisse: "/objekte/haus/mietverhaeltnisse",
      onErledigt: () => undefined,
    }));
    /* Seit ADR 0474 die Zahl allein, die Herkunft im Infoknopf. */
    expect(html).toContain("2 Personen</p>");
    expect(html).not.toContain("2 Personen, aus Ihrer Abrechnung");
    /* Kein Verweis zur Quelle: er waere ein Umweg ohne Rueckziel (ADR 0373). */
    expect(html).not.toContain("/dokumente/b9");
    expect(html).toContain("Übernehmen");
  });
  it("ohne Vorschlag kein Knopf", () => {
    const html = renderToStaticMarkup(createElement(Personenzahlfrage, {
      h: { art: "keine_personenzahl", mietverhaeltnis: "mv1", ab: "2025-01-01", folgende_personen_hundertstel: null, vorschlag: null },
      mietverhaeltnisse: "/objekte/haus/mietverhaeltnisse",
      onErledigt: () => undefined,
    }));
    expect(html).not.toContain("Übernehmen");
  });

  describe("im Nachbau", () => {
    const rechnung = mockBeleg({
      id: "r1", vom_nutzer_geprueft: true, rechnungsdatum: "2025-09-01", zahlungsdatum: "2025-09-01",
      positionen: [{
        id: "p1", beleg_id: "r1", kostenart_code: "muellbeseitigung", betrag_cent: 10000,
        leistungszeitraum_von: "2025-08-01", leistungszeitraum_bis: "2026-07-31",
        umlageschluessel: "personen", einheit_id: null, betraege_je_einheit: {}, klaerung_antwort: "",
      }],
    });
    const vorbereiten = (mv: Record<string, unknown>) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-10-15T12:00:00"));
      const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [objektMit([mv])], belege: [rechnung] });
      vi.stubGlobal("window", fenster);
    };

    it("ohne Zahl: keine_personenzahl mit Vorschlag, als Weg", async () => {
      vorbereiten(mvRoh({ mieter: [{ rolle: "hauptmieter", vorname: "A", nachname: "B" }, { rolle: "mitmieter", vorname: "C", nachname: "B" }] }));
      const p = await mockClient().abrechnungPruefungLaden("haus:2025");
      const h = p.befunde.find((x) => x.art === "keine_personenzahl");
      expect(h).toMatchObject({ mietverhaeltnis: "mv1", ab: "2025-08-01", vorschlag: { personen_hundertstel: 200, quelle: "mieter" } });
      expect(p.befunde.length).toBe(p.hindernisse.length);
    });

    it("mit Zahl, unbestaetigt: personenzahl_bestaetigen, nach der Antwort nicht mehr", async () => {
      vorbereiten(mvRoh({ personenzahlen: [{ id: "s1", mietverhaeltnis_id: "mv1", gueltig_ab: "2020-01-01", gueltig_bis: null, personen_hundertstel: 300 }] }));
      const p = await mockClient().abrechnungPruefungLaden("haus:2025");
      const h = p.befunde.find((x) => x.art === "personenzahl_bestaetigen");
      expect(h).toMatchObject({ zeitraum: { von: "2025-08-01", bis: "2026-07-31" }, mietverhaeltnisse: [{ mietverhaeltnis: "mv1", vorschlag: { personen_hundertstel: 300, quelle: "eingetragen" } }] });
      await mockClient().personenzahlenBestaetigen("haus", { von: "2025-08-01", bis: "2026-07-31", antworten: [{ mietverhaeltnis_id: "mv1", personen_hundertstel: 300, ab: null }] });
      const danach = await mockClient().abrechnungPruefungLaden("haus:2025");
      expect(danach.befunde.some((x) => x.art === "personenzahl_bestaetigen")).toBe(false);
      expect(danach.hindernisse).toEqual([]);
    });
  });
});
