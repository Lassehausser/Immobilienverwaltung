"use client";

import { useEffect, useState } from "react";
import { Feld, Liste } from "./feld";
import { Knopf, Textknopf } from "./knopf";
import { Karte, Hinweis, Ueberschrift } from "./schale";
import { Fortschritt, type Schritt } from "./fortschritt";
import { Radio, Radiogruppe } from "./auswahl";
import { Maengelliste } from "./maengelliste";
import { api, ApiFehler, type Kaufbewertungseingabe, type Kaufbewertungsergebnis, type Kaufbewertungsrumpf, type Nutzungsartangaben } from "@/app/anbindung";
import { ladeEntwurf, loescheEntwurf, speichereEntwurf } from "@/app/entwurf";
import { betrag, centAus, hundertstelAus, monatJahr, prozent } from "@/app/anbindung/format";
import {
  BUNDESLAENDER,
  GRUNDERWERBSTEUER_HUNDERTSTEL,
  afaNachBaujahr,
  type Objektart,
  vorgabeKaufbewertung,
  type Bundesland,
} from "@/lib/finanzen/kaufbewertung-vorgaben";

/* ===========================================================================
   Kaufbewertungsformular - die Angaben zu einem Objekt vor dem Kauf, in
   sechs Schritten (ADR 0349).

   Rund fuenfzig Angaben, wie in der Vorlage. Vorbelegt ist, was gesetzlich
   oder ueblich festliegt; Pflicht sind Anschrift, Kaufdatum, Kaufpreis und
   die persoenlichen Angaben (`PERSOENLICH`). Die Saetze kommen aus
   `vorgabeKaufbewertung`, die Grunderwerbsteuer folgt dem gewaehlten Land.

   Je Nutzungsart - Wohneinheiten, WG-Zimmer, Gewerbe- und Nutzflaechen,
   Stellplaetze - stehen Miete und Kosten nur, wenn im ersten Schritt eine
   Anzahl oder Flaeche dafuer angegeben ist. Wer nur Wohneinheiten kauft,
   sieht vier Felder fuer die Kosten statt sechzehn.

   Hier wird nichts gerechnet. Das Formular liest Eingaben in Cent,
   Hundertstel Prozent und Zehntel m² und gibt sie weiter; das Ergebnis
   kommt von der Datenquelle.
   =========================================================================== */

type Schrittname = "objekt" | "kauf" | "miete" | "kosten" | "finanzierung" | "steuer";

const SCHRITTE: readonly Schritt<Schrittname>[] = [
  { schluessel: "objekt", text: "Objekt", pfad: "" },
  { schluessel: "kauf", text: "Kauf", pfad: "" },
  { schluessel: "miete", text: "Kaltmiete", pfad: "" },
  { schluessel: "kosten", text: "Kosten", pfad: "" },
  { schluessel: "finanzierung", text: "Finanzierung", pfad: "" },
  { schluessel: "steuer", text: "Steuer", pfad: "" },
];

type Art = "wohnungen" | "wgZimmer" | "sonstigeFlaechen" | "stellplaetze";

const ARTEN: { art: Art; name: string; nachFlaeche: boolean; je: string; einheit: string }[] = [
  { art: "wohnungen", name: "Wohneinheiten", nachFlaeche: true, je: "je m²", einheit: "Einheit" },
  { art: "wgZimmer", name: "WG-Zimmer", nachFlaeche: false, je: "je Zimmer", einheit: "Zimmer" },
  { art: "sonstigeFlaechen", name: "Gewerbe- und Nutzflächen", nachFlaeche: true, je: "je m²", einheit: "Fläche" },
  { art: "stellplaetze", name: "Stellplätze", nachFlaeche: false, je: "je Stellplatz", einheit: "Stellplatz" },
];


/** Das Formular als Text, wie getippt. Schluessel siehe `leerAus`. */
export type Kaufbewertungsformular = Record<string, string>;

// --- Umwandeln ----------------------------------------------------------------

/* Zehntel m² aus "72,5" oder "72". Hoechstens eine Nachkommastelle. */
/* Tausenderpunkte beim Tippen: "1000000" wird "1.000.000", die Stellen nach
   dem Komma bleiben, wie sie sind. Fuer Betraege und Flaechen; ein Satz in
   Prozent erreicht keine tausend. Wunsch von Nico, 2026-10-13. */
export function mitPunkten(text: string): string {
  const [ganz, ...rest] = text.replace(/\./g, "").split(",");
  const gruppiert = ganz.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return rest.length > 0 ? `${gruppiert},${rest.join("")}` : gruppiert;
}

/* Wohin die Schreibmarke nach dem Einsetzen der Punkte gehoert: hinter
   ebenso viele Ziffern und Kommas wie vorher, die Punkte zaehlen nicht. */
function markeNach(formatiert: string, zeichenDavor: number): number {
  if (zeichenDavor === 0) return 0;
  let gezaehlt = 0;
  for (let i = 0; i < formatiert.length; i++) {
    if (formatiert[i] !== ".") gezaehlt++;
    if (gezaehlt === zeichenDavor) return i + 1;
  }
  return formatiert.length;
}

export function zehntelAus(text: string): number | null {
  const t = text.replace(/\s|m²|\./g, "");
  if (!t) return null;
  if (!/^\d+(,\d)?$/.test(t)) return null;
  const [ganz, dez = "0"] = t.split(",");
  return Number(ganz) * 10 + Number(dez);
}

function zehntelText(z: number): string {
  return z === 0 ? "" : mitPunkten(`${Math.trunc(z / 10)}${z % 10 ? `,${z % 10}` : ""}`);
}

function anzahlAus(text: string): number | null {
  const t = text.trim();
  if (!t) return 0;
  return /^\d+$/.test(t) ? Number(t) : null;
}

const betragText = (cent: number) => (cent === 0 ? "" : betrag(cent));
const satzText = (h: number) => prozent(h).replace(" %", "");

/** Das Formular aus einer Eingabe, zum Aendern oder mit der Vorbelegung. */
export function formularAus(bezeichnung: string, e: Kaufbewertungseingabe): Kaufbewertungsformular {
  const f: Kaufbewertungsformular = {
    bezeichnung,
    kaufdatum: e.kaufdatum,
    bundesland: e.bundesland ?? "",
    objektart: e.objektart,
    baujahr: e.baujahr === null ? "" : String(e.baujahr),
    hausgeld: betragText(e.hausgeldCent),
    hausgeldUmlagefaehig: betragText(e.hausgeldUmlagefaehigCent),
    hausgeldRuecklage: betragText(e.hausgeldRuecklageCent),
    kaufpreis: betragText(e.kaufpreisCent),
    kaufpreisStellplatz: betragText(e.kaufpreisStellplatzCent),
    makler: satzText(e.maklerHundertstel),
    notar: satzText(e.notarHundertstel),
    grundbuch: satzText(e.grundbuchHundertstel),
    grunderwerbsteuer: satzText(e.grunderwerbsteuerHundertstel),
    renovierung: betragText(e.renovierungCent),
    kueche: betragText(e.kuecheCent),
    sanitaer: betragText(e.sanitaerCent),
    sonstigeAusstattung: betragText(e.sonstigeAusstattungCent),
    kontofuehrung: betragText(e.kontofuehrungMonatCent),
    kostensteigerung: satzText(e.kostensteigerungHundertstel),
    mietsteigerung: satzText(e.mietsteigerungHundertstel),
    wertsteigerung: satzText(e.wertsteigerungHundertstel),
    eigenkapital: betragText(e.eigenkapitalCent),
    foerderung: betragText(e.foerderungCent),
    zins: satzText(e.zinsHundertstel),
    tilgung: satzText(e.tilgungHundertstel),
    zinsbindung: String(e.zinsbindungJahre),
    anschlusszins: satzText(e.anschlusszinsHundertstel),
    gebaeudeanteil: satzText(e.gebaeudeanteilHundertstel),
    afaGebaeude: satzText(e.afaGebaeudeHundertstel),
    afaAusstattung: satzText(e.afaAusstattungHundertstel),
    grenzsteuersatz: satzText(e.grenzsteuersatzHundertstel),
    haltedauer: String(e.haltedauerJahre),
    verkaufskosten: satzText(e.verkaufskostenHundertstel),
  };
  for (const { art } of ARTEN) {
    const a = e[art];
    f[`${art}.anzahl`] = a.anzahl === 0 ? "" : String(a.anzahl);
    f[`${art}.flaeche`] = zehntelText(a.flaecheZehntel);
    f[`${art}.miete`] = betragText(a.mieteCent);
    f[`${art}.verwaltung`] = betragText(a.verwaltungCent);
    f[`${art}.instandhaltung`] = betragText(a.instandhaltungCent);
    f[`${art}.ruecklage`] = betragText(a.ruecklageCent);
    f[`${art}.mietausfall`] = satzText(a.mietausfallHundertstel);
  }
  return f;
}

/* Was nur der Kaeufer wissen kann, beginnt leer und ist Pflicht: die
   Konditionen seiner Bank und sein Steuersatz. Vorbelegt bleibt, was
   gesetzlich oder ueblich festliegt (Nico, 2026-10-13). */
export const PERSOENLICH = ["zins", "tilgung", "zinsbindung", "anschlusszins", "grenzsteuersatz"] as const;

export function leeresFormular(heute: string): Kaufbewertungsformular {
  const f = formularAus("", vorgabeKaufbewertung(heute));
  for (const k of PERSOENLICH) f[k] = "";
  // Was gekauft wird, sagt der Kaeufer; eine Vorauswahl waere eine Behauptung.
  f.objektart = "";
  return f;
}

/** Ob eine Nutzungsart im Objekt vorkommt: eine Anzahl oder eine Flaeche ist angegeben. */
export function artKommtVor(f: Kaufbewertungsformular, art: Art): boolean {
  return (anzahlAus(f[`${art}.anzahl`] ?? "") ?? 0) > 0 || (zehntelAus(f[`${art}.flaeche`] ?? "") ?? 0) > 0;
}

/**
 * Das Formular nach einer Aenderung am Sollzins. Der Anschlusszins folgt ihm
 * mit einem Prozentpunkt Abstand, solange er selbst nicht geaendert ist --
 * dieselbe Regel wie bei der Grunderwerbsteuer und dem Land.
 */
export function zinsGesetzt(alt: Kaufbewertungsformular, wert: string): Kaufbewertungsformular {
  const bisher = hundertstelAus(alt.zins ?? "");
  const anschluss = hundertstelAus(alt.anschlusszins ?? "");
  const neu = hundertstelAus(wert.replace(".", ","));
  const folgt = bisher !== null && anschluss === bisher + 100 && neu !== null;
  return { ...alt, zins: wert, anschlusszins: folgt ? satzText(neu + 100) : alt.anschlusszins };
}

/**
 * Das Formular nach einer Aenderung am Baujahr. Die Gebaeudeabschreibung folgt
 * dem Vorschlag fuer das Baujahr (`afaNachBaujahr`), solange sie nicht selbst
 * geaendert ist -- dieselbe Regel wie bei Land und Grunderwerbsteuer.
 */
export function baujahrGesetzt(alt: Kaufbewertungsformular, wert: string): Kaufbewertungsformular {
  const jahr = (t: string) => (/^\d{4}$/.test(t.trim()) ? Number(t.trim()) : null);
  const bisher = afaNachBaujahr(jahr(alt.baujahr ?? "")) ?? vorgabeKaufbewertung("").afaGebaeudeHundertstel;
  const neu = afaNachBaujahr(jahr(wert));
  const folgt = neu !== null && hundertstelAus(alt.afaGebaeude ?? "") === bisher;
  return { ...alt, baujahr: wert, afaGebaeude: folgt ? satzText(neu) : alt.afaGebaeude };
}

/** Das Formular nach der Wahl eines Landes. Siehe `landWaehlen`. */
export function landGewaehlt(alt: Kaufbewertungsformular, code: string): Kaufbewertungsformular {
  const bisher = alt.bundesland
    ? GRUNDERWERBSTEUER_HUNDERTSTEL[alt.bundesland as Bundesland]
    : vorgabeKaufbewertung("").grunderwerbsteuerHundertstel;
  const unveraendert = !alt.grunderwerbsteuer.trim() || hundertstelAus(alt.grunderwerbsteuer) === bisher;
  return {
    ...alt,
    bundesland: code,
    grunderwerbsteuer: code && unveraendert ? satzText(GRUNDERWERBSTEUER_HUNDERTSTEL[code as Bundesland]) : alt.grunderwerbsteuer,
  };
}

type Pruefergebnis = { rumpf: Kaufbewertungsrumpf | null; fehler: Record<string, string> };

const BETRAG_FEHLER = "Ein Betrag in Euro, etwa 1.250,00.";
const SATZ_FEHLER = "Ein Satz in Prozent zwischen 0 und 100, etwa 3,5.";

/* Aus dem Formular die Eingabe fuer die Datenquelle, oder die Fehler je Feld.
   Alle auf einmal. Ein leeres Betragsfeld zaehlt als null Euro. */
export function pruefe(f: Kaufbewertungsformular): Pruefergebnis {
  const fehler: Record<string, string> = {};
  const b = (k: string): number => {
    const t = (f[k] ?? "").trim();
    if (!t) return 0;
    const c = centAus(t);
    if (c === null) { fehler[k] = BETRAG_FEHLER; return 0; }
    return c;
  };
  const s = (k: string): number => {
    const t = (f[k] ?? "").trim();
    if (!t) return 0;
    const h = hundertstelAus(t.replace(".", ","));
    if (h === null || h > 10_000) { fehler[k] = SATZ_FEHLER; return 0; }
    return h;
  };
  const n = (k: string): number => {
    const a = anzahlAus(f[k] ?? "");
    if (a === null) { fehler[k] = "Eine ganze Zahl, etwa 4."; return 0; }
    return a;
  };
  const z = (k: string): number => {
    const t = (f[k] ?? "").trim();
    if (!t) return 0;
    const w = zehntelAus(t);
    if (w === null) { fehler[k] = "Eine Fläche in m², etwa 72,5."; return 0; }
    return w;
  };

  if (!(f.bezeichnung ?? "").trim()) fehler.bezeichnung = "Die Anschrift fehlt.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.kaufdatum ?? "")) fehler.kaufdatum = "Das Kaufdatum fehlt.";
  const kaufpreis = b("kaufpreis");
  if (!fehler.zinsbindung && (anzahlAus(f.zinsbindung ?? "") ?? 0) > 50) fehler.zinsbindung = "Höchstens 50 Jahre.";
  if (!fehler.haltedauer && (anzahlAus(f.haltedauer ?? "") ?? 0) > 45) fehler.haltedauer = "Höchstens 45 Jahre.";
  // Hoechstens 10 % Steigerung im Jahr, wie am Server: mehr ist meist ein
  // Tippfehler (20 statt 2,0) und ueber fuenfzig Jahre nicht zu rechnen.
  for (const k of ["kostensteigerung", "mietsteigerung", "wertsteigerung"]) {
    if (!fehler[k] && (hundertstelAus((f[k] ?? "").replace(".", ",")) ?? 0) > 1_000) fehler[k] = "Höchstens 10 Prozent im Jahr.";
  }
  const leer = (k: string) => !(f[k] ?? "").trim();
  if (leer("zins")) fehler.zins = "Der Sollzins fehlt. Ohne Darlehen 0 eintragen.";
  if (leer("tilgung")) fehler.tilgung = "Die Tilgung fehlt. Ohne Darlehen 0 eintragen.";
  if (leer("zinsbindung")) fehler.zinsbindung = "Die Zinsbindung fehlt. 0 heißt: fest bis zum Ende.";
  else if ((anzahlAus(f.zinsbindung) ?? 0) > 0 && leer("anschlusszins")) {
    fehler.anschlusszins = "Der Anschlusszins fehlt. Vorsichtig gerechnet etwa ein Prozentpunkt über dem Sollzins.";
  }
  if (leer("grenzsteuersatz")) fehler.grenzsteuersatz = "Der Grenzsteuersatz fehlt. Er steht im letzten Steuerbescheid.";
  if (f.objektart !== "wohnung" && f.objektart !== "objekt") fehler.objektart = "Es fehlt, ob Sie eine Eigentumswohnung oder ein ganzes Objekt kaufen.";
  const baujahrText = (f.baujahr ?? "").trim();
  if (baujahrText && !/^\d{4}$/.test(baujahrText)) fehler.baujahr = "Eine Jahreszahl, etwa 1978.";
  if (f.objektart === "wohnung" && leer("hausgeld")) fehler.hausgeld = "Das Hausgeld fehlt. Es steht im Wirtschaftsplan der Gemeinschaft.";
  if (!fehler.kaufpreis && kaufpreis <= 0) fehler.kaufpreis = "Der Kaufpreis ist ein Betrag über null, etwa 285.000,00.";

  const art = (a: Art): Nutzungsartangaben => ({
    anzahl: n(`${a}.anzahl`),
    flaecheZehntel: z(`${a}.flaeche`),
    mieteCent: b(`${a}.miete`),
    verwaltungCent: b(`${a}.verwaltung`),
    instandhaltungCent: b(`${a}.instandhaltung`),
    ruecklageCent: b(`${a}.ruecklage`),
    mietausfallHundertstel: s(`${a}.mietausfall`),
  });

  const eingaben: Kaufbewertungseingabe = {
    kaufdatum: f.kaufdatum ?? "",
    bundesland: (f.bundesland || null) as Bundesland | null,
    objektart: (f.objektart === "wohnung" ? "wohnung" : "objekt") as Objektart,
    baujahr: baujahrText && /^\d{4}$/.test(baujahrText) ? Number(baujahrText) : null,
    hausgeldCent: f.objektart === "wohnung" ? b("hausgeld") : 0,
    hausgeldUmlagefaehigCent: f.objektart === "wohnung" ? b("hausgeldUmlagefaehig") : 0,
    hausgeldRuecklageCent: f.objektart === "wohnung" ? b("hausgeldRuecklage") : 0,
    wohnungen: art("wohnungen"),
    wgZimmer: art("wgZimmer"),
    sonstigeFlaechen: art("sonstigeFlaechen"),
    stellplaetze: art("stellplaetze"),
    kaufpreisCent: kaufpreis,
    kaufpreisStellplatzCent: b("kaufpreisStellplatz"),
    maklerHundertstel: s("makler"),
    notarHundertstel: s("notar"),
    grundbuchHundertstel: s("grundbuch"),
    grunderwerbsteuerHundertstel: s("grunderwerbsteuer"),
    renovierungCent: b("renovierung"),
    kuecheCent: b("kueche"),
    sanitaerCent: b("sanitaer"),
    sonstigeAusstattungCent: b("sonstigeAusstattung"),
    kontofuehrungMonatCent: b("kontofuehrung"),
    kostensteigerungHundertstel: s("kostensteigerung"),
    mietsteigerungHundertstel: s("mietsteigerung"),
    wertsteigerungHundertstel: s("wertsteigerung"),
    eigenkapitalCent: b("eigenkapital"),
    foerderungCent: b("foerderung"),
    zinsHundertstel: s("zins"),
    tilgungHundertstel: s("tilgung"),
    zinsbindungJahre: n("zinsbindung"),
    anschlusszinsHundertstel: s("anschlusszins"),
    gebaeudeanteilHundertstel: s("gebaeudeanteil"),
    afaGebaeudeHundertstel: s("afaGebaeude"),
    afaAusstattungHundertstel: s("afaAusstattung"),
    grenzsteuersatzHundertstel: s("grenzsteuersatz"),
    haltedauerJahre: n("haltedauer"),
    verkaufskostenHundertstel: s("verkaufskosten"),
  };

  return Object.keys(fehler).length > 0
    ? { rumpf: null, fehler }
    : { rumpf: { bezeichnung: f.bezeichnung.trim(), eingaben }, fehler };
}

/** In welchem Schritt ein Feld steht, damit ein Fehler dorthin fuehrt. */
export function schrittVon(schluessel: string): Schrittname {
  const [vorn, hinten] = schluessel.split(".");
  if (hinten) {
    if (hinten === "anzahl" || hinten === "flaeche") return "objekt";
    if (hinten === "miete") return "miete";
    return "kosten";
  }
  if (["bezeichnung", "kaufdatum", "bundesland", "objektart", "baujahr"].includes(vorn)) return "objekt";
  if (vorn.startsWith("hausgeld")) return "kosten";
  if (["kaufpreis", "kaufpreisStellplatz", "makler", "notar", "grundbuch", "grunderwerbsteuer", "renovierung", "kueche", "sanitaer", "sonstigeAusstattung"].includes(vorn)) return "kauf";
  if (vorn === "mietsteigerung") return "miete";
  if (["kontofuehrung", "kostensteigerung"].includes(vorn)) return "kosten";
  // "haltedauer" und "verkaufskosten" stehen im letzten Schritt, wie alles Uebrige.
  if (["eigenkapital", "foerderung", "zins", "tilgung", "zinsbindung", "anschlusszins"].includes(vorn)) return "finanzierung";
  return "steuer";
}

// --- Baustein -----------------------------------------------------------------

export function Kaufbewertungsformular({
  anfang,
  knopftext,
  aendern = false,
  entwurf = false,
  onSpeichern,
}: {
  anfang: Kaufbewertungsformular;
  knopftext: string;
  /* Gespeicherte Angaben aendern: jeder Schritt ist oben anzuklicken, und
     Speichern steht in jedem Schritt, nicht erst im letzten. */
  aendern?: boolean;
  /* Eine neue Bewertung: halb Ausgefuelltes wird im Browser gemerkt und beim
     Wiederkommen zurueckgeholt (app/entwurf.ts). Beim Aendern nicht - dort
     ist das Gespeicherte der Stand, zu dem man zurueckkehrt. */
  entwurf?: boolean;
  /* Wirft eine ApiFehler, wenn die Datenquelle ablehnt. */
  onSpeichern: (rumpf: Kaufbewertungsrumpf) => Promise<void>;
}) {
  const [f, setF] = useState<Kaufbewertungsformular>(anfang);
  const [schritt, setSchritt] = useState<Schrittname>("objekt");
  const [fehler, setFehler] = useState<Record<string, string>>({});
  const [absage, setAbsage] = useState<ApiFehler | string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  /* Ob der Entwurf gelesen ist. Vorher wird nichts gemerkt, sonst
     ueberschriebe das leere Formular den Entwurf, bevor er da ist. */
  const [entwurfGelesen, setEntwurfGelesen] = useState(!entwurf);
  const [entwurfZurueck, setEntwurfZurueck] = useState(false);
  const [vorschau, setVorschau] = useState<Kaufbewertungsergebnis | null>(null);
  const [vorschauFehler, setVorschauFehler] = useState(false);

  useEffect(() => {
    if (!entwurf) return;
    let lebt = true;
    void ladeEntwurf<{ formular: Kaufbewertungsformular; schritt: Schrittname }>("kaufbewertung").then((d) => {
      if (!lebt) return;
      if (d && d.formular) {
        setF({ ...anfang, ...d.formular });
        if (SCHRITTE.some((x) => x.schluessel === d.schritt)) setSchritt(d.schritt);
        setEntwurfZurueck(true);
      }
      setEntwurfGelesen(true);
    });
    return () => { lebt = false; };
    // Nur beim ersten Zeichnen: der Entwurf ist der Stand beim Betreten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!entwurf || !entwurfGelesen) return;
    void speichereEntwurf("kaufbewertung", { formular: f, schritt });
  }, [f, schritt, entwurf, entwurfGelesen]);

  function neuBeginnen() {
    void loescheEntwurf("kaufbewertung");
    setF(anfang);
    setSchritt("objekt");
    setFehler({});
    setEntwurfZurueck(false);
  }

  /* Die Vorschau beim Tippen (Durchsicht vom 2026-10-13). Gerechnet wird am
     Server, nicht hier: einen Moment nach dem letzten Tastendruck, und nur,
     wenn alle Pflichtangaben ausser der Anschrift da sind. */
  const vorschauEingaben = pruefe({ ...f, bezeichnung: (f.bezeichnung ?? "").trim() || "Vorschau" }).rumpf?.eingaben ?? null;
  const vorschauSchluessel = vorschauEingaben ? JSON.stringify(vorschauEingaben) : null;
  useEffect(() => {
    if (!vorschauSchluessel) return;
    let lebt = true;
    const zeit = setTimeout(() => {
      api()
        .kaufbewertungRechnen(JSON.parse(vorschauSchluessel) as Kaufbewertungseingabe)
        .then((r) => { if (lebt) { setVorschau(r); setVorschauFehler(false); } })
        .catch(() => { if (lebt) setVorschauFehler(true); });
    }, 400);
    return () => { lebt = false; clearTimeout(zeit); };
  }, [vorschauSchluessel]);

  const index = SCHRITTE.findIndex((s) => s.schluessel === schritt);
  const letzter = index === SCHRITTE.length - 1;
  const aktiveArten = ARTEN.filter((a) => artKommtVor(f, a.art));

  function setze(k: string, wert: string) {
    setF((alt) => (k === "zins" ? zinsGesetzt(alt, wert) : k === "baujahr" ? baujahrGesetzt(alt, wert) : { ...alt, [k]: wert }));
    if (fehler[k]) setFehler((alt) => { const neu = { ...alt }; delete neu[k]; return neu; });
  }

  /* Der Satz folgt dem Land nur, solange niemand ihn selbst geaendert hat:
     steht noch der Satz des bisherigen Landes da (oder ohne Land die
     Vorbelegung), wird er ersetzt, sonst bleibt die eigene Angabe stehen
     (Durchsicht vom 2026-10-13). */
  function landWaehlen(code: string) {
    setF((alt) => landGewaehlt(alt, code));
  }

  /* Weicht der Satz vom gewaehlten Land ab, sagt das Feld es - eine eigene
     Angabe ist erlaubt, aber sie soll nicht wie die Vorbelegung aussehen. */
  const landessatz = f.bundesland ? GRUNDERWERBSTEUER_HUNDERTSTEL[f.bundesland as Bundesland] : null;
  const grestHilfe = landessatz !== null && hundertstelAus(f.grunderwerbsteuer) !== landessatz
    ? `Abweichend vom Satz für ${BUNDESLAENDER.find((l) => l.code === f.bundesland)?.name}: ${prozent(landessatz)}.`
    : undefined;

  /* Weiter prueft nur die Felder dieses Schritts; Speichern prueft alle und
     springt zum ersten Schritt mit einem Fehler. */
  function weiter() {
    const { fehler: alle } = pruefe(f);
    const hier = Object.fromEntries(Object.entries(alle).filter(([k]) => schrittVon(k) === schritt));
    setFehler(hier);
    if (Object.keys(hier).length === 0) {
      setSchritt(SCHRITTE[index + 1].schluessel);
      window.scrollTo({ top: 0 });
    }
  }

  async function speichern() {
    const { rumpf, fehler: alle } = pruefe(f);
    setFehler(alle);
    if (!rumpf) {
      const erster = SCHRITTE.find((s) => Object.keys(alle).some((k) => schrittVon(k) === s.schluessel));
      if (erster) setSchritt(erster.schluessel);
      return;
    }
    setLaeuft(true);
    setAbsage(null);
    try {
      await onSpeichern(rumpf);
      if (entwurf) await loescheEntwurf("kaufbewertung");
    } catch (e) {
      setAbsage(e instanceof ApiFehler ? e : "Die Bewertung konnte nicht gespeichert werden.");
      setLaeuft(false);
    }
  }

  /* Ein Feld aus dem Formular, mit Wert, Fehler und Einheit. */
  const feld = (k: string, beschriftung: string, art: "betrag" | "satz" | "flaeche" | "anzahl", extra: { info?: string; pflicht?: boolean; hilfe?: string; placeholder?: string } = {}) => (
    <Feld
      key={k}
      beschriftung={beschriftung}
      value={f[k] ?? ""}
      onChange={(e) => {
        if (art !== "betrag" && art !== "flaeche") { setze(k, e.target.value); return; }
        const roh = e.target.value;
        const marke = e.target.selectionStart ?? roh.length;
        const formatiert = mitPunkten(roh);
        if (formatiert !== roh) {
          const neu = markeNach(formatiert, roh.slice(0, marke).replace(/\./g, "").length);
          e.target.value = formatiert;
          e.target.setSelectionRange(neu, neu);
        }
        setze(k, formatiert);
      }}
      inputMode={art === "anzahl" ? "numeric" : "decimal"}
      einheit={art === "betrag" ? "EUR" : art === "satz" ? "%" : art === "flaeche" ? "m²" : undefined}
      placeholder={art === "betrag" ? "0,00" : art === "anzahl" ? "z. B. 4" : art === "flaeche" ? "z. B. 72,5" : undefined}
      fehler={fehler[k]}
      {...extra}
    />
  );

  return (
    <div className="mt-a5">
      <Fortschritt
        schritte={SCHRITTE}
        aktuell={schritt}
        beschriftung="Schritte der Bewertung"
        onWahl={(s) => { setFehler({}); setSchritt(s); }}
        alleWaehlbar={aendern}
      />

      {entwurfZurueck ? (
        <Hinweis
          art="neutral"
          className="mt-a5"
          titel="Ihre Angaben von vorhin sind wieder da."
          aktion={<Textknopf onClick={neuBeginnen}>Neu beginnen</Textknopf>}
        />
      ) : null}

      <Karte className="mt-a5">
        {schritt === "objekt" ? (
          <>
            <Ueberschrift titel="Das Objekt" rang={2} info="Was Sie kaufen wollen und woraus es besteht. Geben Sie nur an, was es gibt; leere Felder zählen als keine." />
            <Radiogruppe beschriftung="Was kaufen Sie?" pflicht fehler={fehler.objektart} rahmen className="mt-a4">
              <Radio
                name="objektart"
                wert="wohnung"
                gewaehlt={(f.objektart ?? "") as Objektart | ""}
                titel="Eigentumswohnung"
                hilfe="In einer Gemeinschaft, mit Hausgeld"
                rahmen
                onWaehlen={(w: Objektart) => setze("objektart", w)}
              />
              <Radio
                name="objektart"
                wert="objekt"
                gewaehlt={(f.objektart ?? "") as Objektart | ""}
                titel="Ganzes Objekt"
                hilfe="Mehrfamilienhaus, Wohn- und Geschäftshaus"
                rahmen
                onWaehlen={(w: Objektart) => setze("objektart", w)}
              />
            </Radiogruppe>
            <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
              <Feld
                beschriftung="Anschrift"
                value={f.bezeichnung}
                onChange={(e) => setze("bezeichnung", e.target.value)}
                placeholder="Musterstraße 12, Musterstadt"
                fehler={fehler.bezeichnung}
                pflicht
              />
              <Feld
                beschriftung="Kaufdatum"
                type="date"
                value={f.kaufdatum}
                onChange={(e) => setze("kaufdatum", e.target.value)}
                fehler={fehler.kaufdatum}
                info="Gerechnet wird ab dem Monat nach dem Kauf, wenn Miete und Kosten auf Sie übergehen. Das Kaufjahr zählt dann anteilig."
                pflicht
              />
              <Liste
                beschriftung="Bundesland"
                value={f.bundesland}
                onChange={(e) => landWaehlen(e.target.value)}
                moeglichkeiten={[{ wert: "", text: "Nicht gewählt" }, ...BUNDESLAENDER.map((l) => ({ wert: l.code, text: l.name }))]}
                info="Bestimmt die Grunderwerbsteuer im nächsten Schritt. Sie lässt sich dort ändern."
              />
              {feld("baujahr", "Baujahr", "anzahl", {
                placeholder: "z. B. 1978",
                info: "Schlägt den Satz für die Abschreibung des Gebäudes vor: vor 1925 2,5 Prozent, bis 2022 2 Prozent, ab 2023 3 Prozent. Nicht rechtlich geprüft.",
              })}
            </div>
            <div className="mt-a5 grid gap-a4 tablet:grid-cols-2">
              {feld("wohnungen.anzahl", "Anzahl Wohneinheiten", "anzahl")}
              {feld("wohnungen.flaeche", "Wohnfläche gesamt", "flaeche")}
              {feld("wgZimmer.anzahl", "Anzahl WG-Zimmer", "anzahl", { info: "Zimmer, die einzeln vermietet werden. Ihre Fläche zählt nicht zur Wohnfläche." })}
              {feld("stellplaetze.anzahl", "Anzahl Stellplätze", "anzahl", { info: "Garagen und Stellplätze, die eigens vermietet werden." })}
              {feld("sonstigeFlaechen.anzahl", "Anzahl Gewerbe- und Nutzflächen", "anzahl")}
              {feld("sonstigeFlaechen.flaeche", "Gewerbe- und Nutzfläche gesamt", "flaeche")}
            </div>
          </>
        ) : null}

        {schritt === "kauf" ? (
          <>
            <Ueberschrift titel="Kaufpreis und Erwerbsnebenkosten" rang={2} info="Die Sätze gelten auf den Kaufpreis. Notar, Grundbuch und Grunderwerbsteuer sind vorbelegt." />
            <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
              {feld("kaufpreis", "Kaufpreis gesamt", "betrag", { pflicht: true, info: "Mit Stellplätzen und der Ausstattung, die im Kaufpreis enthalten ist." })}
              {artKommtVor(f, "stellplaetze") ? feld("kaufpreisStellplatz", "Davon je Stellplatz", "betrag") : null}
              {feld("makler", "Maklerprovision", "satz")}
              {feld("notar", "Notar", "satz")}
              {feld("grundbuch", "Grundbuch", "satz")}
              {feld("grunderwerbsteuer", "Grunderwerbsteuer", "satz", {
                info: "Vorbelegt nach dem Bundesland. Die Sätze der Länder sind nicht rechtlich geprüft.",
                hilfe: grestHilfe,
              })}
              {feld("renovierung", "Renovierung und Sonstiges", "betrag", { info: "Was beim Kauf zusätzlich anfällt, als Betrag." })}
            </div>
            <Ueberschrift titel="Im Kaufpreis enthalten" rang={3} info="Ausstattung, die schneller abgeschrieben wird als das Gebäude, etwa eine Einbauküche. Bäder und Leitungen gehören zum Gebäude und stehen deshalb nicht hier." className="mt-a5" />
            <div className="mt-a3 grid gap-a4 tablet:grid-cols-2">
              {feld("kueche", "Küche", "betrag")}
              {feld("sonstigeAusstattung", "Sonstige Ausstattung", "betrag")}
            </div>
          </>
        ) : null}

        {schritt === "miete" ? (
          <>
            <Ueberschrift titel="Kaltmiete" rang={2} info="Was Sie im ersten Jahr je Monat erwarten, ohne Betriebskosten." />
            {aktiveArten.length === 0 ? (
              <Hinweis art="pruefen" className="mt-a4" titel="Noch keine Einheit angegeben">
                Im Schritt Objekt fehlt eine Anzahl oder Fläche. Ohne sie gibt es keine Kaltmiete.
              </Hinweis>
            ) : (
              <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
                {aktiveArten.map((a) => feld(`${a.art}.miete`, `${a.name}: Kaltmiete ${a.je}`, "betrag"))}
              </div>
            )}
            <div className="mt-a5 grid gap-a4 tablet:grid-cols-2">
              {feld("mietsteigerung", "Mietsteigerung im Jahr", "satz", { info: "Ab dem zweiten Jahr, auf die Kaltmiete des Vorjahres." })}
            </div>
          </>
        ) : null}

        {schritt === "kosten" ? (
          <>
            <Ueberschrift titel="Kosten, die Sie selbst tragen" rang={2} info="Je Monat. Was auf die Mieter umgelegt wird, gehört nicht hierher." />
            <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
              {feld("kontofuehrung", "Kontoführung je Monat", "betrag")}
              {feld("kostensteigerung", "Kostensteigerung im Jahr", "satz", { info: "Ab dem zweiten Jahr, auf Verwaltung, Instandhaltung, Rücklage und Kontoführung." })}
            </div>
            {f.objektart === "wohnung" ? (
              <div className="mt-a5">
                <Ueberschrift
                  titel="Hausgeld laut Wirtschaftsplan"
                  rang={3}
                  info="Die drei Beträge je Monat stehen im Wirtschaftsplan der Eigentümergemeinschaft. Was umgelegt wird, zahlt der Mieter. Den Rest tragen Sie; der Teil für die Rücklage mindert die Steuer nicht."
                />
                <div className="mt-a3 grid gap-a4 tablet:grid-cols-2">
                  {feld("hausgeld", "Hausgeld je Monat", "betrag", { pflicht: true })}
                  {feld("hausgeldUmlagefaehig", "Davon umlagefähig", "betrag")}
                  {feld("hausgeldRuecklage", "Davon Rücklage", "betrag")}
                </div>
              </div>
            ) : null}
            {aktiveArten.map((a) => (
              <div key={a.art} className="mt-a5">
                <h3 className="text-fliess font-medium">{a.name}</h3>
                <div className="mt-a3 grid gap-a4 tablet:grid-cols-2">
                  {f.objektart !== "wohnung"
                    ? feld(`${a.art}.verwaltung`, `Verwaltung je ${a.einheit}`, "betrag", {
                        info: `Betrag je Monat und ${a.einheit}. Gerechnet wird mit dem Zwölffachen im Jahr.`,
                      })
                    : null}
                  {feld(`${a.art}.instandhaltung`, `Instandhaltung je ${a.einheit}`, "betrag", {
                    info: f.objektart === "wohnung"
                      ? `Betrag je Monat und ${a.einheit} für Reparaturen im eigenen Sondereigentum, die das Hausgeld nicht deckt.`
                      : `Betrag je Monat und ${a.einheit}, für Reparaturen, die Sie selbst tragen. Gerechnet wird mit dem Zwölffachen im Jahr.`,
                  })}
                  {f.objektart !== "wohnung"
                    ? feld(`${a.art}.ruecklage`, `Rücklage ${a.je}`, "betrag", {
                        info: `Betrag je Monat, ${a.je}. Mindert die Steuer nicht, solange sie nicht ausgegeben ist.`,
                      })
                    : null}
                  {feld(`${a.art}.mietausfall`, "Mietausfallwagnis", "satz", { info: "Anteil der Kaltmiete in Prozent, der durch Leerstand oder Zahlungsausfall fehlen kann." })}
                </div>
              </div>
            ))}
          </>
        ) : null}

        {schritt === "finanzierung" ? (
          <>
            <Ueberschrift titel="Finanzierung" rang={2} info="Was Sie nicht selbst einbringen, leihen Sie. Die Rate bleibt gleich: Zins und anfängliche Tilgung auf das Darlehen." />
            <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
              {feld("eigenkapital", "Eigenkapital", "betrag")}
              {feld("foerderung", "Zuschuss oder Förderung", "betrag", { info: "Geld, das nicht zurückgezahlt wird." })}
              {feld("zins", "Sollzins im Jahr", "satz", { pflicht: true })}
              {feld("tilgung", "Anfängliche Tilgung im Jahr", "satz", { pflicht: true })}
              {feld("zinsbindung", "Zinsbindung in Jahren", "anzahl", {
                pflicht: true,
                placeholder: "z. B. 10",
                info: "So lange ist der Sollzins fest, gezählt ab dem ersten vollen Jahr. 0 heißt: fest bis zum Ende.",
              })}
              {feld("anschlusszins", "Anschlusszins danach", "satz", {
                pflicht: (anzahlAus(f.zinsbindung ?? "") ?? 0) > 0,
                info: "Für die Restschuld wird nach der Zinsbindung ein neuer Zins vereinbart. Vorsichtig gerechnet ist das etwa ein Prozentpunkt mehr als heute. Die Rate sinkt dabei nie, sie steigt nur, wenn der neue Zins es verlangt.",
              })}
            </div>
          </>
        ) : null}

        {schritt === "steuer" ? (
          <>
            <h2 className="text-h3">Steuer, Wert und Verkauf</h2>
            <Hinweis art="pruefen" className="mt-a3" titel="Steuerlich nicht geprüft">
              Die Steuer ist eine Schätzung mit Ihrem Grenzsteuersatz. Sie ersetzt keine Beratung.
            </Hinweis>
            <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
              {feld("grenzsteuersatz", "Persönlicher Grenzsteuersatz", "satz", {
                pflicht: true,
                info: "Der Steuersatz auf jeden zusätzlichen Euro Einkommen. Er steht im letzten Steuerbescheid oder lässt sich beim Steuerberater erfragen.",
              })}
              {feld("gebaeudeanteil", "Gebäudeanteil am Kaufpreis", "satz", { info: "Nur das Gebäude wird abgeschrieben, nicht das Grundstück." })}
              {feld("afaGebaeude", "Abschreibung Gebäude im Jahr", "satz")}
              {feld("afaAusstattung", "Abschreibung Ausstattung im Jahr", "satz")}
              {feld("wertsteigerung", "Wertsteigerung im Jahr", "satz", { info: "Wie sich der Wert des Objekts entwickelt, ausgehend vom Kaufpreis." })}
            </div>
            <Ueberschrift
              titel="Verkauf"
              rang={3}
              className="mt-a5"
              info="Ein angenommener Verkauf am Ende eines Jahres. Daraus folgen der Gewinn über die ganze Zeit und die Rendite pro Jahr auf Ihr Eigenkapital. 0 Jahre heißt: kein Verkauf."
            />
            <div className="mt-a3 grid gap-a4 tablet:grid-cols-2">
              {feld("haltedauer", "Verkauf nach Jahren", "anzahl", {
                placeholder: "z. B. 10",
                info: "Volle Jahre ab dem ersten vollen Jahr. Nach mehr als zehn Jahren ist der Gewinn beim Verkauf steuerfrei; das ist rechtlich nicht geprüft.",
              })}
              {feld("verkaufskosten", "Verkaufskosten", "satz", {
                info: "Anteil vom Verkaufspreis, etwa für den Makler. Vorbelegt mit 3,57 Prozent.",
              })}
            </div>
          </>
        ) : null}

        <Maengelliste fehler={absage} className="mt-a4" />

        <div className="mt-a5 flex flex-wrap items-center justify-between gap-a3">
          {index > 0 ? (
            <Knopf type="button" onClick={() => { setFehler({}); setSchritt(SCHRITTE[index - 1].schluessel); }}>
              Zurück
            </Knopf>
          ) : <span />}
          {aendern ? (
            <span className="flex flex-wrap items-center gap-a3">
              {!letzter ? <Knopf type="button" onClick={weiter}>Weiter</Knopf> : null}
              <Knopf type="button" art="primaer" onClick={speichern} disabled={laeuft}>
                {laeuft ? "Wird gerechnet …" : knopftext}
              </Knopf>
            </span>
          ) : letzter ? (
            <Knopf type="button" art="primaer" onClick={speichern} disabled={laeuft}>
              {laeuft ? "Wird gerechnet …" : knopftext}
            </Knopf>
          ) : (
            <Knopf type="button" art="primaer" onClick={weiter}>
              Weiter
            </Knopf>
          )}
        </div>
      </Karte>

      <Vorschau ergebnis={vorschauEingaben ? vorschau : null} fehler={vorschauFehler && Boolean(vorschauEingaben)} />
    </div>
  );
}

/* Die Vorschau unter dem Formular: vier Zahlen, die sich beim Tippen
   bewegen. Was sie zeigt, kommt fertig von der Datenquelle. */
function Vorschau({ ergebnis, fehler }: { ergebnis: Kaufbewertungsergebnis | null; fehler: boolean }) {
  const werte = ergebnis
    ? [
        {
          name: "Cashflow nach Steuern je Monat",
          wert: `${betrag(ergebnis.monat.cashflowNachSteuernCent)} EUR`,
          ton: ergebnis.monat.cashflowNachSteuernCent < 0 ? "text-red" : "text-green",
        },
        { name: "Rate je Monat", wert: `${betrag(ergebnis.finanzierung.rateMonatCent)} EUR`, ton: "text-text" },
        { name: "Bruttomietrendite", wert: prozent(ergebnis.kennzahlen.bruttomietrenditeHundertstel), ton: "text-text" },
        {
          name: "Cashflow positiv ab",
          wert: ergebnis.gewinnschwelle.cashflowPositivAb ? String(ergebnis.gewinnschwelle.cashflowPositivAb) : "nicht absehbar",
          ton: "text-text",
        },
      ]
    : null;
  return (
    <section aria-live="polite" className="mt-a4">
      <Karte>
        <div className="flex flex-wrap items-baseline justify-between gap-a2">
          <h2 className="text-fliess font-medium">Vorschau</h2>
          <span className="text-klein text-text/60">
            {ergebnis ? `erstes volles Jahr ${ergebnis.erstesVollesJahr}` : ""}
            {ergebnis?.finanzierung.volltilgung ? `, abbezahlt ${monatJahr(`${ergebnis.finanzierung.volltilgung}-01`)}` : ""}
          </span>
        </div>
        {werte ? (
          <dl className="mt-a3 grid gap-a3 tablet:grid-cols-2 min-[1280px]:grid-cols-4">
            {werte.map((w) => (
              <div key={w.name}>
                <dt className="text-klein text-text/60">{w.name}</dt>
                <dd className={`mt-a1 zahlen font-semibold ${w.ton}`}>{w.wert}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-a2 text-klein text-text/60">
            {fehler
              ? "Die Vorschau ließ sich gerade nicht rechnen."
              : "Erscheint, sobald Kaufpreis, Zins, Tilgung, Zinsbindung und Grenzsteuersatz eingetragen sind."}
          </p>
        )}
      </Karte>
    </section>
  );
}
