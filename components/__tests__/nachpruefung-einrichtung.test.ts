import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ApiFehler } from "@/app/anbindung";
import { mockClient } from "@/app/anbindung/mock";
import { Satz, zurueckholFehler } from "../entfernt-hinweise";
import { schonErledigt } from "../dokument-dateien";
import { Ladehinweis, merkmale } from "../duplikat-seite";
import { WEG_OFFEN } from "../objektformular";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Befunde aus der Nachpruefung der Einrichtung (#906, #914, #921, #1094).
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("#914: die Eigentuemergemeinschaft am Objekt", () => {
  it("Ja und Nein ohne Vorwahl, ein gespeichertes Nein bleibt waehlbar und gewaehlt", () => {
    const q = lies("../objektformular.tsx");
    expect(q).toContain('<Radiogruppe beschriftung="Gehört das Objekt zu einer Eigentümergemeinschaft?" nebeneinander');
    expect(q).toContain("onWaehlen={() => onObjekt({ ist_weg: true })}");
    expect(q).toContain("onWaehlen={() => onObjekt({ ist_weg: false })}");
    expect(q).toContain('gewaehlt={o.ist_weg === true ? "ja" : o.ist_weg === false ? "nein" : ""}');
    /* Der Haken, der ein Nein still zu offen machte, ist weg. */
    expect(q).not.toContain("e.target.checked ? true : null");
    expect(q).toContain("hilfe={o.ist_weg === null ? WEG_OFFEN : undefined}");
    expect(WEG_OFFEN).toMatch(/^Noch offen\./);
  });

  it("der Abschluss zeigt alle drei Zustaende", () => {
    expect(lies("../../app/einrichtung/abschluss/page.tsx"))
      .toContain('wert={objekt.ist_weg ? `ja, ${objekt.miteigentumsanteile_gesamt ?? "—"} Anteile insgesamt` : objekt.ist_weg === false ? "nein" : "noch offen"}');
  });

  describe("der Nachbau fragt wie der Server", () => {
    const bestand = (objekt: Record<string, unknown>, belege: Record<string, unknown>[] = []) => ({
      sitzung: SITZUNG, objekte: [objekt], upload: { mietvertraege: [], rechnungen: [] }, belege,
    });
    async function hinweise(objekt: Record<string, unknown>, belege: Record<string, unknown>[] = []) {
      vi.stubGlobal("window", mockFenster(bestand(objekt, belege)).fenster);
      const [a] = await mockClient().abrechnungenAuflisten();
      return (await mockClient().abrechnungPruefungLaden(a.id)).hinweise_abrechnung;
    }
    it("offen: eine Frage ohne Vorschlag", async () => {
      expect(await hinweise(mockObjekt({ ist_weg: null }))).toEqual([
        { art: "eigentuemergemeinschaft_offen", meldung: "Gehört das Objekt zu einer Eigentümergemeinschaft?", beleg_id: null },
      ]);
    });
    it("offen mit Hausgeldabrechnung: sie ist der Vorschlag", async () => {
      const h = await hinweise(mockObjekt({ ist_weg: null }), [mockBeleg({ id: "hg", kostenbeleg: false, dokumentart: "hausgeldabrechnung", geltende_art: "hausgeldabrechnung" })]);
      expect(h?.[0]).toMatchObject({ art: "eigentuemergemeinschaft_offen", beleg_id: "hg" });
    });
    it("beantwortet: keine Frage", async () => {
      expect(await hinweise(mockObjekt({ ist_weg: false }))).toEqual([]);
      expect(await hinweise(mockObjekt({ ist_weg: true }))).toEqual([]);
    });
  });
});

describe("#906: kein Verweis aus der Einrichtung ohne Rueckweg", () => {
  it("„Öffnen“ nach dem Zurueckholen ist ein Textverweis", () => {
    const q = lies("../entfernt-hinweise.tsx");
    expect(q).toContain("<Textverweis href={`/dokumente/${encodeURIComponent(e.zurueckId)}`} onClick={(ev) => zurKarte(ev, e.zurueckId!)}>Öffnen</Textverweis>");
    expect(q).not.toMatch(/<a\s+href=/);
  });
});

describe("#921: Entfernen und Zurueckholen", () => {
  it("der Satz bricht um, statt abgeschnitten zu werden: „entfernt.“ bleibt stehen, ohne Luecke", () => {
    const html = renderToStaticMarkup(createElement(Satz, { name: "rechnung-hausmeister", rest: "entfernt." }));
    expect(html).toBe('<span class="min-w-0 flex-1 [overflow-wrap:anywhere]">„rechnung-hausmeister“ entfernt.</span>');
    expect(html).not.toContain("truncate");
  });

  it("eine Absage beim Zurueckholen nennt das Dokument", () => {
    expect(zurueckholFehler("Rechnung", new ApiFehler("wiederherstellen_abgelaufen", "Das Dokument lässt sich nicht mehr zurückholen. Laden Sie es neu hoch.")))
      .toBe("„Rechnung“: Das Dokument lässt sich nicht mehr zurückholen. Laden Sie es neu hoch.");
    expect(zurueckholFehler("Rechnung", new Error("x"))).toBe("„Rechnung“ ließ sich nicht zurückholen.");
  });

  it("Neuladen steht nicht mehr im selben try wie das Zurueckholen", () => {
    const q = lies("../entfernt-hinweise.tsx");
    const holen = q.slice(q.indexOf("async function zurueckholen"), q.indexOf("return (", q.indexOf("async function zurueckholen")));
    expect(holen.indexOf("return;\n    }")).toBeLessThan(holen.indexOf("Promise.allSettled"));
    expect(holen).toContain("[e.nachher, ...[...nachZurueck].map((h) => h.current)]");
  });

  it("ein abgebrochenes Entfernen liefert, was schon weg ist", () => {
    const erledigt = { entfernt: ["k", "s2"], abgespalten: [], geloest: [], neu_zu_lesen: ["s3"], wiederherstellen: { kennung: "w1", bis: "2026-10-15T12:00:00Z" } };
    expect(schonErledigt(new ApiFehler("serverfehler", "x", undefined, undefined, { ok: false, code: "serverfehler", erledigt })))
      .toEqual({ entfernt: ["k", "s2"], neu_zu_lesen: ["s3"], wiederherstellen: { kennung: "w1", bis: "2026-10-15T12:00:00Z" } });
    expect(schonErledigt(new ApiFehler("serverfehler", "x"))).toBeNull();
    expect(schonErledigt(new Error("x"))).toBeNull();
    const q = lies("../dokument-dateien.tsx");
    expect(q.match(/meldeSchonEntfernt\(beleg\.name, /g)).toHaveLength(2);
  });

  it("die Listen laden nach jedem Zurueckholen neu", () => {
    for (const datei of [
      "../../app/(anwendung)/dokumente/page.tsx",
      "../../app/(anwendung)/belege/pruefen/page.tsx",
      "../upload.tsx",
    ]) {
      expect(lies(datei), datei).toContain("useNachZurueckholen(");
    }
  });
});

describe("#1094: die Duplikat-Seite", () => {
  it("ein Dokument, das es nicht mehr gibt: neutral und ohne „Wiederholen“", () => {
    const html = renderToStaticMarkup(createElement(Ladehinweis, { stand: { art: "weg" }, onErneut: () => {} }));
    expect(html).toContain("Dieses Dokument gibt es nicht mehr.");
    expect(html).not.toContain("Wiederholen");
    expect(html).not.toContain('role="alert"');
  });
  it("eine Absage des Servers: rot mit „Wiederholen“", () => {
    const html = renderToStaticMarkup(createElement(Ladehinweis, { stand: { art: "fehler", text: "Gerade nicht erreichbar." }, onErneut: () => {} }));
    expect(html).toContain("Wiederholen");
    expect(html).toContain('role="alert"');
    expect(html).toContain("Gerade nicht erreichbar.");
  });
  it("„Abgelegt am“ mit Uhrzeit", () => {
    const b = mockBeleg({ erstellt_am: "2026-10-14T10:05:00Z", original_dateiname: "a.pdf" }) as never;
    const wert = merkmale(b, "dieselbe_datei", null)[0].wert;
    expect(wert).toMatch(/^14\.10\.2026, \d{2}:05 Uhr$/);
  });
});

/* ===========================================================================
   Zweite Runde: Nicos Entscheidungen vom 2026-10-15 und die Befunde aus dem
   Mock (#914, #1094, #921/#906, #1064, #938, #1029, #1044).
   =========================================================================== */

describe("#914: offen wird nicht geschickt, der Vorschlag steht am Objekt", () => {
  it("„noch offen“ fehlt in der Aenderung, Ja und Nein gehen mit", async () => {
    const { ausObjekt, alsObjektaenderung } = await import("../objektformular");
    const { objekt, einheiten } = ausObjekt(mockObjekt({ ist_weg: null, einheiten: [] }) as never);
    expect("ist_weg" in alsObjektaenderung(objekt, einheiten)).toBe(false);
    expect(alsObjektaenderung({ ...objekt, ist_weg: false }, einheiten).ist_weg).toBe(false);
    expect(alsObjektaenderung({ ...objekt, ist_weg: true }, einheiten).ist_weg).toBe(true);
    /* Der Nachbau laesst eine fehlende Angabe stehen, wie der Server. */
    expect(lies("../../app/anbindung/mock.ts")).toContain("ist_weg: felder.ist_weg === undefined ? alt?.ist_weg ?? null : felder.ist_weg,");
  });

  it("der Nachbau schlaegt die Hausgeldabrechnung vor, nur solange offen", async () => {
    const hg = mockBeleg({ id: "hg", kostenbeleg: false, dokumentart: "hausgeldabrechnung", geltende_art: "hausgeldabrechnung" });
    const laden = async (ist_weg: boolean | null) => {
      vi.stubGlobal("window", mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt({ ist_weg })], upload: { mietvertraege: [], rechnungen: [] }, belege: [hg] }).fenster);
      return (await mockClient().objekteLaden())[0].ist_weg_vorschlag;
    };
    expect(await laden(null)).toEqual({ beleg_id: "hg" });
    expect(await laden(true)).toBeNull();
    expect(await laden(false)).toBeNull();
  });

  it("das Formular zeigt den Verweis der Abrechnung, ohne vorzuwaehlen", () => {
    const q = lies("../objektformular.tsx");
    expect(q).toContain("{o.ist_weg === null && o.ist_weg_vorschlag ? (");
    expect(q).toContain("<HausgeldVerweis belegId={o.ist_weg_vorschlag.beleg_id} />");
    expect(lies("../eigentuemergemeinschaft-frage.tsx")).toContain(">Hausgeldabrechnung ansehen</Textverweis>");
  });
});

describe("#1094: gelesene Angaben auch bei derselben Datei", () => {
  it("sofern vorhanden, ohne Striche fuer Fehlendes", () => {
    const mit = merkmale(mockBeleg({ original_dateiname: "a.pdf" }) as never, "dieselbe_datei", "Testhaus").map((z) => z.beschriftung);
    expect(mit).toEqual(["Abgelegt am", "Datei", "Lieferant", "Rechnungsnummer", "Rechnungsdatum", "Betrag", "Objekt"]);
    const ohne = merkmale(mockBeleg({ lieferant: "", rechnungsnummer: null, rechnungsdatum: null, bruttobetrag_cent: null }) as never, "dieselbe_datei", null)
      .map((z) => z.beschriftung);
    expect(ohne).toEqual(["Abgelegt am", "Datei", "Objekt"]);
  });
});

describe("#921/#906: „Öffnen“ springt zur Karte auf der Pruefseite", () => {
  it("findet die Karte ueber data-dokument, sonst nichts", async () => {
    const { karteAufDerSeite } = await import("../entfernt-hinweise");
    const gefragt: string[] = [];
    const wurzel = { querySelector: (s: string) => { gefragt.push(s); return null; } } as never;
    expect(karteAufDerSeite('a"b', wurzel)).toBeNull();
    expect(gefragt).toEqual(['[data-dokument="a\\"b"]']);
  });
  it("beide Pruefseiten der Einrichtung tragen die Karte", () => {
    expect(lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx")).toContain("data-dokument={b.id} tabIndex={-1}");
    expect(lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx")).toContain("data-dokument={b.id} tabIndex={-1}");
    expect(lies("../entfernt-hinweise.tsx")).toContain("onClick={(ev) => zurKarte(ev, e.zurueckId!)}");
  });
});

describe("#1064: der Infotext bleibt im Bild", () => {
  const fenster375 = { left: 0, top: 0, right: 375, bottom: 812 };
  it("ragt bei 375 px nicht links hinaus", async () => {
    const { infotextLage } = await import("../feld");
    /* Knopf in der rechten Haelfte, Text 320 breit: frueher am rechten Rand
       des Knopfes ausgerichtet und links bei -24 px. */
    const l = infotextLage({ left: 280, right: 300, top: 100, bottom: 120 }, { breite: 320, hoehe: 80 }, fenster375, true, 24, 4);
    expect(l.left).toBeGreaterThanOrEqual(24);
    expect(l.left + Math.min(320, 375 - 48)).toBeLessThanOrEqual(375 - 24);
  });
  it("ragt nicht rechts hinaus", async () => {
    const { infotextLage } = await import("../feld");
    const l = infotextLage({ left: 1300, right: 1320, top: 100, bottom: 120 }, { breite: 320, hoehe: 80 }, { left: 0, top: 0, right: 1440, bottom: 900 }, false, 24, 4);
    expect(l.left).toBe(1440 - 24 - 320);
  });
  it("geht nach oben, wenn unten nicht alles passt und oben mehr Platz ist, und scrollt sonst selbst", async () => {
    const { infotextLage } = await import("../feld");
    const oben = infotextLage({ left: 40, right: 60, top: 500, bottom: 520 }, { breite: 300, hoehe: 200 }, { left: 0, top: 0, right: 1440, bottom: 602 }, false, 24, 4);
    expect(oben.top).toBe(500 - 4 - 200);
    expect(oben.maxHoehe).toBe(500 - 4 - 24);
    const unten = infotextLage({ left: 40, right: 60, top: 100, bottom: 120 }, { breite: 300, hoehe: 900 }, { left: 0, top: 0, right: 1440, bottom: 602 }, false, 24, 4);
    expect(unten.top).toBe(124);
    expect(unten.maxHoehe).toBe(602 - 24 - 124);
  });
  it("im Dialog in dessen sichtbaren Teil eingepasst", async () => {
    const { infotextLage } = await import("../feld");
    const dialog = { left: 440, top: 100, right: 1000, bottom: 700 };
    const l = infotextLage({ left: 960, right: 980, top: 600, bottom: 620 }, { breite: 320, hoehe: 200 }, dialog, true, 24, 4);
    expect(l.left).toBe(1000 - 24 - 320);
    expect(l.top).toBe(600 - 4 - 200);
    expect(l.maxHoehe).toBe(600 - 4 - 24 - 100);
  });
  it("schliesst, wenn der Knopf aus dem Bild gescrollt ist", async () => {
    const { knopfImBild } = await import("../feld");
    const fenster = { left: 0, top: 0, right: 1440, bottom: 900 };
    const karte = { left: 400, top: 200, right: 1000, bottom: 800 };
    expect(knopfImBild({ left: 500, right: 520, top: 300, bottom: 320 }, [fenster, karte])).toBe(true);
    expect(knopfImBild({ left: 500, right: 520, top: 170, bottom: 190 }, [fenster, karte])).toBe(false);
    expect(knopfImBild({ left: 500, right: 520, top: -40, bottom: -20 }, [fenster])).toBe(false);
    const q = lies("../feld.tsx");
    expect(q).toContain("if (!knopfImBild(k, scroller ? [fenster, scroller.getBoundingClientRect()] : [fenster])) {");
  });
  it("setzt die eingeplante Breite: 375 px, Fenster 327 px mit Weichzeichner", async () => {
    const { infotextLage, infotextBreite } = await import("../feld");
    /* Das Fenster steht mit 24 px Abstand im 375 px breiten Bildschirm und
       ist selbst der Bezugsrahmen (abgleich-vermieter.tsx). */
    const fenster = { left: 24, top: 40, right: 351, bottom: 772 };
    const l = infotextLage({ left: 300, right: 320, top: 200, bottom: 220 }, { breite: 320, hoehe: 120 }, fenster, true, 24, 4);
    expect(l.breite).toBe(327 - 48);
    expect(infotextBreite(320, fenster, 24)).toBe(279);
    expect(l.left).toBeGreaterThanOrEqual(24 + 24);
    expect(l.left + l.breite).toBeLessThanOrEqual(351 - 24);
    /* Ohne Bezugsrahmen der ganze Bildschirm: der Text behaelt 320 px. */
    const voll = infotextLage({ left: 300, right: 320, top: 200, bottom: 220 }, { breite: 320, hoehe: 120 }, { left: 0, top: 0, right: 375, bottom: 812 }, true, 24, 4);
    expect(voll.breite).toBe(320);
    expect(voll.left + voll.breite).toBeLessThanOrEqual(375 - 24);
    expect(voll.left).toBeGreaterThanOrEqual(24);
    const q = lies("../feld.tsx");
    expect(q).toContain("t.style.maxWidth = `${infotextBreite(eigene, bereich, rand)}px`;");
    expect(q).toContain("maxWidth: lage.breite");
    expect(q).toContain("const bereich = rahmen ? schnitt(fenster, rahmen.getBoundingClientRect()) : fenster;");
  });
  it("haengt im Dialog am Element mit aria-modal, damit Vorlesehilfen ihn sehen", () => {
    const q = lies("../feld.tsx");
    expect(q).toContain(`return anker?.closest<HTMLElement>('[aria-modal="true"]') ?? document.body;`);
    expect(q).not.toContain(`[aria-modal="true"]')?.parentElement`);
    expect(lies("../auswahl.tsx")).toContain('aria-describedby={[info && infoOffen ? infoId : null, fehler ? fehlerId : null].filter(Boolean).join(" ") || undefined}');
  });
  it("haengt am Rand der Seite statt in der Huelle", () => {
    const q = lies("../feld.tsx");
    expect(q).toContain("return createPortal(");
    expect(q).toContain('"block fixed overflow-y-auto z-[var(--ebene-schwebend)] "');
    expect(q).not.toContain('"block absolute top-full mt-a1');
    expect(q).toContain("!textRef.current?.contains(t)");
  });
});

describe("#938, #1029, #1044", () => {
  /* Der Knopf „Prüfen“ an der Wohnflaeche ist mit #1163 weg (ADR 0385);
     die Karte traegt ihre Marke weiter. */
  it("die Karte der Einheit traegt ihre Marke", () => {
    const q = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(q).toContain('<div key={form.schluessel} data-einheitskarte={form.schluessel} className="mt-a3 min-w-0">');
  });
  it("die Herkunft der Flaeche steht unter dem Feld Wohnflaeche", () => {
    const q = lies("../objektformular.tsx");
    const feld = q.indexOf('<Feld beschriftung="Wohnfläche"');
    const herkunft = q.indexOf("Wohnfläche {e.wohnflaeche_herkunft.text}");
    const zeilenende = q.indexOf("<FlaecheAusAbrechnung");
    expect(feld).toBeGreaterThan(0);
    expect(herkunft).toBeGreaterThan(feld);
    expect(herkunft).toBeLessThan(zeilenende);
  });
  it("die Aenderungskarte sagt „noch offen“ aus derselben Quelle", () => {
    expect(lies("../aenderungskarte.tsx")).toContain("hilfe={werte.prinzip ? undefined : PRINZIP_OFFEN}");
  });
});

describe("Zweite Pruefrunde", () => {
  it("„Öffnen“ mit gedrueckter Taste bleibt ein gewoehnlicher Verweis", async () => {
    const { gewoehnlicherKlick } = await import("../entfernt-hinweise");
    const k = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
    expect(gewoehnlicherKlick(k)).toBe(true);
    expect(gewoehnlicherKlick({ ...k, metaKey: true })).toBe(false);
    expect(gewoehnlicherKlick({ ...k, ctrlKey: true })).toBe(false);
    expect(gewoehnlicherKlick({ ...k, shiftKey: true })).toBe(false);
    expect(gewoehnlicherKlick({ ...k, button: 1 })).toBe(false);
    expect(lies("../entfernt-hinweise.tsx")).toContain("if (!gewoehnlicherKlick(ev)) return;");
  });

  it("offene Eigentuemergemeinschaft: keine Anteile in der Aenderung, die gespeicherten bleiben", async () => {
    const { ausObjekt, alsObjektaenderung } = await import("../objektformular");
    const roh = mockObjekt({ ist_weg: null, miteigentumsanteile_gesamt: 1000 }) as never;
    const { objekt, einheiten } = ausObjekt(roh);
    const a = alsObjektaenderung(objekt, einheiten);
    expect("miteigentumsanteile_gesamt" in a).toBe(false);
    expect(a.einheiten.every((e) => !("miteigentumsanteil" in e))).toBe(true);
    expect(alsObjektaenderung({ ...objekt, ist_weg: false }, einheiten).miteigentumsanteile_gesamt).toBeNull();
    expect(alsObjektaenderung({ ...objekt, ist_weg: true, miteigentumsanteile_gesamt: "1000" }, einheiten).miteigentumsanteile_gesamt).toBe(1000);
    const nachbau = lies("../../app/anbindung/mock.ts");
    expect(nachbau).toContain("miteigentumsanteile_gesamt: felder.miteigentumsanteile_gesamt === undefined ? alt?.miteigentumsanteile_gesamt ?? null : felder.miteigentumsanteile_gesamt,");
    expect(nachbau).toContain("miteigentumsanteil: eFelder.miteigentumsanteil === undefined ? bestehend?.miteigentumsanteil ?? null : eFelder.miteigentumsanteil,");
  });
});

describe("#1029: Haken an der Flaeche aus der eigenen Abrechnung", () => {
  const einheit = (teil: Record<string, unknown>) => ({
    id: "eg", objekt_id: "haus", bezeichnung: "EG", etage: null, wohnflaeche_m2: 72.5, miteigentumsanteil: null, zimmer: 3,
    nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: [], ...teil,
  }) as never;
  it("mit Haken und Info-Knopf, nur wenn die Flaeche aus einer Abrechnung stammt", async () => {
    const { EinheitZeile, flaechenherkunftInfo } = await import("../objekt-ansicht");
    const aus = einheit({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: { beleg_id: "a", zeitraum_von: "2024-08-01", zeitraum_bis: "2025-07-31" } });
    expect(flaechenherkunftInfo(aus)).toBe("Wohnfläche aus Ihrer Abrechnung 01.08.2024 – 31.07.2025.");
    const mit = renderToStaticMarkup(createElement(EinheitZeile, { einheit: aus, nummer: 1, href: "/x", bearbeiten: () => {} }));
    expect(mit).toContain("sicher gelesen");
    expect(mit).toContain('aria-label="Woher stammt die Wohnfläche?"');
    const ohne = renderToStaticMarkup(createElement(EinheitZeile, { einheit: einheit({ wohnflaeche_herkunft: "hand" }), nummer: 1, href: "/x", bearbeiten: () => {} }));
    expect(ohne).not.toContain("sicher gelesen");
    expect(flaechenherkunftInfo(einheit({ wohnflaeche_herkunft: "vertrag" }))).toBeNull();
  });
  it("der Info-Knopf steht neben dem Verweis, der Haken darin ohne eigenen Klick", async () => {
    const { EinheitZeile } = await import("../objekt-ansicht");
    const aus = einheit({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: null });
    const html = renderToStaticMarkup(createElement(EinheitZeile, { einheit: aus, nummer: 1, href: "/x", bearbeiten: () => {} }));
    const verweis = html.slice(html.indexOf("<a "), html.indexOf("</a>"));
    expect(verweis).toContain("sicher gelesen");
    expect(verweis).not.toContain("<button");
    expect(html.slice(html.indexOf("</a>"))).toContain('aria-label="Woher stammt die Wohnfläche?"');
    expect(lies("../objekt-ansicht.tsx")).not.toContain("ev.preventDefault(); ev.stopPropagation();");
  });
  it("derselbe Haken mit demselben Wort wie in Klarzeile und Abrechnungspruefung", () => {
    /* Seit #1150 mit „bestätigt“ an einer vom Vermieter uebernommenen Flaeche. */
    expect(lies("../objekt-ansicht.tsx")).toContain("{herkunft ? <Klarhaken bestaetigt={e.wohnflaeche_uebernahme?.still === false} /> : null}");
    expect(lies("../klarzeile.tsx")).toContain("{wert !== null ? <Klarhaken bestaetigt={bestaetigt} /> : null}");
    expect(lies("../abrechnungspruefung.tsx")).toContain("{klar && vollstaendig ? <Klarhaken bestaetigt={uebernommen} /> : null}");
  });
});

describe("Die Herkunft der Flaeche bleibt beim Speichern", () => {
  it("wie am Server: gleiche Zahl behaelt sie, andere setzt von Hand", async () => {
    const { flaechenherkunftNachAendern } = await import("@/app/anbindung/flaechenherkunft");
    const aus = { beleg_id: "a", zeitraum_von: "2024-08-01", zeitraum_bis: "2025-07-31" };
    const bisher = { wohnflaeche_m2: 72.5, wohnflaeche_herkunft: "abrechnung" as const, wohnflaeche_aus: aus };
    expect(flaechenherkunftNachAendern(72.5, bisher)).toEqual({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: aus });
    expect(flaechenherkunftNachAendern(70, bisher)).toEqual({ wohnflaeche_herkunft: "hand", wohnflaeche_aus: null });
    expect(flaechenherkunftNachAendern(null, bisher)).toEqual({ wohnflaeche_herkunft: "hand", wohnflaeche_aus: null });
    expect(flaechenherkunftNachAendern(50, undefined)).toEqual({ wohnflaeche_herkunft: "hand", wohnflaeche_aus: null });
    expect(flaechenherkunftNachAendern(null, undefined)).toEqual({ wohnflaeche_herkunft: null, wohnflaeche_aus: null });
  });
  it("im Nachbau und in der Vorschau der Objektseite", async () => {
    const aus = { beleg_id: "a", zeitraum_von: "2024-08-01", zeitraum_bis: "2025-07-31" };
    const objekt = mockObjekt({ einheiten: [{
      id: "eg", objekt_id: "haus", bezeichnung: "EG", etage: null, wohnflaeche_m2: 72.5, miteigentumsanteil: null, zimmer: 3,
      nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: [],
      wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: aus,
    }] });
    vi.stubGlobal("window", mockFenster({ sitzung: SITZUNG, objekte: [objekt], upload: { mietvertraege: [], rechnungen: [] }, belege: [] }).fenster);
    const { ausObjekt, alsObjektaenderung } = await import("../objektformular");
    const [geladen] = await mockClient().objekteLaden();
    const { objekt: f, einheiten } = ausObjekt(geladen);
    const gleich = await mockClient().objektSpeichern("haus", alsObjektaenderung(f, einheiten));
    expect(gleich.einheiten[0]).toMatchObject({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: aus });
    const anders = await mockClient().objektSpeichern("haus", alsObjektaenderung(f, einheiten.map((e) => ({ ...e, wohnflaeche: "70" }))));
    expect(anders.einheiten[0]).toMatchObject({ wohnflaeche_herkunft: "hand", wohnflaeche_aus: null });
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain("...flaechenherkunftNachAendern(rest.wohnflaeche_m2 ?? null, vorher),");
  });
});

describe("Runde 4", () => {
  it("Abgleich des Vermieters: Gesellschaft ohne Form stuerzt nicht ab", async () => {
    const { profilAnzupassen } = await import("../abgleich-vermieter");
    const { ausProfil } = await import("../profilformular");
    const profil = {
      id: "p", anzeigename: "Anna Muster", ist_unternehmer: false, vorname: "Anna", nachname: "Muster", telefon: null,
      email_weitere: null, rechtsform: "privatperson", gesellschaft: null,
      rechnungsadresse: { strasse: "Musterstraße", hausnummer: "1", plz: "76133", ort: "Karlsruhe" },
    } as never;
    const werte = ausProfil(profil);
    expect(profilAnzupassen(werte, profil)).toBe(false);
    expect(() => profilAnzupassen({ ...werte, rechtsform: "gesellschaft", gesellschaftsform: "" }, profil)).not.toThrow();
    expect(profilAnzupassen({ ...werte, rechtsform: "gesellschaft", gesellschaftsform: "" }, profil)).toBe(false);
    expect(profilAnzupassen({ ...werte, telefon: "0721 12345" }, profil)).toBe(true);
  });

  it("ein Klick oeffnet, und der Zeitgeber des Schwebens wird vorher geloescht", async () => {
    const { klickWirkung } = await import("../feld");
    expect(klickWirkung(false, false)).toBe("oeffnen");
    expect(klickWirkung(true, true)).toBe("anheften");
    expect(klickWirkung(true, false)).toBe("schliessen");
    const q = lies("../feld.tsx");
    const klick = q.slice(q.indexOf("  function klick() {"), q.indexOf("klickWirkung(offen, durchSchweben.current)"));
    expect(klick).toContain("if (zeitgeber.current) { clearTimeout(zeitgeber.current); zeitgeber.current = null; }");
  });

  it("Einheitenliste: der Info-Knopf liegt ueber dem freien Platz hinter der Flaeche, ausserhalb des Verweises", async () => {
    const q = lies("../objekt-ansicht.tsx");
    expect(q).toContain('<span ref={platz} aria-hidden="true" className="inline-block size-[20px] shrink-0" />');
    expect(q).toContain("{herkunft ? <FlaechenInfo info={herkunft} platz={platz} zeile={zeile} /> : null}");
    expect(q.indexOf("<FlaechenInfo info={herkunft}")).toBeGreaterThan(q.indexOf("</Link>", q.indexOf("export function EinheitZeile")));
  });

  it("die Kopfzeile der Einheitskarte bricht um", () => {
    expect(lies("../objektformular.tsx")).toContain('<div className="flex flex-wrap items-center gap-a2 pl-a4 pr-a2">');
  });
});
