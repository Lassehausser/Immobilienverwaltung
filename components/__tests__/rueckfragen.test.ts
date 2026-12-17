import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { nachRueckfragen, vertragOhneBlick } from "../pruefbildschirm";
import { antwortwert } from "../rueckfragen";
import type { Objekt, Rueckfrage, Rueckfragestand, Vertragsfeld, Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Issue #744 (ADR 0297): gezielte Rueckfragen statt der Pruefseite.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const klar = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, fundstelle: null } as unknown as Vertragsfeld);
const schwach = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.5, verankert: true, fehlt: null, rechnerisch: null, fundstelle: null } as unknown as Vertragsfeld);

const haus = (id: string) => ({ id, strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe", einheiten: [] }) as unknown as Objekt;

function frage(teil: Partial<Rueckfrage>): Rueckfrage {
  return {
    schluessel: "x", art: "rueckfrage_wert", feld: "beginn", satz: "", gelesen: null, form: null,
    kandidat: null, auswahl: [], abweichungen: [], berichtigen: false, antworten: [], antwort: null, zaehlt: true,
    ...teil,
  };
}
const antwort = (a: string, wert: string | null = null) => ({ antwort: a, wert, am: "2026-10-06T10:00:00Z" });

function vorschlag(stand: Rueckfragestand | null, felder: Record<string, Vertragsfeld> = {}): Vertragsvorschlag {
  return {
    beleg_id: "v1", seitenzahl: 3, objekt_id: null,
    objekt_vorschlag: { objekt_id: "o1", grund: "strasse_hausnummer_und_plz", ungefaehr: false, satz: "" },
    einheit_vorschlag: null, mietanpassungen: [], uebernahme: "nicht_uebernommen",
    felder: {
      beginn: schwach("2019-10-01"),
      mieter_vorname: klar("Maria"),
      mieter_nachname: klar("Schulz"),
      einheit_bezeichnung: klar("Erdgeschoss links"),
      // Seit #937 ohne Vorwahl: eine neue Einheit braucht die gelesene Nutzung.
      nutzungsart: klar("wohnen"),
      objekt_strasse: klar("Musterstraße"), objekt_hausnummer: klar("12a"), objekt_plz: klar("76133"), objekt_ort: klar("Karlsruhe"),
      ...felder,
    },
    befunde: [], konfidenz: 0.9, ist_mietvertrag: true,
    rueckfragen: stand,
  } as unknown as Vertragsvorschlag;
}

const stand = (rueckfragen: Rueckfrage[], weg: Rueckfragestand["weg"] = "ohne_pruefseite"): Rueckfragestand =>
  ({ weg, rueckfragen, offen: rueckfragen.filter((f) => !f.antwort).length, felder: [], gruende: [] });

describe("Die Antwort in der Form des Servers", () => {
  it("Datum und Zeitraum", () => {
    expect(antwortwert({ form: "datum", feld: "beginn" }, { text: "2019-11-01", bis: "", guthaben: false })).toBe("2019-11-01");
    expect(antwortwert({ form: "zeitraum", feld: "abrechnungszeitraum" }, { text: "2024-01-01", bis: "2024-12-31", guthaben: false })).toBe("2024-01-01/2024-12-31");
    expect(antwortwert({ form: "zeitraum", feld: "abrechnungszeitraum" }, { text: "2024-01-01", bis: "", guthaben: false })).toBeNull();
  });
  it("Betraege in ganzen Cent, ein Guthaben mit Minus", () => {
    expect(antwortwert({ form: "cent", feld: "gesamtkosten" }, { text: "1.661,88", bis: "", guthaben: false })).toBe("166188");
    expect(antwortwert({ form: "cent", feld: "saldo" }, { text: "42,10", bis: "", guthaben: true })).toBe("-4210");
    expect(antwortwert({ form: "cent", feld: "gesamtkosten" }, { text: "zwölf", bis: "", guthaben: false })).toBeNull();
  });
  it("Text getrimmt, leer heisst keine Antwort", () => {
    expect(antwortwert({ form: "text", feld: "mieter_nachname" }, { text: "  Schulz ", bis: "", guthaben: false })).toBe("Schulz");
    expect(antwortwert({ form: "text", feld: "mieter_nachname" }, { text: "  ", bis: "", guthaben: false })).toBeNull();
  });
});

describe("Was die Antworten festlegen", () => {
  it("stimmt heisst der gelesene Wert, anders der genannte", () => {
    const r = nachRueckfragen(stand([
      frage({ feld: "beginn", gelesen: "2019-10-01", antwort: antwort("stimmt") }),
      frage({ feld: "mieter_nachname", gelesen: "Schulze", form: "text", antwort: antwort("anders", "Schulz") }),
      frage({ feld: "mieter_vorname", gelesen: "Maria" }),
    ]));
    expect(r.werte).toEqual({ beginn: "2019-10-01", mieter_nachname: "Schulz" });
    expect(r.haus).toBeUndefined();
  });
  it("das Objekt: dieses mit Kennung, neu mit der Antwort zur Gemeinschaft", () => {
    expect(nachRueckfragen(stand([frage({ art: "rueckfrage_haus", feld: "objekt", antwort: antwort("dieses", "o2") })])).haus).toBe("o2");
    const neu = nachRueckfragen(stand([
      frage({ art: "rueckfrage_haus", feld: "objekt", antwort: antwort("neu") }),
      frage({ art: "rueckfrage_weg", feld: "ist_weg", antwort: antwort("ja"), zaehlt: false }),
    ]));
    expect(neu.haus).toBeNull();
    expect(neu.istWeg).toBe(true);
  });
});

describe("Uebernahme nach den Rueckfragen", () => {
  it("nicht, solange gefragt wird oder die Pruefseite kommt", () => {
    expect(vertragOhneBlick(vorschlag(stand([frage({ gelesen: "2019-10-01" })], "fragen")), [haus("o1")])).toBeNull();
    expect(vertragOhneBlick(vorschlag(stand([], "pruefseite")), [haus("o1")])).toBeNull();
  });
  it("mit dem beantworteten Objekt und Wert, obwohl der Wert schwach gelesen ist", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ feld: "beginn", gelesen: "2019-10-01", antwort: antwort("anders", "2019-11-01") }),
      frage({ art: "rueckfrage_haus", feld: "objekt", antwort: antwort("dieses", "o2") }),
    ])), [haus("o1"), haus("o2")]);
    expect(e).not.toBeNull();
    expect(e!.objekt_id).toBe("o2");
    expect(e!.mietverhaeltnis.beginn).toBe("2019-11-01");
    expect(e!.angesehen).toBe(false);
  });
  it("neues Objekt mit der Antwort zur Eigentuemergemeinschaft", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ art: "rueckfrage_haus", feld: "objekt", antwort: antwort("neu") }),
      frage({ art: "rueckfrage_weg", feld: "ist_weg", antwort: antwort("ja"), zaehlt: false }),
    ]), { beginn: klar("2019-10-01") }), []);
    expect(e!.objekt_id).toBeNull();
    expect(e!.objekt?.ist_weg).toBe(true);
    expect(e!.objekt?.strasse).toBe("Musterstraße");
  });
  it("ohne Rueckfragen vom Server bleibt die alte Regel", () => {
    expect(vertragOhneBlick(vorschlag(null), [haus("o1")])).toBeNull();
    expect(vertragOhneBlick(vorschlag(null, { beginn: klar("2019-10-01") }), [haus("o1")])).not.toBeNull();
  });
});

describe("Die Karten zeigen die Fragen", () => {
  it("Vertrag und Abrechnung, mit dem Weg zur ganzen Pruefseite", () => {
    const vertrag = lies("../pruefbildschirm.tsx");
    /* Seit ADR 0333 ueber `kartenansicht`, mit festgehaltenen Fragen. */
    expect(vertrag).toContain('ansicht === "fragen" && standDerFragen ? (');
    expect(vertrag).toContain('if (e.weg === "fragen") return "fragen";');
    const abrechnung = lies("../abrechnungspruefung.tsx");
    expect(abrechnung).toContain("api().rueckfragen(beleg.id)");
    expect(abrechnung).toContain('rueckfragen?.weg === "fragen" && !allesPruefen');
    expect(lies("../rueckfragen.tsx")).toContain(">\n        Alle Angaben prüfen\n");
  });
  it("Am Objekt berichtigen nur ueber den schmalen Weg aus #729", () => {
    const baustein = lies("../rueckfragen.tsx");
    expect(baustein).toContain("api().objektAnschriftBerichtigen(objekt, belegId)");
    expect(baustein).not.toContain("objektSpeichern");
  });
});
