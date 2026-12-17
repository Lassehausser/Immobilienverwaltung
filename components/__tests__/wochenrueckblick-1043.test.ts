import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { hatAnlass, rueckblickBilden, type Rueckblicklage } from "../rueckblick";
import { termineBilden } from "../termine";
import type { Abrechnung, Finanzuebersicht, Objekt, OffeneRueckfragen, OffeneZustimmung } from "@/app/anbindung";

/* ===========================================================================
   Issue #1043, neu gefasst von Lasse am 2026-10-20: der Wochenrueckblick
   zeigt nur, was Geld oder ein Recht kostet, wenn es vier Wochen liegen
   bleibt. Die Frist der Abrechnung ab acht Wochen vorher bis einen Monat
   danach, Vertragsende ab sechs Wochen, Zinsbindung ab sechs Monaten, und
   Mietvertraege, die auf eine Antwort warten.
   =========================================================================== */

const HEUTE = "2026-10-12";

const leer: Rueckblicklage = {
  objekte: [],
  abrechnungen: [],
  zustimmungen: [],
  finanzen: null,
  dokumente: [],
  rueckfragen: [],
};

const abrechnung = (x: Partial<Abrechnung>): Abrechnung =>
  ({
    id: "a1",
    objekt_id: "o1",
    objekt_bezeichnung: "Barkonistraße 17",
    status: "entwurf",
    abgeschlossen: false,
    zeitraum_von: "2025-01-01",
    zeitraum_bis: "2025-12-31",
    frist_ende: "2026-10-20",
    tage_bis_frist: 8,
    lauf_schritt: null,
    ...x,
  }) as Abrechnung;

describe("Anlass", () => {
  it("ohne Frist und ohne wartenden Mietvertrag kein Rückblick", () => {
    expect(hatAnlass(rueckblickBilden(leer, HEUTE, null))).toBe(false);
  });
});

describe("Frist der Betriebskostenabrechnung", () => {
  const mit = (tage: number, frist: string, besuch: string | null = HEUTE) =>
    rueckblickBilden({ ...leer, abrechnungen: [abrechnung({ tage_bis_frist: tage, frist_ende: frist })] }, HEUTE, besuch).fristen;

  it("ab acht Wochen vorher, mit Objekt als Titel", () => {
    expect(mit(56, "2026-12-07")).toEqual([{
      schluessel: "f-a1",
      titel: "Barkonistraße 17",
      text: "Betriebskostenabrechnung 2025, Frist bis 07.12.2026, noch 56 Tage",
      href: "/abrechnungen/a1",
    }]);
    expect(mit(57, "2026-12-08")).toEqual([]);
  });
  it("bis einen Monat nach dem Ablauf", () => {
    expect(mit(-31, "2026-09-11")[0].text).toBe("Betriebskostenabrechnung 2025, Frist am 11.09.2026 abgelaufen");
    expect(mit(-32, "2026-09-10")).toEqual([]);
  });
  it("länger, solange der Vermieter seit dem Ablauf nicht da war", () => {
    expect(mit(-60, "2026-08-13", "2026-08-01")).toHaveLength(1);
    expect(mit(-60, "2026-08-13", null)).toHaveLength(1);
    expect(mit(-60, "2026-08-13", "2026-08-20")).toEqual([]);
  });
  it("nicht für eine verschickte Abrechnung und nicht für das laufende Jahr", () => {
    const r = rueckblickBilden({ ...leer, abrechnungen: [abrechnung({ abgeschlossen: true }), abrechnung({ id: "a2", zeitraum_bis: "2026-12-31" })] }, HEUTE, HEUTE);
    expect(r.fristen).toEqual([]);
    const versandt = abrechnung({ abgeschlossen: true });
    expect(termineBilden({ objekte: [], zustimmungen: [], abrechnungen: [versandt], finanzen: null, von: HEUTE, bis: "2026-10-26" })).toEqual([]);
  });
  it("führt in den Schritt, in dem der Vermieter steht", () => {
    expect(rueckblickBilden({ ...leer, abrechnungen: [abrechnung({ lauf_schritt: "kosten" })] }, HEUTE, HEUTE).fristen[0].href).toBe("/abrechnungen/a1/kosten");
  });
});

describe("Abrechnung kann erstellt werden (ADR 0406, Punkt 2)", () => {
  const fern = { frist_ende: "2026-12-31", tage_bis_frist: 80 };
  it("sobald jede Kostenart der letzten Abrechnung belegt ist", () => {
    const r = rueckblickBilden({ ...leer, abrechnungen: [abrechnung({ ...fern, positionen: [{} as never], vorjahresarten_belegt: true, nachfrist_ende: "2026-03-31" })] }, HEUTE, HEUTE);
    expect(r.erstellbar).toEqual([{ id: "a1", schluessel: "e-a1", titel: "Barkonistraße 17", text: "Betriebskostenabrechnung 2025 kann erstellt werden", href: "/abrechnungen/a1" }]);
  });
  it("ohne Rechnung im Jahr: dass noch keine erfasst ist, mit dem Weg zum Hochladen (#1284, Punkt 1)", () => {
    const ohne = abrechnung({ ...fern, positionen: [], vorjahresarten_belegt: null, nachfrist_ende: "2026-03-31" });
    const mitPrinzip = (abrechnungsprinzip: "abfluss" | null) =>
      rueckblickBilden({ ...leer, objekte: [{ id: "o1", einheiten: [], abrechnungsprinzip } as unknown as Objekt], abrechnungen: [ohne] }, HEUTE, HEUTE).erstellbar[0];
    expect(mitPrinzip("abfluss")).toMatchObject({ text: "Betriebskostenabrechnung 2025: Noch keine Rechnung für dieses Jahr erfasst.", href: "/belege/neu?objekt=o1" });
    /* Ohne Prinzip faellt keine Rechnung in ein Jahr: der Satz, der fuer beide Faelle stimmt. */
    expect(mitPrinzip(null)).toMatchObject({ text: "Betriebskostenabrechnung 2025 ist fällig.", href: "/abrechnungen/a1" });
  });
  it("sonst spätestens am Ende der Nachfrist, und vorher nicht", () => {
    const mit = (nachfrist_ende: string) =>
      rueckblickBilden({ ...leer, abrechnungen: [abrechnung({ ...fern, vorjahresarten_belegt: false, nachfrist_ende })] }, HEUTE, HEUTE).erstellbar;
    expect(mit("2026-10-12")).toHaveLength(1);
    expect(mit("2026-10-13")).toEqual([]);
  });
  it("einmal: schon gemeldet kommt sie nicht wieder, und neben der Frist nicht", () => {
    const a = abrechnung({ ...fern, vorjahresarten_belegt: true, nachfrist_ende: "2026-03-31" });
    expect(rueckblickBilden({ ...leer, abrechnungen: [a] }, HEUTE, HEUTE, new Set(["a1"])).erstellbar).toEqual([]);
    const nah = abrechnung({ vorjahresarten_belegt: true, nachfrist_ende: "2026-03-31" });
    const r = rueckblickBilden({ ...leer, abrechnungen: [nah] }, HEUTE, HEUTE);
    expect(r.erstellbar).toEqual([]);
    expect(r.fristen).toHaveLength(1);
  });
});

describe("Vertragsende und Zinsbindung", () => {
  const objekt = (ende: string) =>
    ({ id: "o1", bezeichnung: "Barkonistraße 17", einheiten: [{ id: "e1", bezeichnung: "EG", mietverhaeltnisse: [{ id: "m1", aktuell: true, beendet: false, beginn: "2020-01-01", ende, hauptmieter: { vorname: "Anna", nachname: "Muster" }, vorauszahlungen: [{}] }] }] }) as unknown as Objekt;
  const finanzen = (bis: string) =>
    ({ objekte: [{ objekt_id: "o1", darlehen: [{ bezeichnung: "Sparkasse", zinsbindungBis: bis }] }] }) as unknown as Finanzuebersicht;

  it("ein Vertragsende ab sechs Wochen vorher", () => {
    expect(rueckblickBilden({ ...leer, objekte: [objekt("2026-11-23")] }, HEUTE, HEUTE).fristen).toHaveLength(1);
    expect(rueckblickBilden({ ...leer, objekte: [objekt("2026-11-24")] }, HEUTE, HEUTE).fristen).toEqual([]);
  });
  it("eine Zinsbindung ab sechs Monaten vorher", () => {
    expect(rueckblickBilden({ ...leer, finanzen: finanzen("2027-04-13") }, HEUTE, HEUTE).fristen[0].titel).toBe("Zinsbindung endet, Sparkasse");
    expect(rueckblickBilden({ ...leer, finanzen: finanzen("2027-04-14") }, HEUTE, HEUTE).fristen).toEqual([]);
  });
  it("nach Datum, und ohne „Mieterhöhung wirksam“", () => {
    const zustimmung = { mietanpassung_id: "z1", mietverhaeltnis_id: "m1", gilt_ab: "2026-10-15", anlass: "mieterhoehung", kaltmiete_alt_cent: null, kaltmiete_neu_cent: null } as OffeneZustimmung;
    const r = rueckblickBilden({ ...leer, objekte: [objekt("2026-11-01")], finanzen: finanzen("2027-01-01"), zustimmungen: [zustimmung], abrechnungen: [abrechnung({})] }, HEUTE, HEUTE);
    expect(r.fristen.map((z) => z.schluessel.slice(0, 3))).toEqual(["f-a", "t-v", "t-z"]);
  });
});

describe("Mietverträge, die auf eine Antwort warten", () => {
  const rueckfrage = (art: "mietvertrag" | "eigene_abrechnung") =>
    ({ beleg_id: "b1", art, stand: { weg: "fragen" } }) as unknown as OffeneRueckfragen["dokumente"][number];
  it("ein Mietvertrag ja, eine eigene Abrechnung nicht", () => {
    const dokumente = [{ id: "b1", name: "Mietvertrag Muster" }] as never;
    expect(rueckblickBilden({ ...leer, dokumente, rueckfragen: [rueckfrage("mietvertrag")] }, HEUTE, HEUTE).mietvertraege[0].titel).toBe("Mietvertrag Muster");
    expect(hatAnlass(rueckblickBilden({ ...leer, rueckfragen: [rueckfrage("eigene_abrechnung")] }, HEUTE, HEUTE))).toBe(false);
  });
});

describe("Der Bildschirm", () => {
  const q = readFileSync(new URL("../tagesgruss.tsx", import.meta.url), "utf8");
  it("ohne eigene Uploads, Dauerzustände, offene Punkte und Schreiben", () => {
    expect(q).not.toContain("Einheiten sind vermietet.`");
    expect(q).not.toContain("Die Kaltmiete liegt bei");
    /* Seit ADR 0471 gibt es den Tagesgruss mit den eigenen Uploads gar nicht mehr. */
    expect(q).not.toContain("ist nichts dazugekommen");
    expect(q).not.toContain("tagesgruss=zeigen");
    for (const ruf of ["vorauszahlungsaenderungenLesen()", "schreibenEinstufen()", "offenePunkteLesen()"]) expect(q).not.toContain(ruf);
  });
  it("stempelt die Woche erst nach dem Zeigen", () => {
    expect(q).toContain("offeneRueckfragen()");
    expect(q.indexOf("if (!hatAnlass(r))")).toBeLessThan(q.indexOf("wocheGezeigt();"));
    const app = readFileSync(new URL("../../app/tagesgruss.ts", import.meta.url), "utf8");
    expect(app).toContain("schreiben({ tag: heute, besuch: jetzt.toISOString(), woche: alt?.woche });");
  });
  it("zeigt ohne Anlass nichts, auch keinen Tagesgruss (ADR 0471)", () => {
    expect(q).toContain('if (faellig !== "woche" && !erzwungen) return;');
    expect(q).toContain("if (!hatAnlass(r)) return;");
    expect(q.indexOf("if (!hatAnlass(r)) return;")).toBeLessThan(q.indexOf('dataset.tagesgruss = "an"'));
  });
});
