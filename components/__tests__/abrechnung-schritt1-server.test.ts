import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mvZeile } from "@/app/texte/mietverhaeltniszeile";
import { rechnungInAnderemJahrInfo, rechnungInAnderemJahrSatz } from "@/app/texte/abrechnungshinweise";
import { flaechenherkunftText, flaechenvorschlagText } from "@/app/texte/wohnflaeche";
import { ausObjekt } from "@/components/objektformular";
import { standUeberholt } from "@/components/flaechenvorschlaege";
import { ApiFehler, type Objekt, type Pruefmietverhaeltnis } from "@/app/anbindung";

/* ===========================================================================
   Die Anzeige zu drei Serverteilen in Schritt 1 der Abrechnung und am Objekt:

   - #1080 (#1040, D4): die Zeile je Mietverhaeltnis nennt die Stufen im
     Zeitraum, bei einem Wechsel jede mit ihrem Beginn. Ohne Knopf.
   - #1081 (#1034, ADR 0355): `rechnung_in_anderem_jahr` steht unter „Zur
     Kenntnis“ mit eigenem Satz und dem Weg zur Rechnung.
   - #1085 (#1029, #919, ADR 0356): vor Schritt 1 die Wohnflaechen still
     nachziehen; der Vorschlag am Hindernis mit „Übernehmen“; die Herkunft
     der Flaeche am Objekt; der Vorauszahlungsvergleich in Schritt 1; das
     Objekt laedt beim Zurueckkommen neu, solange kein Block offen ist.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const pruefen = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");

const zeitraum = { zeitraum_von: "2025-08-01", zeitraum_bis: "2026-07-31" };
const mv = (teil: Partial<Pruefmietverhaeltnis>): Pruefmietverhaeltnis => ({
  id: "mv1",
  einheit_bezeichnung: "EG",
  bezeichnung: "Mieterin EG",
  beginn: "2020-01-01",
  ende: null,
  nutzung_von: "2025-08-01",
  nutzung_bis: "2026-07-31",
  personen_hundertstel: 200,
  vorauszahlung_monat_cent: 54000,
  bestaetigt: false,
  ...teil,
} as Pruefmietverhaeltnis);

describe("Zeile je Mietverhaeltnis (#1040, D4)", () => {
  it("eine Stufe: der Einzelwert, ausdruecklich als Vorauszahlung", () => {
    expect(mvZeile(mv({ vorauszahlung_stufen: [{ ab: "2025-08-01", monat_cent: 54000 }] }), zeitraum))
      .toBe("ganzer Zeitraum, 2 Personen, Vorauszahlung 540,00 EUR im Monat");
  });

  it("ein Wechsel im Zeitraum: beide Stufen, die zweite mit Datum", () => {
    const z = mvZeile(mv({
      vorauszahlung_monat_cent: 20000,
      vorauszahlung_stufen: [{ ab: "2025-08-01", monat_cent: 20000 }, { ab: "2026-01-01", monat_cent: 24000 }],
    }), zeitraum);
    expect(z).toBe("ganzer Zeitraum, 2 Personen, Vorauszahlung 200,00 EUR, ab 01.01.2026 240,00 EUR im Monat");
  });

  it("die Personen ebenso", () => {
    const z = mvZeile(mv({
      personen_hundertstel: 100,
      personen_stufen: [{ ab: "2025-08-01", hundertstel: 100 }, { ab: "2026-03-01", hundertstel: 200 }],
    }), zeitraum);
    expect(z).toContain("1 Person, ab 01.03.2026 2 Personen,");
  });

  it("eine Stufe, die erst im Zeitraum beginnt, traegt ihr Datum", () => {
    expect(mvZeile(mv({
      vorauszahlung_monat_cent: 24000,
      vorauszahlung_stufen: [{ ab: "2026-01-01", monat_cent: 24000 }],
    }), zeitraum)).toBe("ganzer Zeitraum, 2 Personen, Vorauszahlung ab 01.01.2026 240,00 EUR im Monat");
  });

  it("zwei Stufen, die erste erst im Zeitraum: beide mit Datum", () => {
    expect(mvZeile(mv({
      vorauszahlung_stufen: [{ ab: "2025-10-01", monat_cent: 20000 }, { ab: "2026-01-01", monat_cent: 24000 }],
    }), zeitraum)).toContain("Vorauszahlung ab 01.10.2025 200,00 EUR, ab 01.01.2026 240,00 EUR im Monat");
  });

  it("die Personen ebenso, mit einer und mit zwei Stufen", () => {
    expect(mvZeile(mv({ personen_stufen: [{ ab: "2026-02-01", hundertstel: 300 }] }), zeitraum))
      .toContain("ganzer Zeitraum, ab 01.02.2026 3 Personen,");
    expect(mvZeile(mv({ personen_stufen: [{ ab: "2025-09-01", hundertstel: 100 }, { ab: "2026-02-01", hundertstel: 200 }] }), zeitraum))
      .toContain("ab 01.09.2025 1 Person, ab 01.02.2026 2 Personen,");
    /* Beginnt die Stufe mit der Nutzung, steht kein Datum davor. */
    expect(mvZeile(mv({ personen_stufen: [{ ab: "2025-08-01", hundertstel: 200 }] }), zeitraum))
      .toContain("ganzer Zeitraum, 2 Personen,");
  });

  it("ohne Listen (Nachbau) und ohne Werte wie bisher", () => {
    expect(mvZeile(mv({ personen_hundertstel: null, vorauszahlung_monat_cent: null }), zeitraum))
      .toBe("ganzer Zeitraum, Personen fehlen, Vorauszahlung fehlt");
  });

  it("die Seite nimmt die Zeile aus app/texte und hat weiter keinen Knopf je Mietverhaeltnis", () => {
    /* Seit dem 2026-11-04 ohne die Karte „Mietverhältnisse“ (Nico). */
    expect(pruefen).not.toContain('titel="Mietverhältnisse"');
    expect(pruefen).not.toContain("function mvZeile");
    expect(pruefen).not.toContain("abrechnungMietverhaeltnisBestaetigen");
  });
});

describe("Rechnung in einem anderen Jahr (#1034, ADR 0355)", () => {
  const h = {
    art: "rechnung_in_anderem_jahr" as const,
    meldung: "Platzhalter",
    beleg_id: "b1",
    lieferant: "Stadt Musterstadt",
    rechnungsdatum: "2025-07-15",
    betrag_cent: 185067,
    faellt_in: { von: "2024-08-01", bis: "2025-07-31" },
  };

  /* Seit ADR 0474: sichtbar nur Absender, Datum und die Frage; Betrag und
     Jahr stehen im Infoknopf. */
  it("nennt Lieferant und Datum, und im Infoknopf Betrag und das Jahr, in das sie faellt", () => {
    expect(rechnungInAnderemJahrSatz(h)).toBe("Stadt Musterstadt vom 15.07.2025: Wann bezahlt?");
    expect(rechnungInAnderemJahrInfo(h)).toBe(
      "Die Rechnung über 1.850,67 EUR zählt nach ihrem Datum für "
      + "01.08.2024 – 31.07.2025, ihre Leistung reicht in diese Abrechnung. Tragen Sie ein, wann sie bezahlt wurde.",
    );
  });

  it("ohne Lieferant und ohne Betrag", () => {
    expect(rechnungInAnderemJahrSatz({ ...h, lieferant: null, betrag_cent: null })).toBe("Eine Rechnung vom 15.07.2025: Wann bezahlt?");
    expect(rechnungInAnderemJahrInfo({ ...h, lieferant: null, betrag_cent: null }).startsWith("Die Rechnung zählt")).toBe(true);
  });

  it("steht als Frage mit Monatswahl im Schritt „Kosten“, nicht mehr unter „Zur Kenntnis“", () => {
    /* Seit dem 2026-11-09 (Nico): „Wann bezahlt?“ ist eine Frage. */
    expect(pruefen).toContain('h.art === "rechnung_in_anderem_jahr" || h.art === "zahlung_nahe_zeitraumende"');
    expect(pruefen).toContain("!istFrage(h) && !imSchrittKosten(h)");
    expect(pruefen).not.toContain("wannBezahltRest(");
    const w = lies("../wann-bezahlt.tsx");
    expect(w).toContain("info: h.art === \"rechnung_in_anderem_jahr\" ? rechnungInAnderemJahrInfo(h) : zahlungNaheZeitraumendeInfo(h),");
    expect(w).toContain("monate: jeBeleg.get(h.beleg_id)?.monate ?? [],");
    /* Eine Karte je Rechnung im Durchgang der Kostenfragen. */
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain("...wannBezahlt.map((zeile) => ({ art: \"zahlung\" as const, zeile })),");
    expect(k).toContain("await api().zahlungsmonateSetzen(objektId, {");
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx")).toContain("const zahlungszeilen = useZahlungszeilen(pruefung);");
  });
});

describe("Wohnflaeche aus der eigenen Abrechnung (#1029, ADR 0356)", () => {
  it("vor Schritt 1 einmal nachziehen, dann die Pruefung laden", () => {
    const nachziehen = pruefen.indexOf("wohnflaechenNachziehen(");
    const laden = pruefen.indexOf("abrechnungPruefungLaden(id))");
    expect(nachziehen).toBeGreaterThan(-1);
    expect(laden).toBeGreaterThan(nachziehen);
    /* Scheitert das Nachziehen, wird trotzdem geladen. */
    expect(pruefen).toMatch(/wohnflaechenNachziehen\(.*\)\s*\.catch\(\(\) => null\)\s*\.then\(\(\) => api\(\)\.abrechnungPruefungLaden\(id\)\)/);
  });

  it("die Anbindung ruft beide Routen", () => {
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toContain("ZUGANG.wohnflaechenNachziehen");
    expect(http).toContain("ZUGANG.wohnflaecheUebernehmen");
    expect(http).toContain("koerper: { beleg_id: belegId }");
    const index = lies("../../app/anbindung/index.ts");
    expect(index).toContain('"wohnflaechenNachziehen"');
    expect(index).toContain('"wohnflaecheUebernehmen"');
  });

  it("das Hindernis traegt den Vorschlag im Feld, daneben die Herkunft im Infoknopf", () => {
    /* Seit dem 2026-11-05 eine Frage „Wie groß sind die Einheiten?“
       (`Flaechenfrage`), ohne „prüfen“ und ohne Weg zum Objekt (Nico).
       Unveraendert gespeichert bleibt die Herkunft: Uebernahme statt Liste. */
    const wege = lies("../hinderniswege.tsx");
    expect(wege).toContain("<Flaechenfrage key={h.einheiten.join(\"|\")} objektId={objektId} einheiten={h.einheiten} vorschlaege={h.vorschlaege ?? []} mitKnopf={durchgang} onErledigt={onErledigt} />");
    const frage = lies("../flaechenfrage.tsx");
    expect(frage).toContain("api().wohnflaecheUebernehmen(v.einheit_id, v.beleg_id!)");
    /* Seit ADR 0474 im Infoknopf statt in Klammern. */
    expect(frage).toContain("text={`Aus Ihrer Abrechnung ${datum(v.zeitraum_von)} – ${datum(v.zeitraum_bis)}.`}");
    expect(frage).toContain("return v ? flaecheText(v.hundertstel) : \"\";");
    expect(frage).not.toContain("Textknopf");
    expect(frage).not.toContain("Statusmarke");
  });

  it("ein ueberholter Vorschlag laedt die Pruefung neu statt rot zu melden", () => {
    const absage = (kennung: string) => new ApiFehler("x", "Satz", undefined, undefined, { ok: false, kennung });
    expect(standUeberholt(absage("wohnflaeche_schon_eingetragen"))).toBe(true);
    expect(standUeberholt(absage("wohnflaeche_vorschlag_entfallen"))).toBe(true);
    expect(standUeberholt(absage("gibt_es_nicht_mehr"))).toBe(false);
    expect(standUeberholt(new ApiFehler("serverfehler", "Satz"))).toBe(false);
    expect(standUeberholt(new Error("netz"))).toBe(false);
    const vorschlag = lies("../flaechenvorschlaege.tsx");
    expect(vorschlag).toContain("if (standUeberholt(f)) {");
  });
  it("scheitert das Neuladen nach einem ueberholten Vorschlag, steht ein Satz da", () => {
    expect(lies("../flaechenvorschlaege.tsx")).toContain('satz: "Die Abrechnung ließ sich nicht neu laden."');
  });

  it("der Vorschlag nennt Einheit, Flaeche und Abrechnung", () => {
    expect(flaechenvorschlagText("2 Geschoss", { hundertstel: 10400, zeitraum_von: "2024-08-01", zeitraum_bis: "2025-07-31" }))
      .toBe("2 Geschoss: 104,00 m², aus Ihrer Abrechnung 01.08.2024 – 31.07.2025");
  });

  it("die Herkunft nur bei einer Flaeche aus der Abrechnung", () => {
    const aus = { beleg_id: "b1", zeitraum_von: "2024-08-01", zeitraum_bis: "2025-07-31" };
    expect(flaechenherkunftText({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: aus }))
      .toBe("aus Ihrer Abrechnung 01.08.2024 – 31.07.2025");
    expect(flaechenherkunftText({ wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: null })).toBe("aus Ihrer Abrechnung");
    expect(flaechenherkunftText({ wohnflaeche_herkunft: "hand", wohnflaeche_aus: aus })).toBeNull();
    expect(flaechenherkunftText({ wohnflaeche_herkunft: "vertrag" })).toBeNull();
    expect(flaechenherkunftText({})).toBeNull();
  });

  it("das Formular traegt sie mit der geladenen Zahl, die Uebersicht zeigt sie", () => {
    const o = {
      id: "o1", bezeichnung: "", strasse: "Musterstraße", hausnummer: "1", plz: "12345", ort: "Musterstadt",
      verbrauchsanteil_heizung: 0.5, verbrauchsanteil_warmwasser: 0.5, einheiten: [{
        id: "e1", bezeichnung: "EG", etage: null, wohnflaeche_m2: 181, zimmer: null, nutzungsart: "wohnen",
        miteigentumsanteil: null, wird_vermietet: true, hat_feuerstaette: false,
        wohnflaeche_herkunft: "abrechnung", wohnflaeche_aus: { beleg_id: "b1", zeitraum_von: "2024-08-01", zeitraum_bis: "2025-07-31" },
      }],
      wirtschaftsjahr_beginn_tag: 1, wirtschaftsjahr_beginn_monat: 8,
    } as unknown as Objekt;
    const [e] = ausObjekt(o).einheiten;
    expect(e.wohnflaeche_herkunft).toEqual({ text: "aus Ihrer Abrechnung 01.08.2024 – 31.07.2025", wert: e.wohnflaeche });
    const formular = lies("../objektformular.tsx");
    expect(formular).toContain("e.wohnflaeche === e.wohnflaeche_herkunft.wert");
    expect(lies("../objekt-uebersicht.tsx")).toContain("flaechenherkunftText(e)");
  });

  it("das Objekt laedt beim Zurueckkommen neu, nur ohne offenen Block", () => {
    const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(seite).toContain('document.addEventListener("visibilitychange", sichtbar)');
    expect(seite).toContain("if (neu || bearbeitung !== null) return;");
  });
});

describe("Vorauszahlungsvergleich in Schritt 1 (#919, ADR 0356, Punkt 3)", () => {
  it("unter der Zeile des Mietverhaeltnisses, derselbe Satz wie bei den Mietverhaeltnissen", () => {
    /* Seit dem 2026-11-04 als Karte im Durchgang; seit dem 2026-11-09 im
       Schritt „Kosten“ unter „Zahlungen“ (components/kostenfragen.tsx). */
    const fragen = lies("../kostenfragen.tsx");
    expect(fragen).toContain('import { Vorauszahlungshinweis } from "@/components/mietverhaeltnisse-erfassung"');
    expect(fragen).toContain("<Vorauszahlungshinweis v={karte.mv.vorauszahlung_vergleich ?? null} />");
    expect(fragen).toContain("const vorauszahlungen = p.mietverhaeltnisse.filter((m) => m.vorauszahlung_vergleich);");
    expect(fragen).toContain('.map((m) => ({ art: "vorauszahlung" as const, mv: m })),');
    expect(pruefen).not.toContain("Vorauszahlungshinweis");
  });
});
