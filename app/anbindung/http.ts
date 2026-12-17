"use client";

import { pfad, ZUGANG, type Abrechnungsentwurf, type AnmeldungAngenommen, type BelegBestaetigt } from "@/lib/vertrag";
import { satzZu } from "@/lib/meldungen";
import { ApiFehler, LAUFSCHRITTE, paketAus, wirksamerSchluessel } from "./typen";
import {
  EMAIL_SCHLUESSEL, verlangeAnmeldung, meldeSitzungGefallen, meldeSitzungSteht,
} from "./sitzung";
import { serverhindernisText } from "@/app/texte/serverhindernisse";
import { loescheAlleEntwuerfe } from "@/app/entwurf";
import { klickspurMerken, klickspurSitzung } from "./klickspur";
import { NETZ_SATZ, SERVERFEHLER_SATZ, istRoherServerfehler } from "@/app/texte/serverfehler";
import type { Serverhindernis } from "@/lib/vertrag";
import type {
  Abgelegt,
  Aufteilung,
  BelegAufgeteilt,
  AnschriftNachAuszug,
  DokumenteVerbunden,
  Nachtrag,
  Nachtragsergaenzung,
  NachtragEingetragen,
  SeiteNachgereicht,
  FehlendeSeite,
  FehlendeSeiteWeggeklickt,
  Rechnungsnachtrag,
  RechnungsnachtragErledigt,
  BelegEntfernt,
  BelegWiederhergestellt,
  Ablageeingabe,
  Abrechnung,
  Abrechnungsvorschlag,
  AbrechnungUebernahmeeingabe,
  AbrechnungArchiviert,
  AbrechnungUebernommen,
  AbrechnungBerichtigung,
  AbrechnungBerichtigt,
  BelegUmbenannt,
  Dokumentabgelegt,
  AnschriftBerichtigt,
  Abschluss,
  AnpassungAngewendet,
  Anpassungseintrag,
  Anpassungsangaben,
  Anpassungsvorschlag,
  Vorauszahlungsaenderung,
  VorauszahlungsaenderungEingabe,
  VorauszahlungsaenderungEingetragen,
  OffeneZustimmung,
  Zustimmungsantwort,
  ZustimmungBeantwortet,
  Bankverbindung,
  Beleg,
  Praxisstand,
  Praxisvorschlag,
  PraxisUebernahmeeingabe,
  PraxisUebernommen,
  BelegAngenommen,
  Belegeingabe,
  Belegentwurf,
  BelegentwurfStand,
  BelegGespeichert,
  Belegzahlung,
  Zahlungsrumpf,
  Doppelverdacht,
  BelegGelesen,
  Blattansicht,
  Feldabgleich,
  Belegfundstellen,
  Einnahmen,
  Kostenposition,
  Kostenpositionseingabe,
  Stufenabschluss,
  Vertragsvorschlag,
  Vertragsordnung,
  Zahlungskonto,
  Archiveinstufung,
  SchreibenEingeordnet,
  Zurueckgeholt,
  Verbrauchsart,
  Verbrauchsanteilvorschlaege,
  VerbrauchsanteilUebernommen,
  Wohnflaechennachzug,
  WohnflaecheUebernommen,
  Ausgangsfassung,
  Ausgangsentwurf,
  Ausgangsliste,
  Fassungsfreigabe,
  Fassungsdatei,
  Versandeingabe,
  Uploadart,
  Uploadstand,
  Einrichtungsstand,
  Einstellungen,
  Finanzierung,
  Finanzierungseingabe,
  Kaufbewertung,
  Kaufbewertungseingabe,
  Kaufbewertungseintrag,
  Kaufbewertungsergebnis,
  Kaufbewertungsrumpf,
  Finanzuebersicht,
  KontoAnlegenAnfrage,
  Laufschritt,
  Mietverhaeltniseingabe,
  Mietverhaeltnisentfernung,
  Objekt,
  Objektaenderung,
  Positionsaenderung,
  Profil,
  ProfilSpeichernAnfrage,
  Pruefbedarf,
  Pruefung,
  Pruefmietverhaeltnis,
  Rechenbefund,
  Handlungsstand,
  Vorwegabzugsansicht,
  Vorwegabzugseingabe,
  Zahlungen,
  Zahlungsaenderung,
  Sitzung,
  Uebernahmeeingabe,
  Uebernommen,
  UebernahmeBestaetigt,
  ArtBestaetigt,
  Dokumentart,
  Zusammenfassung,
  Dokumentrueckfragen,
  Rueckfrageeingabe,
  Rueckfragebeantwortet,
  Ganzeshauseingabe,
  Ganzeshausgesetzt,
  OffeneRueckfragen,
  OffenePunkteJeObjekt,
  Einrichtungsvermerk,
  Umlagebestaetigt,
  Personenzahlnachtrag,
  PersonenzahlNachgetragen,
  Eigentuemergemeinschaftseingabe,
  EigentuemergemeinschaftGesetzt,
  Abrechnungsprinzipeingabe,
  AbrechnungsprinzipGesetzt,
  Auszugnachtrag,
  AuszugNachgetragen,
  Personenbestaetigungseingabe,
  Personenbestaetigt,
  Zahlungsmonatsantworten,
  BelegzahlungenGesetzt,
  FlaechenUndAnteile,
  FlaechenUndAnteileGesetzt,
  Flaechenabweichungsantworten,
  FlaechenabweichungenBeantwortet,
  SchluesselJeKostenart,
  SchluesselJeKostenartGesetzt,
  Vorauszahlungsantworten,
  VorauszahlungenEingetragen,
  Verbrauchsmengenansicht,
  Verbrauchsmengeneingaben,
  Uploadlesestand,
} from "./typen";
import type { ApiClient } from "./client";

/* ===========================================================================
   Echte HTTP-Aufrufe.

   **Zwei Sorten Pfad stehen hier nebeneinander, und das ist Absicht.**

   Wo es eine Route gibt, kommt der Pfad aus `lib/vertrag.ts` — nicht als
   getippte Zeichenkette, sondern aus `ZUGANG` ueber `pfad()`. Wer dort ein
   Muster aendert, aendert diesen Aufruf mit, und wer eine Route entfernt,
   bekommt einen Uebersetzerfehler statt einer 404 zur Laufzeit.

   Wo es noch keine Route gibt, steht der Pfad weiter als Zeichenkette. Das ist
   ein Rest aus der Zeit der zwei Repositories: er beschreibt, was einmal
   entstehen soll, und er traegt heute nichts. Diese Aufrufe stehen nicht in
   ANGEBUNDEN (app/anbindung/index.ts) und werden aus dem Mock beantwortet.
   Jeder von ihnen wandert um, sobald seine Route steht.

   Der Unterschied ist am Aufruf zu sehen: `pfad(ZUGANG.x)` ist verbunden,
   `"/etwas"` ist es nicht.
   =========================================================================== */

const TOKEN_SCHLUESSEL = "hausverwaltung.token";

/* Der Erneuerungsschein und der Zeitpunkt, zu dem das Token faellt (ADR 0067,
   Issue #216). Das Token gilt eine Stunde, die Einrichtung dauert laenger:
   Unterlagen suchen, hochladen, pruefen. Wer nach 61 Minuten "Anlegen"
   drueckt, bekam bis zum 2026-09-21 "Diese Sitzung ist abgelaufen" und hatte
   die Arbeit am Pruefbildschirm verloren.

   Der Schein ist **einmal gueltig**: jede Erneuerung liefert einen neuen, der
   alte verfaellt (Rotation, supabase/config.toml). Bei zwei offenen Fenstern
   erneuert deshalb nur eines; das andere liest das Ergebnis aus dem Speicher.

   Beide liegen im localStorage wie das Token selbst. Dass das die schwaechere
   Wahl ist, steht als offener Punkt in ADR 0067 und aendert sich hier nicht. */
const ERNEUERUNG_SCHLUESSEL = "hausverwaltung.erneuerung";
const ABLAUF_SCHLUESSEL = "hausverwaltung.token_laeuft_ab";

/* Wie lange vor dem Ablauf erneuert wird. Zwei Minuten sind reichlich fuer
   einen Aufruf und kurz genug, dass die Erneuerung selten ist: bei einer
   Stunde Gueltigkeit einmal je Stunde. */
const VORLAUF_SEKUNDEN = 120;

/**
 * Was vor jeden Pfad kommt.
 *
 * Mit einem Repository liegen Oberflaeche und Routen im selben Server, und die
 * Muster aus dem Vertrag beginnen bereits mit `/api`. Der Regelfall ist deshalb
 * die leere Zeichenkette. Gesetzt wird sie nur, wenn der Server woanders
 * laeuft — dann steht dort eine vollstaendige Adresse ohne abschliessenden
 * Schraegstrich.
 *
 * Vorher warf diese Stelle, wenn die Variable fehlte. Das war richtig, solange
 * es zwei Herkuenfte gab und eine fehlende Adresse hiess, dass niemand
 * antwortet. Jetzt ist "nicht gesetzt" der Normalfall.
 */
function basis(): string {
  return (process.env.NEXT_PUBLIC_API_BASIS ?? "").replace(/\/$/, "");
}

/**
 * Die Adresse, unter der die laufende Sitzung angemeldet ist.
 *
 * Sie kommt aus der Antwort von `/api/sitzung` und wird beim Anmelden
 * mitgeschrieben. Ein eigener Aufruf dafuer waere eine Route mehr fuer eine
 * Angabe, die schon durch die Leitung gegangen ist.
 */
/* Der Schluessel steht in app/anbindung/sitzung.ts: der Anmeldedialog belegt
   die Adresse daraus vor, und zwei Fassungen desselben Schluessels waeren eine
   zu viel. */

function sitzungsEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(EMAIL_SCHLUESSEL) ?? "";
  } catch {
    return "";
  }
}

/**
 * Die Kennung eines Entwurfs ist `objekt:jahr`.
 *
 * Sie ist keine Zeile in der Datenbank, sondern die Sicht auf ein Objekt in
 * einem Jahr — die Zeile entsteht erst beim Festhalten (ADR 0054). Aufgetrennt
 * wird hier und nicht in den Seiten, damit die Form der Route nur an einer
 * Stelle steht.
 */
function zerlegt(abrechnungId: string): { id: string; jahr: string } {
  const [id, jahr] = abrechnungId.split(":");
  if (!id || !jahr) {
    throw new ApiFehler(
      "rumpf_ungueltig",
      `Die Kennung ${abrechnungId} hat nicht die Form objekt:jahr.`,
    );
  }
  return { id, jahr };
}

/* Der erreichte Schritt des Abrechnungslaufs, je Abrechnung im Browser.
   Bis zum 2026-09-30 rief "Weiter" dafuer eine Serveradresse auf, die es
   nicht gibt und nach ADR 0066 nicht geben soll - der Lauf kam gegen den
   Server nie ueber "Pruefen" hinaus ("Diese Abrechnung gibt es nicht"). */
const LAUFSCHRITT_SCHLUESSEL = "hausverwaltung.laufschritt.";
const LAUFSCHRITTE_GUELTIG = new Set<string>(LAUFSCHRITTE.map((s) => s.schluessel));

function laufschrittLesen(abrechnungId: string): Laufschritt | null {
  const wert = lies(LAUFSCHRITT_SCHLUESSEL + abrechnungId);
  return wert !== null && LAUFSCHRITTE_GUELTIG.has(wert) ? (wert as Laufschritt) : null;
}

/** Ein Entwurf des Servers in der Form, die die Seiten kennen. */
function alsAbrechnung(e: Abrechnungsentwurf): Abrechnung {
  return {
    id: e.id,
    // Ohne Spalte: der erreichte Schritt ist ein Notizzettel und liegt im
    // Browser (ADR 0066: "Er bleibt im Browser"). Fehlt er, beginnt die
    // Seite bei Schritt eins, und alles ist vorbelegt.
    lauf_schritt: laufschrittLesen(e.id),
    objekt_id: e.objekt_id,
    objekt_bezeichnung: e.objekt_bezeichnung,
    anzahl_einheiten: e.anzahl_einheiten,
    zeitraum_von: e.zeitraum_von,
    zeitraum_bis: e.zeitraum_bis,
    /* Seit ADR 0406, Punkt 2. */
    vorjahresarten_belegt: e.vorjahresarten_belegt,
    nachfrist_ende: e.nachfrist_ende,
    /* Seit ADR 0369, Punkt 5 (#1040). */
    jahr_bezeichnung: e.jahr_bezeichnung,
    status: e.status,
    /* Seit #662 am Server (ADR 0283). */
    abgeschlossen: e.abgeschlossen,
    positionen: e.positionen,
    /* Seit Issue #137, Punkt 3, rechnet der Server den Doppelbefund selbst
       (lib/server/pruefung.ts), ueber alle Positionen. → ADR 0178 */
    doppelbefunde: e.doppelbefunde,
    /* Seit Issue #491 in der Liste; vorher fielen sie hier still weg. */
    frist_ende: e.frist_ende,
    frist_abgelaufen: e.frist_abgelaufen,
    tage_bis_frist: e.tage_bis_frist,
    /* Seit #1040 vom Server; fiel hier bis #1784 still weg, und die Liste
       stellte jedes Jahr unter „Laufend“. */
    zeitraum_beendet: e.zeitraum_beendet,
    /* Seit Issue #511 vom Server; die Tabelle addiert nicht mehr selbst. */
    umlagefaehig_gesamt_cent: e.umlagefaehig_gesamt_cent,
    vorwegabzug_gesamt_cent: e.vorwegabzug_gesamt_cent,
  };
}

function tokenLesen(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_SCHLUESSEL);
  } catch {
    return null;
  }
}

function tokenSchreiben(token: string): void {
  schreibe(TOKEN_SCHLUESSEL, token);
}

function schreibe(schluessel: string, wert: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (wert === null) window.localStorage.removeItem(schluessel);
    else window.localStorage.setItem(schluessel, wert);
  } catch {
    /* Gesperrter Speicher darf die Anmeldung nicht verhindern. */
  }
}

function lies(schluessel: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(schluessel);
  } catch {
    return null;
  }
}

/** Token, Schein und Ablauf vergessen: das Abmelden im Browser.
 *
 * Seit dem 2026-10-05 (Gesamtpruefung: in der App gab es kein Abmelden). Die
 * Sitzung am Server beendet seit dem 2026-10-19 `sitzungAmServerBeenden`
 * (#699), aufgerufen aus `abmelden()`. */
export function sitzungVergessen(): void {
  erneuerungGescheitert = false;
  schreibe(TOKEN_SCHLUESSEL, null);
  schreibe(ERNEUERUNG_SCHLUESSEL, null);
  schreibe(ABLAUF_SCHLUESSEL, null);
}

/** Token und Erneuerungsschein, wie sie gerade im Browser liegen (#699). */
export function sitzungsdaten(): { token: string | null; erneuerung: string | null } {
  return { token: lies(TOKEN_SCHLUESSEL), erneuerung: lies(ERNEUERUNG_SCHLUESSEL) };
}

/**
 * Die Sitzung am Server beenden (#699, ADR 0396): `POST /api/abmeldung` mit
 * dem Token im Kopf und dem Erneuerungsschein im Rumpf. Die beiden kommen
 * als Werte herein, weil der Browser sie schon vorher vergessen hat: wird der
 * Tab waehrend des Rufs geschlossen, bleibt so nichts liegen (Durchsicht vom
 * 2026-10-19). Bewusst nicht ueber `ruf`: der erneuert bei 401 zuerst, und
 * ein Abmelden, das sich erst neu anmeldet, liefe im Kreis. Mit Zeitgrenze
 * und ohne Fehler nach aussen.
 *
 * Auch ohne Token, solange der Schein da ist: sonst bliebe gerade der Schein
 * gueltig, mit dem sich jeder ein neues Token holt. Der Server beendet dann
 * ueber den Schein (`meldeAb` in lib/server/anmeldung.ts). Befund N4 der
 * Sicherheitspruefung vom 2026-10-20.
 */
export async function sitzungAmServerBeenden(daten: { token: string | null; erneuerung: string | null }): Promise<void> {
  if (!daten.token && !daten.erneuerung) return;
  const abbruch = new AbortController();
  const frist = setTimeout(() => abbruch.abort(), 5000);
  try {
    await fetch(`${basis()}${pfad(ZUGANG.abmelden)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(daten.token ? { Authorization: `Bearer ${daten.token}` } : {}),
      },
      body: JSON.stringify(daten.erneuerung ? { erneuerung: daten.erneuerung } : {}),
      signal: abbruch.signal,
    });
  } catch {
    /* Nicht erreicht: im Browser ist schon aufgeraeumt. */
  } finally {
    clearTimeout(frist);
  }
}

/** Die im Browser gemerkten Schritte der Abrechnungslaeufe vergessen (#699). */
export function laufschritteVergessen(): void {
  if (typeof window === "undefined") return;
  try {
    const weg: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(LAUFSCHRITT_SCHLUESSEL)) weg.push(k);
    }
    for (const k of weg) window.localStorage.removeItem(k);
  } catch {
    /* Gesperrter Speicher: nichts zu vergessen. */
  }
}

/** Token, Schein und Ablauf einer angenommenen Anmeldung ablegen. */
function sitzungSchreiben(s: AnmeldungAngenommen): void {
  erneuerungGescheitert = false;
  tokenSchreiben(s.token);
  schreibe(ERNEUERUNG_SCHLUESSEL, s.erneuerung);
  schreibe(ABLAUF_SCHLUESSEL, s.laeuft_ab === null ? null : String(s.laeuft_ab));
}

/* Was nach einer angenommenen Anmeldung geschieht, fuer `anmelden` und
   `passwortSetzen` (#699): ablegen, melden, Entwuerfe eines anderen Kontos
   verwerfen, die Sitzung fuer die Oberflaeche. */
function angenommen(s: AnmeldungAngenommen): Sitzung {
  sitzungSchreiben(s);
  /* Von Hand, weil `anmelden` selbst `ohneSitzung` laeuft und die Stelle
     oben deshalb nicht greift. → ADR 0199 */
  meldeSitzungSteht();
  try {
    /* Meldet sich ein ANDERES Konto an als zuletzt in diesem Browser,
       gehen die Entwuerfe der Einrichtung weg - sie gehoeren dem
       Vorgaenger. Meldet sich dasselbe Konto wieder an, etwa nach einer
       abgelaufenen Sitzung mitten im Tippen, bleiben sie stehen. Seit dem
       2026-09-24; vorher raeumte nur das Abmelden. */
    const vorher = window.localStorage.getItem(EMAIL_SCHLUESSEL);
    if (vorher !== s.email) void loescheAlleEntwuerfe();
    window.localStorage.setItem(EMAIL_SCHLUESSEL, s.email);
  } catch {
    /* Gesperrter Speicher darf die Anmeldung nicht verhindern. */
  }
  return {
    benutzer_id: s.benutzer_id,
    email: s.email,
    token: s.token,
    // laeuft_ab kommt in Sekunden, wie Supabase es liefert; die Oberflaeche
    // fuehrt einen Zeitpunkt. Ohne Angabe eine Stunde, wie jwt_expiry.
    gueltig_bis: new Date((s.laeuft_ab ?? Math.floor(Date.now() / 1000) + 3600) * 1000).toISOString(),
  };
}

/** Unix-Sekunden, zu denen das abgelegte Token faellt. Null: unbekannt. */
function ablauf(): number | null {
  const roh = lies(ABLAUF_SCHLUESSEL);
  if (roh === null) return null;
  const zahl = Number(roh);
  return Number.isFinite(zahl) ? zahl : null;
}

/* Unbekannter Ablauf heisst **nicht** "bald": sonst erneuerte jede Anfrage
   einer Sitzung aus der Zeit vor dieser Aenderung, und der Schein ist einmal
   gueltig. Ohne Angabe wird gewartet, bis ein 401 kommt. */
function laeuftBaldAb(): boolean {
  const ab = ablauf();
  return ab !== null && ab - VORLAUF_SEKUNDEN <= Math.floor(Date.now() / 1000);
}

/* Genau eine Erneuerung zur Zeit. Ohne diese Sperre schickten fuenf parallele
   Aufrufe fuenf Erneuerungen los, vier davon mit einem Schein, den die erste
   schon verbraucht hat. */
let laufendeErneuerung: Promise<string | null> | null = null;

/* Und genau ein Versuch, solange keine neue Sitzung dasteht.
   Die Sperre oben faengt nur das Nebeneinander. Nacheinander gerufen, versuchte
   jeder weitere Aufruf es erneut: gemessen am 2026-09-21 gingen bei einem
   abgelaufenen Schein vier Erneuerungen hinaus, eine je Anfrage der Seite. Ein
   verbrauchter Schein wird beim zweiten Mal nicht gueltiger - der Weg ist dann
   der Dialog, nicht die Wiederholung. `sitzungSchreiben` nimmt die Marke
   zurueck, sobald wieder eine Sitzung steht. */
let erneuerungGescheitert = false;

/**
 * Aus dem Erneuerungsschein ein neues Paar holen.
 *
 * Gibt das neue Token zurueck oder null, wenn es nicht ging. Der Aufruf
 * traegt **keine** Sitzung im Kopf — er ist der Weg, auf dem man eine
 * abgelaufene ersetzt.
 */
function erneuere(): Promise<string | null> {
  if (laufendeErneuerung) return laufendeErneuerung;
  if (erneuerungGescheitert) return Promise.resolve(null);
  laufendeErneuerung = (async () => {
    const schein = lies(ERNEUERUNG_SCHLUESSEL);
    if (!schein) {
      erneuerungGescheitert = true;
      return null;
    }
    const vorher = tokenLesen();
    try {
      const s = await ruf<AnmeldungAngenommen>(pfad(ZUGANG.anmeldungErneuern), {
        methode: "POST",
        koerper: { erneuerung: schein },
        ohneSitzung: true,
      });
      sitzungSchreiben(s);
      /* Ein frisches Token ist eine stehende Sitzung, auch wenn die
         wiederholte Anfrage erst noch laeuft. Wie beim Anmelden von Hand:
         die Erneuerung geht `ohneSitzung`. → ADR 0199 */
      meldeSitzungSteht();
      return s.token;
    } catch (f) {
      /* Ein anderes Fenster war schneller: es hat den Schein verbraucht und
         ein neues Token abgelegt. Dann ist nichts verloren - wir nehmen sein
         Ergebnis. Nur wenn auch dort nichts Frisches steht, ist die Sitzung
         wirklich hin. */
      const jetzt = tokenLesen();
      if (jetzt !== null && jetzt !== vorher && !laeuftBaldAb()) return jetzt;
      /* War der Anmeldedienst nur gerade nicht zu erreichen (503, auch bei
         429 am Dienst), ist ueber den Schein nichts gesagt. Dann gilt diese
         eine Erneuerung als gescheitert, die naechste darf es wieder
         versuchen. Bis zum 2026-10-21 sperrte jeder Fehlschlag jede weitere
         Erneuerung bis zum Neuladen (Befund M2 der Sicherheitspruefung). */
      if (f instanceof ApiFehler && f.code === "anmeldedienst_nicht_erreichbar") return null;
      erneuerungGescheitert = true;
      return null;
    } finally {
      laufendeErneuerung = null;
    }
  })();
  return laufendeErneuerung;
}

type Rufoptionen = {
  methode?: string;
  koerper?: unknown;
  datei?: FormData;
  /* Der Aufruf traegt keine Sitzung und loest keine Erneuerung aus. Gilt
     fuer Anmeldung und Erneuerung selbst - sonst riefe die Erneuerung sich
     im Kreis. */
  ohneSitzung?: boolean;
  /* Dieser Versuch ist schon der zweite. Verhindert, dass ein Server, der
     hartnaeckig 401 sagt, eine Kette von Erneuerungen ausloest. */
  zweiterVersuch?: boolean;
  /* Die Anfrage soll das Schliessen oder Neuladen des Reiters ueberleben
     (`fetch` mit `keepalive`). Nur fuer kleine Rumpfe; die Antwort liest
     dann womoeglich niemand mehr. */
  keepalive?: boolean;
  /* Das Token aus dem Link zum Passwort setzen (ADR 0452, #699) statt des
     abgelegten. Mit `ohneSitzung` zusammen: keine Erneuerung, und ein 401
     meldet keine gefallene Sitzung - es gab keine. */
  linkToken?: string;
};

/* Leseanfragen, die gerade unterwegs sind, je Sitzung und Pfad.

   Fragen zwei Stellen gleichzeitig dasselbe, geht nur eine Anfrage hinaus,
   und beide bekommen dieselbe Antwort. Die Startseite und die Leiste holten
   bis zum 2026-09-28 Profil und Belegliste je zweimal, und jede Anfrage
   kostet am Server eine Anmeldepruefung und mehrere Rundreisen zur
   Datenbank (Issue #449).

   Das ist kein Zwischenspeicher: ist die Antwort da, faellt der Eintrag weg,
   und die naechste Frage geht wieder hinaus. Geteilt wird nur GET ohne
   Koerper - eine Schreibanfrage zweimal zu stellen ist gemeint, wenn sie
   zweimal gestellt wird. Die Antwort teilen sich die Aufrufer; keine Seite
   veraendert sie an Ort und Stelle, sortiert wird ueberall an einer Kopie. */
const unterwegs = new Map<string, Promise<unknown>>();

async function ruf<T>(pfad: string, optionen: Rufoptionen = {}): Promise<T> {
  const { methode = "GET", koerper, datei, ohneSitzung, zweiterVersuch } = optionen;
  const lesend = methode === "GET" && koerper === undefined && datei === undefined;
  if (!lesend || ohneSitzung || zweiterVersuch) return rufEinzeln<T>(pfad, optionen);

  const schluessel = `${tokenLesen() ?? ""} ${pfad}`;
  const laufend = unterwegs.get(schluessel);
  if (laufend) return laufend as Promise<T>;

  const anfrage = rufEinzeln<T>(pfad, optionen).finally(() => {
    if (unterwegs.get(schluessel) === anfrage) unterwegs.delete(schluessel);
  });
  unterwegs.set(schluessel, anfrage);
  return anfrage;
}

/**
 * Was eine Anfrage fuer die Sitzung tun darf. Rein, fuer den Test.
 *
 * **Eine Anfrage beim Schliessen des Reiters (`keepalive`) pflegt die
 * Sitzung nicht** (Pruefrunde zu #617). Sie erneuert nicht vorher: wer auf
 * die Erneuerung wartet, startet den `fetch` womoeglich erst, wenn die Seite
 * schon weg ist, und eine abgebrochene Erneuerung koennte den
 * Erneuerungsschein verbrauchen. Nach einem 401 wiederholt sie nicht, fragt
 * nicht nach der Anmeldung und meldet keine gefallene Sitzung: es gibt
 * keinen Bildschirm mehr, der das zeigen koennte. Sie geht mit dem Token,
 * das da ist, oder still verloren.
 */
export function sitzungspflege(o: { ohneSitzung?: boolean; zweiterVersuch?: boolean; keepalive?: boolean; linkToken?: string }): {
  vorherErneuern: boolean;
  nach401Erneuern: boolean;
  gefallenMelden: boolean;
} {
  const pflegt = !o.ohneSitzung && !o.keepalive && !o.linkToken;
  /* Mit dem Token aus dem Link (#699) gab es keine Sitzung, die fallen
     konnte: ein 401 heisst dort "der Link gilt nicht mehr", und das sagt
     die Seite selbst, nicht der Anmeldeweg. */
  return { vorherErneuern: pflegt, nach401Erneuern: pflegt && !o.zweiterVersuch, gefallenMelden: !o.keepalive && !o.linkToken };
}

/* Eine Stelle fuer alle Aufrufe, damit Fehlerbehandlung und Kopfzeilen nicht
   an zwoelf Orten leicht verschieden sind. */
async function rufEinzeln<T>(pfad: string, optionen: Rufoptionen = {}): Promise<T> {
  const { methode = "GET", koerper, datei, ohneSitzung, zweiterVersuch, keepalive } = optionen;
  const pflege = sitzungspflege(optionen);

  /* Vor dem Absenden erneuern, nicht erst nach dem 401. Wer 59 Minuten lang
     einen Mietvertrag prueft und dann "Anlegen" drueckt, soll den Umweg nicht
     merken. Issue #216. */
  if (pflege.vorherErneuern && tokenLesen() !== null && laeuftBaldAb()) await erneuere();

  const token = tokenLesen();

  const kopf: Record<string, string> = {};
  if (token && !ohneSitzung) kopf.Authorization = `Bearer ${token}`;
  if (optionen.linkToken) kopf.Authorization = `Bearer ${optionen.linkToken}`;
  if (koerper !== undefined) kopf["Content-Type"] = "application/json";
  /* Die Ladezeiten am Server derselben Sitzung der Klickspur zuordnen
     (ADR 0441, #1428). Nur im Browser. */
  if (typeof window !== "undefined") kopf["x-klickspur-sitzung"] = klickspurSitzung();

  /* Die Wartezeit auf die Antwort, fuer die Klickspur. Nicht fuer die
     Klickspur selbst: jedes Paket erzeugte sonst ein Ereignis fuer das
     naechste. */
  const beginn = Date.now();
  const spur = !pfad.startsWith(ZUGANG.klickspurSenden.muster);
  const wartezeit = (status: number) => {
    if (spur) klickspurMerken("antwort", { methode, pfad: pfad.split("?")[0], status, ms: Date.now() - beginn });
  };

  let antwort: Response;
  try {
    antwort = await fetch(`${basis()}${pfad}`, {
      method: methode,
      headers: kopf,
      body: datei ?? (koerper !== undefined ? JSON.stringify(koerper) : undefined),
      ...(keepalive ? { keepalive: true } : {}),
    });
  } catch {
    wartezeit(0);
    throw new ApiFehler(
      "netz_nicht_erreichbar",
      NETZ_SATZ,
    );
  }
  wartezeit(antwort.status);

  /* Eine Antwort mit Erfolg heisst: es steht wieder eine Sitzung. Aufgehoben
     wird der Zustand hier und nicht nur beim Anmelden - erneuert die Anbindung
     still, merkt der Anmeldeweg es sonst nie.

     `antwort.ok` und nicht bloss "die Anfrage kam an": ein 500 sagt nichts
     ueber die Sitzung, und ihn als Entwarnung zu lesen naehme den Hinweis
     weg, waehrend der Vermieter weiter ohne Sitzung dasteht. Der 204 ist
     dabei, er ist `ok`. → ADR 0199 */
  if (antwort.ok && !ohneSitzung) meldeSitzungSteht();

  if (antwort.status === 204) return undefined as T;

  let inhalt: unknown = null;
  try {
    inhalt = await antwort.json();
  } catch {
    /* Manche Fehlerantworten tragen keinen Koerper. */
  }

  if (!antwort.ok) {
    const f = inhalt as { code?: string; meldung?: string; feld?: string; maengel?: string[] } | null;

    /* Das Token ist hin. Ein zweiter Versuch nach der Erneuerung, und erst
       wenn auch die nicht geht, faellt die Sitzung. Issue #216. */
    if (antwort.status === 401 && pflege.nach401Erneuern && tokenLesen() !== null) {
      const neu = await erneuere();
      if (neu !== null) return ruf<T>(pfad, { ...optionen, zweiterVersuch: true });
      /* Die Anmeldung an Ort und Stelle: der Bildschirm bleibt stehen, die
         Eingaben bleiben, und ist sie geglueckt, laeuft dieselbe Anfrage
         weiter. Ohne angemeldeten Dialog faellt der Fehler durch wie bisher. */
      if (await verlangeAnmeldung()) return ruf<T>(pfad, { ...optionen, zweiterVersuch: true });
    }

    /* 503 sagt nichts ueber die Sitzung: der Server hat den Anmeldedienst
       nicht erreicht und selbst schon dreimal versucht. Abmelden waere die
       falsche Folge. Ein einziger weiterer Versuch, und nur bei GET - eine
       wiederholte Schreibanfrage koennte zweimal anlegen, was einmal gemeint
       war. */
    if (antwort.status === 503 && methode === "GET" && !zweiterVersuch) {
      await new Promise((fertig) => setTimeout(fertig, 800));
      return ruf<T>(pfad, { ...optionen, zweiterVersuch: true });
    }

    /* Die rohe Antwort der Datenbank erreicht den Vermieter nicht, sie geht
       in die Konsole (Issue #348, app/texte/serverfehler.ts). */
    const roh = istRoherServerfehler(f?.code, antwort.status);
    if (roh) console.error(`${methode} ${pfad} (${antwort.status}): ${f?.meldung ?? "ohne Meldung"}`);

    /* Hier faellt es durch: die stille Erneuerung hat nicht geholfen, der
       Dialog auch nicht oder gar nicht erst. Erst an dieser Stelle steht fest,
       dass der Vermieter ohne Sitzung dasteht - vorher war es ein Versuch
       wert. Was die Oberflaeche daraus macht, steht in ./sitzung.ts.
       → ADR 0199

       Und nur, wenn die Anfrage mit einem Token ging: ohne Token war nie
       eine Sitzung da, die fallen konnte. Bis zum 2026-10-19 sah ein
       Erstbesucher auf "Konto erstellen" deshalb "Ihre Anmeldung ist
       abgelaufen" - die Startseite fragt den Einrichtungsstand, bevor sie
       weiterleitet (Gesamtpruefung). */
    if (f?.code === "nicht_angemeldet" && pflege.gefallenMelden && token !== null) meldeSitzungGefallen();

    throw new ApiFehler(
      f?.code ?? `http_${antwort.status}`,
      roh ? SERVERFEHLER_SATZ : f?.meldung ?? "Die Anfrage konnte nicht verarbeitet werden.",
      f?.feld,
      /* MaengelGefunden traegt die Saetze mit; ohne sie stuende am Bildschirm
         nur "Die Angaben sind nicht vollstaendig" und nicht, welche. */
      Array.isArray(f?.maengel) ? f.maengel : undefined,
      /* Der ganze Rumpf, fuer Absagen mit mehr darin (ADR 0218). */
      inhalt,
    );
  }

  return inhalt as T;
}

/* Eine Datei herunterholen, etwa das PDF einer Fassung (ADR 0246). Wie
   `rufEinzeln`, nur kommt bei Erfolg kein JSON, sondern die Datei; der Name
   steht in Content-Disposition. Eine Absage ist JSON wie sonst und wird
   gelesen wie dort: rohe Serverfehler gehen in die Konsole, eine gefallene
   Sitzung wird gemeldet. */
async function holeDatei(pfad: string, zweiterVersuch = false): Promise<Fassungsdatei> {
  if (tokenLesen() !== null && laeuftBaldAb()) await erneuere();
  const token = tokenLesen();
  let antwort: Response;
  try {
    antwort = await fetch(`${basis()}${pfad}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiFehler(
      "netz_nicht_erreichbar",
      NETZ_SATZ,
    );
  }
  if (!antwort.ok) {
    if (antwort.status === 401 && !zweiterVersuch && tokenLesen() !== null && (await erneuere()) !== null) {
      return holeDatei(pfad, true);
    }
    const f = (await antwort.json().catch(() => null)) as { code?: string; meldung?: string; feld?: string } | null;
    const roh = istRoherServerfehler(f?.code, antwort.status);
    if (roh) console.error(`GET ${pfad} (${antwort.status}): ${f?.meldung ?? "ohne Meldung"}`);
    if (f?.code === "nicht_angemeldet" && token !== null) meldeSitzungGefallen();
    throw new ApiFehler(
      f?.code ?? `http_${antwort.status}`,
      roh ? SERVERFEHLER_SATZ : f?.meldung ?? "Die Datei konnte nicht geladen werden.",
      f?.feld,
    );
  }
  meldeSitzungSteht();
  const kopf = antwort.headers.get("Content-Disposition") ?? "";
  /* Erst `filename*` (UTF-8, RFC 6266): `filename` kommt im Kopf als Bytes an
     und wird als Latin-1 gelesen, aus „ß“ wurde so „Ã_“ (Lasse, 2026-11-17).
     `filename` bleibt der Rueckweg, wenn `filename*` fehlt oder kaputt ist. */
  const stern = /filename\*=UTF-8''([^;]+)/i.exec(kopf)?.[1];
  let vollerName: string | undefined;
  try { vollerName = stern ? decodeURIComponent(stern) : undefined; } catch { vollerName = undefined; }
  const name = vollerName ?? /filename="([^"]+)"/.exec(kopf)?.[1] ?? (pfad.endsWith("/export") ? "Daten.zip" : "Abrechnung.pdf");
  return { datei: await antwort.blob(), dateiname: name };
}

/* Eine Datei hinaufschicken, und dabei sagen, wie weit sie ist.

   **Warum XMLHttpRequest und nicht `ruf`.** `fetch` meldet den Fortschritt des
   Hinauflaufens nicht - es gibt kein Ereignis dafuer, in keinem Browser. Wer
   einen Balken will, kommt an dieser aelteren Schnittstelle nicht vorbei; sie
   ist hier keine Nachlaessigkeit, sondern die einzige, die die Frage
   beantwortet.

   Der Balken zeigt den Weg **vom Browser zum Server**, nicht den vom Server in
   die Ablage. Auf dem eigenen Rechner ist der erste Weg in einem Wimpernschlag
   vorbei und der zweite dauert; in Betrieb ist es umgekehrt, denn dann liegt
   die langsame Leitung genau hier. Deshalb wird nach dem letzten Byte einmal
   null gemeldet: von da an laeuft der zweite Weg, und ueber den weiss diese
   Seite nichts. Ein Balken, der dort auf 100 % stehen bliebe, waere eine
   Zusage, die niemand gegeben hat.

   Fehler kommen in derselben Form heraus wie bei `ruf` - dieselben Codes,
   dieselben Saetze. Wer hier etwas aendert, aendert es dort mit. */
async function sendeDatei<T>(
  pfad: string,
  formular: FormData,
  beiFortschritt?: (anteil: number | null) => void,
  zweiterVersuch = false,
): Promise<T> {
  /* Erst erneuern, dann senden. Eine grosse Datei laeuft eine Minute lang
     hinauf; faellt das Token in dieser Zeit, waere sie umsonst gegangen.
     Issue #216.

     Kommt trotzdem ein 401, wird wie in `rufEinzeln` erneuert, notfalls
     ueber den Dialog, und die Datei geht einmal neu hinauf. Bis zum
     2026-10-19 gab es hier keinen zweiten Versuch und keine Meldung der
     gefallenen Sitzung: die Wiederholung liefe genauso lange - aber ohne sie
     laedt der Vermieter dieselbe Datei von Hand noch einmal hoch, und
     solange laeuft sie auch (Gesamtpruefung). */
  if (tokenLesen() !== null && laeuftBaldAb()) await erneuere();
  const token = tokenLesen();

  return new Promise<T>((fertig, gescheitert) => {
    const anfrage = new XMLHttpRequest();
    anfrage.open("POST", `${basis()}${pfad}`);
    if (token) anfrage.setRequestHeader("Authorization", `Bearer ${token}`);
    /* Kein Content-Type von Hand: bei FormData setzt ihn der Browser samt der
       Grenzzeichenkette, und eine getippte Kopfzeile wuerde sie zerstoeren. */

    anfrage.upload.addEventListener("progress", (e) => {
      /* `lengthComputable` ist falsch, solange der Browser die Groesse nicht
         kennt. Dann lieber nichts sagen als einen Anteil raten. */
      if (e.lengthComputable && e.total > 0) beiFortschritt?.(e.loaded / e.total);
    });
    anfrage.upload.addEventListener("load", () => beiFortschritt?.(null));

    anfrage.addEventListener("error", () => {
      gescheitert(new ApiFehler(
        "netz_nicht_erreichbar",
        NETZ_SATZ,
      ));
    });
    anfrage.addEventListener("abort", () => {
      gescheitert(new ApiFehler(
        "netz_nicht_erreichbar",
        "Das Hochladen wurde abgebrochen.",
      ));
    });

    anfrage.addEventListener("load", async () => {
      let inhalt: unknown = null;
      try {
        inhalt = JSON.parse(anfrage.responseText);
      } catch {
        /* Manche Fehlerantworten tragen keinen Koerper. */
      }
      if (anfrage.status >= 200 && anfrage.status < 300) {
        /* Wie in `rufEinzeln`: eine Antwort mit Erfolg heisst, es steht
           wieder eine Sitzung. → ADR 0199 */
        meldeSitzungSteht();
        fertig(inhalt as T);
        return;
      }
      const f = inhalt as { code?: string; meldung?: string; feld?: string; maengel?: string[] } | null;

      /* Nur mit einem mitgeschickten Token: ohne war keine Sitzung da, die
         sich erneuern liesse. */
      if (anfrage.status === 401 && !zweiterVersuch && token !== null) {
        try {
          if ((await erneuere()) !== null || (await verlangeAnmeldung())) {
            fertig(await sendeDatei<T>(pfad, formular, beiFortschritt, true));
            return;
          }
        } catch (e: unknown) {
          gescheitert(e);
          return;
        }
      }

      /* Wie in `ruf`: die rohe Serverantwort bleibt in der Konsole. */
      const roh = istRoherServerfehler(f?.code, anfrage.status);
      if (roh) console.error(`POST ${pfad} (${anfrage.status}): ${f?.meldung ?? "ohne Meldung"}`);
      /* Wie in `rufEinzeln`, und auch dort nur mit einem Token. */
      if (f?.code === "nicht_angemeldet" && token !== null) meldeSitzungGefallen();
      gescheitert(new ApiFehler(
        f?.code ?? `http_${anfrage.status}`,
        roh ? SERVERFEHLER_SATZ : f?.meldung ?? "Die Anfrage konnte nicht verarbeitet werden.",
        f?.feld,
        Array.isArray(f?.maengel) ? f.maengel : undefined,
      ));
    });

    anfrage.send(formular);
  });
}

/* Die Pruefung in der Form der Seiten.

   Der Server nennt Hindernisse als Befunde (Serverhindernis, ADR 0049), die
   Seiten fuehren sie als Saetze. Bis zum 2026-09-19 ging der Befund
   unuebersetzt durch, und die Seite Pruefen haette ein Objekt dort gezeigt, wo
   ein Satz stehen soll. */
/* Der Server schickt je Mietverhaeltnis den Hauptmieter, nicht die fertige
   `bezeichnung` (lib/server/pruefung.ts). Bis zum 2026-09-30 kam das Feld
   deshalb leer an, und auf "Pruefen" stand neben der Einheit nichts - erst
   die neue Zeile "Top 7, undefined" hat es sichtbar gemacht. */
type PruefmietverhaeltnisVomServer = Omit<Pruefmietverhaeltnis, "bezeichnung"> & {
  bezeichnung?: string;
  hauptmieter?: { vorname: string; nachname: string };
};
type PruefungVomServer = Omit<Pruefung, "hindernisse" | "mietverhaeltnisse" | "befunde"> & {
  hindernisse: Serverhindernis[];
  mietverhaeltnisse: PruefmietverhaeltnisVomServer[];
};

/* Der Name des Hauptmieters als eine Zeile - dieselbe Luecke wie bei der
   Pruefung: der Server schickt `hauptmieter`, die Oberflaeche liest
   `bezeichnung`. */
function mieterName(m: { bezeichnung?: string; hauptmieter?: { vorname: string; nachname: string } }): string {
  return (
    m.bezeichnung?.trim()
    || [m.hauptmieter?.vorname, m.hauptmieter?.nachname].filter((t) => t?.trim()).join(" ")
    || "Mieter ohne Namen"
  );
}

/* Was der Server bei den Zahlungen heute schickt (lib/server/pruefung.ts,
   ladeZahlungen): ohne `einheiten_ohne_mietverhaeltnis` und ohne `quelle`.
   Die Oberflaeche stuerzte daran ab, sobald der Lauf den Schritt Kosten
   erreichte (2026-09-30) - vorher kam niemand so weit. Ohne Bankanbindung
   (`bank_angebunden: false`) ist die Quelle jeder Summe der Vermieter. */
type ZahlungenVomServer = Omit<Zahlungen, "mietverhaeltnisse" | "einheiten_ohne_mietverhaeltnis"> & {
  einheiten_ohne_mietverhaeltnis?: string[];
  mietverhaeltnisse: (Omit<Zahlungen["mietverhaeltnisse"][number], "bezeichnung" | "quelle"> & {
    bezeichnung?: string;
    quelle?: "bank" | "vermieter";
    hauptmieter?: { vorname: string; nachname: string };
  })[];
};

function alsZahlungen(z: ZahlungenVomServer): Zahlungen {
  return {
    ...z,
    einheiten_ohne_mietverhaeltnis: z.einheiten_ohne_mietverhaeltnis ?? [],
    mietverhaeltnisse: z.mietverhaeltnisse.map(({ hauptmieter, ...m }) => ({
      ...m,
      quelle: m.quelle ?? (z.bank_angebunden ? "bank" : "vermieter"),
      bezeichnung: mieterName({ ...m, hauptmieter }),
    })),
  };
}

export function alsPruefung(p: PruefungVomServer): Pruefung {
  return {
    ...p,
    hindernisse: p.hindernisse.map(serverhindernisText),
    befunde: p.hindernisse,
    /* Fehlt die Liste, gilt sie als leer - wie bei `alsZahlungen`. */
    mietverhaeltnisse: (p.mietverhaeltnisse ?? []).map(({ hauptmieter, ...m }) => ({
      ...m,
      bezeichnung: mieterName({ ...m, hauptmieter }),
    })),
  };
}

/* Eine Position in der Form des Vertrags (PositionEingang).

   Geschickt wird der **wirksame** Schluessel und nicht der gewaehlte: die
   Antwort "darf nicht umgelegt werden" schlaegt die Auswahl darunter
   (`wirksamerSchluessel`). Bis zum 2026-09-19 ging der gewaehlte Schluessel
   hinaus: wer die Rueckfrage mit Nein beantwortete und darunter "Wohnflaeche"
   stehen hatte, legte die Kosten auf die Mieter um, und nur der Mock rechnete
   richtig.

   Seit ADR 0317 geht die Antwort selbst mit (`klaerung_antwort`, leer als
   null). Der Server verlangt sie bei jeder Kostenart mit Rueckfrage und
   speichert sie an der Zeile; bis zum 2026-10-07 hatte sie keine Spalte, und
   ein bestaetigter Beleg stand fuer immer als offen da (#790).

   Wohnung und Betraege je Wohnung haengen am wirksamen Schluessel. Der Server
   weist eine Wohnung ohne Direktzuordnung und Betraege ohne externe
   Abrechnung ab, und eine Position, die beim Vermieter bleibt, trifft keine
   Wohnung. */
/* Die Schluessel, bei denen sich Einheiten herausnehmen lassen (ADR 0510). */
const MIT_AUSNAHME: ReadonlySet<string> = new Set(["wohnflaeche", "einheiten", "miteigentumsanteile", "verbrauch", "personen"]);

export function alsPositionEingang(p: Kostenpositionseingabe) {
  const schluessel = wirksamerSchluessel(p);
  return {
    kostenart_code: p.kostenart_code,
    betrag_cent: p.betrag_cent,
    leistungszeitraum_von: p.leistungszeitraum_von,
    leistungszeitraum_bis: p.leistungszeitraum_bis,
    umlageschluessel: schluessel,
    einheit_id: schluessel === "direktzuordnung" ? p.einheit_id : null,
    /* Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357), nur
       wenn die Seite welche hat. */
    ...(schluessel === "direktzuordnung" && p.anteile_je_einheit && Object.keys(p.anteile_je_einheit).length > 0
      ? { anteile_je_einheit: Object.entries(p.anteile_je_einheit).map(([einheit_id, anteil]) => ({ einheit_id, anteil })) }
      : {}),
    /* Was nach Anzahl gezaehlt wird (ADR 0510), nur neben Anteilen. */
    ...(schluessel === "direktzuordnung" && p.anteile_je_einheit && Object.keys(p.anteile_je_einheit).length > 0
      && p.anteile_bezeichnung && p.anteile_bezeichnung.trim() !== ""
      ? { anteile_bezeichnung: p.anteile_bezeichnung.trim() }
      : {}),
    /* Herausgenommene Einheiten (ADR 0510), nur bei einem Schluessel nach einer Groesse. */
    ...(schluessel !== null && MIT_AUSNAHME.has(schluessel) && (p.ohne_einheiten ?? []).length > 0
      ? { ohne_einheiten: [...p.ohne_einheiten!] }
      : {}),
    /* Je Einheit ohne Zeitraum, dazu je Einheit und Mieter mit Zeitraum
       (ADR 0291, #668). */
    betraege_je_einheit: schluessel === "externe_abrechnung"
      ? [
        /* Mit der Bezeichnung der Zeile, wo es eine gibt (ADR 0340, #927). */
        ...Object.entries(p.betraege_je_einheit).map(([einheit_id, betrag_cent]) => ({
          einheit_id, betrag_cent, ...(p.bezeichnungen?.[einheit_id] ? { bezeichnung: p.bezeichnungen[einheit_id] } : {}),
        })),
        ...(p.betraege_je_zeitraum ?? []).map((z) => ({
          einheit_id: z.einheit_id, betrag_cent: z.betrag_cent, nutzung_von: z.nutzung_von, nutzung_bis: z.nutzung_bis,
          ...(z.bezeichnung ? { bezeichnung: z.bezeichnung } : {}),
        })),
      ]
      : [],
    klaerung_antwort: p.klaerung_antwort === "" ? null : p.klaerung_antwort,
    /* Durchgereicht, nicht gerechnet (ADR 0358). */
    ...(p.betrag_gelesen_cent != null ? { betrag_gelesen_cent: p.betrag_gelesen_cent } : {}),
    /* Die Lohnkosten (ADR 0379); null heisst keine, und das geht mit. */
    ...(p.lohnkosten_cent !== undefined ? { lohnkosten_cent: p.lohnkosten_cent } : {}),
  };
}

/* Eine Eingabe der Seite in der Form des Entwurfs (ADR 0255): leere Felder
   als null, Betraege je Einheit als Liste. Die Antwort auf die Rueckfrage
   geht seit ADR 0317 mit, unbeantwortet als null. */
export function entwurfAus(eingabe: Belegeingabe): Belegentwurf {
  return {
    objekt_id: eingabe.objekt_id,
    lieferant: eingabe.lieferant.trim() || null,
    rechnungsnummer: eingabe.rechnungsnummer,
    rechnungsdatum: eingabe.rechnungsdatum,
    zahlungsdatum: eingabe.zahlungsdatum,
    bezahlt_im_jahr: eingabe.bezahlt_im_jahr ?? null,
    /* Nur, wenn die Seite ihn kennt; sonst bleibt der gespeicherte (ADR 0355). */
    ...(eingabe.bezahlt_im_monat !== undefined ? { bezahlt_im_monat: eingabe.bezahlt_im_monat } : {}),
    bruttobetrag_cent: eingabe.bruttobetrag_cent,
    nettobetrag_cent: null,
    notiz: eingabe.notiz,
    positionen: eingabe.positionen.map((p) => {
      const e = alsPositionEingang(p);
      return { ...e, kostenart_code: e.kostenart_code || null, leistungszeitraum_von: e.leistungszeitraum_von || null, leistungszeitraum_bis: e.leistungszeitraum_bis || null };
    }),
  };
}

export function httpClient(): ApiClient {
  return {
    async kontoAnlegen(anfrage: KontoAnlegenAnfrage): Promise<Sitzung> {
      const s = await ruf<Sitzung>("/auth/registrierung", {
        methode: "POST",
        koerper: anfrage,
      });
      tokenSchreiben(s.token);
      /* Ein neues Konto erbt keinen halb getippten Entwurf. Die Entwuerfe der
         Einrichtung tragen keine Kontokennung (app/entwurf.ts); bis zum
         2026-09-24 raeumte sie nur das Abmelden. Wer im selben Browser ein
         Konto anlegte, ohne dass der Vorgaenger sich abgemeldet hatte, sah
         dessen Profilangaben. */
      void loescheAlleEntwuerfe();
      return s;
    },

    /* Die echte Anmeldung nach ADR 0067: die eingegebene Adresse und das
       eingegebene Passwort gehen an /api/anmeldung, und der Server meldet
       damit bei Supabase an.

       Bis zum 2026-09-08 stand hier etwas anderes, und der Unterschied ist
       der Grund fuer ADR 0067: die Adresse wurde nicht geprueft, sondern
       gelesen — `b` oder etwas auf `-b` nahm den Testbestand B, alles andere
       A (ADR 0046). Das Passwort verliess den Browser nicht, weil es nicht
       gebraucht wurde. Zwei Personen mit je eigenen Haeusern lassen sich so
       nicht trennen, und wer die Adresse eines anderen tippte, war er.

       Das Token liegt weiterhin im localStorage. Das ist bei einer echten
       Anmeldung die schwaechere Wahl und in ADR 0067 als offener Punkt
       vermerkt. */
    async anmelden(email: string, passwort: string): Promise<Sitzung> {
      const s = await ruf<AnmeldungAngenommen>(pfad(ZUGANG.anmelden), {
        methode: "POST",
        koerper: { email: email.trim(), passwort },
        ohneSitzung: true,
      });
      return angenommen(s);
    },

    /* Wie `anmelden`, nur mit dem Token aus dem Link statt Adresse und
       Passwort (ADR 0452, #699). Das Token aus dem Link wird nicht abgelegt;
       abgelegt wird die Sitzung, die der Server danach zurueckgibt. */
    async passwortSetzen(linkToken: string, passwort: string): Promise<Sitzung> {
      const s = await ruf<AnmeldungAngenommen>(pfad(ZUGANG.passwortSetzen), {
        methode: "POST",
        koerper: { passwort },
        ohneSitzung: true,
        linkToken,
      });
      return angenommen(s);
    },

    async belegHochladen(
      datei: File,
      art?: Uploadart,
      objektId?: string,
      beiFortschritt?: (anteil: number | null) => void,
    ): Promise<BelegAngenommen> {
      const formular = new FormData();
      formular.append("datei", datei);
      if (art) formular.append("art", art);
      if (objektId) formular.append("objekt_id", objektId);
      const a = await sendeDatei<{ beleg_id: string; erklaerte_art: Uploadart | null }>(
        pfad(ZUGANG.belegAnnehmen),
        formular,
        beiFortschritt,
      );
      return { beleg_id: a.beleg_id, erklaerte_art: a.erklaerte_art };
    },

    async belegAuslesen(id: string): Promise<BelegGelesen> {
      return ruf<BelegGelesen>(pfad(ZUGANG.belegAuslesen, { id }), { methode: "POST" });
    },

    /* Seit #530 und #532 am Server (ADR 0235). */
    vertragsordnung(): Promise<Vertragsordnung> {
      return ruf<Vertragsordnung>(pfad(ZUGANG.vertragsordnung));
    },

    async vertragsvorschlag(id: string): Promise<Vertragsvorschlag> {
      return ruf<Vertragsvorschlag>(pfad(ZUGANG.vertragsvorschlag, { id }));
    },

    async anpassungsvorschlag(id: string): Promise<Anpassungsvorschlag> {
      return ruf<Anpassungsvorschlag>(pfad(ZUGANG.anpassungsvorschlag, { id }));
    },

    /* Seit ADR 0226 mit wahlweisen Angaben im selben Rumpf: "gilt ab" und
       die drei neuen Betraege (Festlegung 11). */
    async anpassungAnwenden(id: string, mietverhaeltnisId: string | null, angaben: Anpassungsangaben = {}): Promise<AnpassungAngewendet> {
      return ruf<AnpassungAngewendet>(pfad(ZUGANG.anpassungAnwenden, { id }), {
        methode: "POST",
        /* Ohne Mietverhaeltnis faellt das Feld weg; der Server liest dann
           "unter dem Objekt ablegen" (ADR 0227). */
        koerper: mietverhaeltnisId === null ? angaben : { ...angaben, mietverhaeltnis_id: mietverhaeltnisId },
      });
    },

    async anpassungEintragen(objektId: string, eintrag: Anpassungseintrag): Promise<AnpassungAngewendet> {
      return ruf<AnpassungAngewendet>(pfad(ZUGANG.anpassungEintragen, { id: objektId }), {
        methode: "POST",
        koerper: eintrag,
      });
    },

    /* ADR 0325, Issue #865. */
    async vorauszahlungsaenderungBestaetigen(id: string, eingabe: VorauszahlungsaenderungEingabe): Promise<VorauszahlungsaenderungEingetragen> {
      return ruf<VorauszahlungsaenderungEingetragen>(pfad(ZUGANG.vorauszahlungsaenderungBestaetigen, { id }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async vorauszahlungsaenderungenLesen(): Promise<Vorauszahlungsaenderung[]> {
      const antwort = await ruf<{ offen?: Vorauszahlungsaenderung[] }>(pfad(ZUGANG.vorauszahlungsaenderungenLesen));
      return antwort.offen ?? [];
    },

    async offeneZustimmungen(): Promise<OffeneZustimmung[]> {
      /* Der Server antwortet { ok, punkte } - wie die uebrigen Listen. */
      const antwort = await ruf<{ punkte?: OffeneZustimmung[] } | OffeneZustimmung[]>(pfad(ZUGANG.offeneZustimmungen));
      return Array.isArray(antwort) ? antwort : (antwort.punkte ?? []);
    },

    async zustimmungBeantworten(id: string, antwort: Zustimmungsantwort): Promise<ZustimmungBeantwortet> {
      return ruf<ZustimmungBeantwortet>(pfad(ZUGANG.zustimmungBeantworten, { id }), {
        methode: "POST",
        koerper: antwort,
      });
    },

    async sucheLesen(q: string) {
      const { treffer, mehr } = await ruf<Extract<import("@/lib/vertrag").Suchergebnis, { ok: true }>>(`${pfad(ZUGANG.sucheLesen)}?q=${encodeURIComponent(q)}`);
      return { treffer, mehr };
    },
    async bekannteNamenLesen() {
      return (await ruf<{ ok: true; namen: import("@/lib/vertrag").BekannterName[] }>(pfad(ZUGANG.bekannteNamenLesen, {}))).namen;
    },
    async bekannterNameAendern(id: string, rolle: import("@/lib/vertrag").Namensrolle) {
      return ruf<Extract<import("@/lib/vertrag").BekannterNameGesetzt, { ok: true }>>(pfad(ZUGANG.bekannterNameAendern, { id }), { methode: "PUT", koerper: { rolle } });
    },
    async bekannterNameEntfernen(id: string) {
      await ruf<{ ok: true; id: string }>(pfad(ZUGANG.bekannterNameEntfernen, { id }), { methode: "DELETE" });
    },
    async bekannterNameZurueckholen(id: string) {
      return (await ruf<{ ok: true; name_id: string; zurueckgeholt: string[] }>(pfad(ZUGANG.bekannterNameZurueckholen, { id }), { methode: "POST" })).zurueckgeholt;
    },

    async hinweisBeantworten(id: string, eingabe: import("@/lib/vertrag").Hinweisantworteingabe): Promise<import("@/lib/vertrag").Hinweisbeantwortet> {
      return ruf<import("@/lib/vertrag").Hinweisbeantwortet>(pfad(ZUGANG.hinweisantwort, { id }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async dochUmlegen(positionId: string) {
      return ruf<import("@/lib/vertrag").DochUmlegen>(pfad(ZUGANG.dochUmlegen, { id: positionId }), { methode: "POST" });
    },
    async dochUmlegenZuruecknehmen(positionId: string) {
      return ruf<import("@/lib/vertrag").DochUmlegen>(pfad(ZUGANG.dochUmlegenZuruecknehmen, { id: positionId }), { methode: "DELETE" });
    },
    async nichtUmlegen(positionId: string) {
      return ruf<import("@/lib/vertrag").NichtUmlegen>(pfad(ZUGANG.nichtUmlegen, { id: positionId }), { methode: "POST" });
    },
    async nichtUmlegenZuruecknehmen(positionId: string) {
      return ruf<import("@/lib/vertrag").NichtUmlegen>(pfad(ZUGANG.nichtUmlegenZuruecknehmen, { id: positionId }), { methode: "DELETE" });
    },

    async umlageBeantworten(mietverhaeltnisId: string, antworten: { kostenart_code: string; umlegen: boolean }[]) {
      return ruf<import("@/lib/vertrag").Umlagestand>(pfad(ZUGANG.umlageBeantworten, { id: mietverhaeltnisId }), {
        methode: "POST",
        koerper: { antworten },
      });
    },
    async vertragsfrageBeantworten(belegId: string, antwort: import("./typen").Vertragsfrageeingabe) {
      return ruf<import("@/lib/vertrag").Vertragsfrageantwort>(pfad(ZUGANG.vertragsfrageBeantworten, { id: belegId }), {
        methode: "POST",
        koerper: antwort,
      });
    },
    /* Wie die Bestaetigung (`belegSpeichern` mit Haken), nur an die Route
       `selbst-tragen` (ADR 0495, Punkt 7): Positionen in der Form des
       Vertrags, danach die Zeile aus der Liste. */
    async belegSelbstTragen(id: string, eingabe: Belegeingabe): Promise<BelegGespeichert> {
      const a = await ruf<BelegBestaetigt>(pfad(ZUGANG.belegSelbstTragen, { id }), {
        methode: "POST",
        koerper: { ...eingabe, vom_nutzer_geprueft: true, positionen: eingabe.positionen.map(alsPositionEingang) },
      });
      const alle = await this.belegeAuflisten();
      const gefunden = alle.find((b) => b.id === id);
      if (!gefunden) throw new ApiFehler("beleg_nicht_gefunden", "Diese Rechnung gibt es nicht mehr.");
      return {
        beleg: gefunden, doppelverdacht: a.doppelverdacht ?? [], zeilenluecke: a.zeilenluecke ?? null,
        zwischensummenpruefung: a.zwischensummenpruefung ?? null, freigegebene_fassungen: a.freigegebene_fassungen ?? [],
        ...(a.aenderung ? { aenderung: a.aenderung } : {}),
        ...(a.unveraendert ? { unveraendert: a.unveraendert } : {}), ...(a.lohnkosten_hinweis ? { lohnkosten_hinweis: a.lohnkosten_hinweis } : {}),
      };
    },
    async umlagevereinbarungLesen(mietverhaeltnisId: string) {
      return ruf<import("@/lib/vertrag").Umlagestand>(pfad(ZUGANG.umlagevereinbarungLesen, { id: mietverhaeltnisId }));
    },
    async umlagevereinbarungSetzen(mietverhaeltnisId: string, umlagevereinbarung: import("@/lib/vertrag").Umlagestand["umlagevereinbarung"]) {
      return ruf<import("@/lib/vertrag").Umlagestand>(pfad(ZUGANG.umlagevereinbarungSetzen, { id: mietverhaeltnisId }), {
        methode: "PUT",
        koerper: { umlagevereinbarung },
      });
    },
    async umlageBestaetigen(positionId: string): Promise<Umlagebestaetigt> {
      return ruf<Umlagebestaetigt>(pfad(ZUGANG.umlageBestaetigen, { id: positionId }), { methode: "POST" });
    },

    async personenzahlNachtragen(mietverhaeltnisId: string, eingabe: Personenzahlnachtrag): Promise<PersonenzahlNachgetragen> {
      return ruf<PersonenzahlNachgetragen>(pfad(ZUGANG.personenzahlNachtragen, { id: mietverhaeltnisId }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async personenzahlenBestaetigen(objektId: string, eingabe: Personenbestaetigungseingabe): Promise<Personenbestaetigt> {
      return ruf<Personenbestaetigt>(pfad(ZUGANG.personenzahlenBestaetigen, { id: objektId }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async flaechenabweichungenBeantworten(objektId: string, eingabe: Flaechenabweichungsantworten): Promise<FlaechenabweichungenBeantwortet> {
      return ruf<FlaechenabweichungenBeantwortet>(pfad(ZUGANG.flaechenabweichungenBeantworten, { id: objektId }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async zahlungsmonateSetzen(objektId: string, eingabe: Zahlungsmonatsantworten): Promise<BelegzahlungenGesetzt> {
      return ruf<BelegzahlungenGesetzt>(pfad(ZUGANG.zahlungsmonateSetzen, { id: objektId }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async schluesselJeKostenartSetzen(objektId: string, jahr: string, eingabe: SchluesselJeKostenart): Promise<SchluesselJeKostenartGesetzt> {
      return ruf<SchluesselJeKostenartGesetzt>(pfad(ZUGANG.schluesselJeKostenartSetzen, { id: objektId, jahr }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async flaechenUndAnteileSetzen(objektId: string, eingabe: FlaechenUndAnteile): Promise<FlaechenUndAnteileGesetzt> {
      return ruf<FlaechenUndAnteileGesetzt>(pfad(ZUGANG.flaechenUndAnteileSetzen, { id: objektId }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async vorauszahlungenEintragen(objektId: string, jahr: string, eingabe: Vorauszahlungsantworten): Promise<VorauszahlungenEingetragen> {
      return ruf<VorauszahlungenEingetragen>(pfad(ZUGANG.vorauszahlungenEintragen, { id: objektId, jahr }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async eigentuemergemeinschaftSetzen(objektId: string, eingabe: Eigentuemergemeinschaftseingabe): Promise<EigentuemergemeinschaftGesetzt> {
      return ruf<EigentuemergemeinschaftGesetzt>(pfad(ZUGANG.eigentuemergemeinschaftSetzen, { id: objektId }), {
        methode: "PUT",
        koerper: eingabe,
      });
    },

    async abrechnungsprinzipSetzen(objektId: string, eingabe: Abrechnungsprinzipeingabe): Promise<AbrechnungsprinzipGesetzt> {
      return ruf<AbrechnungsprinzipGesetzt>(pfad(ZUGANG.abrechnungsprinzipSetzen, { id: objektId }), {
        methode: "PUT",
        koerper: eingabe,
      });
    },

    async auszugNachtragen(mietverhaeltnisId: string, eingabe: Auszugnachtrag): Promise<AuszugNachgetragen> {
      return ruf<AuszugNachgetragen>(pfad(ZUGANG.auszugNachtragen, { id: mietverhaeltnisId }), {
        methode: "PUT",
        koerper: eingabe,
      });
    },

    async uploadLesestand(): Promise<Uploadlesestand> {
      return ruf<Uploadlesestand>(pfad(ZUGANG.uploadLesestand));
    },

    async rueckfragen(id: string): Promise<Dokumentrueckfragen> {
      return ruf<Dokumentrueckfragen>(pfad(ZUGANG.rueckfragen, { id }));
    },

    async rueckfrageBeantworten(id: string, eingabe: Rueckfrageeingabe): Promise<Rueckfragebeantwortet> {
      return ruf<Rueckfragebeantwortet>(pfad(ZUGANG.rueckfrageBeantworten, { id }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async ganzesHausSetzen(id: string, eingabe: Ganzeshauseingabe): Promise<Ganzeshausgesetzt> {
      return ruf<Ganzeshausgesetzt>(pfad(ZUGANG.ganzesHausSetzen, { id }), {
        methode: "PUT",
        koerper: eingabe,
      });
    },

    async offeneRueckfragen(): Promise<OffeneRueckfragen> {
      return ruf<OffeneRueckfragen>(pfad(ZUGANG.offeneRueckfragen));
    },

    async einrichtungVermerken(vermerk: Einrichtungsvermerk, optionen?: { beimSchliessen?: boolean }): Promise<void> {
      /* Ohne Anmeldung nicht: ein 401 meldete sonst "Sitzung abgelaufen"
         (meldeSitzungGefallen), etwa auf der Seite, auf der man sich erst
         anmeldet. Ein Vermerk ist das nicht wert. */
      if (tokenLesen() === null) return;
      /* Beim Schliessen des Reiters mit `keepalive` und nicht mit
         `sendBeacon`: der Beacon kann keine Kopfzeile setzen, und die Route
         erwartet die Anmeldung im Kopf (Nachpruefung zu #617). */
      await ruf<{ ok: true }>(pfad(ZUGANG.einrichtungVermerken), { methode: "POST", koerper: vermerk, keepalive: optionen?.beimSchliessen === true });
    },

    async feedbackSenden(eingabe: import("@/lib/vertrag").Feedbackeingang): Promise<import("@/lib/vertrag").FeedbackAngenommen> {
      return ruf<import("@/lib/vertrag").FeedbackAngenommen>(pfad(ZUGANG.feedbackSenden), { methode: "POST", koerper: eingabe });
    },

    async klickspurSenden(paket: import("@/lib/vertrag").Klickpaket, optionen?: { beimSchliessen?: boolean }): Promise<import("@/lib/vertrag").KlickpaketAngenommen> {
      /* Ohne Anmeldung nicht, aus demselben Grund wie beim Vermerk: ein 401
         meldete sonst "Sitzung abgelaufen". Die Spur gehoert zu einem Konto
         (ADR 0441); was davor geschah, geht verloren. */
      if (tokenLesen() === null) return { ok: true, angenommen: 0 };
      return ruf<import("@/lib/vertrag").KlickpaketAngenommen>(pfad(ZUGANG.klickspurSenden), { methode: "POST", koerper: paket, keepalive: optionen?.beimSchliessen === true });
    },

    async offenePunkteLesen(): Promise<OffenePunkteJeObjekt[]> {
      return (await ruf<{ objekte: OffenePunkteJeObjekt[] }>(pfad(ZUGANG.offenePunkteLesen))).objekte;
    },

    async vertragsblatt(id: string): Promise<Blattansicht> {
      return ruf<Blattansicht>(pfad(ZUGANG.vertragsblatt, { id }));
    },

    async belegDrehen(id: string, seiteInDatei: number, grad: 0 | 90 | 180 | 270) {
      return ruf<import("@/lib/vertrag").Blattdrehung>(pfad(ZUGANG.belegDrehen, { id }), { methode: "PUT", koerper: { seite_in_datei: seiteInDatei, grad } });
    },

    async feldabgleich(id: string): Promise<Feldabgleich> {
      return ruf<Feldabgleich>(pfad(ZUGANG.feldabgleich, { id }));
    },

    async belegFundstellen(id: string): Promise<Belegfundstellen> {
      return ruf<Belegfundstellen>(pfad(ZUGANG.belegFundstellen, { id }));
    },

    async vertragUebernehmen(id: string, eingabe: Uebernahmeeingabe): Promise<Uebernommen> {
      return ruf<Uebernommen>(pfad(ZUGANG.vertragUebernehmen, { id }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    /* Seit dem 2026-09-28 am Server (ADR 0213, PR #438). */
    /* Seit #509 am Server (ADR 0206, Punkt 6). `bestaetigt: true` ist die
       Nutzerhandlung nach Regel 8; ohne sie geschieht nichts. */
    /* Seit #530 und #532 am Server (ADR 0234). */
    artBestaetigen(id: string, art: Dokumentart, sperrfachGesehen?: boolean): Promise<ArtBestaetigt> {
      return ruf<ArtBestaetigt>(pfad(ZUGANG.artBestaetigen, { id }), {
        methode: "POST",
        koerper: { art, ...(sperrfachGesehen ? { sperrfach_gesehen: true } : {}) },
      });
    },

    artZuruecknehmen(id: string): Promise<ArtBestaetigt> {
      return ruf<ArtBestaetigt>(pfad(ZUGANG.artZuruecknehmen, { id }), { methode: "DELETE" });
    },

    async uebernahmeBestaetigen(id: string): Promise<UebernahmeBestaetigt> {
      return ruf<UebernahmeBestaetigt>(pfad(ZUGANG.uebernahmeBestaetigen, { id }), {
        methode: "POST",
        koerper: { bestaetigt: true },
      });
    },

    async vertragFrueherAblegen(id: string, eingabe: Ablageeingabe): Promise<Abgelegt> {
      return ruf<Abgelegt>(pfad(ZUGANG.vertragFrueherAblegen, { id }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    /* Seit dem 2026-09-15 am Server (ADR 0097, 0098, 0099). Vier Zugaenge,
       dieselbe Form wie beim Vertrag: Vorschlag lesen, Blatt uebernehmen; dazu
       je Haus und Jahr die Praxis vorschlagen und bestaetigen. Das Jahr steht
       im Pfad, der Rumpf traegt nur die Zeilen. */
    async abrechnungsvorschlag(id: string): Promise<Abrechnungsvorschlag> {
      return ruf<Abrechnungsvorschlag>(pfad(ZUGANG.abrechnungsvorschlag, { id }));
    },

    async abrechnungUebernehmen(id: string, eingabe: AbrechnungUebernahmeeingabe): Promise<AbrechnungUebernommen> {
      return ruf<AbrechnungUebernommen>(pfad(ZUGANG.abrechnungUebernehmen, { id }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    async abrechnungArchivieren(id: string): Promise<AbrechnungArchiviert> {
      return ruf<AbrechnungArchiviert>(pfad(ZUGANG.abrechnungArchivieren, { id }), { methode: "POST" });
    },

    async belegUmbenennen(id: string, name: string | null): Promise<BelegUmbenannt> {
      return ruf<BelegUmbenannt>(pfad(ZUGANG.belegUmbenennen, { id }), {
        methode: "PUT",
        koerper: { name },
      });
    },

    async dokumentAblegen(id: string, mietverhaeltnisId: string | null): Promise<Dokumentabgelegt> {
      return ruf<Dokumentabgelegt>(pfad(ZUGANG.dokumentAblegen, { id }), {
        methode: "PUT",
        koerper: { mietverhaeltnis_id: mietverhaeltnisId },
      });
    },

    async abrechnungBerichtigen(id: string, berichtigung: AbrechnungBerichtigung): Promise<AbrechnungBerichtigt> {
      return ruf<AbrechnungBerichtigt>(pfad(ZUGANG.abrechnungBerichtigen, { id }), {
        methode: "PATCH",
        koerper: berichtigung,
      });
    },

    async objektAnschriftBerichtigen(objektId: string, belegId: string): Promise<AnschriftBerichtigt> {
      return ruf<AnschriftBerichtigt>(pfad(ZUGANG.objektAnschriftBerichtigen, { id: objektId }), {
        methode: "POST",
        koerper: { beleg_id: belegId },
      });
    },

    async umlagepraxisVorschlag(objektId: string, jahr: number): Promise<Praxisvorschlag> {
      return ruf<Praxisvorschlag>(pfad(ZUGANG.umlagepraxisVorschlag, { id: objektId, jahr: String(jahr) }));
    },

    async umlagepraxisBestaetigen(objektId: string, jahr: number, eingabe: PraxisUebernahmeeingabe): Promise<PraxisUebernommen> {
      return ruf<PraxisUebernommen>(pfad(ZUGANG.umlagepraxisBestaetigen, { id: objektId, jahr: String(jahr) }), {
        methode: "POST",
        koerper: eingabe,
      });
    },

    /* Das Jahr steht im Abfrageteil und ist freiwillig: "was gilt" ist die
       haeufige Frage, "was galt 2023" die seltene. Deshalb hier angehaengt
       und nicht ueber `pfad()` eingesetzt - das Muster kennt keinen
       freiwilligen Platzhalter. */
    async umlagepraxisStand(objektId: string, jahr?: number, belegId?: string): Promise<Praxisstand> {
      const adresse = pfad(ZUGANG.umlagepraxisStand, { id: objektId });
      /* Seit ADR 0254 auch `beleg`: dann kommen die Vorlagen dieser Rechnung
         mit, etwa "vom Messdienst abgerechnet". */
      const frage = new URLSearchParams();
      if (jahr !== undefined) frage.set("jahr", String(jahr));
      if (belegId !== undefined) frage.set("beleg", belegId);
      const anhang = frage.toString();
      return ruf<Praxisstand>(anhang === "" ? adresse : `${adresse}?${anhang}`);
    },

    async uploadStufenLesen(): Promise<Stufenabschluss[]> {
      const a = await ruf<{ abgeschlossen: Stufenabschluss[] }>(pfad(ZUGANG.uploadStufenLesen));
      return a.abgeschlossen;
    },

    async uploadStufeAbschliessen(stufe: Uploadart): Promise<Stufenabschluss> {
      const a = await ruf<{ abschluss: Stufenabschluss }>(pfad(ZUGANG.uploadStufeAbschliessen), {
        methode: "POST",
        koerper: { stufe },
      });
      return a.abschluss;
    },

    uploadStandLaden(): Promise<Uploadstand> {
      return ruf<Uploadstand>("/einrichtung/upload");
    },

    uploadOptInSetzen(ja: boolean): Promise<Uploadstand> {
      return ruf<Uploadstand>("/einrichtung/upload/opt-in", { methode: "PUT", koerper: { opt_in: ja } });
    },

    uploadBestaetigen(): Promise<Uploadstand> {
      return ruf<Uploadstand>("/einrichtung/upload/bestaetigung", { methode: "POST" });
    },

    /* Der Server fuehrt `lieferant` als string | null, die Oberflaeche als
       string - `belegOffen()` und die Belegliste rufen trim() darauf, und in
       der Stellung gemischt brach das an jedem Beleg ohne Absender. Der
       Unterschied wird hier an der Grenze geglaettet, nicht in jeder Seite.
       Groesse und Medientyp kennt der Server nicht; sie bleiben null. */
    async belegeAuflisten(): Promise<Beleg[]> {
      /* Die Position kommt seit ADR 0086 in der Form des Hinwegs zurueck
         (PositionAusgang): Betraege je Wohnung als Liste, und seit ADR 0317
         mit der Antwort auf die Rueckfrage, unbeantwortet als null. Zurueck
         in die Form der Oberflaeche, Gegenstueck zur Wandlung in
         belegSpeichern. */
      type PositionVomServer = Omit<Kostenposition, "klaerung_antwort" | "betraege_je_einheit" | "betraege_je_zeitraum" | "anteile_je_einheit"> & {
        betraege_je_einheit: Array<{ einheit_id: string; betrag_cent: number; nutzung_von?: string | null; nutzung_bis?: string | null }>;
        /* Seit ADR 0357; freiwillig fuer eine Antwort von vorher. */
        anteile_je_einheit?: Array<{ einheit_id: string; anteil: number }>;
        /* Freiwillig fuer eine Antwort von vor ADR 0317. */
        klaerung_antwort?: import("@/lib/vertrag").Klaerungsantwort | null;
      };
      type VomServer = Omit<Beleg, "lieferant" | "groesse_bytes" | "medientyp" | "positionen" | "dokumentart" | "lesefehler" | "paket"> & {
        lieferant: string | null;
        groesse_bytes?: number | null;
        medientyp?: string | null;
        dokumentart?: Beleg["dokumentart"];
        lesefehler?: string | null;
        /* Die juengste Extraktion, ungetypt wie im Vertrag (ADR 0083). */
        vorschlag?: unknown;
        positionen: PositionVomServer[];
      };
      const a = await ruf<{ belege: VomServer[] }>(pfad(ZUGANG.belegeLesen));
      return a.belege.map((b) => ({
        ...b,
        lieferant: b.lieferant ?? "",
        groesse_bytes: b.groesse_bytes ?? null,
        medientyp: b.medientyp ?? null,
        /* Ausdruecklich genannt, nicht nur im Spread: fehlt eines davon in
           VomServer, wird es hier rot und nicht erst beim Vermieter. Der Name
           kommt immer (ADR 0113); der Rueckfall steht fuer den Fall, dass eine
           aeltere Antwort ihn nicht traegt. */
        name: b.name ?? b.original_dateiname ?? "Dokument",
        dokumentart: b.dokumentart ?? null,
        lesefehler: b.lesefehler ?? null,
        /* Das Messdienstpaket aus der Extraktion, typisiert an `form`
           (Issue #267). Fuer jedes andere Dokument null. */
        paket: paketAus(b.vorschlag),
        positionen: b.positionen.map((p) => ({
          ...p,
          /* Bis zum 2026-10-07 hier immer leer, und `belegOffen` zaehlte
             jede beantwortete Rueckfrage eines bestaetigten Belegs als offen
             (#790). */
          klaerung_antwort: p.klaerung_antwort ?? "",
          /* Ohne Zeitraum je Einheit, mit Zeitraum als Liste (ADR 0291,
             #668): sonst ueberschriebe der zweite Mieter derselben Einheit
             den ersten. */
          betraege_je_einheit: Object.fromEntries(
            (p.betraege_je_einheit ?? []).filter((x) => !x.nutzung_von).map((x) => [x.einheit_id, x.betrag_cent]),
          ),
          betraege_je_zeitraum: (p.betraege_je_einheit ?? [])
            .filter((x): x is typeof x & { nutzung_von: string; nutzung_bis: string } => Boolean(x.nutzung_von && x.nutzung_bis))
            .map((x) => ({ einheit_id: x.einheit_id, betrag_cent: x.betrag_cent, nutzung_von: x.nutzung_von, nutzung_bis: x.nutzung_bis })),
          /* Die Anteile als Zuordnung Einheit -> Anteil, wie die Seite sie
             haelt (ADR 0357). Ohne Anteile leer (`undefined`). */
          anteile_je_einheit: (p.anteile_je_einheit ?? []).length > 0
            ? Object.fromEntries(p.anteile_je_einheit!.map((x) => [x.einheit_id, x.anteil]))
            : undefined,
        })),
      }));
    },

    async belegZuordnen(id: string, objektId: string, vorbelegt?: boolean): Promise<Beleg> {
      const a = await ruf<{ beleg: Beleg }>(pfad(ZUGANG.belegZuordnen, { id }), {
        methode: "POST",
        koerper: { objekt_id: objektId, ...(vorbelegt === undefined ? {} : { objekt_vorbelegt: vorbelegt }) },
      });
      return a.beleg;
    },

    async belegObjektZurueck(id: string): Promise<import("./typen").ObjektZurueckgestellt> {
      const a = await ruf<import("./typen").ObjektZurueckgestellt & { ok?: true }>(
        pfad(ZUGANG.belegObjektZurueck, { id }), { methode: "POST" },
      );
      return { beleg_id: a.beleg_id, objekt_id: a.objekt_id };
    },

    async stapelZuordnen(belegIds: string[]): Promise<import("./typen").StapelZugeordnet> {
      const a = await ruf<import("./typen").StapelZugeordnet & { ok?: true }>(
        pfad(ZUGANG.stapelZuordnen), { methode: "POST", koerper: { beleg_ids: belegIds } },
      );
      return {
        entschieden: a.entschieden, zugeordnet: a.zugeordnet, uebernommen: a.uebernommen ?? [],
        /* Seit #1671 (ADR 0485): die uebrigen Arten, die Zahlen je Objekt
           und was ohne Objekt bleibt (#1652). */
        weitere_zugeordnet: a.weitere_zugeordnet ?? [], je_objekt: a.je_objekt ?? [], ohne_objekt: a.ohne_objekt ?? [],
      };
    },

    async stapelOffen(): Promise<import("./typen").OffenerStapel> {
      const a = await ruf<import("./typen").OffenerStapel & { ok?: true }>(pfad(ZUGANG.stapelOffen));
      return { wiederaufnehmen: a.wiederaufnehmen, liest: a.liest, beleg_ids: a.beleg_ids, nachzuordnen: a.nachzuordnen ?? [] };
    },

    /* Mit Haken: die Bestaetigung, einmalig (ADR 0052). Ohne Haken bis zum
       2026-10-04: nur die Bestaetigung zuruecknehmen, und was eingetragen war,
       ging verloren. Seitdem geht es als Entwurf an den Server (ADR 0255,
       Issue #580), ueber `belegEntwurfSpeichern`. */
    async belegSpeichern(idRoh: string | null, eingabe: Belegeingabe, optionen?: { neuUebernehmen?: boolean; neueKennung?: string }): Promise<BelegGespeichert> {
      /* Eine Rechnung ohne Datei (ADR 0383, #1153): sie entsteht mit der
         Uebernahme, unter der Kennung, die die Maske beim Oeffnen erzeugt
         hat. Bis zum 2026-10-16 endete der Weg hier mit „Ein Beleg entsteht
         durch das Hochladen“, obwohl der Server ihn seit #1203 kennt. Einen
         Entwurf ohne Datei gibt es nicht. */
      let id = idRoh;
      if (id === null) {
        if (!optionen?.neueKennung || !eingabe.vom_nutzer_geprueft) {
          throw new ApiFehler("rumpf_ungueltig", "Eine Rechnung ohne Datei entsteht beim Übernehmen.");
        }
        const a = await ruf<BelegBestaetigt>(pfad(ZUGANG.belegOhneDatei, {}), {
          methode: "POST",
          koerper: { ...eingabe, positionen: eingabe.positionen.map(alsPositionEingang), beleg_id: optionen.neueKennung },
        });
        id = a.beleg_id;
        const alle = await this.belegeAuflisten();
        const gefunden = alle.find((b) => b.id === id);
        if (!gefunden) throw new ApiFehler("beleg_nicht_gefunden", "Diesen Beleg gibt es nicht mehr.");
        return {
          beleg: gefunden, doppelverdacht: a.doppelverdacht ?? [], zeilenluecke: a.zeilenluecke ?? null,
          zwischensummenpruefung: a.zwischensummenpruefung ?? null, freigegebene_fassungen: a.freigegebene_fassungen ?? [],
          ...(a.aenderung ? { aenderung: a.aenderung } : {}),
          ...(a.unveraendert ? { unveraendert: a.unveraendert } : {}), ...(a.lohnkosten_hinweis ? { lohnkosten_hinweis: a.lohnkosten_hinweis } : {}),
        };
      }
      /* Leer, solange nicht bestaetigt wird: geprueft wird beim Bestaetigen. */
      let verdacht: Doppelverdacht[] = [];
      /* Seit #789 gelesen: der Server schickte die Luecke seit Issue #137
         mit, und keine Seite bekam sie zu sehen. */
      let luecke: BelegBestaetigt["zeilenluecke"] = null;
      /* Seit ADR 0319 (#789) der zweite Pruefwert, gegen die Zwischensumme. */
      let zwischensumme: BelegBestaetigt["zwischensummenpruefung"] | null = null;
      /* Seit ADR 0359: die freigegebenen Fassungen beim Speichern an einer
         uebernommenen Rechnung, und welcher Weg es war. */
      let fassungen: BelegBestaetigt["freigegebene_fassungen"] = [];
      let aenderung: BelegBestaetigt["aenderung"];
      /* Seit #1195 und #1193: nichts geschrieben, und der Hinweis zum Lohn. */
      let unveraendert: BelegBestaetigt["unveraendert"];
      let lohnHinweis: BelegBestaetigt["lohnkosten_hinweis"];
      if (eingabe.vom_nutzer_geprueft) {
        /* An der Grenze in die Form des Vertrags (PositionEingang): die
           Betraege je Wohnung als Liste statt als Abbildung, und die Antwort
           auf die Rueckfrage leer als null (ADR 0317). Issue #73: ungewandelt
           geschickt, rief der Server bei externe_abrechnung .reduce auf einem
           Objekt auf. Feld fuer Feld genannt, nicht gestreut, damit nichts
           Unbekanntes mitgeht. */
        const positionen = eingabe.positionen.map(alsPositionEingang);
        /* Die Antwort war bis zum 2026-09-21 als `{ beleg_id: string }`
           typisiert, und damit fiel `doppelverdacht` still unter den Tisch.
           Der Server schickt ihn seit ADR 0130 mit: Belege desselben Hauses,
           die wie dieselbe Rechnung aussehen. Issue #191. */
        /* `neu_uebernehmen` (ADR 0359): an einer schon uebernommenen
           Rechnung prueft der Server den neuen Stand und uebernimmt neu, statt
           mit `bereits_bestaetigt` abzuweisen; an einer neuen ist es die
           erste Uebernahme. Seit dem 2026-10-14 nur, wenn die Maske die
           Rechnung als uebernommen geladen hat (`neuUebernehmen`, Lasse in
           #1039): ein Ein-Klick an einer inzwischen uebernommenen Rechnung
           soll abgewiesen werden, nicht still neu uebernehmen. Bis dahin
           immer mitgeschickt. */
        const a = await ruf<BelegBestaetigt>(pfad(ZUGANG.belegBestaetigen, { id }), {
          methode: "POST",
          koerper: { ...eingabe, positionen, ...(optionen?.neuUebernehmen ? { modus: "neu_uebernehmen" } : {}) },
        });
        verdacht = a.doppelverdacht ?? [];
        luecke = a.zeilenluecke ?? null;
        zwischensumme = a.zwischensummenpruefung ?? null;
        fassungen = a.freigegebene_fassungen ?? [];
        aenderung = a.aenderung;
        unveraendert = a.unveraendert;
        lohnHinweis = a.lohnkosten_hinweis;
      } else {
        await this.belegEntwurfSpeichern(id, entwurfAus(eingabe));
      }
      const alle = await this.belegeAuflisten();
      const gefunden = alle.find((b) => b.id === id);
      if (!gefunden) throw new ApiFehler("beleg_nicht_gefunden", "Diesen Beleg gibt es nicht mehr.");
      return {
        beleg: gefunden, doppelverdacht: verdacht, zeilenluecke: luecke, zwischensummenpruefung: zwischensumme,
        freigegebene_fassungen: fassungen, ...(aenderung ? { aenderung } : {}),
        ...(unveraendert ? { unveraendert } : {}), ...(lohnHinweis ? { lohnkosten_hinweis: lohnHinweis } : {}),
      };
    },

    /* Seit #606 und #612 am Server (ADR 0255, ADR 0261). */
    async belegEntwurfLesen(id: string, objektId: string | null = null): Promise<BelegentwurfStand> {
      const adresse = pfad(ZUGANG.belegEntwurfLesen, { id });
      return ruf<BelegentwurfStand>(objektId ? `${adresse}?objekt_id=${encodeURIComponent(objektId)}` : adresse);
    },

    /* Die Reihenfolge ist Lasses aus #606, und sie ist nicht beliebig: der
       Entwurf zuerst, denn dieser Aufruf ist die Formpruefung. Kommt 422 mit
       Maengeln, ist nichts zurueckgenommen. Nur bei 409 `bereits_bestaetigt`
       wird die Bestaetigung zurueckgenommen und noch einmal geschrieben.
       Scheitert das Zuruecknehmen (freigegebene Abrechnung), bleibt alles
       bestaetigt, und die Absage geht an die Seite. */
    async belegEntwurfSpeichern(id: string, entwurf: Belegentwurf): Promise<BelegentwurfStand> {
      const adresse = pfad(ZUGANG.belegEntwurfSpeichern, { id });
      const schreiben = () => ruf<BelegentwurfStand>(adresse, { methode: "PUT", koerper: entwurf });
      try {
        return await schreiben();
      } catch (e: unknown) {
        if (!(e instanceof ApiFehler) || e.code !== "bereits_bestaetigt") throw e;
        await ruf<{ beleg_id: string }>(pfad(ZUGANG.belegBestaetigungZuruecknehmen, { id }), { methode: "DELETE" });
        return schreiben();
      }
    },

    /* Seit #604 am Server (ADR 0253), der Monat seit ADR 0355. */
    async belegZahlungSetzen(id: string, zahlung: Zahlungsrumpf): Promise<Belegzahlung> {
      return ruf<Belegzahlung>(pfad(ZUGANG.belegZahlung, { id }), { methode: "POST", koerper: zahlung });
    },

    /* Kein eigener Zugang: die Zahl ist die Laenge einer Liste, die die
       Oberflaeche ohnehin holt. Eine Route dafuer waere eine mehr, die
       auseinanderlaufen kann. */
    async belegePruefbedarf(): Promise<Pruefbedarf> {
      const alle = await this.belegeAuflisten();
      /* Nur Kostenbelege zaehlen: ein Mietvertrag ist nie "zu pruefen" im
         Sinne der Rechnungsliste, auch wenn ihn niemand bestaetigt hat. */
      return { anzahl: alle.filter((b) => b.kostenbeleg && !b.vom_nutzer_geprueft).length };
    },

    async belegEntfernen(id: string): Promise<BelegEntfernt> {
      const a = await ruf<{ ok: true; geloest?: string[]; wiederherstellen?: BelegEntfernt["wiederherstellen"] }>(
        pfad(ZUGANG.belegEntfernen, { id }), { methode: "DELETE" },
      );
      return { geloest: a.geloest ?? [], wiederherstellen: a.wiederherstellen ?? null };
    },

    async belegBestaetigungZuruecknehmen(id: string): Promise<import("@/lib/vertrag").GetroffeneFassung[]> {
      const a = await ruf<{ beleg_id: string; freigegebene_fassungen?: import("@/lib/vertrag").GetroffeneFassung[] }>(
        pfad(ZUGANG.belegBestaetigungZuruecknehmen, { id }), { methode: "DELETE" },
      );
      return a.freigegebene_fassungen ?? [];
    },

    /* Seit dem 2026-09-29 am Server (ADR 0218, PR #481). */
    async belegAufteilen(id: string, aufteilung: Aufteilung): Promise<BelegAufgeteilt> {
      return ruf<BelegAufgeteilt>(pfad(ZUGANG.belegAufteilen, { id }), { methode: "POST", koerper: aufteilung });
    },

    /* Seit dem 2026-10-09 am Server (ADR 0330, #921). */
    async belegWiederherstellen(kennung: string): Promise<BelegWiederhergestellt> {
      return ruf<BelegWiederhergestellt>(pfad(ZUGANG.belegWiederherstellen), { methode: "POST", koerper: { kennung } });
    },

    async belegeVerbinden(id: string, mit: string): Promise<DokumenteVerbunden> {
      return ruf<DokumenteVerbunden>(pfad(ZUGANG.belegeVerbinden, { id }), { methode: "POST", koerper: { mit } });
    },

    async belegNachtrag(id: string): Promise<Nachtrag> {
      return ruf<Nachtrag>(pfad(ZUGANG.belegNachtrag, { id }));
    },

    async belegNachtragEintragen(id: string, uebernehmen: Nachtragsergaenzung[]): Promise<NachtragEingetragen> {
      return ruf<NachtragEingetragen>(pfad(ZUGANG.belegNachtragEintragen, { id }), { methode: "POST", koerper: { uebernehmen } });
    },

    async belegNachreichen(id: string, datei: File): Promise<SeiteNachgereicht> {
      const formular = new FormData();
      formular.append("datei", datei);
      return sendeDatei<SeiteNachgereicht>(pfad(ZUGANG.belegNachreichen, { id }), formular);
    },

    async belegFehlendeSeite(id: string): Promise<FehlendeSeite> {
      return ruf<FehlendeSeite>(pfad(ZUGANG.belegFehlendeSeite, { id }));
    },

    async belegFehlendeSeiteWegklicken(id: string, schluessel: string): Promise<FehlendeSeiteWeggeklickt> {
      return ruf<FehlendeSeiteWeggeklickt>(pfad(ZUGANG.belegFehlendeSeiteWegklicken, { id }), { methode: "POST", koerper: { schluessel } });
    },

    async belegRechnungsnachtrag(id: string): Promise<Rechnungsnachtrag> {
      return ruf<Rechnungsnachtrag>(pfad(ZUGANG.belegRechnungsnachtrag, { id }));
    },

    async belegRechnungsnachtragErledigen(id: string): Promise<RechnungsnachtragErledigt> {
      return ruf<RechnungsnachtragErledigt>(pfad(ZUGANG.belegRechnungsnachtragErledigen, { id }), { methode: "POST" });
    },

    async profilSpeichern(anfrage: ProfilSpeichernAnfrage): Promise<Profil> {
      const a = await ruf<{ profil: Profil }>(pfad(ZUGANG.profilSchreiben), {
        methode: "PUT",
        koerper: anfrage,
      });
      return a.profil;
    },

    /* Seit #548 am Server (ADR 0243). Der Rumpf ist das Konto selbst oder
       null; die Pruefziffer prueft der Server und antwortet sonst mit
       `angaben_unvollstaendig` am Feld `iban`. */
    async profilZahlungskontoSetzen(konto: Zahlungskonto | null): Promise<Zahlungskonto | null> {
      const a = await ruf<{ zahlungskonto: Zahlungskonto | null }>(pfad(ZUGANG.profilZahlungskontoSetzen), {
        methode: "PUT",
        koerper: konto,
      });
      return a.zahlungskonto;
    },

    async verbrauchsanteilVorschlag(objektId: string): Promise<Verbrauchsanteilvorschlaege> {
      return ruf<Verbrauchsanteilvorschlaege>(pfad(ZUGANG.verbrauchsanteilVorschlag, { id: objektId }));
    },

    async verbrauchsanteilUebernehmen(objektId: string, art: Verbrauchsart, belegId: string): Promise<VerbrauchsanteilUebernommen> {
      return ruf<VerbrauchsanteilUebernommen>(pfad(ZUGANG.verbrauchsanteilUebernehmen, { id: objektId }), {
        methode: "POST",
        koerper: { art, beleg_id: belegId },
      });
    },

    /* Seit #1085 am Server (ADR 0356, Punkt 2). */
    async wohnflaechenNachziehen(objektId: string): Promise<Wohnflaechennachzug> {
      const { objekt_id, eingetragen, vorschlaege } = await ruf<Wohnflaechennachzug>(
        pfad(ZUGANG.wohnflaechenNachziehen, { id: objektId }),
        { methode: "POST" },
      );
      return { objekt_id, eingetragen: eingetragen ?? [], vorschlaege: vorschlaege ?? [] };
    },

    async wohnflaecheUebernehmen(einheitId: string, belegId: string): Promise<WohnflaecheUebernommen> {
      const { einheit_id, wohnflaeche_m2, wohnflaeche_herkunft, beleg_id } = await ruf<WohnflaecheUebernommen>(
        pfad(ZUGANG.wohnflaecheUebernehmen, { id: einheitId }),
        { methode: "POST", koerper: { beleg_id: belegId } },
      );
      return { einheit_id, wohnflaeche_m2, wohnflaeche_herkunft, beleg_id };
    },

    async schreibenEinstufen(): Promise<Archiveinstufung[]> {
      const a = await ruf<{ einstufungen: Archiveinstufung[] }>(pfad(ZUGANG.schreibenEinstufen, {}));
      return a.einstufungen;
    },

    async schreibenEinordnen(): Promise<SchreibenEingeordnet> {
      return ruf<SchreibenEingeordnet>(pfad(ZUGANG.schreibenEinordnen, {}), { methode: "POST" });
    },

    async zurueckholen(belegId: string): Promise<Zurueckgeholt> {
      return ruf<Zurueckgeholt>(pfad(ZUGANG.zurueckholen, { id: belegId }), { methode: "POST" });
    },

    async objektZahlungskontoSetzen(objektId: string, konto: Zahlungskonto | null): Promise<Zahlungskonto | null> {
      const a = await ruf<{ zahlungskonto: Zahlungskonto | null }>(pfad(ZUGANG.objektZahlungskontoSetzen, { id: objektId }), {
        methode: "PUT",
        koerper: konto,
      });
      return a.zahlungskonto;
    },

    /* `null` heisst: es gibt noch kein Profil. Das ist bis zum Schritt Profil
       der Normalfall und kein Fehler. */
    async profilLaden(): Promise<Profil | null> {
      const a = await ruf<{ profil: Profil | null }>(pfad(ZUGANG.profilLesen));
      return a.profil;
    },

    /* Der Server legt **ein** Objekt je Aufruf an, nicht eine Liste. Wer
       mehrere Haeuser speichert, schleift deshalb selbst — nacheinander und
       nicht nebeneinander, damit die Absage sagt, welches Haus es war.

       Bis zum 2026-09-14 nahm ein `objekteSpeichern` diese Schleife ab und
       schickte dabei **immer POST**. Die Einrichtung laedt aber vorhandene
       Haeuser in ihr Formular, und so wurde aus jedem Durchlauf eine Kopie:
       1 -> 2 -> 4 -> 8. Der Zugang ist weg, nicht reparieret; es gibt keinen
       Grund fuer eine zweite Wahrheit neben `objektSpeichern`, das die Wahl
       zwischen Anlegen und Aendern an der Kennung trifft. */
    async objektSpeichern(id: string | null, aenderung: Objektaenderung): Promise<Objekt> {
      const a = id === null
        ? await ruf<{ objekt: Objekt }>(pfad(ZUGANG.objektAnlegen), {
            methode: "POST", koerper: aenderung,
          })
        : await ruf<{ objekt: Objekt }>(pfad(ZUGANG.objektAendern, { id }), {
            methode: "PUT", koerper: aenderung,
          });
      return a.objekt;
    },

    async objektLoeschen(id: string): Promise<void> {
      await ruf<{ ok: true }>(pfad(ZUGANG.objektLoeschen, { id }), { methode: "DELETE" });
    },

    async mietverhaeltnisseSpeichern(
      einheitId: string,
      eingaben: Array<Mietverhaeltniseingabe | Mietverhaeltnisentfernung>,
    ): Promise<Objekt[]> {
      const a = await ruf<{ objekte: Objekt[] }>(
        pfad(ZUGANG.mietverhaeltnisseSchreiben, { id: einheitId }),
        { methode: "PUT", koerper: eingaben },
      );
      return a.objekte;
    },

    async objekteLaden(): Promise<Objekt[]> {
      const a = await ruf<{ objekte: Objekt[] }>(pfad(ZUGANG.objekteLesen));
      return a.objekte;
    },

    /* Kein eigener Zugang: die Zusammenfassung ist der Bestand, den die
       Oberflaeche ohnehin holt, plus drei gezaehlte Zahlen. Ein Aufruf, der
       nichts hinzufuegt, waere eine Route mehr, die auseinanderlaufen kann. */
    async zusammenfassungLaden(): Promise<Zusammenfassung> {
      const objekte = await this.objekteLaden();
      const einheiten = objekte.flatMap((o) => o.einheiten);
      return {
        email: sitzungsEmail(),
        objekte,
        anzahl_objekte: objekte.length,
        anzahl_einheiten: einheiten.length,
        anzahl_mietverhaeltnisse: einheiten.flatMap((e) => e.mietverhaeltnisse).length,
      };
    },

    /* Die Nutzerhandlung aus Regel 8. `bestaetigt` reist ausdruecklich mit,
       und der Server prueft es selbst — ein gesperrter Knopf im Browser waere
       keine Zusicherung. */
    async einrichtungAbschliessen(): Promise<Abschluss> {
      const a = await ruf<{ abgeschlossen_am: string }>(pfad(ZUGANG.einrichtungAbschliessen), {
        methode: "POST",
        koerper: { bestaetigt: true },
      });
      return { abgeschlossen_am: a.abgeschlossen_am };
    },

    /* `weiter` leitet der Server ab (ADR 0112); hier wird es nur
       durchgereicht. Die Oberflaeche rechnet nie — auch nicht an einer
       Weiche. */
    async einrichtungsstandLaden(): Promise<Einrichtungsstand> {
      const a = await ruf<Einrichtungsstand>(pfad(ZUGANG.einrichtungLesen));
      return { abgeschlossen_am: a.abgeschlossen_am, weiter: a.weiter };
    },

    /* Der Server gibt Entwuerfe je Objekt und Jahr; der Lauf-Schritt ist bei
       ihm kein Feld, weil er ein Notizzettel ist und aus dem Bestand ableitbar
       (ADR 0066). Bis er eine Spalte bekommt, steht hier null: die Seite
       beginnt den Lauf dann bei Schritt eins, und alles ist vorbelegt. */
    async abrechnungenAuflisten(): Promise<Abrechnung[]> {
      const a = await ruf<{ entwuerfe: Abrechnungsentwurf[] }>(pfad(ZUGANG.abrechnungenLesen));
      return a.entwuerfe.map(alsAbrechnung);
    },

    async abrechnungLaden(id: string): Promise<Abrechnung> {
      const alle = await this.abrechnungenAuflisten();
      const gefunden = alle.find((a) => a.id === id);
      if (!gefunden) throw new ApiFehler("nicht_gefunden", satzZu("gibt_es_nicht_mehr", { gegenstand: "abrechnung" }));
      return gefunden;
    },

    /* Zwei Aufrufe, und das ist kein Umweg: der erste setzt den Schluessel an
       der Kostenzeile, der zweite holt die Abrechnung, die daraufhin anders
       gerechnet wird. Eine Route, die beides taete, muesste die Abrechnung
       kennen -- die es als Zeile nicht gibt (ADR 0054).

       Bis zum 2026-09-20 stand hier eine von Hand gebaute Adresse auf eine
       Route, die es nie gab. Sie ging nur im Uebungsbestand; in der echten
       Stellung brach sie mit "Diese Position gibt es nicht." ab.
       → Issue #110, ADR 0146 */
    async abrechnungPositionAendern(
      abrechnungId: string,
      positionId: string,
      aenderung: Positionsaenderung,
    ): Promise<Abrechnung & { freigegebene_fassungen?: import("@/lib/vertrag").GetroffeneFassung[] }> {
      /* Seit ADR 0287 nennt die Antwort die freigegebenen Fassungen, die noch
         mit dem bisherigen Schluessel gerechnet sind (Issue #674). Sie gehen
         mit der neu geladenen Abrechnung an die Seite. */
      const a = await ruf<{ freigegebene_fassungen?: import("@/lib/vertrag").GetroffeneFassung[] }>(pfad(ZUGANG.positionSchluesselSetzen, { id: positionId }), {
        methode: "PATCH",
        koerper: aenderung,
      });
      /* Die Abrechnung neu laden, nicht rechnen. Bis zum 2026-10-04 kam hier
         `abrechnungRechnen` zurueck - ein Rechenbefund ohne `positionen`, und
         die Seite stuerzte nach jedem geaenderten Schluessel ab (oder meldete
         "laesst sich nicht rechnen", obwohl gespeichert war). Der Mock gab
         eine echte Abrechnung zurueck und verdeckte es. */
      const abrechnung = await this.abrechnungLaden(abrechnungId);
      return { ...abrechnung, freigegebene_fassungen: a.freigegebene_fassungen ?? [] };
    },

    /* Kein Server: der erreichte Schritt ist ein Notizzettel im Browser
       (ADR 0066). Geschrieben wird er hier, gelesen in alsAbrechnung. */
    async abrechnungLaufSetzen(abrechnungId: string, schritt: Laufschritt): Promise<Abrechnung> {
      schreibe(LAUFSCHRITT_SCHLUESSEL + abrechnungId, schritt);
      return this.abrechnungLaden(abrechnungId);
    },

    abrechnungPruefungLaden(abrechnungId: string): Promise<Pruefung> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<PruefungVomServer>(pfad(ZUGANG.pruefungLesen, { id, jahr })).then(alsPruefung);
    },

    abrechnungLueckeSetzen(abrechnungId: string, kostenart: string, bestaetigt: boolean): Promise<Pruefung> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<PruefungVomServer>(pfad(ZUGANG.pruefungBestaetigen, { id, jahr }), {
        methode: "PUT",
        koerper: { art: "luecke", schluessel: kostenart, bestaetigt },
      }).then(alsPruefung);
    },

    abrechnungMietverhaeltnisBestaetigen(
      abrechnungId: string,
      mietverhaeltnisId: string,
      bestaetigt: boolean,
    ): Promise<Pruefung> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<PruefungVomServer>(pfad(ZUGANG.pruefungBestaetigen, { id, jahr }), {
        methode: "PUT",
        koerper: { art: "mietverhaeltnis", schluessel: mietverhaeltnisId, bestaetigt },
      }).then(alsPruefung);
    },

    abrechnungVorauszahlungBehalten(abrechnungId: string, mietverhaeltnisId: string, behalten: boolean): Promise<Pruefung> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<PruefungVomServer>(pfad(ZUGANG.pruefungBestaetigen, { id, jahr }), {
        methode: "PUT",
        koerper: { art: "vorauszahlung_behalten", schluessel: mietverhaeltnisId, bestaetigt: behalten },
      }).then(alsPruefung);
    },

    async thermeWartungSetzen(mietverhaeltnisId: string, antwort: "mieter_selbst" | "vermieter_legt_um"): Promise<void> {
      await ruf(pfad(ZUGANG.thermeWartungSetzen, { id: mietverhaeltnisId }), {
        methode: "PUT",
        koerper: { wartung_eigene_therme: antwort },
      });
    },

    abrechnungZahlungenLaden(abrechnungId: string): Promise<Zahlungen> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<ZahlungenVomServer>(pfad(ZUGANG.zahlungenLesen, { id, jahr })).then(alsZahlungen);
    },

    abrechnungZahlungSetzen(
      abrechnungId: string,
      mietverhaeltnisId: string,
      aenderung: Zahlungsaenderung,
    ): Promise<Zahlungen> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<ZahlungenVomServer>(pfad(ZUGANG.zahlungSetzen, { id, jahr }), {
        methode: "PUT",
        koerper: aenderung.vollstaendig
          ? { mietverhaeltnis_id: mietverhaeltnisId, vollstaendig: true }
          : { mietverhaeltnis_id: mietverhaeltnisId, ist_cent: aenderung.ist_cent },
      }).then(alsZahlungen);
    },

    verbrauchsmengenLaden(objektId: string, jahr: number): Promise<Verbrauchsmengenansicht> {
      return ruf<Verbrauchsmengenansicht>(pfad(ZUGANG.verbrauchsmengenLesen, { id: objektId, jahr: String(jahr) }));
    },

    verbrauchsmengenSpeichern(objektId: string, jahr: number, eingaben: Verbrauchsmengeneingaben): Promise<Verbrauchsmengenansicht> {
      return ruf<Verbrauchsmengenansicht>(pfad(ZUGANG.verbrauchsmengenSchreiben, { id: objektId, jahr: String(jahr) }), {
        methode: "PUT",
        koerper: eingaben,
      });
    },

    vorwegabzugLaden(abrechnungId: string): Promise<Vorwegabzugsansicht> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<Vorwegabzugsansicht>(pfad(ZUGANG.vorwegabzugLesen, { id, jahr }));
    },

    vorwegabzugSchreiben(abrechnungId: string, zeilen: Vorwegabzugseingabe[]): Promise<Vorwegabzugsansicht> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<Vorwegabzugsansicht>(pfad(ZUGANG.vorwegabzugSchreiben, { id, jahr }), {
        methode: "PUT",
        koerper: { zeilen },
      });
    },

    /* Nur rechnen, nichts festhalten (ADR 0231, Issue #449). Bis zum
       2026-09-30 hielt diese Funktion nach jedem Oeffnen einen Entwurf fest
       (ADR 0054) - Anschauen schrieb also in die Datenbank. Jetzt haelt die
       erste Handlung fest, und nur an den Zahlen, die die Seite gezeigt hat:
       deren Abdruck steht in `stand` und geht mit jeder Handlung zurueck.
       Die Haken (`freigegeben`) nennt die Antwort selbst, aus einem
       gespeicherten Stand mit gleichem Ergebnis. */
    async schluesseldurchsichtBestaetigen(objektId: string, positionIds: string[]): Promise<void> {
      await ruf<unknown>(pfad(ZUGANG.schluesseldurchsichtBestaetigen, { id: objektId }), {
        methode: "POST",
        koerper: { position_ids: positionIds },
      });
    },

    async vorauszahlungStichtag(abrechnungId: string, antwort: import("@/lib/vertrag").Stichtagsantwort): Promise<void> {
      const { id, jahr } = zerlegt(abrechnungId);
      await ruf<unknown>(pfad(ZUGANG.vorauszahlungStichtag, { id, jahr }), { methode: "POST", koerper: antwort });
    },

    async bisherigerBetragBeantworten(
      abrechnungId: string, antwort: import("@/lib/vertrag").BisherigerBetragAntwort,
    ): Promise<import("@/lib/vertrag").BisherigerBetragBeantwortet> {
      const { id, jahr } = zerlegt(abrechnungId);
      return ruf<import("@/lib/vertrag").BisherigerBetragBeantwortet>(
        pfad(ZUGANG.bisherigerBetragBeantworten, { id, jahr }), { methode: "POST", koerper: antwort },
      );
    },

    async abrechnungRechnen(abrechnungId: string): Promise<Rechenbefund> {
      const { id, jahr } = zerlegt(abrechnungId);
      /* "Laesst sich nicht rechnen" kommt als Absage (409) mit den Gruenden
         als Befunden. Bis zum 2026-10-04 flog sie als Fehler durch: die Seite
         Abschluss ersetzte sich ganz durch "Abschluss nicht geladen", samt
         schon versendeter Fassungen, und Bestaetigen nannte keine Gruende.
         Jetzt wird sie zum Befund `ok: false` mit Saetzen. */
      let befund:
        | (Omit<Extract<Rechenbefund, { ok: true }>, "stand"> & { fingerabdruck: string })
        | Extract<Rechenbefund, { ok: false }>;
      try {
        befund = await ruf(pfad(ZUGANG.abrechnungRechnen, { id, jahr }));
      } catch (f: unknown) {
        if (!(f instanceof ApiFehler) || f.code !== "nicht_rechenbar") throw f;
        const roh = (f.daten as { gruende?: unknown } | undefined)?.gruende;
        const gruende = Array.isArray(roh)
          ? roh.map((g) => (typeof g === "string" ? g : serverhindernisText(g as Serverhindernis)))
          : [f.message];
        return { ok: false, gruende };
      }
      if (!befund.ok) {
        /* Auch ohne Absage: Befunde als Saetze, nie als Objekte. */
        return { ok: false, gruende: befund.gruende.map((g) => (typeof g === "string" ? g : serverhindernisText(g as Serverhindernis))) };
      }
      /* Immer `objekt:jahr` und der Abdruck der frisch gerechneten Zahlen,
         denn die zeigt die Seite. `festgehalten.fingerabdruck` gilt nur fuer
         Handlungen an einem schon freigegebenen Stand (geprueft, versendet),
         und die gibt es auf diesen Seiten nicht. */
      const { fingerabdruck, ...rest } = befund;
      return { ...rest, stand: { kennung: abrechnungId, fingerabdruck } };
    },

    /* Der Haken je Mietverhaeltnis, mit dem Abdruck der gezeigten Zahlen.
       Stimmen sie nicht mehr, antwortet der Server mit `stand_geaendert`
       (409) und setzt nichts; die Seite rechnet dann neu und laesst den
       Vermieter noch einmal entscheiden - nie von selbst wiederholen. */
    async abrechnungMietverhaeltnisFreigeben(
      abrechnungId: string,
      mietverhaeltnisId: string,
      freigegeben: boolean,
      stand: Handlungsstand,
    ): Promise<Rechenbefund> {
      await ruf<{ abrechnung_id: string }>(
        pfad(ZUGANG.ergebnisFreigeben, { id: stand.kennung, mietverhaeltnisId }),
        { methode: "PUT", koerper: { freigegeben, fingerabdruck: stand.fingerabdruck } },
      );
      return this.abrechnungRechnen(abrechnungId);
    },

    /* Seit dem 2026-09-13 am Server (ADR 0095). Seit ADR 0231 mit
       `objekt:jahr`: gelesen wird auch ohne gespeicherten Stand, dann als
       "nicht bestaetigt". Vorher brauchte es den festgehaltenen Stand, und
       wer ihn nicht hatte, bekam `nicht_gefunden`. */
    async abrechnungEinnahmenLaden(abrechnungId: string): Promise<Einnahmen> {
      zerlegt(abrechnungId);
      return ruf<Einnahmen>(pfad(ZUGANG.einnahmenLesen, { id: abrechnungId }));
    },

    async abrechnungEinnahmenBestaetigen(abrechnungId: string, bestaetigt: boolean, stand: Handlungsstand): Promise<Einnahmen> {
      return ruf<Einnahmen>(pfad(ZUGANG.einnahmenBestaetigen, { id: stand.kennung }), {
        methode: "PUT",
        koerper: { bestaetigt, fingerabdruck: stand.fingerabdruck },
      });
    },

    /* Seit #557, #558 und #560 am Server (ADR 0246). Die Kennung ist wie
       beim Rechnen `objekt:jahr` oder ein Stand. */
    async abrechnungsfassungenLaden(abrechnungId: string): Promise<Ausgangsliste> {
      return ruf<Ausgangsliste>(pfad(ZUGANG.abrechnungsdokumenteLesen, { id: abrechnungId }));
    },

    /* Mit dem Abdruck der gezeigten Zahlen, wie jede Handlung im Lauf
       (ADR 0231). Stimmen sie nicht mehr, kommt `stand_geaendert`. */
    async abrechnungsdokumentErzeugen(mietverhaeltnisId: string, stand: Handlungsstand): Promise<Ausgangsentwurf> {
      return ruf<Ausgangsentwurf>(pfad(ZUGANG.abrechnungsdokumentErzeugen, { id: stand.kennung, mietverhaeltnisId }), {
        methode: "POST",
        koerper: { fingerabdruck: stand.fingerabdruck },
      });
    },

    async ausgangsfassungLaden(fassungId: string): Promise<Fassungsdatei> {
      return holeDatei(pfad(ZUGANG.ausgangsfassungLaden, { id: fassungId }));
    },
    async datenHerunterladen(): Promise<Fassungsdatei> {
      return holeDatei(pfad(ZUGANG.datenHerunterladen));
    },

    /* Die Pruefsumme ist die der Datei, die am Bildschirm stand. Stimmt sie
       nicht mit der abgelegten, setzt der Server nichts (Regel 8). */
    async ausgangsfassungFreigeben(fassungId: string, pruefsumme: string): Promise<Fassungsfreigabe> {
      return ruf<Fassungsfreigabe>(pfad(ZUGANG.ausgangsfassungFreigeben, { id: fassungId }), {
        methode: "POST",
        koerper: { pruefsumme },
      });
    },

    async ausgangsfassungVersendet(fassungId: string, versand: Versandeingabe): Promise<Ausgangsfassung> {
      const a = await ruf<{ fassung: Ausgangsfassung }>(pfad(ZUGANG.ausgangsfassungVersendet, { id: fassungId }), {
        methode: "POST",
        koerper: versand,
      });
      return a.fassung;
    },

    async anschriftNachAuszugSetzen(mietverhaeltnisId: string, anschrift: string | null): Promise<string | null> {
      const a = await ruf<{ anschrift: string | null }>(pfad(ZUGANG.anschriftNachAuszugSetzen, { id: mietverhaeltnisId }), {
        methode: "PUT",
        koerper: { anschrift },
      });
      return a.anschrift;
    },

    async anschriftNachAuszugWohnung(mietverhaeltnisId: string, an: boolean): Promise<AnschriftNachAuszug> {
      return ruf<AnschriftNachAuszug>(pfad(ZUGANG.anschriftNachAuszugSetzen, { id: mietverhaeltnisId }), {
        methode: "PUT",
        koerper: { an_wohnungsanschrift: an },
      });
    },

    /* Seit dem 2026-09-15 am Server (ADR 0109). Ein Zugang fuer die ganze
       Uebersicht: die Seite je Haus filtert aus derselben Antwort, statt ein
       zweites Mal zu rufen - bei einem Kleinvermieter sind das fuenf Haeuser,
       keine fuenfhundert. */
    async finanzenLaden(jahr: number): Promise<Finanzuebersicht> {
      return ruf<Finanzuebersicht>(pfad(ZUGANG.finanzenLesen, { jahr }));
    },

    async mieteingaengeLesen() {
      return ruf<import("@/lib/vertrag").Mieteingaenge>(pfad(ZUGANG.mieteingaengeLesen));
    },
    async mieteingaengeSetzen(eingabe: import("@/lib/vertrag").Mieteingangseingabe) {
      return ruf<import("@/lib/vertrag").Mieteingaenge>(pfad(ZUGANG.mieteingaengeSetzen), { methode: "PUT", koerper: eingabe });
    },

    async mieteBestaetigen(objektId: string, jahr: number, eingabe: import("@/lib/vertrag").Mietbestaetigungseingabe): Promise<Finanzuebersicht> {
      return ruf<Finanzuebersicht>(pfad(ZUGANG.mieteBestaetigen, { id: objektId, jahr }), { methode: "PUT", koerper: eingabe });
    },

    async finanzierungSpeichern(objektId: string, eingabe: Finanzierungseingabe): Promise<Finanzierung> {
      const a = await ruf<{ finanzierung: Finanzierung }>(
        pfad(ZUGANG.finanzierungSchreiben, { id: objektId }),
        { methode: "PUT", koerper: eingabe },
      );
      return a.finanzierung;
    },

    /* Bewertung vor dem Kauf (ADR 0349), seit dem 2026-10-13 am Server. */
    async kaufbewertungenLaden(): Promise<Kaufbewertungseintrag[]> {
      const a = await ruf<{ kaufbewertungen: Kaufbewertungseintrag[] }>(pfad(ZUGANG.kaufbewertungenLesen));
      return a.kaufbewertungen;
    },

    async kaufbewertungLaden(id: string): Promise<Kaufbewertung> {
      const a = await ruf<{ kaufbewertung: Kaufbewertung }>(pfad(ZUGANG.kaufbewertungLesen, { id }));
      return a.kaufbewertung;
    },

    async kaufbewertungAnlegen(rumpf: Kaufbewertungsrumpf): Promise<Kaufbewertung> {
      const a = await ruf<{ kaufbewertung: Kaufbewertung }>(pfad(ZUGANG.kaufbewertungAnlegen), {
        methode: "POST",
        koerper: rumpf,
      });
      return a.kaufbewertung;
    },

    async kaufbewertungAendern(id: string, rumpf: Kaufbewertungsrumpf): Promise<Kaufbewertung> {
      const a = await ruf<{ kaufbewertung: Kaufbewertung }>(pfad(ZUGANG.kaufbewertungAendern, { id }), {
        methode: "PUT",
        koerper: rumpf,
      });
      return a.kaufbewertung;
    },

    async kaufbewertungEntfernen(id: string): Promise<void> {
      await ruf<unknown>(pfad(ZUGANG.kaufbewertungEntfernen, { id }), { methode: "DELETE" });
    },

    async kaufbewertungRechnen(eingaben: Kaufbewertungseingabe): Promise<Kaufbewertungsergebnis> {
      const a = await ruf<{ ergebnis: Kaufbewertungsergebnis }>(pfad(ZUGANG.kaufbewertungRechnen), {
        methode: "POST",
        koerper: { eingaben },
      });
      return a.ergebnis;
    },

    bankverbindungenAuflisten(): Promise<Bankverbindung[]> {
      return ruf<Bankverbindung[]>("/bankverbindungen");
    },

    einstellungenLaden(): Promise<Einstellungen> {
      return ruf<Einstellungen>("/einstellungen");
    },

    einstellungenSpeichern(aenderung: Partial<Einstellungen>): Promise<Einstellungen> {
      return ruf<Einstellungen>("/einstellungen", { methode: "PATCH", koerper: aenderung });
    },
  };
}
