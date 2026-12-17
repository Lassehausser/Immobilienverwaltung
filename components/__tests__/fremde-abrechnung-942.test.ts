import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mockClient } from "@/app/anbindung/mock";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt, bestandAus } from "./mock-bestand";

/* ===========================================================================
   #942, ADR 0391: eine Abrechnung, die zu keinem Objekt gehoert, ins Archiv;
   ein Objekt trotz abweichender Anschrift nur nach ausdruecklicher
   Bestaetigung (`objekt_trotz_anschrift`). Ohne sie weist der Server mit
   `anschrift_weicht_ab` ab, und bis zu diesem Stand scheiterte jede solche
   Uebernahme.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const karte = lies("../abrechnungspruefung.tsx");
const berichtigung = lies("../blatteckdaten.tsx");
const einrichtung = lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx");
const rueckfragen = lies("../rueckfragen.tsx");

afterEach(() => vi.unstubAllGlobals());

describe("Objekt trotz abweichender Anschrift", () => {
  it("fragt vor dem Uebernehmen, wenn das Objekt nicht in anschrift_passt_zu steht, und schickt erst dann die Bestaetigung", () => {
    expect(karte).toContain("if (!trotzAnschrift && passtZu !== null && hausId !== \"\" && !passtZu.includes(hausId)) {");
    expect(karte).toContain("...(trotzAnschrift ? { objekt_trotz_anschrift: true } : {})");
    expect(karte).toContain('jaText="Trotzdem dieses Objekt"');
  });
  it("fragt auch, wenn erst der Server mit anschrift_weicht_ab ablehnt", () => {
    expect(karte).toContain('f.code === "anschrift_weicht_ab" && !trotzAnschrift');
    expect(berichtigung).toContain('x.code === "anschrift_weicht_ab" && !trotzAnschrift');
    expect(berichtigung).toContain("{ ...roh, objekt_trotz_anschrift: true }");
  });
});

describe("Gehört zu keinem meiner Objekte", () => {
  it("legt nach Rueckfrage ins Archiv und meldet es oben rechts", () => {
    expect(karte).toContain("Gehört zu keinem meiner Objekte");
    expect(karte).toContain("await api().abrechnungArchivieren(beleg.id);");
    expect(karte).toContain('jaText="Ins Archiv"');
  });
  it("die Einrichtung zaehlt Archiviertes nicht als offen und bietet „Zurückholen“", () => {
    expect(einrichtung).toContain("const blaetter = inStation.filter((b) => !b.abrechnung_im_archiv);");
    expect(einrichtung).toContain("await api().zurueckholen(id);");
  });
  it("die Dokumentseite zeigt statt der Karte „Liegt im Archiv“ mit „Zurückholen“", () => {
    const seite = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(seite).toContain("&& !beleg.vom_nutzer_geprueft && !beleg.abrechnung_im_archiv;");
    expect(seite).toContain('titel="Liegt im Archiv"');
  });
  it("eine archivierte Abrechnung bleibt im Schritt der Abrechnungen, auch ohne Objekt", async () => {
    const { station } = await import("../upload");
    expect(station({ erklaerte_art: "betriebskostenabrechnung", dokumentart: "eigene_abrechnung", kostenbeleg: false, objekt_id: null, abrechnung_im_archiv: true } as unknown as Parameters<typeof station>[0])).toBe("betriebskostenabrechnung");
  });
  it("„Zurückholen“ scheitert mit einem Satz an der Zeile, nicht still", () => {
    expect(einrichtung).toContain("setZurueckFehler((z) => ({ ...z, [id]:");
  });
  it("„Keines“ in der Rueckfrage zum Objekt meldet das Archiv", () => {
    expect(rueckfragen).toContain("if (r?.abrechnung_archiviert) mitteilen(");
  });

  it("der Nachbau archiviert wie der Server und holt zurueck", async () => {
    const { speicher, fenster } = mockFenster({
      sitzung: SITZUNG, objekte: [mockObjekt()],
      belege: [mockBeleg({ id: "a1", dokumentart: "eigene_abrechnung", kostenbeleg: false, vom_nutzer_geprueft: true })],
      eigene_abrechnungen: { a1: { beleg_id: "a1", eigene_abrechnung_id: "ea1", objekt_id: "haus", zeitraum_von: "2024-01-01", zeitraum_bis: "2024-12-31", positionen: [] } },
      umlagepraxis: { "haus:2024": [{ kostenart_code: "grundsteuer", schluessel: "wohnflaeche", quelle_beleg_id: "a1" }] },
    });
    vi.stubGlobal("window", fenster);
    const r = await mockClient().abrechnungArchivieren("a1");
    expect(r).toMatchObject({ beleg_id: "a1", im_archiv: true, war_uebernommen: true, praxis_weggefallen: 1 });
    const b = bestandAus(speicher).belege.find((x) => x.id === "a1");
    expect(b).toMatchObject({ abrechnung_im_archiv: true, objekt_id: null });
    expect(await mockClient().zurueckholen("a1")).toMatchObject({ fall: "archiviert" });
    expect(bestandAus(speicher).belege.find((x) => x.id === "a1")).toMatchObject({ abrechnung_im_archiv: false });
  });
});
