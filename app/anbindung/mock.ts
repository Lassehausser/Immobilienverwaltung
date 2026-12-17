"use client";

import { flaechenherkunftNachAendern } from "./flaechenherkunft";
import { doppelverdacht, doppelverdachtJeDokument, doppelteKostenpositionen, fruehereDateien, type Belegkennzeichen } from "@/lib/doppelerfassung";
import { ibanMangel, normalisiereIban } from "@/lib/iban";
import { suchtreffer } from "@/lib/suche";
import { ohneGaragen } from "@/lib/garage";
import { vermerkeOhneSachen } from "@/lib/vermerkverbrauch";
import { pruefeBetragsantworten } from "@/lib/betragsherkunft";
import { fehlendeKaltmieten } from "@/lib/kaltmiete";
import { gemeinsamerBetrag } from "@/lib/vorauszahlung-gemeinsam";
import { abgeloesteAbrechnungen, bezeichnungsform } from "@/lib/abgeloest";
import { serverhindernisText } from "@/app/texte/serverhindernisse";
import {
  ApiFehler,
  geltendeArt,
  ABZUGSQUELLEN,
  DOKUMENTART_TEXT,
  HOECHSTGROESSE_BYTES,
  ERLAUBTE_TYPEN,
  FORMKAUFLEUTE,
  kostenart,
  wirksamerSchluessel,
  belegOffen,
  type Vorwegabzugsansicht,
  type Vorwegabzugseingabe,
  type Vorwegabzugszeile,
  type GeprueftesPaket,
  type AnpassungAngewendet,
  type Anpassungseintrag,
  type Anpassungsangaben,
  type Aufteilung,
  type BelegAufgeteilt,
  type BelegWiederhergestellt,
  type AnschriftNachAuszug,
  type DokumenteVerbunden,
  type BelegEntfernt,
  type Anpassungsvorschlag,
  type ArchivOhneObjekt,
  type Ohnekandidat,
  type Anpassungskandidat,
  type Anpassungsbetraege,
  type Kaltmiete,
  type Vorauszahlung,
  type OffeneZustimmung,
  type Zustimmungsantwort,
  type ZustimmungBeantwortet,
  type Zustimmungsstand,
} from "./typen";
import type {
  Abgelegt,
  Ablageeingabe,
  Abrechnung,
  Abrechnungsposition,
  Abschluss,
  BelegGespeichert,
  Belegentwurf,
  BelegentwurfStand,
  Belegzahlung,
  Zahlungsrumpf,
  Einnahmenluecke,
  Bankverbindung,
  Beleg,
  Belegeingabe,
  BelegAngenommen,
  BelegGelesen,
  Belegstatus,
  Blattansicht,
  Dokumentart,
  Feldabgleich,
  Belegfundstellen,
  Einheit,
  Einnahmen,
  Fundstelle,
  Stufenabschluss,
  Uebernahmeeingabe,
  Uebernommen,
  UebernahmeBestaetigt,
  ArtBestaetigt,
  Zusammenlegung,
  Vertragsfeld,
  Vertragsvorschlag,
  Vertragsordnung,
  Betragsfrage,
  UeberschreibbarerBetrag,
  Zahlungskonto,
  Archiveinstufung,
  Archiveintrag,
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
  Einrichtungsschritt,
  Einrichtungsstand,
  Einstellungen,
  Mietverhaeltnis,
  Mietverhaeltniseingabe,
  Mietverhaeltnisentfernung,
  KontoAnlegenAnfrage,
  Laufschritt,
  Objekt,
  Objektaenderung,
  Positionsaenderung,
  Positionsschluessel,
  Profil,
  ProfilSpeichernAnfrage,
  Pruefbedarf,
  Uploadart,
  Uploadstand,
  Pruefung,
  Rechenbefund,
  Handlungsstand,
  Rechenergebnis,
  Zahlungen,
  Zahlungsaenderung,
  Zahlungsstand,
  Sitzung,
  Zusammenfassung,
  Dokumentrueckfragen,
  Rueckfrage,
  Rueckfrageeingabe,
  Rueckfragebeantwortet,
  Ganzeshausvorschlag,
  Ganzeshauseingabe,
  Ganzeshausgesetzt,
  Rueckfragestand,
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
  BelegzahlungenGesetzt,
  FlaechenUndAnteile,
  FlaechenUndAnteileGesetzt,
  FlaechenabweichungenBeantwortet,
  SchluesselJeKostenartGesetzt,
  VorauszahlungenEingetragen,
  Verbrauchsmengenansicht,
  Verbrauchsmengeneingaben,
  Uploadlesestand,
} from "./typen";
import type {
  Vorauszahlungsaenderung,
  VorauszahlungsaenderungEingabe,
  VorauszahlungsaenderungEingetragen,
  Nachtrag,
  Nachtragsergaenzung,
  NachtragEingetragen,
  SeiteNachgereicht,
  FehlendeSeite,
  FehlendeSeiteWeggeklickt,
  Rechnungsnachtrag,
  RechnungsnachtragErledigt,
} from "./typen";
import type {
  Abrechnungsvorschlag,
  AbrechnungUebernahmeeingabe,
  AbrechnungArchiviert,
  AbrechnungUebernommen,
  AbrechnungBerichtigung,
  AbrechnungBerichtigt,
  BelegUmbenannt,
  Dokumentabgelegt,
  AnschriftBerichtigt,
  Abweichung,
  Anschriftsmerkmal,
  Erkennung,
  Objektfall,
  Wohnungserkennung,
  Praxisstand,
  Praxisvorschlag,
  Blatteckdaten,
  PraxisUebernahmeeingabe,
  PraxiszeileEingang,
  PraxisUebernommen,
  Probe,
} from "./typen";
import type {
  Finanzierung,
  Finanzierungseingabe,
  Kaufbewertung,
  Kaufbewertungseingabe,
  Kaufbewertungseintrag,
  Kaufbewertungsergebnis,
  Kaufbewertungsrumpf,
  Finanzuebersicht,
  Objektfinanzen,
} from "./typen";
import type { ApiClient } from "./client";
import { musterBelege, musterObjekte, MUSTER_PROFIL, MUSTER_SITZUNG } from "./musterbestand";
import { hartBelege, hartObjekte } from "./musterbestand-hart";
/* Vermerke an der Einheit (ADR 0339, Nachpruefung #909). */
import type { Vorschlagsvermerk } from "./typen";
import { MIETSACHEN } from "@/lib/katalog";
/* Mock-Treue Rechnung (Nachpruefung #858, #928, #987, #1034). */
import { alsMonat, alsTag, faelltInDenZeitraum, leistungszeitraumDerZeilen, rechnungInAnderemJahr, ZEITRAUM_ARTEN } from "@/lib/abfluss";
import { traegtKeineEigenenKosten } from "@/lib/abschlag";
/* Die Luecke der Zeilen gegen den Rechnungsbetrag (Regel 3, Nachpruefung). */
import { zeilenluecke } from "@/lib/zeilensumme";
import { ABRECHNUNGSDIENST, nichtUmlegenVorschlag, type Messdienstkandidat } from "@/lib/abrechnungsdienst";
import type { Abrechnungshinweis, NichtUmlegenVorschlag, Serverhindernis } from "@/lib/vertrag";
import { DOKUMENTGRUPPE } from "@/lib/vertrag";
/* Die Personenzahl am Hindernis (Nachpruefung #915). */
/* Hindernisse mit Weg, Wohnflaechen aus eigenen Abrechnungen (Nachpruefung #1044, #1029). */
import { flaecheKlarGelesen, flaechenvorschlaege, type AbrechnungFuerFlaeche, type Flaechenvorschlag } from "@/lib/wohnflaeche";
import { personenvorschlag, planeBestaetigung, unbestaetigtImZeitraum, type GespeicherteStufe } from "@/lib/personen-bestaetigung";
/* Die Finanzkennzahlen rechnet dasselbe Modul wie am Server (ADR 0109). Es
   liegt unter lib/finanzen/ und nicht im Rechenkern; der Mock baut nur das
   Lesen der Zeilen nach, das am Server in lib/server/finanzen.ts liegt. */
import {
  kennzahlenAus,
  rechneObjekt,
  summiereBasis,
  summiereMonate,
  summiereVerlauf,
  type Finanzeingabe,
} from "@/lib/finanzen/kennzahlen";
/* Die Bewertung vor dem Kauf, mit demselben Rechenmodul wie am Server (ADR 0349). */
import { bewerteKaufSicher } from "@/lib/finanzen/kaufbewertung";
import { ergaenzt } from "@/lib/finanzen/kaufbewertung-vorgaben";
/* Der Kern selbst, nicht ein Nachbau: aus den zusammengefassten Zeilen die
   Vorlage fuer den Vermieter machen (ADR 0097). lib/umlagepraxis.ts liegt
   direkt unter lib/ und darf hier importiert werden; was der Mock nachbaut,
   ist nur das Zusammenfassen der Blaetter, das am Server in lib/beleg/ liegt. */
import { vorlagen, geltendeFuer, type GeltendePraxis, type GeltendeZeile } from "@/lib/umlagepraxis";
/* Wann eine Rueckfrage zur Umlagefaehigkeit beantwortet sein muss (ADR 0317):
   dieselbe reine Regel wie am Server, nicht ein Nachbau. */
import { GANZES_HAUS_NAME } from "@/app/texte/ganzes-haus";
import { dateinameDerAbrechnung } from "@/lib/ausgang/dateiname";
import { antwortZumSchluessel, klaerungsmaengelMitKennung } from "@/lib/klaerung";
import { freierMangel, mangel, satzZu, type Mangel, type Meldungskennung, type WerteZu } from "@/lib/meldungen";
import { praxismaengel } from "@/lib/praxismaengel";
import { neueZahlungsangabe, zahlungsfrage as zahlungsfrageDerRegel, type Jahresbeginn } from "@/lib/abfluss";

/* Eine Absage wie am Server (`absage()` in lib/server/supabase.ts): der Satz
   aus dem Katalog, Kennung und Werte im Rumpf (ADR 0334, #983). So folgt der
   Nachbau dem Katalog von selbst, und die Oberflaeche liest hier dieselbe
   Kennung wie am Server. Umgestellt sind bisher `gibt_es_nicht_mehr`,
   `schreiben_*`, `frage_erledigt` und `noch_nicht_uebernommen` (Abrechnung).
   Weitere Kennungen, die der Server schon mit `absage()` schickt, behalten
   hier noch ihren eigenen Satz (etwa `stand_geaendert`, `schon_uebernommen`). */
function absage<K extends Meldungskennung>(code: string, kennung: K, werte: WerteZu<K>, feld?: string): ApiFehler {
  const meldung = satzZu(kennung, werte);
  return new ApiFehler(code, meldung, feld, undefined, { ok: false, code, meldung, kennung, werte, ...(feld === undefined ? {} : { feld }) });
}

/* ===========================================================================
   Lokale Fake-Antworten.

   Zweck: die Oberflaeche vollstaendig bedienbar machen, solange es im Backend
   keine Endpoints gibt. Diese Datei wird beim Umschalten NICHT angepasst,
   sondern schlicht nicht mehr geladen.

   Der Bestand liegt im localStorage. Das ist derselbe Weg, den das Backend in
   ADR 0019 fuer seine Erfassungsmaske gewaehlt hat, und aus demselben Grund:
   die Daten verlassen den Rechner nicht.

   Absichtlich enthalten:
   - eine kurze Verzoegerung, damit Ladezustaende in der Oberflaeche sichtbar
     sind und nicht erst beim echten Netzaufruf auffallen
   - dieselben Grenzen wie im Bucket (25 MiB, erlaubte Medientypen)
   - dieselbe Fehlerform wie die HTTP-Schicht (ApiFehler)
   =========================================================================== */

const SCHLUESSEL = "hausverwaltung.einrichtung.v1";
const VERZOEGERUNG_MS = 320;

/* Wo die Einrichtung weitergeht — die Nachbildung dessen, was der Server in
   `ladeEinrichtungsstand` ableitet (ADR 0112). Sie steht hier nachgebaut und
   nicht geteilt, weil die reine Regel in `lib/server/profil.ts` neben einem
   Supabase-Client wohnt: sie von hier zu holen zoege ihn in das Buendel des
   Browsers. Gemeinsam ist nur die Regel, und sie ist kurz genug, um sie
   zweimal richtig zu haben — die Tests dazu stehen bei der Serverfassung.

   `verlangeSitzung` lief vorher: wer hierher kommt, ist angemeldet, Schritt
   "konto" also erledigt. */
function weiterAb(b: Bestand): Einrichtungsschritt | null {
  if (b.abgeschlossen_am) return null;
  if (!b.profil) return "profil";

  const objekt = b.objekte.length > 0;

  /* Der Upload-Weg, erkannt an seiner Spur statt an der Wahl: die steht in
     `b.upload.opt_in`, wird aber an keiner Stelle gelesen, und beim Server
     gibt es sie ueberhaupt nicht. Eine leere Station zaehlt mit, deshalb das
     zweite Glied. */
  if (b.belege.length > 0 || b.stufen.length > 0) {
    const abgeschickt = (stufe: Uploadart) => b.stufen.some((a) => a.stufe === stufe);
    if (!abgeschickt("mietvertrag")) return "upload/mietvertraege";
    if (!objekt) return "upload/objekte";
    if (!abgeschickt("betriebskostenabrechnung")) return "upload/abrechnung";
    /* Alle Stationen durch. Weiter im gemeinsamen Teil. */
  }

  if (!objekt) return "objekt";
  const mietverhaeltnisse = b.objekte.some(
    (o) => o.einheiten.some((e) => e.mietverhaeltnisse.length > 0),
  );
  if (!mietverhaeltnisse) return "mietverhaeltnisse";
  return "abschluss";
}

/* Eine angewendete Anpassung im Mock: was der Server in `mietanpassung`
   fuehrt, plus die Kennung der Stufe, die sie angelegt hat - damit ein Nein
   ohne andere Zahl sie wieder entfernen kann. */
type MockAnpassung = {
  id: string;
  /* Null: von Hand eingetragen, ohne Schreiben (Issue #288). */
  beleg_id: string | null;
  mietverhaeltnis_id: string;
  anlass: string;
  gilt_ab: string;
  kaltmiete_alt_cent: number | null;
  kaltmiete_neu_cent: number | null;
  zustimmung: Zustimmungsstand;
  stufe_id: string | null;
};

type Bestand = {
  /* Antworten auf Hinweise je Dokument, wie `beleg.hinweis_antworten` am
     Server (ADR 0256): Schluessel -> Antwort. Freiwillig, damit ein Bestand
     von davor weiter laedt. */
  hinweisantworten?: Record<string, Record<string, { antwort: string; am: string; wert?: string | null }>>;
  /* Die Fassung der Antworten je Dokument (ADR 0419, #1318). */
  antwortfassung?: Record<string, number>;
  /* Selbst abgelesene Wassermengen je `objektId:jahr` (ADR 0289, Issue #710).
     Freiwillig, damit ein Bestand von davor weiter laedt. */
  verbrauchsmengen?: Record<string, Verbrauchsmengeneingaben>;
  /* Namen von Hand je Kopf eines Dokuments (ADR 0277) -> beleg.name_von_hand
     (Migration 0087). Freiwillig, damit ein Bestand von davor weiter laedt. */
  namen_von_hand?: Record<string, string>;
  /* Beim Mietverhaeltnis abgelegt (ADR 0480, Punkt 6): Dokument zu Mietverhaeltnis. */
  ablage?: Record<string, string>;
  /* Nachgereichte Blaetter je uebernommenem Vertrag mit offenem Nachtrag
     (ADR 0435, #1379). Fehlt es, ist keiner offen. */
  nachtraege?: Record<string, string[]>;
  /* Nachgereichte Seiten an einer uebernommenen Rechnung (ADR 0446): der
     Kopf und die Blaetter mit offenem Rechnungsnachtrag. */
  rechnungsnachtraege?: Record<string, string[]>;
  /* Weggeklickte Hinweise auf eine fehlende Seite, je Kopf der Schluessel. */
  fehlende_seiten_weg?: Record<string, string>;
  sitzung: Sitzung | null;
  profil: Profil | null;
  belege: Beleg[];
  objekte: Objekt[];
  abgeschlossen_am: string | null;
  einstellungen: Einstellungen;
  /* Stand des Abrechnungslaufs je Abrechnung: der am weitesten erreichte Schritt. */
  laeufe: Record<string, Laufschritt>;
  /* Was der Nutzer im Schritt "Pruefen" bestaetigt hat, je Abrechnung. */
  /* `behalten`: „Eingetragene behalten“ je Mietverhaeltnis (#1626). Der
     Nachbau bildet keinen `vorauszahlung_vergleich`; er merkt sich die
     Antwort nur, damit der Aufruf wie am Server gelingt. */
  pruefungen: Record<string, { luecken: string[]; mietverhaeltnisse: string[]; behalten?: string[] }>;
  /* Eingegangene Summe je Abrechnung und Mietverhaeltnis, vom Vermieter eingetragen. */
  zahlungen: Record<string, Record<string, { ist_cent: number | null; vollstaendig?: boolean }>>;
  /* Freigaben je Abrechnung: die Mietverhaeltnisse, deren Ergebnis der
     Vermieter als geprueft und gelesen bestaetigt hat (Backend-Regel 8). */
  freigaben: Record<string, string[]>;
  /* Die Einnahmenbestaetigung je Abrechnung (ADR 0077): wann, und welcher
     Sollbetrag dabei genannt wurde. -> abrechnung.einnahmen_bestaetigt_am,
     einnahmen_bestaetigt_soll_cent. Freiwillig, damit ein Bestand von vor
     dieser Aenderung weiter laedt. */
  einnahmen?: Record<string, { bestaetigt_am: string; soll_cent: number }>;
  /* Der Vorwegabzug fuer Gewerbe je Abrechnung (`objektId:jahr`), ADR 0148
     -> vorwegabzug (Migration 0048). Freiwillig, damit ein Bestand von davor
     weiter laedt. */
  vorwegabzuege?: Record<string, Vorwegabzugszeile[]>;
  /* Die angewendeten Mietanpassungen (ADR 0119) -> mietanpassung (Migration
     0042). Freiwillig, damit ein Bestand von davor weiter laedt. */
  mietanpassungen?: MockAnpassung[];
  /* Die uebernommenen eigenen Abrechnungen je Beleg (ADR 0098) und die
     bestaetigte Umlagepraxis je Haus und Jahr (ADR 0099), Schluessel
     `objektId:jahr`. -> eigene_abrechnung, eigene_abrechnung_position,
     umlagepraxis (Migration 0039). Beide freiwillig, damit ein Bestand von vor
     dieser Aenderung weiter laedt. */
  eigene_abrechnungen?: Record<string, AbrechnungUebernahmeeingabe & { eigene_abrechnung_id: string; beleg_id: string }>;
  /* Beantwortete Fragen zum bisherigen Betrag (ADR 0519, #1718), je
     Mietanpassung; im Nachbau ist das die Kennung des Schreibens. */
  bisheriger_betrag_beantwortet?: string[];
  /* Was beim Entfernen und Aufteilen weggenommen wurde, je Kennung zum
     Zurueckholen (ADR 0330) -> entfernung (Migration 0107) und der Verlauf.
     Der Nachbau haelt die Belege und den Uploadstand von davor. Freiwillig,
     damit ein aelterer Bestand weiter laedt. */
  entfernungen?: Record<string, MockEntfernung>;
  /* Die bestaetigte Praxis je `objektId:jahr`. `bestaetigt_am` steht nicht im
     Eingang, sondern entsteht beim Bestaetigen -- am Server aus `default now()`
     (Migration 0039). Freiwillig, damit ein Bestand aus der Zeit davor weiter
     laedt; dann fehlt die Angabe, und nach ADR 0097 darf mit einer solchen
     Zeile nicht vorbelegt werden. */
  umlagepraxis?: Record<string, (PraxiszeileEingang & { bestaetigt_am?: string })[]>;
  /* Der Entwurf je Rechnung (ADR 0255) -> beleg_entwurf (Migration 0079).
     Freiwillig, damit ein aelterer Bestand weiter laedt. */
  entwuerfe?: Record<string, { entwurf: Belegentwurf; geaendert_am: string }>;
  /* Kaufpreis und Darlehen je Haus (ADR 0109). -> anschaffung, darlehen
     (Migration 0040). Freiwillig, damit ein aelterer Bestand weiter laedt. */
  finanzierungen?: Record<string, Finanzierung>;
  /* Bewertungen vor dem Kauf (ADR 0349) -> kaufbewertung (Migration 0119).
     Nur die Eingaben, wie am Server; das Ergebnis wird beim Lesen gerechnet.
     Freiwillig, damit ein aelterer Bestand weiter laedt. */
  kaufbewertungen?: {
    id: string;
    bezeichnung: string;
    erstellt_am: string;
    geaendert_am: string;
    eingaben: Kaufbewertungseingabe;
  }[];
  /* Die Abrechnungen an die Mieter als PDF, Entwuerfe und Fassungen
     (ADR 0246) -> ausgangsfassung (Migration 0072). `text` ist die Datei,
     `abrechnung_id` und `abdruck` der Stand, aus dem sie entstand. Freiwillig, damit ein
     aelterer Bestand weiter laedt. */
  ausgang?: Array<Ausgangsfassung & { abrechnung_id: string; abdruck: string; text: string; ergebnis_cent: number }>;
  /* Die Anschrift nach Auszug je Mietverhaeltnis -> mieter.adresse_nach_auszug. */
  anschriften_nach_auszug?: Record<string, string>;
  /* Der gefuehrte Upload der Einrichtung. Reiner Einrichtungsfortschritt,
     wie `abgeschlossen_am` - gehoert in keine Tabelle des Backends. */
  upload: Uploadstand;
  /* Abgeschickte Stationen (ADR 0080). Am Server die Tabelle upload_abschluss;
     hier eine Liste, die das Tor vor dem Lesen genauso haelt. */
  stufen: Stufenabschluss[];
};

const LEERER_UPLOAD: Uploadstand = {
  opt_in: null,
  bestaetigt_am: null,
  mietvertraege: [],
  abrechnungen: {},
  rechnungen: [],
  stammdaten: [],
};

const LEER: Bestand = {
  sitzung: null,
  profil: null,
  belege: [],
  objekte: [],
  abgeschlossen_am: null,
  upload: LEERER_UPLOAD,
  stufen: [],
  einstellungen: {
    automatisch_zuordnen: true,
    unsichere_markieren: true,
    wochenbericht_email: false,
  },
  laeufe: {},
  pruefungen: {},
  zahlungen: {},
  freigaben: {},
  einnahmen: {},
  vorwegabzuege: {},
  eigene_abrechnungen: {},
  umlagepraxis: {},
  finanzierungen: {},
};

/* ---------------------------------------------------------------------------
   Die Beispielrechnung.

   Zahlen aus dem Golden Test des Backends, lib/abrechnung/__tests__/
   referenzfall-1.test.ts: ein real verwaltetes Objekt mit drei Wohnungen,
   Wirtschaftsjahr 01.08.2024 bis 31.07.2025, elf Kostenzeilen, jeder Anteil
   von Hand nachgerechnet und gegen eine unabhaengige Abrechnung gehalten.
   Nach Regel 5 des Backends sind diese Werte bindend.

   Das Frontend rechnet nichts davon: die Zahlen stehen hier, wie sie der
   Rechenkern liefert, bis er angebunden ist. Sie gehoeren nicht zu den
   Objekten des Nutzers - der Hinweis auf der Seite sagt das. Einheit 3 im
   Test bewusst ohne geprueftes Ergebnis (monatliche Staffel unbekannt);
   hier steht die Differenz, die der Rechenkern aus 51.667 x 12 bildet. */
const GOLDEN_ZEILEN: ReadonlyArray<[string, string, Rechenergebnis["jeMietverhaeltnis"][number]["zeilen"][number]["schluessel"], number, [number, number, number]]> = [
  ["z1", "Heizung, Warm- und Kaltwasser", "externe_abrechnung", 726_435, [182_711, 221_754, 321_970]],
  ["z2", "Allgemeinstrom", "personen", 73_859, [13_234, 26_468, 34_155]],
  ["z3", "Feuerversicherung", "wohnflaeche", 125_207, [26_359, 36_070, 62_776]],
  ["z4", "Schornsteinfeger, Gebäudeanteil", "wohnflaeche", 27_088, [5_702, 7_803, 13_581]],
  ["z5", "Schornsteinfeger, Kamin der Einheit 3", "direktzuordnung", 1_680, [0, 0, 1_680]],
  ["z6", "Gebäudeversicherung", "wohnflaeche", 38_203, [8_042, 11_005, 19_154]],
  ["z7", "Wartung der Heizungsanlage", "wohnflaeche", 34_520, [7_267, 9_944, 17_307]],
  ["z8", "Grundsteuer", "wohnflaeche", 146_188, [30_776, 42_115, 73_296]],
  ["z9", "Niederschlagswasser", "wohnflaeche", 15_762, [3_318, 4_540, 7_902]],
  ["z10", "Müllbeseitigung", "personen", 67_140, [12_030, 24_060, 31_048]],
  ["z11", "Gebäudereinigung", "einheiten", 110_240, [36_746, 36_746, 36_746]],
];

const GOLDEN_MV: ReadonlyArray<{ id: string; einheit: string; bezeichnung: string; summe: number; vorauszahlung: number }> = [
  { id: "mv1", einheit: "e1", bezeichnung: "Einheit 1", summe: 326_185, vorauszahlung: 276_000 },
  { id: "mv2", einheit: "e2", bezeichnung: "Einheit 2", summe: 420_505, vorauszahlung: 357_000 },
  { id: "mv3", einheit: "e3", bezeichnung: "Einheit 3", summe: 619_615, vorauszahlung: 620_004 },
];

function beispielrechnung(): Rechenergebnis {
  return {
    zeitraum: { von: "2024-08-01", bis: "2025-07-31" },
    jeMietverhaeltnis: GOLDEN_MV.map((m, spalte) => ({
      mietverhaeltnisId: m.id,
      bezeichnung: m.bezeichnung,
      einheitId: m.einheit,
      tage: 365,
      zeilen: GOLDEN_ZEILEN.map(([kostenzeileId, bezeichnung, schluessel, gesamt, anteile]) => ({
        kostenzeileId,
        bezeichnung,
        schluessel,
        betragGesamtCent: gesamt,
        /* Der Uebungsbestand kennt kein Gewerbe: der Golden-Fall ist ein
           reines Wohnhaus, und ohne Vorwegabzug ist der umgelegte Betrag der
           volle. → ADR 0148 */
        vorwegabzugCent: 0,
        umgelegtCent: gesamt,
        anteilWohnungCent: anteile[spalte],
        anteilCent: anteile[spalte],
      })),
      summeCent: m.summe,
      vorauszahlungBetriebskostenCent: m.vorauszahlung,
      vorauszahlungHeizkostenCent: 0,
      vorauszahlungCent: m.vorauszahlung,
      ergebnisCent: m.summe - m.vorauszahlung,
    })),
    vermieterCent: 17,
    nichtUmlagefaehigCent: 0,
    leerstandCent: 0,
    rundungCent: 17,
    uebrigesCent: 0,
    gesamtCent: 1_366_322,
  };
}

function rechenbefund(b: Bestand, a: Abrechnung): Rechenbefund {
  const p = pruefung(b, a);
  if (p.hindernisse.length > 0) return { ok: false, gruende: p.hindernisse };
  return {
    ok: true, abrechnung: beispielrechnung(), beispiel: true, freigegeben: b.freigaben[a.id] ?? [],
    stand: { kennung: a.id, fingerabdruck: abdruckImNachbau(b, a) },
  };
}

/* Der Fingerabdruck im Nachbau (ADR 0231). Der Mock rechnet immer dieselbe
   Beispielrechnung; der Abdruck haengt deshalb an dem, woraus der Server
   rechnen wuerde - den Positionen des Zeitraums und den Einheiten des
   Objekts mit ihren Mietverhaeltnissen. Aendert sich davon etwas, etwa in
   einem zweiten Tab, lehnt die naechste Handlung mit `stand_geaendert` ab,
   wie am Server. Kein kryptografischer Abdruck, nur ein Vergleichswert. */
/* Anschrift, Einheit und Familiennamen fuer den Dateinamen (ADR 0508), wie
   `namensteileDerFassung` am Server: die Strasse mit Hausnummer, sonst die
   Bezeichnung des Hauses; je Mieter der Nachname, sonst der Vorname. */
function namensteileImNachbau(b: Bestand, mietverhaeltnisId: string): { anschrift: string; lage: string; nachnamen: string[] } {
  for (const o of b.objekte) {
    for (const e of o.einheiten) {
      const mv = e.mietverhaeltnisse.find((m) => m.id === mietverhaeltnisId);
      if (!mv) continue;
      const strasse = (o.strasse ?? "").trim();
      const personen = mv.mieter?.length ? mv.mieter : [mv.hauptmieter];
      return {
        anschrift: strasse ? `${strasse} ${(o.hausnummer ?? "").trim()}`.trim() : (o.bezeichnung ?? "").trim(),
        lage: (e.bezeichnung ?? "").trim(),
        nachnamen: personen.map((m) => (m.nachname ?? "").trim() || (m.vorname ?? "").trim()).filter(Boolean),
      };
    }
  }
  return { anschrift: "", lage: "", nachnamen: [] };
}

function abdruckImNachbau(b: Bestand, a: Abrechnung): string {
  const objekt = b.objekte.find((o) => o.id === a.objekt_id);
  const text = JSON.stringify({ positionen: a.positionen, einheiten: objekt?.einheiten ?? [] });
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

/* Wie `standFuerHandlung` am Server: stimmt der Abdruck nicht mehr, wird
   nichts gesetzt. Derselbe Satz wie in lib/server/schnappschuss.ts. */
function verlangeGleichenStand(b: Bestand, a: Abrechnung, stand: Handlungsstand): void {
  if (stand.fingerabdruck !== abdruckImNachbau(b, a)) {
    throw new ApiFehler(
      "stand_geaendert",
      "Die Zahlen haben sich seit dem Öffnen geändert. Gespeichert wurde nichts. "
        + "Sehen Sie sich die neuen Zahlen an und entscheiden Sie dann noch einmal.",
    );
  }
}

/* ---------------------------------------------------------------------------
   Die Abrechnung an den Mieter als PDF, im Nachbau (ADR 0246).

   Das Blatt ist ein kleines PDF mit drei Zeilen, nicht das Dokument des
   Servers: genug, um Ansehen, Pruefsumme, Freigabe und Herunterladen zu
   pruefen. Die Pruefsumme ist wie am Server die SHA-256 der Datei.

   Einheit 3 der Beispielrechnung gilt hier als ausgezogen, damit der Mangel
   der fehlenden Anschrift nach Auszug zu sehen ist; am Server haengt das am
   Ende des Mietverhaeltnisses. */
const MOCK_AUSGEZOGEN = new Set(["mv3"]);

/* Mieteingaenge im Nachbau (#1539): was als bezahlt geklickt ist, nur fuer
   diese Sitzung. */
const mieteingaengeBezahlt = new Set<string>();
function mieteingaengeNachbau(objekte: Objekt[]): import("@/lib/vertrag").Mieteingaenge {
  const jetzt = new Date();
  const monatVon = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const monate = [-3, -2, -1, 0, 1].map((n) => monatVon(new Date(jetzt.getFullYear(), jetzt.getMonth() + n, 15)));
  const laufend = monatVon(jetzt);
  const faellig = (m: string) => m < laufend || (m === laufend && jetzt.getDate() >= 6);
  const zeilen: import("@/lib/vertrag").Mieteingangszeile[] = [];
  for (const m of [...monate].reverse()) {
    for (const o of objekte) {
      for (const e of o.einheiten) {
        for (const mv of e.mietverhaeltnisse) {
          if (mv.beginn.slice(0, 7) > m || (mv.ende && mv.ende.slice(0, 7) < m)) continue;
          const bezahlt = mieteingaengeBezahlt.has(`${mv.id}:${m}`);
          zeilen.push({
            mietverhaeltnis_id: mv.id, monat: m, objekt_id: o.id, objekt: o.bezeichnung, einheit_id: e.id,
            einheit: e.bezeichnung, mieter: `${mv.hauptmieter.vorname} ${mv.hauptmieter.nachname}`.trim() || null,
            soll_cent: mv.kaltmiete_cent > 0 ? mv.kaltmiete_cent : null, faellig: faellig(m), bezahlt,
            bank_am: null, von_hand: bezahlt, aus_jahresbestaetigung: false, geaendert_am: bezahlt ? jetzt.toISOString().slice(0, 10) : null,
          });
        }
      }
    }
  }
  const kachelMonat = [...monate].reverse().find(faellig) ?? null;
  const imMonat = zeilen.filter((z) => z.monat === kachelMonat);
  const eingegangen = imMonat.filter((z) => z.bezahlt).length;
  return {
    ok: true, heute: jetzt.toISOString().slice(0, 10), zeilen,
    kachel: kachelMonat && imMonat.length > 0
      ? { monat: kachelMonat, erwartet: imMonat.length, eingegangen: eingegangen > 0 ? eingegangen : null, bestaetigt_am: eingegangen > 0 ? jetzt.toISOString().slice(0, 10) : null }
      : null,
  };
}

function pdfImNachbau(zeilen: string[]): string {
  const ascii = (t: string) => t.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/[()\\]/g, "");
  const strom = ["BT /F1 14 Tf 56 780 Td 18 TL", ...zeilen.map((z) => `(${ascii(z)}) Tj T*`), "ET"].join("\n");
  const objekte = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${strom.length} >>\nstream\n${strom}\nendstream`,
  ];
  let text = "%PDF-1.4\n";
  const stellen: number[] = [];
  objekte.forEach((o, i) => {
    stellen.push(text.length);
    text += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = text.length;
  text += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n`;
  text += stellen.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("");
  text += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return text;
}

async function sha256(text: string): Promise<string> {
  const roh = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(roh)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/* Wie `fristhinweis` am Server, nur der Satz verkuerzt: die Frist endet
   zwoelf Monate nach dem Zeitraum, und eine Nachzahlung danach bekommt den
   Hinweis. */
function fristhinweisImNachbau(bis: string, ergebnisCent: number): string[] {
  const [j, m, t] = bis.split("-");
  const ende = `${Number(j) + 1}-${m}-${t}`;
  if (new Date().toISOString().slice(0, 10) <= ende || ergebnisCent <= 0) return [];
  return [`Die Frist für diese Abrechnung endete am ${t}.${m}.${Number(j) + 1}. (Nachbau des Hinweises vom Server.)`];
}

/* Die Art der Umlagevereinbarung je Mietverhaeltnis, nur fuer diese Sitzung (#1394). */
/* Die gedeutete Umlagevereinbarung eines Mietvertrags im Mock, nach dem
   Dateinamen (#1394, Punkt 4). */
function umlageImMock(dateiname: string | null | undefined): Vertragsvorschlag["umlage"] {
  const name = (dateiname ?? "").toLowerCase();
  if (name.includes("umlage-unbekannt")) return { art: null, kostenarten: [], ohneKostenart: [] };
  if (!name.includes("umlage-einzeln")) return { art: "pauschal", kostenarten: [], ohneKostenart: [] };
  return {
    art: "einzeln",
    kostenarten: [
      { code: "grundsteuer", wortlaut: "Grundsteuer" },
      { code: "wasserversorgung", wortlaut: "Wasser" },
      { code: "entwaesserung", wortlaut: "Abwasser" },
      { code: "muellbeseitigung", wortlaut: "Müllabfuhr" },
      { code: "versicherung_umlegbar", wortlaut: "Versicherung" },
      { code: "versicherung_gebaeude", wortlaut: "Versicherung" },
    ],
    ohneKostenart: ["Sonstige Kosten laut Anlage"],
  };
}

const umlagevereinbarungen = new Map<string, import("@/lib/vertrag").Umlagestand["umlagevereinbarung"]>();

const datumImText = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");

function ohneInterna(f: NonNullable<Bestand["ausgang"]>[number]): Ausgangsfassung {
  const { abrechnung_id: _a, abdruck: _d, text: _t, ergebnis_cent: _e, ...fassung } = f;
  void _a; void _d; void _t; void _e;
  return fassung;
}

/* ---------------------------------------------------------------------------
   Die ersetzten Betraege, im Nachbau (ADR 0236, seit ADR 0275 ohne
   Rueckfrage).

   Gelesen sind im Nachbau immer dieselben Betraege, die der
   Vertragsvorschlag nennt. Gefragt wird je Betrag, der gelesen ist, anders
   eingetragen wurde und den kein mitbestaetigtes Schreiben aendert; der
   Nachbau nimmt vereinfacht an, dass ein Schreiben die Kaltmiete aendert.
   Wie `betragsfragen` und `betragsspanne` in lib/betragsherkunft.ts. */
const MOCK_GELESENE_BETRAEGE: Record<UeberschreibbarerBetrag, number> = {
  kaltmiete_cent: 62000,
  vorauszahlung_betriebskosten_cent: 11000,
  vorauszahlung_heizkosten_cent: 7000,
};

function betragsfragenImNachbau(e: Uebernahmeeingabe): Betragsfrage[] {
  if (e.angesehen === false) return [];
  const mv = e.mietverhaeltnis;
  const vz = mv.vorauszahlungen.find((v) => v.gueltig_ab === mv.beginn) ?? null;
  const eingetragen: Record<UeberschreibbarerBetrag, number | null> = {
    kaltmiete_cent: mv.kaltmieten?.length
      ? (mv.kaltmieten.find((k) => k.gueltig_ab === mv.beginn)?.betrag_cent ?? null)
      : mv.kaltmiete_cent || null,
    vorauszahlung_betriebskosten_cent: vz ? vz.betriebskosten_cent : null,
    vorauszahlung_heizkosten_cent: vz ? vz.heizkosten_cent : null,
  };
  const heute = new Date().toISOString().slice(0, 10);
  const [j, m, t] = mv.beginn.split("-").map(Number);
  const danach = new Date(Date.UTC(j, m - 1, t + 1)).toISOString().slice(0, 10);
  const ende = mv.ende || null;
  const spanne = { fruehestens: danach, spaetestens: ende !== null && ende < heute ? ende : heute };
  const mitSchreiben = (e.mietanpassungen ?? []).length > 0;
  return (Object.keys(MOCK_GELESENE_BETRAEGE) as UeberschreibbarerBetrag[])
    .filter((feld) => {
      const ein = eingetragen[feld];
      if (ein === null || ein === MOCK_GELESENE_BETRAEGE[feld]) return false;
      return !(feld === "kaltmiete_cent" && mitSchreiben);
    })
    .map((feld) => ({ feld, gelesen_cent: MOCK_GELESENE_BETRAEGE[feld], eingegeben_cent: eingetragen[feld] as number, ...spanne }));
}

/* ---------------------------------------------------------------------------
   Kalender und Abrechnungszeitraum - wie lib/rechnen.ts:30-55 im Backend.
   Der Zeitraum eines Wirtschaftsjahres beginnt am eingetragenen Tag und
   Monat; `jahr` ist das Jahr, in dem er beginnt. */
const zwei = (n: number) => String(n).padStart(2, "0");

function tagDavor(iso: string): string {
  const [j, m, d] = iso.split("-").map(Number);
  const x = new Date(Date.UTC(j, m - 1, d - 1));
  return `${x.getUTCFullYear()}-${zwei(x.getUTCMonth() + 1)}-${zwei(x.getUTCDate())}`;
}

function abrechnungszeitraum(o: Objekt, jahr: number): { von: string; bis: string } {
  const monat = o.wirtschaftsjahr_beginn_monat || 1;
  const tag = o.wirtschaftsjahr_beginn_tag || 1;
  const von = `${jahr}-${zwei(monat)}-${zwei(tag)}`;
  const d = new Date(Date.UTC(jahr + 1, monat - 1, tag));
  const bis = tagDavor(`${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`);
  return { von, bis };
}

/* In welches Wirtschaftsjahr ein Datum faellt. */
function jahrFuer(o: Objekt, datum: string): number {
  const j = Number(datum.slice(0, 4));
  return datum >= abrechnungszeitraum(o, j).von ? j : j - 1;
}

/* Die Stufe, die an einem Tag gilt: die letzte mit gueltig_ab <= tag. */
function stufeAm<T extends { gueltig_ab: string }>(stufen: T[], tag: string): T | null {
  let gilt: T | null = null;
  for (const s of [...stufen].sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1))) {
    if (s.gueltig_ab <= tag) gilt = s;
  }
  return gilt;
}

/* Ein Betrag aus einer Stufenreihe im Zeitraum: je Monat der Betrag der
   geltenden Stufe. Stand-in fuer betragImZeitraum() im Rechenkern, auf ganze
   Monate vereinfacht; die tagesgenaue Rechnung liefert spaeter das Backend.
   `betrag` sagt, welcher Teil der Stufe zaehlt - so dienen dieselben Monate
   der Vorauszahlung wie der Kaltmiete (ADR 0077). */
function monatsweise<T extends { gueltig_ab: string }>(
  stufen: T[],
  betrag: (s: T) => number,
  mv: Mietverhaeltnis,
  von: string,
  bis: string,
): number {
  const start = mv.beginn > von ? mv.beginn : von;
  const ende = mv.ende && mv.ende < bis ? mv.ende : bis;
  if (start > ende) return 0;
  let summe = 0;
  let [j, m] = [Number(start.slice(0, 4)), Number(start.slice(5, 7))];
  while (`${j}-${zwei(m)}-01` <= ende) {
    const s = stufeAm(stufen, `${j}-${zwei(m)}-01`);
    if (s) summe += betrag(s);
    m += 1; if (m > 12) { m = 1; j += 1; }
  }
  return summe;
}

/* Vorauszahlung im Zeitraum, beide Anteile zusammen. */
function sollImZeitraum(mv: Mietverhaeltnis, von: string, bis: string): number {
  return monatsweise(mv.vorauszahlungen, (s) => s.betriebskosten_cent + s.heizkosten_cent, mv, von, bis);
}

function mietverhaeltnisseImZeitraum(o: Objekt, von: string, bis: string) {
  return o.einheiten.flatMap((e, i) =>
    e.mietverhaeltnisse
      .filter((mv) => mv.beginn !== "" && mv.beginn <= bis && (mv.ende === null || mv.ende >= von))
      .map((mv) => ({ einheit: e, einheitName: e.bezeichnung.trim() || `Einheit ${i + 1}`, mv })),
  );
}

/* Schritt "Kosten": Soll aus den Stufen, Ist vom Vermieter. Die Differenz und
   ihr Stand kommen von hier, wie spaeter vom Backend; die Seite zeigt nur. */
function zahlungen(b: Bestand, a: Abrechnung): Zahlungen {
  const objekt = b.objekte.find((o) => o.id === a.objekt_id);
  const gespeichert = b.zahlungen[a.id] ?? {};
  const imZeitraum = objekt ? mietverhaeltnisseImZeitraum(objekt, a.zeitraum_von, a.zeitraum_bis) : [];
  const belegt = new Set(imZeitraum.map((x) => x.einheit.id));
  return {
    bank_angebunden: false,
    mietverhaeltnisse: imZeitraum.map(({ einheitName, mv }) => {
      const soll = sollImZeitraum(mv, a.zeitraum_von, a.zeitraum_bis);
      /* "Vollstaendig gezahlt" folgt dem vereinbarten Betrag (ADR 0303). */
      const vollstaendig = gespeichert[mv.id]?.vollstaendig === true;
      const ist = vollstaendig ? soll : gespeichert[mv.id]?.ist_cent ?? null;
      const differenz = ist == null ? null : ist - soll;
      const stand: Zahlungsstand =
        differenz == null ? "offen" : differenz === 0 ? "vollstaendig" : differenz < 0 ? "rueckstand" : "ueberzahlung";
      return {
        mietverhaeltnis_id: mv.id,
        einheit_bezeichnung: einheitName,
        bezeichnung: mv.bezeichnung.trim() || einheitName,
        soll_cent: soll,
        ist_cent: ist,
        differenz_cent: differenz,
        stand,
        quelle: "vermieter",
        vollstaendig,
      };
    }),
    einheiten_ohne_mietverhaeltnis: (objekt?.einheiten ?? [])
      .filter((e) => !belegt.has(e.id))
      .map((e, i) => e.bezeichnung.trim() || `Einheit ${i + 1}`),
  };
}

/* Schritt "Abschluss": die Einnahmen des Zeitraums (ADR 0077). Zeilen wie
   sollEinnahmenImZeitraum() im Rechenkern: Kaltmiete und beide Vorauszahlungen
   je Mietverhaeltnis, dazu die Summe - gerechnet hier, nicht in der Seite.
   Ohne Mietstufe ist die Miete unbekannt, nicht null; `mieteBekannt` sagt es,
   und die Summe bleibt dann ohne sie. */
function einnahmen(b: Bestand, a: Abrechnung): Einnahmen {
  const objekt = b.objekte.find((o) => o.id === a.objekt_id);
  const imZeitraum = objekt ? mietverhaeltnisseImZeitraum(objekt, a.zeitraum_von, a.zeitraum_bis) : [];

  /* Wie der Rechenkern (lib/abrechnung/abrechnung.ts, `vorauszahlungImZeitraum`):
     ohne hinterlegte Vorauszahlung wird abgewiesen, nicht mit null gerechnet -
     unbekannt ist nicht null.

     Bis zum 2026-09-21 warf der Mock an dieser Stelle `nicht_rechenbar` und
     nahm damit die ganze Ansicht weg: keine Zeile, keine Summe, kein Haken.
     Seit ADR 0142 rechnet der Server je Mietverhaeltnis einzeln und fuehrt die
     Luecken in einem eigenen Feld; der Mock tut jetzt dasselbe. Der Name ist
     der, der auch in den Zeilen steht - **nie eine Kennung** (Issue #102).
     Wortlaut und Zeilenumbruch wie im Kern. */
  const luecken: Einnahmenluecke[] = [];
  const rechenbar: typeof imZeitraum = [];
  for (const eintrag of imZeitraum) {
    const { einheitName, mv } = eintrag;
    const name = mv.bezeichnung.trim() || einheitName;
    const stufen = [...mv.vorauszahlungen].sort((x, y) => x.gueltig_ab.localeCompare(y.gueltig_ab));
    if (stufen.length === 0) {
      luecken.push({
        mietverhaeltnisId: mv.id,
        bezeichnung: name,
        meldung: `Fuer ${name} ist keine Vorauszahlung hinterlegt.\n`
          + "Unbekannt ist nicht null: ohne Angabe waere die Nachzahlung um den "
          + "gesamten vorausgezahlten Betrag zu hoch.",
      });
      continue;
    }
    if (stufen[0].gueltig_ab > mv.beginn) {
      luecken.push({
        mietverhaeltnisId: mv.id,
        bezeichnung: name,
        meldung: `Die fruehste Vorauszahlung von ${name} gilt erst ab `
          + `${stufen[0].gueltig_ab}, das Mietverhaeltnis beginnt aber am ${mv.beginn}.\n`
          + "Fuer die Zeit dazwischen ist kein Betrag bekannt.",
      });
      continue;
    }
    rechenbar.push(eintrag);
  }

  const zeilen = rechenbar.map(({ einheitName, mv }) => {
    const von = mv.beginn > a.zeitraum_von ? mv.beginn : a.zeitraum_von;
    const bis = mv.ende && mv.ende < a.zeitraum_bis ? mv.ende : a.zeitraum_bis;
    const mieteBekannt = (mv.kaltmieten?.length ?? 0) > 0;
    const kaltmieteCent = mieteBekannt
      ? monatsweise(mv.kaltmieten ?? [], (s) => s.betrag_cent, mv, a.zeitraum_von, a.zeitraum_bis)
      : 0;
    const betriebskosten = monatsweise(mv.vorauszahlungen, (s) => s.betriebskosten_cent, mv, a.zeitraum_von, a.zeitraum_bis);
    const heizkosten = monatsweise(mv.vorauszahlungen, (s) => s.heizkosten_cent, mv, a.zeitraum_von, a.zeitraum_bis);
    return {
      mietverhaeltnisId: mv.id,
      bezeichnung: mv.bezeichnung.trim() || einheitName,
      tage: von <= bis ? tageZwischen(von, bis) + 1 : 0,
      kaltmieteCent,
      mieteBekannt,
      vorauszahlungBetriebskostenCent: betriebskosten,
      vorauszahlungHeizkostenCent: heizkosten,
      gesamtCent: kaltmieteCent + betriebskosten + heizkosten,
    };
  });
  const gespeichert = (b.einnahmen ?? {})[a.id] ?? null;
  return {
    zeilen,
    luecken,
    soll_cent: zeilen.reduce((s, z) => s + z.gesamtCent, 0),
    bestaetigt_am: gespeichert?.bestaetigt_am ?? null,
    bestaetigt_soll_cent: gespeichert?.soll_cent ?? null,
  };
}
/* Schritt "Kosten": der Vorwegabzug fuer Gewerbe (ADR 0148). `hat_gewerbe`
   kommt wie am Server aus `einheit.nutzungsart` - die Regel steht hier, damit
   die Seite sie nicht selbst fuehrt. Falsch heisst nicht, dass eine Zeile
   verfaellt: die Nutzungsart kann nachtraeglich geaendert worden sein. */
function vorwegabzug(b: Bestand, a: Abrechnung): Vorwegabzugsansicht {
  const gewerbeeinheiten = gewerbeeinheitenDes(b, a.objekt_id);
  return {
    ok: true,
    objekt_id: a.objekt_id,
    jahr: Number(a.zeitraum_von.slice(0, 4)),
    /* Wie am Server (ADR 0266): Einheit und Pauschalmiete immer gesetzt, die
       Einheit null, wo sie fehlt. Aeltere Zeilen im Browser kennen beides
       nicht; bei genau einer Gewerbeeinheit ist es dann diese. */
    zeilen: ((b.vorwegabzuege ?? {})[a.id] ?? []).map((z) => ({
      ...z,
      einheit_id: z.einheit_id ?? (gewerbeeinheiten.length === 1 ? gewerbeeinheiten[0].id : null),
      in_pauschalmiete: z.in_pauschalmiete ?? false,
    })),
    hat_gewerbe: gewerbeeinheiten.length > 0,
    gewerbeeinheiten,
  };
}

/* Die Einheiten, die einen Vorwegabzug tragen koennen: Gewerbe oder
   gemischt, nach Bezeichnung (ADR 0266). */
function gewerbeeinheitenDes(b: Bestand, objektId: string): { id: string; bezeichnung: string }[] {
  const objekt = b.objekte.find((o) => o.id === objektId);
  return (objekt?.einheiten ?? [])
    .filter((e) => e.nutzungsart === "gewerbe" || e.nutzungsart === "gemischt")
    .map((e) => ({ id: e.id, bezeichnung: e.bezeichnung }))
    .sort((x, y) => x.bezeichnung.localeCompare(y.bezeichnung, "de"));
}

/* ---------------------------------------------------------------------------
   Schritt "Pruefen": was das System allein weiss.

   Erwartete Kostenarten im ersten Jahr, wenn es kein Vorjahr gibt: ein
   Anhalt aus dem Katalog der Betriebskostenverordnung, hier auf die
   Bezeichnungen des Mocks gebracht. Im echten System kommt die Liste aus
   der Tabelle kostenart. Heizung nur, wenn das Objekt eine Heizung hat. */
const ERWARTET_KATALOG = [
  "grundsteuer",
  "wasserversorgung",
  "entwaesserung",
  "strassenreinigung",
  "muellbeseitigung",
  "schornsteinfeger",
  /* Seit ADR 0486 (#1644) die Sammelart statt der alten Versicherungsarten. */
  "versicherung_umlegbar",
];

/* Das heutige Datum in Ortszeit, nicht in Weltzeit: bei einer Frist zaehlt
   jeder Tag, und nachts liegt UTC noch im Vortag. */
function heuteIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const tt = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${tt}`;
}

/* Zwoelf Monate nach Ende des Zeitraums, wie die generierte Spalte
   abrechnung.frist_ende. Ein 29. Februar wird zum 28. */
function fristAus(zeitraumBis: string): string {
  const jahr = Number(zeitraumBis.slice(0, 4)) + 1;
  const rest = zeitraumBis.slice(4) === "-02-29" ? "-02-28" : zeitraumBis.slice(4);
  return `${jahr}${rest}`;
}

function tageZwischen(von: string, bis: string): number {
  return Math.round((Date.parse(bis) - Date.parse(von)) / 86_400_000);
}


function pruefung(b: Bestand, a: Abrechnung): Pruefung {
  const objekt = b.objekte.find((o) => o.id === a.objekt_id);
  const heute = heuteIso();
  const fristEnde = fristAus(a.zeitraum_bis);
  const jahr = Number(a.zeitraum_von.slice(0, 4));

  const vorjahr = abrechnungen(b).find(
    (x) => x.objekt_id === a.objekt_id && x.zeitraum_von.slice(0, 4) === String(jahr - 1) && x.positionen.length > 0,
  );
  /* Die Rangfolge aus lib/vertrag.ts, seit dem 2026-09-15 dreistufig: die vom
     Vermieter bestaetigte Praxis schlaegt das Vorjahr, das Vorjahr den
     Katalog (ADR 0097). */
  const praxis = geltendeFuer(jahr, geltendePraxisAus(b, a.objekt_id));
  const quelle: Pruefung["vollstaendigkeit"]["quelle"] = praxis.length > 0 ? "praxis" : vorjahr ? "vorjahr" : "katalog";
  const erwartet =
    praxis.length > 0 ? praxis.map((p) => p.kostenartCode)
    : vorjahr
      ? [...new Set(vorjahr.positionen.map((p) => p.kostenart_code))]
      /* Nur ein ausdrueckliches "keine" nimmt die Heizung aus der Erwartung.
         Eine noch nicht gewaehlte Heizungsart (null) tut es nicht: aus einer
         fehlenden Antwort folgt keine. Der Beleg wird dann erwartet und als
         Luecke gezeigt — das ist der Weg herum, auf dem der Vermieter zu
         seinem Blatt kommt. → ADR 0149 */
      : [...ERWARTET_KATALOG, ...(objekt && objekt.heizungsart !== "keine" ? ["heizung"] : [])];
  /* Nur gezaehlte Rechnungen, wie lib/server/pruefung.ts (Pruefrunde 2,
     Befund 3): eine ungepruefte Grundsteuer ist keine vorhandene. */
  const vorhanden = objekt ? vorhandeneKostenartenImMock(b, objekt, a) : new Set<string>();
  const fehlend = erwartet.filter((k) => !vorhanden.has(k));
  const gespeichert = b.pruefungen[a.id] ?? { luecken: [], mietverhaeltnisse: [] };
  const bestaetigt = new Set(gespeichert.mietverhaeltnisse ?? []);

  const imZeitraum = objekt ? mietverhaeltnisseImZeitraum(objekt, a.zeitraum_von, a.zeitraum_bis) : [];

  /* Die Regeln aus hindernisse() in lib/rechnen.ts des Backends, soweit sie
     Stammdaten betreffen; seit der Nachpruefung vom 2026-10-15 an einer
     Stelle mit ihren Befunden (`hindernisseImMock`). */
  const hindernisse: string[] = hindernisseImMock(b, a).map((h) => h.satz);

  /* Was dem Versand fehlt und der Vorschlag fuer das Bankkonto, nach der
     Regel aus lib/server/pruefung.ts und `kontovorschlagMitZiel` (#1568):
     nur mit Profil, nur solange das Objekt kein eigenes hat; ohne Bankkonto
     in den Profildaten fuer das Profil, mit einem anderen dort fuer das
     Objekt, mit demselben keiner. Der Nachbau liest kein Bankkonto aus alten
     Abrechnungen und nimmt deshalb ein festes Beispiel. */
  const profilkonto = b.profil?.zahlungskonto ?? null;
  const ausgangsmaengel: import("@/lib/vertrag").Ausgangsmangel[] = b.profil && objekt && !objekt.zahlungskonto && !profilkonto
    ? [{ art: "kein_zahlungskonto", satz: "Es ist kein Konto für Zahlungen hinterlegt, weder im Profil noch an diesem Objekt.", objekt: objekt.id }]
    : [];
  const beispiel = "DE02120300000000202051";
  const zahlungskonto_vorschlag: import("@/lib/vertrag").Zahlungskontovorschlag | null =
    b.profil && objekt && !objekt.zahlungskonto && (!profilkonto || normalisiereIban(profilkonto.iban) !== beispiel)
      ? {
        iban: beispiel,
        ziel: profilkonto ? "objekt" : "profil",
        kontoinhaber: null,
        fundstelle: null,
        quelle_beleg_ids: [],
        zeitraum_von: `${jahr - 1}-01-01`,
        zeitraum_bis: `${jahr - 1}-12-31`,
        jahr_bezeichnung: String(jahr - 1),
      }
      : null;

  return {
    ausgangsmaengel,
    zahlungskonto_vorschlag,
    zeitraum_von: a.zeitraum_von,
    zeitraum_bis: a.zeitraum_bis,
    zeitraum_beendet: heute > a.zeitraum_bis,
    frist_ende: fristEnde,
    frist_abgelaufen: heute > fristEnde,
    tage_bis_frist: tageZwischen(heute, fristEnde),
    hindernisse: [...new Set(hindernisse)],
    /* Der Nachbau fuehrt die Hindernisse nur als Saetze; die Wege zur
       Behebung zeigt die Seite erst mit den Befunden des Servers. */
    befunde: [],
    /* Wie am Server (lib/server/abrechnung.ts, ADR 0337, Punkt 4): solange
       offen ist, ob das Objekt zu einer Eigentuemergemeinschaft gehoert,
       eine Frage und keine Sperre, mit einer Hausgeldabrechnung des Objekts
       als Vorschlag. Die uebrigen Hinweise des Servers kennt der Nachbau
       nicht. */
    hinweise_abrechnung: objekt && (objekt.ist_weg ?? null) === null
      ? [{
        art: "eigentuemergemeinschaft_offen" as const,
        meldung: "Gehört das Objekt zu einer Eigentümergemeinschaft?",
        beleg_id: belege(b).find((x) => x.objekt_id === objekt.id && geltendeArt(x) === "hausgeldabrechnung")?.id ?? null,
      }]
      : [],
    vollstaendigkeit: {
      quelle,
      fehlend,
      bestaetigt: gespeichert.luecken.filter((k) => fehlend.includes(k)),
    },
    mietverhaeltnisse: imZeitraum.map(({ einheitName, mv }) => {
      const von = mv.beginn > a.zeitraum_von ? mv.beginn : a.zeitraum_von;
      const bis = mv.ende && mv.ende < a.zeitraum_bis ? mv.ende : a.zeitraum_bis;
      const vz = stufeAm(mv.vorauszahlungen, von);
      const pz = stufeAm(mv.personenzahlen, von);
      return {
        id: mv.id,
        einheit_bezeichnung: einheitName,
        bezeichnung: mv.bezeichnung.trim() || einheitName,
        beginn: mv.beginn,
        ende: mv.ende,
        nutzung_von: von,
        nutzung_bis: bis,
        personen_hundertstel: pz ? pz.personen_hundertstel : null,
        vorauszahlung_monat_cent: vz ? vz.betriebskosten_cent + vz.heizkosten_cent : null,
        bestaetigt: bestaetigt.has(mv.id),
      };
    }),
  };
}
/* --- Hinweise der Abrechnung (Nachpruefung, Gruppe Rechnung) ---------------
   Wie `abrechnungPruefen` in lib/server/abrechnung.ts, soweit es zwei
   Hinweise betrifft, mit denselben reinen Regeln aus lib/:

   - `vorauszahlung_angenommen` (ADR 0303, #928): der Zeitraum laeuft noch,
     und fuer Mietverhaeltnisse mit vereinbarter Vorauszahlung ist nicht
     angegeben, was gezahlt ist. Eine fuer alle.
   - `rechnung_in_anderem_jahr` (ADR 0355, Punkt 5, #1034): beim
     Abflussprinzip eine Rechnung, die nach ihrem Rechnungsdatum in ein
     anderes Jahr faellt, obwohl ihre Leistung diesen Zeitraum beruehrt.

   Angehaengt an das, was `pruefung()` schon traegt, damit andere Hinweise
   daneben stehen bleiben. Die Saetze sind die des Servers (Platzhalter). */
function mitRechnungshinweisen(b: Bestand, a: Abrechnung, p: Pruefung): Pruefung {
  const objekt = b.objekte.find((o) => o.id === a.objekt_id);
  if (!objekt) return p;
  const z = { von: a.zeitraum_von, bis: a.zeitraum_bis };
  const hinweise: Abrechnungshinweis[] = [];
  const euro = (cent: number) => (cent / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tag = (t: string) => `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`;
  if (objekt.abrechnungsprinzip === "abfluss") {
    for (const x of belege(b)) {
      if (x.objekt_id !== objekt.id || x.positionen.length === 0 || !x.rechnungsdatum) continue;
      /* Nur, was die Abrechnung zaehlt: geprueft oder ohne Karte uebernommen
         (Pruefrunde 1, Befund 3). */
      if (!x.vom_nutzer_geprueft && (x.automatisch_uebernommen_am ?? null) === null) continue;
      if (traegtKeineEigenenKosten(geltendeArt(x))) continue;
      const anders = rechnungInAnderemJahr({
        zahlungsdatum: x.zahlungsdatum, bezahltImMonat: alsMonat(x.bezahlt_im_monat ?? null), bezahltImJahr: x.bezahlt_im_jahr ?? null,
        rechnungsdatum: x.rechnungsdatum, belegart: geltendeArt(x), leistungszeitraum: leistungszeitraumDerZeilen(x.positionen),
      }, z, x.positionen);
      if (anders === null) continue;
      const betrag = x.bruttobetrag_cent ?? null;
      hinweise.push({
        art: "rechnung_in_anderem_jahr",
        meldung: `${x.lieferant?.trim() ? `Die Rechnung von ${x.lieferant.trim()}` : "Eine Rechnung"}`
          + ` vom ${tag(x.rechnungsdatum)}${betrag !== null ? ` über ${euro(betrag)} €` : ""}`
          + ` zählt nach ihrem Rechnungsdatum im Abrechnungszeitraum ${tag(anders.von)}–${tag(anders.bis)},`
          + " ihre Leistung reicht in diesen. Tragen Sie den Monat der Zahlung ein.",
        beleg_id: x.id, lieferant: x.lieferant, rechnungsdatum: x.rechnungsdatum, betrag_cent: betrag, faellt_in: anders,
      });
    }
  }
  /* Die Rechnungen im Zeitraum, die noch zu pruefen sind (ADR 0315): eine
     Warnung fuer alle, gerechnet wird ohne sie. Wortlaut wie
     `warnungZuPruefen` am Server (dort nicht ladbar). Im Zeitraum wie am
     Server: beim Abflussprinzip zaehlt unbekannt als im Zeitraum; sonst,
     auch ohne gewaehltes Prinzip, `ungepruefterBelegNachLeistung`
     (Pruefrunde 2, Befund 1). */
  {
    const zuPruefen = belege(b).filter((x) => x.objekt_id === objekt.id && x.kostenbeleg && !x.vom_nutzer_geprueft
      && (x.automatisch_uebernommen_am ?? null) === null)
      .filter((x) => {
        if (objekt.abrechnungsprinzip === "abfluss") {
          return faelltInDenZeitraum({
            zahlungsdatum: x.zahlungsdatum, bezahltImMonat: alsMonat(x.bezahlt_im_monat ?? null), bezahltImJahr: x.bezahlt_im_jahr ?? null,
            rechnungsdatum: x.rechnungsdatum, belegart: geltendeArt(x), leistungszeitraum: leistungszeitraumDerZeilen(x.positionen),
          }, z) !== false;
        }
        return ungepruefterBelegNachLeistungImMock(x, z);
      })
      .map((x) => ({ beleg_id: x.id, lieferant: x.lieferant, rechnungsdatum: x.rechnungsdatum, betrag_cent: x.bruttobetrag_cent ?? null }));
    if (zuPruefen.length > 0) {
      const eine = zuPruefen.length === 1 ? zuPruefen[0] : null;
      const name = eine === null ? null : `${eine.lieferant?.trim() || "Eine Rechnung"}${eine.rechnungsdatum ? ` vom ${tag(eine.rechnungsdatum)}` : ""}`;
      hinweise.push({
        art: "belege_ungeprueft",
        meldung: name !== null
          ? `${name} gehört vermutlich in diesen Zeitraum und ist noch nicht geprüft. Sie ist in dieser Abrechnung nicht enthalten.`
          : `${zuPruefen.length} Rechnungen gehören vermutlich in diesen Zeitraum und sind noch nicht geprüft. Sie sind in dieser Abrechnung nicht enthalten.`,
        beleg_id: null,
        belege: zuPruefen,
      });
    }
  }
  if (a.zeitraum_bis >= heuteIso()) {
    const gespeichert = b.zahlungen[a.id] ?? {};
    const angenommen = mietverhaeltnisseImZeitraum(objekt, a.zeitraum_von, a.zeitraum_bis)
      .filter(({ mv }) => mv.vorauszahlungen.length > 0)
      .filter(({ mv }) => gespeichert[mv.id]?.vollstaendig !== true && gespeichert[mv.id]?.ist_cent == null)
      .map(({ mv }) => mv.id);
    if (angenommen.length > 0) {
      hinweise.push({
        art: "vorauszahlung_angenommen",
        meldung: "Der Abrechnungszeitraum läuft noch. Gerechnet ist mit den vereinbarten Vorauszahlungen; "
          + "ob sie vollständig gezahlt sind, fragen wir nach seinem Ende.",
        beleg_id: null,
        mietverhaeltnisse: angenommen,
      });
    }
  }
  if (hinweise.length === 0) return p;
  return { ...p, hinweise_abrechnung: [...(p.hinweise_abrechnung ?? []), ...hinweise] };
}

/* --- Die Personenzahl am Hindernis (ADR 0288, ADR 0338; Nachpruefung #915) --
   Wie `abrechnungPruefen` in lib/server/abrechnung.ts, soweit es die
   Personenzahl betrifft: wo nach Personen verteilt wird, je Luecke
   `keine_personenzahl` mit dem Vorschlag aus `personenvorschlag`, und nach dem
   Ende des Zeitraums einmal fuer alle `personenzahl_bestaetigen`, deren Zahl
   niemand bestaetigt hat (`unbestaetigtImZeitraum`). Die Zahl aus dem Vertrag
   kennt der Nachbau nicht; vorgeschlagen wird dann die Zahl der Mieter.

   Die Saetze der Personenzahl aus `pruefung()` werden dafuer ersetzt. Weg zur
   Behebung (`befunde`) gibt es nur, wenn danach alle Hindernisse einen haben;
   sonst bleibt es wie bisher bei den Saetzen. */
type MockStufe = import("./typen").Personenzahl & { bestaetigt_bis?: string | null; aus_beleg_id?: string | null };
const PERSONEN_SATZ_IM_MOCK = ": keine Personenzahl hinterlegt, und es wird nach Personen verteilt.";
function tagDanachImMock(t: string): string {
  return new Date(Date.parse(`${t}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}
/* Wie `ersterTagOhnePersonenzahl` am Server (dort nicht ladbar, ADR 0045). */
function ersteLueckeImMock(stufen: readonly MockStufe[], mv: Mietverhaeltnis, z: { von: string; bis: string }): { ab: string; folgende: number | null } | null {
  const von = mv.beginn > z.von ? mv.beginn : z.von;
  const bis = mv.ende !== null && mv.ende < z.bis ? mv.ende : z.bis;
  if (von > bis) return null;
  let tag = von;
  for (const s of [...stufen].sort((x, y) => x.gueltig_ab.localeCompare(y.gueltig_ab))) {
    const ende = s.gueltig_bis ?? mv.ende ?? "9999-12-31";
    if (ende < tag) continue;
    if (s.gueltig_ab > tag) return { ab: tag, folgende: s.personen_hundertstel };
    if (ende >= bis) return null;
    tag = tagDanachImMock(ende);
  }
  return { ab: tag, folgende: null };
}
function mitPersonenfragen(b: Bestand, a: Abrechnung, p: Pruefung): Pruefung {
  const objekt = b.objekte.find((o) => o.id === a.objekt_id);
  if (!objekt) return p;
  const z = { von: a.zeitraum_von, bis: a.zeitraum_bis };
  /* Nur gezaehlte Rechnungen, wie `hindernisseImMock`. */
  const nachPersonen = gezaehlteRechnungenImMock(b, objekt, a)
    .some((x) => x.positionen.some((q) => wirksamerSchluessel(q) === "personen"));
  if (!nachPersonen) return p;
  const laeuftNoch = z.bis >= heuteIso();
  const fragen: Serverhindernis[] = [];
  const zuFragen: { mietverhaeltnis: string; vorschlag: ReturnType<typeof personenvorschlag> }[] = [];
  for (const { mv } of mietverhaeltnisseImZeitraum(objekt, z.von, z.bis)) {
    /* Die Herkunft aus einer eigenen Abrechnung als `aus_beleg_id`, wie die
       Stufe am Server sie traegt. */
    const stufen = ((mv.personenzahlen ?? []) as MockStufe[])
      .map((st) => ({ ...st, aus_beleg_id: st.aus_beleg_id ?? st.aus_abrechnung?.beleg_id ?? null }));
    const vorschlag = personenvorschlag(stufen, { beleg_id: mv.beleg_id ?? null, personen_hundertstel: null, mieter: mv.mieter?.length ?? 1 });
    const luecke = ersteLueckeImMock(stufen, mv, z);
    if (luecke) {
      fragen.push({ art: "keine_personenzahl", mietverhaeltnis: mv.id, ab: luecke.ab, folgende_personen_hundertstel: luecke.folgende, vorschlag });
    } else if (!laeuftNoch && unbestaetigtImZeitraum(stufen, mv, z)) {
      zuFragen.push({ mietverhaeltnis: mv.id, vorschlag });
    }
  }
  if (zuFragen.length > 0) fragen.push({ art: "personenzahl_bestaetigen", zeitraum: z, mietverhaeltnisse: zuFragen });
  const uebrige = p.hindernisse.filter((h) => !h.endsWith(PERSONEN_SATZ_IM_MOCK));
  const hindernisse = [...uebrige, ...fragen.map((h) => serverhindernisText(h))];
  /* Wege nur, wenn jedes Hindernis einen hat (die Seite vergleicht die
     Zahl); die uebrigen bringt `mitBefunden` in derselben Reihenfolge. */
  const befunde = p.befunde.length === uebrige.length ? [...p.befunde, ...fragen] : p.befunde;
  return { ...p, hindernisse, befunde };
}

/* --- Hindernisse mit Weg (Nachpruefung #1044, #1029) ------------------------
   Die Regeln, nach denen `pruefung()` anhaelt, je mit dem Befund, den der
   Server dazu schickt (`Serverhindernis`). Bis zum 2026-10-15 fuehrte der
   Nachbau nur die Saetze, und die Pruefseite zeigte keinen Weg - auch nicht
   die Frage zum Abrechnungsprinzip, die nur mit Befunden erscheint
   (app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx). Wo der
   Nachbau keinen Befund kennt, steht null; dann bleibt es bei den Saetzen.
   Die Personenzahl ergaenzt `mitPersonenfragen`. */
type Mockhindernis = { satz: string; befund: Serverhindernis | null };
/* Die Rechnungen, die die Abrechnung zaehlt: geprueft oder ohne Karte
   uebernommen, im Zeitraum (lib/server/abrechnung.ts, ADR 0315). Im Zeitraum
   nach `belegImAbrechnungszeitraum` des Servers. Die Vollstaendigkeit
   rechnet ohne Prinzip anders: `vorhandeneKostenartenImMock`. */
function gezaehlteRechnungenImMock(b: Bestand, objekt: Objekt, a: Abrechnung): Beleg[] {
  /* Ohne Prinzip zaehlt keine Rechnung (`belegImAbrechnungszeitraum` am
     Server ist dann falsch): keine Hindernisse aus den Rechnungen, nur die
     Frage nach dem Prinzip (Pruefrunde 4, Befund 1). */
  if (objekt.abrechnungsprinzip === null) return [];
  const prinzip = objekt.abrechnungsprinzip;
  const z = { von: a.zeitraum_von, bis: a.zeitraum_bis };
  return belege(b).filter((x) => x.objekt_id === objekt.id && (x.vom_nutzer_geprueft || (x.automatisch_uebernommen_am ?? null) !== null)
    && belegImAbrechnungszeitraumImMock(prinzip, x, x.positionen, z));
}
/* Die Kostenarten, die fuer die Vollstaendigkeit in diesem Zeitraum zaehlen,
   wie `codesIm` in lib/server/pruefung.ts ueber `zeilenDerAbrechnung`: ohne
   gewaehltes Prinzip nach beiden Regeln zusammen; ohne Abschlagsrechnungen
   und Mahnungen (`traegtKeineEigenenKosten`); beim Leistungsprinzip nur die
   Zeilen, die den Zeitraum beruehren (`zeilenNachLeistung`). Pruefrunde 4,
   Befund 2. */
function vorhandeneKostenartenImMock(b: Bestand, objekt: Objekt, a: Abrechnung): Set<string> {
  const z = { von: a.zeitraum_von, bis: a.zeitraum_bis };
  const prinzipien: ("abfluss" | "leistung")[] = objekt.abrechnungsprinzip === null ? ["abfluss", "leistung"] : [objekt.abrechnungsprinzip];
  const codes = new Set<string>();
  for (const pr of prinzipien) {
    for (const x of belege(b)) {
      if (x.objekt_id !== objekt.id || !(x.vom_nutzer_geprueft || (x.automatisch_uebernommen_am ?? null) !== null)) continue;
      if (traegtKeineEigenenKosten(geltendeArt(x)) || !belegImAbrechnungszeitraumImMock(pr, x, x.positionen, z)) continue;
      for (const p of pr === "abfluss" ? x.positionen : zeilenNachLeistungImMock(geltendeArt(x), x.positionen, z)) codes.add(p.kostenart_code);
    }
  }
  return codes;
}
/* Wie `zeilenNachLeistung` in lib/server/abrechnung.ts, nur welche Zeilen
   zaehlen (der Betrag ist hier nicht gefragt). */
function zeilenNachLeistungImMock<P extends { leistungszeitraum_von: string; leistungszeitraum_bis: string; umlageschluessel?: string | null }>(
  art: string | null, zeilen: readonly P[], z: { von: string; bis: string },
): P[] {
  const endetIm = (von: string | null, bis: string | null) => von !== null && bis !== null && von <= bis && bis >= z.von && bis <= z.bis;
  if (art !== null && ZEITRAUM_ARTEN.has(art)) {
    const lz = leistungszeitraumDerZeilen(zeilen);
    return lz !== null && endetIm(lz.von, lz.bis) ? [...zeilen] : [];
  }
  return zeilen.filter((p) => (p.umlageschluessel === "externe_abrechnung"
    ? endetIm(alsTag(p.leistungszeitraum_von), alsTag(p.leistungszeitraum_bis))
    : p.leistungszeitraum_von <= z.bis && (p.leistungszeitraum_bis || p.leistungszeitraum_von) >= z.von));
}
/* Wie `belegImAbrechnungszeitraum` in lib/server/abrechnung.ts (dort nicht
   ladbar, ADR 0045), mit den reinen Regeln aus lib/abfluss.ts. Beim
   Leistungsprinzip zaehlen Hausgeld- und Messdienstabrechnungen und Zeilen
   mit Betraegen je Einheit ungeteilt in dem Jahr, in dem ihr Zeitraum endet
   (ADR 0290). */
function belegImAbrechnungszeitraumImMock(
  prinzip: "abfluss" | "leistung",
  x: Beleg,
  zeilen: readonly { leistungszeitraum_von: string; leistungszeitraum_bis: string; umlageschluessel?: string | null }[],
  z: { von: string; bis: string },
): boolean {
  const art = geltendeArt(x);
  if (prinzip === "abfluss") {
    return faelltInDenZeitraum({
      zahlungsdatum: x.zahlungsdatum, bezahltImMonat: alsMonat(x.bezahlt_im_monat ?? null), bezahltImJahr: x.bezahlt_im_jahr ?? null,
      rechnungsdatum: x.rechnungsdatum, belegart: art, leistungszeitraum: leistungszeitraumDerZeilen(zeilen),
    }, z) === true;
  }
  const endetIm = (von: string | null, bis: string | null) => von !== null && bis !== null && von <= bis && bis >= z.von && bis <= z.bis;
  if (art !== null && ZEITRAUM_ARTEN.has(art)) {
    const lz = leistungszeitraumDerZeilen(zeilen);
    return lz !== null && endetIm(lz.von, lz.bis);
  }
  return zeilen.some((p) => (p.umlageschluessel === "externe_abrechnung"
    ? endetIm(alsTag(p.leistungszeitraum_von), alsTag(p.leistungszeitraum_bis))
    : p.leistungszeitraum_von <= z.bis && (p.leistungszeitraum_bis || p.leistungszeitraum_von) >= z.von));
}
function hindernisseImMock(b: Bestand, a: Abrechnung): Mockhindernis[] {
  const objekt = b.objekte.find((o) => o.id === a.objekt_id);
  const imZeitraum = objekt ? mietverhaeltnisseImZeitraum(objekt, a.zeitraum_von, a.zeitraum_bis) : [];
  const raus: Mockhindernis[] = [];
  const mit = (befund: Serverhindernis) => raus.push({ satz: serverhindernisText(befund), befund });
  /* Ohne die Garagen, wie am Server (ADR 0346, lib/server/abrechnung.ts). */
  const wohnungen = objekt ? ohneGaragen(objekt.einheiten) : [];
  if (wohnungen.length === 0) mit({ art: "keine_wohnung" });
  if (imZeitraum.length === 0) mit({ art: "kein_mietverhaeltnis" });
  for (const { einheitName, mv } of imZeitraum) {
    const name = mv.bezeichnung.trim() || einheitName;
    /* Der Satz mit Namen, damit zwei Mietverhaeltnisse zwei Saetze bleiben. */
    if (mv.vorauszahlungen.length === 0) raus.push({ satz: `${name}: keine Vorauszahlung hinterlegt.`, befund: { art: "keine_vorauszahlung", mietverhaeltnis: mv.id } });
  }
  /* Gezaehlt wird, was geprueft oder ohne Karte uebernommen ist, wie am
     Server (ADR 0315). Eine ungepruefte Rechnung haelt nicht an; sie steht
     im Hinweis `belege_ungeprueft` (`mitRechnungshinweisen`). Bis zur
     Pruefrunde 1 hielt der Nachbau mit `beleg_ungeprueft` an, das der Server
     seit dem 2026-10-07 nicht mehr schickt. */
  const rechnungen = objekt ? gezaehlteRechnungenImMock(b, objekt, a) : [];
  /* Ohne Prinzip zaehlt keine Rechnung; das Hindernis ist dann die Frage
     nach dem Prinzip und nicht „keine Rechnung“ (ADR 0353). */
  if (objekt && objekt.abrechnungsprinzip === null) mit({ art: "abrechnungsprinzip_offen" });
  else if (rechnungen.length === 0) mit({ art: "keine_rechnung" });
  /* Die Personenzahl nur, wo nach Personen verteilt wird, wie am Server
     (ADR 0183). Den Befund setzt `mitPersonenfragen`. */
  if (rechnungen.some((r) => r.positionen.some((p) => wirksamerSchluessel(p) === "personen"))) {
    for (const { einheitName, mv } of imZeitraum) {
      if (mv.personenzahlen.length === 0) raus.push({ satz: `${mv.bezeichnung.trim() || einheitName}${PERSONEN_SATZ_IM_MOCK}`, befund: null });
    }
  }
  /* Die Wohnflaeche, wo nach ihr verteilt wird, mit den Vorschlaegen aus den
     eigenen Abrechnungen (ADR 0356, #1029), wie `ladePruefung` am Server. */
  if (objekt && rechnungen.some((r) => r.positionen.some((p) => wirksamerSchluessel(p) === "wohnflaeche"))) {
    const ohneFlaeche = wohnungen.filter((e) => (e.wohnflaeche_m2 ?? 0) <= 0).map((e) => e.id);
    if (ohneFlaeche.length > 0) {
      mit({ art: "keine_wohnflaeche", einheiten: ohneFlaeche, vorschlaege: flaechenvorschlaegeImMock(b, objekt.id).filter((v) => ohneFlaeche.includes(v.einheit_id)) });
    }
  }
  for (const r of rechnungen) {
    const name = r.lieferant || "Eine Rechnung";
    for (const p of r.positionen) {
      if (wirksamerSchluessel(p) === null) {
        raus.push({ satz: `${name}: bei einer Kostenart ist nicht gewählt, wie verteilt wird.`, befund: { art: "kein_schluessel", position: p.id, beleg: r.id, lieferant: r.lieferant || null, kostenart_code: p.kostenart_code } });
      }
      if (p.umlageschluessel === "direktzuordnung" && !p.einheit_id && !Object.values(p.anteile_je_einheit ?? {}).some((x) => x > 0)) {
        raus.push({ satz: `${name}: eine direkt zugeordnete Kostenart nennt keine Einheit.`, befund: null });
      }
    }
  }
  /* Die Frage zum bisherigen Betrag (ADR 0519, #1718), zum Ansehen im
     Nachbau: ein Schreiben mit "bisheriger" im Dateinamen am Objekt fragt
     fuer das erste Mietverhaeltnis im Zeitraum, mit den ersten drei Monaten
     des Zeitraums. Die Monate rechnet hier der Nachbau, wie am Server. */
  const erstes = imZeitraum[0];
  for (const s of objekt && erstes ? belege(b).filter((x) => x.objekt_id === objekt.id && /bisheriger/i.test(x.original_dateiname ?? "")) : []) {
    if ((b.bisheriger_betrag_beantwortet ?? []).includes(s.id)) continue;
    const jahr = Number(a.zeitraum_von.slice(0, 4));
    const monat = Number(a.zeitraum_von.slice(5, 7));
    const NAMEN = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
    const monate = [0, 1, 2].map((i) => {
      const m = ((monat - 1 + i) % 12) + 1;
      const j = jahr + Math.floor((monat - 1 + i) / 12);
      return { monat: `${j}-${String(m).padStart(2, "0")}-01`, name: `${NAMEN[m - 1]} ${j}` };
    });
    mit({
      art: "bisheriger_betrag_offen", mietverhaeltnis: erstes!.mv.id, mietanpassung: s.id, beleg_id: s.id,
      frage: `Das Schreiben vom ${datumImText(monate[2].monat)} nennt als bisherige Vorauszahlung 235,00 €, eingetragen sind 190,00 €. Galten die 235,00 € schon vor dem ${datumImText(a.zeitraum_von)}?`,
      laut_schreiben: { betriebskosten_cent: 23500, heizkosten_cent: 0 },
      laut_system: { betriebskosten_cent: 19000, heizkosten_cent: 0 },
      schreiben_datum: monate[2].monat, stichtag: monate[2].monat, vor_dem: a.zeitraum_von,
      davor_moeglich: true, fruehestens: a.zeitraum_von, monate, vorausgewaehlt: monate[2].monat,
    });
  }
  /* Wie `[...new Set(hindernisse)]` in `pruefung()`: derselbe Satz einmal. */
  const gesehen = new Set<string>();
  return raus.filter((h) => (gesehen.has(h.satz) ? false : (gesehen.add(h.satz), true)));
}
/* Die Befunde zu den Hindernissen, wenn jedes ausser der Personenzahl einen
   hat; die Personenzahl haengt `mitPersonenfragen` an. */
function mitBefunden(b: Bestand, a: Abrechnung, p: Pruefung): Pruefung {
  const ohnePersonen = hindernisseImMock(b, a).filter((h) => !h.satz.endsWith(PERSONEN_SATZ_IM_MOCK));
  if (ohnePersonen.some((h) => h.befund === null)) return p;
  return { ...p, befunde: ohnePersonen.map((h) => h.befund as Serverhindernis) };
}

/* Die Flaechen aus den eigenen Abrechnungen des Hauses (ADR 0356, Punkt 2),
   wie `flaechenvorschlaegeAus` in lib/server/wohnung-der-abrechnung.ts, mit
   derselben reinen Regel `flaechenvorschlaege`. Die Wohnung ist im Nachbau
   die eingetragene; klar gelesen heisst wie dort, mit einer Gesamtflaeche,
   die der Nachbau als klar annimmt. */
function flaechenvorschlaegeImMock(b: Bestand, objektId: string): Flaechenvorschlag[] {
  const objekt = b.objekte.find((o) => o.id === objektId);
  if (!objekt) return [];
  const wohnungen = ohneGaragen(objekt.einheiten).map((e) => {
    const flaeche = e.wohnflaeche_m2 === null || e.wohnflaeche_m2 === undefined ? null : Math.round(e.wohnflaeche_m2 * 100);
    return { id: e.id, flaeche_hundertstel: flaeche, bewusst_leer: e.wohnflaeche_herkunft === "hand" && (flaeche ?? 0) <= 0 };
  });
  const abrechnungen: AbrechnungFuerFlaeche[] = Object.values(b.eigene_abrechnungen ?? {})
    .filter((e) => e.objekt_id === objektId && e.bezugsgroesse_einheit_hundertstel != null)
    .map((e) => {
      const g = gespeicherteAbrechnungImMock(e)!;
      return {
        beleg_id: e.beleg_id, zeitraum_von: e.zeitraum_von, zeitraum_bis: e.zeitraum_bis,
        nutzung_von: e.nutzung_von ?? null, nutzung_bis: e.nutzung_bis ?? null,
        flaeche_hundertstel: e.bezugsgroesse_einheit_hundertstel ?? null,
        einheit_id: e.einheit_id ?? null, wohnung: e.einheit_id ? "eingetragen" as const : null,
        gesamtflaeche_hundertstel: e.gesamtflaeche_hundertstel ?? null,
        flaeche_klar: flaecheKlarGelesen({
          flaeche_hundertstel: e.bezugsgroesse_einheit_hundertstel ?? null,
          gesamtflaeche_hundertstel: e.gesamtflaeche_hundertstel ?? null,
          gesamtflaeche_klar: true,
          /* Die Bezugsgroessen stehen im Nachbau nicht an der gespeicherten
             Zeile, sondern an der Lesung (`ABRECHNUNGSPOSITIONEN`); von dort,
             nach dem Wortlaut der Kostenart. */
          zeilen: g.positionen.map((z) => {
            const gelesen = ABRECHNUNGSPOSITIONEN.find((x) => x.text === z.kostenart_text);
            return { bezugsgroesse_text: gelesen?.bezugEinheit ?? null, bezugsgroesse_gesamt_text: gelesen?.bezugGesamt ?? null };
          }),
        }),
      };
    });
  return flaechenvorschlaege(wohnungen, abrechnungen);
}
/* Eine Flaeche aus einer eigenen Abrechnung an die Einheit schreiben, mit
   Herkunft (ADR 0356, Punkt 2). */
function mitFlaeche(b: Bestand, v: Flaechenvorschlag): Bestand {
  return {
    ...b,
    objekte: b.objekte.map((o) => ({
      ...o,
      einheiten: o.einheiten.map((e) => (e.id !== v.einheit_id ? e : {
        ...e, wohnflaeche_m2: v.hundertstel / 100, wohnflaeche_herkunft: "abrechnung" as const,
        wohnflaeche_aus: v.beleg_id ? { beleg_id: v.beleg_id, zeitraum_von: v.zeitraum_von, zeitraum_bis: v.zeitraum_bis } : null,
      })),
    })),
  };
}

/* Wie `nachfristEnde` und `ungepruefterBelegNachLeistung` in
   lib/server/abrechnung.ts (dort nicht ladbar, ADR 0045): mit Leistungszeitraum
   ob er den Zeitraum beruehrt; ohne ihn das Rechnungsdatum, im Zeitraum oder
   bis drei Monate danach; ohne jedes Datum zaehlt die Rechnung als im
   Zeitraum. */
const NACHFRIST_MONATE_IM_MOCK = 3;
function nachfristEndeImMock(bis: string): string {
  const jahr = Number(bis.slice(0, 4));
  const monat = Number(bis.slice(5, 7)) - 1 + NACHFRIST_MONATE_IM_MOCK;
  const zielJahr = jahr + Math.floor(monat / 12);
  const zielMonat = monat % 12;
  const monatsletzter = (j: number, m: number) => new Date(Date.UTC(j, m + 1, 0)).getUTCDate();
  const letzter = monatsletzter(zielJahr, zielMonat);
  const tagVon = Number(bis.slice(8, 10));
  const tag = tagVon === monatsletzter(jahr, Number(bis.slice(5, 7)) - 1) ? letzter : Math.min(tagVon, letzter);
  return `${String(zielJahr).padStart(4, "0")}-${String(zielMonat + 1).padStart(2, "0")}-${String(tag).padStart(2, "0")}`;
}
function ungepruefterBelegNachLeistungImMock(x: Beleg, z: { von: string; bis: string }): boolean {
  /* Mit Leistungszeitraum nach derselben Regel wie ein bestaetigter Beleg,
     als eine Zeile wie am Server: eine Hausgeld- oder Messdienstabrechnung
     zaehlt im Jahr, in dem ihr Zeitraum endet (Pruefrunde 3, Befund 2). */
  const gelesen = leistungszeitraumDerZeilen(x.positionen);
  if (gelesen !== null) {
    return belegImAbrechnungszeitraumImMock("leistung", x, [{ leistungszeitraum_von: gelesen.von, leistungszeitraum_bis: gelesen.bis }], z);
  }
  if (x.rechnungsdatum === null) return true;
  return x.rechnungsdatum >= z.von && x.rechnungsdatum <= nachfristEndeImMock(z.bis);
}

/* --- Der Vorschlag „nicht umlegen“ (ADR 0360, #858) --------------------------
   Wie `mitNichtUmlegen` in lib/server/belegentwurf.ts, mit derselben reinen
   Regel `nichtUmlegenVorschlag`. Die Messdienstabrechnungen des Hauses
   tragen im Nachbau keine Lesung; sie bekommen hier die eine, die der Mock
   fuer alle annimmt: die Kosten der Verbrauchserfassung mit 412,30 EUR, und
   ebenso die Spalte „Gesamt“ der Zeile. Zum Ansehen: eine Hausgeldabrechnung
   mit "abrechnungsdienst" im Dateinamen, im selben Objekt eine
   Messdienstabrechnung mit Zeitraum. */
const MOCK_VERBRAUCHSERFASSUNG = "412,30";
function messdiensteImMock(b: Bestand, objektId: string | null, ohne: string): Messdienstkandidat[] {
  if (!objektId) return [];
  return belege(b)
    .filter((x) => x.id !== ohne && x.objekt_id === objektId && geltendeArt(x) === "messdienstabrechnung")
    .map((x) => {
      const z = leistungszeitraumDerZeilen(x.positionen);
      return {
        beleg_id: x.id, von: z?.von ?? null, bis: z?.bis ?? null,
        gesamtkosten: [{ kostenart_text: "Kosten der Verbrauchserfassung", betrag: MOCK_VERBRAUCHSERFASSUNG }],
      };
    });
}
function nichtUmlegenImMock(
  b: Bestand, beleg: Beleg, objektId: string | null,
  positionen: readonly { kostenart_code: string | null; leistungszeitraum_von: string | null; leistungszeitraum_bis: string | null }[],
): Array<NichtUmlegenVorschlag | null> {
  const mitGesamt = (beleg.original_dateiname ?? "").toLowerCase().includes("abrechnungsdienst");
  const messdienste = mitGesamt ? messdiensteImMock(b, objektId, beleg.id) : [];
  return positionen.map((p) => (messdienste.length === 0 || p.kostenart_code !== ABRECHNUNGSDIENST ? null : nichtUmlegenVorschlag({
    kostenart_code: p.kostenart_code, gesamtbetrag: MOCK_VERBRAUCHSERFASSUNG, von: p.leistungszeitraum_von, bis: p.leistungszeitraum_bis,
  }, messdienste)));
}

/* --- Anteile je Einheit (ADR 0357) -------------------------------------------
   Wie `anteilsmaengel` und `direktzuordnungAus` in lib/server/bestaetigen.ts
   (dort nicht ladbar, ADR 0045): erst die Zahlen pruefen, dann speichern -
   eine einzige Einheit mit Anteil ueber 0 ist die Direktzuordnung an sie,
   sonst stehen die Anteile da und `einheit_id` ist leer. Die Anbindung
   schickt sie nur bei einer Direktzuordnung und mit mindestens einem Eintrag
   (app/anbindung/http.ts); die Form ist dort schon die Liste, hier die
   Abbildung Einheit -> Anteil wie im Typ der Oberflaeche. Bis dahin nahm der
   Nachbau die Anteile ungeprueft. */
const ANTEIL_HOECHSTENS_IM_MOCK = 1_000_000;
function anteileAlsListe(p: Belegeingabe["positionen"][number]): { einheit_id: string; anteil: number }[] {
  if (p.umlageschluessel !== "direktzuordnung") return [];
  return Object.entries(p.anteile_je_einheit ?? {}).map(([einheit_id, anteil]) => ({ einheit_id, anteil }));
}
function anteilsmaengelImMock(p: Belegeingabe["positionen"][number], position: number): Mangel[] {
  const feld = `position.${position}.anteile_je_einheit`;
  const liste = anteileAlsListe(p);
  if (liste.length === 0) return [];
  const gefunden: Mangel[] = [];
  if (liste.some((e) => typeof e.anteil !== "number" || !Number.isSafeInteger(e.anteil) || e.anteil < 0)) {
    gefunden.push(mangel("anteil_keine_ganze_zahl", { position }, feld));
  } else if (liste.some((e) => e.anteil > ANTEIL_HOECHSTENS_IM_MOCK)) {
    gefunden.push(mangel("anteil_zu_gross", { position, hoechstens: ANTEIL_HOECHSTENS_IM_MOCK.toLocaleString("de-DE") }, feld));
  } else if (!liste.some((e) => e.anteil > 0)) {
    gefunden.push(mangel("anteile_alle_null", { position }, feld));
  }
  if (p.einheit_id) gefunden.push(mangel("einheit_oder_anteile", { position }, feld));
  return gefunden;
}
function direktzuordnungImMock(p: Belegeingabe["positionen"][number]): { einheit_id: string | null; anteile_je_einheit: Record<string, number> } {
  const liste = anteileAlsListe(p);
  if (liste.length === 0) return { einheit_id: p.umlageschluessel === "direktzuordnung" ? p.einheit_id ?? null : p.einheit_id, anteile_je_einheit: {} };
  const positiv = liste.filter((x) => x.anteil > 0);
  if (positiv.length === 1) return { einheit_id: positiv[0].einheit_id, anteile_je_einheit: {} };
  return { einheit_id: null, anteile_je_einheit: Object.fromEntries(liste.map((x) => [x.einheit_id, x.anteil])) };
}

/* Beispiel-Bankverbindungen, wie im Spezimen. Die Bankanbindung fehlt im
   Backend; bis sie kommt, zeigt der Mock diese zwei Konten. "Zuletzt
   abgerufen" liegt immer heute frueh, damit die Anzeige "heute, 07:12 Uhr"
   lautet. Nichts hier ist eine Fachaussage. */
function bankverbindungen(): Bankverbindung[] {
  const heuteFrueh = new Date();
  heuteFrueh.setHours(7, 12, 0, 0);
  return [
    {
      id: "bk-1",
      bezeichnung: "Mietkonto",
      iban_maskiert: "DE•• •••• 4412",
      status: "verbunden",
      zuletzt_abgerufen: heuteFrueh.toISOString(),
      zustimmung_bis: null,
    },
    {
      id: "bk-2",
      bezeichnung: "Rücklagenkonto",
      iban_maskiert: "DE•• •••• 8890",
      status: "zustimmung_erneuern",
      zuletzt_abgerufen: null,
      zustimmung_bis: "2026-09-12",
    },
  ];
}

/* Was der Mock an einer Bewertung prueft (ADR 0349): der kleine Teil der
   Serverpruefung, ohne den das Rechnen keinen Sinn ergibt. */
function pruefeKaufbewertung(rumpf: Kaufbewertungsrumpf): void {
  const maengel: string[] = [];
  if (!rumpf.bezeichnung.trim()) maengel.push("Die Bezeichnung fehlt.");
  if (!(rumpf.eingaben.kaufpreisCent > 0)) maengel.push("Der Kaufpreis ist ein Betrag über null.");
  if (!maengel.length && !bewerteKaufSicher(rumpf.eingaben)) {
    maengel.push("Mit diesen Angaben werden die Beträge über die Jahre zu groß, um sie zu rechnen. Kaufpreis und Steigerungen prüfen.");
  }
  if (maengel.length) {
    throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, maengel);
  }
}

function lade(): Bestand {
  if (typeof window === "undefined") return { ...LEER };
  try {
    const roh = window.localStorage.getItem(SCHLUESSEL);
    return roh ? { ...LEER, ...(JSON.parse(roh) as Bestand) } : { ...LEER };
  } catch {
    return { ...LEER };
  }
}

function speichere(b: Bestand): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SCHLUESSEL, JSON.stringify(b));
  } catch {
    /* Voller oder gesperrter Speicher darf die Oberflaeche nicht anhalten. */
  }
}

const warte = (ms = VERZOEGERUNG_MS) =>
  new Promise<void>((f) => setTimeout(f, ms));

const neueKennung = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `mock-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;

/* ---------------------------------------------------------------------------
   Belege im Abrechnungszeitraum - wie belegImZeitraum() in lib/rechnen.ts:69
   des Backends: beim Abflussprinzip entscheidet das Zahlungsdatum, beim
   Leistungsprinzip genuegt es, wenn der Leistungszeitraum einer Position den
   Abrechnungszeitraum beruehrt. Eine anteilige Aufteilung ueber die
   Jahresgrenze gibt es dort noch nicht - hier auch nicht. */
function belegImZeitraum(b: Beleg, o: Objekt, von: string, bis: string): boolean {
  /* Ohne Prinzip zaehlt kein Beleg, wie `belegImAbrechnungszeitraum` am
     Server (ADR 0353): weder Abfluss noch Leistung ist eine Vorgabe. */
  if (o.abrechnungsprinzip === null) return false;
  if (o.abrechnungsprinzip === "abfluss") {
    const t = b.zahlungsdatum ?? "";
    return t !== "" && t >= von && t <= bis;
  }
  return b.positionen.some((p) => {
    const pv = p.leistungszeitraum_von;
    const pb = p.leistungszeitraum_bis || pv;
    return pv !== "" && pv <= bis && pb >= von;
  });
}

/* Der Betrag einer Position - wie positionBetragCent() in lib/modell.ts:258:
   bei externe_abrechnung die Summe der Betraege je Einheit. Reine Addition. */
function positionBetragCent(p: Beleg["positionen"][number]): number {
  if (p.umlageschluessel === "externe_abrechnung") {
    return Object.values(p.betraege_je_einheit ?? {}).reduce((s, c) => s + c, 0)
      + (p.betraege_je_zeitraum ?? []).reduce((s, z) => s + z.betrag_cent, 0);
  }
  return p.betrag_cent;
}

/* Aeltere Eintraege im Speicher stammen vom reinen Upload und tragen die
   Kopffelder noch nicht. */
/* Die sechs Arten, die Kosten tragen (Kategorie `traegt_kosten` in
   lib/beleg/feldverzeichnis.ts), und die zwei, die nichts sagen. Hier noch
   einmal aufgeschrieben, weil der Mock den Server nachspielt und nicht aus
   lib/ liest: weicht die Liste dort ab, weicht der Mock ab.

   Bis zum 2026-09-20 kannte der Mock nur den zweiten Zweig der Regel - die
   Station. Ein Blatt, das er im Schritt "Mietvertraege" als Rechnung
   einordnet, war damit keine Rechnung, waehrend dasselbe Blatt am Server eine
   ist (istKostenbeleg in lib/server/belege.ts). Seit ADR 0137 haengt daran,
   in welchem Schritt es erscheint, und der Unterschied waere sichtbar
   geworden. */
const TRAEGT_KOSTEN: ReadonlyArray<Dokumentart> = [
  "rechnung", "abschlagsrechnung", "gebuehrenbescheid",
  "versicherungsbeitrag", "mahnung", "messdienstabrechnung",
];
const SAGT_NICHTS: ReadonlyArray<Dokumentart> = ["sonstiges", "unlesbar"];

/* Die bestaetigte Art setzen oder entfernen (null) und die Antwort bilden
   wie am Server (ADR 0234). Gemessen wird weiter an `dokumentart`. */
function setzeArt(b: Bestand, beleg: Beleg, art: Dokumentart | null): ArtBestaetigt {
  const vorher = geltendeArt(beleg);
  const geltend = art ?? beleg.dokumentart;
  const kostenbeleg = kostenbelegAusArt(geltend, beleg.erklaerte_art);
  const am = art ? new Date().toISOString() : null;
  speichere({
    ...b,
    /* Der Name nach der Regel folgt der neuen Art, wie am Server, der bei
       jeder Abfrage neu benennt (ADR 0113). Ein Name von Hand liegt
       daneben und geht weiter vor. */
    belege: b.belege.map((x) => (x.id === beleg.id ? { ...x, bestaetigte_art: art, art_bestaetigt_am: am, kostenbeleg, name: mockName({ ...x, bestaetigte_art: art }) } : x)),
  });
  return {
    beleg_id: beleg.id, dokumentart: beleg.dokumentart, bestaetigte_art: art, art_bestaetigt_am: am,
    geltende_art: geltend, kostenbeleg,
    lesen: vorher === geltend ? "unveraendert" : "neu_gelesen", lesefehler: null,
  };
}

/* Ein Konto pruefen und in die gespeicherte Form bringen, wie am Server. */
function pruefeZahlungskonto(konto: Zahlungskonto | null): Zahlungskonto | null {
  if (konto === null) return null;
  const mangel = ibanMangel(konto.iban);
  if (mangel) throw new ApiFehler("angaben_unvollstaendig", mangel, "iban");
  return { iban: normalisiereIban(konto.iban), kontoinhaber: konto.kontoinhaber?.trim() || null };
}

function kostenbelegAusArt(art: Dokumentart | null, stufe: Uploadart | null): boolean {
  if (art !== null && !SAGT_NICHTS.includes(art)) return TRAEGT_KOSTEN.includes(art);
  return stufe === null || stufe === "rechnung";
}

/* Der Status, wie der Server ihn ableitet (status() in lib/server/belege.ts),
   fuer das, was der Mock weiss. Geprueft schlaegt alles; ohne Lesen ist es
   abgelegt; nach dem Lesen entscheidet, ob ein Haus dran haengt - einen
   Vorschlag liest der Mock nie, also bleibt es bei "Zuordnung pruefen".

   Aeltere Bestaende im Browserspeicher tragen noch die vier Woerter von vor
   dem 2026-09-11 oder gar keinen Wert; sie werden hier uebersetzt, damit ein
   alter Beleg nicht mit einem Wort dasteht, das es nicht mehr gibt. */
function statusAusBestand(b: Partial<Beleg> & { id: string }): Belegstatus {
  if (b.vom_nutzer_geprueft) return "geprueft";
  const roh = b.status as string | null | undefined;
  if (roh === "gelesen" || roh === "im_eingang" || roh === "zuordnung_pruefen") {
    return b.objekt_id ? "zuordnung_pruefen" : "im_eingang";
  }
  if (roh === "nicht_lesbar" || roh === "fehlgeschlagen") return "nicht_lesbar";
  return "abgelegt";
}

/* Der Name eines Blattes im Mock. Der echte Server bildet ihn aus dem
   Gelesenen und dem zugeordneten Haus (lib/beleg/benennung.ts, ADR 0113);
   der Mock kennt beim Normalisieren weder Vorschlag noch Haus und naehert
   sich an: die Art in Worten, dahinter der Dateiname ohne Endung. Solange
   nichts gelesen ist, bleibt es beim Dateinamen - genau wie am Server, der
   dann "Dokument 1" sagt. */
const MOCK_NAME_JE_ART: Partial<Record<Dokumentart, string>> = {
  mietvertrag: "Mietvertrag",
  eigene_abrechnung: "Betriebskostenabrechnung",
  rechnung: "Rechnung",
  mietanpassung: "Mietanpassung",
  messdienstabrechnung: "Messdienstabrechnung",
};
function mockName(b: Partial<Beleg>): string {
  const datei = (b.original_dateiname ?? "Dokument").replace(/\.[a-z0-9]+$/i, "");
  /* Nach der geltenden Art, wie der Server (lib/server/belege.ts, `benenne`):
     nach „Art ändern“ heisst ein Mietantrag nicht mehr „Mietvertrag – …“. */
  const geltend = b.bestaetigte_art ?? b.dokumentart;
  const art = geltend ? MOCK_NAME_JE_ART[geltend] : undefined;
  return art ? `${art} – ${datei}` : datei;
}

function belegNormalisiert(b: Partial<Beleg> & { id: string }): Beleg {
  return {
    id: b.id,
    name: b.name ?? mockName(b),
    erstellt_am: b.erstellt_am ?? new Date(0).toISOString(),
    objekt_id: b.objekt_id ?? null,
    lieferant: b.lieferant ?? "",
    rechnungsnummer: b.rechnungsnummer ?? null,
    rechnungsdatum: b.rechnungsdatum ?? null,
    zahlungsdatum: b.zahlungsdatum ?? null,
    bruttobetrag_cent: b.bruttobetrag_cent ?? null,
    notiz: b.notiz ?? null,
    vom_nutzer_geprueft: b.vom_nutzer_geprueft ?? false,
    original_dateiname: b.original_dateiname ?? null,
    groesse_bytes: b.groesse_bytes ?? null,
    medientyp: b.medientyp ?? null,
    status: statusAusBestand(b),
    ocr_konfidenz: b.ocr_konfidenz ?? null,
    positionen: (b.positionen ?? []).map((p) => ({ ...p, beleg_id: b.id })),
    erklaerte_art: b.erklaerte_art ?? null,
    kostenbeleg: b.kostenbeleg ?? kostenbelegAusArt(b.bestaetigte_art ?? b.dokumentart ?? null, b.erklaerte_art ?? null),
    /* Bestaetigt vor gelesen, wie die generierte Spalte am Server (ADR 0234). */
    bestaetigte_art: b.bestaetigte_art ?? null,
    art_bestaetigt_am: b.art_bestaetigt_am ?? null,
    geltende_art: b.bestaetigte_art ?? b.dokumentart ?? null,
    dokumentart: b.dokumentart ?? null,
    lesefehler: b.lesefehler ?? null,
    paket: b.paket ?? null,
    frueherer_vertrag: b.frueherer_vertrag ?? false,
    /* ADR 0352: das Objekt vom Hochladen, wenn das Lesen umgehaengt hat. */
    objekt_umgehaengt_von: b.objekt_umgehaengt_von ?? null,
    /* Wie am Server (`uebernahmezustand` in lib/server/belege.ts): ohne
       eigene Angabe folgt er dem Haken. */
    uebernahme: b.uebernahme ?? (b.vom_nutzer_geprueft ? "geprueft" : "nicht_uebernommen"),
    /* Der Vermerk der Uebernahme ohne Blick, wie am Server (ADR 0206, 0329). */
    automatisch_uebernommen_am: b.automatisch_uebernommen_am ?? null,
    seiten: b.seiten ?? [],
    /* ADR 0253 und 0255. Das Abflussjahr bildet der Nachbau so einfach wie
       moeglich: angegebenes Jahr, sonst das des Zahlungsdatums, sonst null -
       dann fragt die Seite nach dem Jahr. */
    bezahlt_im_jahr: b.bezahlt_im_jahr ?? null,
    /* ADR 0355: der Monat der Zahlung, JJJJ-MM. */
    bezahlt_im_monat: b.bezahlt_im_monat ?? null,
    abflussjahr: b.abflussjahr ?? b.bezahlt_im_jahr ?? (b.zahlungsdatum ? Number(b.zahlungsdatum.slice(0, 4)) : null),
    entwurf_geaendert_am: b.entwurf_geaendert_am ?? null,
    aufteilung_grund_verbrauch: b.aufteilung_grund_verbrauch ?? [],
    /* Eine Rechnung ohne Datei (ADR 0383, #1153). */
    ...(b.ohne_datei ? { ohne_datei: true } : {}),
  };
}

/* Die Frage "In welchem Monat bezahlt?" wie am Server (ADR 0355,
   `lib/server/belege.ts`), aus derselben reinen Regel in lib/abfluss.ts: mit
   dem Wirtschaftsjahr des Objekts, ohne Objekt ohne Zeitraum. Gefragt wird
   nicht beim Leistungsprinzip, nicht bei 0,00 € und nicht bei einem Dokument
   ohne Kosten. Den Leistungszeitraum fuer Hausgeld und Messdienst nimmt der
   Nachbau nur aus den Kostenzeilen. */
function zahlungsfrageImMock(b: Bestand, x: Beleg): NonNullable<Beleg["zahlungsfrage"]> {
  const objekt = x.objekt_id ? b.objekte.find((o) => o.id === x.objekt_id) ?? null : null;
  const beginn: Jahresbeginn | null = objekt
    ? { monat: objekt.wirtschaftsjahr_beginn_monat || 1, tag: objekt.wirtschaftsjahr_beginn_tag || 1 }
    : null;
  const zeilen = x.positionen.filter((p) => p.leistungszeitraum_von);
  const leistungszeitraum = zeilen.length === 0 ? null : {
    von: zeilen.map((p) => p.leistungszeitraum_von).sort()[0],
    bis: zeilen.map((p) => p.leistungszeitraum_bis || p.leistungszeitraum_von).sort().reverse()[0],
  };
  const gefragt = x.kostenbeleg && objekt?.abrechnungsprinzip !== "leistung" && x.bruttobetrag_cent !== 0;
  return zahlungsfrageDerRegel(
    {
      zahlungsdatum: x.zahlungsdatum,
      bezahltImMonat: x.bezahlt_im_monat ?? null,
      bezahltImJahr: x.bezahlt_im_jahr ?? null,
      rechnungsdatum: x.rechnungsdatum,
      belegart: x.geltende_art ?? x.dokumentart ?? null,
      leistungszeitraum,
    },
    beginn,
    objekt?.id ?? null,
    gefragt,
    new Date().toISOString().slice(0, 7),
  );
}

/* Ein Beispielpaket eines Messdienstes, wie pruefeMessdienst() es liefert
   (Issue #267): drei Kostenarten, eine Probe, die nicht aufgeht - die
   ausgelassene Einheit, der eine Fehler dieses Dokuments, den niemand beim
   Durchsehen findet -, und der Brennstoff "Erdgas" als Vorschlag fuer die
   Heizungsart (ADR 0149). Vorschlag und nicht Eintrag. */
function beispielpaket(): GeprueftesPaket {
  return {
    form: "messdienstabrechnung",
    istMessdienstabrechnung: true,
    lieferant: "Messdienst Süd GmbH",
    liegenschaft: "Musterstraße 12a, 76133 Karlsruhe",
    von: "2025-01-01",
    bis: "2025-12-31",
    einheiten: 3,
    kostenarten: 3,
    proben: [
      /* Wortlaut vom Blatt, nicht der Katalogname (#1052). */
      { kostenart: "Heizkosten", summeCent: 412_000, gesamtCent: 412_000, stimmt: true },
      { kostenart: "Warmwasser", summeCent: 96_500, gesamtCent: 128_700, stimmt: false },
      { kostenart: "Kaltwasser", summeCent: 58_200, gesamtCent: 58_200, stimmt: true },
    ],
    brennstoffArt: "Erdgas",
    heizungsartVorschlag: { heizungsart: "zentral_gas", fundstelle: "Erdgas" },
    befunde: [
      {
        feld: "einheitsbetrag.warmwasser",
        gewicht: "schwer",
        text: "Warmwasser: die Beträge je Einheit ergeben 965,00 EUR, die Abrechnung nennt 1.287,00 EUR Gesamtkosten. Vermutlich fehlt eine Einheit.",
      },
    ],
    konfidenz: 0.71,
  };
}

/* Alle Belege, ungefiltert - wie am Server seit ADR 0078. Jede Zeile sagt
   mit `kostenbeleg` selbst, ob sie in die Rechnungsliste gehoert; wer die
   Liste will, filtert darauf.

   Bis zum 2026-09-11 filterte diese Funktion selbst, ueber die Listen des
   Uploadstands: Mietvertraege, Stammdaten und die eigene Abrechnung des
   Vorjahres blieben draussen. Die Regel war richtig und stand an der falschen
   Stelle - nur hier, und damit in der Stellung gemischt gar nicht (Issue #32,
   #50). Jetzt steht sie am Beleg, und der Server traegt sie.

   Aeltere Bestaende im Browserspeicher tragen die Station noch nicht an der
   Zeile, sondern nur in den Listen des Uploadstands; von dort wird sie
   nachgetragen, damit ein alter Mietvertrag nicht ploetzlich als Rechnung
   dasteht. */
/* Gezielte Rueckfragen im Nachbau (ADR 0297, Issue #744). Nur fuer eine
   Datei, deren Name "rueckfrage" enthaelt, damit die gewohnten Wege im Mock
   bleiben, wie sie sind: beim Mietvertrag der Mietbeginn und das Objekt, bei
   der Abrechnung die Gesamtkosten und das Ergebnis. "rueckfragen-viele" im
   Namen fuehrt auf die Pruefseite, mit Grund, Feldern und den sperrenden
   Feldern (ADR 0318). "rueckfragen-drei" im Namen stellt die drei Fragen
   aus Issue #752: dieselbe Datei, beim Vertrag dazu den fehlenden Vornamen
   der zweiten Person und ein Erhoehungsschreiben, bei der Abrechnung das
   Ergebnis. Nein zur Datei fuehrt wie am Server auf die Pruefseite. Die
   Antworten liegen wie am Server neben denen der Hinweise. Die Saetze sind
   denen aus lib/rueckfragen.ts nachgebildet; die Regel selbst bleibt am
   Server. */
function rueckfragenImMock(b: Bestand, beleg: Beleg): Rueckfragestand | null {
  const name = beleg.original_dateiname ?? "";
  if (!/rueckfrage/i.test(name)) return null;
  if ((beleg.uebernahme ?? (beleg.vom_nutzer_geprueft ? "geprueft" : "nicht_uebernommen")) !== "nicht_uebernommen") return null;
  const vertrag = geltendeArt(beleg) === "mietvertrag";
  if (/rueckfragen-viele/i.test(name)) {
    return {
      weg: "pruefseite", rueckfragen: [], offen: 0,
      felder: vertrag ? ["beginn", "mieter_nachname", "objekt_plz", "objekt_ort"] : ["abrechnungszeitraum", "gesamtkosten", "vorauszahlung", "saldo"],
      /* Wie am Server (ADR 0318): sperren duerfen nur die Speicher-
         Pflichtfelder. Beim Vertrag mit vorhandenem Objekt ist die Anschrift
         keines davon, bei der Abrechnung sind es Objekt und Zeitraum. */
      sperrend: vertrag ? ["beginn", "mieter_nachname"] : ["abrechnungszeitraum"],
      gruende: ["Es sind 4 Angaben offen, mehr als 3."],
    };
  }
  const gespeichert = b.hinweisantworten?.[beleg.id] ?? {};
  const antwortZu = (schluessel: string) => {
    const a = gespeichert[schluessel];
    return a ? { antwort: a.antwort, wert: a.wert ?? null, am: a.am } : null;
  };
  const wertfrage = (feld: string, satz: string, form: import("@/lib/vertrag").Wertform, gelesen: string): Rueckfrage => {
    const schluessel = `rueckfrage_wert|${feld}|${gelesen}`;
    return {
      schluessel, art: "rueckfrage_wert", feld, satz, gelesen, form,
      kandidat: null, auswahl: [], abweichungen: [], berichtigen: false,
      antworten: ["stimmt", "anders"], antwort: antwortZu(schluessel), zaehlt: true,
    };
  };
  const janein = (art: "rueckfrage_erhoehung" | "rueckfrage_doppel", schluessel: string, feld: string, satz: string, dokument: string): Rueckfrage => ({
    schluessel, art, feld, satz, gelesen: null, form: null,
    kandidat: null, auswahl: [], abweichungen: [], berichtigen: false,
    antworten: ["ja", "nein"], antwort: antwortZu(schluessel), zaehlt: true, dokument_id: dokument,
  });
  if (/rueckfragen-drei/i.test(name)) {
    const doppel = janein(
      "rueckfrage_doppel", "rueckfrage_doppel|mock-frueher", "dieselbe_datei",
      "Diese Datei liegt schon als „scan-alt.pdf“ im Konto, hochgeladen am 29.09.2026. Trotzdem übernehmen?", "mock-frueher",
    );
    const drei: Rueckfrage[] = [doppel];
    if (vertrag) {
      const namensfrage = "rueckfrage_wert|mieter.2.vorname|@Muster";
      drei.push({
        schluessel: namensfrage, art: "rueckfrage_wert", feld: "mieter.2.vorname",
        satz: "Bei der 2. Person im Vertrag („Muster“) fehlt der Vorname. Wie lautet er?", gelesen: null, form: "text",
        kandidat: null, auswahl: [], abweichungen: [], berichtigen: false, antworten: ["anders"], antwort: antwortZu(namensfrage), zaehlt: true,
      });
      drei.push(janein(
        "rueckfrage_erhoehung", "rueckfrage_erhoehung|mock-schreiben/2023-03-01/55000;;", "mietanpassungen",
        "Gehört die Erhöhung aus dem Schreiben vom 15.01.2023 (ab dem 01.03.2023: Kaltmiete von 500,00 € auf 550,00 €) zu diesem Vertrag?",
        "mock-schreiben",
      ));
    } else {
      drei.push(wertfrage("saldo", "Wir haben als Ergebnis eine Nachzahlung von 184,55 € gelesen, aber nicht sicher. Stimmt das?", "cent", "18455"));
    }
    if (doppel.antwort?.antwort === "nein") {
      return {
        weg: "pruefseite", rueckfragen: [], offen: 0, felder: drei.map((f) => f.feld), sperrend: [],
        gruende: ["Sie wollen diese Datei nicht übernehmen. Entfernen Sie die Kopie, oder ändern Sie Ihre Antwort."],
      };
    }
    const offen = drei.filter((f) => f.antwort === null).length;
    return { weg: offen > 0 ? "fragen" : "ohne_pruefseite", rueckfragen: drei, offen, felder: [], sperrend: [], gruende: [] };
  }
  if (vertrag && /rueckfrage-wohnung/i.test(name)) {
    /* Die Frage nach derselben Einheit (ADR 0351, #912), wie im Lauf vom
       2026-10-08: zuerst die Lage, erst mit ihrer Antwort die Einheit. */
    const lagefrage = wertfrage(
      "einheit_bezeichnung", `Wir haben als Einheit „${WOHNUNG_LAGE_GELESEN}“ gelesen, aber nicht sicher. Stimmt das?`,
      "text", WOHNUNG_LAGE_GELESEN,
    );
    /* Wie am Server bietet die Frage nach der Lage die Antwort
       `ganzes_haus` an, und mit dem ganzen Haus faellt sie weg (ADR 0507). */
    const mitHaus = { ...lagefrage, antworten: [...lagefrage.antworten, "ganzes_haus"] };
    if (lagefrage.antwort === null && !ganzesHausImMock(b, beleg).gilt) return { weg: "fragen", rueckfragen: [mitHaus], offen: 1, felder: [], sperrend: [], gruende: [] };
    const w = wohnungsfrageImMock(b, beleg);
    if (w.frage === null) {
      /* Leer oder kein Kandidat: Pruefseite wie am Server, die Antwort zur
         Lage steht dort schon im Feld (`felderNachAntwortenImMock`). */
      return w.unsicher
        ? { weg: "pruefseite", rueckfragen: [], offen: 0, felder: ["einheit_bezeichnung"], sperrend: [], gruende: ["Welche Einheit der Vertrag meint, ist nicht sicher erkannt."] }
        /* Ohne passendes Haus legt die Uebernahme ein neues an; der Server
           sagt das mit `objekt_neu` (ADR 0390). Bis zum 2026-11-16 fehlte es
           hier, und die Seite konnte nach der Antwort nicht anlegen (#1716). */
        : { weg: "ohne_pruefseite", rueckfragen: [lagefrage], offen: 0, felder: [], sperrend: [], gruende: [], ...(w.haus ? {} : { objekt_neu: true }) };
    }
    const fragen = [lagefrage, w.frage];
    const offen = fragen.filter((f) => f.antwort === null).length;
    /* Was die Antwort nicht traegt (ein gekuerztes Ende, eine
       Ueberschneidung), bleibt Pruefseite, wie `wohnungsantwortDeckt`. */
    if (offen === 0 && w.einheit !== null && !w.gedeckt) {
      return { weg: "pruefseite", rueckfragen: [], offen: 0, felder: ["einheit_bezeichnung"], sperrend: [], gruende: [w.plan?.satz ?? "Die Zusammenlegung braucht Ihre Bestätigung."] };
    }
    return { weg: offen > 0 ? "fragen" : "ohne_pruefseite", rueckfragen: fragen, offen, felder: [], sperrend: [], gruende: [] };
  }
  const fragen: Rueckfrage[] = [];
  if (vertrag) {
    fragen.push(wertfrage("beginn", "Wir haben als Mietbeginn 01.10.2019 gelesen, aber nicht sicher. Stimmt das?", "datum", "2019-10-01"));
    const auswahl = b.objekte.map((o) => ({ objekt_id: o.id, name: `${o.strasse} ${o.hausnummer}`.trim() || o.bezeichnung }));
    const schluessel = "rueckfrage_haus|objekt|musterstrasse 12a 76133";
    const haus: Rueckfrage = {
      schluessel, art: "rueckfrage_haus", feld: "objekt",
      satz: "Der Vertrag nennt die Anschrift Musterstraße 12a, 76133 Karlsruhe. Zu welchem Objekt gehört er?",
      gelesen: null, form: null, kandidat: auswahl[0] ?? null, auswahl,
      abweichungen: [], berichtigen: false, antworten: ["dieses", "neu"], antwort: antwortZu(schluessel), zaehlt: true,
    };
    fragen.push(haus);
    /* Die Folgefrage `rueckfrage_weg` nach „neu“ stellt der Server seit
       ADR 0337 nicht mehr (Issue #914): ein neues Haus ist „noch offen“, die
       Abrechnung fragt. */
  } else {
    fragen.push(wertfrage("gesamtkosten", "Wir haben als Gesamtkosten 1.661,88 € gelesen, aber nicht sicher. Stimmt das?", "cent", "166188"));
    fragen.push(wertfrage("saldo", "Wir haben als Ergebnis eine Nachzahlung von 184,55 € gelesen, aber nicht sicher. Stimmt das?", "cent", "18455"));
  }
  const offen = fragen.filter((f) => f.antwort === null).length;
  return { weg: offen > 0 ? "fragen" : "ohne_pruefseite", rueckfragen: fragen, offen, felder: [], sperrend: [], gruende: [] };
}

/* Die Frage nach derselben Einheit im Nachbau (ADR 0351, Issue #912). Nur
   fuer einen Vertrag mit "rueckfrage-wohnung" im Dateinamen: gelesen sind
   die Lage „21. Geschoss“ und die Etage „21. Obergeschoss“, unsicher,
   wie im Lauf vom 2026-10-08. Gesucht wird die Einheit mit der Lage aus der
   Antwort, wie `wohnungsfrageZu` am Server. Steht in der naechstliegenden
   ein anderer Vertrag, kommt die Frage; ist sie leer, bleibt es bei der
   Pruefseite. Vereinfacht: die Suche ist `wohnungserkennungImMock`, und
   ob die Antwort die Zusammenlegung traegt, prueft der Nachbau nur am Ende
   des bisherigen Vertrags (wie `wohnungsantwortDeckt` ohne das Merkmal
   „vorlaeufig“, das der Nachbau nicht fuehrt). Die Regel bleibt am Server. */
const WOHNUNG_LAGE_GELESEN = "21. Geschoss";

/* Das ganze Haus an einen Mieter vermietet (ADR 0507, #1717), nachgebildet:
   gelesen bei einer Datei mit „reihenhaus“ im Namen, die Angabe des
   Vermieters wie am Server unter `angabe_ganzes_haus`. Welches Wort als
   Hauswort gilt, entscheidet nur der Server (lib/beleg/ganzes-haus.ts). */
const GANZES_HAUS_GELESEN = "Reihenmittelhaus";
/* Wie `GANZES_HAUS_SCHLUESSEL` in lib/beleg/ganzes-haus.ts, das der Browser nicht laedt (ADR 0045). */
const GANZES_HAUS_SCHLUESSEL = "angabe_ganzes_haus";

function ganzesHausImMock(b: Bestand, beleg: Beleg): Ganzeshausvorschlag {
  const a = b.hinweisantworten?.[beleg.id]?.[GANZES_HAUS_SCHLUESSEL]?.antwort;
  const angabe = a === "ja" ? true : a === "nein" ? false : null;
  const gelesen = /reihenhaus/i.test(beleg.original_dateiname ?? "");
  return {
    gilt: angabe ?? gelesen,
    gelesen,
    angabe,
    bezeichnung: gelesen ? GANZES_HAUS_GELESEN : null,
    ausschnitt: gelesen ? `Vermietet wird das ${GANZES_HAUS_GELESEN}` : null,
    fundstelle: null,
  };
}

/* Der Name der Einheit, wenn das ganze Haus vermietet ist (ADR 0507, Punkt 3). */
function ganzesHausName(g: Ganzeshausvorschlag): string {
  return g.bezeichnung ?? GANZES_HAUS_NAME;
}
const WOHNUNG_ETAGE_GELESEN = "21. Obergeschoss";

function wohnungsfrageImMock(b: Bestand, beleg: Beleg) {
  const gespeichert = b.hinweisantworten?.[beleg.id] ?? {};
  const lageAntwort = gespeichert[`rueckfrage_wert|einheit_bezeichnung|${WOHNUNG_LAGE_GELESEN}`];
  const lage = lageAntwort?.antwort === "anders" ? lageAntwort.wert ?? "" : WOHNUNG_LAGE_GELESEN;
  const v = vertragsvariante(beleg.original_dateiname);
  const klein = (x: string) => x.trim().toLowerCase();
  const treffer = b.objekte.filter((o) => klein(o.hausnummer) === "12a" && abstand(klein(o.strasse), klein(v.strasse)) <= 2);
  const haus = treffer.length === 1 ? treffer[0] : null;
  const ohne = {
    frage: null, unsicher: false, einheit: null, neu: false, plan: null, gedeckt: false, haus, erkennung: null,
  } as {
    frage: Rueckfrage | null; unsicher: boolean; einheit: string | null; neu: boolean; plan: Zusammenlegung | null;
    gedeckt: boolean; haus: Objekt | null; erkennung: Wohnungserkennung | null;
  };
  if (!haus) return ohne;
  const erkennung = wohnungserkennungImMock(lage, haus.einheiten, "Im Vertrag", "neu_anlegen");
  const kandidatId = erkennung.antwort === "sicher" ? null : erkennung.kandidat ?? erkennung.kandidaten[0] ?? null;
  const kandidat = haus.einheiten.find((e) => e.id === kandidatId);
  if (!kandidat || kandidat.mietverhaeltnisse.length === 0) return { ...ohne, unsicher: kandidatId !== null, erkennung };
  const wahl = (e: Objekt["einheiten"][number]): import("@/lib/vertrag").Wohnungswahl => {
    const juengstes = [...e.mietverhaeltnisse].sort((x, y) => y.beginn.localeCompare(x.beginn))[0];
    return {
      einheit_id: e.id,
      name: [e.bezeichnung, e.etage].filter((t) => t && String(t).trim()).join(", "),
      mieter: juengstes ? `${juengstes.hauptmieter?.vorname ?? ""} ${juengstes.hauptmieter?.nachname ?? ""}`.trim() || juengstes.bezeichnung : null,
      beginn: juengstes?.beginn ?? null,
    };
  };
  const gefragt = wahl(kandidat);
  const uebrige = ohneGaragen(haus.einheiten).filter((e) => e.id !== kandidat.id).map(wahl);
  const schluessel = `rueckfrage_wohnung|${lage.replace(/\|/g, "/")}|${kandidat.id}`;
  const a = gespeichert[schluessel];
  const gilt = a && (a.antwort === "ja" || a.antwort === "neu" || (a.antwort === "andere" && uebrige.some((u) => u.einheit_id === a.wert)));
  const antwort = gilt ? { antwort: a.antwort, wert: a.wert ?? null, am: a.am } : null;
  const frage: Rueckfrage = {
    schluessel, art: "rueckfrage_wohnung", feld: "einheit",
    /* Platzhalter wie am Server (`wohnungsfrage`, ADR 0334). */
    satz: `Ist das dieselbe Einheit wie die von ${gefragt.mieter}${gefragt.beginn ? ` (Vertrag ab ${datumText(gefragt.beginn)})` : ""}?`,
    gelesen: null, form: null, kandidat: null, auswahl: [], abweichungen: [], berichtigen: false,
    antworten: ["ja", "andere", "neu"], antwort, zaehlt: true, wohnung: gefragt, wohnungen: uebrige,
  };
  const einheit = antwort === null ? null : antwort.antwort === "ja" ? kandidat.id : antwort.antwort === "andere" ? antwort.wert : null;
  const gewaehlt = einheit ? haus.einheiten.find((e) => e.id === einheit) ?? null : null;
  const plan = gewaehlt && gewaehlt.mietverhaeltnisse.length > 0
    ? planeZusammenlegungImNachbau({ beginn: v.beginn, ende: v.ende, mieter: `${v.vorname} ${v.nachname}` }, gewaehlt.mietverhaeltnisse, haus)
    : null;
  const gedeckt = plan === null || plan.art === "frueherer_vertrag"
    || (plan.art === "anhaengen" && (!plan.aendert || (!plan.ende_gekuerzt && plan.vorgaenger?.ende_bisher === null)));
  return { frage, unsicher: true, einheit, neu: antwort?.antwort === "neu", plan, gedeckt, haus, erkennung };
}

/* Die Felder nach den Antworten der Kurzabfrage, wie `felderNachAntworten`
   am Server (ADR 0351): ein beantwortetes Feld ist klar, ohne Fundstelle,
   und traegt den gelesenen Wert in `aus_antwort`. Auch auf dem Weg zur
   Pruefseite, dort sind die Antworten Vorbelegung. Vereinfacht: die
   Etage widerspricht jeder Antwort zur Lage, die nicht die gelesene ist;
   der Server vergleicht die Geschosse (`geschossRang`). */
function felderNachAntwortenImMock(felder: Record<string, Vertragsfeld>, b: Bestand, beleg: Beleg): Record<string, Vertragsfeld> {
  const aus: Record<string, Vertragsfeld> = { ...felder };
  const gespeichert = b.hinweisantworten?.[beleg.id] ?? {};
  for (const [schluessel, a] of Object.entries(gespeichert)) {
    const [art, feld, gelesen] = schluessel.split("|");
    if (art !== "rueckfrage_wert" || !feld || !(feld in felder)) continue;
    const bisher = felder[feld];
    if (String(bisher.wert ?? "") !== (gelesen ?? "")) continue;
    const wert = a.antwort === "stimmt" ? bisher.wert : a.antwort === "keines" ? null : a.wert ?? null;
    aus[feld] = { ...bisher, wert, sicherheit: null, verankert: true, fundstelle: null, aus_antwort: { gelesen: bisher.wert } };
    if (feld === "einheit_bezeichnung" && wert !== bisher.wert && felder.einheit_etage?.wert) {
      aus.einheit_etage = { ...felder.einheit_etage, wert: null, sicherheit: null, verankert: true, fundstelle: null, aus_antwort: { gelesen: felder.einheit_etage.wert } };
    }
  }
  return aus;
}

/* Die gespeicherte eigene Abrechnung eines Belegs, wie sie der Server nach
   der Uebernahme am Vorschlag mitschickt (Issue #621). Null ohne Uebernahme. */
function gespeicherteAbrechnungImMock(
  e: (AbrechnungUebernahmeeingabe & { eigene_abrechnung_id: string }) | undefined,
): import("@/lib/vertrag").GespeicherteAbrechnung | null {
  if (!e) return null;
  return {
    eigene_abrechnung_id: e.eigene_abrechnung_id,
    objekt_id: e.objekt_id,
    einheit_id: e.einheit_id ?? null,
    zeitraum_von: e.zeitraum_von,
    zeitraum_bis: e.zeitraum_bis,
    nutzung_von: e.nutzung_von ?? null,
    nutzung_bis: e.nutzung_bis ?? null,
    versandt_am: e.versandt_am ?? null,
    gesamtflaeche_hundertstel: e.gesamtflaeche_hundertstel ?? null,
    personen_gesamt_hundertstel: e.personen_gesamt_hundertstel ?? null,
    einheiten_gesamt: e.einheiten_gesamt ?? null,
    bezugsgroesse_einheit_hundertstel: e.bezugsgroesse_einheit_hundertstel ?? null,
    miteigentumsanteile_gesamt_zehntausendstel: e.miteigentumsanteile_gesamt_zehntausendstel ?? null,
    miteigentumsanteil_einheit_zehntausendstel: e.miteigentumsanteil_einheit_zehntausendstel ?? null,
    vorauszahlung_cent: e.vorauszahlung_cent ?? null,
    saldo_cent: e.saldo_cent ?? null,
    positionen: e.positionen.map((p, i) => ({
      id: `${e.eigene_abrechnung_id}-${i + 1}`,
      kostenart_text: p.kostenart_text,
      kostenart_codes: p.kostenart_codes ?? (p.kostenart_code ? [p.kostenart_code] : []),
      schluessel_text: p.schluessel_text,
      schluessel: p.schluessel,
      grundanteil_hundertstel: p.grundanteil_hundertstel,
      gesamt_cent: p.gesamt_cent,
      betrag_einheit_cent: p.betrag_einheit_cent,
      bezugsgroesse_text: null,
      bezugsgroesse_gesamt_text: null,
      /* Von Hand nachgetragen (ADR 0309); im Nachbau an der Zeile vermerkt. */
      von_hand: (p as { von_hand?: boolean }).von_hand === true,
    })),
  };
}

function verbrauchsmengenImMock(b: Bestand, objektId: string, jahr: number): Verbrauchsmengenansicht {
  const objekt = b.objekte.find((o) => o.id === objektId);
  if (!objekt) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
  const von = `${jahr}-01-01`;
  const bis = `${jahr}-12-31`;
  const stand = b.verbrauchsmengen?.[`${objektId}:${jahr}`] ?? { mengen: [], hauptzaehler_liter: null };
  return {
    objekt_id: objektId,
    jahr,
    zeitraum: { von, bis },
    mengen: stand.mengen.map((m) => ({ ...m, nutzung_von: m.nutzung_von ?? null, nutzung_bis: m.nutzung_bis ?? null })),
    hauptzaehler_liter: stand.hauptzaehler_liter ?? null,
    wohnungen: objekt.einheiten.map((e, i) => ({
      id: e.id,
      bezeichnung: e.bezeichnung.trim() || `Einheit ${i + 1}`,
      mietverhaeltnisse: e.mietverhaeltnisse
        .filter((mv) => mv.beginn <= bis && (mv.ende === null || mv.ende >= von))
        .map((mv) => ({ id: mv.id, beginn: mv.beginn, ende: mv.ende })),
    })),
  };
}

function belege(b: Bestand): Beleg[] {
  const station = (id: string): Uploadart | null =>
    b.upload.mietvertraege.includes(id) ? "mietvertrag"
    : (b.upload.stammdaten ?? []).includes(id) ? "stammdaten"
    : Object.values(b.upload.abrechnungen ?? {}).flat().includes(id) ? "betriebskostenabrechnung"
    : b.upload.rechnungen.includes(id) ? "rechnung"
    : null;
  /* Die Liste fuehrt nur Koepfe, wie am Server (ADR 0218): eine angehaengte
     Datei steht unter `seiten` ihres Kopfes und nicht fuer sich. Im Nachbau
     traegt sie dafuer `teil_von`. */
  const angehaengt = (kopf: string) => b.belege.filter((x) => (x as MockBeleg).teil_von === kopf);
  return b.belege
    .filter((x) => !(x as MockBeleg).teil_von)
    .map((x) => belegNormalisiert({
      ...x,
      erklaerte_art: x.erklaerte_art ?? station(x.id),
      seiten: angehaengt(x.id).map((a, i) => ({ id: a.id, seite: i + 2, anschluss_grund: "fortsetzung" })),
    }))
    /* Ein Name von Hand gilt vor der Regel, ueberall (ADR 0277). */
    .map((n) => {
      const vonHand = b.namen_von_hand?.[n.id];
      /* `aufstellung` wie am Server (#1403); der Nachbau liest keine. */
      return { ...n, name: vonHand ?? n.name, name_von_hand: vonHand !== undefined, name_nach_regel: n.name, mietverhaeltnis_id: b.ablage?.[n.id] ?? null, aufstellung: false };
    })
    /* Dieselbe Datei (Issue #436) nach derselben reinen Regel wie am Server,
       `fruehereDateien` (ADR 0365, #1100): an jedem unbestaetigten Exemplar,
       mit `erstes_exemplar`. Der Nachbau hat keinen Fingerabdruck und nimmt
       Dateiname und Groesse; ohne Dateinamen keiner. Nur Koepfe, und den
       Namen des anderen Objekts kennt er nicht (`objekt_name` null). */
    .map((n, _i, alle) => {
      const befund = dateibefundeImMock(alle).get(n.id);
      const andere = befund ? alle.find((x) => x.id === befund.zeile.id) : undefined;
      return befund && andere ? {
        ...n,
        dieselbe_datei: {
          grund: befund.grund, beleg_id: andere.id, name: andere.name, original_dateiname: andere.original_dateiname ?? null,
          hochgeladen_am: andere.erstellt_am, objekt_id: andere.objekt_id ?? null, objekt_name: null,
          erstes_exemplar: befund.erstes,
        },
      } : n;
    });
}

/* Der Ersatz fuer den Fingerabdruck der Datei: Dateiname und Groesse. */
function abdruckImMock(x: Pick<Beleg, "original_dateiname" | "groesse_bytes">): string | null {
  return x.original_dateiname ? `${x.original_dateiname}|${x.groesse_bytes ?? ""}` : null;
}

/* Die Kennzeichen fuer `fruehereDateien`, wie `alsDateikennzeichen` in
   lib/server/dieselbe-datei.ts: uebernommen heisst bestaetigt oder ohne
   Klick uebernommen, bestaetigt heisst vom Vermieter. */
function dateibefundeImMock(alle: readonly Beleg[]) {
  return fruehereDateien(alle.map((x) => ({
    id: x.id,
    teilVon: null,
    sha256: abdruckImMock(x),
    erstelltAm: x.erstellt_am,
    objektId: x.objekt_id ?? null,
    uebernommen: x.vom_nutzer_geprueft || (x.automatisch_uebernommen_am ?? null) !== null || x.uebernahme === "ungeprueft",
    bestaetigt: x.vom_nutzer_geprueft,
  })));
}

/* Ein Beleg im Speicher des Nachbaus, mit der Kennung seines Kopfes, wenn er
   an einem anderen Dokument haengt. */
export type MockBeleg = Beleg & { teil_von?: string | null; zurueckgeholt_am?: string | null; objekt_zurueckgestellt?: boolean };

/* Die Arten, die ihr Haus auf eigener Seite erkennen; dieselbe Liste wie
   `ERKENNEN_SELBST` in lib/server/belege.ts. Abgeschrieben, weil der Nachbau
   nichts aus lib/server/ laedt. */
const ERKENNEN_SELBST_IM_MOCK: ReadonlySet<string> = new Set(["mietvertrag", "mietanpassung", "eigene_abrechnung"]);

/* ADR 0352 im Nachbau: wohin das Lesen ein mit Objekt hochgeladenes Dokument
   haengt, oder null. Dieselben Ausschluesse wie `darfUmhaengen` in
   lib/server/vorbelegtes-objekt.ts: nur ein ungepruefter, nicht ohne Karte
   uebernommener Kopf, der noch an seiner Vorgabe haengt, und keine Art, die
   ihr Haus selbst erkennt. Dazu, wie dort ueber den Text der Lesung, kein
   unlesbares Blatt. `art` ist die Art nach dem Einordnen; der Nachbau
   umhaengt nur mit "anderes-objekt" im Dateinamen und nur, wenn es ein
   anderes Objekt gibt. */
export function umhaengenImMock(b: Pick<Bestand, "objekte">, x: MockBeleg, art: Dokumentart | null): string | null {
  if (!x.objekt_id || x.vom_nutzer_geprueft || x.objekt_umgehaengt_von || x.objekt_zurueckgestellt) return null;
  if ((x.automatisch_uebernommen_am ?? null) !== null || (x.teil_von ?? null) !== null) return null;
  const geltend = x.bestaetigte_art ?? art;
  if (geltend === "unlesbar" || ERKENNEN_SELBST_IM_MOCK.has(geltend ?? "")) return null;
  if (!/anderes[-_ ]objekt/i.test(x.original_dateiname ?? "")) return null;
  return b.objekte.find((o) => o.id !== x.objekt_id)?.id ?? null;
}

/* Ein Entfernen im Nachbau (ADR 0330): die Belege, wie sie davor standen,
   und der Uploadstand von davor. Zurueckgeholt wird nur, was entfernt oder
   geloest wurde. */
type MockEntfernung = {
  bis: string;
  belege: Beleg[];
  upload: Uploadstand;
  eigene: NonNullable<Bestand["eigene_abrechnungen"]>;
  wiederhergestellt: boolean;
};

/** Haelt ein Entfernen im Nachbau fest und gibt die Kennung zum Zurueckholen. */
/* Setzt zurueckgeholte Dokumente vor das erste, das spaeter angelegt ist.
   Der Rest der Liste behaelt seine Reihenfolge; nur der Nachbau ordnet hier,
   nicht die Oberflaeche. */
export function nachErstelltAmEinsetzen<T extends { erstellt_am: string }>(liste: readonly T[], neue: readonly T[]): T[] {
  const raus = [...liste];
  for (const n of neue) {
    const stelle = raus.findIndex((x) => x.erstellt_am > n.erstellt_am);
    if (stelle === -1) raus.push(n);
    else raus.splice(stelle, 0, n);
  }
  return raus;
}

function halteEntfernungFest(b: Bestand,betroffen: string[]): { entfernungen: Record<string, MockEntfernung>; wiederherstellen: { kennung: string; bis: string } } {
  const kennung = crypto.randomUUID();
  const bis = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const eigene = Object.fromEntries(Object.entries(b.eigene_abrechnungen ?? {}).filter(([k]) => betroffen.includes(k)));
  return {
    entfernungen: {
      ...(b.entfernungen ?? {}),
      [kennung]: { bis, belege: b.belege.filter((x) => betroffen.includes(x.id)), upload: b.upload, eigene, wiederhergestellt: false },
    },
    wiederherstellen: { kennung, bis },
  };
}

/* Das Archiv im Nachbau (ADR 0227, Issue #495): jeder als frueher markierte
   Vertrag, und ein Mieterhoehungsschreiben, dessen Dateiname "archiv"
   enthaelt, als von der Software eingeordnet. Ein zurueckgeholtes
   Dokument kommt nie wieder von selbst hinein. Die Saetze im Wortlaut des
   Servers, vereinfacht. */
function archivImNachbau(b: Bestand): Archiveintrag[] {
  const leer = { strasse: null, hausnummer: null, plz: null, ort: null };
  return belege(b).flatMap((x): Archiveintrag[] => {
    if ((x as MockBeleg).zurueckgeholt_am) return [];
    if (x.frueherer_vertrag) {
      return [{
        beleg_id: x.id, archiv: true, grund: "von_ihnen_als_frueherer_vertrag", eingeordnet_von: "vermieter",
        grund_text: "früherer Vertrag", satz: "Sie haben diesen Vertrag als früheren markiert.",
        archivsatz: "Von Ihnen als früherer Vertrag markiert, nicht übernommen.",
        dokumentgruppe: "mietvertrag", objekt_id: x.objekt_id, anschrift: leer, empfaenger: [], datum: null,
      }];
    }
    if (geltendeArt(x) === "mietanpassung" && /archiv/i.test(x.original_dateiname ?? "")) {
      return [{
        beleg_id: x.id, archiv: true, grund: "vor_beginn", eingeordnet_von: "software",
        grund_text: "vor dem Mietbeginn", satz: "Das Schreiben gilt vor dem Beginn des heutigen Mietverhältnisses.",
        archivsatz: "Von der Software eingeordnet, nicht von Ihnen geprüft: Das Schreiben gilt vor dem Beginn des heutigen Mietverhältnisses.",
        dokumentgruppe: "mietschreiben", objekt_id: x.objekt_id,
        anschrift: { strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe" },
        empfaenger: ["Anna Beck"], datum: "2018-05-01",
      }];
    }
    return [];
  });
}

function abrechnungen(b: Bestand): Abrechnung[] {
  const alle = belege(b);
  return b.objekte.flatMap((o) => {
    /* Ein Entwurf je Wirtschaftsjahr, in das ein Beleg dieses Objekts
       faellt; ohne Belege das laufende Jahr. */
    const jahre = new Set<number>();
    for (const x of alle) {
      if (x.objekt_id !== o.id) continue;
      /* Ohne Prinzip die Jahre nach beiden Regeln, wie die Entwurfsliste am
         Server (ADR 0353): die Abrechnung soll sich oeffnen lassen, damit
         die Frage beantwortet werden kann. */
      const nachZahlung = o.abrechnungsprinzip !== "leistung" ? x.zahlungsdatum : null;
      const nachLeistung = o.abrechnungsprinzip !== "abfluss" ? x.positionen[0]?.leistungszeitraum_von ?? null : null;
      for (const stichtag of [nachZahlung, nachLeistung]) if (stichtag) jahre.add(jahrFuer(o, stichtag));
    }
    if (jahre.size === 0) jahre.add(jahrFuer(o, new Date().toISOString().slice(0, 10)));

    return [...jahre].sort((x, y) => y - x).map((jahr) => {
      const z = abrechnungszeitraum(o, jahr);
      const id = `${o.id}:${jahr}`;
      const positionen: Abrechnungsposition[] = alle
        .filter((x) => x.objekt_id === o.id && belegImZeitraum(x, o, z.von, z.bis))
        .flatMap((x) =>
          x.positionen.map((p) => {
            const wirksam = wirksamerSchluessel(p);
            return {
              id: p.id,
              beleg_id: x.id,
              kostenart_code: p.kostenart_code,
              kostenart: kostenart(p.kostenart_code)?.bezeichnung ?? p.kostenart_code,
              lieferant: x.lieferant,
              leistungszeitraum_von: p.leistungszeitraum_von,
              leistungszeitraum_bis: p.leistungszeitraum_bis || p.leistungszeitraum_von,
              betrag_cent: positionBetragCent(p),
              umlageschluessel: wirksam,
              umlagefaehig: wirksam !== null && wirksam !== "nicht_umlagefaehig",
              geprueft: x.vom_nutzer_geprueft,
              /* Wie am Server (ADR 0317): die Antwort neben der Zeile. */
              klaerung_antwort: p.klaerung_antwort || null,
            };
          }),
        );
      /* Die Frist wie in `pruefung()` unten, seit Issue #491 in der Liste. */
      const fristEnde = fristAus(z.bis);
      const heute = heuteIso();
      /* ADR 0283, nachgebaut: jedes Mietverhaeltnis im Zeitraum hat eine
         freigegebene Fassung, und keines eine in Arbeit. Der Versand zaehlt
         nicht. Den Rechenstand kennt der Nachbau nicht, er nimmt die
         Fassungen des Zeitraums. */
      const imZeitraum = o.einheiten
        .flatMap((e) => e.mietverhaeltnisse)
        .filter((m) => m.beginn <= z.bis && (!m.ende || m.ende >= z.von));
      const fassungen = (b.ausgang ?? []).filter((f) => f.zeitraum_von === z.von && f.zeitraum_bis === z.bis);
      const abgeschlossen =
        imZeitraum.length > 0 &&
        imZeitraum.every((m) => fassungen.some((f) => f.mietverhaeltnis_id === m.id && (f.zustand === "geprueft" || f.zustand === "versendet"))) &&
        !fassungen.some((f) => f.zustand === "entwurf" && imZeitraum.some((m) => m.id === f.mietverhaeltnis_id));
      return {
        id,
        lauf_schritt: b.laeufe[id] ?? null,
        objekt_id: o.id,
        objekt_bezeichnung: o.bezeichnung,
        anzahl_einheiten: o.einheiten.length,
        zeitraum_von: z.von,
        zeitraum_bis: z.bis,
        status: "entwurf" as const,
        abgeschlossen,
        positionen,
        /* Mit der Regel des Kerns, wie im Server (lib/server/pruefung.ts,
           Issue #137): dieselbe Kostenart, derselbe Betrag, ueberlappender
           Zeitraum, verschiedene Belege. Ein leerer Zeitraum gilt als
           ueberlappend, wie dort. → Issue #285 */
        doppelbefunde: doppelteKostenpositionen(positionen.map((p) => ({
          id: p.id,
          belegId: p.beleg_id,
          kostenartId: p.kostenart_code,
          betragCent: p.betrag_cent,
          vonDatum: p.leistungszeitraum_von || null,
          bisDatum: p.leistungszeitraum_bis || null,
        }))),
        frist_ende: fristEnde,
        frist_abgelaufen: heute > fristEnde,
        tage_bis_frist: tageZwischen(heute, fristEnde),
        zeitraum_beendet: heute > z.bis,
        /* Wie `umlagefaehig_gesamt_cent` am Server (Issue #511), vereinfacht:
           nur bestaetigte Belege und Zeilen mit Schluessel. Die Heizzeile des
           Hausgelds, die der Messdienst deckt (ADR 0259), kennt der Nachbau
           nicht. Der Vorwegabzug ist die Summe der eingetragenen Zeilen. */
        umlagefaehig_gesamt_cent: positionen.filter((p) => p.umlagefaehig && p.geprueft).reduce((s, p) => s + p.betrag_cent, 0),
        vorwegabzug_gesamt_cent: ((b.vorwegabzuege ?? {})[id] ?? []).reduce((s, z) => s + z.betrag_cent, 0),
      };
    });
  });
}

/* Merkzettel fuer `erfasst_am` ueber das Ersetzen hinweg. Derselbe Schluessel
   wie im Server (lib/server/stammdaten.ts): Reihe, Vertragsbeginn und
   Stichtag. Wer denselben Stichtag behaelt, behaelt sein Erfassungsdatum; ein
   neuer Stichtag bekommt zu Recht das heutige.

   Ohne das stuende nach jedem Speichern der heutige Tag da, und die Anzeige
   "Erfasst am ..." saehe aus wie eine Auskunft und waere keine - genau der
   Fall, den ADR 0077 beschreibt und den der Server deshalb behoben hat. Die
   Personenstufen tragen kein Erfassungsdatum und stehen deshalb nicht hier. */
function merkzettel(vorher: Mietverhaeltnis[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const mv of vorher) {
    for (const s of mv.kaltmieten ?? []) m.set(`kaltmiete|${mv.beginn}|${s.gueltig_ab}`, s.erfasst_am);
    for (const s of mv.vorauszahlungen) m.set(`vorauszahlung|${mv.beginn}|${s.gueltig_ab}`, s.erfasst_am);
  }
  return m;
}

/* ---------------------------------------------------------------------------
   Das Beispielblatt fuer den Pruefbildschirm (ADR 0092).

   Drei Seiten im Format A4 (595 x 842 Punkt), als SVG gezeichnet und als
   Daten-URI ausgegeben. Die Zeilen unten sind die einzige Quelle fuer zwei
   Dinge zugleich: wo der Text auf dem Blatt steht, und wo der Rahmen des
   Feldes liegt (`blattkasten`). Ein Rahmen kann so nicht neben seiner Zeile
   liegen. Die Kaltmiete ist absichtlich "handschriftlich" schraeg gesetzt -
   das ist die Zeile, die das Modell mit 0,48 gelesen hat.
   --------------------------------------------------------------------------- */
const BLATT_BREITE = 595;
const BLATT_HOEHE = 842;
const BLATT_LINKS = 60;
const ZEILENHOEHE = 22;

/* Die Drehung je Seite der Datei, die „Drehen“ im Nachbau gesetzt hat
   (#1648). Nur im Speicher der Seite, wie am Server die Spalte
   `beleg.inhaltsdrehung`. */
const DREHUNG_IM_NACHBAU = new Map<string, (0 | 90 | 180 | 270)[]>();

const BLATTZEILEN = {
  vermieter: { seite: 1, y: 150, breite: 400, text: "Vermieter: Erika und Max Mustermann GbR" },
  anschrift: { seite: 1, y: 196, breite: 420, text: "Mietsache: Musterstraße 12a, 76133 Karlsruhe" },
  wohnung: { seite: 1, y: 222, breite: 340, text: "Einheit: Erdgeschoss links, 3 Zimmer" },
  beginn: { seite: 1, y: 290, breite: 260, text: "Mietbeginn: 01.10.2019" },
  kaltmiete: { seite: 1, y: 340, breite: 300, text: "Kaltmiete monatlich: 620,00 EUR" },
  betriebskosten: { seite: 1, y: 372, breite: 380, text: "Vorauszahlung Betriebskosten: 110,00 EUR" },
  heizkosten: { seite: 1, y: 398, breite: 360, text: "Vorauszahlung Heizkosten: 70,00 EUR" },
  gesamtmiete: { seite: 1, y: 424, breite: 320, text: "Gesamtmiete monatlich: 800,00 EUR" },
  kaution: { seite: 2, y: 140, breite: 300, text: "Kaution: 1.860,00 EUR" },
  mieter: { seite: 2, y: 190, breite: 260, text: "Mieter: Maria Schulz" },
  personen: { seite: 2, y: 216, breite: 300, text: "Personen bei Einzug: 2" },
  iban: { seite: 2, y: 266, breite: 380, text: "IBAN des Mieters: DE89 3704 0044 0532 0130 00" },
} as const;

/* Der Kasten einer Zeile in Prozent der Seite - wie `anteilVon()` am Server,
   nur dass die Zahlen hier aus der Zeichnung kommen und nicht vom Anbieter. */
function blattkasten(y: number, breite: number) {
  const rund = (n: number) => Math.round(n * 100) / 100;
  return {
    links: rund((BLATT_LINKS - 6) / BLATT_BREITE * 100),
    oben: rund((y - 16) / BLATT_HOEHE * 100),
    breite: rund((breite + 12) / BLATT_BREITE * 100),
    hoehe: rund(ZEILENHOEHE / BLATT_HOEHE * 100),
  };
}

function beispielblatt(seite: number, dateiname: string): string {
  const zeilen = Object.values(BLATTZEILEN).filter((z) => z.seite === seite);
  /* Jedes Attribut genau einmal - XML verzeiht kein zweites font-size. */
  const sicher = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const text = (y: number, inhalt: string, o: { groesse?: number; farbe?: string; x?: number; schrift?: string; extra?: string } = {}) =>
    `<text x="${o.x ?? BLATT_LINKS}" y="${y}" font-family="${o.schrift ?? "Georgia, serif"}" font-size="${o.groesse ?? 13}" fill="${o.farbe ?? "#2b2622"}"${o.extra ? " " + o.extra : ""}>${sicher(inhalt)}</text>`;
  const fuellzeilen = (von: number, bis: number) =>
    Array.from({ length: Math.floor((bis - von) / 18) }, (_, i) => `<rect x="${BLATT_LINKS}" y="${von + i * 18}" width="${300 + ((i * 97) % 160)}" height="6" rx="3" fill="#d9d2c7"/>`).join("");
  const kopf =
    seite === 1
      ? `${text(80, "MIETVERTRAG", { groesse: 22, extra: 'letter-spacing="3"' })}${text(104, "für Wohnraum", { groesse: 12, farbe: "#7a6f63" })}`
      : "";
  const inhalt = zeilen
    .map((z) => (z === BLATTZEILEN.kaltmiete
      ? text(z.y, z.text, { groesse: 15, schrift: "'Comic Sans MS', 'Segoe Script', cursive", extra: `transform="rotate(-1.5 ${BLATT_LINKS} ${z.y})"` })
      : text(z.y, z.text)))
    .join("");
  const rest =
    seite === 1 ? fuellzeilen(440, 780)
    : seite === 2 ? fuellzeilen(310, 780)
    : `${text(120, "§ 12 Schlussbestimmungen", { groesse: 14 })}${fuellzeilen(150, 560)}${text(640, "Karlsruhe, den 20.09.2019")}${text(700, "________________________          ________________________")}${text(720, "Vermieter", { groesse: 11, farbe: "#7a6f63" })}${text(720, "Mieter", { groesse: 11, farbe: "#7a6f63", x: 330 })}`;
  const fuss = `<text x="${BLATT_BREITE / 2}" y="${BLATT_HOEHE - 30}" text-anchor="middle" font-family="Georgia, serif" font-size="10" fill="#7a6f63">${sicher(dateiname)} — Seite ${seite} von 3</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BLATT_BREITE}" height="${BLATT_HOEHE}" viewBox="0 0 ${BLATT_BREITE} ${BLATT_HOEHE}"><rect width="100%" height="100%" fill="#fbf9f5"/>${kopf}${inhalt}${rest}${fuss}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
/* Hier stand bis zum 2026-09-23 `beispielpdf` - dasselbe Blatt als PDF, von
   Hand gebaut, damit der Mock den Fall "der Browser zeigt die Datei selbst"
   nachstellen konnte. Seit ADR 0187 gibt es diesen Fall nicht mehr: der
   Server liefert je Seite ein Bild, und der Mock tut dasselbe. Eine Funktion
   fuer einen Weg, den es nicht mehr gibt, liest sich wie eine Moeglichkeit. */

/* ---------------------------------------------------------------------------
   Das Beispielblatt einer eigenen Betriebskostenabrechnung (ADR 0098).

   Eine Seite A4, wie beim Vertrag als SVG gezeichnet, und wie dort sind die
   Zeilen die einzige Quelle fuer Text UND Kasten. Kopf und Anschrift kommen
   vom Haus, an dem das Blatt abgelegt wurde - so passt das Blatt zu dem, was
   der Vermieter im Bestand hat, und der Absender weicht absichtlich vom Profil
   ab: eine Hausverwaltung, die fuer ihn schreibt, ist der gemessene Normalfall
   (ADR 0098, Offene Punkte), und der Hinweis dazu soll im Mock zu sehen sein.
   --------------------------------------------------------------------------- */
type Abrechnungskopf = { absender: string; anschrift: string; wohnung: string; zeitraum: string };

/* Sechs Positionen, so gewaehlt, dass jede Anzeigeform vorkommt: klar
   gedeutet, Katalog sagt etwas anderes (Muell nach Personen), Verbrauch,
   externe Abrechnung mit Grundanteil, mehrdeutige Kostenart (Hausmeister),
   und eine ohne jede Deutung ("Sonstiges, pauschal"). */
const ABRECHNUNGSPOSITIONEN = [
  { text: "Grundsteuer", code: "grundsteuer" as string | null, mehrdeutig: [] as string[], schluesselText: "nach Wohnfläche", schluessel: "wohnflaeche" as Positionsschluessel | null, warum: null as string | null, grundanteil: null as number | null, gesamt: 124000, einheit: 25833, bezugGesamt: "435,00 m²", bezugEinheit: "76,00 m²" },
  { text: "Müllabfuhr", code: "muellbeseitigung", mehrdeutig: [], schluesselText: "nach Personen", schluessel: "personen", warum: null, grundanteil: null, gesamt: 86400, einheit: 28800, bezugGesamt: "6 Personen", bezugEinheit: "2 Personen" },
  { text: "Wasser und Abwasser", code: "wasserversorgung", mehrdeutig: [], schluesselText: "nach Verbrauch", schluessel: "verbrauch", warum: null, grundanteil: null, gesamt: 128460, einheit: 27355, bezugGesamt: "312 m³", bezugEinheit: "68 m³" },
  { text: "Heizung und Warmwasser", code: "heizung_warmwasser_verbunden", mehrdeutig: [], schluesselText: "laut Heizkostenabrechnung, 30 % Grundkosten", schluessel: "externe_abrechnung", warum: null, grundanteil: 3000, gesamt: 342000, einheit: 61200, bezugGesamt: null, bezugEinheit: null },
  { text: "Hausmeister", code: null, mehrdeutig: ["hauswart", "gebaeudereinigung"], schluesselText: "nach Wohnfläche", schluessel: "wohnflaeche", warum: null, grundanteil: null, gesamt: 96000, einheit: 20000, bezugGesamt: "435,00 m²", bezugEinheit: "76,00 m²" },
  { text: "Sonstiges", code: null, mehrdeutig: [], schluesselText: "pauschal", schluessel: null, warum: "„pauschal“ nennt keinen Verteiler — dafür gibt es kein gemessenes Wortmuster.", grundanteil: null, gesamt: 18000, einheit: 3000, bezugGesamt: null, bezugEinheit: null },
] as const;

/* Die Zeilen des Blattes: Kopf, dann je Position eine Tabellenzeile, dann
   Flaeche, Vorauszahlung und Saldo. `y` und `breite` sind zugleich der
   Kasten. */
function abrechnungszeilen(k: Abrechnungskopf) {
  const eur = (c: number) => (c / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 }) + " EUR";
  const zeilen: Record<string, { y: number; breite: number; text: string }> = {
    absender: { y: 120, breite: 380, text: k.absender },
    anschrift: { y: 190, breite: 420, text: `Abrechnungsobjekt: ${k.anschrift}` },
    wohnung: { y: 216, breite: 340, text: `Wohnung: ${k.wohnung}` },
    zeitraum: { y: 242, breite: 360, text: `Abrechnungszeitraum: ${k.zeitraum}` },
    gesamtflaeche: { y: 268, breite: 380, text: "Gesamtfläche des Objekts: 435,00 m² · Ihre Einheit: 76,00 m²" },
  };
  ABRECHNUNGSPOSITIONEN.forEach((p, i) => {
    zeilen[`kostenart.${i + 1}`] = {
      y: 340 + i * 26,
      breite: 470,
      text: `${p.text.padEnd(24, " ")} ${p.schluesselText.padEnd(28, " ")} ${eur(p.gesamt).padStart(14, " ")} ${eur(p.einheit).padStart(12, " ")}`,
    };
  });
  zeilen.vorauszahlung = { y: 560, breite: 380, text: `Ihre Vorauszahlungen: ${eur(276000)}` };
  zeilen.saldo = { y: 590, breite: 380, text: `Nachzahlung: ${eur(18455)}` };
  return zeilen;
}

function abrechnungsblatt(dateiname: string, k: Abrechnungskopf): string {
  const zeilen = abrechnungszeilen(k);
  const sicher = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const text = (y: number, inhalt: string, o: { groesse?: number; farbe?: string; x?: number; extra?: string } = {}) =>
    `<text x="${o.x ?? BLATT_LINKS}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${o.groesse ?? 12}" fill="${o.farbe ?? "#2b2622"}" xml:space="preserve"${o.extra ? " " + o.extra : ""}>${sicher(inhalt)}</text>`;
  const kopf = `${text(80, "BETRIEBSKOSTENABRECHNUNG", { groesse: 20, extra: 'letter-spacing="2"' })}${text(150, "Vermieter / Verwaltung", { groesse: 10, farbe: "#7a6f63" })}`;
  const tabellenkopf = `${text(314, "Kostenart                Verteilung                       Gesamt       Ihr Anteil", { groesse: 10, farbe: "#7a6f63", extra: 'font-family="Courier, monospace"' })}<line x1="${BLATT_LINKS}" y1="322" x2="${BLATT_BREITE - 60}" y2="322" stroke="#b8a48e" stroke-width="1"/>`;
  const inhalt = Object.entries(zeilen)
    .map(([schluessel, z]) => text(z.y, z.text, schluessel.startsWith("kostenart.") ? { groesse: 11, extra: 'font-family="Courier, monospace"' } : {}))
    .join("");
  const summe = `<line x1="${BLATT_LINKS}" y1="510" x2="${BLATT_BREITE - 60}" y2="510" stroke="#b8a48e" stroke-width="1"/>${text(530, "Ihr Anteil an den Kosten gesamt: 2.941,88 EUR", { groesse: 12 })}`;
  const fuss = `<text x="${BLATT_BREITE / 2}" y="${BLATT_HOEHE - 30}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="10" fill="#7a6f63">${sicher(dateiname)} — Seite 1 von 1</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BLATT_BREITE}" height="${BLATT_HOEHE}" viewBox="0 0 ${BLATT_BREITE} ${BLATT_HOEHE}"><rect width="100%" height="100%" fill="#fbf9f5"/>${kopf}${tabellenkopf}${inhalt}${summe}${fuss}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/* Der Kopf des Beispielblattes aus dem Objekt, an dem der Beleg liegt. Ohne
   Objekt die Anschrift des Vertragsbeispiels. */
/* Die Aenderung der Vorauszahlung im Nachbau (ADR 0325, #865), zum Ansehen:
   eine eigene Abrechnung mit "vorauszahlung-neu" im Dateinamen spricht eine
   aus, ab 01.08.2025 von 200 auf 240 EUR Betriebskosten. Mit "zuordnen" im
   Namen ist kein Mietverhaeltnis klar (Aufgabe). Eingetragen ist sie, sobald
   eine Anpassung aus diesem Beleg steht. Nicht nachgebaut: Stichtagspruefung
   und Hinweise. */
function aenderungImMock(b: Bestand, beleg: Beleg): Vorauszahlungsaenderung | null {
  const datei = (beleg.original_dateiname ?? "").toLowerCase();
  if (!datei.includes("vorauszahlung-neu")) return null;
  const objekt = b.objekte.find((o) => o.id === (b.eigene_abrechnungen?.[beleg.id]?.objekt_id ?? beleg.objekt_id)) ?? null;
  const mvs = (objekt?.einheiten ?? []).flatMap((e) => e.mietverhaeltnisse);
  const neu = { betriebskosten_cent: 24000, heizkosten_cent: null };
  const grund = {
    beleg_id: beleg.id, gilt_ab: "2025-08-01", neu, alt_laut_blatt: { betriebskosten_cent: 20000, heizkosten_cent: null },
    fundstelle: "Anpassung Ihrer Nebenkostenvorauszahlung ab der Mietzahlung für August 2025 von derzeit 200 € auf neu 240 €.",
    objekt_id: objekt?.id ?? null, einheit_id: null, waehlbar: mvs.map((m) => m.id), hinweise: [] as string[],
  };
  const eingetragen = (b.mietanpassungen ?? []).find((a) => a.beleg_id === beleg.id) ?? null;
  if (eingetragen) {
    return { ...grund, stand: "eingetragen", bisher: null, mietverhaeltnis_id: eingetragen.mietverhaeltnis_id,
      satz: "Die Änderung der Vorauszahlung aus dieser Abrechnung ist eingetragen.", mietanpassung_id: eingetragen.id };
  }
  if (!objekt || mvs.length === 0 || datei.includes("zuordnen")) {
    return { ...grund, stand: "aufgabe", bisher: null, mietverhaeltnis_id: null, mietanpassung_id: null,
      satz: `${objekt ? "Zu dieser Abrechnung wurde kein Mietverhältnis gefunden." : "Zu dieser Abrechnung steht noch kein Objekt fest."} Wählen Sie das Mietverhältnis, dessen Vorauszahlung sich ändert.` };
  }
  return { ...grund, stand: "vorschlag", bisher: { betriebskosten_cent: 20000, heizkosten_cent: null }, mietverhaeltnis_id: mvs[0].id,
    satz: "Ab dem 01.08.2025: 240,00 € auf die Betriebskosten Vorauszahlung im Monat, laut Abrechnung.", mietanpassung_id: null };
}

function abrechnungskopf(b: Bestand, beleg: Beleg): { objekt: Objekt | null; kopf: Abrechnungskopf } {
  const objekt = b.objekte.find((o) => o.id === beleg.objekt_id) ?? null;
  const anschrift = objekt
    ? `${objekt.strasse} ${objekt.hausnummer}, ${objekt.plz} ${objekt.ort}`.trim()
    : "Musterstraße 12a, 76133 Karlsruhe";
  const wohnung = objekt?.einheiten[0]?.bezeichnung?.trim() || "Erdgeschoss links";
  const jahr = abrechnungsjahr(beleg);
  return {
    objekt,
    kopf: { absender: "Hausverwaltung Mustermann GbR", anschrift, wohnung, zeitraum: `01.01.${jahr} bis 31.12.${jahr}` },
  };
}

/* Die Erkennung der Einheit, wie `erkenneWohnung` am Server nach ADR 0294
   (Issue #740), vereinfacht: die Oberflaeche darf lib/beleg/ nicht
   importieren (ADR 0045). Sicher nur bei derselben Bezeichnung bis auf
   Schreibweise; sonst im Objekt mit genau einer Einheit diese als Kandidat
   mit beiden Werten, mit mehreren alle; ohne Einheit kein Kandidat, und nur
   dann ist "neu anlegen" vorzuwaehlen. Die Lage zerlegt der Nachbau nicht. */
function wohnungserkennungImMock(
  gelesen: string,
  einheiten: readonly { id: string; bezeichnung: string; etage?: string | null }[],
  wo: string,
  sonst: Wohnungserkennung["sonst"],
): Wohnungserkennung {
  const grund = { berichtigen: false, sonst };
  if (einheiten.length === 0) {
    return { antwort: "nicht_sicher", kandidat: null, kandidaten: [], satz: "Im Objekt ist noch keine Einheit angelegt.", abweichungen: [], bestaetigt: [], ...grund };
  }
  const gleich = einheiten.filter((e) => bezeichnungsform(e.bezeichnung) === bezeichnungsform(gelesen));
  if (gleich.length === 1) {
    return { antwort: "sicher", kandidat: gleich[0].id, kandidaten: [], satz: `„${gelesen}“ heißt die Einheit auch im Bestand.`, abweichungen: [], bestaetigt: ["lage"], ...grund };
  }
  if (einheiten.length === 1) {
    const e = einheiten[0];
    return {
      antwort: "nicht_sicher", kandidat: e.id, kandidaten: [], bestaetigt: [], ...grund,
      satz: `${wo} steht „${gelesen}“, im Bestand „${e.bezeichnung}“. Ist das dieselbe Einheit?`,
      abweichungen: [{ feld: "lage", gelesen, bestand: e.bezeichnung }],
    };
  }
  const liste = gleich.length > 1 ? gleich : einheiten;
  return {
    antwort: "mehrere", kandidat: null, kandidaten: liste.map((e) => e.id), abweichungen: [], bestaetigt: [], ...grund,
    satz: `Keine Einheit passt sicher zu „${gelesen}“, und mehrere liegen gleich nah. Vorbelegt ist deshalb keine.`,
  };
}

/* Summe der Kostenzeilen und Rest bis zum Gesamtbetrag, wie
   `summe_positionen_cent` und `nicht_uebernommen_cent` am Server (#799). */
function summeImMock(b: Beleg): { summe_positionen_cent: number | null; nicht_uebernommen_cent: number | null } {
  if (b.positionen.length === 0) return { summe_positionen_cent: null, nicht_uebernommen_cent: null };
  const summe = b.positionen.reduce((s, p) => s + p.betrag_cent, 0);
  return { summe_positionen_cent: summe, nicht_uebernommen_cent: b.bruttobetrag_cent === null ? null : b.bruttobetrag_cent - summe };
}

/* Die Anschrift, die der Mock auf einer Abrechnung ohne Objekt liest
   (`abrechnungskopf`). */
const MOCK_ANSCHRIFT = { strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe" } as const;

/* Die Erkennung des Objekts, wie `erkenneHaus` am Server nach ADR 0294,
   vereinfacht: Strasse und Hausnummer genau gleich. Weicht nur die
   Postleitzahl oder nur der Ort ab: sicher, mit Abweichung; beide: nicht
   sicher, mit Kandidat. Berichtigen wird angeboten, sobald Postleitzahl oder
   Ort abweichen. Die Abrechnung legt nie ein Objekt an: `anderes_waehlen`. */
function erkennungImMock(b: Bestand): Erkennung {
  const form = (t: string) => t.trim().toLowerCase();
  const treffer = b.objekte.filter((o) => form(o.strasse) === form(MOCK_ANSCHRIFT.strasse) && form(o.hausnummer) === form(MOCK_ANSCHRIFT.hausnummer));
  const grund = { sonst: "anderes_waehlen" as const, bestaetigt: [] as Anschriftsmerkmal[] };
  if (treffer.length > 1) {
    return { ...grund, antwort: "mehrere", kandidat: null, kandidaten: treffer.map((o) => o.id), satz: "Die Anschrift passt auf mehrere Ihrer Objekte.", abweichungen: [], berichtigen: false };
  }
  if (treffer.length === 0) {
    return { ...grund, antwort: "nicht_sicher", kandidat: null, kandidaten: [], satz: "Die Anschrift auf der Abrechnung passt zu keinem Ihrer Objekte.", abweichungen: [], berichtigen: false };
  }
  const o = treffer[0];
  const abweichungen: Abweichung[] = [];
  if (o.plz.trim() !== MOCK_ANSCHRIFT.plz) abweichungen.push({ feld: "plz", gelesen: MOCK_ANSCHRIFT.plz, bestand: o.plz });
  if (form(o.ort) !== form(MOCK_ANSCHRIFT.ort)) abweichungen.push({ feld: "ort", gelesen: MOCK_ANSCHRIFT.ort, bestand: o.ort });
  const bestaetigt: Anschriftsmerkmal[] = ["strasse", "hausnummer", ...(["plz", "ort"] as const).filter((f) => !abweichungen.some((a) => a.feld === f))];
  if (abweichungen.length === 2) {
    return { ...grund, bestaetigt, antwort: "nicht_sicher", kandidat: o.id, kandidaten: [], abweichungen, berichtigen: true,
      satz: `Straße und Hausnummer stimmen, Postleitzahl und Ort nicht: Das Dokument nennt „${MOCK_ANSCHRIFT.plz} ${MOCK_ANSCHRIFT.ort}“, am Objekt steht „${o.plz} ${o.ort}“.` };
  }
  return { ...grund, bestaetigt, antwort: "sicher", kandidat: o.id, kandidaten: [], abweichungen, berichtigen: abweichungen.length > 0,
    satz: abweichungen.length === 0 ? "Straße, Hausnummer, Postleitzahl und Ort stimmen überein." : `Straße und Hausnummer stimmen, ${abweichungen[0].feld === "plz" ? "die Postleitzahl" : "der Ort"} weicht ab.` };
}

/* Zu welchem Haus ein Dokument ohne Objekt passt, wie die Liste am Server
   (Issue #794): an jedem ungeprueften Dokument ohne Objekt ausser Mietvertrag,
   Mieterhoehung und eigener Abrechnung. Der Nachbau liest immer dieselbe
   Anschrift (MOCK_ANSCHRIFT), wie hinter einer Beschriftung; steht im Konto
   kein Objekt an der Musterstraße 12a, ist es `keines`, auch bei nur einem
   Objekt. Ohne Objekt im Konto `unbekannt`. */
function objektfallImMock(b: Bestand, e: Erkennung): Objektfall {
  if (b.objekte.length === 0) return "unbekannt";
  return e.antwort === "sicher" ? "sicher" : e.antwort === "mehrere" ? "mehrere" : e.kandidat ? "nicht_sicher" : "keines";
}

function objektfrageImMock(b: Bestand, beleg: Beleg): Partial<Beleg> {
  const art = geltendeArt(beleg);
  if (beleg.objekt_id || beleg.vom_nutzer_geprueft || art === "mietvertrag" || art === "mietanpassung" || art === "eigene_abrechnung") return {};
  const e = erkennungImMock(b);
  const fall = objektfallImMock(b, e);
  return {
    objekt_fall: fall,
    vorschlag_objekt: fall === "sicher" && e.kandidat ? { objekt_id: e.kandidat, grund: "strasse_und_hausnummer" } : null,
    objekt_erkennung: e,
    passende_objekte: [],
    gelesene_anschrift: `${MOCK_ANSCHRIFT.strasse} ${MOCK_ANSCHRIFT.hausnummer}, ${MOCK_ANSCHRIFT.plz} ${MOCK_ANSCHRIFT.ort}`,
  };
}

/* Das Jahr einer Abrechnung im Mock: aus dem Dateinamen, wenn er eines
   nennt ("abrechnung-2023.pdf"), sonst 2024. So lassen sich mehrere Jahre
   desselben Hauses nachstellen (ADR 0271, Issue #633). */
function abrechnungsjahr(beleg: Beleg): number {
  return Number(/20\d\d/.exec(beleg.original_dateiname ?? "")?.[0] ?? 2024);
}

/* Je Abrechnung das Jahr, das sie abloest, mit der Regel des Servers
   (`abgeloesteAbrechnungen`, ADR 0271). Eine uebernommene traegt ihre
   gespeicherte Wohnung, eine offene die, deren Name auf dem Blatt steht. */
function abgeloesteJahre(b: Bestand): Map<string, number> {
  const gespeichert = b.eigene_abrechnungen ?? {};
  const blaetter = belege(b)
    .filter((x) => geltendeArt(x) === "eigene_abrechnung")
    .map((x) => {
      const e = gespeichert[x.id];
      if (e) return { belegId: x.id, objektId: e.objekt_id, einheitId: e.einheit_id ?? null, bis: e.zeitraum_bis, uebernommen: true };
      const { objekt, kopf } = abrechnungskopf(b, x);
      const einheit = objekt?.einheiten.find((h) => bezeichnungsform(h.bezeichnung) === bezeichnungsform(kopf.wohnung)) ?? null;
      return { belegId: x.id, objektId: objekt?.id ?? null, einheitId: einheit?.id ?? null, bis: `${abrechnungsjahr(x)}-12-31`, uebernommen: false };
    });
  return abgeloesteAbrechnungen(blaetter);
}

/* Die Maengel der Blattuebernahme, Satz fuer Satz wie abrechnungsmaengel() in
   lib/server/eigene-abrechnung.ts - nur die Saetze, die im Mock erreichbar
   sind. Alle auf einmal. */
function abrechnungsmaengel(e: AbrechnungUebernahmeeingabe): string[] {
  const gefunden: string[] = [];
  const datum = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  if (!e.objekt_id) gefunden.push("Zu welchem Objekt die Abrechnung gehoert, fehlt.");
  if (!datum(e.zeitraum_von) || !datum(e.zeitraum_bis)) gefunden.push("Der Abrechnungszeitraum fehlt oder hat nicht die Form JJJJ-MM-TT.");
  else if (e.zeitraum_bis < e.zeitraum_von) gefunden.push("Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.");
  if (e.versandt_am != null && !datum(e.versandt_am)) gefunden.push("Das Versanddatum hat nicht die Form JJJJ-MM-TT.");
  if (!Array.isArray(e.positionen)) {
    gefunden.push("Die Kostenarten haben nicht die erwartete Form, eine Liste.");
    return gefunden;
  }
  const gesehen = new Set<string>();
  e.positionen.forEach((p, i) => {
    const text = (p.kostenart_text ?? "").trim();
    if (!text) gefunden.push(`Zeile ${i + 1}: die Bezeichnung fehlt.`);
    else if (gesehen.has(text.toLowerCase())) gefunden.push(`Zeile ${i + 1}: "${text}" steht in dieser Abrechnung zweimal.`);
    gesehen.add(text.toLowerCase());
    if (p.schluessel !== null && !SCHLUESSEL_WERTE.includes(p.schluessel)) gefunden.push(`Zeile ${i + 1}: "${p.schluessel}" ist kein bekannter Umlageschluessel.`);
  });
  return gefunden;
}

const SCHLUESSEL_WERTE: Positionsschluessel[] = ["wohnflaeche", "personen", "einheiten", "verbrauch", "miteigentumsanteile", "externe_abrechnung", "direktzuordnung", "nicht_umlagefaehig"];
/* Die Maengel einer bestaetigten Praxis kommen seit dem 2026-10-05 aus
   lib/praxismaengel.ts, derselben Funktion, die der Server ruft. Vorher stand
   hier eine eigene Fassung, und sie kannte die Einheit an der Direktzuordnung
   nicht (Testlauf 2026-10-05, Notiz 7 an #657). */

/* Die bestaetigte Praxis eines Hauses ueber alle Jahre, in der Form des
   Kerns. Schluessel im Bestand ist `objektId:jahr`. */
function geltendePraxisAus(b: Bestand, objektId: string): GeltendePraxis[] {
  return Object.entries(b.umlagepraxis ?? {})
    .filter(([schluessel]) => schluessel.startsWith(`${objektId}:`))
    .flatMap(([schluessel, zeilen]) => {
      const jahr = Number(schluessel.slice(objektId.length + 1));
      return zeilen.map((z) => ({ kostenartCode: z.kostenart_code, schluessel: z.schluessel, giltAbJahr: jahr }));
    });
}

/* Die Maengel der Uebernahme, Satz fuer Satz wie uebernahmemaengel() und die
   beiden Pruefungen aus lib/server/stammdaten.ts, die es ruft. Alle auf
   einmal, damit der Vermieter nicht dreimal abschickt. */
function uebernahmemaengel(e: Uebernahmeeingabe): string[] {
  const gefunden: string[] = [];
  const objektId = e.objekt_id ?? null;
  const einheitId = e.einheit_id ?? null;
  if (objektId === null && !e.objekt) gefunden.push("Es fehlt das Objekt. Entweder objekt_id eines vorhandenen, oder unter objekt die Angaben eines neuen.");
  if (objektId !== null && e.objekt) gefunden.push("Es stehen zwei Objekte da: objekt_id nennt ein vorhandenes, objekt beschreibt ein neues. Nur eines von beiden.");
  if (objektId === null && einheitId !== null) gefunden.push("Eine vorhandene Einheit kann nicht in einem neuen Objekt liegen.");
  if (einheitId === null && !e.einheit) gefunden.push("Es fehlt die Einheit. Entweder einheit_id einer vorhandenen, oder unter einheit die Angaben einer neuen.");
  if (einheitId !== null && e.einheit) gefunden.push("Es stehen zwei Einheiten da: einheit_id nennt eine vorhandene, einheit beschreibt eine neue. Nur eines von beiden.");
  if (e.objekt) {
    if (!e.objekt.bezeichnung?.trim()) gefunden.push("Die Bezeichnung des Objekts fehlt.");
    for (const [wert, name] of [[e.objekt.verbrauchsanteil_heizung, "Heizung"], [e.objekt.verbrauchsanteil_warmwasser, "Warmwasser"]] as const) {
      if (typeof wert !== "number" || wert < 0.5 || wert > 0.7) gefunden.push(`Der Verbrauchsanteil ${name} muss zwischen 0,50 und 0,70 liegen.`);
    }
  }
  if (e.einheit) {
    if (!e.einheit.bezeichnung?.trim()) gefunden.push("Die Einheit hat keine Bezeichnung.");
    if (e.einheit.wohnflaeche_m2 !== null && e.einheit.wohnflaeche_m2 !== undefined && e.einheit.wohnflaeche_m2 <= 0) gefunden.push(`Die Einheit: die Wohnfläche ist ${e.einheit.wohnflaeche_m2}. Entweder eine Zahl größer null oder gar keine.`);
  }
  const m = e.mietverhaeltnis;
  if (!m) gefunden.push("Es fehlt das Mietverhältnis.");
  else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m.beginn ?? "")) gefunden.push("Das Mietverhältnis: der Beginn fehlt oder ist kein Datum.");
    if (m.ende && m.beginn && m.ende < m.beginn) gefunden.push("Das Mietverhältnis: das Ende liegt vor dem Beginn.");
    if (!m.hauptmieter?.vorname?.trim() || !m.hauptmieter?.nachname?.trim()) gefunden.push("Das Mietverhältnis: Vor- und Nachname des Hauptmieters sind Pflicht.");
  }
  return gefunden;
}

/* Kennungen fuer ein neues Mietverhaeltnis samt Stufen; gueltig_bis ist der
   Tag vor der naechsten Stufe, wie es die Datenbank aus daterange ableitet. */
/* Die Kaltmiete, die an einem Tag gilt: die letzte Stufe, deren gueltig_ab
   nicht nach dem Tag liegt. Ohne Stufen die eine Zahl am Mietverhaeltnis. */
function geltendeKaltmiete(mv: Mietverhaeltnis, tag: string): number | null {
  const stufen = (mv.kaltmieten ?? []).filter((s) => s.gueltig_ab <= tag).sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1));
  if (stufen.length > 0) return stufen[stufen.length - 1].betrag_cent;
  return mv.kaltmiete_cent ?? null;
}

const heute = () => new Date().toISOString().slice(0, 10);

/* Welche Dateien im Nachbau schon einmal gescheitert sind (Issue #459). */
const SCHON_GESCHEITERT = new Set<string>();

/* --- Wiedererkennung im Nachbau (ADR 0213) ----------------------------------
   Vereinfacht nach lib/beleg/wiedererkennung.ts, das die Oberflaeche nicht
   laden darf (ADR 0045). Genug, um die drei Faelle am Bildschirm zu sehen;
   die Regel selbst wohnt am Server.

   Der Beispielvertrag hat Varianten nach dem Dateinamen: "nachmieter" zieht
   2024 in dieselbe Wohnung, "vormieter" wohnte dort bis 2019, "lesefehler"
   verschreibt die Strasse um einen Buchstaben. */
function vertragsvariante(dateiname: string | null) {
  const n = (dateiname ?? "").toLowerCase();
  const strasse = n.includes("lesefehler") ? "Musterstrase" : "Musterstraße";
  if (n.includes("nachmieter")) return { strasse, vorname: "Jonas", nachname: "Weber", beginn: "2024-03-01", ende: null };
  if (n.includes("vormieter")) return { strasse, vorname: "Karl", nachname: "Alt", beginn: "2012-05-01", ende: "2019-09-30" };
  return { strasse, vorname: "Maria", nachname: "Schulz", beginn: "2019-10-01", ende: null as string | null };
}

/* Buchstaben, die zwischen zwei Woertern zu aendern sind (Levenshtein). */
function abstand(a: string, b: string): number {
  let vorher = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const jetzt = [i];
    for (let j = 1; j <= b.length; j += 1) {
      jetzt[j] = Math.min(vorher[j] + 1, jetzt[j - 1] + 1, vorher[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    vorher = jetzt;
  }
  return vorher[b.length];
}

const datumText = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
/* Die Grenze fuer den Vormieter eines Hauses, dieselbe Regel wie am Server
   (`grenzeDesHauses`, ADR 0336, Issue #913): der Beginn des letzten
   abgelaufenen Abrechnungsjahres, solange es nur die Vorgabe ist zwei Jahre
   vor heute. Bis zum 2026-10-12 rechnete der Nachbau hier mit dem 1. Januar
   des Vorjahres. */
function stichtag(haus: Objekt | null | undefined): string {
  const heute = new Date().toISOString().slice(0, 10);
  const jahr = Number(heute.slice(0, 4));
  /* Bekannt ist das Abrechnungsjahr aus den Abrechnungen oder von Hand; die
     Vorgabe Kalenderjahr sagt nichts (wie `grenzeDesHauses` in
     lib/beleg/wiedererkennung.ts, das die Oberflaeche nicht laden darf). */
  const bekannt = haus && (haus.wirtschaftsjahr_herkunft === "abrechnung" || haus.wirtschaftsjahr_herkunft === "hand");
  if (!bekannt) return `${jahr - 2}${heute.slice(4)}`.replace(/-02-29$/, "-03-01");
  const beginnIn = (j: number) => new Date(Date.UTC(j, haus.wirtschaftsjahr_beginn_monat - 1, haus.wirtschaftsjahr_beginn_tag)).toISOString().slice(0, 10);
  const laufend = beginnIn(jahr) <= heute ? jahr : jahr - 1;
  return beginnIn(laufend - 1);
}

/* Wie `auszugspruefung` am Server (lib/beleg/wiedererkennung.ts, ADR 0223):
   der Tag nach dem Auszug gilt wie der Einzug eines Nachfolgers. */
function auszugspruefungImNachbau(auszug: string, haus: Objekt | null | undefined): { art: "frage" | "ablegen" | "zukunft"; satz: string } {
  const heute = new Date().toISOString().slice(0, 10);
  const tag = stichtag(haus);
  if (auszug > heute) {
    return { art: "zukunft", satz: `Der Auszug am ${datumText(auszug)} liegt nach heute. „Mieter ausgezogen“ gilt nur für einen Auszug bis heute; ein künftiges Ende gehört ins Mietende.` };
  }
  const danach = new Date(`${auszug}T00:00:00Z`);
  danach.setUTCDate(danach.getUTCDate() + 1);
  if (danach.toISOString().slice(0, 10) < tag) {
    return { art: "ablegen", satz: `Der Auszug am ${datumText(auszug)} liegt vor dem ${datumText(tag)}. Der Vertrag wird als früherer Mietvertrag abgelegt und nicht übernommen.` };
  }
  return {
    art: "frage",
    satz: `Der Auszug am ${datumText(auszug)} fällt in die Zeit ab dem ${datumText(tag)}; das Mietverhältnis liegt damit noch in einem relevanten Zeitraum. Können für diese Zeit noch Rechnungen kommen oder Zahlungen des Mieters offen sein?`,
  };
}

/* Wie `planeZusammenlegung` am Server, ohne die Pruefung auf weitere
   Ueberschneidungen im Bestand. */
function planeZusammenlegungImNachbau(
  neu: { beginn: string; ende: string | null; mieter: string },
  alle: readonly Mietverhaeltnis[],
  haus: Objekt | null | undefined,
): Zusammenlegung {
  /* Der Name aus dem Hauptmieter, wie am Server (`mietzeitenAus`):
     `bezeichnung` fuehrt der Server nicht. */
  const vorhandene = alle.map((m) => ({ ...m, bezeichnung: `${m.hauptmieter?.vorname ?? ""} ${m.hauptmieter?.nachname ?? ""}`.trim() || m.bezeichnung }));
  const gleich = vorhandene.find((m) => m.beginn === neu.beginn);
  if (gleich) {
    return { art: "ueberschneidung", satz: `Für diese Einheit gibt es schon ein Mietverhältnis ab dem ${datumText(neu.beginn)} (${gleich.bezeichnung}). Ist dieser Vertrag schon übernommen?` };
  }
  const nachfolger = [...vorhandene].filter((m) => m.beginn > neu.beginn).sort((a, b) => a.beginn.localeCompare(b.beginn))[0] ?? null;
  const vorher = [...vorhandene].filter((m) => m.beginn < neu.beginn).sort((a, b) => b.beginn.localeCompare(a.beginn))[0] ?? null;
  const grenze = stichtag(haus);
  if (nachfolger && nachfolger.beginn < grenze) {
    return {
      art: "frueherer_vertrag",
      nachfolger_id: nachfolger.id,
      satz: `Dieser Vertrag ist älter als das Mietverhältnis von ${nachfolger.bezeichnung} ab dem ${datumText(nachfolger.beginn)}, und der Wechsel liegt vor dem ${datumText(grenze)}. Er wird als früherer Mietvertrag abgelegt und nicht übernommen.`,
    };
  }
  let ende = neu.ende;
  let gekuerzt = false;
  if (nachfolger && (ende === null || ende > tagDavor(nachfolger.beginn))) {
    gekuerzt = ende !== null;
    ende = tagDavor(nachfolger.beginn);
  }
  const vorgaenger = vorher && (!vorher.ende || vorher.ende >= neu.beginn)
    ? { id: vorher.id, mieter: vorher.bezeichnung, ende_bisher: vorher.ende ?? null, ende_neu: tagDavor(neu.beginn) }
    : null;
  const saetze: string[] = [];
  if (!nachfolger && neu.beginn <= heute()) saetze.push(`Aktuell: ${neu.mieter}, seit dem ${datumText(neu.beginn)}.`);
  if (vorgaenger) saetze.push(`Vorher: ${vorgaenger.mieter}, bis zum ${datumText(vorgaenger.ende_neu)}${vorgaenger.ende_bisher ? ` (bisher ${datumText(vorgaenger.ende_bisher)})` : ""}.`);
  if (nachfolger) saetze.push(`${neu.mieter} bis zum ${datumText(ende as string)}${gekuerzt ? ` (der Vertrag nennt den ${datumText(neu.ende as string)})` : ""}, danach ${nachfolger.bezeichnung}.`);
  return { art: "anhaengen", ende, ende_gekuerzt: gekuerzt, vorgaenger, aendert: vorgaenger !== null || gekuerzt, satz: saetze.join(" ") };
}

/* Das juengste zuerst und `aktuell` gesetzt, wie `ladeObjektbaeume` am
   Server seit ADR 0213: aktuell ist das mit dem spaetesten Beginn, der nicht
   nach heute liegt. */
function mitAktuellem(objekte: Objekt[]): Objekt[] {
  const tag = heute();
  return objekte.map((o) => ({
    ...o,
    einheiten: o.einheiten.map((e) => {
      const sortiert = [...e.mietverhaeltnisse].sort((a, b) => b.beginn.localeCompare(a.beginn));
      const aktuell = sortiert.find((m) => m.beginn <= tag)?.id ?? null;
      return {
        ...e,
        /* Wie `GET /api/objekte` (lib/server/stammdaten.ts): jede Einheit
           traegt Wohnungsnummer, Vermerke und Messdienstnummern, auch leer
           (ADR 0339, 0340; Nachpruefung #909). */
        wohnungsnummer: e.wohnungsnummer ?? null,
        vermerke: e.vermerke ?? [],
        messdienstnummern: e.messdienstnummern ?? [],
        mietverhaeltnisse: sortiert.map((m) => ({ ...m, aktuell: m.id === aktuell })),
      };
    }),
  }));
}

/* --- Vermerke an der Einheit (ADR 0339, Nachpruefung #909) -----------------
   Wie `vermerkeAnDieWohnung` und `schreibeMietsachen` in
   lib/server/stammdaten.ts: eine Sache ohne Betrag ueber 0 wird ein Vermerk
   an der Wohnung, keine Sache am Mietverhaeltnis. Dieselbe Art mit derselben
   Nummer (bei `sonstiges`: derselbe Wortlaut) steht nur einmal da; geloescht
   wird nichts. */
type Vermerkeingabe = { art_code: string; bezeichnung?: string | null; anzahl?: number | null; nummer?: string | null };
const MIETSACHEN_CODES = new Set(MIETSACHEN.map((m) => m.code));
function vermerkschluesselImMock(v: { art_code: string; nummer?: string | null; bezeichnung?: string | null }): string {
  return v.art_code === "sonstiges"
    ? `sonstiges|${(v.bezeichnung ?? "").trim().toLowerCase()}`
    : `${v.art_code}|${(v.nummer ?? "").trim().toLowerCase()}`;
}
function mitVermerken(e: Einheit, neu: readonly Vermerkeingabe[], belegId: string | null): Einheit {
  if (neu.length === 0) return e;
  const vermerke = [...(e.vermerke ?? [])];
  const schon = new Set(vermerke.map(vermerkschluesselImMock));
  for (const v of neu) {
    const gewuenscht = String(v.art_code ?? "").trim();
    const art = MIETSACHEN_CODES.has(gewuenscht) ? gewuenscht : "sonstiges";
    const wortlaut = v.bezeichnung?.trim() || null;
    const bezeichnung = (art === gewuenscht ? wortlaut : (wortlaut ?? (gewuenscht || null)))?.slice(0, 120) ?? null;
    const anzahl = typeof v.anzahl === "number" && Number.isInteger(v.anzahl) && v.anzahl >= 1 && v.anzahl <= 99 ? v.anzahl : null;
    const nummer = v.nummer?.trim().slice(0, 20) || null;
    const zeile = { art_code: art, anzahl, nummer, bezeichnung };
    const schluessel = vermerkschluesselImMock(zeile);
    if (schon.has(schluessel)) continue;
    schon.add(schluessel);
    vermerke.push({ id: neueKennung(), ...zeile, beleg_id: belegId });
  }
  return { ...e, vermerke };
}
/* Die Sachen einer Eingabe, getrennt: mit Betrag ueber 0 bleiben sie am
   Mietverhaeltnis, ohne werden sie Vermerke. Ohne Liste aendert sich nichts. */
function sachenOhneBetrag(mv: Mietverhaeltniseingabe): { mv: Mietverhaeltniseingabe; vermerke: Vermerkeingabe[] } {
  if (!mv.mietsachen || mv.mietsachen.length === 0) return { mv, vermerke: [] };
  const mitBetrag = mv.mietsachen.filter((x) => (x.betraege ?? []).some((b) => b.betrag_cent > 0));
  const ohne = mv.mietsachen.filter((x) => !mitBetrag.includes(x));
  return { mv: { ...mv, mietsachen: mitBetrag }, vermerke: ohne.map((x) => ({ art_code: x.art_code, bezeichnung: x.bezeichnung ?? null })) };
}
/* Die Sachen einer Eingabe, die es am Mietverhaeltnis vorher nicht gab:
   dieselbe Art mit derselben Nummer zuerst, sonst eine, bei der auf einer
   Seite die Nummer fehlt; bei `sonstiges` dieselbe Bezeichnung. Wie
   `schreibeMietsachen` in lib/server/stammdaten.ts (#1370). */
function neueSachenImMock(mv: Mietverhaeltniseingabe, alt: Mietverhaeltnis | undefined): NonNullable<Mietverhaeltniseingabe["mietsachen"]> {
  const gleich = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
  const vorher = [...(alt?.mietsachen ?? [])];
  const neu: NonNullable<Mietverhaeltniseingabe["mietsachen"]> = [];
  for (const s of mv.mietsachen ?? []) {
    const passt = (b: (typeof vorher)[number], genau: boolean) => b.art_code === s.art_code && (s.art_code === "sonstiges"
      ? gleich(b.bezeichnung, s.bezeichnung)
      : genau ? gleich(b.nummer, s.nummer) : !b.nummer || !s.nummer);
    let i = vorher.findIndex((b) => passt(b, true));
    if (i < 0) i = vorher.findIndex((b) => passt(b, false));
    if (i >= 0) vorher.splice(i, 1);
    else neu.push(s);
  }
  return neu;
}
/* Was der Vertrag im Nachbau ohne eigenen Betrag nennt, und seine
   Wohnungsnummer: die Variante "garage" traegt einen Keller Nr. 3 und die
   Nummer 12. Eine Quelle fuer Vorschlag und Uebernahme. */
function vermerkeDesMockvertrags(dateiname: string | null | undefined): Vorschlagsvermerk[] {
  return /garage/i.test(dateiname ?? "")
    ? [{ art_code: "keller", bezeichnung: null, anzahl: null, nummer: "3", herkunft: "marke", zeile: "[x] Keller Nr. 3" }]
    : [];
}
function wohnungsnummerDesMockvertrags(dateiname: string | null | undefined): string | null {
  return /garage/i.test(dateiname ?? "") ? "12" : null;
}

/* Der Erste des naechsten Monats - der Stichtag des Musterschreibens. */
function mockGiltAb(): string {
  const d = new Date();
  const m = d.getMonth() + 2;
  const jahr = d.getFullYear() + (m > 12 ? 1 : 0);
  return `${jahr}-${String(((m - 1) % 12) + 1).padStart(2, "0")}-01`;
}

function mitKennungen(mv: Mietverhaeltniseingabe, einheitId: string, vorher?: Map<string, string>, belegId: string | null = null): Mietverhaeltnis {
  /* Mit Kennung bleibt das Mietverhaeltnis dasselbe, wie am Server (ADR 0270). */
  const mvId = mv.id ?? neueKennung();
  const sortiert = <T extends { gueltig_ab: string }>(s: T[]) =>
    [...s].filter((x) => x.gueltig_ab !== "").sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1));
  const vz = sortiert(mv.vorauszahlungen);
  const pz = sortiert(mv.personenzahlen);
  /* Die Mietstufen wie die beiden anderen Reihen. Fehlen sie in der Eingabe,
     entsteht aus kaltmiete_cent eine Stufe ab Vertragsbeginn -- derselbe
     Notbehelf wie im Server, siehe Issue #44. */
  const km = sortiert(mv.kaltmieten ?? (
    mv.kaltmiete_cent ? [{ gueltig_ab: mv.beginn, betrag_cent: mv.kaltmiete_cent }] : []
  ));
  return {
    ...mv,
    /* Wie am Server (ADR 0142): steht eine Liste da, hat sie Vorrang, und
       `hauptmieter` wird mit dem ersten Eintrag der Rolle `hauptmieter`
       gefuellt - nicht schlicht mit dem ersten. Sonst stuende in der
       Uebersicht ein Mitmieter, wo der Server den Hauptmieter nennt
       (Issue #95). Ohne Liste bleibt es bei dem, was geschickt wurde. */
    hauptmieter: mv.mieter?.length
      ? (mv.mieter.find((p) => p.rolle === "hauptmieter") ?? mv.mieter[0])
      : mv.hauptmieter,
    id: mvId,
    einheit_id: einheitId,
    /* Wie am Server (Issue #387): das Blatt, aus dem es uebernommen wurde.
       Beim Speichern schickt die Seite das ganze Mietverhaeltnis zurueck, und
       die Kennung bleibt; der Mock vergibt dabei neue `id`s, der Server nicht. */
    beleg_id: (mv as { beleg_id?: string | null }).beleg_id ?? belegId,
    ende: mv.ende || null,
    kaltmieten: km.map((s, i) => ({
      ...s, id: neueKennung(), mietverhaeltnis_id: mvId,
      gueltig_bis: km[i + 1] ? tagDavor(km[i + 1].gueltig_ab) : null,
      erfasst_am: vorher?.get(`kaltmiete|${mv.beginn}|${s.gueltig_ab}`) ?? heuteIso(),
    })),
    vorauszahlungen: vz.map((s, i) => ({
      ...s, id: neueKennung(), mietverhaeltnis_id: mvId,
      gueltig_bis: vz[i + 1] ? tagDavor(vz[i + 1].gueltig_ab) : null,
      erfasst_am: vorher?.get(`vorauszahlung|${mv.beginn}|${s.gueltig_ab}`) ?? heuteIso(),
    })),
    personenzahlen: pz.map((s, i) => ({
      ...s, id: neueKennung(), mietverhaeltnis_id: mvId,
      gueltig_bis: pz[i + 1] ? tagDavor(pz[i + 1].gueltig_ab) : null,
    })),
  };
}

/* Das Abmelden im Nachbau: die Sitzung faellt, der Bestand bleibt - wie am
   Server, wo das Abmelden auch nichts loescht. */
export function mockSitzungVergessen(): void {
  const b = lade();
  if (b.sitzung) speichere({ ...b, sitzung: null });
}

/* Der Musterbestand (app/anbindung/musterbestand.ts, Lasse 2026-11-05): mit
   `?muster=neu` an einer beliebigen Adresse im Nachbau. Er ersetzt den
   Bestand im Browser: angemeldet, eingerichtet, fuenf Objekte ueber den
   Weg von `objektSpeichern`, die Dokumente mit genau ihrem Stand. Danach
   geht es zur Zentrale. Nur in der Stellung `mock`. */
/* Mit `?muster=hart` statt dessen der harte Bestand (musterbestand-hart.ts,
   Nico 2026-11-10): viele Dokumente und unordentliche Blaetter. */
export async function musterbestandAnlegen(welcher: "neu" | "hart" = "neu"): Promise<void> {
  speichere({ ...LEER, sitzung: MUSTER_SITZUNG, profil: MUSTER_PROFIL, abgeschlossen_am: new Date().toISOString() });
  const c = mockClient();
  const kennung = new Map<string, string>();
  const vorTagen = (n: number): string => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };
  const objekte = welcher === "hart" ? hartObjekte() : musterObjekte(vorTagen);
  for (const o of objekte) kennung.set(o.bezeichnung, (await c.objektSpeichern(null, o)).id);
  const b = lade();
  speichere({
    ...b,
    belege: (welcher === "hart" ? hartBelege(vorTagen) : musterBelege(vorTagen)).map(({ objekt, ...x }) => belegNormalisiert({ ...x, objekt_id: objekt ? kennung.get(objekt) ?? null : null })),
  });
}

if (
  typeof window !== "undefined"
  && (process.env.NEXT_PUBLIC_API_MODUS ?? "mock") === "mock"
  /* Ohne `location` (ein Test mit eigenem `window`) gibt es nichts zu laden. */
  && ["neu", "hart"].includes(new URLSearchParams(window.location?.search ?? "").get("muster") ?? "")
) {
  const welcher = new URLSearchParams(window.location.search).get("muster") === "hart" ? "hart" : "neu";
  window.history.replaceState(null, "", window.location.pathname);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  void musterbestandAnlegen(welcher).then(() => window.location.assign("/start"));
}

function verlangeSitzung(b: Bestand): Sitzung {
  if (!b.sitzung) {
    throw new ApiFehler("nicht_angemeldet", "Bitte zuerst ein Konto anlegen.");
  }
  return b.sitzung;
}

/* Die eine Einheit eines Objekts, oder null bei keiner oder mehreren
   (ADR 0496, #1646). Nachbau von `einzigeEinheitDes`. */
function einzigeEinheitImMock(belegId: string, imEntwurf: string | null, gewaehlt: string | null): string | null {
  const b = lade();
  const beleg = b.belege.find((x) => x.id === belegId);
  const haus = imEntwurf ?? beleg?.objekt_id ?? gewaehlt;
  const o = haus ? b.objekte.find((x) => x.id === haus) : undefined;
  return o && o.einheiten.length === 1 ? o.einheiten[0].id : null;
}

export function mockClient(): ApiClient {
  return {
    async kontoAnlegen(anfrage: KontoAnlegenAnfrage): Promise<Sitzung> {
      await warte();
      if (!anfrage.email.includes("@")) {
        throw new ApiFehler(
          "email_ungueltig",
          "Diese E-Mail-Adresse sieht nicht vollständig aus.",
          "email",
        );
      }
      if (anfrage.passwort.length < 10) {
        throw new ApiFehler(
          "passwort_zu_kurz",
          "Das Passwort braucht mindestens 10 Zeichen.",
          "passwort",
        );
      }
      if (!anfrage.agb_akzeptiert || !anfrage.datenschutz_akzeptiert) {
        throw new ApiFehler(
          "zustimmung_fehlt",
          "Beide Zustimmungen sind erforderlich.",
        );
      }

      const b = lade();
      const sitzung: Sitzung = {
        benutzer_id: neueKennung(),
        email: anfrage.email,
        token: `mock-token-${neueKennung()}`,
        gueltig_bis: new Date(Date.now() + 3_600_000).toISOString(),
      };
      speichere({ ...b, sitzung });
      return sitzung;
    },

    async anmelden(email: string, passwort: string): Promise<Sitzung> {
      await warte();
      if (!email || !passwort) {
        throw new ApiFehler(
          "zugangsdaten_fehlen",
          "E-Mail-Adresse und Passwort werden benötigt.",
        );
      }
      const b = lade();
      const sitzung: Sitzung = {
        benutzer_id: b.sitzung?.benutzer_id ?? neueKennung(),
        email,
        token: `mock-token-${neueKennung()}`,
        gueltig_bis: new Date(Date.now() + 3_600_000).toISOString(),
      };
      speichere({ ...b, sitzung });
      return sitzung;
    },

    /* Wie der Server (ADR 0452, #699): ohne Token aus dem Link 401, unter
       zehn Zeichen die Absage am Feld, sonst angemeldet. Der Nachbau kennt
       keine Adresse zum Link und nimmt die des Bestands. */
    async passwortSetzen(linkToken: string, passwort: string): Promise<Sitzung> {
      await warte();
      if (!linkToken) throw new ApiFehler("nicht_angemeldet", "Dieser Link gilt nicht mehr.");
      if (passwort.length < 10) {
        throw new ApiFehler("passwort_ungueltig", "Das Passwort ist zu kurz. Es braucht mindestens 10 Zeichen.", "passwort");
      }
      const b = lade();
      const sitzung: Sitzung = {
        benutzer_id: b.sitzung?.benutzer_id ?? neueKennung(),
        email: b.sitzung?.email ?? "nachbau@beispiel.de",
        token: `mock-token-${neueKennung()}`,
        gueltig_bis: new Date(Date.now() + 3_600_000).toISOString(),
      };
      speichere({ ...b, sitzung });
      return sitzung;
    },

    async uploadStandLaden(): Promise<Uploadstand> {
      await warte(80);
      return lade().upload;
    },

    async uploadOptInSetzen(ja: boolean): Promise<Uploadstand> {
      await warte(120);
      const b = lade();
      const upload = { ...b.upload, opt_in: ja };
      speichere({ ...b, upload });
      return upload;
    },

    async uploadBestaetigen(): Promise<Uploadstand> {
      await warte(150);
      const b = lade();
      const upload = { ...b.upload, bestaetigt_am: new Date().toISOString() };
      speichere({ ...b, upload });
      return upload;
    },

    async belegHochladen(
      datei: File,
      art?: Uploadart,
      objektId?: string,
      beiFortschritt?: (anteil: number | null) => void,
    ): Promise<BelegAngenommen> {
      const b = lade();
      verlangeSitzung(b);

      /* Eine gestoerte Ablage zum Ansehen (Issue #459): eine Datei mit
         "kaputt" im Namen scheitert beim ersten Versuch wie am 29.09. mit
         `ablage_gescheitert` und geht beim zweiten durch. */
      if (/kaputt/i.test(datei.name) && !SCHON_GESCHEITERT.has(datei.name)) {
        SCHON_GESCHEITERT.add(datei.name);
        await warte(300);
        throw new ApiFehler("ablage_gescheitert", "Die Ablage war nicht erreichbar (Verbindung abgewiesen).", "datei");
      }

      if (datei.size > HOECHSTGROESSE_BYTES) {
        throw new ApiFehler(
          "datei_zu_gross",
          `${datei.name} ist größer als 25 MB.`,
        );
      }
      if (
        datei.type &&
        !(ERLAUBTE_TYPEN as readonly string[]).includes(datei.type)
      ) {
        throw new ApiFehler(
          "typ_nicht_erlaubt",
          `${datei.name} hat ein Format, das nicht gelesen werden kann.`,
        );
      }
      /* Wie der Server seit ADR 0081: eine XML ist ein Rechnungsformat und
         kann kein Mietvertrag sein. Die Absage steht VOR dem Ablegen - es
         entsteht nichts. Nur diese eine Paarung; ein ZUGFeRD ist ein PDF und
         geht durch. Wortlaut und Feld wie in lib/server/belege.ts. */
      if (art === "mietvertrag" && (datei.type === "application/xml" || datei.type === "text/xml")) {
        throw new ApiFehler(
          "passt_nicht_zur_stufe",
          `${datei.name} ist eine XML-Datei. In diesem Schritt sind Mietverträge `
            + "erwartet, und ein Mietvertrag liegt nie als XML vor — dieses Format "
            + "tragen elektronische Rechnungen. Als Rechnung ist die Datei "
            + "willkommen, im Schritt Rechnungen.",
          "datei",
        );
      }

      /* Der Balken laeuft auch hier, sonst waere er im Mock nie zu sehen und
         eine Aenderung daran erst am Server aufgefallen. Die Schritte sind
         gleich lang - der Mock behauptet keine Leitung, er zeigt nur den
         Verlauf, den es am Server gibt: Anteile, dann einmal null fuer die
         Zeit, in der der Server ablegt. */
      for (const anteil of [0.2, 0.45, 0.7, 0.9, 1]) {
        await warte(90);
        beiFortschritt?.(anteil);
      }
      beiFortschritt?.(null);
      await warte(150);

      const entwurf: Beleg = belegNormalisiert({
        id: neueKennung(),
        original_dateiname: datei.name,
        groesse_bytes: datei.size,
        medientyp: datei.type || "application/octet-stream",
        status: "abgelegt",
        erstellt_am: new Date().toISOString(),
        objekt_id: objektId ?? null,
        /* Seit ADR 0074 an der Zeile, wie am Server. Die Listen des
           Uploadstands unten bleiben, bis der Stand eine Route hat. */
        erklaerte_art: art ?? null,
      });
      /* Im Mock merkt sich die Art der Einrichtungsstand und nicht der Beleg.
         Am Server ist es seit ADR 0074 andersherum: dort steht sie als
         `beleg.erklaerte_art` an der Zeile, und die Listen des Uploadstands
         sind daraus ableitbar. Solange es fuer den Uploadstand keine Route
         gibt (Issue #32), bleibt es hier beim Stand.

         Ohne Art (etwa beim Erfassen einer Rechnung von Hand) bleibt der Stand
         unveraendert. */
      /* Frisch gelesen und nicht `b` von oben: seit Issue #330 gehen bis zu
         drei Dateien zugleich hoch, und zwischen dem Lesen oben und dem
         Schreiben hier liegen die Wartezeiten des Balkens. Mit `b` schriebe
         jede Datei den Stand von vor ihren Geschwistern zurueck, und nur die
         letzte bliebe liegen. */
      const jetzt = lade();
      const upload = { ...jetzt.upload };
      if (art === "mietvertrag") {
        upload.mietvertraege = [...upload.mietvertraege, entwurf.id];
      } else if (art === "rechnung") {
        upload.rechnungen = [...upload.rechnungen, entwurf.id];
      } else if (art === "stammdaten") {
        upload.stammdaten = [...(upload.stammdaten ?? []), entwurf.id];
      } else if (art === "betriebskostenabrechnung" && objektId) {
        upload.abrechnungen = {
          ...upload.abrechnungen,
          [objektId]: [...(upload.abrechnungen[objektId] ?? []), entwurf.id],
        };
      }

      speichere({ ...jetzt, belege: [...jetzt.belege, entwurf], upload });
      /* Nur Kennung und Station, wie am Server seit ADR 0079: gelesen ist
         nichts, und was gelesen wird, kommt aus belegAuslesen. Dazu, wie am
         Server, ob dieselbe Datei schon vorliegt; seit ADR 0425 entfernt die
         Ablageflaeche dann die Kopie. Dieselbe Regel wie in der Liste. */
      const alsZeile = belege(lade()).find((x) => x.id === entwurf.id);
      return { beleg_id: entwurf.id, erklaerte_art: art ?? null, dieselbe_datei: alsZeile?.dieselbe_datei ?? null };
    },

    async belegeAuflisten(): Promise<Beleg[]> {
      await warte(80);
      const bestand = lade();
      const alle = belege(bestand);
      /* Der Doppelverdacht beim Laden, aus derselben Regel wie am Server
         (ADR 0365, vorher 0314; #841, #1100): nur Rechnungen mit Betrag, an
         jedem unbestaetigten, mit allen anderen. Ohne Fingerabdruecke;
         dieselbe Datei erkennt der Nachbau getrennt. */
      const verdacht = doppelverdachtJeDokument(alle
        .filter((x) => x.kostenbeleg && x.bruttobetrag_cent !== null)
        .map((x) => ({
          id: x.id, lieferant: x.lieferant, rechnungsnummer: x.rechnungsnummer, rechnungsdatum: x.rechnungsdatum,
          bruttobetragCent: x.bruttobetrag_cent ?? 0, objektId: x.objekt_id, erstelltAm: x.erstellt_am,
          bestaetigt: x.vom_nutzer_geprueft,
          /* Wie am Server: was dieselbe Datei ist, nennt `dieselbe_datei`
             und steht hier nicht noch einmal. */
          abdruecke: abdruckImMock(x) ? [abdruckImMock(x)!] : [],
        })));
      /* Das Kassenzeichen wie am Server nur beim Gebuehrenbescheid (ADR 0314);
         der Nachbau liest nichts und setzt ein festes. */
      return alle.map((x) => ({
        ...x, doppelverdacht: verdacht.get(x.id) ?? null, ...objektfrageImMock(bestand, x),
        kassenzeichen: x.geltende_art === "gebuehrenbescheid" ? "5.1234.567890.1" : null,
        /* Wie am Server (#799, #965): Summe der Zeilen und Rest bis zum
           Gesamtbetrag. Der Nachbau steht fuer den Server und darf zaehlen. */
        ...summeImMock(x),
        zahlungsfrage: zahlungsfrageImMock(bestand, x),
      }));
    },

    /* Der Mock liest nichts - hinter ihm steht kein Modell. Er tut, was der
       Server ausserdem tut: das Tor pruefen (ADR 0080) und den Status setzen.
       Herkunft "nur-eingeordnet" ist dafuer die ehrlichste Auskunft: erkannt,
       nichts weiter zu holen (ADR 0073). */
    async belegAuslesen(id: string): Promise<BelegGelesen> {
      await warte(400);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (beleg.erklaerte_art && !b.stufen.some((s) => s.stufe === beleg.erklaerte_art)) {
        throw new ApiFehler(
          "stufe_nicht_abgeschlossen",
          `Dieses Dokument liegt im Schritt "${beleg.erklaerte_art}", und der ist noch nicht abgeschickt. Gelesen wird erst danach.`,
        );
      }
      /* Der Mock "ordnet ein", ohne zu lesen: in der Station Mietvertraege
         wird ein Blatt ein Mietvertrag - jedes zweite eine Rechnung, damit der
         Widerspruchsfall des Pruefbildschirms erreichbar ist -, ein winziges
         Blatt ist unlesbar wie ein Platzhalter am Server. Sonst bleibt es bei
         "nur eingeordnet" ohne Art. */
      const inStation = b.belege.filter((x) => x.erklaerte_art === beleg.erklaerte_art);
      const stelle = inStation.findIndex((x) => x.id === id);
      /* Seit dem 2026-09-15 auch die Station Abrechnung: dort wird jedes
         Blatt eine eigene Abrechnung (ADR 0098), damit der Pruefschritt
         danach etwas zu zeigen hat. */
      const dokumentart: Dokumentart | null =
        (beleg.groesse_bytes ?? 0) < 200 ? "unlesbar"
        /* Ein Dateiname mit "anpassung" oder "erhoehung" wird eine
           Mietanpassung (ADR 0119) - der Mock liest nicht, er ordnet ein. */
        : /anpassung|erh(ö|oe)hung/i.test(beleg.original_dateiname ?? "") ? "mietanpassung"
        /* Ein Dateiname mit "messdienst" oder "heizkosten" wird das
           Abrechnungspaket eines Messdienstes, samt Beispielpaket (Issue #267). */
        : /messdienst|heizkosten/i.test(beleg.original_dateiname ?? "") ? "messdienstabrechnung"
        : beleg.erklaerte_art === "mietvertrag" ? (stelle % 2 === 1 ? "rechnung" : "mietvertrag")
        /* Der eine Kasten beim Anlegen eines Objekts (Station `stammdaten`,
           Issues #331 und #333): ein Dateiname mit "vertrag" wird ein
           Mietvertrag, damit der Pruefbildschirm dort etwas zu zeigen hat. */
        : beleg.erklaerte_art === "stammdaten" && /vertrag/i.test(beleg.original_dateiname ?? "") ? "mietvertrag"
        /* Und einer mit "rechnung" eine Rechnung, die nach dem letzten
           Vertrag ihrem Objekt zugeordnet wird (ADR 0481). */
        : beleg.erklaerte_art === "stammdaten" && /rechnung/i.test(beleg.original_dateiname ?? "") ? "rechnung"
        : beleg.erklaerte_art === "betriebskostenabrechnung" ? "eigene_abrechnung"
        /* Ohne Station, etwa ueber „Hochladen“ am Handy (#1578): ein
           Dateiname mit "vertrag" wird ein Mietvertrag, wie der Server ihn
           ohne Vorauswahl selbst einordnet (lib/beleg/weiche.ts). */
        : !beleg.erklaerte_art && /vertrag/i.test(beleg.original_dateiname ?? "") ? "mietvertrag"
        : null;
      const gelesen = dokumentart === "mietvertrag" || dokumentart === "eigene_abrechnung" || dokumentart === "mietanpassung" || dokumentart === "messdienstabrechnung";
      const paket = dokumentart === "messdienstabrechnung" ? beispielpaket() : null;
      /* Gespeichert wird "gelesen"; was der Vermieter sieht, leitet
         statusAusBestand() daraus ab - im Eingang oder Zuordnung pruefen, wie
         am Server, weil der Mock keinen Vorschlag liest. */
      /* ADR 0352 im Nachbau: der Mock liest keine Anschrift. Ein Dateiname mit
         "anderes-objekt", mit Objekt hochgeladen, gilt als sicher einem anderen
         Objekt zugehoerig; es ist das erste andere im Bestand. Nach dem Weg
         zurueck haengt er nicht noch einmal um, wie am Server. */
      const anderes = umhaengenImMock(b, (b.belege.find((x) => x.id === id) ?? beleg) as MockBeleg, dokumentart);
      speichere({
        ...b,
        belege: b.belege.map((x) => (x.id === id
          /* `kostenbeleg` nach der gelesenen Art, wie der Server ihn bei jedem
             Abruf ableitet (istKostenbeleg in lib/server/belege.ts): ein
             Mietvertrag ohne Station ist danach keine Rechnung mehr (#1578). */
          ? { ...x, status: "gelesen" as const, dokumentart, kostenbeleg: kostenbelegAusArt(dokumentart, x.erklaerte_art ?? null), paket, ...(anderes ? { objekt_id: anderes, objekt_umgehaengt_von: x.objekt_id } : {}) }
          : x)),
      });
      return {
        beleg_id: id,
        herkunft: gelesen ? "modell" : "nur-eingeordnet",
        dokumentart,
        erklaerte_art: beleg.erklaerte_art,
        /* Wie die Weiche am Server: in der Station Mietvertraege sind
           Mietvertrag und Mietanpassung erwartet, eine Rechnung widerspricht.
           Unlesbar widerspricht nie. */
        widerspruch: dokumentart === "rechnung",
        konfidenz: dokumentart === "mietvertrag" ? 0.83 : dokumentart === "eigene_abrechnung" ? 0.86 : null,
        vorschlag: null,
        befunde: [],
        vorschlag_objekt: null,
      };
    },

    /* Ein Beispielvertrag, der alle Lesezustaende zeigt, die der
       Pruefbildschirm kennt (ADR 0091): klar (Anschrift, Beginn, Kaution),
       schwach (Kaltmiete mit 0,48 - die Vorlage aus
       lib/beleg/__tests__/verankerung.test.ts), gelesen und nicht
       wiedergefunden (IBAN), nicht gefunden mit Begruendung (Wohnflaeche),
       nicht gelesen (Ende), und ohne Aussage (Anzahl Mieter). Dazu ein
       leichter Befund an der Kaution. Die Werte sind die aus
       lib/beleg/__tests__/mietvertrag.test.ts.

       Seit ADR 0092 traegt jedes Feld seine Fundstelle: Seite und Kasten auf
       dem Beispielblatt aus `vertragsblatt`, dazu die Sicherheit des ganzen
       Blockes. Die Kaesten stehen dort, wo BEISPIELBLATT die Zeile zeichnet -
       ein Rahmen, der neben seiner Zeile laege, waere ein falscher Mock. */
    /* --- Die Mietanpassung (ADR 0119, seit ADR 0226 ueber drei Zeichen) -----
       Der Mock liest kein Blatt; das Schreiben sagt immer dasselbe: an Maria
       Schulz, Musterstrasse 12a, um 60 EUR von 620,00 auf 680,00 EUR ab dem
       Ersten des naechsten Monats, Anlass Mieterhoehung - also mit
       Zustimmung. Varianten nach dem Dateinamen: "ohne-datum" nennt keinen
       Stichtag, "mark" nennt die Betraege in DM (dann fehlt der Betrag in
       Euro).

       Kandidaten wie am Server nur, wo der Empfaenger ein Mieter ist: der
       Nachname genau heisst Empfaenger genau, die Anschrift ist Strasse und
       Hausnummer. Vorausgewaehlt nur der eine mit allen drei Zeichen. */
    async anpassungsvorschlag(id: string): Promise<Anpassungsvorschlag> {
      await warte(200);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (beleg.dokumentart !== "mietanpassung") {
        throw new ApiFehler(
          "falsche_art",
          `Dieses Dokument ist ${beleg.dokumentart ? "als " + DOKUMENTART_TEXT[beleg.dokumentart] + " gelesen" : "noch nicht gelesen"}, keine Mietanpassung.`,
        );
      }
      const datei = (beleg.original_dateiname ?? "").toLowerCase();
      const ohneDatum = datei.includes("ohne-datum");
      const inMark = datei.includes("mark");
      const giltAb = ohneDatum ? null : mockGiltAb();
      const neu: Anpassungsbetraege = { kaltmiete_cent: inMark ? null : 68000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
      const alt: Anpassungsbetraege = { kaltmiete_cent: inMark ? null : 62000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
      const kandidaten: Anpassungskandidat[] = [];
      for (const o of b.objekte) {
        const anschrift = o.strasse.trim().toLowerCase().startsWith("musterstra") && o.hausnummer.trim().toLowerCase() === "12a";
        for (const e of o.einheiten) {
          for (const mv of e.mietverhaeltnisse) {
            const genau = mv.hauptmieter.nachname.trim().toLowerCase() === "schulz" && mv.hauptmieter.vorname.trim().toLowerCase() === "maria";
            const empfaenger = genau || mv.hauptmieter.nachname.trim().toLowerCase() === "schulz";
            const datum = mv.beginn <= heute();
            if (!(empfaenger && (anschrift || (genau && datum)))) continue;
            const zeichen = { anschrift, empfaenger, empfaenger_genau: genau, datum };
            const gespeichert = geltendeKaltmiete(mv, giltAb ?? heute());
            kandidaten.push({
              mietverhaeltnis_id: mv.id, einheit: e.bezeichnung, nachname: mv.hauptmieter.nachname, objekt_id: o.id,
              grund: anschrift && genau && datum ? "mieter_und_wohnung" : "mieter",
              zeichen,
              satz: anschrift && genau && datum
                ? "Anschrift, Empfänger und Datum passen zu diesem Mietverhältnis."
                : `${[anschrift ? "Anschrift" : null, empfaenger ? "Empfänger" : null, datum ? "Datum" : null].filter(Boolean).join(" und ")} passen${genau ? "" : "; der Name des Empfängers stimmt nur teilweise mit einem Mieter dieses Vertrags überein"}.`,
              aendert_nichts: false,
              gespeichert: { kaltmiete_cent: gespeichert, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
              abweichung: { kaltmiete_cent: gespeichert === null || alt.kaltmiete_cent === null ? null : alt.kaltmiete_cent - gespeichert, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
            });
          }
        }
      }
      const alleDrei = kandidaten.filter((k) => k.zeichen.anschrift && k.zeichen.empfaenger_genau && k.zeichen.datum);
      /* Wie am Server (ADR 0227, Issue #741): passt keines, die
         Mietverhaeltnisse des ersten Objekts zur Wahl von Hand. */
      const handObjekt = kandidaten.length === 0 ? b.objekte.find((o) => o.einheiten.some((e) => e.mietverhaeltnisse.length > 0)) ?? null : null;
      const vonHand = handObjekt === null ? null : {
        objekt_id: handObjekt.id,
        mietverhaeltnisse: handObjekt.einheiten.flatMap((e) => e.mietverhaeltnisse.map((mv) => ({
          mietverhaeltnis_id: mv.id, einheit: e.bezeichnung,
          mieter: [`${mv.hauptmieter.vorname} ${mv.hauptmieter.nachname}`.trim()],
          beginn: mv.beginn, ende: mv.ende,
          gespeichert: { kaltmiete_cent: geltendeKaltmiete(mv, giltAb ?? heute()), vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
        }))),
      };
      /* Wie am Server (Issue #741): passt keines, woran es scheitert. Der
         Mock nimmt das erste Mietverhaeltnis des Objekts zur Wahl als
         naechstliegendes; das Schreiben geht an Maria Schulz in der
         Musterstraße 12a. Das Objekt fuers Archivieren ist das erste, wie
         beim Anwenden ohne Mietverhaeltnis unten. */
      const naechstes = handObjekt?.einheiten.flatMap((e) => e.mietverhaeltnisse)[0] ?? null;
      const zeile = (o: { strasse: string; hausnummer: string; plz: string; ort: string }) =>
        [`${o.strasse} ${o.hausnummer}`.trim(), `${o.plz} ${o.ort}`.trim()].filter((t) => t !== "").join(", ");
      const gelesenZeile = zeile(MOCK_ANSCHRIFT);
      const mietverhaeltnisErkennung: Ohnekandidat["mietverhaeltnis"] = naechstes === null || handObjekt === null
        ? {
          antwort: "nicht_sicher", kandidat: null, kandidaten: [], abweichungen: [], bestaetigt: [], berichtigen: false, sonst: "anderes_waehlen",
          satz: `Kein Mietverhältnis liegt nah. Der Empfänger „Maria Schulz“ ist bei keinem Ihrer Mietverhältnisse Mieter, und die Anschrift „${gelesenZeile}“ ist bei keinem die des Mietverhältnisses.`,
        }
        : (() => {
          const mieter = `${naechstes.hauptmieter.vorname} ${naechstes.hauptmieter.nachname}`.trim();
          const anschriftPasst = handObjekt.strasse.trim().toLowerCase().startsWith("musterstra") && handObjekt.hausnummer.trim().toLowerCase() === "12a";
          const abweichungen: Ohnekandidat["mietverhaeltnis"]["abweichungen"] = [
            { feld: "empfaenger", gelesen: "Maria Schulz", bestand: mieter },
            ...(anschriftPasst ? [] : [{ feld: "anschrift" as const, gelesen: gelesenZeile, bestand: zeile(handObjekt) }]),
          ];
          return {
            antwort: "nicht_sicher" as const, kandidat: naechstes.id, kandidaten: [], abweichungen, berichtigen: false, sonst: "anderes_waehlen" as const,
            bestaetigt: [...(anschriftPasst ? ["anschrift" as const] : []), "datum" as const],
            satz: `Kein Mietverhältnis passt sicher. Am nächsten liegt das von ${mieter}: ${anschriftPasst ? "Anschrift und Datum passen" : "Datum passt"}; `
              + `der Empfänger „Maria Schulz“ ist dort nicht Mieter (eingetragen: ${mieter})`
              + (anschriftPasst ? "." : `; die Anschrift auf dem Schreiben ist „${gelesenZeile}“, die des Mietverhältnisses „${zeile(handObjekt)}“.`),
          };
        })();
      const archivObjekt = b.objekte[0] ?? null;
      const ohneKandidat: Ohnekandidat | null = kandidaten.length > 0 ? null : {
        gelesen: { empfaenger: ["Maria Schulz"], anschrift: { ...MOCK_ANSCHRIFT }, datum: heute() },
        mietverhaeltnis: mietverhaeltnisErkennung,
        objekt_id: archivObjekt?.id ?? null,
        objekt_erkennung: erkennungImMock(b),
        objekt_satz: archivObjekt ? null : `Die Anschrift auf dem Schreiben, „${gelesenZeile}“, passt zu keinem Ihrer Objekte.`,
      };
      return {
        von_hand: vonHand,
        ohne_kandidat: ohneKandidat,
        beleg_id: id, anlass: "mieterhoehung", gilt_ab: giltAb, schreiben_datum: heute(),
        neu, betrag_fehlt: inMark, alt_laut_blatt: alt, zustimmung: "offen", kandidaten,
        vorauswahl: alleDrei.length === 1 && giltAb !== null && !inMark ? alleDrei[0].mietverhaeltnis_id : null,
        befunde: inMark ? [{ feld: "kaltmiete_neu", gewicht: "leicht", art: "anpassung_waehrung_dm", text: "Die Beträge in diesem Schreiben stehen in Mark und werden nicht als Euro gelesen." }] : [],
        erhoehung_cent: inMark ? null : 6000,
        erhoehung_gerechnet_cent: null,
        nur_bestaetigung: false,
        stichtag_aus_schreiben: false,
        stichtag_satz: null,
      };
    },

    /* Wie `wendeAnpassungAn` am Server, soweit der Mock es braucht: das
       "gilt ab" aus den Angaben oder dem Schreiben - fehlt beides, 422 am Feld
       `gilt_ab` -, die Kaltmiete aus den Angaben oder 680,00 EUR, ohne Betrag
       `zustand_unmoeglich`. */
    async anpassungAnwenden(id: string, mietverhaeltnisId: string | null, angaben: Anpassungsangaben = {}): Promise<AnpassungAngewendet> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      /* In derselben Reihenfolge wie am Server (lib/server/mietanpassung.ts):
         erst, ob eine Mietanpassung daraus entstanden ist, dann, ob es ohne
         eine erledigt ist. */
      if ((b.mietanpassungen ?? []).some((a) => a.beleg_id === id)) throw absage("bereits_bestaetigt", "schreiben_schon_angewendet", {});
      if (beleg.vom_nutzer_geprueft) throw absage("bereits_bestaetigt", "schreiben_ohne_anpassung_erledigt", {});
      /* Ohne Mietverhaeltnis ablegen (ADR 0227): unter dem ersten Objekt, wie
         am Server unter dem, das zum Schreiben feststeht. */
      if (mietverhaeltnisId === null) {
        if (angaben.ohne_stufe !== true) throw new ApiFehler("rumpf_ungueltig", "Ohne Mietverhältnis geht nur das Ablegen ohne Mietstufe.", "mietverhaeltnis_id");
        const objekt = b.objekte[0] ?? null;
        if (!objekt) {
          /* Wie am Server seit #741: die gelesene Anschrift im Rumpf der Absage. */
          const meldung = `Die Anschrift auf dem Schreiben, „${MOCK_ANSCHRIFT.strasse} ${MOCK_ANSCHRIFT.hausnummer}, ${MOCK_ANSCHRIFT.plz} ${MOCK_ANSCHRIFT.ort}“, passt zu keinem Ihrer Objekte. Ordnen Sie es zuerst einem Objekt zu, dann lässt es sich archivieren.`;
          const rumpf: ArchivOhneObjekt = { code: "zustand_unmoeglich", meldung, kein_objekt: { anschrift: { ...MOCK_ANSCHRIFT }, objekt_erkennung: erkennungImMock(b) } };
          throw new ApiFehler("zustand_unmoeglich", meldung, undefined, undefined, rumpf);
        }
        speichere({ ...b, belege: b.belege.map((x) => (x.id === id ? { ...x, vom_nutzer_geprueft: true, objekt_id: objekt.id } : x)) });
        return { mietanpassung_id: null, beleg_id: id, objekt_id: objekt.id };
      }
      const datei = (beleg.original_dateiname ?? "").toLowerCase();
      const gilt_ab = angaben.gilt_ab ?? (datei.includes("ohne-datum") ? null : mockGiltAb());
      if (!gilt_ab || !/^\d{4}-\d{2}-\d{2}$/.test(gilt_ab)) {
        throw new ApiFehler("rumpf_ungueltig", "Das Schreiben nennt keinen Stichtag. Bitte geben Sie an, ab wann die neuen Beträge gelten.", "gilt_ab");
      }
      const betrag = "kaltmiete_neu_cent" in angaben ? angaben.kaltmiete_neu_cent ?? null : datei.includes("mark") ? null : 68000;
      if (betrag === null) throw new ApiFehler("zustand_unmoeglich", "Aus dem Schreiben ist kein Betrag in Euro gelesen. Bitte tragen Sie die neue Kaltmiete in Euro ein.");
      const stufeId = neueKennung();
      let alt: number | null = null;
      let gefunden = false;
      const objekte = b.objekte.map((o) => ({
        ...o,
        einheiten: o.einheiten.map((e) => ({
          ...e,
          mietverhaeltnisse: e.mietverhaeltnisse.map((mv) => {
            if (mv.id !== mietverhaeltnisId) return mv;
            gefunden = true;
            alt = geltendeKaltmiete(mv, gilt_ab);
            const stufe: Kaltmiete = { id: stufeId, mietverhaeltnis_id: mv.id, gueltig_ab: gilt_ab, betrag_cent: betrag, erfasst_am: new Date().toISOString(), gueltig_bis: null };
            return { ...mv, kaltmieten: [...(mv.kaltmieten ?? []), stufe], kaltmiete_cent: gilt_ab <= heute() ? betrag : mv.kaltmiete_cent };
          }),
        })),
      }));
      if (!gefunden) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "mietverhaeltnis" });
      const anpassung: MockAnpassung = {
        id: neueKennung(), beleg_id: id, mietverhaeltnis_id: mietverhaeltnisId, anlass: "mieterhoehung",
        gilt_ab, kaltmiete_alt_cent: alt, kaltmiete_neu_cent: betrag, zustimmung: "nicht_noetig", stufe_id: stufeId,
      };
      speichere({
        ...b, objekte,
        belege: b.belege.map((x) => (x.id === id ? { ...x, vom_nutzer_geprueft: true } : x)),
        mietanpassungen: [...(b.mietanpassungen ?? []), anpassung],
      });
      const objektId = objekte.find((o) => o.einheiten.some((e) => e.mietverhaeltnisse.some((mv) => mv.id === mietverhaeltnisId)))?.id;
      return { mietanpassung_id: anpassung.id, beleg_id: id, objekt_id: objektId, mietverhaeltnis_id: mietverhaeltnisId };
    },

    /* Wie `legeAnpassungAn` am Server (lib/server/mietanpassung.ts): die
       Anpassung ohne Schreiben, mit Stufen ab dem Stichtag. Was null bleibt,
       aendert sich nicht; die Vorauszahlung bekommt eine Stufe, sobald einer
       ihrer beiden Betraege neu ist, und der andere laeuft weiter. Die
       Zustimmung ist offen, wenn der Anlass sie braucht - nur die Erhoehung
       auf die Vergleichsmiete, wie `zustimmungsstand` im Kern. */
    async anpassungEintragen(objektId: string, eintrag: Anpassungseintrag): Promise<AnpassungAngewendet> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const o = b.objekte.find((x) => x.id === objektId);
      if (!o) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      const mvDa = o.einheiten.some((e) => e.mietverhaeltnisse.some((mv) => mv.id === eintrag.mietverhaeltnis_id));
      if (!mvDa) throw new ApiFehler("rumpf_ungueltig", "Dieses Mietverhältnis gehört nicht zu diesem Objekt.", "mietverhaeltnis_id");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eintrag.gilt_ab)) throw new ApiFehler("rumpf_ungueltig", "gilt_ab fehlt oder hat nicht die Form JJJJ-MM-TT.", "gilt_ab");
      if (eintrag.kaltmiete_neu_cent === null && eintrag.vorauszahlung_betriebskosten_neu_cent === null && eintrag.vorauszahlung_heizkosten_neu_cent === null) {
        throw new ApiFehler("rumpf_ungueltig", "Mindestens ein neuer Betrag ist erforderlich.");
      }
      if ((b.mietanpassungen ?? []).some((a) => a.mietverhaeltnis_id === eintrag.mietverhaeltnis_id && a.gilt_ab === eintrag.gilt_ab)) {
        throw new ApiFehler("rumpf_ungueltig", "Zu diesem Stichtag gibt es für dieses Mietverhältnis bereits eine geltende Anpassung.", "gilt_ab");
      }
      const stufeId = eintrag.kaltmiete_neu_cent === null ? null : neueKennung();
      let alt: number | null = null;
      const jetzt = new Date().toISOString();
      const objekte = b.objekte.map((ob) => (ob.id !== objektId ? ob : {
        ...ob,
        einheiten: ob.einheiten.map((e) => ({
          ...e,
          mietverhaeltnisse: e.mietverhaeltnisse.map((mv) => {
            if (mv.id !== eintrag.mietverhaeltnis_id) return mv;
            alt = geltendeKaltmiete(mv, eintrag.gilt_ab);
            let neu = mv;
            if (stufeId !== null) {
              const stufen = (mv.kaltmieten ?? []).filter((s) => s.gueltig_ab !== eintrag.gilt_ab);
              const stufe: Kaltmiete = { id: stufeId, mietverhaeltnis_id: mv.id, gueltig_ab: eintrag.gilt_ab, betrag_cent: eintrag.kaltmiete_neu_cent as number, erfasst_am: jetzt, gueltig_bis: null };
              const kaltmieten = [...stufen, stufe].sort((x, y) => (x.gueltig_ab < y.gueltig_ab ? -1 : 1));
              neu = { ...neu, kaltmieten, kaltmiete_cent: geltendeKaltmiete({ ...neu, kaltmieten }, heute()) ?? neu.kaltmiete_cent };
            }
            if (eintrag.vorauszahlung_betriebskosten_neu_cent !== null || eintrag.vorauszahlung_heizkosten_neu_cent !== null) {
              const bisher = [...neu.vorauszahlungen].filter((v) => v.gueltig_ab <= eintrag.gilt_ab).sort((x, y) => (x.gueltig_ab < y.gueltig_ab ? -1 : 1)).pop();
              const stufen = neu.vorauszahlungen.filter((v) => v.gueltig_ab !== eintrag.gilt_ab);
              const vz: Vorauszahlung = {
                id: neueKennung(), mietverhaeltnis_id: mv.id, gueltig_ab: eintrag.gilt_ab, gueltig_bis: null, erfasst_am: jetzt,
                betriebskosten_cent: eintrag.vorauszahlung_betriebskosten_neu_cent ?? bisher?.betriebskosten_cent ?? 0,
                heizkosten_cent: eintrag.vorauszahlung_heizkosten_neu_cent ?? bisher?.heizkosten_cent ?? 0,
              };
              neu = { ...neu, vorauszahlungen: [...stufen, vz].sort((x, y) => (x.gueltig_ab < y.gueltig_ab ? -1 : 1)) };
            }
            return neu;
          }),
        })),
      }));
      const anpassung: MockAnpassung = {
        id: neueKennung(), beleg_id: null, mietverhaeltnis_id: eintrag.mietverhaeltnis_id, anlass: eintrag.anlass,
        gilt_ab: eintrag.gilt_ab, kaltmiete_alt_cent: alt, kaltmiete_neu_cent: eintrag.kaltmiete_neu_cent,
        /* Die Zustimmung gilt als erteilt (ADR 0407), wie am Server. */
        zustimmung: "nicht_noetig", stufe_id: stufeId,
      };
      speichere({ ...b, objekte, mietanpassungen: [...(b.mietanpassungen ?? []), anpassung] });
      return { mietanpassung_id: anpassung.id };
    },

    /* ADR 0325: der Uebungsbestand kennt keine eigene Abrechnung mit einer
       Aenderung der Vorauszahlung. Die Liste ist leer, und Bestaetigen sagt,
       dass es nichts zu bestaetigen gibt, wie der Server bei einer
       Abrechnung ohne Aenderung. */
    async vorauszahlungsaenderungBestaetigen(id: string, eingabe: VorauszahlungsaenderungEingabe): Promise<VorauszahlungsaenderungEingetragen> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const v = aenderungImMock(b, beleg);
      if (!v) throw new ApiFehler("zustand_unmoeglich", "Diese Abrechnung spricht keine Änderung der Vorauszahlung aus.");
      if (v.stand === "eingetragen") throw new ApiFehler("bereits_bestaetigt", "Die Änderung der Vorauszahlung aus dieser Abrechnung ist schon eingetragen.");
      if (!v.waehlbar.includes(eingabe.mietverhaeltnis_id)) throw new ApiFehler("rumpf_ungueltig", "Dieses Mietverhältnis gibt es nicht.", "mietverhaeltnis_id");
      const gilt_ab = eingabe.gilt_ab ?? v.gilt_ab;
      if (!gilt_ab) throw new ApiFehler("rumpf_ungueltig", "Die Abrechnung nennt nicht, ab wann. Geben Sie den Tag an.", "gilt_ab");
      /* Nur der Vermerk, dass eine Anpassung aus diesem Beleg steht; die Stufe
         der Vorauszahlung baut der Nachbau nicht. */
      const anpassung: MockAnpassung = {
        id: neueKennung(), beleg_id: id, mietverhaeltnis_id: eingabe.mietverhaeltnis_id, anlass: "vorauszahlungsanpassung",
        gilt_ab, kaltmiete_alt_cent: null, kaltmiete_neu_cent: null, zustimmung: "nicht_noetig", stufe_id: null,
      };
      speichere({ ...b, mietanpassungen: [...(b.mietanpassungen ?? []), anpassung] });
      return { beleg_id: id, mietverhaeltnis_id: eingabe.mietverhaeltnis_id, mietanpassung_id: anpassung.id, gilt_ab };
    },

    async vorauszahlungsaenderungenLesen(): Promise<Vorauszahlungsaenderung[]> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      return belege(b)
        .map((x) => aenderungImMock(b, x))
        .filter((v): v is Vorauszahlungsaenderung => v !== null && (v.stand === "vorschlag" || v.stand === "aufgabe"));
    },

    async offeneZustimmungen(): Promise<OffeneZustimmung[]> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      return (b.mietanpassungen ?? []).filter((a) => a.zustimmung === "offen").map((a) => ({
        mietanpassung_id: a.id, mietverhaeltnis_id: a.mietverhaeltnis_id, gilt_ab: a.gilt_ab, anlass: a.anlass,
        kaltmiete_alt_cent: a.kaltmiete_alt_cent, kaltmiete_neu_cent: a.kaltmiete_neu_cent,
      }));
    },

    /* Der Nachbau fuehrt keine Liste bekannter Namen (#910, #945): leer, und
       Aendern, Entfernen und Zurueckholen sagen, dass es den Eintrag nicht gibt. */
    /* Dieselbe Trefferfunktion wie am Server (lib/suche.ts), ueber den
       Beispielbestand (#1610, Punkt 5). */
    async sucheLesen(q: string) {
      await warte(60);
      const objekte = lade().objekte;
      const einheiten = objekte.flatMap((o) => o.einheiten.map((e) => ({ ...e, objekt_id: o.id })));
      return suchtreffer(q, {
        objekte,
        einheiten,
        mietverhaeltnisse: einheiten.flatMap((e) => e.mietverhaeltnisse.map((m) => ({
          id: m.id,
          einheit_id: e.id,
          beginn: m.beginn,
          ende: m.ende,
          mieter: m.mieter ?? [m.hauptmieter],
        }))),
      }, heuteIso());
    },
    async bekannteNamenLesen() {
      await warte();
      return [];
    },
    async bekannterNameAendern(): Promise<never> {
      await warte();
      throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "name" });
    },
    async bekannterNameEntfernen(): Promise<void> {
      await warte();
      throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "name" });
    },
    async bekannterNameZurueckholen(): Promise<string[]> {
      await warte();
      throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "name" });
    },
    async hinweisBeantworten(id: string, eingabe: import("@/lib/vertrag").Hinweisantworteingabe): Promise<import("@/lib/vertrag").Hinweisbeantwortet> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      if (!belege(b).some((x) => x.id === id)) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const je = { ...(b.hinweisantworten?.[id] ?? {}) };
      const antwort = eingabe.antwort === null ? null : { antwort: eingabe.antwort, am: new Date().toISOString() };
      if (antwort) je[eingabe.schluessel] = antwort;
      else delete je[eingabe.schluessel];
      speichere({ ...b, hinweisantworten: { ...(b.hinweisantworten ?? {}), [id]: je } });
      return { ok: true, beleg_id: id, schluessel: eingabe.schluessel, antwort };
    },

    /* Der Nachbau kennt die Einstufung der Kostenarten nicht und stellt das
       Hindernis nie; die Bestaetigung wird nur quittiert. */
    /* Der Nachbau liest keine Messdienstabrechnung und stellt die Hinweise
       nie (#1066); die Antworten werden nur quittiert. */
    async dochUmlegen(positionId: string) {
      await warte();
      return { ok: true as const, id: positionId, beleg_id: "", doch_umlegen_am: new Date().toISOString() };
    },
    async dochUmlegenZuruecknehmen(positionId: string) {
      await warte();
      return { ok: true as const, id: positionId, beleg_id: "", doch_umlegen_am: null };
    },
    async nichtUmlegen(positionId: string) {
      await warte();
      return { ok: true as const, id: positionId, beleg_id: "", nicht_umlegen_am: new Date().toISOString() };
    },
    async nichtUmlegenZuruecknehmen(positionId: string) {
      await warte();
      return { ok: true as const, id: positionId, beleg_id: "", nicht_umlegen_am: null };
    },
    /* Im Nachbau ohne Vereinbarung am Mietverhaeltnis: die Antworten stehen
       nur in der Antwort (ADR 0482). */
    async umlageBeantworten(mietverhaeltnisId: string, antworten: { kostenart_code: string; umlegen: boolean }[]) {
      await warte();
      const jetzt = new Date().toISOString();
      return {
        ok: true as const, mietverhaeltnis_id: mietverhaeltnisId, umlagevereinbarung: null,
        kostenarten: antworten.map((a) => ({ kostenart_code: a.kostenart_code, quelle: "vermieter" as const, umlegen: a.umlegen, wortlaut: null, beantwortet_am: jetzt })),
      };
    },
    /* Im Nachbau ohne Nachrechnen: die Antwort gilt, der Ausgang ist der
       einfachste (ADR 0495, Punkt 4). */
    async vertragsfrageBeantworten(belegId: string, antwort: import("./typen").Vertragsfrageeingabe) {
      await warte();
      return {
        ok: true as const, beleg_id: belegId, kostenart_code: antwort.position.kostenart_code, mietverhaeltnis_ids: [], umlegen: antwort.umlegen,
        ausgang: antwort.umlegen
          ? { umlageschluessel: (antwort.position.umlageschluessel || "wohnflaeche") as import("@/lib/vertrag").Umlageschluessel, satz: "Laut Ihrer Antwort umgelegt." }
          : { umlageschluessel: "nicht_umlagefaehig" as const, satz: "Laut Ihrer Antwort nicht umgelegt." },
      };
    },
    /* Im Nachbau nur fuer diese Sitzung gemerkt, ohne Antworten. */
    async umlagevereinbarungLesen(mietverhaeltnisId: string) {
      await warte();
      return { ok: true as const, mietverhaeltnis_id: mietverhaeltnisId, umlagevereinbarung: umlagevereinbarungen.get(mietverhaeltnisId) ?? null, kostenarten: [] };
    },
    async umlagevereinbarungSetzen(mietverhaeltnisId: string, umlagevereinbarung: import("@/lib/vertrag").Umlagestand["umlagevereinbarung"]) {
      await warte();
      umlagevereinbarungen.set(mietverhaeltnisId, umlagevereinbarung);
      return { ok: true as const, mietverhaeltnis_id: mietverhaeltnisId, umlagevereinbarung, kostenarten: [] };
    },
    async umlageBestaetigen(positionId: string): Promise<Umlagebestaetigt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = b.belege.find((x) => (x.positionen ?? []).some((p) => p.id === positionId));
      if (!beleg) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "position" });
      return { id: positionId, beleg_id: beleg.id, umlage_bestaetigt_am: new Date().toISOString() };
    },

    /* Wie personenzahlNachtragen am Server (ADR 0288), vereinfacht: eine
       Stufe ab `ab`, bis zum Tag vor der naechsten. Ein Tag, fuer den schon
       eine Zahl gilt, wird abgewiesen, am Feld `ab`. */
    async personenzahlNachtragen(mietverhaeltnisId: string, eingabe: Personenzahlnachtrag): Promise<PersonenzahlNachgetragen> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const mv = b.objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse)).find((m) => m.id === mietverhaeltnisId);
      if (!mv) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "mietverhaeltnis" });
      const stufen = mv.personenzahlen ?? [];
      if (stufen.some((p) => p.gueltig_ab <= eingabe.ab && (p.gueltig_bis === null || eingabe.ab <= p.gueltig_bis))) {
        throw new ApiFehler("rumpf_ungueltig", "Für diesen Tag ist schon eine Personenzahl eingetragen.", "ab");
      }
      const naechste = stufen.map((p) => p.gueltig_ab).filter((t) => t > eingabe.ab).sort()[0] ?? null;
      const bis = naechste === null ? null : new Date(Date.parse(`${naechste}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
      const stufe = { id: neueKennung(), mietverhaeltnis_id: mv.id, gueltig_ab: eingabe.ab, gueltig_bis: bis, personen_hundertstel: eingabe.personen_hundertstel };
      speichere({
        ...b,
        objekte: b.objekte.map((o) => ({
          ...o,
          einheiten: o.einheiten.map((e) => ({
            ...e,
            mietverhaeltnisse: e.mietverhaeltnisse.map((m) => (m.id === mv.id ? { ...m, personenzahlen: [...stufen, stufe] } : m)),
          })),
        })),
      });
      return { mietverhaeltnis_id: mv.id, gueltig_ab: eingabe.ab, gueltig_bis: bis, personen_hundertstel: eingabe.personen_hundertstel };
    },

    /* Wie auszugNachtragen am Server (ADR 0336), vereinfacht: der Tag liegt
       zwischen Beginn und dem bisherigen Ende und wird das Ende. Die Stufen
       bleiben, wie sie sind. */
    /* Wie eigentuemergemeinschaftSetzen am Server (ADR 0337): setzt nur
       diese Angabe. */
    async eigentuemergemeinschaftSetzen(objektId: string, eingabe: Eigentuemergemeinschaftseingabe): Promise<EigentuemergemeinschaftGesetzt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      /* Wie lib/server/eigentuemergemeinschaft.ts: `fehler()` ohne Kennung. */
      if (!b.objekte.some((o) => o.id === objektId)) {
        throw new ApiFehler("objekt_nicht_gefunden", "Zu diesem Objekt gibt es nichts.", undefined, undefined,
          { ok: false, code: "objekt_nicht_gefunden", meldung: "Zu diesem Objekt gibt es nichts." });
      }
      speichere({ ...b, objekte: b.objekte.map((o) => (o.id === objektId ? { ...o, ist_weg: eingabe.ist_weg } : o)) });
      return { ok: true, objekt_id: objektId, ist_weg: eingabe.ist_weg };
    },

    /* Wie abrechnungsprinzipSetzen am Server (ADR 0353): nur die beiden
       Antworten, und gesetzt wird nur diese Angabe. */
    async abrechnungsprinzipSetzen(objektId: string, eingabe: Abrechnungsprinzipeingabe): Promise<AbrechnungsprinzipGesetzt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      if (eingabe.abrechnungsprinzip !== "abfluss" && eingabe.abrechnungsprinzip !== "leistung") {
        throw absage("rumpf_ungueltig", "angabe_fehlt", { angabe: "abrechnungsprinzip" }, "abrechnungsprinzip");
      }
      /* Wie lib/server/abrechnungsprinzip.ts: `absage()` mit Kennung. */
      if (!b.objekte.some((o) => o.id === objektId)) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      speichere({ ...b, objekte: b.objekte.map((o) => (o.id === objektId ? { ...o, abrechnungsprinzip: eingabe.abrechnungsprinzip } : o)) });
      return { ok: true, objekt_id: objektId, abrechnungsprinzip: eingabe.abrechnungsprinzip };
    },

    async auszugNachtragen(mietverhaeltnisId: string, eingabe: Auszugnachtrag): Promise<AuszugNachgetragen> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const mv = b.objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse)).find((m) => m.id === mietverhaeltnisId);
      if (!mv) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "mietverhaeltnis" });
      if (eingabe.auszug < mv.beginn || (mv.ende !== null && eingabe.auszug > mv.ende)) {
        throw new ApiFehler("rumpf_ungueltig", "Der Auszug liegt nicht in der Mietzeit.", "auszug");
      }
      speichere({
        ...b,
        objekte: b.objekte.map((o) => ({
          ...o,
          einheiten: o.einheiten.map((e) => ({
            ...e,
            mietverhaeltnisse: e.mietverhaeltnisse.map((m) => (m.id === mv.id ? { ...m, ende: eingabe.auszug, ende_vorlaeufig: false } : m)),
          })),
        })),
      });
      return { ok: true, mietverhaeltnis_id: mv.id, ende: eingabe.auszug };
    },

    /* Die Buendel der Abrechnung (ADR 0374, #976) baut der Nachbau nicht:
       seine Pruefung schickt kein `gebuendelt`, also fragt keine Seite hier
       danach. Kommt doch ein Aufruf, sagt er es, statt still nichts zu tun. */
    async zahlungsmonateSetzen(): Promise<BelegzahlungenGesetzt> {
      await warte();
      throw new ApiFehler("nicht_nachgebaut", "Im Übungsbetrieb lassen sich die Monate nur an der Rechnung selbst eintragen.");
    },
    async schluesselJeKostenartSetzen(): Promise<SchluesselJeKostenartGesetzt> {
      await warte();
      throw new ApiFehler("nicht_nachgebaut", "Im Übungsbetrieb lässt sich der Schlüssel nur an der Rechnung selbst wählen.");
    },
    /* Wie `flaechenUndAnteileSetzen` am Server (ADR 0374, #976), ganz oder
       gar nicht: erst jede Antwort pruefen, dann schreiben. Eine geaenderte
       Flaeche stammt danach von Hand. */
    async flaechenUndAnteileSetzen(objektId: string, eingabe: FlaechenUndAnteile): Promise<FlaechenUndAnteileGesetzt> {
      await warte(60);
      const b = lade();
      verlangeSitzung(b);
      const objekt = b.objekte.find((o) => o.id === objektId);
      if (!objekt) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      for (const a of eingabe.antworten) {
        if (!objekt.einheiten.some((e) => e.id === a.einheit_id)) throw new ApiFehler("ungueltig", "Diese Einheit gehört nicht zu dem Objekt.");
        if (a.wohnflaeche_m2 === undefined && a.miteigentumsanteil === undefined) throw new ApiFehler("ungueltig", "Es fehlt eine Zahl.");
        if (a.wohnflaeche_m2 !== undefined && !(a.wohnflaeche_m2 > 0)) throw new ApiFehler("ungueltig", "Die Wohnfläche muss größer als null sein.");
        if (a.miteigentumsanteil !== undefined && !(a.miteigentumsanteil >= 0)) throw new ApiFehler("ungueltig", "Der Miteigentumsanteil darf nicht negativ sein.");
      }
      const je = new Map(eingabe.antworten.map((a) => [a.einheit_id, a]));
      const einheiten = objekt.einheiten.map((e) => {
        const a = je.get(e.id);
        if (!a) return e;
        const neueFlaeche = a.wohnflaeche_m2 !== undefined && a.wohnflaeche_m2 !== e.wohnflaeche_m2;
        return {
          ...e,
          ...(a.wohnflaeche_m2 !== undefined ? { wohnflaeche_m2: a.wohnflaeche_m2 } : {}),
          ...(a.miteigentumsanteil !== undefined ? { miteigentumsanteil: a.miteigentumsanteil } : {}),
          ...(neueFlaeche ? { wohnflaeche_herkunft: "hand" as const, wohnflaeche_aus: null } : {}),
        };
      });
      speichere({ ...b, objekte: b.objekte.map((o) => (o.id === objektId ? { ...o, einheiten } : o)) });
      return {
        ok: true,
        einheiten: einheiten.filter((e) => je.has(e.id)).map((e) => ({
          einheit_id: e.id,
          wohnflaeche_m2: e.wohnflaeche_m2 ?? null,
          miteigentumsanteil: e.miteigentumsanteil ?? null,
          wohnflaeche_herkunft: e.wohnflaeche_herkunft ?? null,
        })),
      };
    },
    /* Die Flaechenabweichung (ADR 0385, #1163) fuehrt der Nachbau nicht: seine
       Pruefung schickt keinen Hinweis `wohnflaeche_weicht_ab`. */
    async flaechenabweichungenBeantworten(): Promise<FlaechenabweichungenBeantwortet> {
      await warte();
      throw new ApiFehler("nicht_nachgebaut", "Im Übungsbetrieb lässt sich die Wohnfläche nur an der Einheit ändern.");
    },
    async vorauszahlungenEintragen(): Promise<VorauszahlungenEingetragen> {
      await warte();
      throw new ApiFehler("nicht_nachgebaut", "Im Übungsbetrieb lässt sich die Vorauszahlung nur am Mietverhältnis eintragen.");
    },

    /* Wie `personenzahlenBestaetigen` in lib/server/personenzahl.ts, mit
       derselben reinen Regel `planeBestaetigung` (ADR 0338, Nachpruefung
       #915): je Antwort ein Plan, dann kuerzen, anlegen, aendern und
       bestaetigen. `bestaetigt_bis` steht an der Stufe; ohne es fragte der
       Nachbau nach jeder Antwort von vorn. */
    async personenzahlenBestaetigen(objektId: string, eingabe: Personenbestaetigungseingabe): Promise<Personenbestaetigt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const objekt = b.objekte.find((o) => o.id === objektId);
      if (!objekt) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      if (eingabe.antworten.length === 0) throw new ApiFehler("rumpf_ungueltig", "antworten ist eine Liste mit mindestens einer Antwort.", "antworten");
      const ids = new Set(eingabe.antworten.map((x) => x.mietverhaeltnis_id));
      if (ids.size !== eingabe.antworten.length) throw new ApiFehler("rumpf_ungueltig", "Jedes Mietverhältnis hat höchstens eine Antwort.", "antworten");
      const mvs = objekt.einheiten.flatMap((e) => e.mietverhaeltnisse);
      const z = { von: eingabe.von, bis: eingabe.bis };
      const plaene = new Map<string, Exclude<ReturnType<typeof planeBestaetigung>, { grund: unknown }>>();
      for (const x of eingabe.antworten) {
        const mv = mvs.find((m) => m.id === x.mietverhaeltnis_id);
        if (!mv) throw new ApiFehler("position_nicht_gefunden", "Ein Mietverhältnis gehört nicht zu diesem Objekt.", "antworten");
        const plan = planeBestaetigung(mv.personenzahlen as GespeicherteStufe[], mv, z, { personen_hundertstel: x.personen_hundertstel, ab: x.ab ?? null });
        if ("grund" in plan) {
          throw new ApiFehler("rumpf_ungueltig", plan.grund === "ausserhalb"
            ? "Der Tag liegt nicht in der Mietzeit dieses Zeitraums."
            : "Nach diesem Tag ist im Zeitraum schon eine andere Personenzahl eingetragen.", "antworten");
        }
        plaene.set(mv.id, plan);
      }
      speichere({
        ...b,
        objekte: b.objekte.map((o) => (o.id !== objektId ? o : {
          ...o,
          einheiten: o.einheiten.map((e) => ({
            ...e,
            mietverhaeltnisse: e.mietverhaeltnisse.map((m) => {
              const plan = plaene.get(m.id);
              if (!plan) return m;
              const bestaetigt = new Map(plan.bestaetigen.map((x) => [x.id, x.bestaetigt_bis]));
              const stufen: MockStufe[] = (m.personenzahlen as MockStufe[]).map((st) => {
                let neu: MockStufe = st;
                const { kuerzen, aendern } = plan;
                if (kuerzen && kuerzen.id === st.id) neu = { ...neu, gueltig_bis: kuerzen.gueltig_bis };
                if (aendern && aendern.id === st.id) neu = { ...neu, personen_hundertstel: aendern.personen_hundertstel, bestaetigt_bis: aendern.bestaetigt_bis, aus_beleg_id: null };
                if (bestaetigt.has(st.id)) neu = { ...neu, bestaetigt_bis: bestaetigt.get(st.id) };
                return neu;
              });
              if (plan.anlegen) stufen.push({ id: neueKennung(), mietverhaeltnis_id: m.id, ...plan.anlegen });
              return { ...m, personenzahlen: stufen };
            }),
          })),
        })),
      });
      return { ok: true, bestaetigt: [...plaene.keys()] };
    },

    /* Der Nachbau liest nicht im Hintergrund; gelesen wird dort wie bisher
       Blatt fuer Blatt aus dem Browser (components/lesevorgang.tsx). Hier nur
       der Stand, wie er sich aus den Belegen ergibt. */
    async uploadLesestand(): Promise<Uploadlesestand> {
      await warte(60);
      const b = lade();
      verlangeSitzung(b);
      const alle = belege(b);
      const stufen = [...new Set(alle.map((x) => x.erklaerte_art).filter((x): x is Uploadart => x !== null))];
      return {
        stationen: stufen.map((stufe) => {
          const hier = alle.filter((x) => x.erklaerte_art === stufe);
          const offen = hier.filter((x) => x.status === "abgelegt");
          /* Was nicht lesbar ist, mit Namen fuer das Ergebnis am Ende
             (ADR 0420, #1321). Einen Ausfall des Lesedienstes kennt der
             Nachbau nicht. */
          const nicht = hier.filter((x) => x.status !== "abgelegt" && (x.status === "nicht_lesbar" || x.lesefehler));
          return {
            stufe, insgesamt: hier.length, gelesen: hier.length - offen.length - nicht.length, gescheitert: 0, offen: offen.length,
            wird_gelesen: 0, nicht_lesbar: nicht.map((x) => x.id), offene_blaetter: offen.map((x) => ({ beleg_id: x.id, zustand: "ungelesen" as const, naechster_versuch: null })),
            nicht_lesbar_dokumente: nicht.map((x) => ({ beleg_id: x.id, name: x.name, ausfall: false })), ausgefallen: [],
            zusammengefuegt: offen.length === 0, nachzulesen: [], noch_nachzulesen: 0, nicht_nachgelesen: 0, zu_gross: false, fertig: offen.length === 0,
            /* ADR 0326: der Nachbau misst keine Zeiten, also immer "wird geschaetzt". */
            zustand: offen.length === 0 ? ("bereit" as const) : ("lesen" as const), restzeit: null,
          };
        }),
      };
    },

    async rueckfragen(id: string): Promise<Dokumentrueckfragen> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      return { beleg_id: id, art: geltendeArt(beleg) ?? "", stand: rueckfragenImMock(b, beleg) };
    },

    /* Wie am Server: nur auf eine Frage, die gerade gestellt wird. Nach der
       letzten Antwort auf eine eigene Abrechnung ist sie uebernommen,
       ungeprueft (ADR 0206). */
    async rueckfrageBeantworten(id: string, eingabe: Rueckfrageeingabe): Promise<Rueckfragebeantwortet> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const frage = rueckfragenImMock(b, beleg)?.rueckfragen.find((f) => f.schluessel === eingabe.schluessel);
      if (!frage) throw absage("zustand_unmoeglich", "frage_erledigt", {});
      if (eingabe.antwort !== null && !frage.antworten.includes(eingabe.antwort)) {
        throw new ApiFehler("rumpf_ungueltig", "Diese Antwort passt nicht zu dieser Frage.");
      }
      const wert = eingabe.wert?.trim() || null;
      if (eingabe.antwort === "anders" && wert === null) throw new ApiFehler("rumpf_ungueltig", "Zu dieser Antwort gehört ein Wert.");
      /* Wie `antwortmangel` am Server (ADR 0351). */
      if (frage.art === "rueckfrage_wohnung" && eingabe.antwort === "andere" && !(frage.wohnungen ?? []).some((w) => w.einheit_id === wert)) {
        throw new ApiFehler("rumpf_ungueltig", "Wählen Sie eine der angebotenen Einheiten.");
      }
      const je = { ...(b.hinweisantworten?.[id] ?? {}) };
      const antwort = eingabe.antwort === null ? null : { antwort: eingabe.antwort, wert, am: new Date().toISOString() };
      /* `ganzes_haus` steht als Angabe am Kopf, nicht an der Frage (ADR 0507, Punkt 4). */
      if (eingabe.antwort === "ganzes_haus") je[GANZES_HAUS_SCHLUESSEL] = { antwort: "ja", am: new Date().toISOString() };
      else if (antwort) je[eingabe.schluessel] = antwort;
      else delete je[eingabe.schluessel];
      let neu: Bestand = { ...b, hinweisantworten: { ...(b.hinweisantworten ?? {}), [id]: je } };
      let stand = rueckfragenImMock(neu, beleg);
      let eigene: Rueckfragebeantwortet["eigene_abrechnung"] = null;
      if (geltendeArt(beleg) === "eigene_abrechnung" && stand?.weg === "ohne_pruefseite") {
        neu = { ...neu, belege: neu.belege.map((x) => (x.id === id ? { ...x, vom_nutzer_geprueft: false, uebernahme: "ungeprueft" as const } : x)) };
        eigene = { beleg_id: id, uebernahme: "ungeprueft", karte_gruende: [], zusammenfassung: null };
        stand = null;
      }
      /* Wie am Server (ADR 0419, #1318): die Fassung waechst mit jedem
         Schreiben; mit `ohne_stand` nur gespeichert, ohne den Stand. */
      const fassung = (b.antwortfassung?.[id] ?? 0) + 1;
      neu = { ...neu, antwortfassung: { ...(b.antwortfassung ?? {}), [id]: fassung } };
      speichere(neu);
      const ohneStand = eingabe.ohne_stand === true && frage.art !== "rueckfrage_frueher" && geltendeArt(beleg) !== "eigene_abrechnung";
      return { beleg_id: id, schluessel: eingabe.schluessel, art: frage.art, feld: frage.feld, antwort, rueckfragen: ohneStand ? null : stand, eigene_abrechnung: eigene, fassung };
    },

    async ganzesHausSetzen(id: string, eingabe: Ganzeshauseingabe): Promise<Ganzeshausgesetzt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const je = { ...(b.hinweisantworten?.[id] ?? {}) };
      const antwort = eingabe.ganzes_haus === null ? null : eingabe.ganzes_haus ? "ja" as const : "nein" as const;
      if (antwort) je[GANZES_HAUS_SCHLUESSEL] = { antwort, am: new Date().toISOString() };
      else delete je[GANZES_HAUS_SCHLUESSEL];
      const fassung = (b.antwortfassung?.[id] ?? 0) + 1;
      const neu: Bestand = { ...b, hinweisantworten: { ...(b.hinweisantworten ?? {}), [id]: je }, antwortfassung: { ...(b.antwortfassung ?? {}), [id]: fassung } };
      speichere(neu);
      return { beleg_id: id, schluessel: GANZES_HAUS_SCHLUESSEL, antwort, ganzes_haus: ganzesHausImMock(neu, beleg), rueckfragen: rueckfragenImMock(neu, beleg), fassung };
    },

    async offeneRueckfragen(): Promise<OffeneRueckfragen> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const dokumente = belege(b).flatMap((x) => {
        const art = geltendeArt(x);
        const stand = art === "mietvertrag" || art === "eigene_abrechnung" ? rueckfragenImMock(b, x) : null;
        return stand && art && stand.weg !== "ohne_pruefseite" ? [{ beleg_id: x.id, art: art as "mietvertrag" | "eigene_abrechnung", stand }] : [];
      });
      return { dokumente };
    },

    /* Nachbau von `ladeOffenePunkte` (ADR 0273), vereinfacht: immer das
       zuletzt abgelaufene Wirtschaftsjahr, und nur die Hindernisse, die sich
       ohne Rechnung pruefen lassen. Die Personenzahl fehlt hier, sobald keine
       eingetragen ist; der Server meldet sie nur, wo nach Personen verteilt
       wird. */
    /* Der Nachbau vermerkt nichts: es gibt kein Protokoll, das jemand liest. */
    /* `beimSchliessen` aendert hier nichts: es gibt keine Anfrage, die das
       Schliessen ueberleben muesste. */
    async einrichtungVermerken(vermerk: Einrichtungsvermerk, optionen?: { beimSchliessen?: boolean }): Promise<void> {
      void vermerk;
      void optionen;
    },

    /* Der Nachbau legt kein Feedback ab: im Browser erreichte es niemanden
       (#1429, „Nicht über den Mock“). In der Stellung gemischt geht der
       Aufruf an den Server (ANGEBUNDEN). */
    async feedbackSenden(eingabe: import("@/lib/vertrag").Feedbackeingang): Promise<import("@/lib/vertrag").FeedbackAngenommen> {
      void eingabe;
      await warte(120);
      return { ok: true };
    },

    /* Der Nachbau legt keine Spur ab: im Browser erreichte sie niemanden
       (#1428, „Nicht über den Mock“). In der Stellung gemischt geht der
       Aufruf an den Server (ANGEBUNDEN). */
    async klickspurSenden(paket: import("@/lib/vertrag").Klickpaket, optionen?: { beimSchliessen?: boolean }): Promise<import("@/lib/vertrag").KlickpaketAngenommen> {
      void optionen;
      return { ok: true, angenommen: paket.ereignisse.length };
    },

    async offenePunkteLesen(): Promise<OffenePunkteJeObjekt[]> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const heute = new Date().toISOString().slice(0, 10);
      return b.objekte.map((o) => {
        const jahr = jahrFuer(o, heute) - 1;
        const hindernisse: OffenePunkteJeObjekt["hindernisse"] = [];
        if (o.einheiten.length === 0) hindernisse.push({ art: "keine_wohnung" });
        if (o.einheiten.some((e) => e.wird_vermietet && e.mietverhaeltnisse.length === 0)) hindernisse.push({ art: "kein_mietverhaeltnis" });
        if (o.abrechnungsprinzip === null) hindernisse.push({ art: "abrechnungsprinzip_offen" });
        for (const mv of o.einheiten.flatMap((e) => e.mietverhaeltnisse)) {
          if (mv.vorauszahlungen.length === 0) hindernisse.push({ art: "keine_vorauszahlung", mietverhaeltnis: mv.id });
          if (mv.personenzahlen.length === 0) {
            hindernisse.push({ art: "keine_personenzahl", mietverhaeltnis: mv.id, ab: mv.beginn, folgende_personen_hundertstel: null });
          }
        }
        for (const x of belege(b)) {
          if (x.kostenbeleg && x.objekt_id === o.id && !x.vom_nutzer_geprueft) {
            hindernisse.push({ art: "beleg_ungeprueft", beleg: x.id, lieferant: x.lieferant || null });
          }
        }
        return { objekt_id: o.id, jahr, zeitraum: abrechnungszeitraum(o, jahr), laufend: false, hindernisse };
      });
    },

    async zustimmungBeantworten(id: string, antwort: Zustimmungsantwort): Promise<ZustimmungBeantwortet> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const a = (b.mietanpassungen ?? []).find((x) => x.id === id);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "mietanpassung" });
      if (a.zustimmung !== "offen") throw new ApiFehler("bereits_beantwortet", "Diese Frage ist schon beantwortet.");
      const stand: Zustimmungsstand = antwort.zugestimmt ? "erteilt" : "verweigert";
      /* Beim Nein: eine andere Zahl setzt die Stufe darauf, null nimmt sie
         weg - die vorige laeuft weiter. Zurueckgenommen wird nur die
         Kaltmiete (ADR 0119). */
      const objekte = b.objekte.map((o) => ({
        ...o,
        einheiten: o.einheiten.map((e) => ({
          ...e,
          mietverhaeltnisse: e.mietverhaeltnisse.map((mv) => {
            if (mv.id !== a.mietverhaeltnis_id || antwort.zugestimmt) return mv;
            const stufen = (mv.kaltmieten ?? []);
            const neuStufen = antwort.stattdessen_kaltmiete_cent === null
              ? stufen.filter((s) => s.id !== a.stufe_id)
              : stufen.map((s) => (s.id === a.stufe_id ? { ...s, betrag_cent: antwort.stattdessen_kaltmiete_cent as number } : s));
            const geltend = geltendeKaltmiete({ ...mv, kaltmieten: neuStufen }, heute());
            return { ...mv, kaltmieten: neuStufen, kaltmiete_cent: geltend ?? mv.kaltmiete_cent };
          }),
        })),
      }));
      speichere({
        ...b, objekte,
        mietanpassungen: (b.mietanpassungen ?? []).map((x) => (x.id === id ? { ...x, zustimmung: stand, kaltmiete_neu_cent: !antwort.zugestimmt && antwort.stattdessen_kaltmiete_cent !== null ? antwort.stattdessen_kaltmiete_cent : x.kaltmiete_neu_cent } : x)),
      });
      return { zustimmung: stand };
    },

    /* Wie `ordneVertraege` am Server (ADR 0235), vereinfacht: ein Haus je
       gelesener Anschrift (oder dem passenden im Bestand), eine Wohnung je
       Haus, der neueste Vertrag zuerst. Die Mehrheit spricht fuer die
       Variante "lesefehler", wenn mindestens zwei andere Dokumente desselben
       Hauses richtig lesen und das Haus nicht im Bestand ist. */
    async vertragsordnung(): Promise<Vertragsordnung> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const alle = belege(b).filter((x) => b.upload.mietvertraege.includes(x.id));
      const lesbar = alle.filter((x) => geltendeArt(x) === "mietvertrag" || geltendeArt(x) === "mietanpassung");
      const ohne_zuordnung = alle
        .filter((x) => !lesbar.includes(x))
        .map((x) => ({ beleg_id: x.id, grund: x.dokumentart === null ? "nicht_gelesen" as const : "andere_art" as const }));
      const klein = (x: string) => x.trim().toLowerCase();
      const hausVon = (strasse: string) =>
        b.objekte.find((o) => klein(o.hausnummer) === "12a" && abstand(klein(o.strasse), klein(strasse)) <= 2) ?? null;
      const gruppen = new Map<string, { haus: Objekt | null; strasse: string; belege: typeof lesbar }>();
      for (const x of lesbar) {
        const v = vertragsvariante(x.original_dateiname);
        const haus = hausVon(v.strasse);
        const schluessel = haus?.id ?? "musterstraße 12a";
        const g = gruppen.get(schluessel) ?? { haus, strasse: haus?.strasse ?? v.strasse, belege: [] };
        g.belege.push(x);
        gruppen.set(schluessel, g);
      }
      const erledigt = (x: Beleg) => x.vom_nutzer_geprueft || x.frueherer_vertrag === true || x.uebernahme === "ungeprueft";
      const beginn = (x: Beleg) => vertragsvariante(x.original_dateiname).beginn;
      const haeuser = [...gruppen.values()].map((g) => {
        const sortiert = [...g.belege].sort((a, c) => beginn(c).localeCompare(beginn(a)));
        return {
          objekt_id: g.haus?.id ?? null,
          strasse: g.haus?.strasse ?? "Musterstraße",
          hausnummer: g.haus?.hausnummer ?? "12a",
          plz: g.haus?.plz ?? "76133",
          ort: g.haus?.ort ?? "Karlsruhe",
          alle_erledigt: sortiert.every(erledigt),
          wohnungen: [{
            einheit_id: g.haus?.einheiten.find((e) => klein(e.bezeichnung) === "erdgeschoss links")?.id ?? null,
            bezeichnung: "Erdgeschoss links",
            etage: "EG",
            ohne_lage: false,
            belege: sortiert.map((x) => ({
              beleg_id: x.id,
              art: geltendeArt(x) === "mietanpassung" ? "mietanpassung" as const : "mietvertrag" as const,
              beginn: beginn(x),
              erledigt: erledigt(x),
              bei_vertrag: null,
            })),
          }],
        };
      });
      const mehrheit = [...gruppen.values()].flatMap((g) => {
        if (g.haus) return [];
        const richtig = g.belege.filter((x) => !(x.original_dateiname ?? "").toLowerCase().includes("lesefehler"));
        if (richtig.length < 2) return [];
        return g.belege
          .filter((x) => (x.original_dateiname ?? "").toLowerCase().includes("lesefehler"))
          .map((x) => ({
            beleg_id: x.id, feld: "objekt_strasse" as const, gelesen: "Musterstrase", vorschlag: "Musterstraße",
            anzahl: richtig.length, von: g.belege.length,
            satz: `${richtig.length} von ${g.belege.length} Dokumenten lesen „Musterstraße“.`,
          }));
      });
      return {
        haeuser,
        ohne_zuordnung,
        reihenfolge: [...haeuser.flatMap((h) => h.wohnungen.flatMap((w) => w.belege.map((x) => x.beleg_id))), ...ohne_zuordnung.map((x) => x.beleg_id)],
        mehrheit,
      };
    },

    async vertragsvorschlag(id: string): Promise<Vertragsvorschlag> {
      await warte(200);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (geltendeArt(beleg) !== "mietvertrag") {
        throw new ApiFehler(
          "falsche_art",
          `Dieses Dokument ist ${beleg.dokumentart ? "als " + DOKUMENTART_TEXT[beleg.dokumentart] + " gelesen" : "noch nicht gelesen"}, kein Mietvertrag.`,
        );
      }
      const stelle = (seite: number, zeile: keyof typeof BLATTZEILEN, sicherheit: number | null): Fundstelle => ({
        seite,
        beleg_id: id,
        kasten: blattkasten(BLATTZEILEN[zeile].y, BLATTZEILEN[zeile].breite),
        sicherheit,
        woerter: BLATTZEILEN[zeile].text.split(" ").length,
        text: BLATTZEILEN[zeile].text,
        art: "text",
      });
      const f = (wert: string | number | null, sicherheit: number | null, verankert = sicherheit !== null, fehlt: string | null = null, fundstelle: Fundstelle | null = null): Vertragsfeld =>
        ({ wert, sicherheit, verankert, fehlt, rechnerisch: null, aus_dm_pfennig: null, fundstelle });
      /* Ein Altvertrag mit der Kaution in Mark (Issue #315), zum Ansehen im
         Mock: eine Datei, deren Name "altvertrag" enthaelt. 3.520,00 DM sind
         zum amtlichen Kurs 1.799,75 EUR. Die Zahl steht hier fest, weil die
         Oberflaeche den Rechenkern nicht laden darf (ADR 0045); dass
         `dmZuEuroCent` genau sie liefert, haelt
         lib/abrechnung/__tests__/geld.test.ts fest. */
      const inMark = (beleg.original_dateiname ?? "").toLowerCase().includes("altvertrag");
      /* Ein Vertrag in Mark ohne Zeichen an den Zahlen (Nachpruefung #907,
         ADR 0343 Punkt 2): der Server schickt dann keinen Vorschlag, nur den
         Hinweis. Zum Ansehen: "altvertrag-ohne-zeichen" im Dateinamen. */
      const markOhneZeichen = inMark && (beleg.original_dateiname ?? "").toLowerCase().includes("ohne-zeichen");
      /* Ein Vertrag in Euro, dessen Betraege nicht die Gesamtmiete ergeben
         (#1525, ADR 0455): die Kaltmiete als 650,00 statt 620,00 gelesen.
         Zum Ansehen: "gesamtmiete" im Dateinamen. Wortlaut wie
         `vertrag_gesamtmiete` in lib/beleg/pruefung.ts. */
      const gesamtmieteFalsch = !inMark && (beleg.original_dateiname ?? "").toLowerCase().includes("gesamtmiete");
      /* Dasselbe mit einer zu niedrig gelesenen Kaltmiete, 500,00 statt
         620,00 (#1649 Punkt 1): dann steht auch der Hinweis zur Kaution da,
         1860,00 sind mehr als drei mal 500,00. Tippt der Vermieter 620,00
         ein, gehen beide weg. Zum Ansehen: "kaltmiete-niedrig" im
         Dateinamen. Wortlaut wie in lib/beleg/pruefung.ts. */
      const kaltmieteNiedrig = !inMark && !gesamtmieteFalsch && (beleg.original_dateiname ?? "").toLowerCase().includes("kaltmiete-niedrig");
      const markfeld = (rechnerisch: number, pfennig: number, zeile: keyof typeof BLATTZEILEN): Vertragsfeld =>
        markOhneZeichen
          ? f(null, 0.95, true, null, stelle(1, zeile, 0.95))
          : { ...f(null, 0.95, true, null, stelle(1, zeile, 0.95)), rechnerisch, aus_dm_pfennig: pfennig };
      const kaution: Vertragsfeld = inMark
        ? { ...f(null, 0.98, true, null, stelle(2, "kaution", 0.98)), rechnerisch: 179_975, aus_dm_pfennig: 352_000 }
        : f(186000, 0.98, true, null, stelle(2, "kaution", 0.98));
      const anschrift = stelle(1, "anschrift", 0.96);
      const lage = stelle(1, "wohnung", 0.93);
      const mieter = stelle(2, "mieter", 0.99);
      const v = vertragsvariante(beleg.original_dateiname);
      const datei = (beleg.original_dateiname ?? "").toLowerCase();
      /* Wie `schlageObjektVor()` am Server: bei mehreren Treffern an
         derselben Anschrift wird NICHTS vorgeschlagen - die Regel waehlt bei
         Zweifel nicht, und der Vermieter tut es (ADR 0147, Issue #286). Seit
         ADR 0213 die Strasse bis auf zwei Buchstaben, Hausnummer genau. */
      const klein = (x: string) => x.trim().toLowerCase();
      const treffer = b.objekte.filter((o) => klein(o.hausnummer) === "12a" && abstand(klein(o.strasse), klein(v.strasse)) <= 2);
      const haus = treffer.length === 1 ? treffer[0] : null;
      const ungefaehr = haus !== null && klein(haus.strasse) !== klein(v.strasse);
      /* Ein unsicher erkanntes Haus (ADR 0294, Issue #729), zum Ansehen im
         Mock: ein Dateiname mit "haus-unsicher". Dann schlaegt der Server
         keines vor und nennt den Kandidaten in `objekt_erkennung`. */
      const unsicher = haus !== null && (beleg.original_dateiname ?? "").toLowerCase().includes("haus-unsicher");
      const objektErkennung: Erkennung | null = unsicher ? {
        antwort: "nicht_sicher", kandidat: haus.id, kandidaten: [], abweichungen: [{ feld: "plz", gelesen: "76131", bestand: haus.plz }],
        bestaetigt: ["strasse", "hausnummer"], berichtigen: false, sonst: "neu_anlegen",
        satz: `Straße und Hausnummer stimmen, die Postleitzahl nicht: Der Vertrag nennt „76131“, am Objekt steht „${haus.plz}“.`,
      } : null;
      const objektVorschlag = haus === null || unsicher ? null : {
        objekt_id: haus.id,
        grund: haus.plz.trim() === "76133" ? "strasse_hausnummer_und_plz" as const : "strasse_und_hausnummer" as const,
        ungefaehr,
        satz: ungefaehr
          ? `Straße bis auf ${abstand(klein(haus.strasse), klein(v.strasse)) === 1 ? "einen Buchstaben" : "zwei Buchstaben"} gleich. Hausnummer und Postleitzahl stimmen überein.`
          : "Straße, Hausnummer und Postleitzahl stimmen überein.",
      };
      /* Die Wohnung nur im vorgeschlagenen Haus (`wohnungserkennungImMock`,
         vereinfacht wie am Server nach ADR 0294, Issue #740). "wohnung-unsicher"
         im Dateinamen liest "Whg. 3": dann schlaegt der Server keine vor
         und nennt in `einheit_erkennung` die naechstliegende. */
      /* "rueckfrage-wohnung": die Lage aus dem Lauf vom 2026-10-08 (ADR 0351). */
      const wohnungsfall = datei.includes("rueckfrage-wohnung");
      const ganzesHaus = ganzesHausImMock(b, beleg);
      const gelesenLage = ganzesHaus.gilt ? ganzesHausName(ganzesHaus)
        : wohnungsfall ? WOHNUNG_LAGE_GELESEN : datei.includes("wohnung-unsicher") ? "Whg. 3" : "Erdgeschoss links";
      const einheitErkennungGelesen = haus === null || unsicher ? null
        : wohnungserkennungImMock(gelesenLage, haus.einheiten, "Im Vertrag", "neu_anlegen");
      /* Nach der Antwort zur Lage sucht der Nachbau mit ihr, nach der Antwort
         zur Einheit gilt die genannte (`wohnungGewaehlt` am Server). */
      const wohnungsantwort = wohnungsfall && rueckfragenImMock(b, beleg) !== null ? wohnungsfrageImMock(b, beleg) : null;
      const einheitErkennung: Wohnungserkennung | null = wohnungsantwort === null || wohnungsantwort.erkennung === null ? einheitErkennungGelesen
        : wohnungsantwort.einheit !== null
          ? { antwort: "sicher", kandidat: wohnungsantwort.einheit, kandidaten: [], satz: "Sie haben die Einheit genannt.", abweichungen: [], bestaetigt: [], berichtigen: false, sonst: "neu_anlegen" }
          : wohnungsantwort.neu ? { ...wohnungsantwort.erkennung, antwort: "nicht_sicher", kandidat: null, kandidaten: [] } : wohnungsantwort.erkennung;
      const wohnung = einheitErkennung?.antwort === "sicher"
        ? haus?.einheiten.find((e) => e.id === einheitErkennung.kandidat) ?? null : null;
      const einheitVorschlag = wohnung === null ? null : {
        einheit_id: wohnung.id,
        satz: einheitErkennung!.satz,
        ...(wohnungsantwort?.einheit ? { grund: "lage" as const } : {}),
        zusammenlegung: wohnung.mietverhaeltnisse.length === 0 ? null
          : planeZusammenlegungImNachbau({ beginn: v.beginn, ende: v.ende, mieter: `${v.vorname} ${v.nachname}` }, wohnung.mietverhaeltnisse, haus),
      };
      return {
        beleg_id: id,
        seitenzahl: 3,
        objekt_id: null,
        ganzes_haus: ganzesHaus,
        /* Wie am Server: die Anschrift des Vertrags gegen den Bestand
           gehalten, Strasse und Hausnummer, mit Postleitzahl als staerkerem
           Grund. Ein Vorschlag, keine Zuordnung. */
        objekt_vorschlag: objektVorschlag,
        objekt_erkennung: objektErkennung,
        einheit_vorschlag: einheitVorschlag,
        einheit_erkennung: einheitErkennung,
        /* Mehrere passende Objekte: keines vorgeschlagen, alle genannt
           (Issue #86), mit dem Satz des Servers als Befund am Feld `objekt`. */
        passende_objekte: treffer.length >= 2 ? treffer.map((o, i) => ({ objekt_id: o.id, name: `${o.strasse} ${o.hausnummer} (${i + 1})`, bezeichnung: o.bezeichnung })) : [],
        /* Aus dem Archiv zurueckgeholt (ADR 0227, Punkt 10). */
        zurueckgeholt: Boolean((b.belege.find((x) => x.id === id) as MockBeleg | undefined)?.zurueckgeholt_am),
        /* Die mitvermieteten Sachen als Liste (Issue #96). Ein Dateiname mit
           "garage" traegt eine Garage mit Betrag und einen Keller ohne;
           sonst keine Liste, wie bei einer aelteren Lesung. Der Keller ohne
           Betrag ist seit ADR 0339 ein Vermerk an der Einheit und keine
           Sache mehr (#909), wie am Server. */
        ...(/garage/i.test(beleg.original_dateiname ?? "") ? {
          mietsachen: [
            { art_code: "garage", bezeichnung: "Nr. 4", betrag_cent: 8000, sicherheit: 0.93, verankert: true, fundstelle: null },
          ],
          vermerke: vermerkeDesMockvertrags(beleg.original_dateiname),
        } : inMark ? {
          /* Im Altvertrag eine Garage in Mark, wie am Server seit ADR 0343
             (#907): ohne Betrag, mit der Umrechnung als Vorschlag. 50,00 DM
             sind 25,56 EUR. Ohne Zeichen an der Zahl kein Vorschlag. */
          mietsachen: [
            markOhneZeichen
              ? { art_code: "garage", bezeichnung: null, betrag_cent: null, sicherheit: 0.9, verankert: true, fundstelle: null }
              : { art_code: "garage", bezeichnung: null, betrag_cent: null, rechnerisch: 2_556, aus_dm_pfennig: 5_000, sicherheit: 0.9, verankert: true, fundstelle: null },
          ],
          vermerke: [],
        } : {}),
        /* Was je Seite steht (Issue #314). Die Variante "ohne-anfang" hat nur
           die hinteren Seiten: § 20 bis § 23, kein Vertragskopf. */
        seiten_inhalt: datei.includes("ohne-anfang")
          ? [
            { seite: 1, mit_text: true, paragraphen: [20, 21], ueberschriften: ["§ 20 Hausordnung", "§ 21 Tierhaltung"], vertragskopf: false },
            { seite: 2, mit_text: true, paragraphen: [22, 23], ueberschriften: ["§ 22 Schlussbestimmungen", "§ 23 Unterschriften"], vertragskopf: false },
          ]
          : [
            { seite: 1, mit_text: true, paragraphen: [1, 2, 3], ueberschriften: ["Mietvertrag", "§ 1 Mietsache"], vertragskopf: true },
            { seite: 2, mit_text: true, paragraphen: [4, 5], ueberschriften: ["§ 4 Miete"], vertragskopf: false },
          ],
        vertragskopf: !datei.includes("ohne-anfang"),
        /* Die Mieterhoehungen zu diesem Vertrag (ADR 0226), wie der Mock sie
           auf der Belegseite liest: an Maria Schulz, 620,00 auf 680,00 EUR.
           Genannt, wenn der Empfaenger ein Mieter dieses Vertrags ist;
           vorbelegt, wenn Vor- und Nachname und Anschrift passen und nichts
           fehlt. Varianten nach dem Dateinamen wie dort. */
        mietanpassungen: belege(b)
          .filter((x) => x.dokumentart === "mietanpassung" && !x.vom_nutzer_geprueft && v.nachname === "Schulz")
          .map((x) => {
            const datei = (x.original_dateiname ?? "").toLowerCase();
            const ohneDatum = datei.includes("ohne-datum");
            const inMark = datei.includes("mark");
            const genau = v.vorname === "Maria";
            const anschrift = v.strasse.toLowerCase().startsWith("musterstra");
            return {
              beleg_id: x.id, anlass: "mieterhoehung" as const, schreiben_datum: heute(),
              gilt_ab: ohneDatum ? null : mockGiltAb(), stichtag_aus_schreiben: false, stichtag_satz: null,
              nur_bestaetigung: false,
              neu: { kaltmiete_cent: inMark ? null : 68000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
              betrag_fehlt: inMark, unveraendert: null,
              alt_laut_blatt: { kaltmiete_cent: inMark ? null : 62000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
              erhoehung_cent: inMark ? null : 6000,
              erhoehung_gerechnet_cent: null,
              zeichen: { anschrift, empfaenger: true, empfaenger_genau: genau, datum: true },
              satz: anschrift && genau ? "Anschrift, Empfänger und Datum passen zu diesem Vertrag." : "Empfänger und Datum passen; der Name stimmt nur teilweise.",
              vorbelegt: anschrift && genau && !ohneDatum && !inMark,
              zustimmung: "nicht_noetig" as const, angewendet: false,
              befunde: inMark ? [{ feld: "kaltmiete_neu", gewicht: "leicht" as const, art: "anpassung_waehrung_dm" as const, text: "Die Beträge in diesem Schreiben stehen in Mark und werden nicht als Euro gelesen." }] : [],
            };
          }),
        /* Alle Mieter in der Reihenfolge des Vertrags (ADR 0223). Die
           Variante "zwei-mieter" nennt eine zweite Person, schwach gelesen. */
        mieter: [
          { rolle: "hauptmieter" as const, vorname: v.vorname, nachname: v.nachname, sicherheit: 0.99, verankert: true, fundstelle: mieter },
          ...(datei.includes("zwei-mieter")
            ? [{ rolle: "mitmieter" as const, vorname: "Jonas", nachname: v.nachname, sicherheit: 0.62, verankert: true, fundstelle: mieter }]
            : []),
        ],
        /* Mit den Antworten der Kurzabfrage, auch auf dem Weg zur Pruefseite
           (ADR 0351, `felderNachAntwortenImMock`). */
        felder: (/rueckfrage/i.test(datei) ? (x: Record<string, Vertragsfeld>) => felderNachAntwortenImMock(x, b, beleg) : (x: Record<string, Vertragsfeld>) => x)({
          vermieter: f("Erika und Max Mustermann GbR", 0.97, true, null, stelle(1, "vermieter", 0.97)),
          objekt_strasse: f(v.strasse, 0.96, true, null, anschrift),
          objekt_hausnummer: f("12a", 0.96, true, null, anschrift),
          objekt_plz: f("76133", 0.96, true, null, anschrift),
          objekt_ort: f("Karlsruhe", 0.96, true, null, anschrift),
          einheit_bezeichnung: f(gelesenLage, wohnungsfall ? 0.62 : 0.93, true, null, lage),
          /* Die Wohnungsnummer getrennt von der Lage (ADR 0340, #909). */
          wohnungsnummer: f(wohnungsnummerDesMockvertrags(datei), datei.includes("garage") ? 0.93 : null, datei.includes("garage"), null, null),
          einheit_etage: wohnungsfall ? f(WOHNUNG_ETAGE_GELESEN, 0.62) : f(null, 0.93),
          zimmer: f("3", 0.93, true, null, lage),
          nutzungsart: f("wohnen", 0.93),
          wohnflaeche_hundertstel: f(null, null, false, "Standardschlüssel fast jeder Umlage"),
          beginn: f(v.beginn, 0.99, true, null, stelle(1, "beginn", 0.99)),
          ende: v.ende ? f(v.ende, 0.9) : f(null, null),
          /* Die Sicherheit des Blockes (0,41) ist kleiner als die des Feldes
             (0,48): das verlesene Wort ist die Beschriftung, nicht die Zahl. */
          /* Im Altvertrag in Mark wie am Server seit ADR 0343 (#907): das
             Feld leer, die Umrechnung als Vorschlag. 850,00 DM sind 434,60
             EUR, 150,00 DM 76,69 EUR, 90,00 DM 46,02 EUR; die Zahlen stehen
             fest, weil die Oberflaeche nicht umrechnet. */
          kaltmiete_cent: inMark
            ? markfeld(43_460, 85_000, "kaltmiete")
            : f(gesamtmieteFalsch ? 65000 : kaltmieteNiedrig ? 50000 : 62000, 0.48, true, null, stelle(1, "kaltmiete", 0.41)),
          /* Ein Betrag fuer beides (ADR 0344, Nachpruefung #908), zum
             Ansehen: "ein-betrag" traegt 180,00 EUR nur bei den
             Betriebskosten, mit vorbelegtem Kaestchen wie am Server
             (`vorauszahlungInEinemBetrag`); "nur-heizkosten" 160,00 EUR nur
             bei den Heizkosten, und dort setzt der Server nichts vor - die
             Regel verlangt einen Betrag bei den Betriebskosten. */
          vorauszahlung_betriebskosten_cent: inMark
            ? markfeld(7_669, 15_000, "betriebskosten")
            : datei.includes("nur-heizkosten") ? f(null, null, false)
              : f(datei.includes("ein-betrag") ? 18000 : 11000, 0.95, true, null, stelle(1, "betriebskosten", 0.95)),
          vorauszahlung_heizkosten_cent: inMark
            ? markfeld(4_602, 9_000, "heizkosten")
            : datei.includes("ein-betrag") ? f(null, null, false)
              : f(datei.includes("nur-heizkosten") ? 16000 : 7000, 0.95, true, null, stelle(1, "heizkosten", 0.95)),
          kaution_cent: kaution,
          mieter_vorname: f(v.vorname, 0.99, true, null, mieter),
          mieter_nachname: f(v.nachname, 0.99, true, null, mieter),
          mieter_anzahl: f(datei.includes("zwei-mieter") ? 2 : 1, null, false),
          mieter_iban: f("DE89 3704 0044 0532 0130 00", null, false, null, stelle(2, "iban", null)),
          mieter_email: f(null, null, false),
          mieter_telefon: f(null, null, false),
          /* Ohne Personenzahl im Vertrag schlaegt der Server die Zahl der
             Mieter vor (`rechnerisch`, ADR 0223); die Variante "ohne-personen"
             zeigt das. */
          personenzahl_bei_einzug: datei.includes("ohne-personen")
            ? { ...f(null, null, false), rechnerisch: 2 }
            : f("2", 0.93, true, null, stelle(2, "personen", 0.93)),
          /* Ob Betriebs- und Heizkosten in einem Betrag stehen (Issue #215).
             Zeichenkette und kein Wahrheitswert, weil `Vertragsfeld.wert` nur
             string, number und null kennt; ohne Fundstelle und ohne
             Sicherheit, wie `mieter_anzahl` - es ist eine Auskunft ueber zwei
             andere Felder und kein gelesener Wert.
             "nein", weil dieses Blatt eine eigene Heizkostenvorauszahlung
             ausweist (70,00 EUR, eine Zeile weiter oben). Genau das prueft
             `vorauszahlungInEinemBetrag` in lib/beleg/vertragsangaben.ts:94.
             Der Schalter im Pruefbildschirm steht hier also aus und wird von
             Hand eingeschaltet. */
          vorauszahlung_gemeinsam: f(!inMark && datei.includes("ein-betrag") ? "ja" : "nein", null, false),
          /* Seit ADR 0219: Befristung aus dem Kreuz und Waehrung. Die
             Variante "vormieter" nennt ein Ende und ist befristet. */
          befristung: f(v.ende ? "befristet" : "unbefristet", 0.9, false),
          waehrung: f(inMark ? "DM" : "EUR", 0.9, false),
        }),
        /* Bis zum 2026-09-19 stand hier ein Befund "entspricht genau drei
           Kaltmieten - das ist die Obergrenze". Der Server meldet an der
           Grenze nichts (lib/beleg/pruefung.ts, "laesst genau drei
           Kaltmieten durch"): drei ist erlaubt, erst mehr ist ein Befund.
           Der Mock hatte sich einen ausgedacht, den es am Server nie gibt. */
        /* Die Stelle der Gesamtmiete (ADR 0455): im Mark-Vertrag liest der
           Server keine. */
        /* Seit #1649 Punkt 1 mit dem Betrag der Probe: 800,00 EUR, wie in
           den Saetzen unten (620 + 110 + 70). Im Mark-Vertrag keiner, dann
           gibt es keine Probe. */
        pruefwerte: {
          gesamtmiete: { fundstelle: inMark ? null : stelle(1, "gesamtmiete", 0.9), cent: inMark ? null : 80000, betraege_zur_wahl: [] },
          mehrwertsteuer: false,
          weitere_sachen: [],
        },
        befunde: [
          /* Fehlende Seiten (ADR 0278, Issue #652), zum Ansehen im Mock: ein
             Dateiname mit "seite-fehlt". Wortlaut wie befundFehlendeSeiten am
             Server. */
          /* Der Hinweis zur Mark (`markbefund` in lib/beleg/pruefung.ts):
             seit ADR 0455 nur an der Kaltmiete; an den Vorauszahlungen sagt
             „Vertrag in DM“ am Vorschlag dasselbe. Wortlaut wie dort. */
          ...(inMark
            ? [{
              feld: "kaltmiete", gewicht: "leicht" as const, art: "vertrag_waehrung_dm" as const,
              text: "Der Vertrag steht in DM. Die heutige Miete steht meist in einer späteren Mietanpassung.",
            }]
            : []),
          ...(gesamtmieteFalsch
            ? [{
              feld: "gesamtmiete", gewicht: "schwer" as const, art: "vertrag_gesamtmiete" as const,
              text: "Kaltmiete (650,00 Euro), Vorauszahlung Betriebskosten (110,00 Euro) und Vorauszahlung Heizkosten (70,00 Euro) ergeben zusammen 830,00 Euro; als Gesamtmiete steht 800,00 Euro da.",
            }]
            : []),
          ...(kaltmieteNiedrig
            ? [{
              feld: "gesamtmiete", gewicht: "schwer" as const, art: "vertrag_gesamtmiete" as const,
              text: "Kaltmiete (500,00 Euro), Vorauszahlung Betriebskosten (110,00 Euro) und Vorauszahlung Heizkosten (70,00 Euro) ergeben zusammen 680,00 Euro; als Gesamtmiete steht 800,00 Euro da.",
            }, {
              feld: "kaution", gewicht: "leicht" as const, art: "vertrag_kaution_hoch" as const,
              text: "Die Kaution ist 1860,00 Euro bei 500,00 Euro Kaltmiete, also mehr als drei Monatsmieten. Entweder ist eine Ziffer verlesen, oder die Klausel ist nach § 551 BGB unwirksam.",
            }]
            : []),
          ...((beleg.original_dateiname ?? "").toLowerCase().includes("seite-fehlt")
            ? [{ feld: "seiten", gewicht: "leicht" as const, text: "Laut den Seitenzahlen fehlt Seite 2." }]
            : []),
          ...(treffer.length >= 2
            ? [{
              feld: "objekt", gewicht: "leicht" as const, art: "zuordnung_mehrere_objekte" as const,
              text: `Die Anschrift passt auf ${treffer.map((o, i) => `„${o.strasse} ${o.hausnummer} (${i + 1})“`).join(" und ")}. Vorgeschlagen ist deshalb keines; wählen Sie das richtige Objekt aus.`,
            }]
            : []),
          /* Die Gegenprobe Vermieter gegen Profil (ADR 0223), vereinfacht:
             der Server vergleicht in lib/beleg/personen.ts genauer. Hier
             genuegt, ob Nachname oder Gesellschaftsname im gelesenen Namen
             stehen. Wortlaut wie `vermieterhinweis` am Server. Seit dem
             2026-10-02, damit das Fenster dazu im Mock zu sehen ist. */
          ...(() => {
            const p = b.profil;
            const gelesen = "Erika und Max Mustermann GbR";
            if (!p) return [];
            const im = (t: string | null | undefined) => !!t && t.trim() !== "" && gelesen.toLowerCase().includes(t.trim().toLowerCase());
            if (im(p.gesellschaft?.name) || im(p.nachname)) return [];
            const eigener = p.anzeigename.trim() || p.gesellschaft?.name.trim() || `${p.vorname} ${p.nachname}`.trim();
            /* Beantwortbar wie am Server (ADR 0256): Bezug ist der gelesene
               Name, der Schluessel Art und Bezug. */
            const schluessel = `vertrag_anderer_vermieter|${gelesen}`;
            return [{
              bezug: gelesen,
              schluessel,
              antworten: ["frueherer_eigentuemer_wohnt", "frueherer_eigentuemer_ausgezogen"] as const,
              antwort: b.hinweisantworten?.[beleg.id]?.[schluessel] ?? null,
              feld: "vermieter", gewicht: "leicht" as const, art: "vertrag_anderer_vermieter" as const,
              text: `Dieser Vertrag nennt als Vermieter „${gelesen}“, Ihr Profil „${eigener}“. `
                + "Das kann ein früherer Eigentümer sein. Wohnt der Mieter noch dort? "
                + "Ist er ausgezogen, nutzen Sie ‚Mieter ausgezogen‘.",
            }];
          })(),
          /* Ein Dateiname mit "abloese" traegt die beiden Einmalzahlungs-
             Hinweise (ADR 0257), damit die Frage dazu im Mock zu sehen ist.
             Wortlaut wie `einmalzahlungsbefund` und `summenprobe` am Server.
             Seit dem 2026-10-04. */
          ...(/abl(oe|ö)se/i.test(beleg.original_dateiname ?? "") ? [
            ["vertrag_einmalzahlung", "mietsache.1", 60000, "„Elektrogeräte-Ablöse“ (600,00 EUR) ist eine einmalige Zahlung und zählt nicht zur Miete."],
            ["vertrag_einmalzahlung_frage", "mietsache.2", 5000, "Ohne „Stellplatz“ (50,00 EUR) ergeben Kaltmiete (620,00 EUR), Vorauszahlung Betriebskosten (110,00 EUR) und Vorauszahlung Heizkosten (70,00 EUR) genau die Gesamtmiete von 800,00 EUR. Gehört diese Zeile zur monatlichen Miete?"],
          ].map(([art, feld, cent, text]) => {
            const schluessel = `${art}|${feld}|${cent}`;
            return {
              bezug: `${feld}|${cent}`,
              schluessel,
              antworten: ["einmalig", "monatlich"] as const,
              antwort: b.hinweisantworten?.[beleg.id]?.[schluessel] ?? null,
              feld: feld as string, gewicht: "leicht" as const, art: art as "vertrag_einmalzahlung" | "vertrag_einmalzahlung_frage",
              text: text as string,
            };
          }) : []),
          /* Ein Dateiname mit "garage" traegt die Hinweise der bereinigten
             Mietbetraege an einer Sache (ADR 0281, Issue #653): eine Garage,
             deren Betrag nicht im Text steht und die deshalb aus der Liste
             gefallen ist. Wortlaut wie in lib/beleg/vertragsangaben.ts. */
          ...(/garage/i.test(beleg.original_dateiname ?? "") ? [{
            feld: "mietsache.1", gewicht: "leicht" as const, art: "vertrag_betrag_unverankert" as const,
            text: "Gelesen wurde Garage mit 80,00 €, aber dieser Betrag wurde im gelesenen Text "
              + "nicht gefunden. Er ist deshalb nicht vorbelegt. Bitte selbst eintragen, wenn es die Zeile gibt.",
          }] : []),
        ],
        konfidenz: 0.83,
        ist_mietvertrag: true,
        /* Was der Vertrag zur Umlage vereinbart (ADR 0433, #1394 Punkt 4).
           Im Regelfall der Verweis auf die Betriebskostenverordnung; mit
           "umlage-einzeln" im Dateinamen eine Einzelliste mit einem Eintrag,
           der zu keiner Kostenart passt, und mit "umlage-unbekannt" nichts
           gelesen. Wie `deuteUmlagevereinbarung` in lib/umlagevereinbarung.ts. */
        umlage: umlageImMock(beleg.original_dateiname),
        uebernahme: beleg.uebernahme ?? (beleg.vom_nutzer_geprueft ? "geprueft" : "nicht_uebernommen"),
        /* Dieselbe Datei schon im Konto (Issue #436), wie in der Liste. */
        dieselbe_datei: beleg.dieselbe_datei ?? null,
        /* Wie am Server (ADR 0297); ohne "rueckfrage" im Namen nichts. */
        ...(/rueckfrage/i.test(beleg.original_dateiname ?? "") ? { rueckfragen: rueckfragenImMock(b, beleg) } : {}),
      };
    },

    /* Das Beispielblatt: drei gezeichnete Seiten, damit der Rahmen im Mock
       auf etwas liegt. Am Server sind es signierte URLs auf die abgelegte
       Datei; hier gibt es keine Datei, und der Browserspeicher wuerde ein
       echtes Bild nicht tragen. Die Art folgt der abgelegten Datei: ein PDF
       bekommt ein dreiseitiges PDF (derselbe Text, dieselben Stellen), alles
       andere ein SVG je Seite - so laesst sich im Mock ansehen, wie die
       Rahmen im PDF-Betrachter des Browsers sitzen. */
    /* Der Feldabgleich (ADR 0173) entsteht auf dem Server beim Uebernehmen,
       und der Browserspeicher haelt keinen Vorschlag neben dem Ergebnis fest.
       Bis zur Durchsicht von #336 gab der Mock deshalb eine leere Liste
       zurueck -- folgerichtig, aber mit der Folge, dass der Baustein in der
       Stellung `mock` nie zu sehen war und sich nicht ansehen liess.

       Statt dessen drei erfundene Zeilen, die die Faelle abdecken, um die es
       beim Ansehen geht: ein bestaetigter Wert, ein korrigierter, und einer
       ohne Fundstelle. Die beiden ersten liegen auf verschiedenen Seiten,
       damit der Sprung auf die richtige Seite pruefbar ist.

       Sie sind ausdruecklich erfunden und nicht gemessen. Sie stehen hier, wo
       jeder sie als Mock erkennt, und nicht in einem Test, der etwas mit ihnen
       beweisen wuerde.

       Nur fuer ein bestaetigtes Dokument, wie am Server: ohne Uebernahme gibt
       es dort keine Zeilen. Bis zum 2026-09-23 kamen sie hier fuer jedes
       Dokument, und die Belegseite, die ihr eigenes Blatt nur zeigt, wenn der
       Abgleich es nicht schon tut (Issue #360), liess sich im Mock nie ohne
       Abgleich ansehen. Sichtbar bleibt er: ein Dokument bestaetigen, dann
       steht er da. */
    /* Die Rahmen einer Rechnung (Issue #360). Das Beispielblatt des Mocks ist
       der gezeichnete Mietvertrag, eine Rechnung gibt es dort nicht; die
       beiden Stellen sind deshalb ausdruecklich erfunden, damit die Rahmen
       auf der Belegseite zu sehen sind. Nur fuer einen gelesenen Beleg mit
       Datei, wie am Server. */
    async belegFundstellen(id: string): Promise<Belegfundstellen> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (!beleg.original_dateiname || !beleg.dokumentart || beleg.dokumentart === "unlesbar") {
        return { ok: true, beleg_id: id, fundstellen: {} };
      }
      const stelle = (zeile: keyof typeof BLATTZEILEN, sicherheit: number): Fundstelle => ({
        seite: BLATTZEILEN[zeile].seite,
        beleg_id: id,
        kasten: blattkasten(BLATTZEILEN[zeile].y, BLATTZEILEN[zeile].breite),
        sicherheit,
        woerter: BLATTZEILEN[zeile].text.split(" ").length,
        text: BLATTZEILEN[zeile].text,
        art: "text",
      });
      return {
        ok: true,
        beleg_id: id,
        /* Ein Dateiname mit "klar" ist durchweg klar gelesen (ADR 0306), auch
           der Leistungszeitraum, den der Server noch nicht verankert - damit
           die Erfolgsmeldung im Mock zu sehen ist. */
        /* Ein Dateiname mit "zwei-offen": fast alles klar, nur Datum und
           Leistungszeitraum unsicher - der Fall der Pruefkarten am Handy
           (ADR 0470). */
        /* "rechnung-zweite-quelle" (#1641, #1642): Lieferant schwach, aber
           zweimal auf dem Blatt; die Summe, der Kopfzeitraum und der zweite
           Betrag klar gelesen. */
        fundstellen: /rechnung-zweite-quelle/i.test(beleg.original_dateiname)
          ? {
              lieferant: stelle("vermieter", 0.6),
              rechnungsdatum: stelle("beginn", 0.96),
              bruttobetrag: stelle("kaltmiete", 0.98),
              "zwischensumme.1": stelle("kaltmiete", 0.97),
              leistungszeitraum: stelle("betriebskosten", 0.95),
              "position.2.betrag": stelle("wohnung", 0.97),
            }
          : /zwei-offen/i.test(beleg.original_dateiname)
          ? {
              lieferant: stelle("vermieter", 0.98),
              rechnungsnummer: stelle("wohnung", 0.97),
              rechnungsdatum: stelle("beginn", 0.7),
              bruttobetrag: stelle("kaltmiete", 0.98),
              "position.1.betrag": stelle("kaltmiete", 0.98),
            }
          : /klar/i.test(beleg.original_dateiname)
          ? {
              lieferant: stelle("vermieter", 0.98),
              rechnungsnummer: stelle("wohnung", 0.97),
              rechnungsdatum: stelle("beginn", 0.96),
              bruttobetrag: stelle("kaltmiete", 0.98),
              "position.1.betrag": stelle("kaltmiete", 0.98),
              "position.1.zeitraum": stelle("betriebskosten", 0.95),
            }
          : { lieferant: stelle("vermieter", 0.98), bruttobetrag: stelle("kaltmiete", 0.72) },
      };
    },

    async feldabgleich(id: string): Promise<Feldabgleich> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (!beleg.vom_nutzer_geprueft) return { ok: true, beleg_id: id, zeilen: [] };
      const kasten = (links: number, oben: number, breite: number, hoehe: number) =>
        ({ links, oben, breite, hoehe });
      /* Wie der Server beim Uebernehmen (lib/server/feldabgleich.ts, ADR 0173):
         je Feld eine Zeile, auch fuer unveraenderte. Hier die Pflichtangaben
         des Mieterschritts, aus dem Mietverhaeltnis dieses Blatts. Ohne sie
         galten Vorname, Nachname und Beginn im Nachbau nach jeder Uebernahme
         als nicht bestaetigt, und die Karte stand offen (#1456). */
      const mv = b.objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse)).find((m) => m.beleg_id === id);
      const pflicht = mv
        ? ([
            ["mieter_vorname", mv.hauptmieter.vorname],
            ["mieter_nachname", mv.hauptmieter.nachname],
            ["beginn", mv.beginn],
          ] as const).map(([feld, wert], i) => ({
            id: `${id}-fa-p${i + 1}`,
            extraktion_id: `${id}-ex-1`,
            bogen: "mietvertrag",
            feld,
            gelesen: wert,
            vorgeschlagen: wert,
            eingegeben: wert,
            ausgang: "bestaetigt" as const,
            sicherheit: 0.95,
            verankert: false,
            fundstelle: null,
            erstellt_am: "2026-09-18T09:12:04.000Z",
          }))
        : [];
      return {
        ok: true,
        beleg_id: id,
        zeilen: [
          ...pflicht,
          {
            id: `${id}-fa-1`,
            extraktion_id: `${id}-ex-1`,
            bogen: "mietvertrag",
            feld: "kaltmiete_cent",
            gelesen: "620,00",
            vorgeschlagen: "620,00",
            eingegeben: "620,00",
            ausgang: "bestaetigt",
            sicherheit: 0.97,
            verankert: true,
            fundstelle: {
              seite: 1,
              beleg_id: id,
              kasten: kasten(12, 43, 34, 4),
              sicherheit: 0.97,
              woerter: 5,
              text: "Grundmiete monatlich 620,00 EUR",
              art: "text",
            },
            erstellt_am: "2026-09-18T09:12:04.000Z",
          },
          {
            id: `${id}-fa-2`,
            extraktion_id: `${id}-ex-1`,
            bogen: "mietvertrag",
            feld: "wohnflaeche_hundertstel",
            gelesen: "7430",
            vorgeschlagen: "7430",
            eingegeben: "7480",
            ausgang: "korrigiert",
            sicherheit: 0.61,
            verankert: true,
            fundstelle: {
              seite: 2,
              beleg_id: id,
              kasten: kasten(55, 18, 22, 4),
              sicherheit: 0.61,
              woerter: 3,
              text: "Wohnflaeche 74,30 m2",
              art: "text",
            },
            erstellt_am: "2026-09-18T09:12:04.000Z",
          },
          /* Ohne Fundstelle: der Wert stand nirgends auf dem Blatt, der
             Vermieter hat ihn ergaenzt. Diese Zeile ist die, an der sich
             zeigt, ob eine Zeile ohne Blattstelle als Text dasteht statt als
             toter Knopf. */
          {
            id: `${id}-fa-3`,
            extraktion_id: `${id}-ex-1`,
            bogen: "mietvertrag",
            feld: "kaution_cent",
            gelesen: null,
            vorgeschlagen: null,
            eingegeben: "186000",
            ausgang: "ergaenzt",
            sicherheit: null,
            verankert: false,
            fundstelle: null,
            erstellt_am: "2026-09-18T09:12:04.000Z",
          },
        ],
      };
    },

    /* Mit der Drehung, die „Drehen“ gesetzt hat (#1648). Bild und Rahmen
       dreht der Nachbau nicht; er nennt nur den Winkel. */
    async vertragsblatt(id: string): Promise<Blattansicht> {
      const blatt = await (async (): Promise<Blattansicht> => {
      await warte(150);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const name = beleg.original_dateiname ?? "Vertrag";
      /* Seit dem 2026-09-15: ein Blatt aus der Station Abrechnung zeigt die
         Beispielabrechnung, eine Seite, immer als Bild - die Rahmen sollen
         hier genau sitzen, das PDF-Pendant hat der Vertrag schon. */
      if (beleg.erklaerte_art === "betriebskostenabrechnung") {
        const { kopf } = abrechnungskopf(b, beleg);
        return {
          beleg_id: id,
          seiten: [{ nummer: 1, beleg_id: id, seite_in_datei: 1, url: abrechnungsblatt(name, kopf), medientyp: "image/svg+xml", breite: BLATT_BREITE, hoehe: BLATT_HOEHE }],
          gueltig_bis: new Date(Date.now() + 900 * 1000).toISOString(),
        };
      }
      /* Seit ADR 0187 je Seite ein Bild, und zwar fuer jedes Format. Bis zum
         2026-09-23 gab der Mock fuer ein PDF dreimal dieselbe Adresse - die
         der ganzen Datei - und ueberliess das Blaettern dem Betrachter des
         Browsers. Genau das hat der Server nicht mehr vor, und ein Mock, der
         etwas anderes liefert als die Route, prueft nichts. → Issue #214 */
      /* Angehaengte Dateien bringen je eine Seite mit, hinter denen des
         Kopfes (ADR 0218). */
      const anhaenge = (beleg.seiten ?? []).map((a, i) => ({
        nummer: 4 + i,
        beleg_id: a.id,
        seite_in_datei: 1,
        url: beispielblatt(1, `${name} (Anhang ${i + 1})`),
        medientyp: "image/svg+xml",
        breite: BLATT_BREITE,
        hoehe: BLATT_HOEHE,
      }));
      return {
        beleg_id: id,
        seiten: [...[1, 2, 3].map((nummer) => ({
          nummer,
          beleg_id: id,
          seite_in_datei: nummer,
          url: beispielblatt(nummer, name),
          medientyp: "image/svg+xml",
          breite: BLATT_BREITE,
          hoehe: BLATT_HOEHE,
        })), ...anhaenge],
        gueltig_bis: new Date(Date.now() + 900 * 1000).toISOString(),
      };
      })();
      const gedreht = DREHUNG_IM_NACHBAU.get(id);
      return gedreht ? { ...blatt, seiten: blatt.seiten.map((x) => ({ ...x, drehung: gedreht[x.seite_in_datei - 1] ?? 0 })) } : blatt;
    },

    async belegDrehen(id: string, seiteInDatei: number, grad: 0 | 90 | 180 | 270) {
      await warte(150);
      const b = lade();
      verlangeSitzung(b);
      if (!belege(b).some((x) => x.id === id)) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const drehungen: (0 | 90 | 180 | 270)[] = [...(DREHUNG_IM_NACHBAU.get(id) ?? [])];
      while (drehungen.length < seiteInDatei) drehungen.push(0);
      drehungen[seiteInDatei - 1] = grad;
      DREHUNG_IM_NACHBAU.set(id, drehungen);
      return { ok: true as const, beleg_id: id, inhaltsdrehung: drehungen };
    },

    /* Wie uebernimmVertrag in lib/server/uebernahme.ts: erst die Absagen
       (falsche Art, schon uebernommen, Maengel - alle auf einmal), dann
       anlegen, dann den Beleg als geprueft vermerken. Der Mock nimmt, was
       geschickt wird, und liest den Vorschlag nicht noch einmal. */
    async vertragUebernehmen(id: string, eingabe: Uebernahmeeingabe): Promise<Uebernommen> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (geltendeArt(beleg) !== "mietvertrag") {
        throw new ApiFehler(
          "falsche_art",
          beleg.dokumentart === null
            ? "Dieser Beleg ist noch nicht gelesen. Aus einem ungelesenen Dokument entsteht kein Mietverhältnis."
            : `Dieser Beleg ist als ${DOKUMENTART_TEXT[beleg.dokumentart]} eingeordnet und nicht als Mietvertrag.`,
        );
      }
      if (beleg.vom_nutzer_geprueft) {
        throw new ApiFehler(
          "bereits_bestaetigt",
          "Dieser Vertrag ist bereits übernommen. Nehmen Sie die Bestätigung zurück, bevor Sie ihn erneut übernehmen.",
        );
      }
      if (beleg.uebernahme === "ungeprueft") {
        throw new ApiFehler("bereits_bestaetigt", "Dieser Vertrag ist bereits übernommen und wartet auf Ihre Bestätigung.");
      }
      /* Ohne Pruefbildschirm (ADR 0206), vereinfacht: der Nachbau liest die
         Lesung nicht noch einmal, lehnt aber ab, was nur ein Mensch sagen
         kann - ein neues Haus, Erhoehungen, Zusammenlegen, einen Auszug. */
      if (eingabe.angesehen === false) {
        const unklar = [
          ...(!eingabe.objekt_id ? ["Ein neues Objekt legt nur an, wer den Vertrag gesehen hat."] : []),
          ...((eingabe.mietanpassungen ?? []).length > 0 ? ["Erhöhungen bestätigt nur, wer den Vertrag gesehen hat."] : []),
          ...(eingabe.zusammenlegung_bestaetigt ? ["Eine Zusammenlegung bestätigt nur, wer den Vertrag gesehen hat."] : []),
          ...(eingabe.auszug ? ["Einen Auszug nennt nur, wer den Vertrag gesehen hat."] : []),
        ];
        if (unklar.length) {
          throw new ApiFehler("nicht_klar_gelesen", "Dieser Vertrag lässt sich nicht ohne Prüfung übernehmen.", undefined, undefined, { unklar });
        }
      }
      const maengel = uebernahmemaengel(eingabe);
      if (maengel.length) {
        throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, maengel);
      }
      /* Der Auszug (ADR 0223), wie `auszugsabsage` am Server. */
      const auszug = eingabe.auszug?.trim() || null;
      if (auszug) {
        const pruefung = auszugspruefungImNachbau(auszug, b.objekte.find((o) => o.id === eingabe.objekt_id));
        if (pruefung.art === "zukunft") throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, [pruefung.satz]);
        if (pruefung.art === "ablegen") throw new ApiFehler("frueherer_vertrag", pruefung.satz);
        if (eingabe.auszug_noch_offen === false) {
          throw new ApiFehler("frueherer_vertrag", "Für die Zeit bis zum Auszug ist nach Ihrer Angabe nichts mehr offen. Der Vertrag wird als früherer Mietvertrag abgelegt und nicht übernommen.");
        }
        if (eingabe.auszug_noch_offen !== true) throw new ApiFehler("auszug_frage", pruefung.satz, "auszug_noch_offen");
        eingabe = { ...eingabe, mietverhaeltnis: { ...eingabe.mietverhaeltnis, ende: auszug } };
      }
      /* Ein ersetzter gelesener Betrag (ADR 0275, #654), wie
         `klaereBetraege` am Server: ohne Angabe ein Lesefehler, keine
         Rueckfrage mehr. Geprueft wird nur die Angabe "geaendert ab", mit
         derselben Regel wie dort. */
      const betragsmaengel = pruefeBetragsantworten(
        eingabe.ueberschrieben, betragsfragenImNachbau(eingabe), (eingabe.mietanpassungen ?? []).map((a) => a.gilt_ab),
      ).maengel;
      if (betragsmaengel.length) {
        throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, betragsmaengel);
      }

      const objektNeu = (eingabe.objekt_id ?? null) === null;
      const einheitNeu = (eingabe.einheit_id ?? null) === null;
      const vorhanden = objektNeu ? null : b.objekte.find((o) => o.id === eingabe.objekt_id);
      if (!objektNeu && !vorhanden) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      /* Wie `legeObjektAn` am Server (lib/server/stammdaten.ts, ADR 0147): ein
         zweites Objekt an einer belegten Anschrift nur mit ausdruecklicher
         Bestaetigung. Der Satz nennt das vorhandene Objekt in
         Anfuehrungszeichen, wie der Server. Verglichen wird getrimmt und ohne
         Gross- und Kleinschreibung (Issue #291). */
      if (objektNeu && eingabe.objekt && eingabe.objekt.anschrift_bestaetigt !== true) {
        const teil = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
        const neu = eingabe.objekt;
        const belegt = b.objekte.find((o) =>
          teil(o.strasse) === teil(neu.strasse) && teil(o.hausnummer) === teil(neu.hausnummer) && teil(o.plz) === teil(neu.plz));
        if (belegt) {
          throw new ApiFehler(
            "anschrift_belegt",
            `An dieser Anschrift steht bereits ein Objekt: "${belegt.bezeichnung}". Ist dies ein zweites Gebäude, muss das bestätigt werden.`,
          );
        }
      }
      const objektId = vorhanden?.id ?? neueKennung();

      const bestehendeEinheit = einheitNeu ? null : vorhanden?.einheiten.find((e) => e.id === eingabe.einheit_id);
      if (!einheitNeu && !bestehendeEinheit) throw new ApiFehler("nicht_gefunden", "Diese Einheit gibt es nicht in diesem Objekt.");
      const einheitId = bestehendeEinheit?.id ?? neueKennung();

      /* ADR 0213: kommt der Vertrag an eine Wohnung mit Mietverhaeltnissen,
         wird zusammengelegt - wie am Server erst nach Bestaetigung, sobald
         sich ein Ende aendert. */
      /* Ausgezogen, Tag unbekannt (ADR 0336, Issue #913), vereinfacht: das
         Ende ist heute oder das fruehere aus dem Vertrag, und vorlaeufig. Den
         Tag vor einem Nachfolger setzt erst das Zusammenlegen darunter. */
      const vorlaeufig = !eingabe.auszug && eingabe.auszug_unbekannt === true;
      if (vorlaeufig) {
        const heute = new Date().toISOString().slice(0, 10);
        const ende = eingabe.mietverhaeltnis.ende && eingabe.mietverhaeltnis.ende < heute ? eingabe.mietverhaeltnis.ende : heute;
        eingabe = { ...eingabe, mietverhaeltnis: { ...eingabe.mietverhaeltnis, ende } };
      }
      /* Ein Betrag fuer beides: dieselbe Wahl wie am Server (ADR 0344,
         `mitGemeinsamemBetrag`), die Heizkosten tragen danach nichts. */
      if (eingabe.vorauszahlung_gemeinsam === true) {
        eingabe = {
          ...eingabe,
          mietverhaeltnis: {
            ...eingabe.mietverhaeltnis,
            vorauszahlungen: eingabe.mietverhaeltnis.vorauszahlungen.map((v) => ({
              ...v,
              betriebskosten_cent: gemeinsamerBetrag(v.betriebskosten_cent, v.heizkosten_cent).betriebskostenCent ?? 0,
              heizkosten_cent: 0,
            })),
          },
        };
      }
      /* Sachen ohne Betrag werden Vermerke an der Wohnung, wie am Server
         (`schreibeMietsachen`, ADR 0339). */
      const getrennt = sachenOhneBetrag(eingabe.mietverhaeltnis);
      eingabe = { ...eingabe, mietverhaeltnis: getrennt.mv };
      const neuMv = eingabe.mietverhaeltnis;
      const plan = bestehendeEinheit && bestehendeEinheit.mietverhaeltnisse.length > 0
        ? planeZusammenlegungImNachbau({ beginn: neuMv.beginn, ende: neuMv.ende ?? null, mieter: neuMv.bezeichnung }, bestehendeEinheit.mietverhaeltnisse, vorhanden)
        : null;
      if (plan?.art === "ueberschneidung") throw new ApiFehler("ueberschneidung", plan.satz, "mietverhaeltnis.beginn");
      if (plan?.art === "frueherer_vertrag") throw new ApiFehler("frueherer_vertrag", plan.satz);
      /* Ohne Blick, nach Ja oder einer Wahl auf die Frage nach derselben
         Einheit und fuer genau diese, traegt die Antwort die Zusammenlegung,
         wo sie sie deckt (ADR 0351, Frage 29; `wohnungsfrageImMock`). */
      const perWohnungsantwort = eingabe.angesehen === false && /rueckfrage-wohnung/i.test(beleg.original_dateiname ?? "")
        && (() => { const w = wohnungsfrageImMock(b, beleg); return w.einheit === einheitId && w.gedeckt; })();
      if (plan?.art === "anhaengen" && plan.aendert && !perWohnungsantwort && eingabe.zusammenlegung_bestaetigt !== true) {
        throw new ApiFehler(
          "zusammenlegung_unbestaetigt",
          `Diese Einheit hat schon ein Mietverhältnis. ${plan.satz} Bitte bestätigen Sie die Zusammenlegung.`,
          "zusammenlegung_bestaetigt",
        );
      }
      const anhaengen = plan?.art === "anhaengen" ? plan : null;
      const mvOhne = mitKennungen(anhaengen ? { ...neuMv, ende: anhaengen.ende } : neuMv, einheitId, undefined, id);
      /* Die mitbestaetigten Mieterhoehungen als Stufen (ADR 0226), vereinfacht:
         nur die Kaltmiete, und jedes Schreiben danach geprueft. */
      const erhoehungen = (eingabe.mietanpassungen ?? []).filter((m) => m.kaltmiete_neu_cent !== null);
      const mv: Mietverhaeltnis = {
        ...mvOhne,
        ...(vorlaeufig ? { ende_vorlaeufig: true } : {}),
        kaltmieten: [...(mvOhne.kaltmieten ?? []), ...erhoehungen.map((m) => ({
          id: neueKennung(), mietverhaeltnis_id: mvOhne.id, gueltig_ab: m.gilt_ab, betrag_cent: m.kaltmiete_neu_cent as number,
          erfasst_am: new Date().toISOString(), gueltig_bis: null,
        }))],
      };
      const schreiben = (eingabe.mietanpassungen ?? []).map((m) => m.beleg_id);
      const vorgaenger = anhaengen?.vorgaenger ?? null;
      const bisherige = (bestehendeEinheit?.mietverhaeltnisse ?? [])
        .map((m) => (vorgaenger && m.id === vorgaenger.id ? { ...m, ende: vorgaenger.ende_neu } : m));
      const einheitOhne: Einheit = bestehendeEinheit
        ? { ...bestehendeEinheit, mietverhaeltnisse: [...bisherige, mv] }
        : { ...(eingabe.einheit as Omit<Einheit, "id" | "objekt_id" | "mietverhaeltnisse">), id: einheitId, objekt_id: objektId, mietverhaeltnisse: [mv] };
      /* Die Vermerke aus dem Vorschlag schreibt die Uebernahme selbst, mit
         dem Vertrag als Herkunft, dazu die Wohnungsnummer, wenn die Wohnung
         noch keine hat (lib/server/uebernahme.ts, ADR 0339 und 0340). Die
         Sachen ohne Betrag aus der Eingabe ohne Herkunft, wie dort. */
      const nummer = wohnungsnummerDesMockvertrags(beleg.original_dateiname);
      const einheit: Einheit = mitVermerken(
        mitVermerken({ ...einheitOhne, wohnungsnummer: einheitOhne.wohnungsnummer ?? nummer }, getrennt.vermerke, null),
        vermerkeDesMockvertrags(beleg.original_dateiname), id,
      );
      const objekt: Objekt = vorhanden
        ? { ...vorhanden, einheiten: einheitNeu ? [...vorhanden.einheiten, einheit] : vorhanden.einheiten.map((e) => (e.id === einheitId ? einheit : e)) }
        : { ...(eingabe.objekt as Omit<Objekt, "id" | "einheiten">), id: objektId, einheiten: [einheit] };

      speichere({
        ...b,
        objekte: vorhanden ? b.objekte.map((o) => (o.id === objektId ? objekt : o)) : [...b.objekte, objekt],
        /* Der Pflichtschritt aus ADR 0002 und Regel 8, zuletzt: der Beleg
           sagt "hier ist etwas daraus entstanden" erst, wenn es so ist. Der
           Beleg bleibt im Eingang wie am Server (ADR 0092, Offene Punkte). */
        belege: b.belege.map((x) => (x.id === id || schreiben.includes(x.id) ? {
          ...x,
          /* Ohne Pruefbildschirm geprueft und mit Vermerk, wie am Server
             seit ADR 0329 (lib/server/uebernahme.ts). Bis zum 2026-10-10
             blieb der Vertrag hier ungeprueft (ADR 0206). */
          ...(x.id === id && eingabe.angesehen === false
            ? { vom_nutzer_geprueft: true, uebernahme: "geprueft" as const, automatisch_uebernommen_am: new Date().toISOString() }
            : { vom_nutzer_geprueft: true, uebernahme: "geprueft" as const }),
          objekt_id: x.id === id ? x.objekt_id : objektId,
        } : x)),
      });
      return {
        beleg_id: id, objekt: mitAktuellem([objekt])[0], einheit_id: einheitId, mietverhaeltnis_id: mv.id, objekt_neu: objektNeu, einheit_neu: einheitNeu,
        vorgaenger_beendet: vorgaenger ? { mietverhaeltnis_id: vorgaenger.id, ende: vorgaenger.ende_neu } : null,
        mietanpassungen: schreiben.map((beleg_id) => ({ beleg_id, mietanpassung_id: neueKennung() })),
        auszug, auszug_noch_offen: auszug ? true : null,
      };
    },

    /* Wie `legeAlsFruehererVertragAb` am Server (ADR 0213, Punkt 4): nur,
       wenn die Rechnung selbst zum frueheren Vertrag kommt. Es entsteht kein
       Mietverhaeltnis; das Blatt bekommt sein Haus und die Kennzeichnung und
       bleibt ungeprueft. */
    /* Wie `bestaetigeUebernahme` am Server (ADR 0206, Punkt 6): nur ein
       ungeprueft uebernommenes Blatt; es wird geprueft, sonst nichts. */
    /* Wie `bestaetigeArt` am Server (ADR 0234), vereinfacht: nur vor jeder
       Uebernahme; aus der eigenen Abrechnung in eine Art mit Kosten nur mit
       `sperrfach_gesehen`. "Neu gelesen" heisst im Nachbau: der Vorschlag
       folgt der geltenden Art, denn er wird aus ihr gebaut. */
    async artBestaetigen(id: string, art: Dokumentart, sperrfachGesehen?: boolean): Promise<ArtBestaetigt> {
      await warte(400);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (beleg.vom_nutzer_geprueft || beleg.uebernahme === "ungeprueft" || beleg.frueherer_vertrag) {
        throw new ApiFehler("bereits_bestaetigt", "Aus diesem Dokument ist schon etwas übernommen. Die Art lässt sich hier nicht mehr ändern.");
      }
      const vorher = geltendeArt(beleg);
      if (vorher === "eigene_abrechnung" && TRAEGT_KOSTEN.includes(art) && !sperrfachGesehen) {
        throw new ApiFehler(
          "sperrfach_verlassen",
          "Aus Ihrer eigenen Abrechnung entsteht nie eine Kostenzeile. Als Rechnung bestätigt, zählt das Dokument bei den Kosten mit.",
          "sperrfach_gesehen",
        );
      }
      return setzeArt(b, beleg, art);
    },

    async artZuruecknehmen(id: string): Promise<ArtBestaetigt> {
      await warte(300);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (beleg.vom_nutzer_geprueft || beleg.uebernahme === "ungeprueft" || beleg.frueherer_vertrag) {
        throw new ApiFehler("bereits_bestaetigt", "Aus diesem Dokument ist schon etwas übernommen. Die Art lässt sich hier nicht mehr ändern.");
      }
      return setzeArt(b, beleg, null);
    },

    async uebernahmeBestaetigen(id: string): Promise<UebernahmeBestaetigt> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (beleg.uebernahme !== "ungeprueft") {
        throw new ApiFehler("zustand_unmoeglich", "Dieses Dokument wartet nicht auf eine Bestätigung.");
      }
      speichere({ ...b, belege: b.belege.map((x) => (x.id === id ? { ...x, vom_nutzer_geprueft: true, uebernahme: "geprueft" as const } : x)) });
      const mv = b.objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse)).find((m) => m.beleg_id === id);
      return {
        beleg_id: id,
        dokumentart: beleg.dokumentart === "eigene_abrechnung" ? "eigene_abrechnung" : "mietvertrag",
        mietverhaeltnis_id: mv?.id ?? null,
        eigene_abrechnung_id: null,
      };
    },

    async vertragFrueherAblegen(id: string, eingabe: Ablageeingabe): Promise<Abgelegt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      /* Mit Auszug wie `legeAusgezogenAb` am Server (ADR 0223): Haus und
         Wohnung freiwillig, gefragt wird nach dem Stichtag. */
      const auszug = eingabe.auszug?.trim() || null;
      if (auszug) {
        const pruefung = auszugspruefungImNachbau(auszug, b.objekte.find((o) => o.id === eingabe.objekt_id));
        if (pruefung.art === "zukunft") throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, [pruefung.satz]);
        if (pruefung.art === "frage") {
          if (eingabe.auszug_noch_offen === true) {
            throw new ApiFehler("zustand_unmoeglich", "Nach Ihrer Angabe kann für die Zeit bis zum Auszug noch etwas offen sein. Dann wird der Vertrag übernommen, mit dem Auszug als Ende, und nicht abgelegt.");
          }
          if (eingabe.auszug_noch_offen !== false) throw new ApiFehler("auszug_frage", pruefung.satz, "auszug_noch_offen");
        }
        const objektId = eingabe.objekt_id ?? null;
        speichere({ ...b, belege: b.belege.map((x) => (x.id === id ? { ...x, frueherer_vertrag: true, ...(objektId ? { objekt_id: objektId } : {}) } : x)) });
        return {
          beleg_id: id, objekt_id: objektId, einheit_id: eingabe.einheit_id ?? null, nachfolger_id: null, auszug,
          auszug_noch_offen: pruefung.art === "frage" ? false : null,
        };
      }
      if (!eingabe.objekt_id || !eingabe.einheit_id || !/^\d{4}-\d{2}-\d{2}$/.test(eingabe.beginn ?? "")) {
        throw new ApiFehler("angaben_unvollstaendig", "Es fehlen Objekt, Einheit oder der Beginn des Vertrags als JJJJ-MM-TT.");
      }
      const haus = b.objekte.find((o) => o.id === eingabe.objekt_id);
      if (!haus) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      const wohnung = haus.einheiten.find((e) => e.id === eingabe.einheit_id);
      if (!wohnung) throw new ApiFehler("zustand_unmoeglich", "Diese Einheit gehört nicht zu dem genannten Objekt.", "einheit_id");
      const plan = planeZusammenlegungImNachbau({ beginn: eingabe.beginn as string, ende: null, mieter: "" }, wohnung.mietverhaeltnisse, haus);
      if (plan.art !== "frueherer_vertrag") {
        throw new ApiFehler(
          "zustand_unmoeglich",
          "Dieser Vertrag wird nicht als früherer abgelegt: die Einheit hat kein jüngeres Mietverhältnis, das vor dem Stichtag beginnt. Er gehört in den Bestand.",
        );
      }
      speichere({ ...b, belege: b.belege.map((x) => (x.id === id ? { ...x, frueherer_vertrag: true, objekt_id: haus.id } : x)) });
      return { beleg_id: id, objekt_id: haus.id, einheit_id: wohnung.id, nachfolger_id: plan.nachfolger_id };
    },

    /* Die gelesene eigene Abrechnung (ADR 0098), wie abrechnungsvorschlag()
       am Server: Kopf, Positionen mit Deutung, Befunde, Fundstellen. Die
       Kaesten kommen aus denselben Zeilen wie das Blatt in `vertragsblatt`. */
    async abrechnungsvorschlag(id: string): Promise<Abrechnungsvorschlag> {
      await warte(200);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (geltendeArt(beleg) !== "eigene_abrechnung") {
        throw new ApiFehler(
          "falsche_art",
          `Dieses Dokument ist ${beleg.dokumentart ? "als " + DOKUMENTART_TEXT[beleg.dokumentart] + " gelesen" : "noch nicht gelesen"}, keine eigene Abrechnung.`,
        );
      }
      const { objekt, kopf } = abrechnungskopf(b, beleg);
      const zeilen = abrechnungszeilen(kopf);
      const stelle = (zeile: string, sicherheit: number | null): Fundstelle => ({
        seite: 1,
        beleg_id: id,
        kasten: blattkasten(zeilen[zeile].y, zeilen[zeile].breite),
        sicherheit,
        woerter: zeilen[zeile].text.split(/\s+/).length,
        text: zeilen[zeile].text,
        art: "text",
      });
      const fundstellen: Record<string, Fundstelle> = {
        absender: stelle("absender", 0.97),
        objekt_strasse: stelle("anschrift", 0.96),
        einheit_bezeichnung: stelle("wohnung", 0.93),
        abrechnungszeitraum: stelle("zeitraum", 0.98),
        gesamtflaeche: stelle("gesamtflaeche", 0.95),
        vorauszahlung: stelle("vorauszahlung", 0.97),
        saldo: stelle("saldo", 0.97),
      };
      /* Die Variante "klar" ist durchweg klar gelesen (ADR 0216): nur Zeilen
         mit eindeutiger Kostenart und eindeutigem Schluessel, jede Zeile und
         die ganze Anschrift mit Fundstelle. Sonst wie bisher. */
      const klar = (beleg.original_dateiname ?? "").toLowerCase().includes("klar");
      const jahr = abrechnungsjahr(beleg);
      const auszug = (beleg.original_dateiname ?? "").toLowerCase().includes("auszug");
      const einzug = (beleg.original_dateiname ?? "").toLowerCase().includes("einzug");
      const zeilenliste = ABRECHNUNGSPOSITIONEN
        .map((p, i) => ({ p, zeile: `kostenart.${i + 1}`, i }))
        .filter(({ p }) => !klar || (p.code !== null && p.mehrdeutig.length === 0 && p.schluessel !== null));
      zeilenliste.forEach(({ zeile, i }, j) => {
        /* Die vierte Zeile schwach gelesen: Tabellenzeilen mit vielen Zahlen
           sind der gemessene Schwachpunkt. */
        fundstellen[`kostenart.${j + 1}`] = stelle(zeile, i === 3 && !klar ? 0.71 : 0.94);
      });
      if (klar) {
        fundstellen.objekt_hausnummer = stelle("anschrift", 0.96);
        fundstellen.objekt_plz = stelle("anschrift", 0.96);
        fundstellen.objekt_ort = stelle("anschrift", 0.96);
      }
      const absender = kopf.absender;
      const anzeigename = b.profil?.anzeigename?.trim() ?? "";
      const wieProfil = anzeigename
        ? absender.toLowerCase().includes(anzeigename.toLowerCase()) || anzeigename.toLowerCase().includes(absender.toLowerCase())
        : null;
      /* Wie am Server (Issue #622): der beantwortbare Hinweis, samt Schluessel
         und gespeicherter Antwort. */
      const absenderSchluessel = `abrechnung_anderer_absender:${absender.toLowerCase()}`;
      const absenderAntwort = b.hinweisantworten?.[id]?.[absenderSchluessel] ?? null;
      const wohnungVomBlatt = /wohnung-unsicher/i.test(beleg.original_dateiname ?? "") ? "Whg. 3" : kopf.wohnung;
      return {
        beleg_id: id,
        seitenzahl: 1,
        objekt_id: objekt?.id ?? null,
        vorauszahlungsaenderung: aenderungImMock(b, beleg),
        /* Wie am Server (ADR 0294): nur ohne Objekt am Dokument. */
        objekt_erkennung: objekt ? null : erkennungImMock(b),
        /* Die Wohnung wie am Server (Issue #740), vereinfacht
           (`wohnungserkennungImMock`), nur mit Objekt am Dokument. "wohnung-unsicher" im
           Dateinamen liest "Whg. 3". */
        ...(() => {
          if (!objekt) return { einheit_vorschlag: null, einheit_erkennung: null };
          const e = wohnungserkennungImMock(wohnungVomBlatt, objekt.einheiten, "Auf der Abrechnung", "anderes_waehlen");
          return { einheit_vorschlag: e.antwort === "sicher" ? e.kandidat : null, einheit_erkennung: e };
        })(),
        ist_eigene_abrechnung: true,
        /* Die Zusammenfassung (ADR 0279, Issue #656), im Nachbau nur bei einer
           ohne Karte uebernommenen und mit festen Betraegen: der Nachbau
           liest nichts. Wortlaut wie das Beispiel in lib/vertrag.ts. */
        zusammenfassung: beleg.uebernahme === "ungeprueft" ? {
          jahr: String(jahr), haus: `${objekt?.strasse ?? "Musterstraße"} ${objekt?.hausnummer ?? "12a"}`, wohnung: kopf.wohnung, mieter: null,
          gesamtkosten_cent: 440344, vorauszahlung_cent: 300000, saldo_cent: 140344, ohne_karte: true,
          satz: `Alle Angaben wurden zuverlässig gelesen. Die Betriebskostenabrechnung ${jahr} für ${objekt?.strasse ?? "Musterstraße"} ${objekt?.hausnummer ?? "12a"}, ${kopf.wohnung}, summierte sich auf 4.403,44 €. Nach 3.000 € Vorauszahlungen blieb eine Nachzahlung von 1.403,44 €.`,
        } : null,
        absender,
        absender_wie_profil: wieProfil,
        absender_geklaert: wieProfil === null ? null : wieProfil || absenderAntwort !== null,
        objekt_strasse: objekt?.strasse ?? "Musterstraße",
        objekt_hausnummer: objekt?.hausnummer ?? "12a",
        objekt_plz: objekt?.plz ?? "76133",
        objekt_ort: objekt?.ort ?? "Karlsruhe",
        einheit_bezeichnung: wohnungVomBlatt,
        zeitraum_von: `${jahr}-01-01`,
        zeitraum_bis: `${jahr}-12-31`,
        /* Ein Mieterwechsel im Jahr: "auszug" im Dateinamen gibt die erste
           Jahreshaelfte, "einzug" die zweite (ADR 0272, Issue #632). */
        nutzung_von: auszug ? `${jahr}-01-01` : einzug ? `${jahr}-07-01` : null,
        nutzung_bis: auszug ? `${jahr}-06-30` : einzug ? `${jahr}-12-31` : null,
        abgeloest_durch_jahr: abgeloesteJahre(b).get(id) ?? null,
        erstellt_am: `${jahr + 1}-06-15`,
        gesamtflaeche_hundertstel: 43500,
        /* "ohne-personen" im Dateinamen: die Abrechnung nennt keine, und die
           Vertraege schlagen eine Summe vor (ADR 0305, Issue #731). */
        personen_gesamt_hundertstel: /ohne-personen/i.test(beleg.original_dateiname ?? "") ? null : 600,
        personen_aus_vertraegen: (() => {
          const o = objekt ?? b.objekte[0];
          return /ohne-personen/i.test(beleg.original_dateiname ?? "") && o ? {
            objekt_id: o.id, art: "fest" as const, hundertstel: 300, vertraege: 2, nur_erfasste: true,
            ungepruefte: [{ mietverhaeltnis_id: "mv-ungeprueft", beleg_id: id, anschrift: { strasse: o.strasse, hausnummer: o.hausnummer, plz: o.plz, ort: o.ort } }],
          } : null;
        })(),
        einheiten_gesamt: Math.max(3, objekt?.einheiten.length ?? 0),
        bezugsgroesse_einheit_hundertstel: 7600,
        vorauszahlung_cent: 276000,
        saldo_cent: 18455,
        positionen: zeilenliste.map(({ p }) => ({
          kostenart_text: p.text,
          kostenart_code: p.code,
          kostenart_mehrdeutig: [...p.mehrdeutig],
          /* Wie am Server (ADR 0214, Issue #445): ohne Vorschlag ein Satz,
             warum. Wortlaut von Lasse, aus dem Issue. */
          kostenart_warum: p.code !== null ? null
            : p.mehrdeutig.length > 0
              /* Die Saetze des Servers aus dem Katalog (U21, #1192), ohne „Bitte“. */
              ? satzZu("kostenart_mehrere", { bezeichnung: p.text, kostenarten: p.mehrdeutig.map((c) => kostenart(c)?.bezeichnung ?? c).join(" oder ") })
              : satzZu("kostenart_nicht_zugeordnet", { bezeichnung: p.text }),
          schluessel_text: p.schluesselText,
          schluessel: p.schluessel,
          schluessel_mehrdeutig: [],
          schluessel_warum: p.warum,
          grundanteil_hundertstel: p.grundanteil,
          gesamt_cent: p.gesamt,
          betrag_einheit_cent: p.einheit,
          bezugsgroesse_gesamt_text: p.bezugGesamt,
          bezugsgroesse_einheit_text: p.bezugEinheit,
        })),
        befunde: [
          { feld: "kostenart.4", gewicht: "leicht", text: "Der Anteil der Einheit an Heizung und Warmwasser liegt über ihrem Flächenanteil. Bei Verteilung nach Verbrauch ist das möglich — bitte in der Abrechnung nachsehen." },
          ...(wieProfil === false
            ? [{
                feld: "absender",
                gewicht: "leicht" as const,
                art: "abrechnung_anderer_absender" as const,
                herkunft: "nur_auffaellig" as const,
                text: `Die Abrechnung nennt als Absender "${absender}", Ihr Profil einen anderen Namen.`,
                schluessel: absenderSchluessel,
                antwort: absenderAntwort,
                antworten: ["schreibt_fuer_mich", "bin_ich"],
              }]
            : []),
        ],
        konfidenz: 0.86,
        fehlend: [],
        fundstellen,
        /* Je Schluessel wie `fundstellen` (ADR 0216, #475). */
        sicherheiten: Object.fromEntries(Object.entries(fundstellen).map(([k, f]) => [k, { sicherheit: f.sicherheit, verankert: true }])),
        uebernahme: beleg.uebernahme ?? (beleg.vom_nutzer_geprueft ? "geprueft" : "nicht_uebernommen"),
        dieselbe_datei: beleg.dieselbe_datei ?? null,
        /* Wie am Server (Issue #621): nach der Uebernahme das Gespeicherte. */
        gespeichert: gespeicherteAbrechnungImMock(b.eigene_abrechnungen?.[id]),
      };
    },

    /* Wie uebernimmAbrechnung am Server: erst die Absagen, dann anlegen, dann
       den Beleg als geprueft vermerken. Aus dem Blatt entsteht nie eine
       Kostenzeile (ADR 0098) - hier wie dort. */
    /* Wie am Server (ADR 0391, #942): die Abrechnung liegt im Archiv, ihre
       Uebernahme und die Praxis, die sie gestiftet hat, fallen weg. */
    async abrechnungArchivieren(id: string): Promise<AbrechnungArchiviert> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const beleg = b.belege.find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const schon = (beleg as Beleg).abrechnung_im_archiv === true;
      const warUebernommen = Boolean((b.eigene_abrechnungen ?? {})[id]);
      let weggefallen = 0;
      const praxis = Object.fromEntries(Object.entries(b.umlagepraxis ?? {}).map(([k, zeilen]) => {
        const bleibt = zeilen.filter((z) => z.quelle_beleg_id !== id);
        weggefallen += zeilen.length - bleibt.length;
        return [k, bleibt];
      }));
      const eigene = { ...(b.eigene_abrechnungen ?? {}) };
      delete eigene[id];
      speichere({
        ...b,
        umlagepraxis: praxis,
        eigene_abrechnungen: eigene,
        belege: b.belege.map((x) => (x.id === id ? { ...x, abrechnung_im_archiv: true, vom_nutzer_geprueft: false, uebernahme: "nicht_uebernommen" as const, objekt_id: null } as MockBeleg : x)),
      });
      return { beleg_id: id, im_archiv: true, war_uebernommen: warUebernommen, praxis_weggefallen: weggefallen, ...(schon ? { schon_im_archiv: true } : {}) };
    },

    async abrechnungUebernehmen(id: string, eingabe: AbrechnungUebernahmeeingabe): Promise<AbrechnungUebernommen> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (geltendeArt(beleg) !== "eigene_abrechnung") {
        throw new ApiFehler(
          "falsche_art",
          beleg.dokumentart === null
            ? "Dieser Beleg ist noch nicht gelesen."
            : `Dieser Beleg ist als ${DOKUMENTART_TEXT[beleg.dokumentart]} eingeordnet und nicht als eigene Abrechnung.`,
        );
      }
      if (beleg.vom_nutzer_geprueft) {
        throw new ApiFehler("bereits_bestaetigt", "Dieses Dokument ist bereits übernommen.");
      }
      if (beleg.uebernahme === "ungeprueft") {
        throw new ApiFehler("bereits_bestaetigt", "Diese Abrechnung ist bereits übernommen und wartet auf Ihre Bestätigung in der Umlage.");
      }
      /* Ohne Karte (ADR 0216), vereinfacht: eine Wohnung waehlt nur, wer das
         Blatt gesehen hat. */
      if (eingabe.angesehen === false && eingabe.einheit_id) {
        throw new ApiFehler("nicht_klar_gelesen", "Diese Abrechnung lässt sich nicht ohne Prüfung übernehmen.", undefined, undefined, { unklar: ["einheit"] });
      }
      const maengel = abrechnungsmaengel(eingabe);
      if (maengel.length) {
        throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, maengel);
      }
      if (!b.objekte.some((o) => o.id === eingabe.objekt_id)) {
        throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      }
      /* Der Nutzungszeitraum, wie am Server (ADR 0272): beide oder keiner,
         und im Abrechnungszeitraum. Zwei Abrechnungen derselben Wohnung
         duerfen sich nicht ueberschneiden; leer heisst der ganze Zeitraum. */
      const nVon = eingabe.nutzung_von ?? null;
      const nBis = eingabe.nutzung_bis ?? null;
      if ((nVon === null) !== (nBis === null)) {
        throw new ApiFehler("regel_verletzt", "Der Nutzungszeitraum braucht Anfang und Ende, oder keines von beiden.", "nutzung_von");
      }
      if (nVon !== null && nBis !== null && (nVon < eingabe.zeitraum_von || nBis > eingabe.zeitraum_bis || nBis < nVon)) {
        throw new ApiFehler("regel_verletzt", "Der Nutzungszeitraum muss im Abrechnungszeitraum liegen.", "nutzung_von");
      }
      if (eingabe.einheit_id) {
        const von = nVon ?? eingabe.zeitraum_von;
        const bis = nBis ?? eingabe.zeitraum_bis;
        const vorhanden = Object.values(b.eigene_abrechnungen ?? {}).find((e) =>
          e.einheit_id === eingabe.einheit_id
          && (e.nutzung_von ?? e.zeitraum_von) <= bis && von <= (e.nutzung_bis ?? e.zeitraum_bis));
        if (vorhanden) {
          const zeit = vorhanden.nutzung_von && vorhanden.nutzung_bis
            ? `den Nutzungszeitraum ${datumText(vorhanden.nutzung_von)} bis ${datumText(vorhanden.nutzung_bis)}`
            : `den Zeitraum ${datumText(vorhanden.zeitraum_von)} bis ${datumText(vorhanden.zeitraum_bis)}`;
          throw new ApiFehler(
            "ueberschneidung",
            /* Wortlaut wie `abrechnungSchonDa` in lib/server/eigene-abrechnung.ts. */
            `Für diese Einheit ist für ${zeit} schon eine Abrechnung übernommen. `
              + "Ist diese hier eine berichtigte Fassung, nehmen Sie die Übernahme der alten zurück. "
              + "Gehört sie zu einem anderen Mieter, tragen Sie seinen Nutzungszeitraum ein.",
            "nutzung_von",
          );
        }
      }
      const eigeneAbrechnungId = neueKennung();
      /* Mit Karte bestaetigt der Server die Praxis im selben Aufruf und meldet
         sie als `praxis` (#1178, Punkt 4; `praxisAusUebernahme` in
         lib/server/eigene-abrechnung.ts), vereinfacht: je Kostenart der Zeile
         der Schluessel; ausgelassen werden Direktzuordnung ohne Einheit und
         dieselbe Kostenart zweimal mit anderem Schluessel (die erste gilt). */
      const praxisJahr = Number(eingabe.zeitraum_bis.slice(0, 4));
      const praxisSchluessel = `${eingabe.objekt_id}:${praxisJahr}`;
      const praxisBisher = (b.umlagepraxis ?? {})[praxisSchluessel] ?? [];
      const praxisZeilen: (PraxiszeileEingang & { bestaetigt_am?: string })[] = [];
      const ausgelassen: NonNullable<AbrechnungUebernommen["praxis"]>["ausgelassen"] = [];
      if (eingabe.angesehen !== false) {
        for (const p of eingabe.positionen) {
          const codes = p.kostenart_codes ?? [];
          if (codes.length === 0 || !p.schluessel) continue;
          if (p.schluessel === "direktzuordnung" && !eingabe.einheit_id) {
            ausgelassen.push({ kostenart_text: p.kostenart_text, kostenart_code: codes[0], grund: "ohne_wohnung" });
            continue;
          }
          for (const code of codes) {
            const vorher = praxisZeilen.find((z) => z.kostenart_code === code);
            if (vorher) {
              if (vorher.schluessel !== p.schluessel) ausgelassen.push({ kostenart_text: p.kostenart_text, kostenart_code: code, grund: "doppelt" });
              continue;
            }
            praxisZeilen.push({
              kostenart_code: code,
              schluessel: p.schluessel as PraxiszeileEingang["schluessel"],
              grundanteil_hundertstel: p.grundanteil_hundertstel ?? null,
              herkunft: "eigene_abrechnung",
              quelle_beleg_id: id,
              begruendung: "in der Abrechnung geprüft",
              einheit_id: p.schluessel === "direktzuordnung" ? eingabe.einheit_id ?? null : null,
              bestaetigt_am: new Date().toISOString(),
            });
          }
        }
      }
      const praxis: AbrechnungUebernommen["praxis"] = eingabe.angesehen === false ? undefined : {
        objekt_id: eingabe.objekt_id,
        jahr: praxisJahr,
        bestaetigt: praxisZeilen.map((z) => ({
          kostenart_code: z.kostenart_code,
          schluessel: z.schluessel,
          vorher: praxisBisher.find((x) => x.kostenart_code === z.kostenart_code)?.schluessel ?? null,
        })),
        bleibt: [],
        ausgelassen,
        fehler: null,
      };
      speichere({
        ...b,
        ...(praxisZeilen.length > 0 ? {
          umlagepraxis: {
            ...(b.umlagepraxis ?? {}),
            [praxisSchluessel]: [...praxisBisher.filter((z) => !praxisZeilen.some((n) => n.kostenart_code === z.kostenart_code)), ...praxisZeilen],
          },
        } : {}),
        eigene_abrechnungen: { ...(b.eigene_abrechnungen ?? {}), [id]: { ...eingabe, eigene_abrechnung_id: eigeneAbrechnungId, beleg_id: id } },
        belege: b.belege.map((x) => (x.id === id ? {
          ...x,
          /* Ohne Karte bleibt das Blatt ungeprueft, bis die Umlage es
             bestaetigt (ADR 0206, ADR 0216). */
          ...(eingabe.angesehen === false
            ? { vom_nutzer_geprueft: false, uebernahme: "ungeprueft" as const }
            : { vom_nutzer_geprueft: true, uebernahme: "geprueft" as const }),
          objekt_id: eingabe.objekt_id,
        } : x)),
      });
      return { beleg_id: id, eigene_abrechnung_id: eigeneAbrechnungId, positionen: eingabe.positionen.length, angesehen: eingabe.angesehen !== false, ...(praxis ? { praxis } : {}) };
    },

    /* Wie berichtigeAbrechnung am Server (ADR 0240, ADR 0263), vereinfacht:
       was fehlt, bleibt; eine Zeile wird ueber ihren Text gefunden; ein
       Hauswechsel nimmt die Wohnung mit und laesst die Praxis des alten
       Hauses aus diesem Blatt wegfallen. Bestaetigt nichts. */
    /* Wie `benenneVonHand` am Server (ADR 0277): leer oder null setzt
       zurueck, nur am Kopf, Steuerzeichen weist er ab. */
    async belegUmbenennen(id: string, name: string | null): Promise<BelegUmbenannt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const kopf = b.belege.find((x) => x.id === id) as MockBeleg | undefined;
      if (!kopf) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (kopf.teil_von) throw new ApiFehler("zustand_unmoeglich", "Umbenannt wird ein Dokument an seiner ersten Datei; diese Datei hängt an einer anderen.");
      const neu = (name ?? "").trim();
      if (/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/.test(neu)) {
        throw new ApiFehler("rumpf_ungueltig", "Der Name enthält Zeichen, die sich nicht anzeigen lassen.", "name");
      }
      const namen = { ...(b.namen_von_hand ?? {}) };
      if (neu === "") delete namen[id];
      else namen[id] = neu;
      speichere({ ...b, namen_von_hand: namen });
      const x = belege(lade()).find((y) => y.id === id)!;
      return { beleg_id: id, name: x.name, name_von_hand: x.name_von_hand === true, name_nach_regel: x.name_nach_regel ?? x.name };
    },

    /* Wie `legeBeimMietverhaeltnisAb` am Server (ADR 0480, Punkt 6): nur ein
       Dokument ohne Wirkung, nur am Kopf; das Objekt folgt dem Mietverhaeltnis. */
    async dokumentAblegen(id: string, mietverhaeltnisId: string | null): Promise<Dokumentabgelegt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const kopf = b.belege.find((x) => x.id === id) as MockBeleg | undefined;
      if (!kopf) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (kopf.teil_von) throw absage("zustand_unmoeglich", "angehaengte_seite", {});
      const art = kopf.bestaetigte_art ?? kopf.dokumentart ?? null;
      const mitWirkung = art === null || ["mietvertrag", "mietanpassung", "eigene_abrechnung"].includes(art)
        || DOKUMENTGRUPPE[art as Dokumentart] === "rechnung";
      if (mietverhaeltnisId !== null && mitWirkung) throw absage("zustand_unmoeglich", "ablage_nur_ohne_wirkung", {}, "mietverhaeltnis_id");
      const ablage = { ...(b.ablage ?? {}) };
      let objektId = kopf.objekt_id ?? null;
      if (mietverhaeltnisId === null) delete ablage[id];
      else {
        const haus = b.objekte.find((o) => o.einheiten.some((e) => e.mietverhaeltnisse.some((m) => m.id === mietverhaeltnisId)));
        if (!haus) throw absage("rumpf_ungueltig", "gibt_es_nicht_mehr", { gegenstand: "mietverhaeltnis" }, "mietverhaeltnis_id");
        ablage[id] = mietverhaeltnisId;
        objektId = haus.id;
      }
      speichere({ ...b, ablage, belege: b.belege.map((x) => (x.id === id ? { ...x, objekt_id: objektId } : x)) });
      return { beleg_id: id, mietverhaeltnis_id: mietverhaeltnisId, objekt_id: objektId };
    },

    async abrechnungBerichtigen(id: string, berichtigung: AbrechnungBerichtigung): Promise<AbrechnungBerichtigt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const bisher = b.eigene_abrechnungen?.[id];
      const beleg = b.belege.find((x) => x.id === id);
      /* Getrennt wie am Server (lib/server/eigene-abrechnung.ts): fehlt das
         Dokument, gibt es es nicht mehr; fehlt nur die Uebernahme, ist die
         Abrechnung noch nicht uebernommen. */
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (!bisher) throw absage("zustand_unmoeglich", "noch_nicht_uebernommen", { gegenstand: "abrechnung" });
      const maengel: string[] = [];
      const datum = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
      const neuesHaus = berichtigung.objekt_id !== undefined && berichtigung.objekt_id !== bisher.objekt_id ? berichtigung.objekt_id : null;
      if (berichtigung.objekt_id === null) maengel.push("Das Objekt lässt sich nicht leeren.");
      const haus = b.objekte.find((o) => o.id === (neuesHaus ?? bisher.objekt_id));
      if (neuesHaus && !haus) maengel.push("Dieses Objekt gibt es nicht.");
      if (neuesHaus && bisher.einheit_id && berichtigung.einheit_id === undefined) {
        maengel.push("Das Objekt wechselt: bitte die Einheit im neuen Objekt nennen, oder keine.");
      }
      const einheit = berichtigung.einheit_id !== undefined ? berichtigung.einheit_id : (neuesHaus ? null : bisher.einheit_id ?? null);
      if (einheit && !haus?.einheiten.some((e) => e.id === einheit)) maengel.push("Diese Einheit gehört nicht zu dem Objekt.");
      const von = berichtigung.zeitraum_von ?? bisher.zeitraum_von;
      const bis = berichtigung.zeitraum_bis ?? bisher.zeitraum_bis;
      if (!datum(von) || !datum(bis)) maengel.push("Der Abrechnungszeitraum hat nicht die Form JJJJ-MM-TT.");
      else if (bis < von) maengel.push("Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.");
      for (const p of berichtigung.positionen ?? []) {
        if (!bisher.positionen.some((x) => x.kostenart_text === p.kostenart_text)) {
          maengel.push(`Eine Zeile „${p.kostenart_text}“ gibt es in dieser Abrechnung nicht.`);
        }
      }
      if (maengel.length) throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, maengel);

      const geaendert: string[] = [];
      const neu = { ...bisher };
      const setze = <K extends "objekt_id" | "einheit_id" | "zeitraum_von" | "zeitraum_bis" | "vorauszahlung_cent" | "saldo_cent">(k: K, w: (typeof bisher)[K]) => {
        if ((bisher[k] ?? null) !== (w ?? null)) {
          neu[k] = w;
          geaendert.push(k);
        }
      };
      if (neuesHaus) setze("objekt_id", neuesHaus);
      setze("einheit_id", einheit);
      setze("zeitraum_von", von);
      setze("zeitraum_bis", bis);
      if (berichtigung.vorauszahlung_cent !== undefined) setze("vorauszahlung_cent", berichtigung.vorauszahlung_cent);
      if (berichtigung.saldo_cent !== undefined) setze("saldo_cent", berichtigung.saldo_cent);
      /* Der Nutzungszeitraum, beide zusammen (ADR 0272, #632). */
      if (berichtigung.nutzung_von !== undefined || berichtigung.nutzung_bis !== undefined) {
        const nVon = berichtigung.nutzung_von ?? null;
        const nBis = berichtigung.nutzung_bis ?? null;
        if ((nVon === null) !== (nBis === null)) {
          throw new ApiFehler("rumpf_ungueltig", "Der Nutzungszeitraum braucht Anfang und Ende, oder keines von beiden.", "nutzung_von");
        }
        if ((bisher.nutzung_von ?? null) !== nVon || (bisher.nutzung_bis ?? null) !== nBis) {
          neu.nutzung_von = nVon;
          neu.nutzung_bis = nBis;
          geaendert.push("nutzung_von", "nutzung_bis");
        }
      }
      /* Kostenart, Schluessel, nachgetragene und entfernte Zeilen (ADR 0309,
         #732), vereinfacht wie am Server: dieselben Absagen, die Praxis nur
         als Antwort, ohne sie zu schreiben. */
      const entfernen = berichtigung.entfernte_positionen ?? [];
      if (entfernen.some((t) => (berichtigung.positionen ?? []).some((p) => p.kostenart_text === t))) {
        throw new ApiFehler("rumpf_ungueltig", "Eine Zeile lässt sich nicht zugleich entfernen und berichtigen.", "entfernte_positionen");
      }
      for (const t of entfernen) {
        const x = bisher.positionen.find((y) => y.kostenart_text === t);
        if (!x || !(x as { von_hand?: boolean }).von_hand) {
          throw new ApiFehler("rumpf_ungueltig", `„${t}“ ist eine gelesene Zeile und lässt sich nicht entfernen.`, "entfernte_positionen");
        }
      }
      for (const n of berichtigung.neue_positionen ?? []) {
        if (bisher.positionen.some((y) => y.kostenart_text.trim().toLowerCase() === n.kostenart_text.trim().toLowerCase())) {
          throw new ApiFehler("rumpf_ungueltig", `„${n.kostenart_text}“ steht schon in der Abrechnung.`, "neue_positionen");
        }
      }
      const bestaetigt: { kostenart_code: string; schluessel: import("@/lib/vertrag").Umlageschluessel; vorher: import("@/lib/vertrag").Umlageschluessel | null }[] = [];
      neu.positionen = bisher.positionen.filter((x) => !entfernen.includes(x.kostenart_text)).map((x) => {
        const p = (berichtigung.positionen ?? []).find((y) => y.kostenart_text === x.kostenart_text);
        if (!p) return x;
        const z = { ...x };
        for (const f of ["gesamt_cent", "betrag_einheit_cent"] as const) {
          if (p[f] !== undefined && (x[f] ?? null) !== (p[f] ?? null)) {
            z[f] = p[f] ?? null;
            geaendert.push(`position.${x.kostenart_text}.${f}`);
          }
        }
        if (p.kostenart_codes !== undefined) {
          z.kostenart_codes = [...p.kostenart_codes];
          z.kostenart_code = p.kostenart_codes.length === 1 ? p.kostenart_codes[0] : null;
          geaendert.push(`position.${x.kostenart_text}.kostenart_codes`);
        }
        if (p.schluessel !== undefined && (x.schluessel ?? null) !== (p.schluessel ?? null)) {
          z.schluessel = p.schluessel ?? null;
          geaendert.push(`position.${x.kostenart_text}.schluessel`);
        }
        if ((p.kostenart_codes !== undefined || p.schluessel !== undefined) && z.schluessel) {
          for (const code of z.kostenart_codes ?? (z.kostenart_code ? [z.kostenart_code] : [])) {
            bestaetigt.push({ kostenart_code: code, schluessel: z.schluessel, vorher: x.schluessel ?? null });
          }
        }
        return z;
      });
      for (const n of berichtigung.neue_positionen ?? []) {
        neu.positionen.push({
          kostenart_text: n.kostenart_text, kostenart_code: n.kostenart_codes.length === 1 ? n.kostenart_codes[0] : null, kostenart_codes: [...n.kostenart_codes],
          schluessel_text: null, schluessel: n.schluessel, grundanteil_hundertstel: null,
          gesamt_cent: n.gesamt_cent ?? null, betrag_einheit_cent: n.betrag_einheit_cent ?? null,
          bezugsgroesse_text: null, bezugsgroesse_gesamt_text: null,
          von_hand: true,
        } as import("@/lib/vertrag").AbrechnungPositionEingang);
        geaendert.push(`position.${n.kostenart_text}`);
        for (const code of n.kostenart_codes) bestaetigt.push({ kostenart_code: code, schluessel: n.schluessel, vorher: null });
      }
      for (const t of entfernen) geaendert.push(`position.${t}`);
      const mitPraxis = bestaetigt.length > 0 || entfernen.length > 0;

      let weggefallen: number | undefined;
      let praxis = b.umlagepraxis ?? {};
      if (neuesHaus) {
        weggefallen = 0;
        praxis = Object.fromEntries(Object.entries(praxis).map(([k, zeilen]) => {
          if (!k.startsWith(`${bisher.objekt_id}:`)) return [k, zeilen];
          const bleibt = zeilen.filter((z) => z.quelle_beleg_id !== id);
          weggefallen! += zeilen.length - bleibt.length;
          return [k, bleibt];
        }));
      }
      speichere({
        ...b,
        umlagepraxis: praxis,
        eigene_abrechnungen: { ...(b.eigene_abrechnungen ?? {}), [id]: neu },
        belege: b.belege.map((x) => (x.id === id && neuesHaus ? { ...x, objekt_id: neuesHaus } : x)),
      });
      return {
        beleg_id: id,
        eigene_abrechnung_id: bisher.eigene_abrechnung_id,
        geaendert,
        ...(weggefallen !== undefined ? { praxis_weggefallen: weggefallen } : {}),
        uebernahme: beleg.uebernahme ?? (beleg.vom_nutzer_geprueft ? "geprueft" : "nicht_uebernommen"),
        ...(mitPraxis ? {
          praxis: { objekt_id: neu.objekt_id, jahr: Number(neu.zeitraum_bis.slice(0, 4)), bestaetigt, bleibt: [], ausgelassen: [], fehler: null },
          rechenprobe: null,
        } : {}),
      };
    },

    /* Die Praxis des Hauses fuer ein Jahr aus den uebernommenen Blaettern.
       Das Zusammenfassen (Mehrheitsschluessel je Kostenart, Proben) ist ein
       kleiner Nachbau von fasseBlaetterZusammen() aus lib/beleg/praxis.ts;
       die Vorlage daraus macht der Kern selbst (`vorlagen`, ADR 0097). Das
       Jahr eines Blattes ist das seines Zeitraumendes, wie am Server. */
    /* Wie `berichtigeAnschrift` am Server: nur nach der Erkennung fuer dieses
       Dokument, nur Postleitzahl und Ort, nur am Kandidaten. */
    async objektAnschriftBerichtigen(objektId: string, belegId: string): Promise<AnschriftBerichtigt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === belegId);
      if (!beleg || beleg.objekt_id) throw new ApiFehler("nicht_berichtigbar", "Nach diesem Dokument lässt sich am Objekt nichts berichtigen.");
      const vorher = erkennungImMock(b);
      const zu = vorher.abweichungen.filter((a): a is Abweichung & { feld: "plz" | "ort" } => a.feld === "plz" || a.feld === "ort");
      if (!vorher.berichtigen || vorher.kandidat !== objektId || zu.length === 0) {
        throw new ApiFehler("nicht_berichtigbar", "Nach diesem Dokument lässt sich an diesem Objekt nichts berichtigen.");
      }
      speichere({
        ...b,
        objekte: b.objekte.map((o) => (o.id !== objektId ? o : { ...o, ...Object.fromEntries(zu.map((a) => [a.feld, a.gelesen])) })),
      });
      return { objekt_id: objektId, berichtigt: zu.map((a) => a.feld), erkennung: erkennungImMock(lade()) };
    },

    async umlagepraxisVorschlag(objektId: string, jahr: number): Promise<Praxisvorschlag> {
      await warte(200);
      const b = lade();
      verlangeSitzung(b);
      const blaetter = Object.values(b.eigene_abrechnungen ?? {}).filter(
        (e) => e.objekt_id === objektId && Number(e.zeitraum_bis.slice(0, 4)) === jahr,
      );
      if (blaetter.length === 0) return { objekt_id: objektId, jahr, blaetter: 0, zeilen: [], proben: [] };

      type Zeile = Parameters<typeof vorlagen>[0]["zeilen"][number];
      const gruppen = new Map<string, { text: string; codes: string[]; positionen: { schluessel: Positionsschluessel | null; schluesselText: string | null; grundanteil: number | null; gesamt: number | null; einheit: number | null; blatt: string; wohnung: string | null }[] }>();
      for (const blatt of blaetter) {
        for (const p of blatt.positionen) {
          /* Seit ADR 0215 kann eine Zeile mehrere Kostenarten tragen. Die
             Liste hat Vorrang, sonst gilt der einzelne Code als Liste. */
          const codes = [...(p.kostenart_codes ?? (p.kostenart_code ? [p.kostenart_code] : []))].sort();
          const schluessel = codes.length > 0 ? codes.join("+") : p.kostenart_text.trim().toLowerCase();
          const g = gruppen.get(schluessel) ?? { text: p.kostenart_text, codes, positionen: [] };
          g.positionen.push({ schluessel: p.schluessel, schluesselText: p.schluessel_text, grundanteil: p.grundanteil_hundertstel, gesamt: p.gesamt_cent, einheit: p.betrag_einheit_cent, blatt: blatt.beleg_id, wohnung: blatt.einheit_id ?? null });
          gruppen.set(schluessel, g);
        }
      }
      const proben: Probe[] = [];
      const einheitenGesamt = Math.max(0, ...blaetter.map((x) => x.einheiten_gesamt ?? 0));
      if (einheitenGesamt > blaetter.length) proben.push({ art: "blatt_fehlt", blaetter: blaetter.length, einheiten: einheitenGesamt });
      const zeilen: Zeile[] = [...gruppen.values()].map((g) => {
        const zaehlung = new Map<string, { schluessel: Positionsschluessel; blaetter: string[] }>();
        for (const p of g.positionen) {
          if (p.schluessel === null) continue;
          const z = zaehlung.get(p.schluessel) ?? { schluessel: p.schluessel, blaetter: [] };
          z.blaetter.push(p.blatt);
          zaehlung.set(p.schluessel, z);
        }
        const sortiert = [...zaehlung.values()].sort((x, y) => y.blaetter.length - x.blaetter.length);
        const mehrheit = sortiert[0] ?? null;
        const geteilt = sortiert.length > 1 && sortiert[0].blaetter.length === sortiert[1].blaetter.length;
        /* Kein Blatt nennt einen Schluessel: die Blaetter sind sich einig -
           dass nichts dasteht. "Ohne Mehrheit" hiesse, sie widerspraechen sich. */
        const einigkeit: Zeile["einigkeit"] =
          sortiert.length === 0 ? { art: "einig" }
          : geteilt ? { art: "ohne_mehrheit", werte: sortiert.map((s) => s.schluessel) }
          : sortiert.length === 1 ? { art: "einig" }
          : { art: "mehrheit", abweichendeBlaetter: sortiert.slice(1).flatMap((s) => s.blaetter) };
        const gesamt = g.positionen.find((p) => p.gesamt !== null)?.gesamt ?? null;
        const einheitenSumme = g.positionen.reduce((s, p) => s + (p.einheit ?? 0), 0);
        const vollstaendig = g.positionen.every((p) => p.einheit !== null);
        if (gesamt !== null && vollstaendig && einheitenGesamt <= blaetter.length && einheitenSumme < gesamt) {
          proben.push({ art: "summe_unter_gesamt", kostenart: g.text, fehlbetragCent: gesamt - einheitenSumme, gesamtCent: gesamt });
        }
        /* Die Einheit einer Direktzuordnung, wie `eineWohnung` am Server
           (lib/beleg/praxis.ts): genau eine ueber alle Blaetter, sonst keine.
           Ohne sie belegt `vorlagen` die Direktzuordnung nicht vor. Seit dem
           2026-10-05 (#657): vorher fehlte sie hier, und der Mock schlug nie
           eine Direktzuordnung vor. */
        const direktEinheiten = new Set(g.positionen.filter((p) => p.schluessel === "direktzuordnung").map((p) => p.wohnung));
        const einheitId = direktEinheiten.size === 1 ? [...direktEinheiten][0] : null;
        return {
          kostenartText: g.text,
          kostenartCode: g.codes.length === 1 ? g.codes[0] : null,
          kostenartCodes: g.codes,
          schluessel: !mehrheit || geteilt ? null : mehrheit.schluessel,
          einheitId,
          grundanteilHundertstel: g.positionen.find((p) => p.grundanteil !== null)?.grundanteil ?? null,
          schluesselText: g.positionen.find((p) => p.schluesselText)?.schluesselText ?? null,
          gesamtCent: gesamt,
          aufBlaettern: g.positionen.length,
          vonBlaettern: blaetter.length,
          /* Welche Blaetter das sind, damit "Blatt ansehen" auf das richtige
             zeigt. ADR 0097 macht die Vorbelegung davon abhaengig. */
          quelleBelegIds: g.positionen.map((p) => p.blatt),
          betraegeVollstaendig: vollstaendig,
          einigkeit,
        };
      });
      /* Was bisher galt: nur fruehere Jahre, damit eine Bestaetigung fuer
         dasselbe Jahr beim Neuladen nicht als Wechsel gegen sich selbst gilt. */
      const bisher = geltendeFuer(jahr - 1, geltendePraxisAus(b, objektId));
      /* Die gespeicherten Werte je Blatt, wie `eckdatenAus` am Server
         (Issue #476). Ungeprueft ist ein Blatt, dessen Beleg noch nicht als
         geprueft gilt. */
      const eckdaten: Blatteckdaten[] = blaetter.map((x) => ({
        beleg_id: x.beleg_id,
        eigene_abrechnung_id: x.eigene_abrechnung_id,
        einheit_id: x.einheit_id ?? null,
        zeitraum_von: x.zeitraum_von,
        zeitraum_bis: x.zeitraum_bis,
        vorauszahlung_cent: x.vorauszahlung_cent ?? null,
        saldo_cent: x.saldo_cent ?? null,
        uebernahme: b.belege.find((y) => y.id === x.beleg_id)?.vom_nutzer_geprueft === false ? "ungeprueft" : "geprueft",
        positionen: x.positionen.map((p) => ({
          kostenart_text: p.kostenart_text,
          kostenart_codes: [...(p.kostenart_codes ?? (p.kostenart_code ? [p.kostenart_code] : []))].sort(),
          schluessel_text: p.schluessel_text ?? null,
          schluessel: (p.schluessel ?? null) as Blatteckdaten["positionen"][number]["schluessel"],
          grundanteil_hundertstel: p.grundanteil_hundertstel ?? null,
          gesamt_cent: p.gesamt_cent ?? null,
          betrag_einheit_cent: p.betrag_einheit_cent ?? null,
        })),
      }));
      return { objekt_id: objektId, jahr, blaetter: blaetter.length, zeilen: vorlagen({ jahr, zeilen, bisher, beanstandet: [] }), proben, eckdaten };
    },

    /* Die Bestaetigung: Maengel wie am Server, dann je Kostenart ein Upsert
       fuer dieses Jahr - ein zweiter Aufruf berichtigt. */
    async umlagepraxisBestaetigen(objektId: string, jahr: number, eingabe: PraxisUebernahmeeingabe): Promise<PraxisUebernommen> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      if (!Number.isSafeInteger(jahr) || jahr < 1900 || jahr > 2200) throw new ApiFehler("rumpf_ungueltig", "Das Jahr fehlt oder ist keines.");
      const maengel = praxismaengel({ ...eingabe, jahr });
      if (maengel.length) {
        throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, maengel);
      }
      const schluessel = `${objektId}:${jahr}`;
      const bisher = (b.umlagepraxis ?? {})[schluessel] ?? [];
      /* Der Zeitstempel kommt am Server aus `default now()` (Migration 0039).
         Hier wird er beim Bestaetigen gesetzt, weil `umlagepraxisStand` ihn
         herausgibt und ADR 0097 die Vorbelegung davon abhaengig macht. */
      const gesetzt = eingabe.zeilen
        .filter((z, i) => eingabe.zeilen.findIndex((x) => x.kostenart_code === z.kostenart_code) === i)
        .map((z) => ({ ...z, bestaetigt_am: new Date().toISOString() }));
      const neu = [...bisher.filter((z) => !eingabe.zeilen.some((n) => n.kostenart_code === z.kostenart_code)), ...gesetzt];
      /* Bestaetigt werden nur die genannten Blaetter dieses Hauses und Jahres,
         die noch ungeprueft sind - wie am Server (ADR 0216, Issue #476). */
      const gesehen = new Set(eingabe.gesehene_blaetter ?? []);
      const bestaetigte = Object.values(b.eigene_abrechnungen ?? {})
        .filter((e) => e.objekt_id === objektId && Number(e.zeitraum_bis.slice(0, 4)) === jahr && gesehen.has(e.beleg_id))
        .map((e) => e.beleg_id)
        .filter((id) => b.belege.find((x) => x.id === id)?.vom_nutzer_geprueft === false);
      speichere({
        ...b,
        umlagepraxis: { ...(b.umlagepraxis ?? {}), [schluessel]: neu },
        belege: b.belege.map((x) => (bestaetigte.includes(x.id) ? { ...x, vom_nutzer_geprueft: true, uebernahme: "geprueft" as const } : x)),
      });
      return { objekt_id: objektId, jahr, zeilen: eingabe.zeilen.length, bestaetigte_blaetter: bestaetigte };
    },

    /* Was fuer dieses Haus GILT, nicht was die Blaetter vorschlagen. Dieselbe
       Auswahlregel wie am Server: `geltendeFuer` aus lib/umlagepraxis.ts, die
       juengste Zeile je Kostenart bis zum Stichjahr. Ohne Jahr das laufende.

       Ein Bestand aus der Zeit vor dem 2026-09-20 hat kein `bestaetigt_am`;
       dann bleibt es leer, und die Oberflaeche darf mit einer solchen Zeile
       nicht vorbelegen (ADR 0097). */
    /* `belegId` nimmt der Nachbau an und baut daraus nichts: die Vorlagen aus
       der alten Abrechnung und vom Messdienst kennt nur der Server (ADR 0254). */
    async umlagepraxisStand(objektId: string, jahr?: number): Promise<Praxisstand> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const stichjahr = jahr ?? new Date().getFullYear();
      const alle: GeltendeZeile[] = Object.entries(b.umlagepraxis ?? {})
        .filter(([s]) => s.startsWith(`${objektId}:`))
        .flatMap(([s, zeilen]) => {
          const giltAbJahr = Number(s.slice(objektId.length + 1));
          return zeilen.map((z) => ({
            kostenartCode: z.kostenart_code,
            schluessel: z.schluessel,
            giltAbJahr,
            grundanteilHundertstel: z.grundanteil_hundertstel ?? null,
            herkunft: z.herkunft,
            quelleBelegId: z.quelle_beleg_id ?? null,
            bestaetigtAm: z.bestaetigt_am ?? "",
            begruendung: z.begruendung,
          }));
        });
      return { objekt_id: objektId, jahr: stichjahr, zeilen: geltendeFuer(stichjahr, alle) };
    },

    async uploadStufenLesen(): Promise<Stufenabschluss[]> {
      await warte(60);
      return lade().stufen;
    },

    /* Einmalig und idempotent, wie am Server: der erste Zeitstempel bleibt,
       ein Zuruecknehmen gibt es nicht. */
    async uploadStufeAbschliessen(stufe: Uploadart): Promise<Stufenabschluss> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const vorhanden = b.stufen.find((s) => s.stufe === stufe);
      if (vorhanden) return vorhanden;
      const abschluss: Stufenabschluss = { stufe, abgeschlossen_am: new Date().toISOString() };
      speichere({ ...b, stufen: [...b.stufen, abschluss] });
      return abschluss;
    },

    /* „Reparatur, trage ich selbst“ im Nachbau (ADR 0495, Punkt 7): eine
       Position Instandhaltung, nicht umlagefaehig, die Summe der Positionen.
       Der Nachbau darf rechnen; die Oberflaeche nicht. */
    async belegSelbstTragen(id: string, eingabe: Belegeingabe): Promise<BelegGespeichert> {
      const ps = eingabe.positionen;
      const summe = ps.reduce((s, p) => s + (p.betrag_cent ?? 0), 0);
      const von = ps.map((p) => p.leistungszeitraum_von).filter((x): x is string => !!x).sort()[0] ?? null;
      const bis = ps.map((p) => p.leistungszeitraum_bis).filter((x): x is string => !!x).sort().reverse()[0] ?? null;
      const eine = { ...ps[0], kostenart_code: "instandhaltung", betrag_cent: summe, leistungszeitraum_von: von, leistungszeitraum_bis: bis, umlageschluessel: "nicht_umlagefaehig" as const, einheit_id: null, klaerung_antwort: "" as const };
      return this.belegSpeichern(id, { ...eingabe, vom_nutzer_geprueft: true, positionen: [eine] });
    },
    async belegSpeichern(id: string | null, eingabe: Belegeingabe, optionen?: { neuUebernehmen?: boolean; neueKennung?: string }): Promise<BelegGespeichert> {
      await warte(150);
      const b = lade();
      verlangeSitzung(b);
      for (const p of eingabe.positionen) {
        /* Nicht umgelegt darf die Kostenart leer sein (ADR 0495, #1645). */
        if (!(p.kostenart_code === "" && p.umlageschluessel === "nicht_umlagefaehig") && !kostenart(p.kostenart_code)) throw new ApiFehler("kostenart_unbekannt", "Diese Kostenart gibt es nicht im Katalog.");
        if (!Number.isInteger(p.betrag_cent) || p.betrag_cent < 0) throw new ApiFehler("betrag_ungueltig", "Beträge sind ganze Cent, nicht negativ.");
      }
      /* Die Zahlungsangabe nach der reinen Regel wie am Server (ADR 0355,
         `neueZahlungsangabe` in lib/abfluss.ts, aufgerufen in
         lib/server/bestaetigen.ts), samt Ablehnungen; dieselbe Regel wie in
         `belegZahlungSetzen` hier (Pruefung, Runde 2, Befund 3). Mit dem
         Wirtschaftsjahr des Objekts aus dem Rumpf, sonst dem des Belegs. */
      const vorher = id === null ? null : belege(b).find((x) => x.id === id) ?? null;
      const zahlungsobjekt = b.objekte.find((o) => o.id === (eingabe.objekt_id ?? vorher?.objekt_id)) ?? null;
      const zahlung = neueZahlungsangabe(
        { zahlungsdatum: vorher?.zahlungsdatum ?? null, bezahltImMonat: vorher?.bezahlt_im_monat ?? null, bezahltImJahr: vorher?.bezahlt_im_jahr ?? null },
        { zahlungsdatum: eingabe.zahlungsdatum, bezahlt_im_monat: eingabe.bezahlt_im_monat, bezahlt_im_jahr: eingabe.bezahlt_im_jahr },
        { monat: zahlungsobjekt?.wirtschaftsjahr_beginn_monat || 1, tag: zahlungsobjekt?.wirtschaftsjahr_beginn_tag || 1 },
        new Date().getFullYear(),
      );
      /* Wie am Server (ADR 0317, #790): bestaetigt wird erst, wenn jede
         Rueckfrage zur Umlagefaehigkeit beantwortet ist, mit einem Mangel je
         Zeile. Geprueft am wirksamen Schluessel, den die Grenze auch schickt. */
      if (eingabe.vom_nutzer_geprueft) {
        /* Ein Teil der Pruefung am Server (`maengelMitKennung` in
           lib/server/bestaetigen.ts), mit Kennung und Feld aus dem Katalog
           (ADR 0334, #983): die Pflichtangaben im Kopf und der
           Leistungszeitraum. Was der Nachbau nicht kennt, nimmt der Server
           genauer. */
        const mitFeld: Mangel[] = [];
        if (eingabe.bruttobetrag_cent == null) mitFeld.push(mangel("angabe_fehlt", { angabe: "bruttobetrag_cent" }, "bruttobetrag_cent"));
        if (eingabe.lieferant.trim() === "") mitFeld.push(mangel("angabe_fehlt", { angabe: "lieferant" }, "lieferant"));
        if (!eingabe.rechnungsdatum) mitFeld.push(mangel("angabe_fehlt", { angabe: "rechnungsdatum" }, "rechnungsdatum"));
        if (eingabe.bruttobetrag_cent !== 0 && eingabe.positionen.length === 0) mitFeld.push(mangel("keine_position", {}, "positionen"));
        eingabe.positionen.forEach((p, i) => {
          const position = i + 1;
          const an = `position.${position}.leistungszeitraum`;
          if (!p.leistungszeitraum_von) mitFeld.push(mangel("angabe_fehlt", { angabe: "leistungszeitraum", position }, an));
          else if (p.leistungszeitraum_bis < p.leistungszeitraum_von) mitFeld.push(mangel("ende_vor_beginn", { angabe: "leistungszeitraum", position }, an));
          /* Wie am Server: mit Kennung, unter `position.N.klaerung`
             (lib/server/bestaetigen.ts, `an('klaerung')`; #1724, #1749). */
          for (const m of klaerungsmaengelMitKennung(
            { kostenart_code: p.kostenart_code, umlageschluessel: wirksamerSchluessel(p), klaerung_antwort: p.klaerung_antwort },
            `Position ${position}`,
          )) mitFeld.push({ ...m, feld: `position.${position}.klaerung` });
          mitFeld.push(...anteilsmaengelImMock(p, position));
          /* Die Betraege je Einheit ergeben den Betrag der Zeile, wie am
             Server (`je_einheit_ungleich_position`, lib/server/bestaetigen.ts).
             Ohne das zeigte die Uebersicht im Nachbau einen Betrag, den der
             Server nie speichert. */
          if (p.umlageschluessel === "externe_abrechnung") {
            const summe = Object.values(p.betraege_je_einheit ?? {}).reduce((n, c) => n + c, 0)
              + (p.betraege_je_zeitraum ?? []).reduce((n, z) => n + z.betrag_cent, 0);
            const euro = (c: number) => `${(c / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
            /* Wie dort auch bei Summe 0: ohne jeden Betrag je Einheit
               `angabe_fehlt`, sonst muss die Summe den Betrag der Zeile
               ergeben (Pruefrunde 1, Befund 4). */
            const eintraege = Object.keys(p.betraege_je_einheit ?? {}).length + (p.betraege_je_zeitraum ?? []).length;
            if (eintraege === 0) {
              mitFeld.push(mangel("angabe_fehlt", { angabe: "betraege_je_einheit", position }, `position.${position}.betraege_je_einheit`));
            } else if (summe !== p.betrag_cent) {
              mitFeld.push(mangel("je_einheit_ungleich_position", { position, summe: euro(summe), betrag: euro(p.betrag_cent) }, `position.${position}.betraege_je_einheit`));
            }
          }
        });
        /* Die Zeilen ergeben mehr als der Rechnungsbetrag: abgewiesen am
           Rechnungsbetrag, wie am Server (lib/server/bestaetigen.ts). Die
           Maske rechnet die Summe seit dem 2026-10-15 nicht mehr selbst. */
        const zeilensumme = eingabe.positionen.reduce((n, x) => n + x.betrag_cent, 0);
        if (eingabe.bruttobetrag_cent != null && zeilensumme > eingabe.bruttobetrag_cent) {
          const euro = (c: number) => `${(c / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
          mitFeld.push(mangel("positionen_ueber_rechnungsbetrag", { summe: euro(zeilensumme), rechnungsbetrag: euro(eingabe.bruttobetrag_cent) }, "bruttobetrag_cent"));
        }
        /* Mit demselben Feld wie am Server. */
        if (!zahlung.ok) {
          for (const m of zahlung.maengel) {
            mitFeld.push(freierMangel(m, m.startsWith("Der Monat") ? "bezahlt_im_monat" : m.includes("Jahr der Zahlung") ? "bezahlt_im_jahr" : "zahlungsdatum"));
          }
        }
        if (mitFeld.length > 0) {
          throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, mitFeld.map((m) => m.satz), {
            maengel_mit_kennung: mitFeld,
          });
        }
      }
      const alle = belege(b);
      const alt = id === null ? null : alle.find((x) => x.id === id);
      if (id !== null && !alt) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      /* Wie am Server (ADR 0359): ein zweites Bestaetigen ohne
         `neu_uebernehmen` weist ab; mit ihm wird neu uebernommen, und nur
         Kopf heisst, dass sich allein Lieferant, Rechnungsnummer oder Notiz
         geaendert haben. Der Nachbau vergleicht grob. */
      const schonGeprueft = Boolean(alt?.vom_nutzer_geprueft) && eingabe.vom_nutzer_geprueft;
      /* Mit der Kennung `schon_geprueft`, wie lib/server/bestaetigen.ts seit #1561. */
      if (schonGeprueft && !optionen?.neuUebernehmen) {
        throw absage("bereits_bestaetigt", "schon_geprueft", { gegenstand: "dokument" });
      }
      const nurKopf = (x: Beleg) => JSON.stringify([x.objekt_id, x.rechnungsdatum, x.zahlungsdatum, x.bezahlt_im_monat ?? null, x.bruttobetrag_cent,
        x.positionen.map((p) => [p.kostenart_code, p.betrag_cent, p.leistungszeitraum_von, p.leistungszeitraum_bis, p.umlageschluessel, p.einheit_id, p.klaerung_antwort])]);
      /* Eine Rechnung ohne Datei (ADR 0383, #1153) wie am Server: sie entsteht
         erst mit der Uebernahme, unter der Kennung der Maske. Bis zum
         2026-10-23 legte der Nachbau sie unter einer eigenen Kennung an, auch
         als Entwurf, und ohne `ohne_datei`. */
      if (id === null && (!optionen?.neueKennung || !eingabe.vom_nutzer_geprueft)) {
        throw new ApiFehler("rumpf_ungueltig", "Eine Rechnung ohne Datei entsteht beim Übernehmen.");
      }
      /* Ein zweites Speichern unter derselben Kennung bucht nicht doppelt
         (am Server `schon_erfasst`): die schon gespeicherte zurueck. */
      const schonErfasst = id === null ? alle.find((x) => x.id === optionen?.neueKennung) : undefined;
      if (schonErfasst) return { beleg: schonErfasst, doppelverdacht: [] };
      const belegId = alt?.id ?? optionen?.neueKennung ?? neueKennung();
      /* Die Lohnkosten des Messdienstes (#1172) in der uebernommenen Form,
         ohne halbe Zeilen. Fehlt die Liste, bleibt die gespeicherte. Die
         Lohnkosten der Rechnung (#1193) verteilt der Nachbau nicht. */
      const { lohnkosten_messdienst: messdienstlohn, ...belegangaben } = eingabe;
      const neu: Beleg = belegNormalisiert({
        ...(alt ?? { id: belegId, erstellt_am: new Date().toISOString(), ohne_datei: true, original_dateiname: null, dokumentart: "rechnung" as const, kostenbeleg: true }),
        ...belegangaben,
        ...(messdienstlohn === undefined ? {} : {
          lohnkosten_messdienst: messdienstlohn.flatMap((l) => l.einheit_id && l.art && l.bezeichnung && l.anteil_cent != null
            ? [{ ...l, einheit_id: l.einheit_id, art: l.art, bezeichnung: l.bezeichnung, anteil_cent: l.anteil_cent }]
            : []),
        }),
        id: belegId,
        /* Die Anteile je Einheit wie am Server gespeichert (ADR 0357). */
        positionen: eingabe.positionen.map((p) => ({
          ...p, ...direktzuordnungImMock(p),
          id: neueKennung(), beleg_id: belegId,
        })),
        /* Was die Regel daraus macht (ADR 0355). Ohne Haken prueft der
           Server die Angaben nicht; dann bleibt es beim Rumpf. */
        ...(zahlung.ok
          ? { zahlungsdatum: zahlung.zahlungsdatum, bezahlt_im_monat: zahlung.bezahltImMonat, bezahlt_im_jahr: zahlung.bezahltImJahr }
          : {}),
        /* Bestaetigt, verschwindet der Entwurf (ADR 0255, Punkt 4). */
        ...(eingabe.vom_nutzer_geprueft ? { entwurf_geaendert_am: null } : {}),
      });
      const entwuerfe = { ...(b.entwuerfe ?? {}) };
      if (eingabe.vom_nutzer_geprueft) delete entwuerfe[belegId];
      speichere({ ...b, entwuerfe, belege: alt ? alle.map((x) => (x.id === belegId ? neu : x)) : [...alle, neu] });

      /* Derselbe Befund wie am Server, aus derselben Regel: `lib/doppelerfassung.ts`
         ist rein und darf hier laufen (ADR 0130). Geprueft wird nur beim
         Bestaetigen und nur gegen Belege desselben Hauses - ohne Haus gibt es
         keinen Vergleichsbestand. Issue #191. */
      const kennzeichen = (x: Beleg): Belegkennzeichen => ({
        id: x.id,
        lieferant: x.lieferant,
        rechnungsnummer: x.rechnungsnummer,
        rechnungsdatum: x.rechnungsdatum,
        bruttobetragCent: x.bruttobetrag_cent ?? 0,
      });
      const verdacht = neu.vom_nutzer_geprueft && neu.objekt_id !== null
        ? doppelverdacht(
            kennzeichen(neu),
            alle.filter((x) => x.id !== belegId && x.objekt_id === neu.objekt_id && x.vom_nutzer_geprueft).map(kennzeichen),
          )
        : [];
      /* Der zweite Pruefwert im Nachbau (ADR 0319): nur beim Sonderfall
         "hausgeld-abschnitte", gegen die Zwischensumme 900,00 EUR. Die Summe
         der Zeilen ausserhalb von "nicht umlagefaehig" ist hier Nachbau des
         Servers, nicht der Oberflaeche. */
      const zwischensummenpruefung = (neu.original_dateiname ?? "").toLowerCase().includes("hausgeld-abschnitte") ? (() => {
        const umlegbar = eingabe.positionen.filter((x) => x.umlageschluessel !== "nicht_umlagefaehig");
        const summeCent = umlegbar.reduce((a, x) => a + (x.betrag_cent ?? 0), 0);
        return { summeCent, sollCent: 90000, differenzCent: 90000 - summeCent, zeilen: umlegbar.length, ohneKostenart: 0, ohneBetrag: 0 };
      })() : undefined;
      const aenderung = schonGeprueft && alt ? (nurKopf(alt) === nurKopf(neu) ? "kopf" as const : "neu_uebernommen" as const) : undefined;
      return {
        /* Mit der Frage nach dem Monat wie in `belegeAuflisten` (ADR 0355). */
        beleg: { ...neu, zahlungsfrage: zahlungsfrageImMock(b, neu) },
        doppelverdacht: verdacht, ...(zwischensummenpruefung ? { zwischensummenpruefung } : {}),
        /* Was an den Zeilen fehlt, mit der Regel des Servers (`zeilenluecke`
           in lib/zeilensumme.ts); nur beim Bestaetigen. */
        zeilenluecke: eingabe.vom_nutzer_geprueft ? zeilenluecke(eingabe.positionen.map((x) => x.betrag_cent), eingabe.bruttobetrag_cent ?? null) : null,
        ...(aenderung ? { aenderung, freigegebene_fassungen: [] } : {}),
      };
    },

    /* Wie am Server (ADR 0255, ADR 0261): erst der gespeicherte Entwurf; ohne
       ihn, an einer ungeprueften gelesenen Rechnung, eine Vorbelegung. Die
       Vorbelegung baut der Nachbau aus dem, was am Beleg steht, mit einer
       Position ueber den ganzen Betrag - so sieht die Seite beide Faelle
       (mit und ohne vorgeschlagene Kostenart). */
    async belegEntwurfLesen(id: string, objektId?: string | null): Promise<BelegentwurfStand> {
      const stand = await (async (): Promise<BelegentwurfStand> => {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const beleg = belege(b).find((x) => x.id === id);
      if (!beleg) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      /* Wie am Server (#816): an einer ungeprueften Rechnung ohne Objekt die
         Erkennung des Hauses, bei jedem Lesen neu. */
      const erkennung = !beleg.objekt_id && !beleg.vom_nutzer_geprueft ? (() => {
        const e = erkennungImMock(b);
        return {
          objekt_erkennung: e, passende_objekte: [],
          /* Wie in der Liste (#794). */
          objekt_fall: objektfallImMock(b, e),
          gelesene_anschrift: `${MOCK_ANSCHRIFT.strasse} ${MOCK_ANSCHRIFT.hausnummer}, ${MOCK_ANSCHRIFT.plz} ${MOCK_ANSCHRIFT.ort}`,
        };
      })() : {};
      const gespeichert = b.entwuerfe?.[id];
      if (gespeichert) {
        /* Der Vorschlag „nicht umlegen“ je Position, nur wo einer steht
           (ADR 0360, `nichtUmlegenImEntwurf` am Server). */
        const nichtUmlegen = nichtUmlegenImMock(b, beleg, gespeichert.entwurf.objekt_id ?? beleg.objekt_id ?? objektId ?? null, gespeichert.entwurf.positionen);
        return {
          ...erkennung, beleg_id: id, entwurf: gespeichert.entwurf, geaendert_am: gespeichert.geaendert_am, unlesbar: null, vorbelegung: null,
          ...(nichtUmlegen.some((v) => v !== null) ? { nicht_umlegen: nichtUmlegen } : {}),
        };
      }
      const vorbelegbar = !beleg.vom_nutzer_geprueft && beleg.kostenbeleg && beleg.original_dateiname !== null && beleg.dokumentart !== null;
      if (!vorbelegbar) return { ...erkennung, beleg_id: id, entwurf: null, geaendert_am: null, unlesbar: null, vorbelegung: null };
      const erste = beleg.positionen[0];
      const code = erste?.kostenart_code ?? null;
      /* Eine Hausgeldabrechnung mit Abschnitten (ADR 0319, #789), zum
         Ansehen im Mock: ein Dateiname mit "hausgeld-abschnitte". Zwei
         umlegbare Zeilen und eine aus dem nicht umlegbaren Abschnitt,
         eingeklappt; dazu die Zwischensummen vom Blatt. */
      /* Eine Messdienstabrechnung ohne Objekt am Beleg (ADR 0324, #685), zum
         Ansehen im Mock: ein Dateiname mit "messdienst-vorbelegung". Ohne
         genanntes Objekt kennt die Vorbelegung keine Einheiten; mit ihm
         stehen die Betraege je Einheit da, dazu eine Zeile, die keiner
         Einheit sicher gehoert, und ein Satz zur Zuordnung. */
      if ((beleg.original_dateiname ?? "").toLowerCase().includes("messdienst-vorbelegung")) {
        const o = objektId ? b.objekte.find((x) => x.id === objektId) ?? null : null;
        const je = (o?.einheiten ?? []).map((e, i) => ({ einheit_id: e.id, betrag_cent: 30000 + i * 10000 }));
        return {
          ...erkennung, beleg_id: id, entwurf: null, geaendert_am: null, unlesbar: null,
          vorbelegung: {
            entwurf: {
              objekt_id: o?.id ?? beleg.objekt_id, lieferant: beleg.lieferant || "Messdienst Muster", rechnungsnummer: null,
              rechnungsdatum: beleg.rechnungsdatum, zahlungsdatum: null, bezahlt_im_jahr: null,
              bruttobetrag_cent: 80000, nettobetrag_cent: null, notiz: null,
              positionen: [{
                kostenart_code: "heizung_warmwasser_verbunden", betrag_cent: 80000,
                leistungszeitraum_von: "2024-01-01", leistungszeitraum_bis: "2024-12-31",
                umlageschluessel: "externe_abrechnung", einheit_id: null, betraege_je_einheit: je,
              }],
            },
            zeilen: [{
              wortlaut: "Heizung und Warmwasser", fundstelle: null, warum: null, kandidaten: [], betrag_aus: "messdienst" as const,
              offen: o ? [{ bezeichnung: "Nutzer 7, Keller", betrag_cent: 10000, nutzung_von: null, nutzung_bis: null, fundstelle: null }] : [],
              hinweise: o ? ["Der Messdienst weist einen Mieterwechsel nicht getrennt aus; die Beträge sind zusammengezählt."] : [],
            }],
            unklar: null,
            objekt_aus: o ? "gewaehlt" as const : null,
          },
        };
      }
      /* Eine Hausgeldabrechnung mit einer Zeile Abrechnungsdienst (ADR 0360,
         #858), zum Ansehen im Mock: ein Dateiname mit "abrechnungsdienst".
         Liegt im selben Objekt eine Messdienstabrechnung, deren Zeitraum den
         der Zeile umfasst, steht an der Zeile der Vorschlag „nicht umlegen“;
         die Rueckfrage zur Umlagefaehigkeit bleibt offen. */
      if ((beleg.original_dateiname ?? "").toLowerCase().includes("abrechnungsdienst")) {
        const von = erste?.leistungszeitraum_von ?? "2024-01-01";
        const bis = erste?.leistungszeitraum_bis ?? "2024-12-31";
        const positionen = [
          { kostenart_code: "grundsteuer", betrag_cent: 40000, leistungszeitraum_von: von, leistungszeitraum_bis: bis, umlageschluessel: null, einheit_id: null, betraege_je_einheit: [] },
          { kostenart_code: ABRECHNUNGSDIENST, betrag_cent: 5830, leistungszeitraum_von: von, leistungszeitraum_bis: bis, umlageschluessel: null, einheit_id: null, betraege_je_einheit: [] },
        ];
        const vorschlaege = nichtUmlegenImMock(b, beleg, objektId ?? beleg.objekt_id, positionen);
        return {
          ...erkennung, beleg_id: id, entwurf: null, geaendert_am: null, unlesbar: null,
          vorbelegung: {
            entwurf: {
              objekt_id: beleg.objekt_id, lieferant: beleg.lieferant || "Hausverwaltung Muster", rechnungsnummer: null,
              rechnungsdatum: beleg.rechnungsdatum, zahlungsdatum: null, bezahlt_im_jahr: null,
              bruttobetrag_cent: 45830, nettobetrag_cent: null, notiz: null,
              positionen,
            },
            zeilen: [
              /* Die Kostenart klar gemerkt von einer bestaetigten Rechnung
                 desselben Lieferanten (ADR 0517, Punkt 5): der Satz steht im
                 Infoknopf der Kostenart. */
              {
                wortlaut: "Grundsteuer", fundstelle: "Grundsteuer", warum: null, kandidaten: [], betrag_aus: "zeile" as const,
                kostenart_gemerkt: { beleg_id: "gemerkt-beispiel", rechnungsdatum: "2025-03-01", klar: true, satz: satzZu("kostenart_wie_rechnung", { datum: "01.03.2025" }) },
              },
              {
                wortlaut: "Abrechnungsdienst", fundstelle: "Abrechnungsdienst", warum: null, kandidaten: [], betrag_aus: "zeile" as const,
                /* Klar durch die letzte Abrechnung des Hauses (ADR 0525,
                   #1744): der Satz steht im Infoknopf der Kostenart. */
                kostenart_vorjahr: { jahr: 2024, klar: true, betrag_cent: 5600, satz: satzZu("kostenart_klar_durch_vorjahr", {}) },
                ...(vorschlaege[1] ? { nicht_umlegen: vorschlaege[1] } : {}),
              },
            ],
            unklar: [],
          },
        } as BelegentwurfStand;
      }
      /* Eine Handwerkerrechnung mit einem Gewerk, zu einer Position
         zusammengefasst (ADR 0475, #1600), mit Zahlvermerk nach Skonto
         (#1602) und einem Leistungstag (#1607): ein Dateiname mit
         "handwerker-einzelzeilen". */
      if ((beleg.original_dateiname ?? "").toLowerCase().includes("handwerker-einzelzeilen")) {
        return {
          ...erkennung, beleg_id: id, entwurf: null, geaendert_am: null, unlesbar: null,
          vorbelegung: {
            entwurf: {
              objekt_id: beleg.objekt_id, lieferant: beleg.lieferant || "Sanitär Muster", rechnungsnummer: beleg.rechnungsnummer,
              rechnungsdatum: beleg.rechnungsdatum, zahlungsdatum: "2026-07-20", bezahlt_im_jahr: null,
              bruttobetrag_cent: 100000, nettobetrag_cent: null, notiz: null,
              positionen: [{
                kostenart_code: "instandhaltung", betrag_cent: 98000, leistungszeitraum_von: "2026-07-10", leistungszeitraum_bis: "2026-07-10",
                umlageschluessel: "direktzuordnung", einheit_id: null, betraege_je_einheit: [], lohnkosten_cent: 24000,
              }],
            },
            zeilen: [{
              wortlaut: "Sanitärarbeiten", fundstelle: "Sanitärarbeiten", warum: null, kandidaten: [], betrag_aus: "gezahlt" as const,
              einzelzeilen: [
                { stelle: 1, wortlaut: "Duscharmatur ausgetauscht", betrag_cent: 42017, betrag_brutto_cent: 50000, leistungszeitraum_von: "2026-07-10", leistungszeitraum_bis: "2026-07-10", fundstelle: null, ersatzteil: true as const },
                { stelle: 2, wortlaut: "Monteurstunden", betrag_cent: 20168, betrag_brutto_cent: 24000, leistungszeitraum_von: "2026-07-10", leistungszeitraum_bis: "2026-07-10", lohnkosten_cent: 24000, fundstelle: null },
                { stelle: 3, wortlaut: "Kleinmaterial", betrag_cent: 21849, betrag_brutto_cent: 26000, leistungszeitraum_von: null, leistungszeitraum_bis: null, fundstelle: null, ersatzteil: true as const },
                { stelle: 4, wortlaut: "Anfahrt", betrag_cent: 0, leistungszeitraum_von: null, leistungszeitraum_bis: null, fundstelle: null, wegfall: "kulanz" as const },
                { stelle: 5, wortlaut: "Betrag dankend erhalten", betrag_cent: null, leistungszeitraum_von: null, leistungszeitraum_bis: null, fundstelle: null, wegfall: "zahlung" as const },
              ],
            }],
            unklar: ["position.1.betrag"],
            gezahlt: { betrag_cent: 98000, datum: "2026-07-20", rechnungsbetrag_cent: 100000, fundstelle: null },
          },
        } as BelegentwurfStand;
      }
      /* Eine Rechnung mit mehreren Positionen, einer weggefallenen Zeile
         davor (ADR 0475), Rohrreinigung und Rauchwarnmelder (#1603) und
         einem von netto gebrachten Betrag (#1602): "rechnung-weggefallen". */
      if ((beleg.original_dateiname ?? "").toLowerCase().includes("rechnung-weggefallen")) {
        const pos = (kostenart_code: string, betrag_cent: number, von: string, bis: string, mehr: Record<string, unknown> = {}) => ({
          kostenart_code, betrag_cent, leistungszeitraum_von: von, leistungszeitraum_bis: bis, umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], ...mehr,
        });
        return {
          ...erkennung, beleg_id: id, entwurf: null, geaendert_am: null, unlesbar: null,
          vorbelegung: {
            entwurf: {
              objekt_id: beleg.objekt_id, lieferant: beleg.lieferant || "Haustechnik Muster", rechnungsnummer: beleg.rechnungsnummer,
              rechnungsdatum: beleg.rechnungsdatum, zahlungsdatum: null, bezahlt_im_jahr: null,
              bruttobetrag_cent: 47243, nettobetrag_cent: null, notiz: null,
              positionen: [
                pos("rohrreinigung", 18000, "2026-05-08", "2026-05-08", { umlageschluessel: "nicht_umlagefaehig", klaerung_antwort: "nicht_umlagefaehig" }),
                pos("instandhaltung", 23880, "2026-07-03", "2026-07-17"),
                pos("gebaeudereinigung", 5363, "2026-06-01", "2026-06-01", { betrag_gelesen_cent: 4507 }),
              ],
            },
            zeilen: [
              { wortlaut: "Rohr gereinigt", fundstelle: "Rohr gereinigt", warum: null, kandidaten: [], betrag_aus: "zeile" as const },
              { wortlaut: "Rauchwarnmelder ersetzt", fundstelle: "Rauchwarnmelder ersetzt", warum: null, kandidaten: [], betrag_aus: "zeile" as const, stelle: 3,
                hinweise: ["Die jährliche Prüfung der Rauchwarnmelder kann umgelegt werden, wenn der Mietvertrag sie nennt. Kauf, Miete und Ersatz eines defekten Melders werden nie umgelegt."] },
              { wortlaut: "Treppenhaus gereinigt", fundstelle: "Treppenhaus gereinigt", warum: null, kandidaten: [], betrag_aus: "netto_auf_rechnungsbetrag" as const, stelle: 4 },
            ],
            unklar: [],
            weggefallen: [
              { stelle: 2, wortlaut: "Hinweis: Termin nach Absprache", betrag_cent: null, leistungszeitraum_von: null, leistungszeitraum_bis: null, fundstelle: null, wegfall: "hinweis" as const },
              { stelle: 5, wortlaut: "MwSt. 19 %", betrag_cent: 856, leistungszeitraum_von: null, leistungszeitraum_bis: null, fundstelle: null, wegfall: "steuer" as const },
            ],
          },
        } as BelegentwurfStand;
      }
      /* Eine Rechnung, die der Server ueber eine zweite Quelle misst (ADR
         0492, #1641), mit einer Summe als Position (ADR 0484, #1642): ein
         Dateiname mit "rechnung-zweite-quelle". Der Lieferant steht schwach
         gelesen, aber zweimal auf dem Blatt; der erste Betrag ist klar, weil
         beide die Summe ergeben; der zweite steht am Bildrand und traegt
         „prüfen“, obwohl seine Fundstelle klar ist. Die erste Position nimmt
         den Leistungszeitraum aus dem Kopf. */
      if ((beleg.original_dateiname ?? "").toLowerCase().includes("rechnung-zweite-quelle")) {
        const pos = (kostenart_code: string, betrag_cent: number) => ({
          kostenart_code, betrag_cent, leistungszeitraum_von: "2026-01-01", leistungszeitraum_bis: "2026-12-31", umlageschluessel: null, einheit_id: null, betraege_je_einheit: [],
        });
        return {
          ...erkennung, beleg_id: id, entwurf: null, geaendert_am: null, unlesbar: null,
          vorbelegung: {
            entwurf: {
              objekt_id: beleg.objekt_id, lieferant: beleg.lieferant || "Messdienst Muster", rechnungsnummer: beleg.rechnungsnummer,
              rechnungsdatum: beleg.rechnungsdatum, zahlungsdatum: null, bezahlt_im_jahr: null,
              bruttobetrag_cent: 82156, nettobetrag_cent: null, notiz: null,
              positionen: [pos("messdienst", 60737), pos("messdienst", 21419)],
            },
            zeilen: [
              { wortlaut: "Summe Messdienst", fundstelle: "Summe Messdienst", warum: null, kandidaten: [], betrag_aus: "zeile" as const, summe: 1, zeitraum_aus: "kopf" as const },
              { wortlaut: "Summe Geräte", fundstelle: "Summe Geräte", warum: null, kandidaten: [], betrag_aus: "zeile" as const },
            ],
            unklar: ["position.2.betrag"],
            zweite_quelle: ["lieferant", "position.1.betrag"],
            nicht_klar: ["position.2.betrag"],
            /* Seite 1 am Bildrand abgeschnitten (#1648). */
            abgeschnitten: { seiten: [1], satz: "Seite 1 ist am Bildrand abgeschnitten, die Beträge dort sind zu prüfen." },
            /* Und auf dem Papier links abgeschnitten (ADR 0520, #1747). */
            papierkante: { seiten: [1], satz: satzZu("blatt_auf_papier_abgeschnitten", { blattseiten: [1] }) },
          },
        } as BelegentwurfStand;
      }
      if ((beleg.original_dateiname ?? "").toLowerCase().includes("hausgeld-abschnitte")) {
        const von = erste?.leistungszeitraum_von ?? "2024-01-01";
        const bis = erste?.leistungszeitraum_bis ?? "2024-12-31";
        const pos = (kostenart_code: string, betrag_cent: number, umlageschluessel: "nicht_umlagefaehig" | null) => ({
          kostenart_code, betrag_cent, leistungszeitraum_von: von, leistungszeitraum_bis: bis, umlageschluessel, einheit_id: null, betraege_je_einheit: [],
        });
        const zeile = (wortlaut: string, abschnitt: string, umlegbar: boolean) => ({
          wortlaut, fundstelle: wortlaut, warum: null, kandidaten: [], betrag_aus: "zeile" as const,
          abschnitt: { wortlaut: abschnitt, fundstelle: abschnitt, umlegbar }, eingeklappt: !umlegbar,
        });
        return {
          ...erkennung, beleg_id: id, entwurf: null, geaendert_am: null, unlesbar: null,
          vorbelegung: {
            entwurf: {
              objekt_id: beleg.objekt_id, lieferant: beleg.lieferant || "Hausverwaltung Muster", rechnungsnummer: null,
              rechnungsdatum: beleg.rechnungsdatum, zahlungsdatum: null, bezahlt_im_jahr: null,
              bruttobetrag_cent: 150000, nettobetrag_cent: null, notiz: null,
              positionen: [
                pos("grundsteuer", 40000, null),
                pos("muellbeseitigung", 50000, null),
                pos("auslagenpauschale", 60000, "nicht_umlagefaehig"),
              ],
            },
            zeilen: [
              zeile("Grundsteuer", "Umlagefähige Kosten", true),
              zeile("Müllabfuhr", "Umlagefähige Kosten", true),
              zeile("Auslagenpauschale Verwalter", "Nicht umlagefähige Kosten", false),
            ],
            unklar: ["position.3.umlageschluessel"],
            zwischensummen: [
              { bezeichnung: "Summe umlagefähige Kosten", betrag_cent: 90000, fundstelle: null, abschnitt: "Umlagefähige Kosten" },
              { bezeichnung: "Summe nicht umlagefähige Kosten", betrag_cent: 60000, fundstelle: null, abschnitt: "Nicht umlagefähige Kosten" },
            ],
          },
        } as BelegentwurfStand;
      }
      return {
        ...erkennung,
        beleg_id: id,
        entwurf: null,
        geaendert_am: null,
        unlesbar: null,
        vorbelegung: {
          entwurf: {
            objekt_id: beleg.objekt_id,
            lieferant: beleg.lieferant || null,
            rechnungsnummer: beleg.rechnungsnummer,
            rechnungsdatum: beleg.rechnungsdatum,
            zahlungsdatum: null,
            bezahlt_im_jahr: null,
            bruttobetrag_cent: beleg.bruttobetrag_cent,
            nettobetrag_cent: null,
            notiz: null,
            positionen: [{
              kostenart_code: code,
              betrag_cent: beleg.bruttobetrag_cent,
              leistungszeitraum_von: erste?.leistungszeitraum_von ?? null,
              leistungszeitraum_bis: erste?.leistungszeitraum_bis ?? null,
              umlageschluessel: null,
              einheit_id: null,
              betraege_je_einheit: [],
            }],
          },
          zeilen: [{
            wortlaut: null,
            fundstelle: null,
            warum: code ? null : "Die Zeile nennt keine Kostenart, die sich eindeutig zuordnen lässt.",
            kandidaten: [],
            betrag_aus: "rechnungsbetrag",
          }],
          /* Nachbau von `unklaresDerRechnung` (#839), vereinfacht: der Mock
             kennt keine Lesesicherheit, also zaehlt nur, ob die Angabe
             dasteht. */
          unklar: [
            ...(beleg.objekt_id ? [] : ["objekt"]),
            ...(beleg.lieferant.trim() ? [] : ["lieferant"]),
            ...(beleg.rechnungsdatum ? [] : ["rechnungsdatum"]),
            ...(beleg.bruttobetrag_cent !== null ? [] : ["bruttobetrag"]),
            ...(code ? [] : ["position.1.kostenart"]),
            ...(erste?.leistungszeitraum_von && erste.leistungszeitraum_bis ? [] : ["position.1.zeitraum"]),
          ],
        },
      };
      })();
      /* Die eine Einheit des Hauses wie am Server (ADR 0496, #1646): das des
         Entwurfs, sonst des Belegs, sonst das gewaehlte. */
      return { ...stand, einzige_einheit: einzigeEinheitImMock(id, stand.entwurf?.objekt_id ?? null, objektId ?? null) };
    },

    /* Wie die Anbindung samt Lasses Reihenfolge, in einem Schritt: ein
       bestaetigter Beleg wird zurueckgenommen, seine Kostenzeilen fallen weg,
       und der Entwurf liegt da. */
    async belegEntwurfSpeichern(id: string, entwurf: Belegentwurf): Promise<BelegentwurfStand> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const alle = belege(b);
      const alt = alle.find((x) => x.id === id);
      if (!alt) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const geaendert_am = new Date().toISOString();
      const neu: Beleg = { ...alt, vom_nutzer_geprueft: false, positionen: alt.vom_nutzer_geprueft ? [] : alt.positionen, entwurf_geaendert_am: geaendert_am };
      speichere({
        ...b,
        belege: alle.map((x) => (x.id === id ? neu : x)),
        entwuerfe: { ...(b.entwuerfe ?? {}), [id]: { entwurf, geaendert_am } },
      });
      return { beleg_id: id, entwurf, geaendert_am, unlesbar: null, vorbelegung: null };
    },

    /* Nur die Zahlungsangabe (ADR 0253). Das Abflussjahr bildet der Nachbau
       so einfach wie moeglich: angegebenes Jahr, sonst das Jahr des Datums. */
    /* Wie am Server (ADR 0355, Punkt 7): Datum, Monat und Jahr nach der
       reinen Regel `neueZahlungsangabe` in lib/abfluss.ts, mit dem
       Wirtschaftsjahr des Objekts. Fehlt ein Feld, bleibt es; null leert es. */
    async belegZahlungSetzen(id: string, zahlung: Zahlungsrumpf): Promise<Belegzahlung> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const alle = belege(b);
      const alt = alle.find((x) => x.id === id);
      if (!alt) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const objekt = alt.objekt_id ? b.objekte.find((o) => o.id === alt.objekt_id) ?? null : null;
      const beginn = { monat: objekt?.wirtschaftsjahr_beginn_monat || 1, tag: objekt?.wirtschaftsjahr_beginn_tag || 1 };
      const r = neueZahlungsangabe(
        { zahlungsdatum: alt.zahlungsdatum, bezahltImMonat: alt.bezahlt_im_monat ?? null, bezahltImJahr: alt.bezahlt_im_jahr ?? null },
        zahlung, beginn, new Date().getFullYear(),
      );
      if (!r.ok) throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, r.maengel);
      const abflussjahr = r.bezahltImJahr ?? (r.zahlungsdatum ? Number(r.zahlungsdatum.slice(0, 4)) : alt.abflussjahr ?? null);
      const neu: Beleg = { ...alt, zahlungsdatum: r.zahlungsdatum, bezahlt_im_monat: r.bezahltImMonat, bezahlt_im_jahr: r.bezahltImJahr, abflussjahr };
      speichere({ ...b, belege: alle.map((x) => (x.id === id ? neu : x)) });
      return { beleg_id: id, zahlungsdatum: r.zahlungsdatum, bezahlt_im_monat: r.bezahltImMonat, bezahlt_im_jahr: r.bezahltImJahr, abflussjahr };
    },

    async belegePruefbedarf(): Promise<Pruefbedarf> {
      await warte(60);
      const b = lade();
      verlangeSitzung(b);
      return { anzahl: belege(b).filter((x) => x.kostenbeleg && belegOffen(x).length > 0).length };
    },

    /* Wie am Server seit ADR 0218: genau diese eine Datei. Was an ihr hing,
       wird geloest und steht danach fuer sich, ungelesen. */
    async belegEntfernen(id: string): Promise<BelegEntfernt> {
      await warte(120);
      const b = lade();
      const geloest = b.belege.filter((x) => (x as MockBeleg).teil_von === id && !x.vom_nutzer_geprueft).map((x) => x.id);
      /* Auch aus dem Uploadstand nehmen, sonst zeigt ein Teilschritt eine
         Datei, die es nicht mehr gibt. */
      const abrechnungen: Record<string, string[]> = {};
      for (const [objektId, ids] of Object.entries(b.upload.abrechnungen)) {
        abrechnungen[objektId] = ids.filter((x) => x !== id);
      }
      const upload: Uploadstand = {
        ...b.upload,
        mietvertraege: b.upload.mietvertraege.filter((x) => x !== id),
        rechnungen: b.upload.rechnungen.filter((x) => x !== id),
        stammdaten: (b.upload.stammdaten ?? []).filter((x) => x !== id),
        abrechnungen,
      };
      /* Die geloesten stehen in derselben Station wie ihr bisheriger Kopf. */
      if (b.upload.mietvertraege.includes(id)) upload.mietvertraege = [...upload.mietvertraege, ...geloest];
      /* Die eigene Abrechnung geht mit, wie am Server (`on delete cascade`,
         Migration 0039). */
      const eigene = { ...(b.eigene_abrechnungen ?? {}) };
      delete eigene[id];
      const { entfernungen, wiederherstellen } = halteEntfernungFest(b, [id, ...geloest]);
      speichere({
        ...b,
        eigene_abrechnungen: eigene,
        belege: b.belege
          .filter((x) => x.id !== id)
          .map((x) => (geloest.includes(x.id) ? { ...x, teil_von: null, dokumentart: null, status: "abgelegt" as const } : x)),
        upload,
        entfernungen,
      });
      return { geloest, wiederherstellen };
    },

    /* Der Nachbau kennt keine freigegebenen Fassungen (ADR 0287): leer. */
    async belegBestaetigungZuruecknehmen(id: string): Promise<import("@/lib/vertrag").GetroffeneFassung[]> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      speichere({ ...b, belege: b.belege.map((x) => (x.id === id ? { ...x, vom_nutzer_geprueft: false } : x)) });
      return [];
    },

    /* Wie `teileBelegAuf` am Server (ADR 0218), soweit der Nachbau es
       braucht: am Kopf, nur Dateien dieses Dokuments, eine bestaetigte nicht
       entfernen. Was entfernt oder abgespalten wird, ist weg bzw. steht fuer
       sich; geht der Kopf, stehen auch die uebrigen fuer sich. */
    async belegAufteilen(id: string, aufteilung: Aufteilung): Promise<BelegAufgeteilt> {
      await warte(200);
      const b = lade();
      verlangeSitzung(b);
      const kopf = b.belege.find((x) => x.id === id) as MockBeleg | undefined;
      if (!kopf) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (kopf.teil_von) throw new ApiFehler("zustand_unmoeglich", "Aufgeteilt wird an der ersten Datei des Dokuments.");
      const eigene = [id, ...b.belege.filter((x) => (x as MockBeleg).teil_von === id).map((x) => x.id)];
      const entfernen = aufteilung.entfernen ?? [];
      const abspalten = aufteilung.abspalten ?? [];
      const genannt = [...entfernen, ...abspalten];
      if (genannt.length === 0 || new Set(genannt).size !== genannt.length || genannt.some((x) => !eigene.includes(x))) {
        throw new ApiFehler("rumpf_ungueltig", "Genannt sein muss mindestens eine Datei dieses Dokuments, keine doppelt.");
      }
      const bestaetigt = b.belege.find((x) => entfernen.includes(x.id) && x.vom_nutzer_geprueft);
      if (bestaetigt) throw new ApiFehler("bereits_bestaetigt", `„${bestaetigt.original_dateiname ?? "Die Datei"}“ ist bestätigt und lässt sich nur abspalten.`);
      const kopfGeht = genannt.includes(id);
      const geloest = kopfGeht ? eigene.filter((x) => x !== id && !genannt.includes(x)) : [];
      const frei = [...abspalten, ...geloest];
      const upload: Uploadstand = { ...b.upload, mietvertraege: b.upload.mietvertraege.filter((x) => !entfernen.includes(x)) };
      if (b.upload.mietvertraege.includes(id)) {
        upload.mietvertraege = [...upload.mietvertraege, ...frei.filter((x) => !upload.mietvertraege.includes(x))];
      }
      const fest = entfernen.length > 0 ? halteEntfernungFest(b, [...entfernen, ...geloest, ...(kopfGeht ? [] : [id])]) : null;
      speichere({
        ...b,
        belege: b.belege
          .filter((x) => !entfernen.includes(x.id))
          .map((x) => (frei.includes(x.id) ? { ...x, teil_von: null, ...(x.vom_nutzer_geprueft ? {} : { dokumentart: null, status: "abgelegt" as const }) } : x)),
        upload,
        ...(fest ? { entfernungen: fest.entfernungen } : {}),
      });
      const neuZuLesen = frei.filter((x) => !b.belege.find((y) => y.id === x)?.vom_nutzer_geprueft);
      return { entfernt: entfernen, abgespalten: abspalten, geloest, neu_zu_lesen: neuZuLesen, wiederherstellen: fest?.wiederherstellen ?? null };
    },

    /* Wie am Server (ADR 0330), soweit der Nachbau es braucht: die Belege
       von davor zurueck, die Uploadlisten um sie ergaenzt. Was der Nachbau
       nicht kennt, ist "angefasst": er stellt alles her, wie es war. */
    async belegWiederherstellen(kennung: string): Promise<BelegWiederhergestellt> {
      await warte(150);
      const b = lade();
      verlangeSitzung(b);
      const e = b.entfernungen?.[kennung];
      if (!e) throw new ApiFehler("beleg_nicht_gefunden", "Dieses Entfernen gibt es nicht.");
      if (e.wiederhergestellt) return { wiederhergestellt: [], eigenstaendig: [], neu_zu_lesen: [] };
      if (Date.now() > new Date(e.bis).getTime()) {
        throw new ApiFehler("wiederherstellen_abgelaufen", "Das Dokument lässt sich nicht mehr zurückholen. Laden Sie es neu hoch.");
      }
      const ids = e.belege.map((x) => x.id);
      const vorhanden = new Set(b.belege.map((x) => x.id));
      const wiederhergestellt = ids.filter((x) => !vorhanden.has(x));
      const zurueck = (liste: string[], davor: string[]) => [...liste, ...davor.filter((x) => ids.includes(x) && !liste.includes(x))];
      const abrechnungen: Record<string, string[]> = { ...b.upload.abrechnungen };
      for (const [objektId, liste] of Object.entries(e.upload.abrechnungen)) {
        abrechnungen[objektId] = zurueck(abrechnungen[objektId] ?? [], liste);
      }
      speichere({
        ...b,
        /* An der alten Stelle, nicht am Ende: der Server liefert die Liste
           nach `erstellt_am` aufsteigend (lib/server/belege.ts) und setzt
           beim Zurueckholen das alte `erstellt_am`
           (lib/server/wiederherstellen.ts). Die Duplikat-Seite nimmt die
           Reihenfolge der Liste (components/duplikat.ts). */
        belege: nachErstelltAmEinsetzen(b.belege.filter((x) => !ids.includes(x.id)), e.belege),
        upload: {
          ...b.upload,
          mietvertraege: zurueck(b.upload.mietvertraege.filter((x) => !ids.includes(x) || e.upload.mietvertraege.includes(x)), e.upload.mietvertraege),
          rechnungen: zurueck(b.upload.rechnungen, e.upload.rechnungen),
          stammdaten: zurueck(b.upload.stammdaten ?? [], e.upload.stammdaten ?? []),
          abrechnungen,
        },
        eigene_abrechnungen: { ...(b.eigene_abrechnungen ?? {}), ...e.eigene },
        entfernungen: { ...(b.entfernungen ?? {}), [kennung]: { ...e, wiederhergestellt: true } },
      });
      return { wiederhergestellt, eigenstaendig: [], neu_zu_lesen: [] };
    },

    /* Zwei Dokumente verbinden (ADR 0302, #682): der zweite Kopf und was an
       ihm haengt, haengen danach am ersten. Neu gelesen wird der Kopf. Keine
       festen Grenzen im Nachbau, also keine Hinweise. */
    async belegeVerbinden(id: string, mit: string): Promise<DokumenteVerbunden> {
      await warte(200);
      const b = lade();
      verlangeSitzung(b);
      const kopf = b.belege.find((x) => x.id === id) as MockBeleg | undefined;
      const zweiter = b.belege.find((x) => x.id === mit) as MockBeleg | undefined;
      /* Wie am Server ohne Kennung (lib/server/zusammenfuegen.ts, belegeVerbinden). */
      if (!kopf || !zweiter) throw new ApiFehler("beleg_nicht_gefunden", "Zu einem der beiden Dokumente gibt es nichts.");
      if (kopf.teil_von || zweiter.teil_von) throw new ApiFehler("zustand_unmoeglich", "Verbunden wird an der ersten Datei eines Dokuments.");
      if (id === mit) throw new ApiFehler("rumpf_ungueltig", "Ein Dokument lässt sich nicht mit sich selbst verbinden.", "mit");
      /* Eine nachgereichte Seite an einem uebernommenen Mietvertrag (ADR
         0435): er ist der Kopf, gelesen wird nichts, und am Kopf steht ein
         Nachtrag. Wie am Server (lib/server/zusammenfuegen.ts,
         verbindeVonHand), ohne Pruefung des Mietverhaeltnisses. */
      const uebernommen = (x: MockBeleg) => x.vom_nutzer_geprueft || !!x.automatisch_uebernommen_am;
      if (uebernommen(kopf) !== uebernommen(zweiter)) {
        const vertrag = uebernommen(kopf) ? kopf : zweiter;
        const seite = vertrag === kopf ? zweiter : kopf;
        const alsZeile = belege(b).find((x) => x.id === vertrag.id);
        if (!alsZeile || geltendeArt(alsZeile) !== "mietvertrag") throw new ApiFehler("bereits_bestaetigt", "Ein geprüftes oder übernommenes Dokument wird nicht mehr verbunden.");
        const dazu = [seite.id, ...b.belege.filter((x) => (x as MockBeleg).teil_von === seite.id).map((x) => x.id)];
        speichere({
          ...b,
          belege: b.belege.map((x) => (dazu.includes(x.id) ? { ...x, teil_von: vertrag.id, objekt_id: vertrag.objekt_id ?? null } : x)),
          nachtraege: { ...(b.nachtraege ?? {}), [vertrag.id]: [...(b.nachtraege?.[vertrag.id] ?? []), ...dazu] },
        });
        const vorher = b.belege.filter((x) => (x as MockBeleg).teil_von === vertrag.id).map((x) => x.id);
        return { kopf_id: vertrag.id, blaetter: [vertrag.id, ...vorher, ...dazu], hinweise: [], nachzulesen: false, nachgereicht: true };
      }
      if (kopf.vom_nutzer_geprueft || zweiter.vom_nutzer_geprueft) throw new ApiFehler("bereits_bestaetigt", "Ein geprüftes Dokument lässt sich nicht mehr verbinden.");
      const liste = belege(b);
      const art = (x: string) => liste.find((y) => y.id === x)?.erklaerte_art ?? null;
      if (art(id) !== art(mit) || (kopf.objekt_id ?? null) !== (zweiter.objekt_id ?? null)) {
        throw new ApiFehler("rumpf_ungueltig", "Verbinden lassen sich nur Dokumente aus demselben Schritt und zu demselben Objekt.", "mit");
      }
      const dazu = [mit, ...b.belege.filter((x) => (x as MockBeleg).teil_von === mit).map((x) => x.id)];
      speichere({
        ...b,
        belege: b.belege.map((x) => (dazu.includes(x.id)
          ? { ...x, teil_von: id }
          : x.id === id ? { ...x, dokumentart: null, status: "abgelegt" as const } : x)),
      });
      const angehaengt = b.belege.filter((x) => (x as MockBeleg).teil_von === id).map((x) => x.id);
      return { kopf_id: id, blaetter: [id, ...angehaengt, ...dazu], hinweise: [], nachzulesen: true };
    },

    /* Der Nachtrag im Nachbau: eine Kaution von 1.200,00 EUR auf dem
       ersten nachgereichten Blatt, oben auf der Seite. Er liest nichts und
       kennt das Mietverhaeltnis nicht; die Oberflaeche sieht so einen Fall. */
    async belegNachtrag(id: string): Promise<Nachtrag> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const blaetter = b.nachtraege?.[id] ?? [];
      const stelle = {
        seite: 1, beleg_id: blaetter[0] ?? id, kasten: blattkasten(BLATTZEILEN.vermieter.y, BLATTZEILEN.vermieter.breite),
        sicherheit: 0.9, woerter: 2, text: "Kaution 1.200,00", art: "text" as const,
      };
      return {
        kopf_id: id, mietverhaeltnis_id: "", offen: blaetter.length > 0, blaetter,
        ergaenzungen: blaetter.length > 0 ? [{ feld: "kaution_cent", wert: 120000, fundstelle: stelle }] : [],
        abweichungen: [],
      };
    },

    async belegNachtragEintragen(id: string, uebernehmen: Nachtragsergaenzung[]): Promise<NachtragEingetragen> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const rest = { ...(b.nachtraege ?? {}) };
      delete rest[id];
      speichere({ ...b, nachtraege: rest });
      return { mietverhaeltnis_id: "", eingetragen: uebernehmen, geblieben: [] };
    },

    /* Nachreichen im Nachbau (ADR 0446): abgelegt wie jedes Hochladen,
       dann am Kopf eingehaengt, ans Ende. Gelesen wird nichts. An einem
       uebernommenen Vertrag steht danach der Nachtrag, an einer
       uebernommenen Rechnung ein Rechnungsnachtrag. */
    async belegNachreichen(id: string, datei: File): Promise<SeiteNachgereicht> {
      const vorher = lade();
      verlangeSitzung(vorher);
      const zeile = belege(vorher).find((x) => x.id === id);
      if (!zeile) throw new ApiFehler("beleg_nicht_gefunden", "Zu diesem Dokument gibt es nichts.");
      const kopfId = (vorher.belege.find((x) => x.id === id) as MockBeleg | undefined)?.teil_von ?? id;
      const a = await this.belegHochladen(datei, zeile.erklaerte_art ?? undefined, zeile.objekt_id ?? undefined);
      const b = lade();
      const blatt = [a.beleg_id];
      const uebernommen = zeile.vom_nutzer_geprueft || !!zeile.automatisch_uebernommen_am;
      const vertrag = uebernommen && geltendeArt(zeile) === "mietvertrag";
      const rechnung = uebernommen && zeile.kostenbeleg;
      speichere({
        ...b,
        belege: b.belege.map((x) => (x.id === a.beleg_id ? { ...x, teil_von: kopfId, objekt_id: zeile.objekt_id ?? null } : x)),
        ...(vertrag ? { nachtraege: { ...(b.nachtraege ?? {}), [kopfId]: [...(b.nachtraege?.[kopfId] ?? []), ...blatt] } } : {}),
        ...(rechnung ? { rechnungsnachtraege: { ...(b.rechnungsnachtraege ?? {}), [kopfId]: [...(b.rechnungsnachtraege?.[kopfId] ?? []), ...blatt] } } : {}),
        fehlende_seiten_weg: { ...(b.fehlende_seiten_weg ?? {}), [kopfId]: "4" },
      });
      const angehaengt = b.belege.filter((x) => (x as MockBeleg).teil_von === kopfId).map((x) => x.id);
      return {
        kopf_id: kopfId, beleg_id: a.beleg_id, blaetter: [kopfId, ...angehaengt, ...blatt], hinweise: [],
        nachzulesen: false, gelesen: true, ...(vertrag ? { nachgereicht: true as const } : {}),
      };
    },

    /* Der Hinweis im Nachbau: an jedem Mietvertrag fehlt Seite 4, bis eine
       Seite nachgereicht oder der Hinweis weggeklickt ist. */
    async belegFehlendeSeite(id: string): Promise<FehlendeSeite> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const zeile = belege(b).find((x) => x.id === id);
      const weg = b.fehlende_seiten_weg?.[id];
      const zeigt = zeile !== undefined && geltendeArt(zeile) === "mietvertrag" && weg === undefined;
      /* Ein Bescheid, dem nur die Rechtsbehelfsbelehrung fehlt, mit
         "seite-entbehrlich" im Dateinamen (ADR 0513, #1746): kein Hinweis,
         nur der leise Satz. */
      if (zeile !== undefined && /seite-entbehrlich/i.test(zeile.original_dateiname ?? "")) {
        return { kopf_id: id, hinweis: null, entbehrlich: { seiten: [2], text: satzZu("seite_entbehrlich", { blattseiten: [2] }) } };
      }
      /* Eine Rechnung mit "fehlende-seiten" im Dateinamen, zum Ansehen (#1607). */
      if (zeile !== undefined && weg === undefined && /fehlende-seiten/i.test(zeile.original_dateiname ?? "")) {
        return { kopf_id: id, hinweis: { schluessel: "2-8", text: "Laut den Seitenzahlen fehlen die Seiten 2 bis 8." } };
      }
      return { kopf_id: id, hinweis: zeigt ? { schluessel: "4", text: "Laut den Seitenzahlen fehlt Seite 4." } : null };
    },

    async belegFehlendeSeiteWegklicken(id: string, schluessel: string): Promise<FehlendeSeiteWeggeklickt> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      speichere({ ...b, fehlende_seiten_weg: { ...(b.fehlende_seiten_weg ?? {}), [id]: schluessel } });
      return { kopf_id: id, schluessel };
    },

    /* Im Nachbau liefert die nachgereichte Seite einen anderen Gesamtbetrag. */
    async belegRechnungsnachtrag(id: string): Promise<Rechnungsnachtrag> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const blaetter = b.rechnungsnachtraege?.[id] ?? [];
      const zeile = belege(b).find((x) => x.id === id);
      const gespeichert = zeile?.bruttobetrag_cent ?? null;
      return {
        kopf_id: id, offen: blaetter.length > 0, blaetter, positionen: [],
        felder: blaetter.length > 0 ? [{ feld: "bruttobetrag_cent", auf_der_seite: (gespeichert ?? 0) + 4250, gespeichert, blatt: blaetter[0] }] : [],
      };
    },

    async belegRechnungsnachtragErledigen(id: string): Promise<RechnungsnachtragErledigt> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const blaetter = b.rechnungsnachtraege?.[id] ?? [];
      const rest = { ...(b.rechnungsnachtraege ?? {}) };
      delete rest[id];
      speichere({ ...b, rechnungsnachtraege: rest });
      return { kopf_id: id, blaetter };
    },

    /* Im Mock gibt es keinen Eingang: eine Datei bekommt ihr Objekt beim
       Hochladen. Die Zuordnung setzt es trotzdem um, damit die Oberflaeche
       gegen beide Seiten dieselbe Methode ruft. */
    async belegZuordnen(id: string, objektId: string): Promise<Beleg> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const vorhanden = b.belege.find((x) => x.id === id);
      if (!vorhanden) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      /* Wie am Server (`belegZuordnen` in lib/server/belege.ts): an einer
         uebernommenen Rechnung abgelehnt, seit #1561 mit Kennung. */
      if (vorhanden.vom_nutzer_geprueft) {
        throw absage("bereits_bestaetigt", "erst_bestaetigung_zuruecknehmen", { schritt: "zuordnen" });
      }
      const neu = { ...vorhanden, objekt_id: objektId };
      speichere({ ...b, belege: b.belege.map((x) => (x.id === id ? neu : x)) });
      return neu;
    },

    /* Der Weg zurueck wie am Server (objektZurueck in
       lib/server/vorbelegtes-objekt.ts): Absagen in derselben Reihenfolge,
       eine ohne Karte uebernommene Rechnung verliert ihre Kostenzeilen. */
    async belegObjektZurueck(id: string): Promise<import("./typen").ObjektZurueckgestellt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const x = b.belege.find((y) => y.id === id);
      if (!x) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      const vorgabe = x.objekt_umgehaengt_von ?? null;
      if (vorgabe === null || vorgabe === x.objekt_id) throw absage("zustand_unmoeglich", "stand_geaendert", { gegenstand: "dokument" });
      if (x.vom_nutzer_geprueft) throw absage("bereits_bestaetigt", "schon_uebernommen", { gegenstand: "dokument" });
      /* Wie `pruefeObjekt` am Server: das alte Objekt muss es noch geben. */
      if (!b.objekte.some((o) => o.id === vorgabe)) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" }, "objekt_id");
      const ohneKarte = (x.automatisch_uebernommen_am ?? null) !== null;
      const zurueck: MockBeleg = {
        ...x,
        objekt_id: vorgabe,
        objekt_umgehaengt_von: null,
        objekt_zurueckgestellt: true,
        ...(ohneKarte ? { automatisch_uebernommen_am: null, uebernahme: "nicht_uebernommen" as const, positionen: [] } : {}),
      };
      speichere({ ...b, belege: b.belege.map((y) => (y.id === id ? zurueck : y)) });
      return { beleg_id: id, objekt_id: vorgabe };
    },

    /* Wie am Server (rechnungenDesStapelsZuordnen in
       lib/server/stapel-zuordnen.ts, ADR 0481): erst wenn jeder Mietvertrag
       des Stapels uebernommen oder abgelegt ist, und nur sicher erkannt. */
    async stapelZuordnen(belegIds: string[]): Promise<import("./typen").StapelZugeordnet> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const stapel = belege(b).filter((x) => belegIds.includes(x.id));
      const offen = stapel.some((x) => geltendeArt(x) === "mietvertrag" && !x.vom_nutzer_geprueft && !x.frueherer_vertrag);
      if (offen) return { entschieden: false, zugeordnet: [], uebernommen: [] };
      const zugeordnet: { beleg_id: string; objekt_id: string }[] = [];
      for (const x of stapel) {
        if (!["rechnung", "abschlagsrechnung", "gebuehrenbescheid", "versicherungsbeitrag", "mahnung", "messdienstabrechnung", "hausgeldabrechnung"].includes(geltendeArt(x) ?? "")
          || x.objekt_id || x.vom_nutzer_geprueft || x.automatisch_uebernommen_am) continue;
        const ziel = objektfrageImMock(b, x).vorschlag_objekt?.objekt_id ?? null;
        if (ziel) zugeordnet.push({ beleg_id: x.id, objekt_id: ziel });
      }
      const neu = {
        ...b,
        belege: b.belege.map((y) => {
          const z = zugeordnet.find((t) => t.beleg_id === y.id);
          return z ? { ...y, objekt_id: z.objekt_id } : y;
        }),
      };
      speichere(neu);
      /* Die Zahlen je Objekt wie am Server (ADR 0485, Punkt 6; #1652), hier
         nur ueber den Stapel der Anfrage. */
      const imStapel = belege(neu).filter((x) => belegIds.includes(x.id));
      const je_objekt = [...new Set(imStapel.map((x) => x.objekt_id).filter((o): o is string => !!o))].map((objekt_id) => {
        const hier = imStapel.filter((x) => x.objekt_id === objekt_id);
        const fertig = (x: (typeof hier)[number]) => x.vom_nutzer_geprueft || !!x.automatisch_uebernommen_am;
        return {
          objekt_id,
          dokumente: hier.length,
          uebernommen: hier.filter(fertig).length,
          zu_pruefen: hier.filter((x) => !fertig(x)).length,
          abgelegt: 0,
          abrechnungen_zu_pruefen: hier.filter((x) => geltendeArt(x) === "eigene_abrechnung" && !fertig(x)).map((x) => x.id),
        };
      });
      const ohne_objekt = imStapel.filter((x) => !x.objekt_id).map((x) => ({ beleg_id: x.id, kennung: null, satz: null }));
      return { entschieden: true, zugeordnet, uebernommen: [], weitere_zugeordnet: [], je_objekt, ohne_objekt };
    },

    /* Wie am Server (offenerStapel in lib/server/stapel-zuordnen.ts): der
       Nachbau liest nicht im Hintergrund, also nur der offene Vertrag. */
    async stapelOffen(): Promise<import("./typen").OffenerStapel> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const offen = belege(b).filter((x) => (b.upload.stammdaten ?? []).includes(x.id)
        && !x.objekt_id && !x.vom_nutzer_geprueft && !x.frueherer_vertrag);
      const wieder = offen.some((x) => geltendeArt(x) === "mietvertrag");
      const mitKosten = ["rechnung", "abschlagsrechnung", "gebuehrenbescheid", "versicherungsbeitrag", "mahnung", "messdienstabrechnung", "hausgeldabrechnung"];
      return {
        wiederaufnehmen: wieder, liest: false, beleg_ids: wieder ? offen.map((x) => x.id) : [],
        nachzuordnen: wieder ? [] : offen.filter((x) => mitKosten.includes(geltendeArt(x) ?? "")).map((x) => x.id),
      };
    },

    async profilSpeichern(anfrage: ProfilSpeichernAnfrage): Promise<Profil> {
      await warte();
      const b = lade();
      const sitzung = verlangeSitzung(b);

      if (!anfrage.vorname.trim() || !anfrage.nachname.trim()) {
        throw new ApiFehler(
          "name_fehlt",
          "Vor- und Nachname werden benötigt.",
          "vorname",
        );
      }

      if (
        anfrage.rechtsform === "gesellschaft" &&
        !anfrage.gesellschaft?.name.trim()
      ) {
        throw new ApiFehler(
          "gesellschaftsname_fehlt",
          "Der Name der Gesellschaft wird benötigt.",
          "gesellschaftsname",
        );
      }

      /* Der Anzeigename ist der Name, unter dem die Abrechnung hinausgeht:
         bei einer Gesellschaft deren Name, sonst der der Person.
         `ist_unternehmer` haengt an der Gesellschaftsform und nicht daran,
         dass ueberhaupt eine Gesellschaft vorliegt. */
      const gesellschaft = anfrage.gesellschaft;
      const profil: Profil = {
        id: sitzung.benutzer_id,
        anzeigename:
          anfrage.rechtsform === "gesellschaft" && gesellschaft
            ? gesellschaft.name.trim()
            : `${anfrage.vorname} ${anfrage.nachname}`.trim(),
        ist_unternehmer:
          anfrage.rechtsform === "gesellschaft" &&
          gesellschaft !== null &&
          FORMKAUFLEUTE.includes(gesellschaft.form),
        ...anfrage,
        /* Das Konto hat seinen eigenen Weg und bleibt beim Speichern stehen,
           wie am Server (ADR 0243). */
        zahlungskonto: b.profil?.zahlungskonto ?? null,
      };
      speichere({ ...b, profil });
      return profil;
    },

    async profilLaden(): Promise<Profil | null> {
      await warte(80);
      return lade().profil;
    },

    /* Wie am Server (ADR 0243): normalisiert gespeichert, die Pruefziffer
       mit derselben Regel (`ibanMangel` aus lib/iban.ts). */
    async profilZahlungskontoSetzen(konto: Zahlungskonto | null): Promise<Zahlungskonto | null> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      if (!b.profil) throw new ApiFehler("profil_fehlt", "Legen Sie zuerst Ihre Angaben an.");
      const gespeichert = pruefeZahlungskonto(konto);
      speichere({ ...b, profil: { ...b.profil, zahlungskonto: gespeichert } });
      return gespeichert;
    },

    /* Wie `verbrauchsanteile` am Server (ADR 0241), vereinfacht: jede
       Messdienstabrechnung des Objekts nennt 50 % nach Verbrauch, fuer
       Heizung und Warmwasser. Die juengste ist der Vorschlag; weicht das
       Objekt ab, steht ein Satz da. */
    async verbrauchsanteilVorschlag(objektId: string): Promise<Verbrauchsanteilvorschlaege> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const o = b.objekte.find((x) => x.id === objektId);
      if (!o) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      const quellen = belege(b)
        .filter((x) => x.objekt_id === objektId && geltendeArt(x) === "messdienstabrechnung")
        .map((x) => ({
          beleg_id: x.id,
          art: "messdienstabrechnung" as const,
          zeitraum_bis: x.positionen.map((p) => p.leistungszeitraum_bis || p.leistungszeitraum_von).filter(Boolean).sort().at(-1) ?? null,
          verbrauch_hundertstel: 5000,
          wortlaut: "davon 50 % nach Verbrauch",
          in_spanne: true,
        }))
        .sort((x, y) => (y.zeitraum_bis ?? "").localeCompare(x.zeitraum_bis ?? ""));
      const jeArt = (wert: number | null, mitWasser: boolean) => {
        const am = wert === null ? null : Math.round(wert * 10000);
        const q = mitWasser ? quellen : [];
        const vorschlag = q.find((x) => x.in_spanne) ?? null;
        const bis = vorschlag?.zeitraum_bis ? ` bis ${datumText(vorschlag.zeitraum_bis)}` : "";
        return {
          am_objekt_hundertstel: am,
          vorschlag,
          quellen: q,
          uneinig: new Set(q.map((x) => x.verbrauch_hundertstel)).size > 1,
          offener_punkt: vorschlag && am !== vorschlag.verbrauch_hundertstel
            ? `Die Abrechnung des Messdienstes${bis} verteilt ${vorschlag.verbrauch_hundertstel / 100} % der Kosten nach Verbrauch, am Objekt stehen ${am === null ? "keine Angabe" : `${am / 100} %`}.`
            : null,
        };
      };
      return {
        objekt_id: objektId,
        heizung: jeArt(o.verbrauchsanteil_heizung ?? null, true),
        warmwasser: jeArt(o.verbrauchsanteil_warmwasser ?? null, o.warmwasser_verbunden),
      };
    },

    async verbrauchsanteilUebernehmen(objektId: string, art: Verbrauchsart, belegId: string): Promise<VerbrauchsanteilUebernommen> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      if (!b.objekte.some((o) => o.id === objektId)) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      const beleg = belege(b).find((x) => x.id === belegId && x.objekt_id === objektId);
      if (!beleg) throw new ApiFehler("beleg_nicht_gefunden", "Dieses Dokument gehört nicht zu dem Objekt.");
      const feld = art === "heizung" ? "verbrauchsanteil_heizung" : "verbrauchsanteil_warmwasser";
      speichere({ ...b, objekte: b.objekte.map((o) => (o.id === objektId ? { ...o, [feld]: 0.5 } : o)) });
      return { objekt_id: objektId, art, verbrauch_hundertstel: 5000 };
    },

    /* Wie am Server (ADR 0356, Punkt 2; Nachpruefung #1029): was sicher ist,
       wird still eingetragen, der Rest kommt als Vorschlag mit „prüfen“. Die
       Regel ist `flaechenvorschlaege` aus lib/wohnflaeche.ts. */
    async wohnflaechenNachziehen(objektId: string): Promise<Wohnflaechennachzug> {
      await warte(60);
      let b = lade();
      verlangeSitzung(b);
      if (!b.objekte.some((o) => o.id === objektId)) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      const alle = flaechenvorschlaegeImMock(b, objektId);
      const still = alle.filter((v) => v.still);
      for (const v of still) b = mitFlaeche(b, v);
      if (still.length > 0) speichere(b);
      return { objekt_id: objektId, eingetragen: still, vorschlaege: alle.filter((v) => !v.still) };
    },

    /* Ein Vorschlag mit „prüfen“, uebernommen. Gilt er nicht mehr - die
       Einheit hat inzwischen eine Flaeche, oder die Abrechnung ist eine
       andere -, wie am Server `wohnflaeche_vorschlag_entfallen`. */
    async wohnflaecheUebernehmen(einheitId: string, belegId: string): Promise<WohnflaecheUebernommen> {
      await warte(60);
      const b = lade();
      verlangeSitzung(b);
      const objekt = b.objekte.find((o) => o.einheiten.some((e) => e.id === einheitId));
      if (!objekt) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "einheit" });
      const v = flaechenvorschlaegeImMock(b, objekt.id).find((x) => x.einheit_id === einheitId && x.beleg_id === belegId);
      if (!v) throw absage("stand_geaendert", "wohnflaeche_vorschlag_entfallen", {});
      speichere(mitFlaeche(b, v));
      return { einheit_id: einheitId, wohnflaeche_m2: v.hundertstel / 100, wohnflaeche_herkunft: "abrechnung", beleg_id: v.beleg_id };
    },

    /* Wie `stufeEin` am Server (ADR 0227), stark vereinfacht: der Nachbau
       kennt nur den Vertrag, den der Vermieter als frueheren markiert hat.
       Satz und Grund im Wortlaut der Schluessel des Servers. */
    async schreibenEinstufen(): Promise<Archiveinstufung[]> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      return archivImNachbau(b);
    },

    async schreibenEinordnen(): Promise<SchreibenEingeordnet> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      return { eingeordnet: archivImNachbau(b).filter((e) => e.eingeordnet_von === "software"), offen: [] };
    },

    async zurueckholen(belegId: string): Promise<Zurueckgeholt> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      const beleg = b.belege.find((x) => x.id === belegId);
      if (beleg && (beleg as Beleg).abrechnung_im_archiv) {
        const am0 = new Date().toISOString();
        speichere({ ...b, belege: b.belege.map((x) => (x.id === belegId ? { ...x, abrechnung_im_archiv: false, zurueckgeholt_am: am0 } as MockBeleg : x)) });
        return { beleg_id: belegId, fall: "archiviert", zurueckgeholt_am: am0 } as Zurueckgeholt;
      }
      if (!beleg || !beleg.frueherer_vertrag) throw new ApiFehler("zustand_unmoeglich", "Dieses Dokument liegt nicht im Archiv.");
      const am = new Date().toISOString();
      speichere({ ...b, belege: b.belege.map((x) => (x.id === belegId ? { ...x, frueherer_vertrag: false, zurueckgeholt_am: am } as MockBeleg : x)) });
      return {
        beleg_id: belegId, fall: "frueherer_vertrag", zurueckgeholt_am: am,
        hinweis: "Ein beim Markieren angegebener Auszug steht nicht am Dokument. Geben Sie ihn beim Übernehmen wieder an.",
      };
    },

    async objektZahlungskontoSetzen(objektId: string, konto: Zahlungskonto | null): Promise<Zahlungskonto | null> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      if (!b.objekte.some((o) => o.id === objektId)) throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      const gespeichert = pruefeZahlungskonto(konto);
      speichere({ ...b, objekte: b.objekte.map((o) => (o.id === objektId ? { ...o, zahlungskonto: gespeichert } : o)) });
      return gespeichert;
    },

    /* Hier stand bis zum 2026-09-14 ein `objekteSpeichern`, das den ganzen
       Bestand ersetzte — und sich damit anders verhielt als der echte Server,
       der jedes Mal neu anlegte. Genau deshalb ist der Fehler in der Stellung
       `mock` nie aufgefallen: dort verdoppelte nichts, dort ging anderes
       verloren. Beide Wege gehen jetzt ueber `objektSpeichern`. */

    async objektSpeichern(id: string | null, aenderung: Objektaenderung): Promise<Objekt> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const alt = id === null ? null : b.objekte.find((o) => o.id === id);
      if (id !== null && !alt) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      if (!aenderung.bezeichnung.trim()) throw new ApiFehler("bezeichnung_fehlt", "Das Objekt braucht eine Bezeichnung.");
      /* Ein Teil der Pruefung am Server (`einheitsmaengelMitKennung` in
         lib/server/stammdaten.ts), mit Feld (ADR 0334, #983): eine Wohnflaeche
         von null oder weniger. */
      const mitFeld: Mangel[] = aenderung.einheiten.flatMap((e, i) => {
        if (e.wohnflaeche_m2 === null || e.wohnflaeche_m2 === undefined || e.wohnflaeche_m2 > 0) return [];
        const name = e.bezeichnung?.trim();
        const wo = name ? `Einheit „${name}“` : `Einheit ${i + 1}`;
        return [freierMangel(`${wo}: die Wohnfläche ist ${e.wohnflaeche_m2}. Entweder eine Zahl größer null oder gar keine.`, `einheiten.${i + 1}.wohnflaeche_m2`)];
      });
      if (mitFeld.length > 0) {
        throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, mitFeld.map((m) => m.satz), {
          maengel_mit_kennung: mitFeld,
        });
      }
      /* Faellt eine Einheit mit Mietverhaeltnissen weg, fragt der Server
         zuerst und nennt die Mieter (ADR 0493, #1554); erst wenn
         `entfernen_bestaetigt` genau diese Schluessel nennt, wird entfernt.
         Im Nachbau ohne die Sperre fuer Zahlungen und Abrechnungen. */
      if (alt) {
        const bleibt = new Set(aenderung.einheiten.flatMap((e) => (e.id ? [e.id] : [])));
        const mitgehend = alt.einheiten.filter((e) => !bleibt.has(e.id)).flatMap((e) => e.mietverhaeltnisse.map((mv) => ({
          schluessel: `${mv.id}:${(mv.mieter ?? []).length}`, mietverhaeltnis_id: mv.id, einheit_id: e.id, einheit: e.bezeichnung ?? "",
          beginn: mv.beginn, ende: mv.ende, mieter: [mv.hauptmieter, ...(mv.mieter ?? []).slice(1)].map((m) => `${m.vorname} ${m.nachname}`.trim()).filter(Boolean),
        })));
        const bestaetigt = new Set(aenderung.entfernen_bestaetigt ?? []);
        if (mitgehend.length > 0 && !(bestaetigt.size === mitgehend.length && mitgehend.every((m) => bestaetigt.has(m.schluessel)))) {
          const namen = mitgehend.flatMap((m) => m.mieter);
          const genannt = namen.length ? `das Mietverhältnis mit ${namen.join(" und ")}` : null;
          const meldung = satzZu("einheit_entfernen_bestaetigen", { mitgehend: genannt, anzahl: mitgehend.length });
          throw new ApiFehler("einheit_entfernen_frage", meldung, "entfernen_bestaetigt", undefined, { ok: false, code: "einheit_entfernen_frage", meldung, mietverhaeltnisse: mitgehend });
        }
      }
      const objektId = alt?.id ?? neueKennung();
      /* Wohnungen mit bekannter Kennung bleiben dieselben Zeilen und behalten
         ihre Mietverhaeltnisse - die pflegt mietverhaeltnisseSpeichern. */
      const { einheiten, ...felder } = aenderung;
      const neu: Objekt = {
        ...felder,
        /* Fehlt das Prinzip, bleibt es, wie es ist; ein neues Haus ist dann
           „noch offen“ (ADR 0353), wie am Server ohne Vorgabewert. */
        abrechnungsprinzip: felder.abrechnungsprinzip === undefined ? alt?.abrechnungsprinzip ?? null : felder.abrechnungsprinzip,
        /* Ebenso die Eigentuemergemeinschaft (ADR 0337, Punkt 1), wie
           `objektzeile` in lib/server/stammdaten.ts. */
        ist_weg: felder.ist_weg === undefined ? alt?.ist_weg ?? null : felder.ist_weg,
        miteigentumsanteile_gesamt: felder.miteigentumsanteile_gesamt === undefined ? alt?.miteigentumsanteile_gesamt ?? null : felder.miteigentumsanteile_gesamt,
        id: objektId,
        /* Hat seinen eigenen Weg und bleibt beim Speichern stehen (ADR 0243). */
        zahlungskonto: alt?.zahlungskonto ?? null,
        einheiten: einheiten.map((e) => {
          const bestehend = e.id ? alt?.einheiten.find((x) => x.id === e.id) : undefined;
          const { mietverhaeltnisse, ...eFelder } = e;
          delete eFelder.id;
          const einheitId = bestehend?.id ?? neueKennung();
          return {
            ...eFelder,
            /* Die Herkunft der Flaeche bleibt, solange die Zahl gleich bleibt,
               wie am Server (Nachpruefung, Runde 3). */
            ...flaechenherkunftNachAendern(eFelder.wohnflaeche_m2 ?? null, bestehend),
            /* Fehlt der Anteil, bleibt er, wie am Server (Nachpruefung zu #914). */
            miteigentumsanteil: eFelder.miteigentumsanteil === undefined ? bestehend?.miteigentumsanteil ?? null : eFelder.miteigentumsanteil,
            id: einheitId,
            objekt_id: objektId,
            mietverhaeltnisse: bestehend ? bestehend.mietverhaeltnisse : mietverhaeltnisse.map((mv) => mitKennungen(mv, einheitId)),
          };
        }),
      };
      speichere({ ...b, objekte: alt ? b.objekte.map((o) => (o.id === objektId ? neu : o)) : [...b.objekte, neu] });
      return neu;
    },

    async objektLoeschen(id: string): Promise<void> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      if (!b.objekte.some((o) => o.id === id)) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      /* Wie on delete cascade im Schema: Belege des Objekts und alles, was
         an seinen Abrechnungen haengt, gehen mit. */
      const ohne = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith(`${id}:`)));
      speichere({
        ...b,
        objekte: b.objekte.filter((o) => o.id !== id),
        belege: b.belege.filter((x) => x.objekt_id !== id),
        laeufe: ohne(b.laeufe),
        pruefungen: ohne(b.pruefungen),
        zahlungen: ohne(b.zahlungen),
        freigaben: ohne(b.freigaben),
        einnahmen: ohne(b.einnahmen ?? {}),
        vorwegabzuege: ohne(b.vorwegabzuege ?? {}),
      });
    },

    async mietverhaeltnisseSpeichern(
      einheitId: string,
      alle: Array<Mietverhaeltniseingabe | Mietverhaeltnisentfernung>,
    ): Promise<Objekt[]> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      /* Wie am Server seit ADR 0331 (#933): geloescht wird nur, was die Liste
         zum Entfernen nennt. Ein Mietverhaeltnis, das darin fehlt, bleibt. */
      const istEntfernung = (m: Mietverhaeltniseingabe | Mietverhaeltnisentfernung): m is Mietverhaeltnisentfernung =>
        (m as { entfernen?: unknown }).entfernen === true;
      const weg = new Set(alle.filter(istEntfernung).map((m) => m.id));
      /* Eine Sache ohne Betrag wird ein Vermerk an der Wohnung, wie am
         Server (`schreibeMietsachen`, ADR 0339, Nachpruefung #909). */
      const getrennt = alle.filter((m): m is Mietverhaeltniseingabe => !istEntfernung(m)).map(sachenOhneBetrag);
      const eingaben = getrennt.map((g) => g.mv);
      const neueVermerke = getrennt.flatMap((g) => g.vermerke);
      let gefunden = false;
      const objekte = b.objekte.map((o) => ({
        ...o,
        einheiten: o.einheiten.map((e) => {
          if (e.id !== einheitId) return e;
          gefunden = true;
          /* Was genannt ist, wird neu geschrieben; was die Stufen ueberleben
             laesst, ist allein der Merkzettel. */
          const vorher = merkzettel(e.mietverhaeltnisse);
          /* Das Blatt bleibt am wiedererkannten Mietverhaeltnis, wie am Server
             (ADR 0191: dieselbe Beginn-Zeile wird geaendert und nicht neu
             angelegt). Ohne das verlor der Mock beim Berichtigen die
             `beleg_id`, und der Pruefbildschirm fand sein Mietverhaeltnis nicht
             mehr (2026-10-02). */
          /* Seit ADR 0270 (#631) zuerst an der Kennung, dann am Beginn: ein
             berichtigter Beginn behaelt sein Blatt. */
          const blattZu = (mv: Mietverhaeltniseingabe) =>
            (mv.id ? e.mietverhaeltnisse.find((alt) => alt.id === mv.id) : undefined)?.beleg_id
            ?? e.mietverhaeltnisse.find((alt) => alt.beginn === mv.beginn)?.beleg_id
            ?? null;
          const getroffen = (alt: Mietverhaeltnis) =>
            eingaben.some((mv) => (mv.id ? mv.id === alt.id : mv.beginn === alt.beginn));
          const bleiben = e.mietverhaeltnisse.filter((alt) => !weg.has(alt.id) && !getroffen(alt));
          /* Eine neu entstehende Sache mit Betrag verbraucht einen Vermerk
             derselben Art, wie am Server (`planeVermerkverbrauch`, #1370). */
          const neu = eingaben.flatMap((mv) => neueSachenImMock(mv, e.mietverhaeltnisse.find((alt) => (mv.id ? alt.id === mv.id : alt.beginn === mv.beginn))));
          return mitVermerken({
            ...e,
            vermerke: neu.length > 0 ? vermerkeOhneSachen(e.vermerke ?? [], neu) : e.vermerke,
            mietverhaeltnisse: [...bleiben, ...eingaben.map((mv) => mitKennungen(mv, einheitId, vorher, blattZu(mv)))],
          }, neueVermerke, null);
        }),
      }));
      if (!gefunden) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "einheit" });
      speichere({ ...b, objekte });
      return objekte;
    },

    async objekteLaden(): Promise<Objekt[]> {
      await warte(80);
      const b = lade();
      /* Wie am Server (lib/server/stammdaten.ts, `ist_weg_vorschlag`): solange
         offen ist, ob das Objekt zu einer Eigentuemergemeinschaft gehoert,
         eine Hausgeldabrechnung des Objekts als Vorschlag (ADR 0337,
         Punkt 3). Eingetragen wird nichts. */
      const hausgeld = belege(b).filter((x) => x.objekt_id !== null && geltendeArt(x) === "hausgeldabrechnung");
      return mitAktuellem(b.objekte).map((o) => {
        const h = (o.ist_weg ?? null) === null ? hausgeld.find((x) => x.objekt_id === o.id) : undefined;
        return { ...o, ist_weg_vorschlag: h ? { beleg_id: h.id } : null };
      });
    },

    async zusammenfassungLaden(): Promise<Zusammenfassung> {
      await warte(150);
      const b = lade();
      const sitzung = verlangeSitzung(b);
      return {
        email: sitzung.email,
        objekte: b.objekte,
        anzahl_objekte: b.objekte.length,
        anzahl_einheiten: b.objekte.reduce((s, o) => s + o.einheiten.length, 0),
        anzahl_mietverhaeltnisse: b.objekte.reduce(
          (s, o) => s + o.einheiten.reduce((t, e) => t + e.mietverhaeltnisse.length, 0),
          0,
        ),
      };
    },

    async einrichtungAbschliessen(): Promise<Abschluss> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const abgeschlossen_am = new Date().toISOString();
      /* Das Abschliessen bestaetigt jeden ungeprueften Vertrag, wie am Server
         (ADR 0203, Punkt 3; ADR 0206). */
      speichere({
        ...b,
        abgeschlossen_am,
        belege: b.belege.map((x) => (x.uebernahme === "ungeprueft" && x.dokumentart === "mietvertrag"
          ? { ...x, vom_nutzer_geprueft: true, uebernahme: "geprueft" as const } : x)),
      });
      return { abgeschlossen_am };
    },

    async einrichtungsstandLaden(): Promise<Einrichtungsstand> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      return { abgeschlossen_am: b.abgeschlossen_am, weiter: weiterAb(b) };
    },

    async abrechnungenAuflisten(): Promise<Abrechnung[]> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      return abrechnungen(b);
    },

    async abrechnungLaden(id: string): Promise<Abrechnung> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === id);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return a;
    },

    async abrechnungPositionAendern(
      abrechnungId: string,
      positionId: string,
      aenderung: Positionsaenderung,
    ): Promise<Abrechnung> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      const pos = a?.positionen.find((x) => x.id === positionId);
      if (!a || !pos) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "position" });

      /* Die Aenderung landet an der Kostenposition des Belegs - dort steht
         der Schluessel im Schema. "Nicht umlagefaehig" ist ein Schluessel,
         kein Haekchen; wieder umlagefaehig heisst: neu waehlen. */
      const alle = belege(b).map((x) => {
        if (x.id !== pos.beleg_id) return x;
        return {
          ...x,
          positionen: x.positionen.map((p) => {
            if (p.id !== positionId) return p;
            let schluessel: Positionsschluessel | null = p.umlageschluessel;
            let klaerung = p.klaerung_antwort;
            if (aenderung.umlageschluessel !== undefined && aenderung.umlageschluessel !== null) {
              schluessel = aenderung.umlageschluessel;
              if (klaerung === "nicht_umlagefaehig") klaerung = "umlagefaehig";
            }
            if (aenderung.umlagefaehig === false) schluessel = "nicht_umlagefaehig";
            if (aenderung.umlagefaehig === true && schluessel === "nicht_umlagefaehig") {
              schluessel = null;
              if (klaerung === "nicht_umlagefaehig") klaerung = "";
            }
            /* Wie am Server (ADR 0317, Punkt 5): bei einer Kostenart mit
               Rueckfrage ist ein gesetzter Schluessel die neue Antwort. */
            if (schluessel !== null) klaerung = antwortZumSchluessel(p.kostenart_code, schluessel) ?? klaerung;
            return { ...p, umlageschluessel: schluessel, klaerung_antwort: klaerung };
          }),
        };
      });
      speichere({ ...b, belege: alle });
      const neu = abrechnungen(lade()).find((x) => x.id === abrechnungId);
      if (!neu) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return neu;
    },

    async abrechnungLaufSetzen(abrechnungId: string, schritt: Laufschritt): Promise<Abrechnung> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      if (!abrechnungen(b).some((x) => x.id === abrechnungId)) {
        throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      }
      speichere({ ...b, laeufe: { ...b.laeufe, [abrechnungId]: schritt } });
      const neu = abrechnungen(lade()).find((x) => x.id === abrechnungId);
      if (!neu) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return neu;
    },

    async abrechnungPruefungLaden(abrechnungId: string): Promise<Pruefung> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return mitPersonenfragen(b, a, mitBefunden(b, a, mitRechnungshinweisen(b, a, pruefung(b, a))));
    },

    async abrechnungLueckeSetzen(abrechnungId: string, kostenart: string, bestaetigt: boolean): Promise<Pruefung> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      const alt = b.pruefungen[abrechnungId] ?? { luecken: [], mietverhaeltnisse: [] };
      const luecken = bestaetigt
        ? [...new Set([...alt.luecken, kostenart])]
        : alt.luecken.filter((k) => k !== kostenart);
      speichere({ ...b, pruefungen: { ...b.pruefungen, [abrechnungId]: { ...alt, luecken } } });
      return (() => { const n = lade(); return mitPersonenfragen(n, a, mitBefunden(n, a, mitRechnungshinweisen(n, a, pruefung(n, a)))); })();
    },

    async abrechnungMietverhaeltnisBestaetigen(abrechnungId: string, mietverhaeltnisId: string, bestaetigt: boolean): Promise<Pruefung> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      const alt = b.pruefungen[abrechnungId] ?? { luecken: [], mietverhaeltnisse: [] };
      const vorher = alt.mietverhaeltnisse ?? [];
      const mietverhaeltnisse = bestaetigt
        ? [...new Set([...vorher, mietverhaeltnisId])]
        : vorher.filter((k) => k !== mietverhaeltnisId);
      speichere({ ...b, pruefungen: { ...b.pruefungen, [abrechnungId]: { ...alt, mietverhaeltnisse } } });
      return (() => { const n = lade(); return mitPersonenfragen(n, a, mitBefunden(n, a, mitRechnungshinweisen(n, a, pruefung(n, a)))); })();
    },

    /* Der Nachbau fragt die Wartung nicht (kein Rechenkern); er nimmt die
       Antwort an und vergisst sie. */
    async thermeWartungSetzen(): Promise<void> {
      await warte();
    },

    async abrechnungVorauszahlungBehalten(abrechnungId: string, mietverhaeltnisId: string, behalten: boolean): Promise<Pruefung> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      const alt = b.pruefungen[abrechnungId] ?? { luecken: [], mietverhaeltnisse: [] };
      const vorher = (alt.behalten ?? []).filter((k) => k !== mietverhaeltnisId);
      speichere({ ...b, pruefungen: { ...b.pruefungen, [abrechnungId]: { ...alt, behalten: behalten ? [...vorher, mietverhaeltnisId] : vorher } } });
      return (() => { const n = lade(); return mitPersonenfragen(n, a, mitBefunden(n, a, mitRechnungshinweisen(n, a, pruefung(n, a)))); })();
    },

    async abrechnungZahlungenLaden(abrechnungId: string): Promise<Zahlungen> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return zahlungen(b, a);
    },

    async abrechnungZahlungSetzen(abrechnungId: string, mietverhaeltnisId: string, aenderung: Zahlungsaenderung): Promise<Zahlungen> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      if (!zahlungen(b, a).mietverhaeltnisse.some((z) => z.mietverhaeltnis_id === mietverhaeltnisId)) {
        throw new ApiFehler("nicht_gefunden", "Dieses Mietverhältnis gibt es im Zeitraum nicht.");
      }
      const wert = aenderung.ist_cent ?? null;
      if (wert != null && (!Number.isInteger(wert) || wert < 0)) {
        throw new ApiFehler("betrag_ungueltig", "Beträge sind ganze Cent, nicht negativ.");
      }
      const jeAbrechnung = b.zahlungen[abrechnungId] ?? {};
      const eintrag = aenderung.vollstaendig ? { ist_cent: null, vollstaendig: true } : { ist_cent: wert };
      speichere({ ...b, zahlungen: { ...b.zahlungen, [abrechnungId]: { ...jeAbrechnung, [mietverhaeltnisId]: eintrag } } });
      return zahlungen(lade(), a);
    },

    /* Wie `GET /api/objekte/[id]/verbrauchsmengen/[jahr]` (ADR 0289). Der
       Zeitraum ist hier immer das Kalenderjahr. */
    async verbrauchsmengenLaden(objektId: string, jahr: number): Promise<Verbrauchsmengenansicht> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      return verbrauchsmengenImMock(b, objektId, jahr);
    },

    /* Wie `PUT`: ersetzt den Stand des Jahres. Geprueft wird nur, was der
       Nachbau braucht - Einheit des Objekts, beide Daten oder keines. */
    async verbrauchsmengenSpeichern(objektId: string, jahr: number, eingaben: Verbrauchsmengeneingaben): Promise<Verbrauchsmengenansicht> {
      await warte();
      const b = lade();
      verlangeSitzung(b);
      const objekt = b.objekte.find((o) => o.id === objektId);
      if (!objekt) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      const maengel: string[] = [];
      for (const m of eingaben.mengen) {
        if (!objekt.einheiten.some((e) => e.id === m.einheit_id)) maengel.push("Eine Einheit gehört nicht zu diesem Objekt.");
        if (Boolean(m.nutzung_von) !== Boolean(m.nutzung_bis)) maengel.push("Ein Zeitraum braucht Beginn und Ende.");
        if (!Number.isInteger(m.menge_liter) || m.menge_liter < 0) maengel.push("Eine Menge ist keine ganze, nicht negative Zahl in Litern.");
      }
      if (maengel.length > 0) throw new ApiFehler("angaben_unvollstaendig", maengel.join(" "), undefined, maengel);
      speichere({ ...b, verbrauchsmengen: { ...(b.verbrauchsmengen ?? {}), [`${objektId}:${jahr}`]: eingaben } });
      return verbrauchsmengenImMock(lade(), objektId, jahr);
    },

    async vorwegabzugLaden(abrechnungId: string): Promise<Vorwegabzugsansicht> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return vorwegabzug(b, a);
    },

    /* Wie `PUT /api/objekte/[id]/vorwegabzug/[jahr]`: ersetzt den Stand des
       Jahres. Abgewiesen wird, was der Server abweist - ein Betrag von 0 oder
       darunter, eine unbekannte Kostenart, eine unbekannte Quelle, dieselbe
       Kostenart zweimal (ADR 0148). */
    async vorwegabzugSchreiben(abrechnungId: string, zeilen: Vorwegabzugseingabe[]): Promise<Vorwegabzugsansicht> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      const gesehen = new Set<string>();
      const jetzt = new Date().toISOString();
      const gewerbe = gewerbeeinheitenDes(b, a.objekt_id);
      const maengel: string[] = [];
      const gespeichert: Vorwegabzugszeile[] = zeilen.map((z, i) => {
        if (!kostenart(z.kostenart_code)) throw new ApiFehler("rumpf_ungueltig", "Eine Kostenart ist unbekannt.", "kostenart_code");
        if (!Number.isInteger(z.betrag_cent) || z.betrag_cent <= 0) {
          throw new ApiFehler("rumpf_ungueltig", "Ein Vorwegabzug ist ein Betrag über null, in ganzen Cent.", "betrag_cent");
        }
        if (!(ABZUGSQUELLEN as readonly string[]).includes(z.quelle)) throw new ApiFehler("rumpf_ungueltig", "Die Quelle ist unbekannt.", "quelle");
        /* Seit ADR 0266 eine Zeile je Kostenart und Einheit. Bei genau einer
           Gewerbeeinheit setzt der Server sie ein; sonst muss sie genannt
           sein und zu den gewerblichen dieses Objekts gehoeren. */
        const einheit = z.einheit_id ?? (gewerbe.length === 1 ? gewerbe[0].id : null);
        if (einheit === null) maengel.push(`Zeile ${i + 1}: Welche Einheit trägt den Abzug?`);
        else if (!gewerbe.some((g) => g.id === einheit)) maengel.push(`Zeile ${i + 1}: Diese Einheit ist keine gewerbliche Einheit des Objekts.`);
        const schluessel = `${z.kostenart_code}|${einheit ?? ""}`;
        if (gesehen.has(schluessel)) maengel.push(`Zeile ${i + 1}: Für diese Kostenart und Einheit steht schon ein Vorwegabzug.`);
        gesehen.add(schluessel);
        return {
          kostenart_code: z.kostenart_code, betrag_cent: z.betrag_cent, quelle: z.quelle, bemerkung: z.bemerkung?.trim() || null,
          einheit_id: einheit, in_pauschalmiete: z.in_pauschalmiete ?? false, bestaetigt_am: jetzt,
        };
      });
      if (maengel.length) throw new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, maengel);
      speichere({ ...b, vorwegabzuege: { ...(b.vorwegabzuege ?? {}), [abrechnungId]: gespeichert } });
      return vorwegabzug(lade(), a);
    },

    async schluesseldurchsichtBestaetigen(): Promise<void> {
      await warte();
    },

    async vorauszahlungStichtag(): Promise<void> {
      await warte();
    },

    // ADR 0519: der Nachbau kennt keine gemerkten Abweichungen; er nimmt die
    // Antwort an und traegt nichts ein.
    async bisherigerBetragBeantworten(
      _abrechnungId: string, antwort: import("@/lib/vertrag").BisherigerBetragAntwort,
    ): Promise<import("@/lib/vertrag").BisherigerBetragBeantwortet> {
      await warte();
      const b = lade();
      speichere({ ...b, bisheriger_betrag_beantwortet: [...(b.bisheriger_betrag_beantwortet ?? []), antwort.mietanpassung_id] });
      return {
        ok: true, mietanpassung_id: antwort.mietanpassung_id, stufe_mietanpassung_id: "",
        gueltig_ab: antwort.ab ?? "", gueltig_ab_fruehestens: null,
      };
    },

    async abrechnungRechnen(abrechnungId: string): Promise<Rechenbefund> {
      await warte(200);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return rechenbefund(b, a);
    },

    async abrechnungMietverhaeltnisFreigeben(abrechnungId: string, mietverhaeltnisId: string, freigegeben: boolean, stand: Handlungsstand): Promise<Rechenbefund> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      verlangeGleichenStand(b, a, stand);
      const befund = rechenbefund(b, a);
      if (!befund.ok) throw new ApiFehler("nicht_gerechnet", "Ohne Ergebnis gibt es nichts freizugeben.");
      if (!befund.abrechnung.jeMietverhaeltnis.some((m) => m.mietverhaeltnisId === mietverhaeltnisId)) {
        throw new ApiFehler("nicht_gefunden", "Dieses Mietverhältnis ist nicht im Ergebnis.");
      }
      const vorher = b.freigaben[abrechnungId] ?? [];
      const neu = freigegeben ? [...new Set([...vorher, mietverhaeltnisId])] : vorher.filter((k) => k !== mietverhaeltnisId);
      speichere({ ...b, freigaben: { ...b.freigaben, [abrechnungId]: neu } });
      return rechenbefund(lade(), a);
    },

    async abrechnungEinnahmenLaden(abrechnungId: string): Promise<Einnahmen> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      return einnahmen(b, a);
    },

    /* Beim Setzen wird der Sollbetrag festgehalten, der in diesem Moment
       gerechnet ist: aendert spaeter jemand eine Stufe, ist die Bestaetigung
       daran als ueberholt zu erkennen (ADR 0077). Zuruecknehmen loescht beides. */
    async abrechnungEinnahmenBestaetigen(abrechnungId: string, bestaetigt: boolean, stand: Handlungsstand): Promise<Einnahmen> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw absage("nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "abrechnung" });
      verlangeGleichenStand(b, a, stand);
      const alle = { ...(b.einnahmen ?? {}) };
      if (bestaetigt) {
        alle[abrechnungId] = { bestaetigt_am: new Date().toISOString(), soll_cent: einnahmen(b, a).soll_cent };
      } else {
        delete alle[abrechnungId];
      }
      speichere({ ...b, einnahmen: alle });
      return einnahmen(lade(), a);
    },

    async abrechnungsfassungenLaden(abrechnungId: string): Promise<Ausgangsliste> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === abrechnungId);
      if (!a) throw new ApiFehler("abrechnung_nicht_gefunden", "Zu dieser Abrechnung gibt es nichts.");
      const befund = rechenbefund(b, a);
      const zeitraum = befund.ok ? befund.abrechnung.zeitraum : { von: "", bis: "" };
      const alle = (b.ausgang ?? []).filter((f) => f.zeitraum_von === zeitraum.von && f.zeitraum_bis === zeitraum.bis);
      /* Wie am Server: eine Reihe nur fuer Mietverhaeltnisse mit einem Entwurf oder einer Fassung. */
      const reihen = (befund.ok ? befund.abrechnung.jeMietverhaeltnis : []).filter((m) => alle.some((f) => f.mietverhaeltnis_id === m.mietverhaeltnisId)).map((m) => {
        const eigene = alle.filter((f) => f.mietverhaeltnis_id === m.mietverhaeltnisId);
        const entwurf = eigene.find((f) => f.zustand === "entwurf");
        return {
          mietverhaeltnis_id: m.mietverhaeltnisId,
          entwurf: entwurf ? ohneInterna(entwurf) : null,
          fassungen: eigene.filter((f) => f.zustand !== "entwurf").sort((x, y) => (y.fassung ?? 0) - (x.fassung ?? 0)).map(ohneInterna),
        };
      });
      return { ok: true, zeitraum, reihen };
    },

    async abrechnungsdokumentErzeugen(mietverhaeltnisId: string, stand: Handlungsstand): Promise<Ausgangsentwurf> {
      await warte(400);
      const b = lade();
      verlangeSitzung(b);
      const a = abrechnungen(b).find((x) => x.id === stand.kennung);
      if (!a) throw new ApiFehler("abrechnung_nicht_gefunden", "Zu dieser Abrechnung gibt es nichts.");
      verlangeGleichenStand(b, a, stand);
      const befund = rechenbefund(b, a);
      const m = befund.ok ? befund.abrechnung.jeMietverhaeltnis.find((x) => x.mietverhaeltnisId === mietverhaeltnisId) : undefined;
      if (!befund.ok || !m) {
        throw new ApiFehler("position_nicht_gefunden", "Dieses Mietverhältnis kommt in der Abrechnung nicht vor.", "mietverhaeltnis");
      }
      /* Alle Maengel auf einmal, mit den Saetzen des Servers und seit ADR
         0316 je mit Kennung (`maengel_mit_art` in `daten`). */
      const mitArt: { art: string; satz: string }[] = [];
      const objekt = b.objekte.find((o) => o.id === a.objekt_id);
      if (!b.profil) mitArt.push({ art: "profil_fehlt", satz: "Ihr Profil fehlt. Ohne Absender entsteht kein Dokument." });
      else if (!objekt?.zahlungskonto && !b.profil.zahlungskonto) {
        mitArt.push({ art: "kein_zahlungskonto", satz: "Es ist kein Konto für Zahlungen hinterlegt, weder im Profil noch an diesem Objekt." });
      }
      if (MOCK_AUSGEZOGEN.has(mietverhaeltnisId) && !b.anschriften_nach_auszug?.[mietverhaeltnisId]) {
        mitArt.push({ art: "anschrift_nach_auszug", satz: `${m.bezeichnung} ist ausgezogen. Tragen Sie die Anschrift nach dem Auszug ein, damit die Abrechnung ankommt.` });
      }
      const maengel = mitArt.map((x) => x.satz);
      if (maengel.length > 0) {
        throw new ApiFehler("angaben_unvollstaendig", "Das Dokument lässt sich so noch nicht erstellen.", undefined, maengel, { maengel_mit_art: mitArt });
      }
      const { von, bis } = befund.abrechnung.zeitraum;
      const reihe = (b.ausgang ?? []).filter((f) => f.mietverhaeltnis_id === mietverhaeltnisId && f.zeitraum_von === von && f.zeitraum_bis === bis);
      const versendet = reihe.filter((f) => f.zustand === "versendet").sort((x, y) => (y.fassung ?? 0) - (x.fassung ?? 0))[0];
      const text = pdfImNachbau([
        `Betriebskostenabrechnung ${datumImText(von)} bis ${datumImText(bis)}`,
        `An: ${MOCK_AUSGEZOGEN.has(mietverhaeltnisId) ? b.anschriften_nach_auszug?.[mietverhaeltnisId]?.split("\n").join(", ") : m.bezeichnung}`,
        `${m.ergebnisCent > 0 ? "Nachzahlung" : "Guthaben"}: ${(Math.abs(m.ergebnisCent) / 100).toFixed(2)} EUR`,
        ...(versendet ? [`Ersetzt unsere Abrechnung vom ${datumImText(versendet.versendet_am ?? "")}.`] : []),
        `Erzeugt am ${new Date().toISOString()}`,
      ]);
      const entwurf = {
        id: neueKennung(),
        art: "betriebskostenabrechnung" as const,
        mietverhaeltnis_id: mietverhaeltnisId,
        zeitraum_von: von,
        zeitraum_bis: bis,
        zustand: "entwurf" as const,
        fassung: null,
        pruefsumme: await sha256(text),
        groesse_bytes: text.length,
        erstellt_am: new Date().toISOString(),
        freigegeben_am: null,
        versendet_am: null,
        versandweg: null,
        abrechnung_id: a.id,
        abdruck: abdruckImNachbau(b, a),
        text,
        ergebnis_cent: m.ergebnisCent,
      };
      /* Ein vorhandener Entwurf derselben Reihe wird ersetzt. */
      speichere({ ...b, ausgang: [...(b.ausgang ?? []).filter((f) => !(reihe.includes(f) && f.zustand === "entwurf")), entwurf] });
      const offen = reihe.filter((f) => f.zustand === "geprueft").sort((x, y) => (y.fassung ?? 0) - (x.fassung ?? 0))[0];
      return {
        ok: true,
        fassung: ohneInterna(entwurf),
        hinweise: fristhinweisImNachbau(bis, m.ergebnisCent),
        offen_ob_versendet: offen ? { fassung_id: offen.id, fassung: offen.fassung ?? 0, datum: (offen.freigegeben_am ?? "").slice(0, 10) } : null,
      };
    },

    async ausgangsfassungLaden(fassungId: string): Promise<Fassungsdatei> {
      await warte(150);
      const b = lade();
      verlangeSitzung(b);
      const f = (b.ausgang ?? []).find((x) => x.id === fassungId);
      if (!f) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      /* Der Name wie am Server (ADR 0508, lib/server/ausgang.ts,
         `namensteileDerFassung`): Anschrift, Einheit, Familiennamen, Zeitraum. */
      return {
        datei: new Blob([f.text], { type: "application/pdf" }),
        dateiname: dateinameDerAbrechnung({
          ...namensteileImNachbau(b, f.mietverhaeltnis_id),
          zeitraum: { von: f.zeitraum_von, bis: f.zeitraum_bis },
          stand: f.fassung === null ? { entwurf: true } : { entwurf: false, fassung: f.fassung },
        }),
      };
    },

    /* Ein ZIP braucht `node:zlib` und die Ablage; beides hat der Nachbau im
       Browser nicht. Die Seite zeigt den Knopf deshalb nur am Server. */
    async datenHerunterladen(): Promise<Fassungsdatei> {
      throw new ApiFehler("nicht_verfuegbar", "Im Nachbau gibt es keinen Download Ihrer Daten.");
    },

    async ausgangsfassungFreigeben(fassungId: string, pruefsumme: string): Promise<Fassungsfreigabe> {
      await warte(150);
      const b = lade();
      verlangeSitzung(b);
      const alle = b.ausgang ?? [];
      const f = alle.find((x) => x.id === fassungId);
      if (!f) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (f.zustand !== "entwurf") {
        throw new ApiFehler("bereits_freigegeben", "Dieses Dokument ist schon freigegeben. Korrigiert wird über einen neuen Entwurf.");
      }
      if (f.pruefsumme !== pruefsumme) {
        throw new ApiFehler("stand_geaendert", "Das Dokument hat sich seit dem Öffnen geändert. Gespeichert wurde nichts. Bitte sehen Sie es noch einmal an.");
      }
      /* Wie am Server: gilt der Stand nicht mehr, aus dem der Entwurf kam,
         wird nichts gesetzt. */
      const a = abrechnungen(b).find((x) => x.id === f.abrechnung_id);
      if (!a || f.abdruck !== abdruckImNachbau(b, a)) {
        throw new ApiFehler("stand_geaendert", "Die Zahlen haben sich seit dem Erstellen geändert. Erstellen Sie das Dokument neu.");
      }
      const reihe = alle.filter((x) => x !== f && x.mietverhaeltnis_id === f.mietverhaeltnis_id
        && x.zeitraum_von === f.zeitraum_von && x.zeitraum_bis === f.zeitraum_bis && x.zustand !== "entwurf");
      const naechste = Math.max(0, ...reihe.map((x) => x.fassung ?? 0)) + 1;
      const vorgaenger = reihe.filter((x) => x.zustand !== "ersetzt").sort((x, y) => (y.fassung ?? 0) - (x.fassung ?? 0))[0];
      const frei = { ...f, zustand: "geprueft" as const, fassung: naechste, freigegeben_am: new Date().toISOString() };
      /* Wie am Server: die Freigabe der Fassung hakt das Ergebnis mit ab. */
      const vorher = b.freigaben[a.id] ?? [];
      speichere({
        ...b,
        freigaben: { ...b.freigaben, [a.id]: [...new Set([...vorher, f.mietverhaeltnis_id])] },
        ausgang: alle.map((x) => (x === f ? frei : vorgaenger && x === vorgaenger ? { ...x, zustand: "ersetzt" as const } : x)),
      });
      return {
        ok: true,
        fassung: ohneInterna(frei),
        abgeloest: vorgaenger ? vorgaenger.id : null,
        hinweise: fristhinweisImNachbau(f.zeitraum_bis, f.ergebnis_cent),
      };
    },

    async ausgangsfassungVersendet(fassungId: string, versand: Versandeingabe): Promise<Ausgangsfassung> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(versand.versendet_am)) {
        throw new ApiFehler("rumpf_ungueltig", "versendet_am muss ein Datum im Format JJJJ-MM-TT sein.", "versendet_am");
      }
      /* Der Weg ist freiwillig (#1571, ADR 0494): null geht, "" nicht. */
      if ((versand.versandweg as string | null) === "") {
        throw absage("rumpf_ungueltig", "anfrage_ungeformt", {}, "versandweg");
      }
      if (versand.versendet_am > new Date().toISOString().slice(0, 10)) {
        throw new ApiFehler("angaben_unvollstaendig", "Der Tag des Versands liegt in der Zukunft.", "versendet_am");
      }
      const alle = b.ausgang ?? [];
      const f = alle.find((x) => x.id === fassungId);
      if (!f) throw absage("beleg_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "dokument" });
      if (f.zustand !== "geprueft") {
        throw new ApiFehler("zustand_unmoeglich", f.zustand === "entwurf"
          ? "Ein Entwurf wird erst freigegeben, dann verschickt."
          : f.zustand === "versendet"
            ? "Der Versand ist schon eingetragen."
            : "Diese Fassung ist durch eine neuere ersetzt und wird nicht mehr verschickt.");
      }
      if (versand.versendet_am < (f.freigegeben_am ?? "").slice(0, 10)) {
        throw new ApiFehler("angaben_unvollstaendig", "Der Tag des Versands liegt vor der Freigabe.", "versendet_am");
      }
      const neu = { ...f, zustand: "versendet" as const, versendet_am: versand.versendet_am, versandweg: versand.versandweg };
      speichere({ ...b, ausgang: alle.map((x) => (x === f ? neu : x)) });
      return ohneInterna(neu);
    },

    async anschriftNachAuszugSetzen(mietverhaeltnisId: string, anschrift: string | null): Promise<string | null> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const wert = anschrift?.trim() || null;
      const alle = { ...(b.anschriften_nach_auszug ?? {}) };
      if (wert) alle[mietverhaeltnisId] = wert;
      else delete alle[mietverhaeltnisId];
      speichere({ ...b, anschriften_nach_auszug: alle });
      return wert;
    },

    /* Die Wahl "an die bisherige Anschrift der Wohnung" (ADR 0316). Im
       Nachbau wie eine eingetragene Anschrift gemerkt, mit einem Merkzeichen;
       ein Ende kennt nur, wer in MOCK_AUSGEZOGEN steht. */
    async anschriftNachAuszugWohnung(mietverhaeltnisId: string, an: boolean): Promise<AnschriftNachAuszug> {
      await warte(80);
      const b = lade();
      verlangeSitzung(b);
      const alle = { ...(b.anschriften_nach_auszug ?? {}) };
      if (an) alle[mietverhaeltnisId] = "(bisherige Anschrift)";
      else delete alle[mietverhaeltnisId];
      speichere({ ...b, anschriften_nach_auszug: alle });
      return { anschrift: null, an_wohnungsanschrift: an, ohne_ende: an && !MOCK_AUSGEZOGEN.has(mietverhaeltnisId) };
    },

    /* Finanzen (ADR 0109). Aus dem Bestand im Browserspeicher, gerechnet mit
       demselben Modul wie am Server. Nachgebaut ist nur das Lesen: welche
       Rechnung ins Jahr faellt (belegImZeitraum), was eingegangen ist (die
       im Schritt Kosten bestaetigten Summen, verbucht auf das Ende des
       Zeitraums - so legt sie auch der Server in `zahlung` ab). */
    /* Der Nachbau fuehrt keine Bestaetigung der Miete (#702): er quittiert
       und liefert die Finanzen unveraendert. */
    async mieteBestaetigen(_objektId: string, jahr: number): Promise<Finanzuebersicht> {
      return this.finanzenLaden(jahr);
    },
    /* Der Nachbau der Mieteingaenge (#1539): die laufenden Mietverhaeltnisse,
       die letzten drei Monate und der naechste, „bezahlt“ nur fuer diese
       Sitzung. Faellig ist hier jeder vergangene Monat und der laufende ab
       dem Sechsten; der Server zaehlt Werktage (ADR 0466). */
    async mieteingaengeLesen() {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      return mieteingaengeNachbau(b.objekte);
    },
    async mieteingaengeSetzen(eingabe: import("@/lib/vertrag").Mieteingangseingabe) {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      for (const m of eingabe.monate) {
        const k = `${m.mietverhaeltnis_id}:${m.monat}`;
        if (eingabe.bezahlt) mieteingaengeBezahlt.add(k); else mieteingaengeBezahlt.delete(k);
      }
      return mieteingaengeNachbau(b.objekte);
    },
    async finanzenLaden(jahr: number): Promise<Finanzuebersicht> {
      await warte(160);
      const b = lade();
      verlangeSitzung(b);
      const heute = new Date().getUTCFullYear();
      const jahre = new Set<number>([jahr, heute]);
      const alleBelege = belege(b);

      const objekte: Objektfinanzen[] = b.objekte.map((o) => {
        const z = abrechnungszeitraum(o, jahr);
        const finanzierung: Finanzierung = b.finanzierungen?.[o.id] ?? { anschaffung: null, darlehen: [] };
        const mvs = o.einheiten.flatMap((e) => e.mietverhaeltnisse);
        for (const m of mvs) if (m.beginn) jahre.add(Number(m.beginn.slice(0, 4)));
        if (finanzierung.anschaffung?.gekauft_am) jahre.add(Number(finanzierung.anschaffung.gekauft_am.slice(0, 4)));
        for (const d of finanzierung.darlehen) jahre.add(Number(d.auszahlung_am.slice(0, 4)));

        const kosten = alleBelege
          .filter((x) => x.objekt_id === o.id && x.vom_nutzer_geprueft && belegImZeitraum(x, o, z.von, z.bis))
          .flatMap((x) => x.positionen.map((p) => ({
            bezeichnung: kostenart(p.kostenart_code)?.bezeichnung ?? p.kostenart_code,
            betragCent: positionBetragCent(p),
            /* Wie am Server seit ADR 0254: ohne Schluessel noch nicht
               verteilt (null), nicht umlagefaehig. Bis zum 2026-10-04 zaehlte
               der Nachbau eine solche Zeile als umlagefaehig. */
            umlagefaehig: wirksamerSchluessel(p) === null ? null : wirksamerSchluessel(p) !== "nicht_umlagefaehig",
          })));
        for (const x of alleBelege) {
          if (x.objekt_id === o.id && x.zahlungsdatum) jahre.add(Number(x.zahlungsdatum.slice(0, 4)));
        }

        const bestaetigt = b.zahlungen[`${o.id}:${jahr}`] ?? {};
        const zahlungen = Object.values(bestaetigt)
          .filter((v) => v.ist_cent !== null)
          .map((v) => ({ tag: z.bis, betragCent: v.ist_cent as number }));

        const eingabe: Finanzeingabe = {
          zeitraum: z,
          einheiten: o.einheiten
            .filter((e) => e.wird_vermietet)
            .map((e) => ({ id: e.id, wohnflaecheZehntel: Math.round((e.wohnflaeche_m2 ?? 0) * 10) })),
          mietverhaeltnisse: mvs.map((m) => {
            const stufen = (m.kaltmieten ?? []).map((k) => ({ abTag: k.gueltig_ab, betragCent: k.betrag_cent }));
            return {
              id: m.id,
              einheitId: m.einheit_id,
              von: m.beginn,
              bis: m.ende ?? "9999-12-31",
              kaltmieten: stufen.length > 0
                ? stufen
                : m.kaltmiete_cent > 0 ? [{ abTag: m.beginn, betragCent: m.kaltmiete_cent }] : [],
              vorauszahlungen: m.vorauszahlungen.map((v) => ({
                abTag: v.gueltig_ab,
                betragCent: v.betriebskosten_cent + v.heizkosten_cent,
              })),
            };
          }),
          zahlungen,
          kosten,
          /* Heute wie am Server: die Abweichung zaehlt nur das Soll der
             begonnenen Monate (ADR 0393, #1178). */
          heute: new Date().toISOString().slice(0, 10),
          anschaffung: finanzierung.anschaffung
            ? {
                kaufpreisCent: finanzierung.anschaffung.kaufpreis_cent,
                nebenkostenCent: finanzierung.anschaffung.nebenkosten_cent,
                gekauftAm: finanzierung.anschaffung.gekauft_am,
              }
            : null,
          darlehen: finanzierung.darlehen.map((d) => ({
            id: d.id,
            bezeichnung: d.bezeichnung,
            darlehenssummeCent: d.darlehenssumme_cent,
            auszahlungAm: d.auszahlung_am,
            zinsHundertstel: d.zins_hundertstel,
            rateMonatCent: d.rate_monat_cent,
            restschuldCent: d.restschuld_cent,
            restschuldAm: d.restschuld_am,
            zinsbindungBis: d.zinsbindung_bis,
          })),
        };
        const r = rechneObjekt(eingabe);
        return {
          objekt_id: o.id,
          bezeichnung: o.bezeichnung,
          zeitraum_von: z.von,
          zeitraum_bis: z.bis,
          kennzahlen: r.kennzahlen,
          monate: r.monate,
          kosten_nach_art: r.kostenNachArt,
          darlehen: r.darlehen,
          restschuldverlauf: r.restschuldverlauf,
          /* Die Annahme „alles bezahlt“ aus derselben Rechnung wie am Server
             (`rechneObjekt`, #1234). */
          unter_annahme: r.unterAnnahme,
          finanzierung,
          /* Wie am Server (ADR 0262, Issue #591): eine Messdienstabrechnung
             im Jahr, aber kein Hausgeld. Vereinfacht nach der geltenden Art
             im Zeitraum. Wortlaut wie `HINWEIS_MESSDIENST` in
             lib/server/finanzen.ts. */
          hinweise: (() => {
            const imJahr = alleBelege.filter((x) => x.objekt_id === o.id && belegImZeitraum(x, o, z.von, z.bis));
            const art = (a: string) => imJahr.some((x) => geltendeArt(x) === a);
            return art("messdienstabrechnung") && !art("hausgeldabrechnung")
              ? ["Die Heizkostenabrechnung zählt in den Finanzen nicht als Ausgabe, denn sie verteilt nur Kosten. "
                + "Die Heizkosten stehen hier, sobald die Rechnungen hochgeladen sind, über die sie bezahlt wurden, "
                + "etwa für Brennstoff, Wartung und den Messdienst."]
              : [];
          })(),
          /* Wie am Server (ADR 0318): die Mietverhaeltnisse ohne Kaltmiete im
             Zeitraum, mit derselben Regel aus lib/kaltmiete.ts. */
          kaltmiete_fehlt: fehlendeKaltmieten(o, z),
          /* Vereinfacht nach ADR 0399 (#702): jedes Mietverhaeltnis im
             Zeitraum ohne bestaetigte Zahlung, im laufenden Jahr bis zum
             Ende des laufenden Monats. Der Nachbau fuehrt keine Bestaetigung
             der Miete; `mieteBestaetigen` quittiert nur. Ungepruefte
             Vertraege kennt er nicht. */
          miete_nicht_bestaetigt: fehlendeKaltmieten(
            { einheiten: o.einheiten.map((e) => ({ ...e, mietverhaeltnisse: e.mietverhaeltnisse.map((m) => ({ ...m, kaltmieten: [], kaltmiete_cent: 0 })) })) },
            z,
          ).filter((m) => !(m.mietverhaeltnis_id in bestaetigt)).map((m) => ({ ...m, bestaetigt_bis: null, vorauszahlung_bestaetigt: false })),
          miete_bestaetigung_bis: (() => {
            const heute = new Date().toISOString().slice(0, 10);
            if (heute < z.von) return null;
            if (heute > z.bis) return z.bis;
            const d = new Date(`${heute.slice(0, 7)}-01T00:00:00Z`);
            d.setUTCMonth(d.getUTCMonth() + 1, 0);
            const ende = d.toISOString().slice(0, 10);
            return ende < z.bis ? ende : z.bis;
          })(),
          vertrag_unbestaetigt: [],
        };
      });

      const fruehestes = Math.min(...jahre);
      const spaetestes = Math.max(...jahre);
      const alleJahre: number[] = [];
      for (let j = fruehestes; j <= spaetestes; j++) alleJahre.push(j);

      return {
        ok: true,
        jahr,
        jahre: alleJahre,
        gesamt: kennzahlenAus(summiereBasis(objekte.map((o) => o.kennzahlen))),
        monate: summiereMonate(objekte.map((o) => o.monate)),
        restschuldverlauf: summiereVerlauf(objekte.map((o) => o.restschuldverlauf)),
        /* Wie `gesamtUnterAnnahme` in lib/server/finanzen.ts: nur, wenn ein
           Haus eine Annahme traegt; sonst je Haus der bestaetigte Stand. */
        gesamt_unter_annahme: (() => {
          const ab = objekte.map((o) => o.unter_annahme?.angenommenAb ?? null).filter((t): t is string => t !== null).sort()[0];
          if (!ab) return null;
          return {
            kennzahlen: kennzahlenAus(summiereBasis(objekte.map((o) => (o.unter_annahme ?? o).kennzahlen))),
            monate: summiereMonate(objekte.map((o) => (o.unter_annahme ?? o).monate)),
            angenommenAb: ab,
          };
        })(),
        objekte,
      };
    },

    async finanzierungSpeichern(objektId: string, eingabe: Finanzierungseingabe): Promise<Finanzierung> {
      await warte(180);
      const b = lade();
      verlangeSitzung(b);
      if (!b.objekte.some((o) => o.id === objektId)) {
        throw absage("objekt_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "objekt" });
      }
      const finanzierung: Finanzierung = {
        anschaffung: eingabe.anschaffung,
        darlehen: eingabe.darlehen.map((d) => ({ ...d, id: neueKennung() })),
      };
      speichere({ ...b, finanzierungen: { ...(b.finanzierungen ?? {}), [objektId]: finanzierung } });
      return finanzierung;
    },

    /* Bewertung vor dem Kauf (ADR 0349). Geprueft wird hier nur, was ohne den
       Server zu pruefen geht: Bezeichnung und Kaufpreis. Die vollstaendige
       Pruefung steht in lib/server/kaufbewertung.ts. */
    async kaufbewertungenLaden(): Promise<Kaufbewertungseintrag[]> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      return (b.kaufbewertungen ?? []).map((k) => {
        const r = bewerteKaufSicher(ergaenzt(k.eingaben) ?? k.eingaben);
        return {
          id: k.id,
          bezeichnung: k.bezeichnung,
          erstellt_am: k.erstellt_am,
          geaendert_am: k.geaendert_am,
          gesamt_cent: r?.investition.gesamtCent ?? null,
          cashflow_nach_steuern_monat_cent: r?.monat.cashflowNachSteuernCent ?? null,
          bruttomietrendite_hundertstel: r?.kennzahlen.bruttomietrenditeHundertstel ?? null,
        };
      });
    },

    async kaufbewertungLaden(id: string): Promise<Kaufbewertung> {
      await warte(140);
      const b = lade();
      verlangeSitzung(b);
      const k = (b.kaufbewertungen ?? []).find((x) => x.id === id);
      if (!k) throw absage("kaufbewertung_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "kaufbewertung" });
      const eingaben = ergaenzt(k.eingaben) ?? k.eingaben;
      return { ...k, eingaben, ergebnis: bewerteKaufSicher(eingaben) };
    },

    async kaufbewertungAnlegen(rumpf: Kaufbewertungsrumpf): Promise<Kaufbewertung> {
      await warte(180);
      const b = lade();
      verlangeSitzung(b);
      pruefeKaufbewertung(rumpf);
      const jetzt = new Date().toISOString();
      const neu = { id: neueKennung(), bezeichnung: rumpf.bezeichnung.trim(), erstellt_am: jetzt, geaendert_am: jetzt, eingaben: rumpf.eingaben };
      speichere({ ...b, kaufbewertungen: [neu, ...(b.kaufbewertungen ?? [])] });
      return { ...neu, ergebnis: bewerteKaufSicher(neu.eingaben) };
    },

    async kaufbewertungAendern(id: string, rumpf: Kaufbewertungsrumpf): Promise<Kaufbewertung> {
      await warte(180);
      const b = lade();
      verlangeSitzung(b);
      pruefeKaufbewertung(rumpf);
      const alt = (b.kaufbewertungen ?? []).find((x) => x.id === id);
      if (!alt) throw absage("kaufbewertung_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "kaufbewertung" });
      const neu = { ...alt, bezeichnung: rumpf.bezeichnung.trim(), eingaben: rumpf.eingaben, geaendert_am: new Date().toISOString() };
      speichere({ ...b, kaufbewertungen: (b.kaufbewertungen ?? []).map((x) => (x.id === id ? neu : x)) });
      return { ...neu, ergebnis: bewerteKaufSicher(neu.eingaben) };
    },

    async kaufbewertungRechnen(eingaben: Kaufbewertungseingabe): Promise<Kaufbewertungsergebnis> {
      await warte(80);
      verlangeSitzung(lade());
      pruefeKaufbewertung({ bezeichnung: "Vorschau", eingaben });
      return bewerteKaufSicher(ergaenzt(eingaben) ?? eingaben)!;
    },

    async kaufbewertungEntfernen(id: string): Promise<void> {
      await warte(120);
      const b = lade();
      verlangeSitzung(b);
      if (!(b.kaufbewertungen ?? []).some((x) => x.id === id)) {
        throw absage("kaufbewertung_nicht_gefunden", "gibt_es_nicht_mehr", { gegenstand: "kaufbewertung" });
      }
      speichere({ ...b, kaufbewertungen: (b.kaufbewertungen ?? []).filter((x) => x.id !== id) });
    },

    async bankverbindungenAuflisten(): Promise<Bankverbindung[]> {
      await warte(100);
      verlangeSitzung(lade());
      return bankverbindungen();
    },

    async einstellungenLaden(): Promise<Einstellungen> {
      await warte(60);
      const b = lade();
      verlangeSitzung(b);
      return { ...LEER.einstellungen, ...b.einstellungen };
    },

    async einstellungenSpeichern(aenderung: Partial<Einstellungen>): Promise<Einstellungen> {
      await warte(100);
      const b = lade();
      verlangeSitzung(b);
      const einstellungen = { ...LEER.einstellungen, ...b.einstellungen, ...aenderung };
      speichere({ ...b, einstellungen });
      return einstellungen;
    },
  };
}
