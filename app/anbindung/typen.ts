/* ===========================================================================
   Datentypen der Einrichtung.

   Die Feldnamen folgen absichtlich den Spaltennamen aus
   supabase/migrations/. Wo ein Feld dort noch keine
   Spalte hat, steht es unter "NEU:" - diese Felder brauchen eine Migration und
   sind in lib/vertrag.ts aufgefuehrt.

   Geldbetraege sind ganzzahlige Cent. Nie Fliesskomma. Das ist Regel 1 des
   Backends (ADR 0004) und gilt hier genauso, damit beim Umschalten auf echte
   Endpoints nichts umgerechnet werden muss.
   =========================================================================== */

import type { Dokumentart, Fundstelle, Mieterrolle, Mieterzeile } from "@/lib/vertrag";

export type Kennung = string; // uuid

/* --- Konto ---------------------------------------------------------------- */

export type KontoAnlegenAnfrage = {
  email: string;
  passwort: string;
  agb_akzeptiert: boolean;
  datenschutz_akzeptiert: boolean;
};

export type Sitzung = {
  benutzer_id: Kennung;
  email: string;
  token: string;
  gueltig_bis: string; // ISO 8601
};

/* --- Profil ---------------------------------------------------------------
   Bestand in der Tabelle `profil`: id, anzeigename, ist_unternehmer, erstellt_am.
   Alles Weitere existiert dort noch nicht. */

export type Rechtsform = "privatperson" | "gesellschaft";

/* Gesellschaftsformen, die einem Kleinvermieter begegnen. Die Unterscheidung
   traegt zwei Dinge, die sonst geraten werden muessten:

   1. Ob es eine Registernummer gibt. GmbH, UG und AG sind eingetragen, die
      eGbR seit dem MoPeG freiwillig; die einfache GbR und eine WEG haben
      keinen Registereintrag.
   2. Ob `profil.ist_unternehmer` gesetzt wird. Eine Kapitalgesellschaft ist
      Formkaufmann, eine WEG ist es nicht. "Gesellschaft" allein reicht als
      Grundlage nicht - siehe lib/vertrag.ts. */
/* Erbengemeinschaft und GmbH & Co. KG sind am 2026-09-07 dazugekommen.
   Beide sind beim selbstverwaltenden Vermieter haeufig und waren vorher nur
   ueber "sonstige" erreichbar: ein geerbtes Mehrfamilienhaus unter
   Geschwistern ist keine GbR, und die GmbH & Co. KG ist die uebliche Form
   der Immobilienhaltung. */
export type Gesellschaftsform =
  | "gbr"
  | "egbr"
  | "erbengemeinschaft"
  | "gmbh"
  | "gmbh_co_kg"
  | "ug"
  | "ag"
  | "weg"
  | "sonstige";

export type Gesellschaft = {
  /* Der Name, unter dem die Abrechnung hinausgeht. Bei einer Gesellschaft
     ist das nicht der Name der anmeldenden Person. */
  name: string;
  form: Gesellschaftsform;
  /* Nur bei eingetragenen Formen. Sonst null. */
  registernummer: string | null;
};

export type Anschrift = {
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
};

/* Wohin der Mieter eine Nachzahlung ueberweist (ADR 0243, Issue #549).
   Im Profil als Standard, am Objekt abweichend. Im Code "Zahlungskonto",
   damit es nicht mit den Bankverbindungen fuer Umsaetze verwechselt wird
   (ADR 0061, ADR 0145). */
export type Zahlungskonto = import("@/lib/vertrag").Zahlungskonto;

/* Die Abrechnung an den Mieter als PDF, in Fassungen (ADR 0246, Issue #559).
   Erzeugt wird ein Entwurf ohne Nummer; die Freigabe mit der Pruefsumme der
   gesehenen Datei macht ihn zur Fassung. Korrigiert wird ueber einen neuen
   Entwurf, der die vorige Fassung abloest. Die Typen sind die des Servers. */
export type Ausgangsfassung = import("@/lib/vertrag").Ausgangsfassung;
export type Ausgangsentwurf = import("@/lib/vertrag").Ausgangsentwurf;
export type Ausgangsreihe = import("@/lib/vertrag").Ausgangsreihe;
export type Ausgangsliste = import("@/lib/vertrag").Ausgangsliste;
export type Fassungsfreigabe = import("@/lib/vertrag").Fassungsfreigabe;
export type Versandeingabe = import("@/lib/vertrag").Versandeingabe;
export type Versandweg = import("@/lib/vertrag").Versandweg;
/* Die Datei einer Fassung, wie sie vom Server kommt; der Name aus der Antwort. */
export type Fassungsdatei = { datei: Blob; dateiname: string };

export type Profil = {
  id: Kennung;
  anzeigename: string;          // vorhanden
  ist_unternehmer: boolean;     // vorhanden, abgeleitet aus rechtsform
  vorname: string;              // NEU
  nachname: string;             // NEU
  telefon: string | null;       // NEU
  /* Eine zweite Adresse neben der des Kontos, ueber die die Verwaltung laufen
     kann - Hausverwaltung, Angehoerige, Steuerberater. Freiwillig. NEU. */
  email_weitere: string | null; // NEU
  rechtsform: Rechtsform;       // NEU
  /* Nur gefuellt, wenn rechtsform === "gesellschaft". NEU. */
  gesellschaft: Gesellschaft | null;
  rechnungsadresse: Anschrift;  // NEU
  /* Das Standardkonto fuer Zahlungen der Mieter (ADR 0243). Geschrieben ueber
     `profilZahlungskontoSetzen`, nicht mit dem Profil. Freiwillig fuer den
     Nachbau. */
  zahlungskonto?: Zahlungskonto | null;
  /* Das Standardkonto laeuft auf einen anderen Namen als den Absender
     (#1196), vom Server. Freiwillig fuer den Nachbau. */
  kontoinhaber_weicht_ab?: import("@/lib/vertrag").Kontoinhaberabweichung | null;
};

/* Welche Formen einen Registereintrag fuehren, und wie er heisst.
   Eine Form, die hier fehlt, bekommt kein Feld angeboten.

   "sonstige" steht hier bewusst mit drin: bei einer Form, die die Software
   nicht kennt, kann sie auch nicht wissen, ob es einen Eintrag gibt. Das Feld
   anzubieten und leer lassen zu duerfen ist ehrlicher, als es zu verschweigen.
   Eine Erbengemeinschaft fuehrt kein Register - sie fehlt hier richtigerweise. */
export const REGISTER_JE_FORM: Partial<Record<Gesellschaftsform, string>> = {
  egbr: "Gesellschaftsregister, z. B. GsR 1234",
  gmbh: "Handelsregister, z. B. HRB 12345",
  gmbh_co_kg: "Handelsregister, z. B. HRA 12345",
  ug: "Handelsregister, z. B. HRB 12345",
  ag: "Handelsregister, z. B. HRB 12345",
  sonstige: "Register, falls Ihre Form eines führt",
};

/* Formkaufleute. Fuer sie wird profil.ist_unternehmer gesetzt. Eine WEG und
   eine rein wohnwirtschaftlich vermietende GbR sind es nicht: die Vermietung
   von Wohnraum ist nach § 4 Nr. 12a UStG umsatzsteuerfrei. Die GmbH & Co. KG
   ist eine Handelsgesellschaft und gehoert dazu; die Erbengemeinschaft nicht. */
export const FORMKAUFLEUTE: Gesellschaftsform[] = ["gmbh", "gmbh_co_kg", "ug", "ag"];

export type ProfilSpeichernAnfrage = Omit<Profil, "id" | "anzeigename" | "ist_unternehmer" | "zahlungskonto">;

/* --- Belege ---------------------------------------------------------------
   Der Bucket `belege` erlaubt 25 MiB und die unten genannten Typen. Der
   Dateipfad ist im Backend fest als {benutzer_id}/{objekt_id}/{beleg_id}.{ext}
   vorgegeben - ein Beleg braucht also ein Objekt. In Schritt 2 gibt es noch
   keins, deshalb ist der Upload dort ein Entwurf ohne Objektbezug. */

export const ERLAUBTE_TYPEN = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/tiff",
  "application/pdf",
  "application/xml",
  "text/xml",
] as const;

export const HOECHSTGROESSE_BYTES = 26_214_400; // 25 MiB, wie im Bucket

/* Beschriftungen fuer die Oberflaeche, aus ERLAUBTE_TYPEN und
   HOECHSTGROESSE_BYTES abgeleitet und nicht daneben gepflegt: sonst steht
   irgendwann ein Hinweistext auf dem Bildschirm, den der Bucket nicht deckt.
   Beide Quellwerte stammen aus Migration 0011 des Backends. */
const KURZFORM_JE_TYP: Record<string, string> = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WEBP",
  "image/heic": "HEIC",
  "image/heif": "HEIC",
  "image/tiff": "TIFF",
  "application/pdf": "PDF",
  "application/xml": "XML",
  "text/xml": "XML",
};

/* Reihenfolge: haeufigste zuerst, damit der Hinweis vorne das Wichtige nennt. */
const REIHENFOLGE = ["PDF", "JPG", "PNG", "WEBP", "HEIC", "TIFF", "XML"];

export const ERLAUBTE_FORMATE: string[] = [
  ...new Set(ERLAUBTE_TYPEN.map((t) => KURZFORM_JE_TYP[t])),
].sort((a, b) => REIHENFOLGE.indexOf(a) - REIHENFOLGE.indexOf(b));

/* Fuer das accept-Attribut. Medientypen statt Endungen, damit die Liste
   dieselbe ist, gegen die der Bucket prueft. */
export const ACCEPT_ATTRIBUT = ERLAUBTE_TYPEN.join(",");

/* Die Groessengrenze steht bewusst NICHT mehr im UI: sie ist eine technische
   Grenze, keine Handlungsanweisung, und wer sie reisst, erfaehrt es im
   Moment des Uploads mit einem Satz. Entscheidung des Projektinhabers vom
   2026-09-07. HOECHSTGROESSE_BYTES gilt weiter und wird geprueft. */

/* --- Beleg und Kostenposition ----------------------------------------------
   Form: beleg (0001:291-315) und kostenposition (0001:317-348), Betraege je
   Einheit aus kostenposition_einheit (0008). Eine Rechnung traegt mehrere
   Kostenpositionen - Wasser, Entwaesserung und Grundgebuehr auf einer
   Stadtwerke-Rechnung (Schema-README, Grundregel 3). Der Leistungszeitraum
   steht an der Position, nicht an der Rechnung (Grundregel 4).

   Ein hochgeladenes Dokument ist ein Beleg mit Datei und ohne Kopfdaten;
   die Erfassung fuellt sie nach. Eine Tabelle, wie im Schema. */

/* Der Platz eines Belegs im Ablauf, wortgleich mit `Belegstatus` in
   lib/vertrag.ts. Der Server leitet ihn ab und speichert ihn nicht; die
   Oberflaeche uebernimmt ihn und leitet nichts nach.

   Bis zum 2026-09-11 standen hier vier andere Woerter (hochgeladen,
   wird_gelesen, gelesen, fehlgeschlagen): ein Fortschritt des Hochladens,
   kein Platz im Ablauf. Genau eines davon hatten beide Listen gemeinsam, und
   es fiel nicht auf, weil keine Seite auf den Wert verzweigt. Issue #38.

   Dass beide Listen dieselben bleiben, haelt kein Typ hier - lib/ importiert
   nichts aus app/. Das gehoert als Test nach tests/, wo beides importiert
   werden darf (Vorbild: lib/beleg/weiche.ts). */
export type Belegstatus =
  | "abgelegt"          // abgelegt, noch nicht gelesen (ADR 0079)
  | "im_eingang"        // gelesen, aber keinem Haus zugeordnet
  | "nicht_lesbar"      // das Lesen ist gescheitert
  | "zuordnung_pruefen" // gelesen, aber ohne verwertbaren Vorschlag
  | "gelesen"
  | "geprueft";         // vom Vermieter bestaetigt
/* Die drei Zustaende einer Kostenart. Kommt aus `lib/katalog.ts` und steht
   hier nicht noch einmal: dieselbe Datei traegt den Katalog, und ein zweites
   Mal aufgeschrieben waere das der Anfang desselben Auseinanderlaufens.
   -> ADR 0183 */
export type { Umlagefaehigkeit } from "@/lib/katalog";
/* Der volle Schluessel einer Position, mit 'nicht_umlagefaehig' wie im Enum. */
export type Positionsschluessel = Umlageschluessel | "nicht_umlagefaehig";
/* Antwort auf eine Kostenart mit klaerung_erforderlich. Seit ADR 0317 mit
   Gegenstueck im Schema: `kostenposition.klaerung_antwort` (Migration 0100),
   im Vertrag `Klaerungsantwort`. Leer heisst hier: nicht beantwortet; an der
   Grenze wird daraus null (http.ts). */
export type Klaerungsantwort = "" | import("@/lib/vertrag").Klaerungsantwort;

/* -> kostenart. **Hier stand bis zum 2026-09-23 der Katalog ein drittes Mal.**

   Er steht an zwei Orten, und das ist gewollt: die Migrationen legen ihn in
   der Datenbank an (ADR 0015), `lib/katalog.ts` spiegelt ihn fuer den Code.
   `tests/katalog.test.ts` haelt die beiden seit dem 2026-09-21 Feld fuer Feld
   gegeneinander. Der dritte Ort hier war von dieser Pruefung nicht erfasst,
   und er ist stehengeblieben: als ADR 0151 die Kabelposition auf Rueckfrage
   gesetzt hat, stand sie hier weiter auf "ja" -- die Oberflaeche hat zu einer
   Umlage aufgefordert, die es seit dem 1. Juli 2024 nicht mehr gibt. Insgesamt
   wichen 15 Felder in 12 Positionen ab.

   Deshalb liest die Oberflaeche jetzt `lib/katalog.ts` unmittelbar. Das ist
   kein Bruch von ADR 0045: `scripts/pruefe-harte-regeln.mjs` nennt
   `lib/katalog.ts` ausdruecklich als eine der drei Dateien, die die
   Oberflaeche kennen darf, und `app/erfassung.tsx` importiert sie seit jeher
   so. Die Datei hat keine eigenen Importe, keinen Datenbankzugang und keinen
   Schluessel; sie ist eine Liste.

   Der Preis ist die Schreibweise: `lib/katalog.ts` traegt camelCase
   (`betrkvZiffer`, `standardSchluessel`) und nicht die Spaltennamen. Das ist
   dieselbe Ausnahme wie bei `Doppelverdacht` weiter unten -- was unveraendert
   aus dem Vertrag kommt, wird nicht abgeschrieben, und dann traegt es auch
   dessen Schreibweise. Der Nutzer sieht Bezeichnungen, nie Codes.
   -> ADR 0183 */
export type { Kostenart } from "@/lib/katalog";
/* Eingefuehrt und weitergereicht in zwei Schritten: `belegOffen` weiter unten
   ruft `kostenart` selbst auf, und ein blosses `export ... from` bindet den
   Namen in dieser Datei nicht. */
import { KATALOG, kostenart } from "@/lib/katalog";
export { KATALOG, kostenart };

export type Kostenpositionseingabe = {
  kostenart_code: string;                    // -> kostenposition.kostenart_id ueber kostenart.code
  betrag_cent: number;                       // -> kostenposition.betrag_cent; bei externe_abrechnung Summe je Einheit
  leistungszeitraum_von: string;             // -> leistungszeitraum_von
  leistungszeitraum_bis: string;             // -> leistungszeitraum_bis; Einzeltag = gleich von
  umlageschluessel: Positionsschluessel | null; // null = noch nicht gewaehlt. Bewusst nicht vorbelegt (modell.ts:132)
  einheit_id: Kennung | null;                // -> einheit_id, bei direktzuordnung
  /* Bei direktzuordnung an mehrere Einheiten, statt `einheit_id`: der Anteil
     je Einheit als ganze Zahl ab 0 (ADR 0357, #864), etwa die Zahl der
     Rauchwarnmelder. Der Server verteilt im Verhaeltnis; die Seite rechnet
     nicht. Freiwillig: ohne das Feld geht es wie bisher mit `einheit_id`.
     Vorbelegt wird es aus `Schluesselvorlage.anteile`. */
  anteile_je_einheit?: Record<Kennung, number>;
  /* Neben den Anteilen: was gezaehlt wird, im Plural, etwa „Rauchwarnmelder“
     (ADR 0510, #1763). Dann heisst die Verteilung „Nach Anzahl“. Freiwillig. */
  anteile_bezeichnung?: string | null;
  /* Die Einheiten, die bei dieser Position nicht mitzaehlen (ADR 0510,
     #1763), etwa die selbst genutzte Werkstatt beim Muell. Nur bei einem
     Schluessel nach Flaeche, Wohnungen, Anteilen, Verbrauch oder Personen.
     Freiwillig: leer oder ohne das Feld zaehlen alle. */
  ohne_einheiten?: Kennung[];
  klaerung_antwort: Klaerungsantwort;
  betraege_je_einheit: Record<Kennung, number>; // -> kostenposition_einheit, bei externe_abrechnung
  /* Betraege des Messdienstes je Einheit **und Nutzungszeitraum**, wenn in
     einer Einheit der Mieter gewechselt hat und der Messdienst je Mieter
     ausweist (ADR 0291, Issue #668). Daneben, nicht statt der Zuordnung je
     Einheit: dort stuende eine Einheit nur einmal. Die Einheit eines
     Eintrags hier steht nicht zugleich in `betraege_je_einheit`. */
  betraege_je_zeitraum?: { einheit_id: Kennung; betrag_cent: number; nutzung_von: string; nutzung_bis: string; bezeichnung?: string | null }[];
  /* Die Bezeichnung der Zeile auf der Messdienstabrechnung je Einheit aus
     `betraege_je_einheit` („5-DG rechts“). Daraus entsteht beim Bestaetigen
     die Nummer des Messdienstes an der Wohnung (ADR 0340, Punkt 2; #927). */
  bezeichnungen?: Record<Kennung, string>;
  /* Der Betrag vom Blatt, wenn die Vorbelegung ihn umgerechnet hat (Netto-
     Zeilen auf den Rechnungsbetrag, ADR 0358). Nur durchreichen, nie damit
     rechnen: der Server ordnet ueber ihn die Zeile der gelesenen zu, fuer die
     Pruefung gegen die Zwischensumme des Blattes. */
  betrag_gelesen_cent?: number | null;
  /* Die Lohnkosten der Zeile in Cent, wie die Rechnung sie nennt (ADR 0379).
     Null: keine. Der Server liefert sie an bestaetigten Zeilen mit. */
  lohnkosten_cent?: number | null;
};
export type Kostenposition = Kostenpositionseingabe & { id: Kennung; beleg_id: Kennung };

/* Ein vorhandener Beleg, der wie derselbe aussieht (ADR 0130, Issue #191).
   Der Typ kommt aus dem Vertrag und wird nicht gespiegelt: er ist das
   unveraenderte Ergebnis einer reinen Regel und traegt deshalb camelCase. */
import type { Doppelverdacht, Einnahmenluecke } from "@/lib/vertrag";
export type { Doppelverdacht, Verdachtsgrund } from "@/lib/vertrag";
/* Die Zeilenluecke aus Issue #137: die erfassten Zeilen ergeben weniger als
   der Rechnungsbetrag. Wie `Doppelverdacht` ein **Hinweis, keine Sperre** --
   der Beleg ist bestaetigt, wenn sie ankommt. `null` ist der Normalfall.
   Weitergereicht und nicht abgeschrieben, aus demselben Grund wie oben. */
export type { Zeilenluecke } from "@/lib/vertrag";
/* Die Antworten auf die Buendel der Abrechnung, je in einer Anfrage, ganz
   oder gar nicht (ADR 0374, #976). */
export type {
  Hindernisbuendel,
  Zahlungsmonatsantworten,
  BelegzahlungenGesetzt,
  SchluesselJeKostenart,
  SchluesselJeKostenartGesetzt,
  Vorauszahlungsantworten,
  VorauszahlungenEingetragen,
  /* Fehlende Wohnflaechen und Miteigentumsanteile als Liste (ADR 0374, #976). */
  FlaechenUndAnteile,
  FlaechenUndAnteileGesetzt,
  /* Die Antworten auf die abweichende Wohnflaeche (ADR 0385, #1163). */
  Flaechenabweichungsantworten,
  FlaechenabweichungenBeantwortet,
} from "@/lib/vertrag";
export type { Flaechenabweichungseinheit } from "@/lib/wohnflaeche";
/* Die zwei Pruefwerte einer Rechnung (ADR 0319, Issue #789): die
   umlagefaehigen Zeilen gegen die Zwischensumme vom Blatt, alle Zeilen gegen
   den Rechnungsbetrag. Gerechnet am Server, weitergereicht wie oben. */
export type { Summenpruefung, Summenpruefungen } from "@/lib/vertrag";

/* Was beim Speichern eines Belegs herauskommt.
 *
 * Bis zum 2026-09-21 war es nur der Beleg. Der Server meldet beim Bestaetigen
 * seit ADR 0130 zusaetzlich, ob zu diesem Haus schon ein Beleg liegt, der wie
 * dieselbe Rechnung aussieht - und die Anbindung warf den Befund weg, weil
 * die Antwort als `{ beleg_id: string }` typisiert war. Der Hinweis war da
 * und unsichtbar. Issue #191.
 *
 * `doppelverdacht` ist **ein Hinweis, keine Sperre**: der Beleg ist
 * gespeichert, wenn diese Liste ankommt. Leer ist der Normalfall; ohne
 * Bestaetigung (`vom_nutzer_geprueft` falsch) ist sie immer leer, denn
 * geprueft wird beim Bestaetigen. */
export type BelegGespeichert = {
  beleg: Beleg;
  doppelverdacht: Doppelverdacht[];
  /* Was an den Zeilen fehlt, gemessen am Rechnungsbetrag (Issue #137, #789).
     Wie der Verdacht ein Hinweis nach dem Bestaetigen, keine Sperre. Null oder
     fehlend: keine Luecke. */
  zeilenluecke?: import("@/lib/vertrag").Zeilenluecke | null;
  /* Der zweite Pruefwert (ADR 0319): die Zeilen, die nicht auf „nicht
     umlagefaehig“ stehen, gegen die Zwischensumme der umlegbaren Abschnitte
     laut Blatt. Steht auch da, wenn er aufgeht (`differenzCent` 0). Null oder
     fehlend: das Blatt kennt keine solche Zwischensumme. */
  zwischensummenpruefung?: import("@/lib/vertrag").Summenpruefung | null;
  /* Speichern an einer schon uebernommenen Rechnung (ADR 0359): die
     freigegebenen Fassungen, in denen eine Kostenzeile der Rechnung stand. Ein
     Hinweis nach dem Speichern, keine Sperre (ADR 0287). Fehlend oder leer:
     keine. */
  freigegebene_fassungen?: import("@/lib/vertrag").GetroffeneFassung[];
  /* Ebenda: `kopf`, wenn nur Rechnungsnummer, Lieferant oder Notiz geschrieben
     sind, `neu_uebernommen`, wenn zurueckgenommen und neu uebernommen ist.
     Fehlt bei der ersten Uebernahme. */
  aenderung?: "kopf" | "neu_uebernommen";
  /* Neben `aenderung: "kopf"`: es war nichts zu schreiben (#1195). */
  unveraendert?: true;
  /* Die Lohnkosten der Rechnung gleichen ihrer Umsatzsteuer (#1193,
     `lohnkosten_wie_umsatzsteuer`): ein Hinweis „prüfen“ am Feld, gespeichert
     ist trotzdem. */
  lohnkosten_hinweis?: import("@/lib/meldungen").Mangel;
};

export type Belegeingabe = {
  objekt_id: Kennung | null;                 // Spalte not null; null nur bei einer Datei ohne Rechnung
  lieferant: string;
  rechnungsnummer: string | null;
  rechnungsdatum: string | null;
  zahlungsdatum: string | null;              // freiwillig, auch beim Abflussprinzip (ADR 0253)
  /* "bezahlt im Abrechnungsjahr ..." (ADR 0253, Issue #582). Freiwillig im
     Typ, weil nicht jeder Aufrufer ihn kennt; fehlt er, bleibt der
     gespeicherte. */
  bezahlt_im_jahr?: number | null;
  /* "bezahlt im ..." als Monat JJJJ-MM (ADR 0355, Issue #1034). Freiwillig
     wie das Jahr; fehlt er, bleibt der gespeicherte. Ein Monat ohne Jahr
     leert beim Server das Jahr. */
  bezahlt_im_monat?: string | null;
  bruttobetrag_cent: number | null;          // Spalte not null; bis zur Erfassung offen
  notiz: string | null;
  vom_nutzer_geprueft: boolean;              // die Haftungsgrenze des Produkts (Schema-README)
  positionen: Kostenpositionseingabe[];
  /* Nur beim Bestaetigen eines Belegs aus dem Eingang und nur fuer die
     Messung (Migration 0103, Issue #794): stand `objekt_id` beim Oeffnen
     schon im Feld und blieb so (true), oder hat der Vermieter es selbst
     gesetzt (false)? Fehlt es, gilt es als nicht gemeldet. Geht nicht in den
     Entwurf. */
  objekt_vorbelegt?: boolean | null;
  /* Die Lohnkosten der ganzen Rechnung (#1193). Fehlt es, bleiben die
     Lohnkosten je Position, wie sie geschickt sind; 0 leert sie alle; ein
     Betrag verteilt der Server auf die Positionen. Nicht am Beleg. */
  lohnkosten_rechnung_cent?: number | null;
  /* Die Lohnkosten nach § 35a, wie der Messdienst sie ausweist (#1172), ganz
     mit `quellen`. Fehlt es, entsteht beim ersten Uebernehmen keine, beim
     Neuuebernehmen bleiben die gespeicherten; eine leere Liste entfernt sie. */
  lohnkosten_messdienst?: import("@/lib/vertrag").LohnkostenDesMessdienstesEntwurf[];
};

export type Beleg = Omit<Belegeingabe, "positionen" | "lohnkosten_rechnung_cent" | "lohnkosten_messdienst"> & {
  /* Eine eigene Abrechnung, die der Vermieter ins Archiv gelegt hat, weil sie
     zu keinem seiner Objekte gehoert (ADR 0391, #942). Sie wartet auf nichts
     und zaehlt nicht als offen. */
  abrechnung_im_archiv?: boolean;
  /* Die juengste Lesung fuehrt das Blatt als Aufstellung mehrerer Rechnungen
     (ADR 0492, Punkt 10, #1403): dann ist das Rechnungsdatum keine Pflicht,
     auch nach dem Bestaetigen und in jeder Liste. Freiwillig, weil der
     Nachbau keine Aufstellung liest. */
  aufstellung?: boolean;
  /* Beim Mietverhaeltnis abgelegt (ADR 0480, Punkt 6, #1609), sonst null. */
  mietverhaeltnis_id?: string | null;
  /* Bei einer eigenen Abrechnung ohne `objekt_id`: das Objekt, zu dem die
     gelesene Anschrift sicher passt (ADR 0391, #918). Nur fuer die Gruppe in
     der Liste; zugeordnet ist damit nichts. Freiwillig, weil der Nachbau es
     nicht liefert. */
  erkanntes_objekt_id?: Kennung | null;
  /* Eine Rechnung, die von Hand ohne Datei erfasst ist (ADR 0383, #1153). Sie
     hat kein Blatt und wird nie gelesen. Der Server schickt es immer. */
  ohne_datei?: boolean;
  /* Die uebernommenen Lohnkosten des Messdienstes (#1172), nur an einer
     Messdienstabrechnung. */
  lohnkosten_messdienst?: import("@/lib/vertrag").LohnkostenDesMessdienstes[];
  id: Kennung;
  erstellt_am: string;
  /* Dieselbe Datei liegt schon im Konto (Issue #436, Migration 0065). Null
     ist der Normalfall. Freiwillig, weil der Nachbau es nicht baut. */
  dieselbe_datei?: import("@/lib/vertrag").DieselbeDatei | null;
  /* Fruehere Belege desselben Objekts, die wie dieser aussehen, schon beim
     Laden (ADR 0314, Issue #795). Nur am spaeteren; null ist der Normalfall. */
  doppelverdacht?: import("@/lib/vertrag").GebuendelterDoppelverdacht | null;
  /* Das gelesene Kassenzeichen eines Gebuehrenbescheids, nur zum Ansehen
     (ADR 0314). */
  kassenzeichen?: string | null;
  /* Summe der Kostenzeilen und Rest bis zum Gesamtbetrag, vom Server
     gerechnet (Issue #799, #965): die Oberflaeche addiert nicht. Null ohne
     Zeile, der Rest auch ohne Gesamtbetrag; an alten Daten kann er negativ
     sein. Freiwillig fuer den Nachbau. */
  summe_positionen_cent?: number | null;
  nicht_uebernommen_cent?: number | null;
  /* Wie das Blatt heisst - vom Server aus dem Gelesenen gebildet, bei jeder
     Abfrage neu (ADR 0113): "Mietvertrag – Grünleswiesen 21 – 1. OG". Seit
     dem 2026-09-20 zeigt die Oberflaeche diesen Namen und nicht mehr den
     rohen Dateinamen; `original_dateiname` bleibt daneben als Transportfeld
     und als Zeichen, dass eine Datei liegt. Entscheidung des Projektinhabers. */
  name: string;
  /* Die Datei, falls hochgeladen: -> datei_pfad, original_dateiname, ocr_konfidenz.
     Groesse und Typ sind Transportfelder des Uploads, der Server kennt sie
     nicht. Der Status kommt immer, auch ohne Datei. */
  original_dateiname: string | null;
  /* Ob `name` von Hand vergeben ist, und der Name nach der Regel daneben
     (ADR 0277, #651): als Vorschlag beim Umbenennen und fuer "Zuruecksetzen".
     Freiwillig wie am Server; der Server schickt beide immer. */
  name_von_hand?: boolean;
  name_nach_regel?: string;
  groesse_bytes: number | null;
  medientyp: string | null;
  status: Belegstatus;
  ocr_konfidenz: number | null;
  positionen: Kostenposition[];
  /* Seit ADR 0074 und 0078 vom Server: in welcher Station des gefuehrten
     Uploads die Datei abgelegt wurde (null = ausserhalb, etwa ueber die
     Belegseite), und ob die Zeile in die Rechnungsliste gehoert. Die Regel
     dahinter wohnt am Server (istKostenbeleg in lib/server/belege.ts) und
     wird hier nicht nachgebaut: sie an vier Stellen zu haben hiesse, sie an
     dreien falsch zu haben. */
  erklaerte_art: Uploadart | null;
  kostenbeleg: boolean;
  /* Ein Mietvertrag, der als frueherer Vertrag abgelegt ist (ADR 0213). Er
     bleibt ungeprueft und wirkt auf nichts; wer offene Vertraege zaehlt,
     nimmt ihn aus. Freiwillig, weil der Nachbau Belege auch selbst baut. */
  frueherer_vertrag?: boolean;
  /* Das Objekt, mit dem das Dokument hochgeladen wurde, wenn die Erkennung
     es nach dem Lesen einem anderen zugeordnet hat (ADR 0352); sonst null.
     Daran haengt der Hinweis mit „Zurück zu ‹Objekt›“ (`belegObjektZurueck`).
     Freiwillig fuer den Nachbau; der Server schickt es immer. */
  objekt_umgehaengt_von?: Kennung | null;
  /* Wie das Dokument uebernommen ist (ADR 0206): `ungeprueft` heisst ohne
     Pruefbildschirm, weil alles klar gelesen war, und noch nicht vom
     Vermieter bestaetigt. Der Server schickt es immer; freiwillig fuer den
     Nachbau. */
  /* Die Art, die der Vermieter nach dem Lesen bestaetigt hat, und die
     geltende: bestaetigt vor gelesen, gebildet am Server (ADR 0234). Mit der
     geltenden Art rechnet die Oberflaeche Station und Vorschlag; gemessen
     wird weiter an `dokumentart`. Freiwillig fuer den Nachbau. */
  bestaetigte_art?: Dokumentart | null;
  art_bestaetigt_am?: string | null;
  geltende_art?: Dokumentart | null;
  uebernahme?: "nicht_uebernommen" | "ungeprueft" | "geprueft";
  /* Wann die Software das Dokument ohne Pruefbildschirm uebernommen hat
     (ADR 0206), null wenn nicht. Seit ADR 0329 ist ein so uebernommener
     Mietvertrag trotzdem geprueft: der Vermerk sagt nur, wie er hereinkam.
     Die Karte zeigt daran "Wir haben alles Notwendige sicher gelesen" (ADR
     0333). Der Server schickt ihn (lib/server/belege.ts); freiwillig fuer den
     Nachbau. */
  automatisch_uebernommen_am?: string | null;
  /* Die Dateien, die an diesem Dokument haengen, in ihrer Reihenfolge (ADR
     0218). Leer bei einem Dokument aus einer Datei. Die Liste fuehrt nur
     Koepfe; wer eine angehaengte Datei entfernen oder abspalten will, findet
     sie hier. Freiwillig, weil der Nachbau Belege auch selbst baut. */
  seiten?: { id: Kennung; seite: number; anschluss_grund: string | null }[];
  /* Was die Einordnung (ADR 0073) aus dem Blatt gemacht hat, und der Grund,
     falls das Lesen scheiterte. Beides braucht der Pruefbildschirm (#40), um
     zu sagen, was er zeigt - und was nicht. */
  dokumentart: import("@/lib/vertrag").Dokumentart | null;
  lesefehler: string | null;
  /* Wann der Server das Lesen von selbst noch einmal versucht, solange er
     zwischen zwei Versuchen wartet; sonst null. Dann ist der Status
     `abgelegt` und `lesefehler` null (Issue #944, Punkt 6). */
  naechster_versuch?: string | null;
  /* Ob der Server das Blatt gerade liest oder den Stapel ohne Station noch
     zusammenfuegt (ADR 0362, #1035); sonst false. */
  liest_gerade?: boolean;
  /* Kostenzeilen dieser Rechnung, die schon im Messdienst stecken (ADR 0372,
     Punkt 6; ADR 0376; #1066), mit Satz und Antwort. Freiwillig fuer den
     Nachbau. */
  im_messdienst?: import("@/lib/vertrag").ImMessdienstAnDerRechnung[];
  /* Das geprueffte Abrechnungspaket eines Messdienstes, wenn dieses Dokument
     eines ist: Gesamtkosten je Kostenart gegen die Summen je Einheit
     (Proben), die Befunde, und der Vorschlag fuer die Heizungsart aus dem
     Brennstoff (ADR 0149). Der Server reicht die juengste Extraktion in
     `vorschlag` der Liste ungetypt durch; `paketAus()` typisiert sie anhand
     von `form`. Null fuer jedes andere Dokument. → Issue #267, ADR 0179 */
  paket: GeprueftesPaket | null;
  /* In welches Abrechnungsjahr die Rechnung faellt, nach der einen Regel aus
     ADR 0253, vom Server gebildet: die Vorbelegung fuer "bezahlt im
     Abrechnungsjahr ...", ohne dass die Oberflaeche rechnet. Null: nichts
     davon bekannt, dann fragt die Seite nach dem Jahr. Freiwillig fuer den
     Nachbau; der Server schickt es immer. */
  abflussjahr?: number | null;
  /* Der Monat der Zahlung, JJJJ-MM, und was die Frage "bezahlt im ..."
     braucht: ob sie gestellt wird, wohin der Beleg faellt (ausgeschrieben),
     die Monate zur Wahl mit ihrem Zeitraum, der Grenzmonat (ADR 0355). Vom
     Server gerechnet; beschrieben an `Zahlungsfrage` in lib/vertrag.ts.
     Freiwillig fuer den Nachbau; der Server schickt beides immer. */
  bezahlt_im_monat?: string | null;
  zahlungsfrage?: import("@/lib/vertrag").Zahlungsfrage;
  /* Wann der Entwurf zuletzt gespeichert wurde (ADR 0255). Daran haengt
     "angefangen"; den Inhalt holt `belegEntwurfLesen`. */
  entwurf_geaendert_am?: string | null;
  /* Grund- und Verbrauchsanteil, wie die Abrechnung sie nennt (#586). Eine
     Angabe vom Blatt, nichts gerechnet. */
  aufteilung_grund_verbrauch?: AufteilungGrundVerbrauch[];
  /* Zu welchem Haus ein Dokument ohne Objekt passt, schon in der Liste, bei
     jedem Laden neu gerechnet (Issue #794, ADR 0294). Nur an einem
     ungeprueften Dokument ohne Objekt, nicht an Mietvertrag, Mieterhoehung und
     eigener Abrechnung; sonst fehlen alle fuenf. Die Bedeutung steht am
     Server (`Beleg` in lib/vertrag.ts):
     - `objekt_fall`: sicher, nicht_sicher, mehrere, keines oder unbekannt.
       Nur bei `keines` passt das Dokument nachweislich zu keinem Haus (eine
       Anschrift ist gelesen); nur dann "Haus anlegen" anbieten. `unbekannt`:
       nichts zu sagen (keine Anschrift erkennbar, kein Objekt im Konto, oder
       die Lesungen waren nicht zu holen).
     - `vorschlag_objekt`: das erkannte Objekt, nur bei `sicher`. Vorbelegen
       nur dann; sonst nie, auch nicht bei nur einem Objekt im Konto.
     - `objekt_erkennung`, `passende_objekte`: wie beim Oeffnen der Rechnung.
     - `gelesene_anschrift`: was das Dokument als Anschrift seines Objekts
       nennt, lesbar ("Musterweg 12, 12345 Musterstadt"), oder null. Bei
       `keines` immer gesetzt: die Ueberschrift fuer "Haus anlegen". In das
       neue Haus wird daraus nichts uebernommen. */
  objekt_fall?: import("@/lib/vertrag").Objektfall;
  vorschlag_objekt?: import("@/lib/vertrag").Objektvorschlag | null;
  objekt_erkennung?: import("@/lib/vertrag").Erkennung | null;
  passende_objekte?: import("@/lib/vertrag").PassendesObjekt[];
  gelesene_anschrift?: string | null;
};

/* Entwurf und Vorbelegung einer Rechnung (ADR 0255, ADR 0261), aus dem
   Vertrag genommen: die Seite fuellt ihr Formular aus genau dieser Form, und
   eine zweite Fassung liefe auseinander. */
export type {
  AufteilungGrundVerbrauch,
  Belegentwurf,
  Belegvorbelegung,
  NichtUmlegenVorschlag,
  PositionEntwurf,
  Schluesselvorlage,
  VorbelegteZeile,
} from "@/lib/vertrag";
import type { AufteilungGrundVerbrauch } from "@/lib/vertrag";
export type BelegentwurfStand = Omit<import("@/lib/vertrag").BelegentwurfStand, "ok">;
/* Wie weit das Lesen je Station ist (ADR 0310, 0311): seit #819 liest der
   Server nach dem Abschicken selbst, und die Seite fragt nur den Stand ab. */
export type Uploadlesestand = Omit<import("@/lib/vertrag").Lesestand, "ok">;
export type Stationslesestand = import("@/lib/vertrag").Stationslesestand;
/* Ein Dokument ist umbenannt oder zurueckgesetzt (ADR 0277, #651). */
export type BelegUmbenannt = Omit<import("@/lib/vertrag").BelegUmbenannt, "ok">;
export type Dokumentabgelegt = Omit<import("@/lib/vertrag").Dokumentabgelegt, "ok">;
/* Zwei Dokumente derselben Station von Hand verbunden (ADR 0302, #682). */
export type DokumenteVerbunden = Omit<import("@/lib/vertrag").DokumenteVerbunden, "ok">;
/* Was eine nachgereichte Seite einem uebernommenen Mietvertrag hinzufuegt
   (ADR 0435, #1379). Uebersetzt aus lib/vertrag.ts. */
export type Nachtrag = Omit<import("@/lib/vertrag").Nachtrag, "ok">;
export type Nachtragsergaenzung = import("@/lib/vertrag").Nachtragsergaenzung;
export type NachtragEingetragen = Omit<import("@/lib/vertrag").NachtragEingetragen, "ok">;
/* Eine fehlende Seite am Dokument nachreichen (ADR 0446, #1464). */
export type SeiteNachgereicht = Omit<import("@/lib/vertrag").SeiteNachgereicht, "ok">;
export type FehlendeSeite = Omit<import("@/lib/vertrag").FehlendeSeite, "ok">;
export type FehlendeSeiteWeggeklickt = Omit<import("@/lib/vertrag").FehlendeSeiteWeggeklickt, "ok">;
export type Rechnungsnachtrag = Omit<import("@/lib/vertrag").Rechnungsnachtrag, "ok">;
export type RechnungsnachtragErledigt = Omit<import("@/lib/vertrag").RechnungsnachtragErledigt, "ok">;
/* Wohin die Abrechnung nach dem Auszug geht (ADR 0246, ADR 0316). */
export type AnschriftNachAuszug = Omit<import("@/lib/vertrag").AnschriftNachAuszug, "ok">;

/* Die Erkennung eines Objekts aus der gelesenen Anschrift (ADR 0294) und die
   Berichtigung von Postleitzahl und Ort am Objekt danach (#729). Aus dem
   Vertrag genommen, damit Seite und Server dieselbe Form sprechen. */
export type { Abweichung, Anschriftsmerkmal, Erkennung, Erkennungsantwort, Objektfall } from "@/lib/vertrag";
/* Die Erkennung einer Einheit (Issue #740): dieselbe Form mit dem Merkmal
   `lage`, an `einheit_erkennung` von Vertrags- und Abrechnungsvorschlag. */
export type { Lagemerkmal, Wohnungserkennung } from "@/lib/vertrag";
/* Dieselbe Form fuer das Mietverhaeltnis eines Mieterhoehungsschreibens
   (Issue #741): Empfaenger, Anschrift, Datum und Ende statt Strasse,
   Hausnummer, Postleitzahl und Ort. */
export type { Schreibenmerkmal } from "@/lib/vertrag";
export type AnschriftBerichtigt = Omit<import("@/lib/vertrag").AnschriftBerichtigt, "ok">;
export type Belegzahlung = Omit<import("@/lib/vertrag").BelegzahlungGesetzt, "ok">;
/* Der Rumpf dazu: Monat (JJJJ-MM, ADR 0355), Jahr, Datum; fehlt ein Feld, bleibt es, null leert es. */
export type Zahlungsrumpf = import("@/lib/vertrag").BelegzahlungEingang;

/* Spiegel von `GeprueftesPaket` in lib/beleg/pruefung.ts und
   `Heizungsartvorschlag` in lib/heizungsart-vorschlag.ts, von Hand: die
   Oberflaeche darf aus lib/beleg/ nichts importieren (ADR 0045, lib/beleg/
   laeuft serverseitig). Was hier abweicht, faellt erst am Bildschirm auf -
   wie beim Rechenergebnis bis ADR 0148. Felder wortgleich wie dort. */
export type Heizungsartvorschlag = {
  heizungsart: Heizungsart;
  /* Der Wortlaut vom Blatt, unveraendert. Er steht in der Rueckfrage. */
  fundstelle: string;
};

/* Je Kostenart: die Summe der Betraege je Einheit gegen die genannten
   Gesamtkosten. Geht sie nicht auf, fehlt meist eine Einheit (Issue #37). */
export type Paketprobe = {
  kostenart: string;
  summeCent: number;
  gesamtCent: number | null;
  stimmt: boolean;
};

export type GeprueftesPaket = {
  form: "messdienstabrechnung";
  istMessdienstabrechnung: boolean;
  lieferant: string | null;
  liegenschaft: string | null;
  von: string | null;
  bis: string | null;
  einheiten: number;
  kostenarten: number;
  proben: Paketprobe[];
  /* Der Wortlaut zum Brennstoff, unveraendert vom Blatt. */
  brennstoffArt: string | null;
  /* Null heisst: aus dem Blatt folgt nichts - und nie "keine gemeinsame
     Heizung" (ADR 0149). Ein Vorschlag, den der Vermieter bestaetigt oder
     verwirft, nie ein Eintrag. */
  heizungsartVorschlag: Heizungsartvorschlag | null;
  /* Die Abrechnung einer einzigen Einheit statt des Pakets fuer alle: dann
     geht die Probe nie auf, und das ist kein Befund (Issue #586). Optional,
     damit aeltere abgelegte Pakete lesbar bleiben - wie dort. */
  einzelblatt?: boolean;
  /* Die CO2-Kostenanteile der Einheit, wie sie auf dem Blatt stehen. Nur
     gelesen, nirgends abgezogen (#576, Regel 3). */
  co2Anteil?: { vermieterCent: number | null; mieterCent: number | null };
  befunde: import("@/lib/vertrag").Befund[];
  konfidenz: number;
};

/**
 * Das Paket aus der ungetypten Extraktion der Belegliste, oder null.
 *
 * Entschieden wird an `form` - dem Kennzeichen, das jeder geprueften Form
 * seit ADR 0083 anhaengt. Alles andere (eine Rechnung, ein Mietvertrag,
 * nichts) ist null; die Felder werden nicht geprueft, weil der Kern sie
 * schreibt und `tsc` beide Seiten haelt.
 */
export function paketAus(vorschlag: unknown): GeprueftesPaket | null {
  if (typeof vorschlag !== "object" || vorschlag === null) return null;
  return (vorschlag as { form?: unknown }).form === "messdienstabrechnung" ? (vorschlag as GeprueftesPaket) : null;
}

/* Die 17 Dokumentarten aus lib/beleg/feldverzeichnis.ts (ADR 0040, 0085) und
   ihre Beschriftungen.

   Bis zum 2026-09-20 standen beide hier ein zweites Mal, mit dem Vermerk "die
   Liste steht vollstaendig hier, damit der Uebersetzer eine Abweichung sieht".
   Das war der Irrtum: eine Abschrift sieht keine Abweichung, sie verdeckt sie.
   Seit der Server denselben Satz braucht - er benennt die Art in seinen
   Absagen (Issue #114) -, stehen beide im Vertrag und werden von dort
   weitergereicht. → ADR 0146, Issue #112 */
export type { Dokumentart } from "@/lib/vertrag";
export { DOKUMENTART_TEXT, BESTAETIGBARE_ARTEN, VERSANDWEGE } from "@/lib/vertrag";
/* Die Antwort auf die Bestaetigung oder Ruecknahme einer Art (ADR 0234). */
export type ArtBestaetigt = Omit<import("@/lib/vertrag").ArtBestaetigt, "ok">;

/* Die Art, mit der gerechnet wird: die geltende vom Server, fuer einen
   Beleg ohne sie (aelterer Stand, Nachbau) die gelesene. Die Regel
   "bestaetigt vor gelesen" bildet nur der Server (ADR 0234). */
export function geltendeArt(b: { geltende_art?: Dokumentart | null; dokumentart: Dokumentart | null }): Dokumentart | null {
  return b.geltende_art !== undefined ? b.geltende_art : b.dokumentart;
}

/* Antwort auf das Ablegen: die Datei liegt, die Zeile steht, gelesen ist
   nichts. Bis ADR 0079 kam hier der ganze Beleg samt Vorschlag zurueck -
   Ablegen und Lesen waren ein Aufruf. Seitdem sind es zwei. */
export type BelegAngenommen = {
  beleg_id: Kennung;
  erklaerte_art: Uploadart | null;
  /* Dieselbe Datei liegt schon im Konto (lib/vertrag.ts, `BelegAngenommen`).
     Der Server schickt es immer; freiwillig, weil der Nachbau es erst seit
     ADR 0425 baut. Danach entfernt die Ablageflaeche die Kopie. */
  dieselbe_datei?: import("@/lib/vertrag").DieselbeDatei | null;
};

/* Antwort auf das Lesen (`belegAuslesen`), je Beleg eine. `widerspruch`
   heisst: die gelesene Art passt nicht zur Station - ein Befund und kein
   Fehler, entschieden wird das auf dem Pruefbildschirm (Issue #40).
   `vorschlag` und `befunde` bleiben hier ungetypt, bis dieser Bildschirm
   sie braucht; was drinsteht, sagt lib/beleg/. */
export type BelegGelesen = {
  beleg_id: Kennung;
  herkunft: string;
  dokumentart: string | null;
  erklaerte_art: Uploadart | null;
  widerspruch: boolean;
  konfidenz: number | null;
  vorschlag: unknown;
  befunde: unknown;
  vorschlag_objekt: { objekt_id: Kennung; grund: string } | null;
  /* Nur beim Nachlesen eines zusammengefuegten oder von Hand verbundenen
     Dokuments: wie viele Blaetter noch neu zu lesen sind. Fehlt es, ist
     nichts mehr nachzulesen (ADR 0278, ADR 0302). */
  noch_nachzulesen?: number;
};

/* --- Der Vorschlag aus einem gelesenen Mietvertrag (ADR 0089) ---------------
   Antwort auf `vertragsvorschlag(id)`. Der Server legt nichts an; er gibt
   den gelesenen Vertrag in der Form der Stammdatenmaske zurueck, je Feld mit
   Wert, Sicherheit und Herkunft. Uebersetzt aus lib/server/vertragsvorschlag.ts.

   Die Schwelle, ab der ein Feld als klar gilt, zieht die Oberflaeche - siehe
   SCHWELLE_KLAR in components/pruefbildschirm.tsx und ADR 0091. */
export type Vertragsfeld = {
  /* Betraege in Cent, Flaechen in Hundertstel, Daten als JJJJ-MM-TT. */
  wert: string | number | null;
  /* Die kleinste Wortsicherheit. Null heisst KEINE AUSSAGE, nicht "unsicher":
     das Modell hat das Feld nicht gelesen, oder der Ausschnitt war im Text
     nicht wiederzufinden. */
  sicherheit: number | null;
  /* Ob der woertliche Ausschnitt auf dem Blatt wiedergefunden wurde. */
  verankert: boolean;
  /* Wofuer das Feld gebraucht wird, wenn es fehlt. Sonst null. Der Satz geht
     unveraendert an den Vermieter: eine Begruendung, keine Fehlermeldung. */
  fehlt: string | null;
  /* Was rechnerisch in das Feld gehoert, solange es leer ist - ein Vorschlag,
     nie der Wert (ADR 0084). Null: keiner. */
  rechnerisch: number | null;
  /* Steht der Betrag auf dem Blatt in Deutscher Mark: die Pfennig, wie
     gelesen. `rechnerisch` ist dann die Umrechnung zum amtlichen Kurs, vom
     Server gerechnet (Issue #315). Sonst null. */
  aus_dm_pfennig: number | null;
  /* Wo der Wert auf dem Blatt steht (ADR 0092). Null: keine Stelle zu zeigen -
     dann gibt es keinen Rahmen, und nicht den naechstbesten. */
  fundstelle: import("@/lib/vertrag").Fundstelle | null;
  /* Nur an einem Feld, dessen Wert aus einer Antwort der Kurzabfrage kommt
     (ADR 0351): was gelesen war. `wert` ist dann die Antwort, klar und ohne
     Fundstelle; die Pruefseite zeigt sie als Vorbelegung und den gelesenen
     Wert daneben. Bei der Etage (`einheit_etage`), die einer Antwort zur
     Lage widerspricht, ist `wert` leer. Fehlt es, ist der Wert gelesen. */
  aus_antwort?: { gelesen: string | number | null };
  /* Nur an der Lage: die Seiten, die der Vordruck zur Wahl druckt, wenn sich
     nicht lesen liess, welche gilt. `wert` ist dann die Lage ohne Seite
     (ADR 0390, #911). */
  seite_offen?: string[];
  /* Gelesen, aber ohne Stelle im Dokument (ADR 0434, #1390): der Server
     hat den Ausschnitt und die Zahl nicht gefunden. Fehlt es, gab es eine
     Stelle oder nichts zu suchen. Freiwillig fuer den Nachbau. */
  fundstelle_fehlt?: "nicht_gefunden";
  /* Nur an der Postleitzahl, wenn der Vertrag keine nennt: die eines anderen
     Dokuments derselben Anschrift. Ein Vorschlag, nie der Wert (ADR 0390,
     #911). */
  vorschlag_aus_dokument?: import("@/lib/vertrag").Plzvorschlag;
  /* Stehen an der Stelle zwei Betraege (ADR 0427, #1239): beide in Cent, in
     der Reihenfolge auf dem Blatt. `wert` ist dann leer, und gewaehlt wird
     nie von selbst. */
  betraege_zur_wahl?: number[];
  /* Nur an `an_zentralheizung` und `warmwasser_zentral` (ADR 0487, #1651):
     die Zeile des Vertrags, aus der das Nein stammt, mit Seite. */
  textstelle?: import("@/lib/heizung-im-vertrag").Heizungstextstelle;
};

/* Der Kasten in Prozent der angezeigten Seite (0 bis 100, schon aufgerichtet)
   und der Block, in dem ein gelesenes Feld steht. `sicherheit` ist die
   kleinste Wortsicherheit im GANZEN Block und nicht dieselbe Zahl wie
   `sicherheit` am Feld: korrigiert wird je Block, wer den Betrag abtippt,
   tippt die Zeile ab.

   Seit dem 2026-09-20 aus dem Vertrag genommen statt uebersetzt. Die
   Uebersetzung war enger als das Original -- sie sagte `art: string`, der Kern
   gibt `string | null` -- und niemand haette es gemerkt, bis eine Seite das
   Feld benutzt. → Issue #112, ADR 0146 */
export type { Fundstelle, Kastenanteil } from "@/lib/vertrag";
/* Was aus den gelesenen Feldern bei der Uebernahme geworden ist (ADR 0173).
   Aus dem Vertrag durchgereicht, aus demselben Grund wie die Fundstelle. */
export type { Feldabgleich, Feldabgleichzeile, Belegfundstellen } from "@/lib/vertrag";

/* Das Haus, das zu der Anschrift passt, die der Vertrag selbst nennt. Ein
   Vorschlag, keine Zuordnung: welches Haus es ist, entscheidet der Vermieter
   bei der Uebernahme (ADR 0092). */
export type Objektvorschlag = {
  objekt_id: Kennung;
  grund: "strasse_und_hausnummer" | "strasse_hausnummer_und_plz";
  /* Seit ADR 0213: die Strasse war nur bis auf Lesefehler gleich
     ("Brakonistrasse" / "Barkomistrasse"). Dann soll der Vermieter pruefen. */
  ungefaehr?: boolean;
  /* Woran das Haus erkannt wurde, als Satz vom Server. */
  satz?: string;
  /* Seit ADR 0223: der Ort ist ein anderer Schreibweise desselben Orts,
     etwa mit Stadtteil. Dann ist `ungefaehr` wahr, obwohl die Strasse gleich
     ist. */
  ort_abweichend?: { gelesen: string; bestand: string } | null;
};

/* Was mit den Mietverhaeltnissen einer Wohnung geschieht, wenn ein Vertrag
   dazukommt (ADR 0213, Punkt 4). Uebersetzt aus lib/beleg/wiedererkennung.ts,
   das die Oberflaeche nicht laden darf (ADR 0045).
   - anhaengen: der Vertrag kommt dazu; `vorgaenger` ist das aeltere, dessen
     Ende gesetzt wird, `ende_gekuerzt`, ob das eigene Ende einem Nachfolger
     weicht. `aendert`: dabei aendert sich ein Ende, und die Uebernahme
     braucht `zusammenlegung_bestaetigt`.
   - frueherer_vertrag: ein juengeres Mietverhaeltnis begann vor dem
     Stichtag; der Vertrag wird abgelegt, nicht uebernommen.
   - ueberschneidung: welches gilt, ist nicht zu sagen; gekuerzt wird nichts. */
export type Zusammenlegung =
  | {
    art: "anhaengen";
    ende: string | null;
    ende_gekuerzt: boolean;
    vorgaenger: { id: Kennung; mieter: string; ende_bisher: string | null; ende_neu: string } | null;
    aendert: boolean;
    satz: string;
  }
  | { art: "frueherer_vertrag"; nachfolger_id: Kennung; satz: string }
  | { art: "ueberschneidung"; satz: string };

/* Die vorhandene Wohnung im vorgeschlagenen Haus, die die gelesene Lage
   meint. Ein Vorschlag, keine Zuordnung (ADR 0213). */
export type Einheitsvorschlag = {
  einheit_id: Kennung;
  satz: string;
  /* Woran die Wohnung erkannt wurde (ADR 0223): an der Lage, am Mieter oder
     am Zeitraum. Der Satz sagt es. */
  grund?: "lage" | "mieter" | "zeitraum";
  /* Null: die Wohnung hat noch kein Mietverhaeltnis, oder der Vertrag nennt
     keinen Beginn. */
  zusammenlegung: Zusammenlegung | null;
};

/* Was die Gegenrechnung an einem gelesenen Feld gefunden hat. Aus dem Vertrag
   genommen, wie die Fundstelle daneben und aus demselben Grund. */
export type { Befund } from "@/lib/vertrag";

/* Ein Befund des Vorschlags. Stellt er eine Frage, die der Vermieter
   beantworten kann (ADR 0256), traegt er den Schluessel seiner Antwort, die
   gespeicherte Antwort oder null, und die zulaessigen Antworten. Spiegel von
   `Vorschlagsbefund` in lib/server/vertragsvorschlag.ts. */
export type Vorschlagsbefund = import("@/lib/vertrag").Befund & {
  schluessel?: string;
  antwort?: { antwort: string; am: string } | null;
  antworten?: readonly string[];
};

export type Vertragsvorschlag = {
  beleg_id: Kennung;
  seitenzahl: number | null;
  /* Das Haus im Bestand, unter dem das Blatt liegt (Zuordnung aus dem ganzen
     Blatttext, ADR 0065). Fuer die Uebernahme die schlechtere Quelle - auf
     einem Mietvertrag stehen mehrere Anschriften. Null: keines. */
  objekt_id: Kennung | null;
  /* Das Haus zur Anschrift, die der Vertrag selbst nennt. Das ist, was die
     Uebernahme anbietet. Null: keines passt, es ist eines anzulegen. */
  objekt_vorschlag: Objektvorschlag | null;
  /* Die Wohnung dazu, nur im vorgeschlagenen Haus. Null: kein Haus
     vorgeschlagen, keine Wohnung passt, oder die Lage ist nicht lesbar.
     Freiwillig, weil der Nachbau ihn nicht immer baut. ADR 0213. */
  einheit_vorschlag?: Einheitsvorschlag | null;
  /* Dieselbe Wohnung in der Form aus ADR 0294 (Issue #740), wie
     `objekt_erkennung`: sicher (vorbelegen, Grund darunter), nicht sicher
     mit `kandidat` (leer lassen, die naechstliegende mit einem Klick
     anbieten, `abweichungen` nennt "Wohnung 3" gegen "1. OG links"), nicht
     sicher ohne `kandidat` (das Objekt hat keine Einheit, oder jede
     widerspricht der Lage eindeutig: dann "neu anlegen" vorwaehlen), mehrere (`kandidaten` oben in der Auswahl).
     `sicher` genau dann, wenn `einheit_vorschlag` steht. Null: kein Objekt
     steht fest. Die Form steht an `Wohnungserkennung` in lib/vertrag.ts. */
  einheit_erkennung?: import("@/lib/vertrag").Wohnungserkennung | null;
  /* Die Mieterhoehungsschreiben zu diesem Vertrag (ADR 0226). Bestaetigt
     werden sie mit dem Vertrag in `Uebernahmeeingabe.mietanpassungen`;
     abgewaehlte fehlen dort. Freiwillig, weil der Nachbau sie nicht immer
     baut. */
  mietanpassungen?: Vertragsanpassung[];
  /* Alle Mieter aus dem Vertrag, in seiner Reihenfolge (ADR 0223). Der erste
     steht auch in `felder.mieter_vorname`/`mieter_nachname`. Die Uebernahme
     nimmt die Liste als `mietverhaeltnis.mieter`. Freiwillig fuer den
     Nachbau. */
  mieter?: Vorschlagsmieter[];
  /* Wie der Vertrag uebernommen ist (ADR 0206): noch nicht, ohne
     Pruefbildschirm und noch nicht bestaetigt, oder geprueft. Ein
     ungepruefter Vertrag wird bestaetigt (`uebernahmeBestaetigen`), nie neu
     uebernommen. Freiwillig fuer den Nachbau. */
  uebernahme?: "nicht_uebernommen" | "ungeprueft" | "geprueft";
  /* Je Seite, was darauf erkannt wurde, und ob irgendwo ein Vertragskopf
     steht (Issue #314). Null: keine Seite traegt Text. Freiwillig fuer den
     Nachbau. */
  seiten_inhalt?: Seiteninhalt[];
  vertragskopf?: boolean | null;
  /* Passt die Anschrift auf mehrere Objekte, stehen sie hier, und
     `objekt_vorschlag` ist null (Issue #86). Dazu ein Befund am Feld
     `objekt` (`zuordnung_mehrere_objekte`). */
  passende_objekte?: import("@/lib/vertrag").PassendesObjekt[];
  /* Was der Server zur gelesenen Anschrift im Bestand gefunden hat (ADR 0294,
     Issue #729): sicher, nicht sicher mit Kandidat, oder mehrere. Freiwillig,
     weil der Nachbau es nur in einem Sonderfall liefert. */
  objekt_erkennung?: import("@/lib/vertrag").Erkennung | null;
  /* Aus dem Archiv zurueckgeholt (ADR 0227, Punkt 10): dann nie ohne
     Pruefbildschirm uebernehmen (`vertragOhneBlick`). Issue #495. */
  zurueckgeholt?: boolean;
  /* Was neben der Wohnung mitvermietet ist, als Liste (Issue #96, ADR 0181):
     Garage, Keller, Einbaukueche. Ohne Einmalzahlungen, die nennt ein
     Hinweis (ADR 0257). Freiwillig: aeltere Lesungen und der Uebungsbestand
     kennen sie nicht, dann bleibt es bei `felder.sonstige_miete_cent`. */
  mietsachen?: Vorschlagsmietsache[];
  /* Sachen mit sichtbar leerem Kaestchen und ohne Marke (ADR 0401, #1145):
     der Vorschlag legt sie nicht an, der leichte Befund
     `vertrag_mietsache_kaestchen_leer` sagt es. Mit „Doch anlegen“ kommen sie
     in die Liste. Freiwillig. */
  mietsachen_leer?: Vorschlagsmietsache[];
  /* Was ohne eigenen Betrag zur Wohnung gehoert (ADR 0339, Issue #909):
     Keller, Stellplatz in der Miete, Einbaukueche. Die Uebernahme schreibt
     sie selbst an die Einheit; die Maske schickt sie nicht. */
  vermerke?: Vorschlagsvermerk[];
  /* Was der Vertrag zur Umlage vereinbart, aus der gelesenen Liste gedeutet
     (ADR 0433, #1394 Punkt 4): die Art, bei `einzeln` die Kostenarten und
     die Eintraege ohne Kostenart. Null bei einer Garage. Freiwillig fuer
     den Nachbau; der Server schickt es immer. */
  umlage?: import("@/lib/umlagevereinbarung").Umlagedeutung | null;
  /* Nur bei einem Vertrag ueber eine Garage (ADR 0346, #981): mit welchem
     Mietverhaeltnis der Wohnung sie verbunden wird und die vorgeschlagene
     Betriebskostenpauschale. Bei `wartet` ist zuerst der Vertrag der Wohnung
     zu uebernehmen. */
  garage?: Garagenvorschlag | null;
  /* Flach, benannt wie in der Stammdatenmaske: wohnflaeche_hundertstel,
     beginn, ende, kaltmiete_cent, kaution_cent, vorauszahlung_*_cent,
     objekt_strasse/hausnummer/plz/ort, einheit_bezeichnung, einheit_etage,
     zimmer, nutzungsart, mieter_vorname, mieter_nachname, mieter_anzahl,
     mieter_iban, mieter_email, mieter_telefon, personenzahl_bei_einzug,
     vermieter. */
  felder: Record<string, Vertragsfeld>;
  befunde: Vorschlagsbefund[];
  konfidenz: number | null;
  /* Falsch: mit dem Vertragsfragebogen gelesen, aber die Gegenprobe im Schema
     sagt, es sei keiner. Dann mit Vorsicht. */
  ist_mietvertrag: boolean;
  /* Gezielte Rueckfragen statt des Pruefbildschirms (ADR 0297, Issue #744).
     Null, wenn er schon uebernommen ist. Freiwillig fuer den Nachbau; der
     Server schickt es immer. */
  rueckfragen?: Rueckfragestand | null;
  /* Dieselbe Datei schon im Konto (Issue #436). Freiwillig fuer den Nachbau. */
  dieselbe_datei?: import("@/lib/vertrag").DieselbeDatei | null;
  /* Der Vermieter, vom Server mit den Profildaten und der Liste bekannter
     Namen verglichen (ADR 0389, #910): ob gefragt wird, entscheidet
     `ergebnis`. Freiwillig fuer den Nachbau. */
  vermieter_abgleich?: import("@/lib/vertrag").Namensabgleich | null;
  /* Werte, an denen geprueft wird, die aber kein Feld der Maske sind, mit
     ihrer Stelle auf dem Blatt (ADR 0455, #1525). Heute nur die
     Gesamtmiete, die die Saetze unter der Kaltmiete nennen. Freiwillig fuer
     den Nachbau.
     Seit dem 2026-11-11 (#1649 Punkt 1) dazu, was die Summenprobe braucht,
     damit die Maske sie mit den eingetippten Betraegen nachstellt
     (`gesamtmieteGehtAuf` ueber lib/rechnen.ts): die Gesamtmiete der Probe,
     zwei Betraege an ihrer Stelle (ADR 0427), die Mehrwertsteuer (ADR 0341)
     und Sachen, die die Maske nicht fuehrt (ADR 0401). Bedeutung wie
     `Vertragsvorschlag.pruefwerte` in lib/server/vertragsvorschlag.ts. */
  /* Ob das ganze Haus an einen Mieter vermietet ist (ADR 0507, #1717):
     das Kaestchen zeigt `gilt`. Freiwillig fuer den Nachbau und fuer
     Vorschlaege von vor dem 2026-11-16. */
  ganzes_haus?: Ganzeshausvorschlag;
  pruefwerte?: {
    gesamtmiete: { fundstelle: Fundstelle | null; cent?: number | null; betraege_zur_wahl?: number[] };
    mehrwertsteuer?: boolean;
    weitere_sachen?: { cent: number; leer: number | null }[];
  };
};

/* --- Gezielte Rueckfragen (ADR 0297, Issue #744) ------------------------------
   Durchgereicht aus lib/vertrag.ts: dort steht, was jede Antwort bewirkt.
   Seit Issue #752 zwei Arten mehr, beide mit `ja`/`nein` und ohne Wert:
   `rueckfrage_erhoehung` (ein Mieterhoehungsschreiben, `dokument_id` ist das
   Schreiben) und `rueckfrage_doppel` (dieselbe Datei, `dokument_id` ist das
   andere Dokument). Ein fehlender Name einer weiteren Person kommt als
   `rueckfrage_wert` mit `feld` wie `mieter.2.vorname` und nur `anders`.
   Seit ADR 0351 `rueckfrage_wohnung`: dieselbe Einheit wie `wohnung`? `ja`,
   `andere` mit der Kennung einer Einheit aus `wohnungen` als `wert`, oder
   `neu`. */
export type Rueckfrageart = import("@/lib/vertrag").Rueckfrageart;
export type Rueckfrage = import("@/lib/vertrag").Rueckfrage;
export type Wohnungswahl = import("@/lib/vertrag").Wohnungswahl;
export type Rueckfragestand = import("@/lib/vertrag").Rueckfragestand;
export type Rueckfrageeingabe = import("@/lib/vertrag").Rueckfrageeingabe;
export type Rueckfragebeantwortet = Omit<import("@/lib/vertrag").Rueckfragebeantwortet, "ok">;
/* Das ganze Haus an einen Mieter vermietet (ADR 0507, #1717). */
export type Ganzeshausvorschlag = import("@/lib/vertrag").Ganzeshausvorschlag;
export type Ganzeshauseingabe = import("@/lib/vertrag").Ganzeshauseingabe;
export type Ganzeshausgesetzt = Omit<import("@/lib/vertrag").Ganzeshausgesetzt, "ok">;
export type OffeneRueckfragen = Omit<import("@/lib/vertrag").OffeneRueckfragen, "ok">;
/* Ein Vermerk, was der Vermieter in der Einrichtung tut, ohne zu speichern
   (Issue #617, Server #965): fuer Testlaeufe, auch mit externen Testern.
   `seite` ist ein Pfad unter /einrichtung/ ohne Parameter; der Server kennt
   die Liste (lib/server/einrichtungsvermerk.ts) und lehnt andere ab. */
export type Einrichtungsvermerk = {
  art: "seite_besucht" | "pruefseite_verlassen" | "spaeter_weitermachen";
  seite: string;
  beleg_id?: string;
};

/* Was der Abrechnung je Objekt noch fehlt (ADR 0273, Issue #624). */
export type OffenePunkteJeObjekt = import("@/lib/vertrag").OffenePunkteJeObjekt;
/* Die Antwort von `rueckfragen(id)`: `stand` null, wenn das Dokument
   uebernommen ist oder seine Station noch gelesen wird. */
export type Dokumentrueckfragen = { beleg_id: string; art: string; stand: Rueckfragestand | null };

/* Eine mitvermietete Sache aus dem Vertrag (Issue #96). Abschrift von
   `Vorschlagsmietsache` aus lib/server/vertragsvorschlag.ts - von dort darf
   die Oberflaeche nichts holen (ADR 0045). `art_code` ist ein Eintrag aus
   `MIETSACHEN` (lib/katalog.ts); `betrag_cent` null heisst: kein lesbarer
   Betrag, oder der Vertrag steht in Mark. */
export type Vorschlagsmietsache = {
  art_code: string;
  bezeichnung: string | null;
  /* Die Nummer der Sache („Nr. 4“), getrennt von der Bezeichnung (#927,
     #1150). Freiwillig fuer den Nachbau; geht bei der Uebernahme mit. */
  nummer?: string | null;
  betrag_cent: number | null;
  /* In Mark: die Umrechnung zum amtlichen Kurs als Vorschlag, und was auf
     dem Blatt stand, in Pfennig. `betrag_cent` bleibt dann null (ADR 0343,
     Issue #907). */
  rechnerisch?: number | null;
  aus_dm_pfennig?: number | null;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
};

/* Abschrift von `Vorschlagsvermerk` aus lib/server/vertragsvorschlag.ts
   (ADR 0045). `herkunft`: `marke` (Kreuz, Strich oder Zahl vor dem Wort),
   `zubehoer` (Einbaukueche im Freitext). `zeile`: die Stelle vom Blatt. */
/* Abschrift aus lib/garage.ts und lib/server/garage.ts (ADR 0045). */
export type Garagenverbindung =
  | { art: "verbunden"; mietverhaeltnis_id: Kennung; einheit_id: Kennung }
  | { art: "mehrere"; kandidaten: { mietverhaeltnis_id: Kennung; einheit_id: Kennung }[] }
  | { art: "wartet"; vertrag_id: Kennung }
  | { art: "keine" };
export type Garagenvorschlag = { verbindung: Garagenverbindung; betriebskostenpauschale_cent: number | null };
export type Garageneingabe = { verbunden_mit?: Kennung | null; betriebskostenpauschale_cent?: number | null };

export type Vorschlagsvermerk = {
  art_code: string;
  bezeichnung: string | null;
  anzahl: number | null;
  nummer: string | null;
  herkunft: "marke" | "zubehoer";
  zeile: string;
};

/* --- Das Blatt als Bild (ADR 0092) -------------------------------------------
   Antwort auf `vertragsblatt(id)`: je Seite des Dokuments eine kurzlebige
   signierte URL auf die abgelegte Datei. Der Bucket ist privat; ohne diesen
   Weg kommt der Browser nicht an die eigene Aufnahme. Nach `gueltig_bis`
   erneut aufrufen. Uebersetzt aus lib/server/blatt.ts. */
export type Blattseite = {
  /* Die laufende Nummer im ganzen Dokument, ab 1 - dieselbe wie
     `fundstelle.seite`. */
  nummer: number;
  beleg_id: Kennung;
  /* Die wievielte Seite innerhalb dieser Datei, ab 1. Bei einem Foto immer 1. */
  seite_in_datei: number;
  /* Null: die Datei war nicht zu signieren. Kein Abbruch - die uebrigen Seiten
     bleiben, und diese sagt, dass sie nicht zu holen war. */
  url: string | null;
  medientyp: string | null;
  /* Die Masse der ANGEZEIGTEN Seite, also nach dem Aufrichten. */
  breite: number | null;
  hoehe: number | null;
  /* Um wie viel Grad im Uhrzeigersinn die Seite nach ihrem Inhalt gedreht
     ist (ADR 0490, #1648). Bild und Rahmen sind schon gedreht; die
     Oberflaeche dreht nichts. Fehlt in aelteren Antworten und im Nachbau:
     dann 0. */
  drehung?: 0 | 90 | 180 | 270;
};

export type Blattansicht = {
  beleg_id: Kennung;
  seiten: Blattseite[];
  gueltig_bis: string;
};

/* --- Die Uebernahme (ADR 0092) -----------------------------------------------
   Aus dem bestaetigten Vorschlag werden Haus, Wohnung und Mietverhaeltnis.
   Jeder Wert kommt aus diesem Rumpf - aus dem, was der Vermieter geprueft
   hat -, der Server liest den Vorschlag nicht noch einmal ein. Entweder
   `objekt_id` (vorhandenes Haus) oder `objekt` (neues); ebenso fuer die
   Wohnung. Uebersetzt aus lib/server/uebernahme.ts. */
export type Uebernahmeeingabe = {
  /* Ob ein Mensch die Werte gesehen hat (ADR 0206, lib/server/uebernahme.ts).
     Der Pruefbildschirm schickt immer wahr. Falsch heisst: ohne Karte
     uebernommen, und das nimmt der Server nur bei durchweg klar Gelesenem
     an. Noch freiwillig; sobald `ANGESEHEN_PFLICHT` am Server scharf ist,
     wird eine Uebernahme ohne die Angabe abgewiesen (#390). */
  angesehen?: boolean;
  objekt_id?: Kennung | null;
  objekt?: Omit<Objekteingabe, "einheiten"> | null;
  einheit_id?: Kennung | null;
  einheit?: Omit<Einheitseingabe, "mietverhaeltnisse"> | null;
  mietverhaeltnis: Mietverhaeltniseingabe;
  /* Die Haeuser, die die Pruefseite beim Laden kannte (ADR 0416, Punkt 5;
     #1395). Ein Haus an derselben Anschrift, das nicht darin steht, ist eben
     erst entstanden: der Vertrag kommt als weitere Wohnung dorthin, statt
     nach dem zweiten Gebaeude zu fragen. Fehlt es, zaehlt der Bestand zu
     Beginn der Anfrage. */
  bekannte_objekte?: Kennung[] | null;
  /* Der Vermieter hat gesehen, was beim Zusammenlegen mit den
     Mietverhaeltnissen der Wohnung geschieht. Noetig, sobald sich dabei ein
     Ende aendert; sonst antwortet der Server mit 409
     `zusammenlegung_unbestaetigt`. ADR 0213, Punkt 5. */
  zusammenlegung_bestaetigt?: boolean;
  /* Die Erhoehungen, die der Vermieter mit dem Vertrag bestaetigt, geaendert
     wo er etwas geaendert hat (ADR 0226). Ohne diese Liste entsteht aus
     keinem Schreiben eine Stufe. */
  mietanpassungen?: Anpassungsbestaetigung[];
  /* Der Mieter ist schon ausgezogen, an diesem Tag (ADR 0223, #465). Wird das
     Ende des Mietverhaeltnisses. Liegt der Folgetag vor dem Stichtag, kommt
     `frueherer_vertrag`; sonst fragt der Server mit `auszug_frage`, und die
     Antwort geht in `auszug_noch_offen`. */
  auszug?: string | null;
  auszug_noch_offen?: boolean;
  /* Betriebs- und Heizkosten stehen in einem Betrag (das Kaestchen, Issue
     #215). Dann waehlt der Server nach ADR 0344 aus beiden Feldern, wie sie
     geschickt werden: das Betriebskostenfeld, sonst das Heizkostenfeld,
     nichts addiert (`gemeinsamerBetrag`, Issue #908). */
  vorauszahlung_gemeinsam?: boolean;
  /* Nur bei einem Vertrag ueber eine Garage (ADR 0346): `verbunden_mit` das
     Mietverhaeltnis der Wohnung desselben Mieters, null ausdruecklich keines;
     die Pauschale im Monat, null oder 0 heisst in der Miete enthalten. Fehlt
     es, gilt der Vorschlag. */
  garage?: Garageneingabe | null;
  /* Der Mieter ist ausgezogen, der Tag unbekannt (ADR 0336, Issue #913).
     Ohne `auszug`: das Ende wird vorlaeufig, der Tag vor dem Einzug eines
     Nachfolgers, sonst heute; die Abrechnung fragt nach dem Tag, wenn sie
     ihn braucht. Neben `auszug` ohne Wirkung. */
  auszug_unbekannt?: boolean;
  /* Je ersetztem Betrag, ob er sich seit Vertragsbeginn geaendert hat und
     ab wann (`geaendert_ab` null heisst "weiss ich nicht"). Ohne Angabe ist
     ein ersetzter Betrag ein Lesefehler, ab Beginn. Seit ADR 0275 fragt der
     Server nicht mehr nach (Issue #654); bis dahin hiess das hier
     `Betragsantwort` und kam nach `betrag_frage` (ADR 0236). */
  ueberschrieben?: Partial<Record<UeberschreibbarerBetrag, Betragsangabe>> | null;
};

/* Die Frage nach einem geaenderten Betrag und die Antwort darauf (ADR 0236). */
export type UeberschreibbarerBetrag = import("@/lib/vertrag").UeberschreibbarerBetrag;
export type Betragsfrage = import("@/lib/vertrag").Betragsfrage;
export type Betragsantwort = import("@/lib/vertrag").Betragsantwort;
export type Betragsangabe = import("@/lib/vertrag").Betragsangabe;
export type BetraegeUngeklaert = import("@/lib/vertrag").BetraegeUngeklaert;

/* Ein Mieter, wie ihn der Vertragsvorschlag nennt (ADR 0223). */
/* Was auf einer gelesenen Seite erkannt wurde (Issue #314). Abschrift von
   `Seiteninhalt` aus lib/beleg/seiteninhalt.ts - von dort darf die
   Oberflaeche nichts holen (ADR 0045). */
export type Seiteninhalt = {
  seite: number;
  /* Falsch: nicht gelesen, oder die Texterkennung fand nichts. */
  mit_text: boolean;
  /* Die Paragraphen, die auf dieser Seite eine Ueberschrift anfangen. */
  paragraphen: number[];
  ueberschriften: string[];
  /* Titel oder Parteien - dort stehen Mieter, Anschrift und Miete. */
  vertragskopf: boolean;
};

export type { PassendesObjekt } from "@/lib/vertrag";

/* Die Vertraege der Einrichtung nach Haus und Wohnung geordnet, der neueste
   zuerst, mit dem Vorschlag der Mehrheit fuer eine verlesene Strasse
   (ADR 0235, Issue #522). Die Oberflaeche zeigt die Ordnung nur an. */
export type Vertragsordnung = Omit<import("@/lib/vertrag").Vertragsordnung, "ok">;
export type {
  Ordnungshaus, Ordnungswohnung, Ordnungsbeleg, OhneZuordnung, Strassenmehrheit,
} from "@/lib/vertrag";

export type Vorschlagsmieter = {
  rolle: Mieterrolle;
  vorname: string | null;
  nachname: string;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
};

export type Uebernommen = {
  beleg_id: Kennung;
  /* Das Haus, wie es danach dasteht - neu angelegt oder ergaenzt. */
  objekt: Objekt;
  einheit_id: Kennung;
  mietverhaeltnis_id: Kennung;
  objekt_neu: boolean;
  einheit_neu: boolean;
  /* Das aeltere Mietverhaeltnis derselben Wohnung, dessen Ende dabei gesetzt
     wurde. Null, wenn keines. ADR 0213. */
  vorgaenger_beendet: { mietverhaeltnis_id: Kennung; ende: string } | null;
  /* Die mitbestaetigten Erhoehungen und die Anpassung aus jeder, null bei
     einer Bestaetigung ohne Aenderung (ADR 0226). Freiwillig fuer den
     Nachbau. */
  mietanpassungen?: { beleg_id: Kennung; mietanpassung_id: Kennung | null }[];
  /* Der Auszug, der das Ende gesetzt hat, und die Antwort auf die Frage dazu.
     Null ohne Auszug (ADR 0223). */
  auszug?: string | null;
  auszug_noch_offen?: boolean | null;
};

/* Ein Mieterhoehungsschreiben unter dem Vertrag, dessen Miete es aendert
   (ADR 0226). Uebersetzt aus lib/server/vertragsanpassungen.ts. */
export type Vertragsanpassung = {
  beleg_id: Kennung;
  /* Es gibt ein neueres Schreiben in dieser Reihe (ADR 0392, Punkt 6), oder
     es gilt vor der Grenze des Hauses, dem Beginn des aeltesten noch nicht
     abgerechneten Zeitraums. Beide stehen zugeklappt (#905). Freiwillig. */
  abgeloest?: boolean;
  vor_dem_abrechnungsjahr?: boolean;
  anlass: Anpassungsanlass | null;
  schreiben_datum: string | null;
  /* Null: das Schreiben nennt keinen Stichtag; der Vermieter traegt ihn ein. */
  gilt_ab: string | null;
  /* Der Brief (ADR 0392): eine Datei mit zwei Briefen hat zwei Schreiben
     mit derselben `beleg_id`. Geht beim Uebernehmen mit, sonst sagt der
     Server `brief_nicht_genannt` (#905). Freiwillig. */
  schreiben_id?: string;
  stichtag_aus_schreiben: boolean;
  stichtag_satz: string | null;
  nur_bestaetigung: boolean;
  neu: Anpassungsbetraege;
  /* Kein Betrag in Euro gelesen, oder einer in Mark. Dann nicht vorbelegt. */
  betrag_fehlt: boolean;
  /* Bei einer reinen Bestaetigung: welche Betraege dem gleichen, was vorher
     gilt. Sonst null. */
  unveraendert: { kaltmiete_cent: boolean; vorauszahlung_betriebskosten_cent: boolean; vorauszahlung_heizkosten_cent: boolean } | null;
  alt_laut_blatt: Anpassungsbetraege;
  erhoehung_cent: number | null;
  /* Neue minus alte Kaltmiete, vom Server gerechnet, wo kein
     Erhoehungsbetrag auf dem Blatt steht (ADR 0437, #1422). Freiwillig. */
  erhoehung_gerechnet_cent?: number | null;
  zeichen: Anpassungszeichen;
  satz: string;
  /* Anschrift, genauer Empfaenger und Datum passen nur hier, und es gibt
     etwas zu aendern. Angehakt vorbelegt; mit geht es erst mit dem Vertrag. */
  vorbelegt: boolean;
  zustimmung: Zustimmungsstand;
  /* Schon zu einer Stufe aus diesem Vertrag geworden. */
  angewendet: boolean;
  /* Bei einem angewendeten Schreiben die Anpassung dazu (Issue #472):
     `antwort_moeglich` heisst, die Antwort des Mieters laesst sich noch
     eintragen, auch bei `nicht_noetig`. Sonst null. Freiwillig wie am
     Server, der Nachbau kennt das Feld nicht. */
  anpassung?: { mietanpassung_id: Kennung; zustimmung: Zustimmungsstand; antwort_moeglich: boolean } | null;
  befunde: import("@/lib/vertrag").Befund[];
  /* Jede Angabe mit Fundstelle und ob sie klar gelesen ist (#1177, Punkt 2).
     Freiwillig fuer den Nachbau; der Server schickt es seit dem 2026-10-16. */
  felder?: Record<string, Anpassungsfeld>;
};

/* Eine gelesene Angabe eines Anpassungsschreibens (ADR 0306, Punkt 1, 2 und
   5; #1177). Abschrift von `Anpassungsfeld` aus lib/server/mietanpassung.ts,
   von dort darf die Oberflaeche nichts holen (ADR 0045). Die Schluessel sind
   die der Lesung: `gilt_ab`, `kaltmiete_neu`, `vorauszahlung_betriebskosten_neu`
   und so fort. `klar` entscheidet ueber Haken oder „prüfen“. */
export type Anpassungsfeld = {
  wert: string | number | null;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
  zustand: import("@/lib/lesezustand").Lesezustand;
  befunde: import("@/lib/vertrag").Befund[];
  klar: boolean;
};

/* Eine mit dem Vertrag bestaetigte Erhoehung, wie sie zur Uebernahme geht.
   Null bei einem Betrag heisst: dieser Betrag aendert sich nicht. */
export type Anpassungsbestaetigung = {
  beleg_id: Kennung;
  /* Der Brief (ADR 0392, #905); bei einer Datei mit zwei Briefen Pflicht. */
  schreiben_id?: string;
  gilt_ab: string;
  kaltmiete_neu_cent: number | null;
  vorauszahlung_betriebskosten_neu_cent: number | null;
  vorauszahlung_heizkosten_neu_cent: number | null;
};

/* --- Dateien eines Dokuments (ADR 0218) ---------------------------------------
   Uebersetzt aus lib/vertrag.ts. `belegEntfernen` entfernt genau eine Datei;
   was an ihr hing, steht danach fuer sich und wird unter `geloest` genannt.
   `belegAufteilen` am Kopf entfernt oder spaltet einzelne Dateien ab. */
export type BelegEntfernt = {
  geloest: Kennung[];
  /* Womit und bis wann sich das Entfernen zurueckholen laesst (ADR 0330).
     Null: entfernt, aber nicht zurueckzuholen. */
  wiederherstellen: Wiederherstellbar | null;
};

/* Zurueckholen nach dem Entfernen (ADR 0330). Uebersetzt aus lib/vertrag.ts.
   `kennung` geht an `belegWiederherstellen`; ab `bis` sagt der Server
   `wiederherstellen_abgelaufen`. Nicht zu verwechseln mit `zurueckholen`, dem
   Holen aus dem Archiv (ADR 0227). */
export type Wiederherstellbar = { kennung: string; bis: string };

/* Was nach dem Zurueckholen dasteht. `eigenstaendig`: steht fuer sich, weil
   das Dokument, an dem es hing, seitdem angefasst wurde, oder weil der
   Vermieter an einem freigewordenen Blatt gearbeitet hat. `neu_zu_lesen`:
   danach `belegAuslesen`, wie nach dem Aufteilen. */
export type BelegWiederhergestellt = {
  wiederhergestellt: Kennung[];
  eigenstaendig: Kennung[];
  neu_zu_lesen: Kennung[];
};

export type Aufteilung = {
  entfernen?: Kennung[];
  abspalten?: Kennung[];
};

export type BelegAufgeteilt = {
  entfernt: Kennung[];
  abgespalten: Kennung[];
  /* Blaetter, die frei wurden, weil ihr Kopf entfernt oder abgespalten wurde. */
  geloest: Kennung[];
  /* Jede Datei, die jetzt ein Dokument ohne Lesung ist. Die Oberflaeche
     stoesst das Lesen fuer sie sofort an. */
  neu_zu_lesen: Kennung[];
  /* Womit und bis wann sich das Entfernen zurueckholen laesst; null, wenn
     nichts entfernt wurde. ADR 0330. */
  wiederherstellen: Wiederherstellbar | null;
};

/* Einen Mietvertrag als frueheren Vertrag ablegen, statt ihn zu uebernehmen
   (ADR 0213, Punkt 4). `beginn` so, wie er auf dem Bildschirm steht. Der
   Server rechnet selbst nach und legt nur ab, wenn es zutrifft. Uebersetzt
   aus lib/server/uebernahme.ts. */
export type Ablageeingabe = {
  /* Beim Auszug freiwillig (ADR 0223): ein Vertrag, dessen Mieter
     ausgezogen ist, laesst sich auch ohne gewaehlte Wohnung ablegen. */
  objekt_id?: Kennung | null;
  einheit_id?: Kennung | null;
  /* Der Beginn, wie er auf dem Bildschirm stand. Beim Auszug freiwillig. */
  beginn?: string | null;
  /* Der Auszug und die Antwort auf die Frage, ob bis dahin noch etwas offen
     sein kann (Nein heisst: ablegen). */
  auszug?: string | null;
  auszug_noch_offen?: boolean;
};

export type Abgelegt = {
  beleg_id: Kennung;
  /* Null nur beim Auszug ohne gewaehltes Haus bzw. gewaehlte Einheit. */
  objekt_id: Kennung | null;
  einheit_id: Kennung | null;
  /* Das juengere Mietverhaeltnis, wegen dessen dieser Vertrag abgelegt ist.
     Null, wenn er wegen des Auszugs abgelegt ist. */
  nachfolger_id: Kennung | null;
  auszug?: string | null;
  auszug_noch_offen?: boolean | null;
};

/* --- Die Mietanpassung (ADR 0119) --------------------------------------------
   Spiegel von lib/server/mietanpassung.ts, von Hand: die Oberflaeche darf aus
   lib/server/ nichts importieren (ADR 0045). Was hier abweicht, faellt erst am
   Bildschirm auf. */

/* Die sechs Anlaesse aus lib/beleg/pruefung.ts. Genau einer braucht die
   Zustimmung des Mieters (docs/fachwissen/mietanpassung.md, ungeprueft). */
export type Anpassungsanlass =
  | "mieterhoehung" | "vorauszahlungsanpassung" | "modernisierung"
  | "indexmiete" | "staffelmiete" | "sonstiges";

export const ANLASS_TEXT: Record<Anpassungsanlass, string> = {
  mieterhoehung: "Mieterhöhung auf die ortsübliche Vergleichsmiete",
  vorauszahlungsanpassung: "Anpassung der Betriebskostenvorauszahlung",
  modernisierung: "Erhöhung nach Modernisierung",
  indexmiete: "Indexmiete",
  staffelmiete: "Staffelmiete",
  sonstiges: "Sonstiges",
};

export type Zustimmungsstand = "nicht_noetig" | "offen" | "erteilt" | "verweigert";

/* Die drei Betraege, die eine Anpassung anfassen kann. Null heisst: nicht. */
export type Anpassungsbetraege = {
  kaltmiete_cent: number | null;
  vorauszahlung_betriebskosten_cent: number | null;
  vorauszahlung_heizkosten_cent: number | null;
};

/* Warum ein Mietverhaeltnis vorgeschlagen wird, in den Worten von vor
   ADR 0226. Der Server schickt es weiter, damit nichts bricht; gezeigt wird
   seit #469 der Satz `satz` am Kandidaten. `wohnung` und `einziges_im_haus`
   kommen nicht mehr. */
export type Zuordnungsgrund = "mieter_und_wohnung" | "mieter" | "wohnung" | "einziges_im_haus";

/* Welche der drei Zeichen passen (ADR 0226): Anschrift des Hauses, Empfaenger
   ist ein Mieter (`empfaenger_genau`: Vor- und Familienname), Datum nach dem
   Einzug. Uebersetzt aus lib/mietanpassung.ts. */
export type Anpassungszeichen = { anschrift: boolean; empfaenger: boolean; empfaenger_genau: boolean; datum: boolean };

export type Anpassungskandidat = {
  mietverhaeltnis_id: Kennung;
  einheit: string;
  nachname: string;
  grund: Zuordnungsgrund;
  /* Was zum Stichtag gespeichert ist. Null heisst: dazu gibt es keine Stufe. */
  gespeichert: Anpassungsbetraege;
  /* Blatt minus Bestand. Null heisst: nicht vergleichbar. */
  abweichung: Anpassungsbetraege;
  /* Seit ADR 0226: die Zeichen und der Satz dazu, fuer den Vermieter. */
  zeichen: Anpassungszeichen;
  satz: string;
  /* Das Objekt des Mietverhaeltnisses. Ein Schreiben ohne Objekt wird seit
     ADR 0226 in allen Objekten gesucht. */
  objekt_id: Kennung;
  /* Eine reine Bestaetigung, deren Betraege hier am Stichtag schon gelten: es
     entstuende keine Stufe. Anwenden geht nur mit anderem Datum oder Betrag. */
  aendert_nichts: boolean;
};

export type Anpassungsvorschlag = {
  beleg_id: Kennung;
  anlass: Anpassungsanlass | null;
  /* Null seit ADR 0226: das Schreiben nennt keinen Stichtag. Dann fragt die
     Belegseite das Datum ab und schickt es beim Anwenden mit. */
  gilt_ab: string | null;
  schreiben_datum: string | null;
  neu: Anpassungsbetraege;
  /* Kein Betrag in Euro gelesen, oder einer steht in Mark. Dann fragt die
     Belegseite den Betrag ab. ADR 0226. */
  betrag_fehlt: boolean;
  alt_laut_blatt: Anpassungsbetraege;
  /* Mit welchem Stand die Anpassung eingetragen wuerde. */
  zustimmung: Zustimmungsstand;
  kandidaten: Anpassungskandidat[];
  /* Vorausgewaehlt nur, wenn Anschrift, genauer Empfaenger und Datum auf
     genau ein Mietverhaeltnis passen und das Schreiben dort etwas aendert
     (ADR 0226). Sonst null. */
  vorauswahl: Kennung | null;
  /* Hinweise zum Schreiben (ADR 0219, 0226): ein zweites Schreiben in
     derselben Datei, Betraege in Mark. */
  befunde: import("@/lib/vertrag").Befund[];
  /* Der Erhoehungsbetrag, wie er auf dem Blatt steht ("um 50 EUR"), in Cent. */
  erhoehung_cent: number | null;
  /* Neue minus alte Kaltmiete, vom Server gerechnet, wo kein
     Erhoehungsbetrag auf dem Blatt steht (ADR 0437, #1422). Freiwillig. */
  erhoehung_gerechnet_cent?: number | null;
  /* Das Schreiben bestaetigt nur die geltende Miete. */
  nur_bestaetigung: boolean;
  /* Der Stichtag ist nur das Datum des Schreibens, und der Satz dazu. */
  stichtag_aus_schreiben: boolean;
  stichtag_satz: string | null;
  /* Steht kein Stichtag fest: welche Frage gestellt wird, und ihr Satz aus
     dem Katalog (ADR 0392, Punkt 7). Bei „Seit wann?“ mit gelesenem Datum
     laesst sich mit „Ab Briefdatum“ antworten (`ab_briefdatum`, ADR 0394,
     Punkt 3; #905). Freiwillig. */
  frage?: "ab_wann" | "seit_wann" | null;
  frage_satz?: string | null;
  ab_briefdatum?: boolean;
  /* Weitere offene Briefe derselben Datei, und der Brief dieses Vorschlags (ADR 0392). */
  weitere_briefe?: number;
  schreiben_id?: string;
  /* Passt kein Mietverhaeltnis, steht aber das Objekt des Schreibens fest:
     dessen Mietverhaeltnisse zur Wahl von Hand (ADR 0227). Sonst null.
     Abschrift von `Handwahl` aus lib/server/mietanpassung.ts - von dort darf
     die Oberflaeche nichts holen (ADR 0045). Freiwillig fuer den Nachbau. */
  von_hand?: Handwahl | null;
  /* Seit Issue #741: passt kein Mietverhaeltnis (`kandidaten` leer), woran
     es scheitert, mit beiden Werten je Merkmal; sonst null. Abschrift von
     `Ohnekandidat` aus lib/server/mietanpassung.ts. Freiwillig fuer den
     Nachbau. */
  ohne_kandidat?: Ohnekandidat | null;
  /* Jede Angabe mit Fundstelle und ob sie klar gelesen ist (#1177, Punkt 2).
     Freiwillig fuer den Nachbau. */
  felder?: Record<string, Anpassungsfeld>;
};

/* Woran es scheitert, wenn zu einem Schreiben kein Mietverhaeltnis
   vorgeschlagen ist (Issue #741, Form aus ADR 0294).
   - `gelesen`: was auf dem Schreiben steht, Empfaenger je "Vorname
     Nachname", die Anschrift, das Datum (JJJJ-MM-TT), mit dem verglichen wird.
   - `mietverhaeltnis`: das naechstliegende Mietverhaeltnis. `nicht_sicher`
     mit `kandidat` (eine mietverhaeltnis_id) und `abweichungen` je Merkmal
     mit beiden Werten; `mehrere` mit `kandidaten`, ohne Abweichungen;
     `nicht_sicher` ohne Kandidat, wenn keines nah liegt. Nie `sicher`.
     `satz` sagt es fertig in Worten.
   - `objekt_id`: das Objekt, unter dem "Archivieren" ablegt. Null: es steht
     keines fest, und Archivieren wird abgelehnt; warum, sagt `objekt_satz`.
   - `objekt_erkennung`: das Objekt nach der gelesenen Anschrift, dieselbe
     Form wie `objekt_erkennung` an Abrechnung und Vertrag. */
export type Ohnekandidat = {
  gelesen: { empfaenger: string[]; anschrift: import("@/lib/vertrag").GeleseneArchivanschrift; datum: string | null };
  mietverhaeltnis: import("@/lib/vertrag").Erkennung<import("@/lib/vertrag").Schreibenmerkmal>;
  objekt_id: Kennung | null;
  objekt_erkennung: import("@/lib/vertrag").Erkennung;
  objekt_satz: string | null;
};

/* Der Rumpf der Absage beim Archivieren ohne Mietverhaeltnis, wenn kein
   Objekt feststeht (Code `zustand_unmoeglich`, seit Issue #741). Steht in
   `ApiFehler.daten`; wer ihn liest, prueft die Form selbst. */
export type ArchivOhneObjekt = {
  code: "zustand_unmoeglich";
  meldung: string;
  kein_objekt: { anschrift: import("@/lib/vertrag").GeleseneArchivanschrift; objekt_erkennung: import("@/lib/vertrag").Erkennung };
};

export type Handwahl = {
  objekt_id: Kennung;
  mietverhaeltnisse: {
    mietverhaeltnis_id: Kennung;
    einheit: string;
    /* Die Mieter, wie sie am Mietverhaeltnis stehen: "Vorname Nachname". */
    mieter: string[];
    beginn: string | null;
    ende: string | null;
    gespeichert: Anpassungsbetraege;
  }[];
};

/* Was der Vermieter beim Anwenden auf der Belegseite mitschicken kann, alles
   wahlweise (ADR 0226, Festlegung 11). Ein Betragsfeld, das dasteht, ersetzt
   den gelesenen Betrag; null heisst dort: dieser Betrag bleibt, wie er ist.
   Fehlt das Feld, gilt der gelesene. Spiegel von `Anwendungsangaben` in
   lib/server/mietanpassung.ts.

   Seit Issue #741 auf zwei Knoepfen, beide aus ADR 0227: `von_hand` fuer ein
   Mietverhaeltnis aus `Anpassungsvorschlag.von_hand`, und `ohne_stufe` ohne
   Mietverhaeltnis - das Schreiben unter seinem Objekt ablegen. */
export type Anpassungsangaben = {
  gilt_ab?: string | null;
  /* Mit „Ab Briefdatum“: `gilt_ab` ist das Datum des Schreibens, der Betrag
     gilt spaetestens seit ihm (ADR 0392, Punkt 7; #905). */
  gilt_ab_briefdatum?: boolean;
  kaltmiete_neu_cent?: number | null;
  vorauszahlung_betriebskosten_neu_cent?: number | null;
  vorauszahlung_heizkosten_neu_cent?: number | null;
  ohne_stufe?: boolean;
  von_hand?: boolean;
};

/* Die Antwort auf Anwenden und Eintragen. `mietanpassung_id` ist seit
   ADR 0226 null, wenn ohne Stufe erledigt wurde; die drei Kennungen dahinter
   nennt nur das Anwenden eines Schreibens. */
export type AnpassungAngewendet = {
  mietanpassung_id: Kennung | null;
  beleg_id?: Kennung;
  objekt_id?: Kennung;
  mietverhaeltnis_id?: Kennung;
};

/* Eine Mietanpassung, die der Vermieter selbst eintraegt, ohne Schreiben
   (Issue #288). Spiegel von `Anpassungseingabe` in lib/server/mietanpassung.ts.
   Null heisst: dieser Betrag aendert sich nicht. Die bisherigen Betraege liest
   der Server selbst aus dem Bestand am Stichtag. */
export type Anpassungseintrag = {
  mietverhaeltnis_id: Kennung;
  anlass: Anpassungsanlass;
  gilt_ab: string;
  kaltmiete_neu_cent: number | null;
  vorauszahlung_betriebskosten_neu_cent: number | null;
  vorauszahlung_heizkosten_neu_cent: number | null;
};

/* Die offene Frage "Hat der Mieter zugestimmt?" - nur fuer Anlaesse, die
   eine Zustimmung brauchen, und nur solange sie unbeantwortet ist. */
export type OffeneZustimmung = {
  mietanpassung_id: Kennung;
  mietverhaeltnis_id: Kennung;
  gilt_ab: string;
  anlass: Anpassungsanlass | string;
  kaltmiete_alt_cent: number | null;
  kaltmiete_neu_cent: number | null;
};

/* Die Antwort, wie die Route sie nimmt. Beim Nein muss
   `stattdessen_kaltmiete_cent` dastehen, auch als null: null heisst, es bleibt
   beim bisherigen Betrag; eine Zahl heisst, man hat sich darauf geeinigt. */
export type Zustimmungsantwort =
  | { zugestimmt: true; am: string }
  | { zugestimmt: false; am: string; stattdessen_kaltmiete_cent: number | null };

export type ZustimmungBeantwortet = { zustimmung: Zustimmungsstand };

/* --- Die eigene Betriebskostenabrechnung (ADR 0097, 0098, 0099, 0146) -------

   Bis zum 2026-09-20 stand hier ein Spiegel von lib/server/eigene-abrechnung.ts,
   von Hand gefuehrt, mit dem Vermerk "Was hier abweicht, faellt erst am
   Bildschirm auf". Er wich an drei Stellen ab:

     - `bezugsgroesse_gesamt_text` kam am selben Tag in den Eingang des Servers
       und fehlte hier. Die Bezugsgroesse des Hauses konnte damit gar nicht
       geschickt werden, obwohl Migration 0046 die Spalte anlegt.
     - Die Fundstelle sagte hier `art: string`, der Kern gibt `string | null`.
     - `schluessel` stand hier als `Positionsschluessel`, am Server als
       `Umlageschluessel` -- zwei Namen fuer denselben Satz von acht Werten,
       weil der `Umlageschluessel` dieser Datei nur sieben kennt.

   Die Typen stehen jetzt in lib/vertrag.ts, den die Oberflaeche lesen darf,
   und werden von dort genommen. `ok` faellt dabei weg: der Server schickt es,
   aber die Seiten sollen sich auf die Huelle nicht verlassen -- sie bekommen
   die Antwort schon ausgepackt.

   Zwei Schreibweisen nebeneinander, und das ist keine Nachlaessigkeit: der
   Vorschlag je Blatt ist snake_case wie die Tabelle dahinter, die Praxis je
   Haus reicht die Zeilen des Kerns (lib/umlagepraxis.ts) unveraendert in
   camelCase durch. So steht es am Server, so steht es hier. */

export type { Probe, PraxiszeileEingang, Vorschlagsposition } from "@/lib/vertrag";

export type Abrechnungsvorschlag =
  Omit<import("@/lib/vertrag").Abrechnungsvorschlag, "ok">;

/* Die Aenderung der Vorauszahlung, die eine eigene Abrechnung ausspricht:
   Vorschlag oder Aufgabe, berechnet am Server (ADR 0325, Issue #865). Steht
   an `Abrechnungsvorschlag.vorauszahlungsaenderung` und in der Liste
   `vorauszahlungsaenderungenLesen`. */
export type { Vorauszahlungsaenderung, Vorauszahlungsbetraege, VorauszahlungsaenderungEingabe } from "@/lib/vertrag";
export type VorauszahlungsaenderungEingetragen =
  Omit<import("@/lib/vertrag").VorauszahlungsaenderungEingetragen, "ok">;
export type AbrechnungPositionEingang =
  import("@/lib/vertrag").AbrechnungPositionEingang;
export type AbrechnungUebernahmeeingabe =
  import("@/lib/vertrag").AbrechnungUebernahmeeingabe;
/* Der Verbrauchsanteil aus den Abrechnungen (ADR 0241, Issue #354): je Art
   der Wert am Objekt, der Vorschlag aus dem juengsten Dokument und der Satz
   fuer den offenen Punkt. Uebernommen wird ein Dokument, nicht eine Zahl. */
export type Verbrauchsart = import("@/lib/vertrag").Verbrauchsart;
export type Verbrauchsanteilquelle = import("@/lib/vertrag").Verbrauchsanteilquelle;
export type VerbrauchsanteilJeArt = import("@/lib/vertrag").VerbrauchsanteilJeArt;
export type Verbrauchsanteilvorschlaege = Omit<import("@/lib/vertrag").Verbrauchsanteilvorschlaege, "ok">;
export type VerbrauchsanteilUebernommen = Omit<import("@/lib/vertrag").VerbrauchsanteilUebernommen, "ok">;
/* Die Wohnflaeche aus den eigenen Abrechnungen (ADR 0356, Punkt 2, Issue
   #1029). Ein Vorschlag je Einheit ohne Flaeche, wie ihn das Hindernis
   `keine_wohnflaeche` traegt. Die Antworten der beiden Routen stehen am
   Server in lib/server/wohnung-der-abrechnung.ts (`Wohnflaechennachgezogen`,
   `Wohnflaecheuebernommen`), nicht in lib/vertrag.ts; hier von Hand
   gespiegelt, ohne `ok`. */
export type Flaechenvorschlag = import("@/lib/wohnflaeche").Flaechenvorschlag;
export type Wohnflaechennachzug = {
  objekt_id: Kennung;
  /* Was der Server eben still eingetragen hat. */
  eingetragen: Flaechenvorschlag[];
  /* Die uebrigen, mit „prüfen“. */
  vorschlaege: Flaechenvorschlag[];
};
export type WohnflaecheUebernommen = {
  einheit_id: Kennung;
  wohnflaeche_m2: number;
  wohnflaeche_herkunft: "abrechnung";
  beleg_id: Kennung | null;
};

/* Mieterhoehungsschreiben und fruehere Vertraege: offene Aufgabe oder im
   Archiv (ADR 0227, Issue #495). Die Saetze kommen vom Server. */
export type Dokumentgruppe = import("@/lib/vertrag").Dokumentgruppe;
export type Schreibaufgabe = import("@/lib/vertrag").Schreibaufgabe;
export type Archiveintrag = import("@/lib/vertrag").Archiveintrag;
export type Archiveinstufung = import("@/lib/vertrag").Archiveinstufung;
export type SchreibenEingeordnet = Omit<import("@/lib/vertrag").SchreibenEingeordnet, "ok">;
export type Zurueckgeholt = Omit<import("@/lib/vertrag").Zurueckgeholt, "ok">;
/* Antwort von `belegObjektZurueck` (ADR 0352): das Dokument liegt wieder am
   Objekt, mit dem es hochgeladen wurde. Der Server fuehrt den Typ in
   lib/server/vorbelegtes-objekt.ts, nicht im Vertrag; hier ohne `ok`. */
export type ObjektZurueckgestellt = { beleg_id: Kennung; objekt_id: Kennung };

/* Die Rechnungen eines Stapels aus „Objekt anlegen“, die der Server ihrem
   Objekt zugeordnet hat (ADR 0481). `entschieden` falsch: ein Mietvertrag des
   Stapels ist noch offen, und es ist nichts geschehen. */
export type StapelZugeordnet = Omit<import("@/lib/vertrag").StapelZugeordnet, "ok">;
/* Der offene Stapel aus „Objekt anlegen“, vom Server hergeleitet (ADR 0481). */
export type OffenerStapel = Omit<import("@/lib/vertrag").OffenerStapel, "ok">;

/* Eine eigene Abrechnung, die zu keinem Objekt gehoert, liegt im Archiv
   (ADR 0391, Issue #942). */
export type AbrechnungArchiviert = Omit<import("@/lib/vertrag").AbrechnungArchiviert, "ok">;
export type AbrechnungUebernommen =
  Omit<import("@/lib/vertrag").AbrechnungUebernommen, "ok">;
/* Gespeicherte Werte einer uebernommenen Abrechnung berichtigen (ADR 0240,
   ADR 0263): Haus, Wohnung, Zeitraum, Vorauszahlung, Saldo und Betraege je
   Zeile. Bestaetigt nichts. Issue #529, #570. */
export type AbrechnungBerichtigung = import("@/lib/vertrag").AbrechnungBerichtigung;
export type Positionsberichtigung = import("@/lib/vertrag").Positionsberichtigung;
export type AbrechnungBerichtigt =
  Omit<import("@/lib/vertrag").AbrechnungBerichtigt, "ok">;
export type Praxisvorschlag =
  Omit<import("@/lib/vertrag").Praxisvorschlag, "ok">;
export type PraxisUebernommen =
  Omit<import("@/lib/vertrag").PraxisUebernommen, "ok">;
export type Praxisstand =
  Omit<import("@/lib/vertrag").Praxisstand, "ok">;
/* Die gespeicherten Werte eines uebernommenen Blattes, im Praxisvorschlag
   (`eckdaten`, Issue #476). */
export type Blatteckdaten = import("@/lib/vertrag").Blatteckdaten;
/* Antwort auf `uebernahmeBestaetigen(id)`: ein ohne Pruefbildschirm
   uebernommenes Blatt ist jetzt geprueft (ADR 0206, Punkt 6). */
export type UebernahmeBestaetigt = Omit<import("@/lib/vertrag").UebernahmeBestaetigt, "ok">;
export type { GeltendeZeile } from "@/lib/umlagepraxis";

/* Der Rumpf von `umlagepraxisBestaetigen(objektId, jahr, …)`. Das Jahr steht
   im Pfad und nicht im Rumpf -- die Route setzt es ein. Deshalb `Omit` und
   kein eigener Typ: sonst waere es wieder eine Abschrift, die auseinander
   laufen kann. */
export type PraxisUebernahmeeingabe =
  Omit<import("@/lib/vertrag").PraxisUebernahmeeingabe, "jahr">;

/* Die Zeile der Praxis, ihre Auffaelligkeiten und die Herkunft kommen aus dem
   Kern: lib/umlagepraxis.ts liegt direkt unter lib/ und darf importiert
   werden. tsc haelt damit den Vertrag - eine neue Auffaelligkeit ohne Satz in
   app/texte/ ist ein Uebersetzerfehler. */
export type { Vorlage, Auffaelligkeit, Herkunft } from "@/lib/umlagepraxis";

/* Eine abgeschickte Station des gefuehrten Uploads (ADR 0080). Erst danach
   liest der Server die Blaetter dieser Station. */
export type Stufenabschluss = {
  stufe: Uploadart;
  abgeschlossen_am: string;
};

/* ---------------------------------------------------------------------------
   Der gefuehrte Upload der Einrichtung.

   Die Art sagt, in welchem Teilschritt eine Datei hochgeladen wurde.

   Sie ist seit ADR 0074 KEINE reine Groesse der Oberflaeche mehr: der Server
   haelt sie als `beleg.erklaerte_art` fest (Migration 0027) und benutzt sie
   als Vorauswahl fuer den Fragebogen, mit dem gelesen wird.

   Was hier bis zum 2026-09-09 stand, war an drei Stellen ueberholt. Die
   Tabelle `beleg` fuehrt sehr wohl eine Dokumentart, seit Migration 0019. Die
   Liste der Arten ist mit ADR 0040 entschieden und nicht offen. Und sie steht
   nicht mehr im Rechnungsschema, sondern in lib/beleg/feldverzeichnis.ts.

   Was weiterhin gilt und wichtiger ist als die Korrektur: **Stufe und
   Dokumentart sind nicht dasselbe, in keine Richtung.** Vier Stufen hier gegen
   sechzehn Arten dort. "betriebskostenabrechnung" als Stufe kann ein
   Messdienstpaket meinen, die Abrechnung eines Verwalters oder die eigene
   ausgehende an einen Mieter — und die letzte ist ein Sperrfach, aus dem nie
   eine Kostenzeile entstehen darf. Die Stufe grenzt ein und ersetzt nie.
   Weichen beide voneinander ab, wird das ein Befund und nicht still
   aufgeloest. Siehe lib/vertrag.ts fuer die sechzehn Arten.

   Eine fuenfte Stufe ist eine Aenderung an drei Stellen: hier, in
   lib/beleg/weiche.ts und in der Regel von Migration 0027.
   --------------------------------------------------------------------------- */

export type Uploadart =
  | "mietvertrag"
  | "betriebskostenabrechnung"
  | "rechnung"
  /* Unterlagen, aus denen die Stammdaten eines Hauses hervorgehen -
     Teilungserklaerung, Wohnflaechenberechnung, Energieausweis. Sie werden
     beim Anlegen eines Objekts hochgeladen, und welches Dokument genau
     vorliegt, entscheidet spaeter die Erkennung, nicht der Nutzer. */
  | "stammdaten";

export const UPLOADART_TEXT: Record<Uploadart, string> = {
  mietvertrag: "Mietvertrag",
  betriebskostenabrechnung: "Betriebskostenabrechnung",
  rechnung: "Rechnung",
  stammdaten: "Unterlage zum Objekt",
};

export type Uploadstand = {
  /* null heisst: noch nicht gefragt. false heisst: der Nutzer gibt selbst ein. */
  opt_in: boolean | null;
  /* Wann der Nutzer das Gelesene bestaetigt hat (Teilschritt 6). */
  bestaetigt_am: string | null;
  mietvertraege: Kennung[];
  /* Betriebskostenabrechnungen haengen an einem Objekt: objekt_id -> Belege. */
  abrechnungen: Record<Kennung, Kennung[]>;
  rechnungen: Kennung[];
  /* Unterlagen zum Haus (Teilungserklaerung, Wohnflaechenberechnung,
     Energieausweis). Sie tragen keine Kosten und erscheinen deshalb NICHT in
     der Rechnungsliste. */
  stammdaten: Kennung[];
};

/* Der Schluessel, mit dem eine Position tatsaechlich gerechnet wird: die
   Antwort "nicht umlagefaehig" schlaegt den gewaehlten Schluessel
   (wirksamerSchluessel in lib/rechnen.ts:91). null = nicht gewaehlt. */
export function wirksamerSchluessel(p: Pick<Kostenpositionseingabe, "umlageschluessel" | "klaerung_antwort">): Positionsschluessel | null {
  if (p.klaerung_antwort === "nicht_umlagefaehig") return "nicht_umlagefaehig";
  return p.umlageschluessel;
}

/* Was an einem Beleg noch offen ist - im Wortlaut der Meldungen aus
   lib/modell.ts (offenePunkte) und lib/rechnen.ts (hindernisse). Leer heisst:
   der Beleg kann in eine Abrechnung. */
export function belegOffen(b: Beleg, { aufstellung = false }: { aufstellung?: boolean } = {}): string[] {
  /* Seit #1403 kennt der Beleg es selbst; die Maske kann es aus der
     Vorbelegung noch zusaetzlich geben, solange der Beleg ungespeichert ist. */
  const istAufstellung = aufstellung || b.aufstellung === true;
  const offen: string[] = [];
  if (!b.objekt_id) offen.push("Objekt auswählen");
  if (!b.lieferant.trim()) offen.push("Von wem die Rechnung stammt");
  /* Eine Aufstellung traegt kein eines Datum: das Jahr kommt aus der Zahlung
     (ADR 0429, #1376). Ob ein Blatt eine ist, sagt die Lesung; seit #1403
     traegt der Beleg es mit (`aufstellung`). */
  if (!b.rechnungsdatum && !istAufstellung) offen.push("Rechnungsdatum");
  if (b.bruttobetrag_cent == null) offen.push("Gesamtbetrag der Rechnung");
  /* Eine Unterlage ueber 0,00 € hat keine Kostenart: es entsteht keine
     Kostenzeile (ADR 0260, Issue #586). */
  if (b.positionen.length === 0 && b.bruttobetrag_cent !== 0) offen.push("Mindestens eine Kostenart");
  b.positionen.forEach((p, i) => {
    const nr = `Position ${i + 1}`;
    const k = kostenart(p.kostenart_code);
    /* Was nicht umgelegt wird, braucht keine Kostenart (ADR 0495, #1645). */
    if (!k && p.umlageschluessel !== "nicht_umlagefaehig") offen.push(`${nr}: Kostenart auswählen`);
    if (k?.umlagefaehigkeit === "klaerung_erforderlich" && p.klaerung_antwort === "") offen.push(`${nr}: Rückfrage beantworten`);
    /* Der Verteilerschluessel ist beim Pruefen der Rechnung nicht mehr
       Pflicht: die Abrechnung legt ihn gesammelt zur Durchsicht vor
       (ADR 0254, Issue #581). Bis zum 2026-10-04 stand hier "wie wird
       verteilt?". */
    /* Seit ADR 0357 (#864) auch mehrere Einheiten mit Anteilen: dann ist
       `einheit_id` leer, und es genuegt ein Anteil ueber 0. Ein Vergleich,
       keine Rechnung. */
    if (p.umlageschluessel === "direktzuordnung" && !p.einheit_id && !Object.values(p.anteile_je_einheit ?? {}).some((a) => a > 0)) {
      offen.push(`${nr}: Einheit nennen`);
    }
  });
  /* Ohne Klick uebernommen (ADR 0315, #845): sie zaehlt schon. Offen ist
     sie nicht. */
  if (!b.vom_nutzer_geprueft && b.uebernahme !== "ungeprueft") offen.push("Als geprüft speichern");
  return offen;
}

/* Zahl der Belege mit offenen Punkten. Fuer Hinweis und Navigationszaehler;
   ein eigener Aufruf, damit die Leiste nicht die ganze Liste laden muss. */
export type Pruefbedarf = { anzahl: number };

/* --- Abrechnung ------------------------------------------------------------
   Entwurf einer Abrechnung je Objekt und Jahr. Die Positionen entstehen aus
   den Buchungen mit Objekt und Kategorie; Schluessel und Umlagefaehigkeit
   sind je Position aenderbar. Das Rechnen selbst - die Verteilung auf die
   Mietverhaeltnisse - liegt im Backend (lib/abrechnung) und ist von hier
   nicht erreichbar. Auch die Summe der umlagefaehigen Positionen kommt vom
   Server (`umlagefaehig_gesamt_cent`, Issue #511): sie ist keine einfache
   Addition, eine vom Messdienst gedeckte Heizzeile zaehlt nicht (ADR 0259). */

/* -> Enum umlageschluessel (Migration 0001), ohne 'nicht_umlagefaehig':
   das ist hier das Kontrollkaestchen. */
export type Umlageschluessel =
  | "wohnflaeche"
  | "personen"
  | "einheiten"
  | "verbrauch"
  | "miteigentumsanteile"
  | "externe_abrechnung"
  | "direktzuordnung";

export const UMLAGESCHLUESSEL_TEXT: Record<Umlageschluessel, string> = {
  wohnflaeche: "Wohnfläche",
  personen: "Personen",
  einheiten: "Einheiten",
  /* Selbst abgelesen, nicht der Messdienst (ADR 0289, #671). */
  verbrauch: "Verbrauch, eigene Zähler",
  miteigentumsanteile: "Miteigentumsanteile",
  externe_abrechnung: "externe Abrechnung",
  direktzuordnung: "Direktzuordnung",
};

/* Ein Satz je Schluessel fuer das Dokument: "Verteilerschluessel je
   Kostenart, genannt und erlaeutert" (Board). Kurzfassung von
   SCHLUESSEL_HILFE in lib/katalog.ts des Backends; beim Belege-Umbau
   angleichen. Keine Rechtsangaben. */
export const UMLAGESCHLUESSEL_ERLAEUTERUNG: Record<Umlageschluessel | "nicht_umlagefaehig", string> = {
  wohnflaeche: "im Verhältnis der Wohnflächen",
  personen: "nach der Zahl der Personen, monatsgenau",
  einheiten: "zu gleichen Teilen je Einheit",
  /* Seit ADR 0289 (#671, #710): selbst abgelesene Wasserzaehler, nicht der
     Messdienst - der heisst "externe Abrechnung". */
  verbrauch: "nach selbst abgelesenen Wasserzählern",
  miteigentumsanteile: "nach dem Anteil aus der Teilungserklärung",
  externe_abrechnung: "vom Messdienst bereits verteilt, unverändert übernommen",
  direktzuordnung: "trifft nur diese Einheit",
  nicht_umlagefaehig: "wird nicht umgelegt, trägt der Vermieter",
};

/* -> Enum abrechnungsstatus (0001, 'final' seit 0009 'geprueft'). */
export type Abrechnungsstatus = "entwurf" | "geprueft" | "versendet" | "ersetzt";

/* Eine Kostenposition, wie die Abrechnung sie sieht - je Rechnung, nicht je
   Kostenart summiert: so gibt der Rechenkern sie als Kostenzeile herein
   (abrechnung.ts:26). Schluessel und Umlagefaehigkeit werden an der Position
   des Belegs geaendert; die Tabelle zeigt sie nur. */
export type Abrechnungsposition = {
  id: Kennung;                              // = kostenposition.id
  beleg_id: Kennung;
  kostenart_code: string;
  kostenart: string;                        // Bezeichnung aus dem Katalog
  lieferant: string;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  betrag_cent: number;
  umlageschluessel: Positionsschluessel | null; // wirksamer Schluessel; null = nicht gewaehlt
  umlagefaehig: boolean;                    // wirksamer Schluessel gesetzt und nicht 'nicht_umlagefaehig'
  geprueft: boolean;                        // beleg.vom_nutzer_geprueft
  /* Die Zeile gehoert mit anderen zu einer Zeile im Brief (#1196, ADR 0371):
     die Kostenliste zeigt die Gruppe als eine Zeile mit der Summe vom Server,
     und ein Schluessel gilt fuer alle ihre Zeilen. Fehlt oder null: fuer sich. */
  gruppe?: import("@/lib/vertrag").Kostengruppe | null;
  /* Ohne Karte uebernommen und noch ungeprueft (ADR 0315, Punkt 2): die
     Zeile zaehlt, und mit der Freigabe gilt die Rechnung als geprueft.
     Gezeigt wird es nicht: ADR 0384, Punkt 3, Ungesehenes wird nicht
     markiert. Freiwillig, weil der Nachbau es nicht baut. */
  ungeprueft_uebernommen?: boolean;
  /* Die gesammelte Durchsicht der Schluessel (ADR 0254): woher der Schluessel
     stammt (`eigene_abrechnung` gilt erst nach der Durchsicht), wann er
     durchgesehen wurde, und was vorbelegt waere bzw. der Katalog anbietet.
     Freiwillig, weil der Nachbau sie nicht baut; der Server schickt sie. */
  schluessel_herkunft?: "eigene_abrechnung" | "vermieter" | null;
  schluessel_durchgesehen_am?: string | null;
  vorlage?: import("@/lib/vertrag").Schluesselvorlage;
  /* Wie der Katalog die Kostenart einstuft, der Pruefhinweis der Zeile und
     wann der Vermieter bestaetigt hat, dass eine nie umlagefaehige Kostenart
     trotzdem verteilt wird (ADR 0288, Issue #670). Freiwillig, weil der
     Nachbau sie nicht baut; fehlen sie, gibt es keinen Hinweis. */
  kostenart_umlagefaehigkeit?: "ja" | "nein" | "klaerung_erforderlich";
  pruefhinweis?: { text: string; rechtsgrundlage: string | null; geprueft: false } | null;
  umlage_bestaetigt_am?: string | null;
  /* Die Antwort auf die Rueckfrage zur Umlagefaehigkeit, die der Vermieter
     beim Pruefen der Rechnung gegeben hat (ADR 0317, #790). Null: keine
     Rueckfrage, oder vor Migration 0100 bestaetigt. Wechselt der Schluessel
     in der Durchsicht, zieht der Server sie nach. Freiwillig wie die Felder
     darueber. */
  klaerung_antwort?: import("@/lib/vertrag").Klaerungsantwort | null;
};

/* Die Antwort auf `umlageBestaetigen` (ADR 0288). */
/* Seit ADR 0316 mit der Warnung (`nie_umlagefaehig`, `rechtsgrundlage`);
   freiwillig, weil der Nachbau sie nicht liefert. */
export type Umlagebestaetigt = { id: Kennung; beleg_id: Kennung; umlage_bestaetigt_am: string } & Partial<import("@/lib/vertrag").Umlagewarnung>;

/* Die vier Schritte des Abrechnungslaufs, in Reihenfolge. Das Board hat
   vier Abschnitte; alles, was das System allein kann, ist in die Schritte
   eingefaltet. Noch ohne Spalte: wo der Lauf steht, ist heute nur im Mock. */
export const LAUFSCHRITTE = [
  { schluessel: "pruefen", text: "Prüfen" },
  { schluessel: "kosten", text: "Kosten" },
  { schluessel: "bestaetigen", text: "Bestätigen" },
  { schluessel: "abschluss", text: "Abschluss" },
] as const;

export type Laufschritt = (typeof LAUFSCHRITTE)[number]["schluessel"];

/* Zwei oder mehr Positionen der Abrechnung, die dieselbe Rechnung sein
   koennten: gleiche Kostenart, gleicher Betrag, ueberlappender Zeitraum,
   verschiedene Belege. Die Regel wohnt im Kern (lib/doppelerfassung.ts,
   ADR 0130); der Typ kommt von dort und wird nicht abgeschrieben. Ein
   Verdacht, keine Feststellung - und keine Sperre. → Issue #285, ADR 0178 */
export type { Doppelbefund } from "@/lib/doppelerfassung";

export type Abrechnung = {
  id: Kennung;
  /* Der am weitesten erreichte Schritt; null = Lauf nicht begonnen. */
  lauf_schritt: Laufschritt | null;
  objekt_id: Kennung;                       // -> abrechnung.objekt_id
  objekt_bezeichnung: string;
  anzahl_einheiten: number;
  zeitraum_von: string;                     // -> abrechnung.zeitraum_von
  zeitraum_bis: string;                     // -> abrechnung.zeitraum_bis
  /* Ob zu jeder Kostenart der letzten Abrechnung eine Rechnung da ist, und
     ab wann sie spaetestens als erstellbar gilt (ADR 0406, Punkt 2). Vom
     Server; fehlt beides, im Nachbau, gilt nur die Nachfrist nicht. */
  vorjahresarten_belegt?: boolean | null;
  nachfrist_ende?: string;
  /* Der Name, „2025“ oder „2024/2025“ (ADR 0369, Punkt 5). Freiwillig fuer
     den Nachbau; anzeigen ueber `abrechnungsjahr` (format.ts). */
  jahr_bezeichnung?: string;
  status: Abrechnungsstatus;                // -> abrechnung.status
  /* Abgeschlossen: jedes Mietverhaeltnis des geltenden Standes hat eine
     freigegebene Fassung, und bei keinem ist eine neue in Arbeit. Der
     Versand zaehlt nicht (ADR 0283, Issue #643). Nicht dasselbe wie
     `status`, der den Rechenstand meint und `entwurf` bleibt. Startseite,
     Liste, Kopf und Abschluss lesen es hier und zaehlen nicht selbst. */
  abgeschlossen: boolean;
  positionen: Abrechnungsposition[];
  /* Der Server rechnet sie in lib/server/pruefung.ts (Issue #137, Punkt 3),
     der Mock mit derselben Regel des Kerns. */
  doppelbefunde: import("@/lib/doppelerfassung").Doppelbefund[];
  /* Die Frist wie in `Pruefung`, aus derselben Rechnung am Server (`fristZu`
     in lib/server/pruefung.ts). Seit Issue #491 in der Liste, damit eine
     Seite mit vielen Objekten nicht je Objekt eine Pruefung laden muss.
     Freiwillig, weil nur die Liste sie traegt (`abrechnungenAuflisten`,
     `abrechnungLaden`), nicht die Antworten der uebrigen Aufrufe. */
  frist_ende?: string;
  frist_abgelaufen?: boolean;
  tage_bis_frist?: number;                  // negativ, wenn abgelaufen
  /* Ob der Zeitraum zu Ende ist, vom Server nach deutscher Zeit (#1040):
     die Liste stellt beendete Zeitraeume zuerst. */
  zeitraum_beendet?: boolean;
  /* Was umgelegt wird, vor dem Vorwegabzug, und der Vorwegabzug selbst, in
     Cent (Issue #511, ADR 0148, ADR 0259). Die Oberflaeche zeigt beide und
     rechnet nicht mit ihnen. */
  umlagefaehig_gesamt_cent: number;
  vorwegabzug_gesamt_cent: number;
};

export type Positionsaenderung = {
  umlageschluessel?: Umlageschluessel | null;
  umlagefaehig?: boolean;
};

/* --- Schritt "Pruefen" des Abrechnungslaufs ------------------------------
   Alles, was das System vor dem Rechnen allein pruefen kann, in einer
   Antwort: Zeitraum, Frist, Vollstaendigkeit der Kostenarten, die Einheiten
   mit dem, was aus den Stammdaten ableitbar ist. Der Nutzer bestaetigt nur.
   Was er bestaetigt hat, liegt noch ohne Spalte im Schema. */

/* Womit die Kostenarten verglichen werden, in dieser Rangfolge (wortgleich
   mit lib/vertrag.ts, seit dem 2026-09-15 dreistufig):
     praxis  - die vom Vermieter bestaetigte Umlagepraxis dieses Hauses
               (ADR 0097): er hat sie selbst bestaetigt und begruendet.
     vorjahr - die Kostenarten, die im Vorjahr tatsaechlich gebucht wurden.
     katalog - der Katalog der Betriebskostenverordnung (Migration 0002) als
               blosser Anhalt: was es geben KANN, nicht, was es geben muss.
   Entscheidung vom 2026-09-03 zu Punkt 5 des Boards, erweitert mit ADR 0097. */
export type Vollstaendigkeitsquelle = "praxis" | "vorjahr" | "katalog";

/* Ein Mietverhaeltnis im Abrechnungszeitraum, wie es die Checkliste zeigt:
   vorbelegt aus den Stammdaten, vom Nutzer zu bestaetigen. Personen und
   Vorauszahlung sind die Stufen, die zu Beginn des Nutzungsteils im Zeitraum
   gelten (`nutzung_von`), die Listen alle Stufen darin (lib/vertrag.ts). */
export type Pruefmietverhaeltnis = {
  id: Kennung;
  einheit_bezeichnung: string;
  bezeichnung: string;
  beginn: string;
  ende: string | null;
  nutzung_von: string;                 // auf den Zeitraum beschnitten
  nutzung_bis: string;
  personen_hundertstel: number | null;
  vorauszahlung_monat_cent: number | null;
  /* Freiwillig, weil der Mock sie nicht baut; der Server schickt sie immer. */
  personen_stufen?: { ab: string; hundertstel: number }[];
  vorauszahlung_stufen?: { ab: string; monat_cent: number }[];
  bestaetigt: boolean;
  /* Die Vorauszahlung laut juengster eigener Abrechnung neben der aus den
     Stufen, Summen ueber denselben Zeitraum; nur wenn sie abweichen, sonst
     null. Ein Hinweis fuer Schritt 1, er sperrt nichts (ADR 0356, Punkt 3,
     Issue #919). Freiwillig, solange die Oberflaeche ihn nicht fuehrt. */
  vorauszahlung_vergleich?: Vorauszahlungsvergleich | null;
};

export type Pruefung = {
  zeitraum_von: string;
  zeitraum_bis: string;
  zeitraum_beendet: boolean;
  frist_ende: string;                  // -> abrechnung.frist_ende, generierte Spalte
  frist_abgelaufen: boolean;
  tage_bis_frist: number;              // negativ, wenn abgelaufen
  /* Gruende, aus denen nicht gerechnet werden kann - die Regeln aus
     hindernisse() in lib/rechnen.ts des Backends, soweit sie Stammdaten
     betreffen. Leer heisst: es laesst sich rechnen, nicht: es ist geprueft. */
  hindernisse: string[];
  /* Dieselben Hindernisse als Befunde des Servers, je mit dem, woran sie
     haengen (Mietverhaeltnis, Beleg, Einheiten). Seit dem 2026-10-04, damit
     die Seite zu jedem Hindernis den Weg zur Behebung zeigen kann; vorher
     standen nur Saetze da. In derselben Reihenfolge wie `hindernisse`. */
  befunde: import("@/lib/vertrag").Serverhindernis[];
  /* Dieselben Hindernisse je Art als eine Frage mit der Liste der Faelle
     (ADR 0374, #976): Monat der Zahlung, Schluessel je Kostenart, fehlende
     Vorauszahlungen. `befunde` bleibt daneben vollstaendig. Freiwillig, weil
     der Nachbau sie nicht baut; der Server schickt sie immer. */
  gebuendelt?: import("@/lib/vertrag").Hindernisbuendel[];
  /* Bestaetigte Zeilen, die nicht eingehen, und Hinweise zur Abrechnung
     (ADR 0259). Der Server schickt beides immer; bis zum 2026-10-04 zeigte
     sie keine Seite. */
  ausgelassen?: import("@/lib/vertrag").AusgelasseneZeile[];
  hinweise_abrechnung?: import("@/lib/vertrag").Abrechnungshinweis[];
  vollstaendigkeit: {
    quelle: Vollstaendigkeitsquelle;
    fehlend: string[];                 // erwartete Kostenarten ohne Position
    bestaetigt: string[];              // davon vom Nutzer als "keine Kosten" bestaetigt
  };
  mietverhaeltnisse: Pruefmietverhaeltnis[];
  /* Was dem Versand an die Mieter fehlt, als Hinweis ohne Sperre (ADR 0369,
     Punkt 3; #1040): dieselben Maengel wie beim Erzeugen. Leer: nichts. */
  ausgangsmaengel?: import("@/lib/vertrag").Ausgangsmangel[];
  /* Das Konto aus der alten Abrechnung des Hauses, zum Uebernehmen auf Klick
     (ADR 0369, Punkt 4). Null: keins. */
  zahlungskonto_vorschlag?: import("@/lib/vertrag").Zahlungskontovorschlag | null;
  /* Absender und Kontoinhaber verschieden (#1196): ein Hinweis, der nichts
     anhaelt. Null: gleich oder kein Kontoinhaber eingetragen. */
  kontoinhaber_weicht_ab?: import("@/lib/vertrag").Kontoinhaberabweichung | null;
};

/* --- Schritt "Kosten": Zahlungen je Mietverhaeltnis ------------------------
   Soll ist die Vorauszahlung laut Vertrag fuer den Zeitraum, aus den Stufen
   (vorauszahlung_zeitraum) summiert - nur lesen. Ist die eingegangene Summe
   (-> zahlung, summiert); ohne Bankanbindung traegt der Vermieter sie selbst
   ein und bestaetigt sie damit. Die Differenz rechnet die Datenquelle. */

export type Zahlungsstand = "vollstaendig" | "rueckstand" | "ueberzahlung" | "offen";

export type Zahlungsmietverhaeltnis = {
  mietverhaeltnis_id: Kennung;
  einheit_bezeichnung: string;
  bezeichnung: string;
  soll_cent: number;
  ist_cent: number | null;
  differenz_cent: number | null;       // ist - soll; positiv = Ueberzahlung
  stand: Zahlungsstand;
  quelle: "bank" | "vermieter";
  /* "Vollstaendig gezahlt" vermerkt (ADR 0303, Issue #757): als geleistet
     gilt der vereinbarte Betrag, auch wenn er spaeter berichtigt wird; in
     `ist_cent` steht der von heute. Freiwillig fuer den Nachbau. */
  vollstaendig?: boolean;
  /* Die Vorauszahlung gilt als gezahlt, weil in den Finanzen die ganze Miete
     des Jahres bestaetigt ist (ADR 0399, Punkt 5; #702). Freiwillig fuer den
     Nachbau. */
  vorauszahlung_aus_miete?: boolean;
  /* Woher die Vorauszahlung im Zeitraum stammt (#919, #1150): „laut Vertrag“
     nur bei `vertrag`. `gemischt`: die Stufen haben verschiedene Herkunft,
     welche, sagt `vorauszahlung_stufen`. Null: keine Stufe. Freiwillig fuer
     den Nachbau; der Server schickt beides immer. */
  vorauszahlung_herkunft?: import("@/lib/vertrag").Vorauszahlungsherkunft | "gemischt" | null;
  vorauszahlung_stufen?: import("@/lib/vertrag").Vorauszahlungsstufenherkunft[];
};

export type Zahlungen = {
  bank_angebunden: boolean;
  mietverhaeltnisse: Zahlungsmietverhaeltnis[];
  einheiten_ohne_mietverhaeltnis: string[]; // Leerstand im Zeitraum, nur zur Anzeige
};

/* Ein Betrag (`ist_cent`, null loescht) oder "vollstaendig gezahlt" -
   beides zusammen weist der Server ab (ADR 0303). */
export type Zahlungsaenderung =
  | { ist_cent: number | null; vollstaendig?: undefined }
  | { vollstaendig: true; ist_cent?: undefined };

/* --- Selbst abgelesene Wassermengen (ADR 0289, Issue #710) -------------------
   Je Objekt und Abrechnungsjahr, in ganzen Litern: 42,5 m³ sind 42500.
   Umgewandelt wird mit `lib/menge.ts`. Das Speichern ersetzt den ganzen Stand
   des Jahres; was nicht mitgeht, ist danach weg. */
export type Verbrauchsmengenansicht = Omit<import("@/lib/vertrag").Verbrauchsmengenansicht, "ok">;
export type Verbrauchsmengeneingaben = import("@/lib/vertrag").Verbrauchsmengeneingaben;

/* --- Schritt "Kosten": der Vorwegabzug fuer gewerbliche Einheiten (ADR 0148)
   Je Kostenart der Betrag, der auf das Gewerbe entfaellt, mit der Quelle der
   Zahl. Die Software rechnet ihn nicht aus und schlaegt ihn nicht vor; ob
   das Objekt ueberhaupt Gewerbe hat, sagt der Server (`hat_gewerbe`), damit
   die Regel nicht ein zweites Mal hier steht. Die Typen kommen aus dem
   Vertrag, damit der Uebersetzer beide Seiten gegeneinander haelt.
   → Issue #158 */
export type {
  Abzugsquelle,
  Vorwegabzugseingabe,
  Vorwegabzugszeile,
  Vorwegabzugsansicht,
} from "@/lib/vertrag";
export { ABZUGSQUELLEN } from "@/lib/vertrag";

/* Die vier Quellen in der Rangfolge, die die Gerichte verlangen: getrennte
   Erfassung vor Aufteilung nach Flaeche. Die Reihenfolge hier ist die der
   Auswahlliste. */
export const ABZUGSQUELLE_TEXT: Record<import("@/lib/vertrag").Abzugsquelle, string> = {
  eigene_rechnung: "Eigene Rechnung des Gewerbes",
  zwischenzaehler: "Zwischenzähler",
  angabe_dritter: "Angabe eines Dritten",
  flaeche: "Aufteilung nach Fläche",
};

/* --- Schritt "Abschluss": Einnahmen bestaetigen (ADR 0077) -----------------
   Was die Mietverhaeltnisse im Zeitraum zu zahlen hatten - Kaltmiete und
   beide Vorauszahlungen, anteilig ueber die Stufen - und ob der Vermieter
   bestaetigt hat, dass es so eingegangen ist. Ohne Bankanbindung ist seine
   Angabe die einzige Quelle, wie beim Zahlungsstand (ADR 0070).

   Die Zeilen sind wortgleich `SollEinnahmen` aus lib/abrechnung/abrechnung.ts
   (camelCase wie das Rechenergebnis, aus demselben Grund: sie kommen aus dem
   Rechenkern und werden nicht umgeschrieben). Die Summe rechnet die
   Datenquelle, die Seite addiert nichts.

   Die Route dazu gibt es noch nicht (Issue #47). Die Form ist die im Issue
   vorgeschlagene: `GET`/`PUT .../einnahmen`, das PUT traegt `{ bestaetigt }`
   und antwortet wie das GET. -> abrechnung.einnahmen_bestaetigt_am und
   abrechnung.einnahmen_bestaetigt_soll_cent (Migration 0030). */

export type Solleinnahme = {
  mietverhaeltnisId: Kennung;
  bezeichnung: string;
  tage: number;                        // im Zeitraum; 0 = gar nicht
  /* Null ist hier "unbekannt", nicht "nichts zu zahlen": `mieteBekannt`
     sagt, welches von beidem. Ohne Mietstufe bleibt die Summe unvollstaendig. */
  kaltmieteCent: number;
  mieteBekannt: boolean;
  vorauszahlungBetriebskostenCent: number;
  vorauszahlungHeizkostenCent: number;
  gesamtCent: number;                  // Miete und beide Vorauszahlungen
};

/* Ein Mietverhaeltnis, fuer das nicht gerechnet werden konnte. Aus dem
   Vertrag, nicht gespiegelt. → ADR 0142, Issue #102 */
export type { Einnahmenluecke } from "@/lib/vertrag";

export type Einnahmen = {
  zeilen: Solleinnahme[];
  /**
   * Was nicht gerechnet werden konnte. Leer ist der Normalfall.
   *
   * Bis zum 2026-09-21 kannte die Oberflaeche das Feld nicht, und deshalb gab
   * der Server bei einer Luecke gar keine Ansicht heraus, sondern die Absage
   * `nicht_rechenbar`: eine Liste ohne die fehlende Wohnung, eine zu niedrige
   * Summe darunter und ein Haken daneben waeren schlechter als eine ehrliche
   * Absage gewesen. Jetzt steht die Luecke neben den Zeilen, die in Ordnung
   * sind, und **solange sie nicht leer ist, geht der Haken nicht**.
   * → ADR 0142, Folgen vom 2026-09-20, Issue #102
   */
  luecken: Einnahmenluecke[];
  soll_cent: number;                   // Summe der gesamtCent, von der Datenquelle gerechnet
  bestaetigt_am: string | null;        // -> abrechnung.einnahmen_bestaetigt_am
  bestaetigt_soll_cent: number | null; // -> abrechnung.einnahmen_bestaetigt_soll_cent
};

/* --- Rechenergebnis ---------------------------------------------------------
   Wortgleich die Ergebnisform des Rechenkerns, lib/abrechnung/abrechnung.ts
   Zeilen 62 bis 101 im Backend - camelCase wie dort, absichtlich die einzige
   Stelle in dieser Datei: das Ergebnis wird als abrechnung.ergebnis_snapshot
   (jsonb) eingefroren und unveraendert an die Oberflaeche gereicht. Wer hier
   umbenennt, muss am Verbindungstag abbilden. */

/* Seit dem 2026-09-21 aus dem Vertrag genommen statt abgeschrieben. Die
   Abschrift trug den Vermerk "wer hier umbenennt, muss am Verbindungstag
   abbilden" -- und ADR 0148 hat der Zeile zwei Felder gegeben
   (`vorwegabzugCent`, `umgelegtCent`), die hier gefehlt haetten. Die
   Abrechnung MUSS den Vorwegabzug ausweisen; ohne die beiden Felder haette
   die Oberflaeche ihn gar nicht zeigen koennen. → Issue #112, ADR 0148 */
export type { ErgebniszeileMietverhaeltnis } from "@/lib/vertrag";

export type ErgebnisMietverhaeltnis = {
  mietverhaeltnisId: string;
  bezeichnung: string;
  einheitId: string;
  tage: number;                      // Tage im Abrechnungszeitraum
  zeilen: import("@/lib/vertrag").ErgebniszeileMietverhaeltnis[];
  summeCent: number;
  vorauszahlungBetriebskostenCent: number;
  vorauszahlungHeizkostenCent: number;
  /* Seit ADR 0303 der abgezogene Betrag: der gezahlte, wenn einer
     eingetragen ist, sonst der vereinbarte (Issue #757). */
  vorauszahlungCent: number;
  /* Nur, wenn ein gezahlter Betrag eingetragen ist (ADR 0303). */
  vorauszahlungGeleistetCent?: number;
  ergebnisCent: number;              // positiv = Nachzahlung, negativ = Guthaben
};

export type Rechenergebnis = {
  zeitraum: { von: string; bis: string };
  jeMietverhaeltnis: ErgebnisMietverhaeltnis[];
  vermieterCent: number;             // Leerstand, Rundung, nicht umlagefaehige Zeilen
  nichtUmlagefaehigCent: number;
  /* Die Teile von `vermieterCent` einzeln (#1563, lib/abrechnung/abrechnung.ts
     `Abrechnung.leerstandCent` ff.). Fehlen in einem Stand von vor dem
     2026-11-12; dann steht nur „Tragen Sie gesamt“ da. */
  leerstandCent?: number;
  rundungCent?: number;
  uebrigesCent?: number;
  gesamtCent: number;                // Summe aller Kostenzeilen, Kontrollwert
};

/* Wie rechne() in lib/rechnen.ts:239 des Backends: entweder das Ergebnis
   oder die Gruende, aus denen nicht gerechnet werden kann - nie ein halbes
   Ergebnis. `beispiel` markiert Zahlen aus dem Golden Test statt echter. */
export type Rechenbefund =
  | { ok: true; abrechnung: Rechenergebnis; beispiel: boolean; freigegeben: string[]; stand: Handlungsstand }
  | { ok: false; gruende: string[] };

/* Woran eine Handlung wirkt, und an welchen Zahlen (ADR 0231, Issue #449).
   Kommt mit dem Rechenbefund, und die Seite gibt ihn bei jedem Haken und bei
   der Einnahmenbestaetigung unveraendert zurueck. Der Server rechnet dann neu
   und setzt nur, wenn die Zahlen noch die gezeigten sind; sonst kommt
   `stand_geaendert`, und nichts ist geschrieben. Fuer die Seite undurchsichtig:
   sie liest ihn nicht, sie reicht ihn nur weiter. */
export type Handlungsstand = {
  /* `objekt:jahr`, die Kennung des Entwurfs. */
  kennung: Kennung;
  /* Der Abdruck der Zahlen, die die Seite zeigt. */
  fingerabdruck: string;
};

/* --- Einstellungen -----------------------------------------------------------
   Bankverbindungen: noch ohne Tabelle im Schema - die Bankanbindung ist im
   Backend nicht gebaut. Die Felder folgen dem, was ein Open-Banking-Anbieter
   liefert (maskierte IBAN, Stand des Abrufs, Ablauf der Zustimmung). Nur
   Lesezugriff; nichts hier kann eine Zahlung ausloesen. */

export type Bankstatus = "verbunden" | "zustimmung_erneuern" | "getrennt";

export type Bankverbindung = {
  id: Kennung;
  bezeichnung: string;            // "Mietkonto"
  iban_maskiert: string;          // "DE•• •••• 4412" - nie die volle IBAN
  status: Bankstatus;
  zuletzt_abgerufen: string | null; // ISO
  zustimmung_bis: string | null;    // ISO-Datum; Open Banking verlangt Erneuerung
};

/* Zuordnungs-Einstellungen. Noch ohne Spalten - `profil` hat keine. */
export type Einstellungen = {
  automatisch_zuordnen: boolean;
  unsichere_markieren: boolean;
  wochenbericht_email: boolean;
};

/* --- Objekt, Einheit, Mietverhaeltnis --------------------------------------
   Form: die Spalten aus lib/database.types.ts des Backends (objekt, einheit,
   mietverhaeltnis, vorauszahlung_zeitraum, personenzahl_zeitraum) - Namen und
   Typen wie dort, Geld in Cent, Flaechen als Zahl. Was das Backend ueber
   Fremdschluessel verbindet, ist hier ein Baum: Objekt > Einheit >
   Mietverhaeltnis > Stufen. Abgleich je Feld: lib/vertrag.ts.

   Leerstand ist keine Eigenschaft: er ist die Luecke zwischen zwei
   Mietverhaeltnissen derselben Einheit (Schema-README). */

export type Heizungsart =
  | "zentral_gas"
  | "zentral_oel"
  | "fernwaerme"
  | "waermepumpe"
  | "pellets"
  | "dezentral_etagenheizung"
  | "keine";

export type Abrechnungsprinzip = "abfluss" | "leistung"; // -> Enum abrechnungsprinzip
/* `garage` seit ADR 0346 (#981, #937): zaehlt bei keiner Verteilung, die
   Abrechnung fragt dort nicht nach Personen, Vorauszahlung oder Verbrauch. */
export type Nutzungsart = "wohnen" | "gewerbe" | "gemischt" | "garage"; // -> Enum nutzungsart

/* -> vorauszahlung_zeitraum. Ein Betrag je Monat ab einem Stichtag; gilt bis
   zum Tag vor der naechsten Stufe. Betriebs- und Heizkosten getrennt. */
export type Vorauszahlungseingabe = {
  gueltig_ab: string;
  betriebskosten_cent: number;
  heizkosten_cent: number;
};

/* -> kaltmiete_zeitraum (0028). Die Grundmiete ab einem Stichtag; gilt bis zum
   Tag vor der naechsten Stufe. Geht in keine Betriebskostenabrechnung ein --
   Miete ist keine Betriebskosten -- sondern in den Abgleich der
   Zahlungseingaenge. */
export type Kaltmieteneingabe = {
  gueltig_ab: string;
  betrag_cent: number;
  /* Garage, Stellplatz, zusaetzlicher Keller, Moeblierungszuschlag - der
     Betrag neben der Grundmiete, der keine Vorauszahlung ist. Steht in
     derselben Stufe wie die Grundmiete, weil er sich mit der Zeit genauso
     aendert. Fehlt er, gilt 0. Nicht in die Grundmiete einrechnen: an ihr
     haengen Kappungsgrenze und Kautionsgrenze. → ADR 0126, Issue #181 */
  sonstige_miete_cent?: number;
};

/* -> personenzahl_zeitraum. Personen in Hundertsteln wie im Schema:
   2 Personen = 200, damit 2,5 Personen ohne Fliesskomma moeglich sind. */
export type Personenzahleingabe = {
  gueltig_ab: string;
  personen_hundertstel: number;
};

/* Der Hauptmieter. Getrennt nach Vor- und Nachname, weil die Tabelle `mieter`
   im Backend es so fuehrt (0001:171-181, beide Spalten not null). Die Rolle
   steht dort an `mietverhaeltnis_mieter` und ist hier fest "hauptmieter";
   Mitmieter kommen spaeter.

   ACHTUNG fuer den Verbindungstag: `mieter` und `mietverhaeltnis_mieter`
   haben heute keine Zugriffsregel und liefern null Zeilen. Ohne Regel und
   Isolationstest (Backend-Regel 6) laesst sich hier nichts speichern. */
export type Mieter = {
  vorname: string;
  nachname: string;
  /* Freiwillig und ungeprueft durchgereicht, seit ADR 0142 (Issue #163). Die
     drei Spalten stehen in `mieter` (0001 und 0028); der Server trimmt und
     macht aus leer null. Die IBAN wird NICHT auf ihre Pruefziffer geprueft:
     eine Pruefziffer, die anschlaegt, weist einen richtigen Vertrag ab, sobald
     die Texterkennung eine Ziffer verlesen hat.

     Wer sie erhebt, schickt sie beim Speichern auch zurueck -
     `ersetzeMietverhaeltnisse` legt die Mietverhaeltnisse neu an, und was
     nicht mitkommt, ist danach weg. */
  iban?: string | null;
  email?: string | null;
  telefon?: string | null;
};

/* -> mietverhaeltnis. `bezeichnung` hat kein Gegenstueck und bleibt eine
   Groesse der Oberflaeche: der Name kommt aus `mieter`. */
/* Die Rolle eines Mieters im Mietverhaeltnis. Aus dem Vertrag, nicht
   gespiegelt: `mieter_rolle` kennt beide Werte seit Migration 0001. */
export type { Mieterrolle, Mieterzeile } from "@/lib/vertrag";
export { MIETERROLLEN } from "@/lib/vertrag";

/* Ein Eintrag in der Liste von `mietverhaeltnisseSpeichern`, der ein
   gespeichertes Mietverhaeltnis entfernt (ADR 0331, #933). Seit dem
   2026-10-09 loescht der Server nur noch so: ein Mietverhaeltnis, das in der
   Liste einfach fehlt, bleibt stehen. Wer entfernt, schickt diesen Eintrag
   statt die Karte wegzulassen. */
export type Mietverhaeltnisentfernung = { id: string; entfernen: true };

export type Mietverhaeltniseingabe = {
  /* Die Kennung eines gespeicherten Mietverhaeltnisses, damit der Server es
     wiedererkennt, auch wenn Beginn oder Name berichtigt sind (ADR 0191,
     ADR 0270, Issue #631). Fehlt bei einem neuen. */
  id?: Kennung;
  bezeichnung: string;
  /* -> mieter, ueber mietverhaeltnis_mieter mit rolle "hauptmieter". */
  hauptmieter: Mieter;
  /* Alle Mieter mit ihrer Rolle. Hat beim Schreiben Vorrang vor
     `hauptmieter`; beim Lesen kommt beides.

     **Wer sie erhebt, schickt sie zurueck.** `ersetzeMietverhaeltnisse`
     loescht die Mietverhaeltnisse einer Wohnung und legt sie neu an - eine
     Maske, die nur `hauptmieter` sendet, loescht damit jeden Mitmieter still.
     Derselbe Fehler wie bei der Kaltmiete in Issue #44.
     → ADR 0142, Issue #95 */
  mieter?: Mieterzeile[];
  beginn: string;
  ende: string | null;                 // null = laufend
  /* Beim Lesen die heute geltende Stufe. Beim Schreiben ein Notbehelf: wer
     ihn allein schickt, bekommt eine Stufe ab Vertragsbeginn und ebnet die
     Mietgeschichte ein. Issue #44. */
  kaltmiete_cent: number;
  /* -> kaltmiete_zeitraum (0028). Hat Vorrang, wenn sie dasteht. Freiwillig,
     damit die Oberflaeche umsteigen kann, ohne dass der Server wartet. */
  kaltmieten?: Kaltmieteneingabe[];
  /* Der heute geltende Betrag der sonstigen Miete, als Gegenstueck zu
     `kaltmiete_cent`. Die Reihe daneben hat Vorrang. */
  sonstige_miete_cent?: number;
  /* Wofuer die sonstige Miete gezahlt wird, im Wortlaut des Vertrags - etwa
     "Garage", "Stellplatz Nr. 4". Freitext und kein Auswahlfeld: welche Arten
     vorkommen, ist ungemessen. Hoechstens 120 Zeichen. Null heisst: keine
     sonstige Miete, oder der Vertrag nennt sie nicht beim Namen.
     → ADR 0126, Issue #181 */
  sonstige_miete_bezeichnung?: string | null;
  /* Was neben der Kaltmiete mitvermietet ist, als Liste: Garage, Keller,
     Einbaukueche (ADR 0181, Issue #287). Steht sie da, hat sie beim Server
     Vorrang vor den beiden Feldern darueber; eine leere Liste heisst "nichts
     vereinbart". Der Betrag nennt den Stichtag seiner Mietstufe. */
  mietsachen?: import("@/lib/vertrag").Mietsacheneingabe[];
  /* Die Antwort auf `garage_frage`: endet eine verbundene Garage mit diesem
     Mietverhaeltnis? Ja: am selben Tag; Nein: sie laeuft weiter. Ohne
     Antwort fragt der Server, sobald eine Garage daran haengt (ADR 0346,
     Punkt 6). */
  garage_endet_mit?: boolean;
  kaution_cent: number;
  vorauszahlungen: Vorauszahlungseingabe[];
  personenzahlen: Personenzahleingabe[];
};

/* -> einheit (0001 und hat_feuerstaette aus 0008). */
export type Einheitseingabe = {
  bezeichnung: string;
  etage: string | null;
  wohnflaeche_m2: number | null;       // Spalte not null; bis zum Speichern offen
  miteigentumsanteil: number | null;
  zimmer: number | null;
  nutzungsart: Nutzungsart;
  wird_vermietet: boolean;
  hat_feuerstaette: boolean;
  /* Ob die Einheit an der Zentralheizung des Objekts haengt und ihr
     Warmwasser aus der zentralen Anlage kommt (ADR 0487, Migration 0157;
     #1651). Freiwillig in der Eingabe: fehlt ein Feld, bleibt der
     gespeicherte Wert. Der Server schickt beide immer. */
  an_zentralheizung?: boolean;
  warmwasser_zentral?: boolean;
  mietverhaeltnisse: Mietverhaeltniseingabe[];
};

/* -> objekt. Kein Abrechnungszeitraum am Objekt: der entsteht je Jahr aus
   wirtschaftsjahr_beginn_monat/_tag (lib/rechnen.ts:43 im Backend). */
export type Objekteingabe = {
  bezeichnung: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
  /* null heisst "noch nicht gewaehlt" und ausdruecklich nicht "keine" — jenes
     ist eine Aussage des Vermieters und schaltet die Heizkostenabrechnung
     dieses Hauses ab. Seit Migration 0049 darf die Spalte leer sein; die
     Angabe steht in keinem Mietvertrag und haelt die Einrichtung nicht mehr
     auf. → ADR 0149 */
  heizungsart: Heizungsart | null;
  warmwasser_verbunden: boolean;
  verbrauchsanteil_heizung: number;    // 0,50 bis 0,70
  verbrauchsanteil_warmwasser: number; // 0,50 bis 0,70
  ist_wohngebaeude: boolean;
  baujahr: number | null;
  /* Drei Zustaende seit ADR 0337 (Issue #914): ja, nein, und null fuer
     „noch offen“. Ein Haus aus einem Vertrag ist offen; die Abrechnung
     fragt mit dem Hinweis `eigentuemergemeinschaft_offen`. */
  ist_weg: boolean | null;
  miteigentumsanteile_gesamt: number | null;
  /* Null heisst „noch offen“ und nie `abfluss` (ADR 0353, wie in
     lib/vertrag.ts). Ein Haus aus einem Vertrag entsteht so; die erste
     Abrechnung fragt mit dem Hindernis `abrechnungsprinzip_offen`. Wer ein
     Haus von Hand anlegt, waehlt (ADR 0348). */
  abrechnungsprinzip: Abrechnungsprinzip | null;
  wirtschaftsjahr_beginn_monat: number; // 1 bis 12
  wirtschaftsjahr_beginn_tag: number;   // 1 bis 31
  einheiten: Einheitseingabe[];
  /* Ja, es ist ein **zweites** Gebaeude an einer Anschrift, an der schon
     eines steht. Freiwillig und leer vorbelegt; ohne es weist der Server ein
     zweites Objekt an derselben Anschrift mit `anschrift_belegt` ab. Wie in
     lib/vertrag.ts, ADR 0147. Bis zum 2026-09-22 fehlte das Feld in diesem
     Spiegel, und die Uebernahme aus dem Pruefbildschirm konnte es nicht
     schicken (Issue #291). */
  anschrift_bestaetigt?: boolean;
  /* `gesamtflaeche_m2` und `flaechenabweichung_bestaetigt` sind seit ADR 0123
     weg: der Nenner der Flaechenumlage ist die Summe der Wohnflaechen, und
     die kennt der Server ohnehin. */
};

/* Ein einzelnes Objekt anlegen oder aendern (Stammdaten-Seite). Wohnungen
   mit `id` bleiben dieselben und behalten ihre Mietverhaeltnisse; die
   Mietverhaeltnisse selbst werden ueber mietverhaeltnisseSpeichern gepflegt.
   Nur eine Form der Eingabe, keine Spalte: die Kennung ist die der Zeile. */
export type Objektaenderung = Omit<Objekteingabe, "einheiten" | "abrechnungsprinzip" | "ist_weg" | "miteigentumsanteile_gesamt"> & {
  /* Fehlt das Feld, laesst der Server das Prinzip beim Aendern, wie es ist
     (lib/server/stammdaten.ts, `objektzeile`), und ein neues Haus ist ohne
     Vorgabewert „noch offen“ (Migration 0118). So setzt ein veraltetes
     Formular eine inzwischen gegebene Antwort nicht auf offen zurueck
     (ADR 0353, Vorschlag Lasse in #1044). */
  abrechnungsprinzip?: Abrechnungsprinzip | null;
  /* Dasselbe fuer die Eigentuemergemeinschaft (ADR 0337): fehlt das Feld,
     bleibt die Antwort beim Aendern stehen (lib/server/stammdaten.ts,
     `objektzeile`), und ein neues Haus ist offen. Ein offenes Formular
     ueberschrieb sonst eine inzwischen in der Abrechnung gegebene Antwort. */
  ist_weg?: boolean | null;
  /* Ebenso die Miteigentumsanteile, solange die Eigentuemergemeinschaft
     offen ist: ein `null` loeschte Anteile, die die Abrechnung inzwischen
     eingetragen hat. Fehlt das Feld, schreibt der Server die Spalte nicht
     (`objektzeile`, `einheitszeile` in lib/server/stammdaten.ts; die
     Anfrage geht als JSON, und ein fehlender Wert faellt dort heraus). */
  miteigentumsanteile_gesamt?: number | null;
  einheiten: (Omit<Einheitseingabe, "miteigentumsanteil"> & { id?: Kennung; miteigentumsanteil?: number | null })[];
  /* Das Ja zur Frage vor dem Entfernen: die `schluessel` aus
     `einheit_entfernen_frage`, unveraendert zurueck (ADR 0493, #1554). */
  entfernen_bestaetigt?: string[];
};

/* `erfasst_am` = wann die Stufe eingetragen wurde (Spalte erstellt_am).
   `gueltig_ab` = ab wann sie gilt. Der Stichtag entscheidet die Rechnung, das
   Erfassungsdatum beantwortet die Rueckfrage. */
export type Vorauszahlung = Vorauszahlungseingabe & {
  id: Kennung;
  mietverhaeltnis_id: Kennung;
  erfasst_am: string;
  gueltig_bis: string | null;          // Tag vor der naechsten Stufe, sonst null
} & Stufenherkunft;
/* Eine Personenzahl ab einem Tag nachtragen (ADR 0288, Issue #666): Rumpf
   und Antwort von `personenzahlNachtragen`. Hundertstel wie im Schema: zwei
   Personen sind 200. Es entsteht genau eine Stufe von `ab` bis zum Tag vor
   der naechsten. Seit ADR 0338 mit `bis`, dem Ende des Zeitraums der
   Abrechnung, die fragt: bis dahin gilt die Zahl als bestaetigt, sonst
   fragt die Liste `personenzahl_bestaetigen` sie gleich danach noch einmal. */
export type Personenzahlnachtrag = { ab: string; bis?: string; personen_hundertstel: number };
export type PersonenzahlNachgetragen = {
  mietverhaeltnis_id: Kennung;
  gueltig_ab: string;
  gueltig_bis: string | null;
  personen_hundertstel: number;
};
/* Die Antwort auf `personenzahl_bestaetigen` (ADR 0338, Issue #915): eine
   Liste fuer alle Mietverhaeltnisse des Zeitraums. `ab: null` heisst „stimmt
   so fuer den ganzen Zeitraum“; „alle stimmen noch“ schickt je Zeile den
   Vorschlag ohne Tag. Rumpf und Antwort wie
   `POST /api/objekte/[id]/personenzahlen-bestaetigen`. */
export type Personenvorschlag = import("@/lib/personen-bestaetigung").Personenvorschlag;
export type Personenbestaetigungseingabe = {
  von: string;
  bis: string;
  antworten: { mietverhaeltnis_id: Kennung; personen_hundertstel: number; ab: string | null }[];
};
export type Personenbestaetigt = { ok: true; bestaetigt: Kennung[] };

export type Personenzahl = Personenzahleingabe & {
  id: Kennung;
  mietverhaeltnis_id: Kennung;
  gueltig_bis: string | null;
  /* Aus einer eigenen Abrechnung still eingetragen (ADR 0323, Issue #485);
     null aus dem Vertrag oder von Hand. Nur vom Server, nicht in der Eingabe. */
  aus_abrechnung?: import("@/lib/vertrag").Personenherkunft | null;
};
export type Kaltmiete = Kaltmieteneingabe & {
  id: Kennung;
  mietverhaeltnis_id: Kennung;
  erfasst_am: string;
  gueltig_bis: string | null;
} & Stufenherkunft;
/* Woher eine Stufe stammt, und ob ihr Stichtag unbekannt ist (ADR 0236,
   Issue #523): laut Vertrag, als Lesefehler korrigiert, laut Mieterhoehung
   oder von Hand. Der Server schickt beides; freiwillig fuer den Nachbau. */
export type Stufenherkunft = import("@/lib/vertrag").Stufenherkunft;
export type Betragsherkunft = import("@/lib/vertrag").Betragsherkunft;
export type Mietverhaeltnis =
  Omit<Mietverhaeltniseingabe, "vorauszahlungen" | "personenzahlen" | "kaltmieten"> & {
    id: Kennung;
    einheit_id: Kennung;
    /* Das Blatt, aus dem das Mietverhaeltnis uebernommen wurde (der Kopf des
       Dokuments), sonst null. Ueber diese Kennung ist der Feldabgleich zu
       erreichen: wie gut jedes Feld gelesen war (ADR 0173). Issue #387. */
    beleg_id: Kennung | null;
    /* Ob das das aktuelle Mietverhaeltnis seiner Wohnung ist: das mit dem
       spaetesten Beginn, der nicht nach heute liegt. Die Liste kommt seit
       ADR 0213 das juengste zuerst; wer "das aktuelle" braucht, nimmt dieses
       Feld und nicht das erste oder letzte Element. Beim Lesen gebildet,
       nicht gespeichert. */
    aktuell?: boolean;
    /* Das Ende liegt vor heute (ADR 0223). `aktuell` kann daneben wahr sein:
       ein beendetes kann das juengste begonnene sein. */
    beendet?: boolean;
    /* Nur am Mietverhaeltnis einer Garage: das der Wohnung desselben
       Mieters, sonst null (ADR 0346). */
    verbunden_mit?: Kennung | null;
    /* Das Ende ist nur der spaetestmoegliche Tag, nicht der Auszug: ein
       Nachfolger ist eingezogen, der Auszugstag unbekannt. Die Abrechnung
       fragt nach ihm (`auszug_vorlaeufig`). ADR 0336, Issue #913. */
    ende_vorlaeufig?: boolean;
    /* Die Vorauszahlung laut juengster eigener Abrechnung neben der aus den
       Stufen, Summen ueber denselben Zeitraum; nur wenn sie abweichen. Ein
       Hinweis, er sperrt nichts. ADR 0335, Punkt 3, Issue #919. */
    vorauszahlung_vergleich?: Vorauszahlungsvergleich | null;
    /* Bei Wohnraum: die Kaution liegt ueber drei Grundmieten (ADR 0167,
       #1178 Punkt 2), sonst null. Ein Hinweis, gespeichert ist trotzdem.
       Freiwillig fuer den Nachbau. */
    kaution_hinweis?: import("@/lib/meldungen").Mangel | null;
    /* Der Server schickt sie immer; freiwillig, solange die Oberflaeche sie
       nicht fuehrt. Wird Pflicht, wenn kaltmiete_cent als Eingabe entfaellt. */
    kaltmieten?: Kaltmiete[];
    vorauszahlungen: Vorauszahlung[];
    personenzahlen: Personenzahl[];
  };
export type Einheit = Omit<Einheitseingabe, "mietverhaeltnisse"> & {
  id: Kennung;
  objekt_id: Kennung;
  mietverhaeltnisse: Mietverhaeltnis[];
  /* Der Miteigentumsanteil aus der juengsten eigenen Abrechnung, wenn am
     Objekt keiner steht; nur ein Vorschlag (ADR 0300, Issue #735). */
  miteigentumsanteil_vorschlag?: Anteilsvorschlag | null;
  /* Die Wohnungsnummer des Vermieters aus dem Vertrag („09“), sonst null
     (ADR 0340, Issue #909). Nicht Teil der Eingabe. */
  wohnungsnummer?: string | null;
  /* Was ohne eigenen Betrag zur Wohnung gehoert, nur zum Zeigen (ADR 0339).
     Loeschen geht noch nicht. */
  vermerke?: Einheitsvermerk[];
  /* Die Flaeche aus der juengsten eigenen Abrechnung, wenn sie von
     `wohnflaeche_m2` abweicht; sonst null (ADR 0342, Punkt 3, Issue #938).
     Nur ein Hinweis, nicht Teil der Eingabe. */
  wohnflaeche_abweichung?: Flaechenabweichung | null;
  /* Woher `wohnflaeche_m2` stammt: hand, vertrag oder abrechnung; null heisst
     unbekannt (aeltere Flaechen). Bei abrechnung nennt `wohnflaeche_aus` die
     eigene Abrechnung mit Zeitraum, fuer „aus Ihrer Abrechnung 2024/25“
     (ADR 0356, Punkt 2, Issue #1029). Nicht Teil der Eingabe. */
  wohnflaeche_herkunft?: "hand" | "vertrag" | "abrechnung" | null;
  wohnflaeche_aus?: { beleg_id: Kennung; zeitraum_von: string; zeitraum_bis: string } | null;
  /* Bei `abrechnung`: `still` heisst klar gelesen und ohne Frage eingetragen,
     sonst vom Vermieter uebernommen (#1150, Migration 0132). Null bei jeder
     anderen Herkunft und fuer aeltere Flaechen. Nicht Teil der Eingabe. */
  wohnflaeche_uebernahme?: import("@/lib/vertrag").Flaechenuebernahme | null;
  /* Die Nummern, unter denen Messdienste die Wohnung fuehren, je Firma eine
     (ADR 0340, Punkt 2; #927). Nur zum Zeigen, nicht Teil der Eingabe. */
  messdienstnummern?: Messdienstnummer[];
};
export type Messdienstnummer = import("@/lib/vertrag").Messdienstnummer;
export type Flaechenabweichung = import("@/lib/wohnflaeche").Flaechenabweichung;
export type Einheitsvermerk = import("@/lib/vertrag").Einheitsvermerk;
export type Anteilsvorschlag = import("@/lib/vertrag").Anteilsvorschlag;
export type Objekt = Omit<Objekteingabe, "einheiten"> & {
  id: Kennung;
  einheiten: Einheit[];
  /* Ein eigenes Konto fuer dieses Objekt; null: es gilt das aus dem Profil
     (ADR 0243). Geschrieben ueber `objektZahlungskontoSetzen`, nicht mit dem
     Objekt. Freiwillig fuer den Nachbau. */
  zahlungskonto?: Zahlungskonto | null;
  /* Die Miteigentumsanteile insgesamt aus der juengsten eigenen Abrechnung,
     wenn am Objekt keine stehen; nur ein Vorschlag (ADR 0300, Issue #735). */
  miteigentumsanteile_gesamt_vorschlag?: Anteilsvorschlag | null;
  /* Woher der Beginn des Abrechnungsjahres stammt: Kalenderjahr als
     Vorgabe, aus den eigenen Abrechnungen eingetragen, oder von Hand.
     ADR 0335, Punkt 1, Issue #919. */
  wirtschaftsjahr_herkunft?: "vorgabe" | "abrechnung" | "hand";
  /* Zwei volle eigene Abrechnungen mit verschiedenem Beginn, die sich
     ueberschneiden; dann ist nichts eingetragen. Sonst null. */
  wirtschaftsjahr_widerspruch?: [{ von: string; bis: string }, { von: string; bis: string }] | null;
  /* Solange `ist_weg` offen ist und eine Hausgeldabrechnung des Hauses
     vorliegt: „ja“ als Vorschlag, eingetragen ist nichts (ADR 0337). */
  ist_weg_vorschlag?: { beleg_id: Kennung } | null;
};
/* Ob ein Haus in einer Eigentuemergemeinschaft liegt, ja oder nein, aus der
   Abrechnung beantwortet (ADR 0337, Issue #914). */
export type Eigentuemergemeinschaftseingabe = { ist_weg: boolean };
export type EigentuemergemeinschaftGesetzt = { ok: true; objekt_id: Kennung; ist_weg: boolean };
/* Was fuer das Abrechnungsjahr zaehlt, aus der Abrechnung beantwortet
   (ADR 0353, Issue #1044). Nur die beiden Antworten: zurueck auf „noch
   offen“ geht es nicht. */
export type Abrechnungsprinzipeingabe = { abrechnungsprinzip: Abrechnungsprinzip };
export type AbrechnungsprinzipGesetzt = { ok: true; objekt_id: Kennung; abrechnungsprinzip: Abrechnungsprinzip };
export type Vorauszahlungsvergleich = import("@/lib/vorauszahlungsvergleich").Vorauszahlungsvergleich;
/* Den Auszugstag eines Mietverhaeltnisses mit vorlaeufigem Ende nachtragen
   (ADR 0336, Issue #913): Rumpf und Antwort von `auszugNachtragen`. */
export type Auszugnachtrag = { auszug: string };
export type AuszugNachgetragen = { ok: true; mietverhaeltnis_id: Kennung; ende: string };

/* --- Zusammenfassung und Abschluss -----------------------------------------
   Der vollstaendige erfasste Bestand, nicht nur Kennzahlen: Schritt 6 laesst
   jedes Objekt, jede Einheit und jedes Mietverhaeltnis aufklappen, und der
   Nutzer bestaetigt mit "Die Daten stimmen" genau das, was er dort sieht. */
export type Zusammenfassung = {
  email: string;
  objekte: Objekt[];
  anzahl_objekte: number;
  anzahl_einheiten: number;
  anzahl_mietverhaeltnisse: number;
};

export type Abschluss = {
  abgeschlossen_am: string;
};

/* Wo die Einrichtung weitergeht. Aus dem Vertrag genommen und hier nicht
   abgeschrieben: die Werte sind Pfade unter /einrichtung/, und zwei
   auseinanderlaufende Listen waeren zwei Wahrheiten darueber, wohin der
   Vermieter geschickt wird. → ADR 0112 */
export type { Einrichtungsschritt } from "@/lib/vertrag";

/* Stand der Einrichtung, gelesen von der Startseite. Ein Feld traegt die
   Weiche: `weiter: null` heisst Anwendung, jeder andere Wert heisst
   Einrichtung und sagt gleich, bei welchem Schritt. `abgeschlossen_am` bleibt
   daneben stehen — es sagt, *wann* bestaetigt wurde, nicht *wohin*. */
export type Einrichtungsstand = {
  abgeschlossen_am: string | null;
  weiter: import("@/lib/vertrag").Einrichtungsschritt | null;
  /* Wo „Später weitermachen“ gewaehlt wurde, vom Server gemerkt (#617,
     #1150): die Seite der Einrichtung und wann. Geleert mit dem naechsten
     Besuch einer Seite; null nach dem Abschluss. Freiwillig fuer den Nachbau. */
  spaeter_weitermachen?: { seite: string; am: string } | null;
};

/* --- Finanzen (ADR 0109) ----------------------------------------------------
   Anders als die Formen darueber nicht von Hand gefuehrt, sondern aus dem
   Vertrag genommen: die Kennzahlen kommen als camelCase aus lib/finanzen/
   und werden nirgends abgebildet, und die Finanzierung ist die Eingabeform
   des Servers. Eine zweite Fassung liefe auseinander, und diese hier ist
   jung genug, um es gleich richtig zu machen. */
export type {
  Anschaffungseingabe,
  Darlehen,
  Darlehenseingabe,
  Darlehensstand,
  FehlendeKaltmiete,
  MieteNichtBestaetigt,
  Mietbestaetigungseingabe,
  UnbestaetigterVertrag,
  Finanzierung,
  Finanzierungseingabe,
  Finanzkennzahlen,
  Finanzkostenart,
  Finanzmonat,
  Finanzuebersicht,
  Objektfinanzen,
  Restschuldjahr,
} from "@/lib/vertrag";

/* Die Finanzen unter der Annahme „seit der letzten Bestaetigung alles
   bezahlt“ (#1234, ADR 0399, Folgen). Aus dem Typ der Antwort genommen. */
export type UnterAnnahme = NonNullable<import("@/lib/vertrag").Finanzuebersicht["gesamt_unter_annahme"]>;

/* --- Mieteingänge je Monat (ADR 0458, ADR 0466) ------------------------------
   Das Fenster „Mieteingänge“ und die Kachel der Zentrale, aus dem Vertrag
   genommen wie die Finanzen. Lesen: `GET /api/mieteingaenge`
   (`ZUGANG.mieteingaengeLesen`), Setzen: `PUT /api/mieteingaenge`
   (`ZUGANG.mieteingaengeSetzen`). Angebunden seit #1539, mit einem einfachen
   Nachbau im Mock. */
export type {
  Mieteingaenge,
  Mieteingangseingabe,
  Mieteingangskachel,
  Mieteingangszeile,
} from "@/lib/vertrag";

/* --- Bewertung vor dem Kauf (ADR 0349) --------------------------------------
   Wie die Finanzen aus dem Vertrag genommen: Eingaben und Ergebnis kommen als
   camelCase aus lib/finanzen/ und werden nirgends abgebildet. */
export type {
  Bundesland,
  Kaufbewertung,
  Kaufbewertungseingabe,
  Kaufbewertungseintrag,
  Kaufbewertungsergebnis,
  Kaufbewertungsjahr,
  Kaufbewertungsrumpf,
  Kaufnebenkosten,
  Nutzungsartangaben,
} from "@/lib/vertrag";

/* --- Fehler ----------------------------------------------------------------
   Eine Form fuer alle Fehler, damit die Oberflaeche nicht zwischen
   Mock und echtem Aufruf unterscheiden muss. */

export class ApiFehler extends Error {
  constructor(
    public readonly code: string,
    meldung: string,
    public readonly feld?: string,
    /* Bei `angaben_unvollstaendig`: alle Maengel auf einmal, Satz fuer Satz,
       wie der Server sie nennt (MaengelGefunden in lib/vertrag.ts). Die
       Oberflaeche zeigt sie als Liste, statt nur den Obersatz. */
    public readonly maengel?: string[],
    /* Der ganze Rumpf der Absage, fuer Absagen mit mehr als Code und Satz:
       etwa `erledigt` beim Aufteilen (AufteilungAbgebrochen, ADR 0218). Wer
       ihn liest, prueft die Form selbst. */
    public readonly daten?: unknown,
  ) {
    super(meldung);
    this.name = "ApiFehler";
  }
}

/* Der Rumpf der Vertragsfrage an einer Position (ADR 0495, Punkt 4; #1645):
   die Position, wie die Maske sie zeigt, die Antwort, und das Objekt der
   Maske (ohne: das am Beleg). */
export type Vertragsfrageeingabe = {
  position: {
    kostenart_code: string;
    umlageschluessel: string | null;
    einheit_id: string | null;
    leistungszeitraum_von: string | null;
    leistungszeitraum_bis: string | null;
    klaerung_antwort: string | null;
  };
  umlegen: boolean;
  objekt_id?: string;
};
