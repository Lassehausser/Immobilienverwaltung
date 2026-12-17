"use client";

import type { ApiClient } from "./client";
import { mockClient, mockSitzungVergessen } from "./mock";
import { httpClient, laufschritteVergessen, sitzungAmServerBeenden, sitzungsdaten, sitzungVergessen } from "./http";
import { adresseVergessen } from "./sitzung";
import { loescheAlleEntwuerfe } from "@/app/entwurf";
import { vergissTourstand } from "@/app/tour";
import { erstellbareVergessen } from "@/app/tagesgruss";

/* ===========================================================================
   Die einzige Stelle, an der entschieden wird, woher die Daten kommen.

   Umschalten auf echte Endpoints:
       NEXT_PUBLIC_API_MODUS=http
       NEXT_PUBLIC_API_BASIS=https://.../api

   Keine Seite und keine Komponente importiert mock.ts oder http.ts direkt.
   Alle gehen ueber `api()`. Damit ist der Wechsel eine
   Umgebungsvariable und keine Codeaenderung.

   Ein Supabase-Client im Browser ist verworfen: Hochladen, Lesen, Rechnen,
   Festhalten und Freigeben brauchen Schluessel und serverseitige Logik, und
   zwei Schreibwege nebeneinander waeren zwei Stellen, an denen dieselbe Regel
   stimmen muss. Siehe ADR 0045, 0047, 0051, 0054 und 0060.

   Drei Stellungen:
     mock      alles aus dem Browserspeicher, kein Netzverkehr
     http      alles von den Routen unter app/api/
     gemischt  die Aufrufe aus ANGEBUNDEN vom Server, der Rest aus dem Mock
   =========================================================================== */

/* ---------------------------------------------------------------------------
   Welche Aufrufe schon am Server haengen.

   **Diese Liste wird erzeugt.** `node scripts/angebunden.mjs` leitet sie aus
   dem Repository ab, der Hook vor dem Commit haelt sie aktuell, und die CI
   prueft sie. Wer sie von Hand aendert, verliert die Aenderung beim naechsten
   Lauf. → ADR 0190

   Abgeleitet wird aus `ZUGANG` in `lib/vertrag.ts`: dort steht ein Eintrag je
   Route, und `tests/vertrag.test.ts` haelt ihn gegen den Dateibaum unter
   `app/api/` — in beide Richtungen. Was ueber `ZUGANG` geht, hat also eine
   Route; was einen Pfad im Wortlaut schreibt, hat keine. `kontoAnlegen` ruft
   `/auth/registrierung`, und diese Route gibt es nicht; darum steht der Aufruf
   nicht hier, ohne dass ihn jemand ausnehmen muesste.

   **Drei Aufrufe haengen nur mittelbar daran** und stehen trotzdem in der
   Liste: `zusammenfassungLaden`, `belegePruefbedarf` und `abrechnungLaden`
   kennen selbst keinen Pfad, rufen aber ueber `this` einen, der ihn kennt.
   `gemischt()` bindet an das Ursprungsobjekt — aus dem Mock liefen sie gegen
   Mock-Daten.

   Warum ueberhaupt gemischt und nicht alles auf einmal: die Oberflaeche ist
   vollstaendig gebaut, der Server ist es nicht. Ein Schalter mit zwei
   Stellungen haette nur die Wahl zwischen "nichts echt" und "das meiste
   kaputt" gelassen.

   Die Liste ist damit ein Fortschrittsanzeiger: sie waechst, bis sie alle
   Namen aus ApiClient enthaelt, und dann faellt der Modus "gemischt" weg —
   und sie mit ihm. Wie weit sie ist, sagt `node scripts/angebunden.mjs` beim
   Lauf; eine Zahl an dieser Stelle waere eine Behauptung, die niemand prueft.

   Was heute fehlt, fehlt, weil es keine Route unter app/api/ gibt — und
   `kontoAnlegen` soll auch keine bekommen, solange Issue #297 offen ist.

   ---------------------------------------------------------------------------
   Warum die Liste so gewachsen ist, wie sie gewachsen ist.

   Bis zum 2026-09-23 stand diese Begruendung zwischen den Namen. Sie steht
   jetzt hier, weil die Namen erzeugt werden und ein Kommentar zwischen ihnen
   beim naechsten Lauf verschwaende. Sie ist Geschichte und keine Vorschrift:
   die Buendel sind alle geschaltet, und was heute dazukommt, kommt einzeln.

   **Buendel eins, seit dem 2026-09-08: Anmeldung, Profil, Stammdaten.**
   Diese elf Aufrufe haengen zusammen und liessen sich nur gemeinsam
   umschalten: `objekteLaden` liest, was `objektSpeichern` geschrieben hat, und
   `zusammenfassungLaden` zaehlt, was `objekteLaden` liefert. Einer davon aus
   dem Mock und die anderen vom Server hiesse, zwei Bestaende nebeneinander zu
   fuehren.

   **Buendel zwei, seit dem 2026-09-08: die Belege.** Hochladen, auflisten,
   zuordnen, bestaetigen und entfernen. Sie kamen nach den Stammdaten, weil
   ein Beleg ein Haus braucht — wenn nicht beim Hochladen, dann spaetestens
   beim Bestaetigen. Seit dem 2026-09-11 dazu das Lesen auf Anstoss und das
   Abschicken einer Station (ADR 0079, 0080): die drei haengen aneinander,
   weil der Server ein Blatt erst liest, wenn seine Station dasteht — einer
   davon aus dem Mock hiesse, das Tor an der einen Stelle offen und an der
   anderen zu. Seit dem 2026-09-12 dazu der Vertragsvorschlag und die
   Uebernahme (ADR 0092): der Vorschlag, seine Vorlage und das Anlegen daraus
   gehoeren zusammen — ein Rahmen aus dem Mock auf einer Vorlage vom Server
   laege irgendwo. Seit dem 2026-09-15 dazu die eigene Abrechnung und die
   Umlagepraxis (ADR 0097, 0098, 0099), aus demselben Grund.

   **Buendel drei, seit dem 2026-09-08: der Abrechnungslauf.** Entwuerfe,
   Pruefen, Kosten, Rechnen und die Freigabe je Mietverhaeltnis. Sie kamen
   zuletzt, weil jeder Schritt auf Objekten und Belegen steht. Seit dem
   2026-09-13 dazu der Einnahmenabgleich im Abschluss (ADR 0095): er haengt am
   festgehaltenen Stand, und den gibt es erst nach dem Rechnen. Seit dem
   2026-09-22 der Vorwegabzug fuer Gewerbe (ADR 0148, Issue #158): er haengt
   an Objekt und Jahr wie die Zahlungen und gehoert in dasselbe Buendel — was
   der Vermieter dort eintraegt, rechnet der Server in genau diese Abrechnung
   ein.

   **Buendel vier, seit dem 2026-09-15: die Finanzen (ADR 0109).** Die
   Uebersicht liest Stammdaten, Belege und Zahlungen vom Server, also gehoert
   auch die Finanzierung dorthin — ein Kaufpreis aus dem Browserspeicher zu
   einer Miete vom Server ergaebe eine Rendite aus zwei Bestaenden.

   **Buendel fuenf, seit dem 2026-09-20: was fuer ein Haus gilt, und die
   Berichtigung einer einzelnen Kostenzeile (ADR 0146).** Die beiden gehoeren
   zusammen, obwohl sie verschiedene Dinge tun: `umlagepraxisStand` sagt,
   welcher Schluessel gilt, und `abrechnungPositionAendern` ist der einzige
   Weg, davon abzuweichen. Eine Vorbelegung, die man nicht ueberstimmen kann,
   ist keine Vorbelegung, sondern eine Vorschrift.

   **Die beiden Vorfaelle, aus denen ADR 0190 entstanden ist.**

   `abrechnungPositionAendern` stand bis zum 2026-09-20 nicht in dieser Liste,
   und das war anfangs kein Versehen: es gab keine Route. Als sie kam, blieb
   der Eintrag aus. Der Knopf ging an den Mock, fand die Abrechnung des
   Servers im Browserbestand nicht und brach mit "Diese Position gibt es
   nicht." ab. → Issue #110

   `feldabgleich` fehlte bis zur Durchsicht von Issue #336, und es war
   derselbe Fall: Route, Client, Http und Mock waren da, der Listeneintrag
   nicht. In der Stellung `gemischt` ging der Aufruf damit an den Mock, der
   eine leere Liste liefert — der Abschnitt waere nie erschienen. Ohne
   Mock-Sitzung im Browserbestand ist es schlimmer: dann wirft
   `verlangeSitzung`, und auf JEDER Belegseite steht ein roter Kasten.

   Beide Male hat es Tage gedauert, bis es jemandem auffiel. Genau das ist der
   Grund, aus dem hier nichts mehr von Hand steht. → Issue #341
   --------------------------------------------------------------------------- */
/* ANFANG ERZEUGT — node scripts/angebunden.mjs, ADR 0190 */
export const ANGEBUNDEN: ReadonlyArray<keyof ApiClient> = [
  "anmelden",
  "passwortSetzen",
  "belegHochladen",
  "belegAuslesen",
  "vertragsordnung",
  "vertragsvorschlag",
  "anpassungsvorschlag",
  "anpassungAnwenden",
  "anpassungEintragen",
  "vorauszahlungsaenderungBestaetigen",
  "vorauszahlungsaenderungenLesen",
  "offeneZustimmungen",
  "zustimmungBeantworten",
  "sucheLesen",
  "bekannteNamenLesen",
  "bekannterNameAendern",
  "bekannterNameEntfernen",
  "bekannterNameZurueckholen",
  "hinweisBeantworten",
  "dochUmlegen",
  "dochUmlegenZuruecknehmen",
  "nichtUmlegen",
  "nichtUmlegenZuruecknehmen",
  "umlageBeantworten",
  "vertragsfrageBeantworten",
  "belegSelbstTragen",
  "umlagevereinbarungLesen",
  "umlagevereinbarungSetzen",
  "umlageBestaetigen",
  "personenzahlNachtragen",
  "personenzahlenBestaetigen",
  "flaechenabweichungenBeantworten",
  "zahlungsmonateSetzen",
  "schluesselJeKostenartSetzen",
  "flaechenUndAnteileSetzen",
  "vorauszahlungenEintragen",
  "eigentuemergemeinschaftSetzen",
  "abrechnungsprinzipSetzen",
  "auszugNachtragen",
  "uploadLesestand",
  "rueckfragen",
  "rueckfrageBeantworten",
  "ganzesHausSetzen",
  "offeneRueckfragen",
  "einrichtungVermerken",
  "feedbackSenden",
  "klickspurSenden",
  "offenePunkteLesen",
  "vertragsblatt",
  "belegDrehen",
  "feldabgleich",
  "belegFundstellen",
  "vertragUebernehmen",
  "artBestaetigen",
  "artZuruecknehmen",
  "uebernahmeBestaetigen",
  "vertragFrueherAblegen",
  "abrechnungsvorschlag",
  "abrechnungUebernehmen",
  "abrechnungArchivieren",
  "belegUmbenennen",
  "dokumentAblegen",
  "abrechnungBerichtigen",
  "objektAnschriftBerichtigen",
  "umlagepraxisVorschlag",
  "umlagepraxisBestaetigen",
  "umlagepraxisStand",
  "uploadStufenLesen",
  "uploadStufeAbschliessen",
  "belegeAuflisten",
  "belegZuordnen",
  "belegObjektZurueck",
  "stapelZuordnen",
  "stapelOffen",
  "belegSpeichern",
  "belegEntwurfLesen",
  "belegEntwurfSpeichern",
  "belegZahlungSetzen",
  "belegePruefbedarf",
  "belegEntfernen",
  "belegBestaetigungZuruecknehmen",
  "belegAufteilen",
  "belegWiederherstellen",
  "belegeVerbinden",
  "belegNachtrag",
  "belegNachtragEintragen",
  "belegNachreichen",
  "belegFehlendeSeite",
  "belegFehlendeSeiteWegklicken",
  "belegRechnungsnachtrag",
  "belegRechnungsnachtragErledigen",
  "profilSpeichern",
  "profilZahlungskontoSetzen",
  "verbrauchsanteilVorschlag",
  "verbrauchsanteilUebernehmen",
  "wohnflaechenNachziehen",
  "wohnflaecheUebernehmen",
  "schreibenEinstufen",
  "schreibenEinordnen",
  "zurueckholen",
  "objektZahlungskontoSetzen",
  "profilLaden",
  "objektSpeichern",
  "objektLoeschen",
  "mietverhaeltnisseSpeichern",
  "objekteLaden",
  "zusammenfassungLaden",
  "einrichtungAbschliessen",
  "einrichtungsstandLaden",
  "abrechnungenAuflisten",
  "abrechnungLaden",
  "abrechnungPositionAendern",
  "abrechnungLaufSetzen",
  "abrechnungPruefungLaden",
  "abrechnungLueckeSetzen",
  "abrechnungMietverhaeltnisBestaetigen",
  "abrechnungVorauszahlungBehalten",
  "thermeWartungSetzen",
  "abrechnungZahlungenLaden",
  "abrechnungZahlungSetzen",
  "verbrauchsmengenLaden",
  "verbrauchsmengenSpeichern",
  "vorwegabzugLaden",
  "vorwegabzugSchreiben",
  "schluesseldurchsichtBestaetigen",
  "vorauszahlungStichtag",
  "bisherigerBetragBeantworten",
  "abrechnungRechnen",
  "abrechnungMietverhaeltnisFreigeben",
  "abrechnungEinnahmenLaden",
  "abrechnungEinnahmenBestaetigen",
  "abrechnungsfassungenLaden",
  "abrechnungsdokumentErzeugen",
  "ausgangsfassungLaden",
  "datenHerunterladen",
  "ausgangsfassungFreigeben",
  "ausgangsfassungVersendet",
  "anschriftNachAuszugSetzen",
  "anschriftNachAuszugWohnung",
  "finanzenLaden",
  "mieteingaengeLesen",
  "mieteingaengeSetzen",
  "mieteBestaetigen",
  "finanzierungSpeichern",
  "kaufbewertungenLaden",
  "kaufbewertungLaden",
  "kaufbewertungAnlegen",
  "kaufbewertungAendern",
  "kaufbewertungEntfernen",
  "kaufbewertungRechnen",
];
/* ENDE ERZEUGT */

/**
 * Nimmt aus `echt` die genannten Methoden und laesst den Rest beim Mock.
 *
 * Gebunden wird an das Ursprungsobjekt, damit eine Methode, die intern eine
 * andere aufruft, nicht versehentlich in der falschen Haelfte landet.
 */
function gemischt(mock: ApiClient, echt: ApiClient): ApiClient {
  const zusammen = { ...mock } as Record<string, unknown>;
  for (const name of ANGEBUNDEN) {
    const wert = echt[name];
    zusammen[name] = typeof wert === "function" ? wert.bind(echt) : wert;
  }

  /* Bis zum 2026-09-11 ging `belegEntfernen` hier an beide Seiten zugleich:
     die Dateiliste kam aus zwei Quellen (Server und Browserspeicher, Issue
     #32), und eine nur am Server geloeschte Datei blieb sichtbar. Seit
     ADR 0078 kommt die Liste ungefiltert aus einer Quelle, und der Doppelgriff
     ist weg - so, wie sein eigener Kommentar es angekuendigt hatte. */

  return zusammen as unknown as ApiClient;
}

/**
 * Kommt dieser Aufruf vom Server oder aus dem Mock?
 *
 * In der Stellung "gemischt" ist beides gleichzeitig wahr, je nach Methode -
 * und eine Seite, die eine Angabe des Nutzers anzeigt, muss den Unterschied
 * kennen. Sonst zeigt sie Musterdaten wie Bestand.
 *
 * Die Antwort steht schon hier, in ANGEBUNDEN und im Modus. Sie nachzubilden
 * hiesse, dieselbe Liste an zwei Stellen zu fuehren.
 */
export function amServer(name: keyof ApiClient): boolean {
  const modus = process.env.NEXT_PUBLIC_API_MODUS ?? "mock";
  /* In der Stellung "http" auch nur, was angebunden ist (ADR 0453, #705).
     Bis zum 2026-11-02 stand hier `true`: dann zeigten Zentrale, Finanzen
     und Einstellungen im Betrieb die Knoepfe fuer Aufrufe ohne Route, und
     jeder scheiterte mit 404. */
  if (modus === "http" || modus === "gemischt") return ANGEBUNDEN.includes(name);
  return false;
}

/**
 * Gibt es diesen Aufruf nur im Nachbau, und laeuft die Anwendung gegen den
 * Server? Dann zeigt die Oberflaeche nichts, was an ihm haengt (ADR 0453,
 * Punkt 3, #705).
 *
 * Neben `amServer`, weil der reine Nachbau hier anders steht: dort ist
 * `amServer` immer falsch, der Aufruf aber vorhanden. Wo die Seite im Nachbau
 * bleiben soll wie bisher - "Konto erstellen" fuer die Vorfuehrung -, fragt
 * sie dieses.
 */
export function nurImNachbau(name: keyof ApiClient): boolean {
  const modus = process.env.NEXT_PUBLIC_API_MODUS ?? "mock";
  return modus !== "mock" && !ANGEBUNDEN.includes(name);
}

let zwischenspeicher: ApiClient | null = null;

/* Abmelden, fuer jede Betriebsart gleich. Steht hier und nicht im Vertrag
   (ApiClient): es betrifft beide Haelften, den Nachbau und den Server. Es
   vergisst die Sitzung und raeumt die Entwuerfe der Einrichtung weg - sie
   tragen keine Kontokennung (app/entwurf.ts), und am gemeinsamen Rechner
   saehe der naechste sonst die halb getippten Angaben. Seit dem 2026-10-06
   auch den Stand des Rundgangs (Issue #617, Punkt 5).

   Seit dem 2026-10-19 endet auch die Sitzung am Server (#699, ADR 0396).
   Erst wird im Browser aufgeraeumt, dann mit den vorher gelesenen Werten der
   Server gerufen: wird der Tab in den bis zu fuenf Sekunden geschlossen,
   bleibt nichts liegen (Durchsicht vom 2026-10-19). Ein zweiter Klick
   waehrend des Laufs wartet auf denselben. */
let abmeldenLaeuft: Promise<void> | null = null;
export function abmelden(): Promise<void> {
  abmeldenLaeuft ??= (async () => {
    const daten = sitzungsdaten();
    sitzungVergessen();
    laufschritteVergessen();
    adresseVergessen();
    sitzungsspeicherVergessen();
    erstellbareVergessen();
    mockSitzungVergessen();
    zwischenspeicher = null;
    await sitzungAmServerBeenden(daten);
    await loescheAlleEntwuerfe().catch(() => {});
    await vergissTourstand().catch(() => {});
  })().finally(() => { abmeldenLaeuft = null; });
  return abmeldenLaeuft;
}

/* Was im `sessionStorage` dieses Tabs liegt und eine Anschrift oder einen
   Zwischenstand traegt, etwa die Anschrift fuer „Objekt anlegen“
   (`hausverwaltung.objekt-neu-fuer`). Der Tab bleibt beim Abmelden offen,
   und der Naechste saehe sie sonst (Durchsicht vom 2026-10-19). */
function sitzungsspeicherVergessen(): void {
  if (typeof window === "undefined") return;
  try {
    const weg: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k?.startsWith("hausverwaltung.")) weg.push(k);
    }
    for (const k of weg) window.sessionStorage.removeItem(k);
  } catch {
    /* Gesperrter Speicher: nichts zu vergessen. */
  }
}

export function api(): ApiClient {
  if (zwischenspeicher) return zwischenspeicher;

  const modus = process.env.NEXT_PUBLIC_API_MODUS ?? "mock";
  zwischenspeicher =
    modus === "http" ? httpClient()
    : modus === "gemischt" ? gemischt(mockClient(), httpClient())
    : mockClient();
  return zwischenspeicher;
}

/* Werte und Typen getrennt exportieren: `export type *` reicht die
   Konstanten nicht durch, und sie werden zur Laufzeit gebraucht. */
export {
  ApiFehler,
  ERLAUBTE_TYPEN,
  ERLAUBTE_FORMATE,
  ACCEPT_ATTRIBUT,
  HOECHSTGROESSE_BYTES,
  REGISTER_JE_FORM,
  FORMKAUFLEUTE,
  UMLAGESCHLUESSEL_TEXT,
  ABZUGSQUELLEN,
  ABZUGSQUELLE_TEXT,
  UMLAGESCHLUESSEL_ERLAEUTERUNG,
  UPLOADART_TEXT,
  DOKUMENTART_TEXT,
  BESTAETIGBARE_ARTEN,
  VERSANDWEGE,
  geltendeArt,
  ANLASS_TEXT,
  KATALOG,
  kostenart,
  wirksamerSchluessel,
  belegOffen,
  LAUFSCHRITTE,
} from "./typen";
export type * from "./typen";

/* Der Weg zurueck in eine gefallene Sitzung (Issue #216). Der Dialog meldet
   sich hier an, die Anbindung fragt ihn. */
export { setzeAnmeldehilfe, angemeldeteEmail, warAngemeldet } from "./sitzung";
/* Der zweite Weg, wenn der Dialog nicht greift. → ADR 0199 */
export {
  beiSitzungswechsel, sitzungGefallen, sitzungGefallenAufServer,
} from "./sitzung";
export type { Anmeldehilfe } from "./sitzung";
