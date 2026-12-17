// Aus einem gelesenen Mietvertrag wird ein Vorschlag fuer die Stammdaten.
//
// Warum es das gibt. Seit ADR 0072 liest die Software Mietvertraege, und seit
// ADR 0088 liest sie einen elfseitigen Vertrag als ein Dokument. Was fehlte,
// war die Bruecke: die gelesenen Werte lagen da und wurden nie zu Haus,
// Wohnung und Mietverhaeltnis. Der Vermieter musste alles von Hand eintragen,
// obwohl es schon dastand.
//
// Diese Datei baut die Bruecke — und nur sie. **Angelegt wird hier nichts.**
// Der Vorschlag geht an die Oberflaeche, der Vermieter sieht ihn neben dem
// Blatt, berichtigt was falsch ist und bestaetigt. Erst seine Bestaetigung
// legt an, ueber die Routen, die es dafuer schon gibt. Das ist Regel 8: aus
// einem Vorschlag wird erst durch eine Nutzerhandlung ein Datensatz.
//
// Je Feld kommen drei Auskuenfte mit, und die zweite ist der eigentliche
// Zweck: **wie sicher** es zu lesen war (ADR 0042 und 0083). Eine Wohnflaeche
// mit einer verlesenen Ziffer verteilt jede Umlage im ganzen Haus falsch, und
// sie faellt nirgends auf — es sei denn, das Feld ist markiert, wenn es
// schwach gelesen wurde.
//
// Siehe ADR 0089.

import { istDokumentart, nurBeschriftung } from '../beleg/feldverzeichnis.ts';
import { deuteUmlagevereinbarung, type Umlagedeutung } from '../umlagevereinbarung.ts';
import {
  HERKUNFT, befristungAus, einmalzahlungsbefund, markbefund, markkaution, markkautionOhneMietwaehrung, markvorschlaege,
  mehrwertsteuerbefund, mehrwertsteuerVereinbart, mietsachenAus,
  inEuro, summenprobe, waehrungDesVertrags, zahlDesBetrags, zeilenbezug, zeilenname,
  type Befundart, type GepruefteMietsache, type GepruefterMietvertrag, type Befund, type RohMietvertrag,
} from '../beleg/pruefung.ts';
import { istEinmalzahlung } from '../beleg/einmalzahlung.ts';
import {
  HINWEISANTWORTEN, liesAntworten, mitNamensrolle, schluesselZu, type Hinweisantwort, type Hinweisantworten,
} from '../beleg/hinweisantworten.ts';
import { verankereGelesenes, type Verankerung } from '../beleg/verankerung.ts';
import { ausdruecklichLeereSachen, markierteSachen, nummerAusBezeichnung, type LeereSache } from '../beleg/marke.ts';
import { centZuEuro } from '../geld-text.ts';
import { hundertstelAlsText, wohnflaecheNachRegel } from '../wohnflaeche.ts';
import { istVordruckerlaeuterung, lageNebenDerNummer, wohnungsnummerImText, wohnungsnummerVorDerLage } from '../beleg/wohnungsnummer.ts';
import { ganzesHausAngabe, ganzesHausGelesen, ganzesHausGilt, nameDerEinheit } from '../beleg/ganzes-haus.ts';
import {
  BESCHRIFTUNG_IM_VERTRAG, bereinigeMietbetraege, datumOhneStuetze, doppelteBetraege, endeNurKuendbarkeit, lageOhneAuswahl, lageOhneNebenraeume, lageUnklar, personenzahlGezaehlt,
  plzAusObjektanschrift, seiteOffen, seitenZurWahl, vorauszahlungInEinemBetrag, type BereinigteMietbetraege, type Mietbetrag,
  befristungAmKaestchen, eigentumswohnungAngekreuzt, einzelneZiffer, istUnterschriftszeile, ortGegenTabelle,
} from '../beleg/vertragsangaben.ts';
import { hinweisAufZweitesSchreiben, seitenFremderSchreiben, zweitesSchreiben, type Textseite } from '../beleg/schreiben.ts';
import { seiteninhalt, vertragskopfGelesen, type Seiteninhalt } from '../beleg/seiteninhalt.ts';
import { andererIstDieSumme, betraegeAnDerStelle } from '../beleg/zwei-betraege.ts';
import { ortZurPostleitzahl } from './plz-tabelle.ts';
import { findeFundstellen, type Fundstelle } from '../beleg/bloecke.ts';
import { stehtNurImVordruck, type Vermieterprofil } from '../beleg/personen.ts';
import { plzAusDemselbenHaus, type Hauserkennung, type Hausvorschlag } from '../anschrift.ts';
import { satzZu } from '../meldungen.ts';
import { heizungImVertrag, type Heizungstextstelle } from '../heizung-im-vertrag.ts';
import { plzZeugen } from './vertragsordnung.ts';
import { dokumentaufbau } from './blatt.ts';
import { juengsteLesung } from './feldabgleich.ts';
import { uebernahmezustand, vertragsfeldZustand } from '../lesezustand.ts';
import { ladeProfil } from './profil.ts';
import {
  anschriftzeile, ladeGemerkteNamen, mieternamen, namensabgleichAus, type Dokumentangaben,
} from './bekannte-namen.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { rohfassung } from './rohfassung.ts';
import { anfangAusFeldern, anpassungenZumVertrag, type Vertragsanpassung } from './vertragsanpassungen.ts';
import {
  hausZurAnschrift, heute, hinweiseZurZuordnung, wohnungImObjekt, ladePassendeObjekte, mehrereHaeuserZumVertrag, mieterName,
  personenDesVertrags, wohnungGewaehlt, zuordnungAusBestand, type Einheitsvorschlag, type Zuordnungsvorschlag,
} from './wiedererkennung.ts';
import type { Person } from '../beleg/personen.ts';
import { hinweisMehrereObjekte } from '../beleg/objektzuordnung.ts';
import { dateilageZu, ladeObjektnamen } from './dieselbe-datei.ts';
import {
  bestaetigungAus, beantworteteWerte, erhoehungFragbar, erhoehungsschluessel, hausklaerungVertrag, nichtFragbarVertrag, rueckfragenZumVertrag,
  fruehererVertragFrage, vertragswerteNachAntworten, wohnungsantwortDeckt, wohnungsfrage,
  type Erhoehungsbestaetigung, type Erhoehungsschreiben, type Hausklaerung,
} from '../rueckfragen.ts';
import { stationsstand } from './station.ts';
import {
  dokumentartText, SCHWELLE_KLAR, type DieselbeDatei, type Erkennung, type Fehler, type Mieterrolle, type Objektvorschlag,
  type PassendesObjekt,
  type Namensabgleich, type Objekt, type Objektwahl, type Plzvorschlag, type Profil, type Rueckfrage, type Rueckfragestand,
  type Uebernahmezustand,
  type Wohnungserkennung, type Wohnungswahl, type Ganzeshausvorschlag,
} from '../vertrag.ts';
import { bestandFuerVertrag, istGaragenvertrag, ohneGaragen } from '../garage.ts';
import { geschossRang } from '../vertragsordnung.ts';
import { dieselbeLageGelesen, etageDerLage, etagePasstZurLage, geschossAlsLage, nummernform, zerlegeLage } from '../beleg/wiedererkennung.ts';
import { verbindungZumGaragenvertrag, type Garagenvorschlag } from './garage.ts';

/**
 * Ein Befund des Vorschlags. Stellt er eine Frage, die der Vermieter
 * beantworten kann (ADR 0256), traegt er drei Angaben mehr: den Schluessel,
 * unter dem die Antwort gespeichert wird, die Antwort selbst oder null, und
 * die zulaessigen Antworten. Ein beantworteter Hinweis bleibt stehen; die
 * Oberflaeche zeigt ihn als beantwortet. Additiv: wer die Felder nicht kennt,
 * sieht einen Befund wie bisher.
 */
export type Vorschlagsbefund = Befund & {
  schluessel?: string;
  antwort?: Hinweisantwort | null;
  antworten?: readonly string[];
};

/**
 * Ein Feld des Vorschlags.
 *
 * `wert` steht in der Form, die die Stammdatenmaske erwartet: Betraege in
 * Cent, Flaechen in Hundertstel Quadratmeter, Datumsangaben als JJJJ-MM-TT.
 * Umgerechnet wird hier und nicht in der Oberflaeche — die rechnet nie
 * (ADR 0045).
 */
export type Vertragsfeld = {
  wert: string | number | null;
  /**
   * Die kleinste Wortsicherheit, mit der dieses Feld gelesen wurde.
   *
   * Null heisst **keine Aussage** und nicht "unsicher": entweder hat das
   * Modell das Feld nicht gelesen, oder sein woertlicher Ausschnitt war im
   * Seitentext nicht wiederzufinden. Beides ist etwas anderes als ein schwach
   * gelesener Wert, und die Oberflaeche soll es unterscheiden koennen.
   *
   * Ab welchem Wert markiert wird, ist ausdruecklich **nicht entschieden**
   * (ADR 0037 und 0042, Offene Punkte). Der Server nennt die Zahl, die
   * Schwelle zieht jemand anderes.
   */
  sicherheit: number | null;
  /** Ob der woertliche Ausschnitt auf dem Blatt wiedergefunden wurde. */
  verankert: boolean;
  /**
   * Wofuer das Feld gebraucht wird, wenn es fehlt. Sonst null.
   *
   * Der Satz kommt unveraendert aus dem Feldverzeichnis und geht unveraendert
   * an den Nutzer: "Wohnflaeche fehlt" ist eine Fehlermeldung,
   * "Standardschluessel fast jeder Umlage" ist eine Begruendung.
   */
  fehlt: string | null;
  /**
   * Was rechnerisch in dieses Feld gehoert, solange es leer ist. Sonst null.
   *
   * **Ein Vorschlag und nie der Wert** (ADR 0084). Er steht hier und nicht in
   * `wert`, weil sonst nicht mehr zu unterscheiden waere, was vom Blatt gelesen
   * und was gerechnet wurde. Ob die Zahl stimmt, entscheidet der Vermieter --
   * AGENTS.md Regel 8.
   *
   * Drei Felder tragen ihn. `kaltmiete_cent`: steht auf dem Vertrag eine
   * Gesamtmiete und mindestens eine Vorauszahlung, aber keine Kaltmiete, ist
   * die Differenz die Kaltmiete. Der Fall ist gemessen (2026-09-11: 900,00
   * handschriftlich, in vier Laeufen nicht gelesen). Seit dem 2026-09-24
   * `kaution_cent`: steht die Kaution in Mark da, ist es der Betrag zum
   * amtlichen Kurs, und `aus_dm_pfennig` nennt, was auf dem Blatt stand
   * (Issue #315). Und seit dem 2026-09-29 `personenzahl_bei_einzug`: nennt
   * der Vertrag keine Personenzahl, die Zahl der Mieter laut Vertrag, in
   * Personen und nicht in Hundertsteln -- vom Code gezaehlt, nie vom Modell
   * (ADR 0219 und 0223). Den Vorrang einer Zahl aus einer frueheren
   * Betriebskostenabrechnung regelt Issue #485, nicht dieses Feld.
   *
   * **Er gehoert an das leere Feld und nicht ans Weiterdruecken** (ADR 0114).
   * Ein Vorschlag fuer ein leeres Feld hilft nur, solange der Vermieter die
   * Zahl noch sucht; danach hat er sie selbst auf dem Blatt gefunden.
   *
   * Null heisst: kein Vorschlag zu machen. Das ist der Normalfall.
   */
  rechnerisch: number | null;
  /**
   * Der Betrag in Pfennig, wenn er auf dem Blatt in Deutscher Mark steht und
   * `rechnerisch` seine Umrechnung ist. Sonst null. Damit die Oberflaeche
   * beide Zahlen nebeneinander zeigen kann, ohne selbst zu rechnen.
   */
  aus_dm_pfennig: number | null;
  /**
   * Nur an der Kaltmiete: gelesen war die Gesamtmiete, hier in Cent, und eine
   * Vorauszahlung steht daneben (Issue #1239). `wert` ist leer, `rechnerisch`
   * der Vorschlag, und die Rueckfragen fragen nach ihm (`kaltmietefrage`).
   * Sonst fehlend.
   */
  statt_gesamtmiete?: number;
  /**
   * Wo der Wert auf dem Blatt steht: Seite, Kasten des Blockes und die
   * Sicherheit der Zeile. Null heisst: keine Stelle zu zeigen.
   *
   * `fundstelle.sicherheit` ist **nicht** dasselbe wie `sicherheit` daneben.
   * Dort steht das schwaechste Wort der Fundstelle des Feldes, hier das
   * schwaechste Wort der ganzen Zeile, in der sie steht: Beschriftung und
   * Wert. Bis zum 2026-10-05 war es das des ganzen Blockes (ADR 0092,
   * ADR 0213); seit ADR 0285 die Zeile.
   */
  fundstelle: Fundstelle | null;
  /**
   * Nur an einem gelesenen Wert, dessen Stelle auf dem Blatt nicht zu finden
   * war, obwohl es etwas zu suchen gab (ADR 0434, Punkt 4). Die Pruefseite
   * sagt dazu „Position nicht erkannt“. Fehlt bei einem Feld ohne Wert, mit
   * Fundstelle, aus einer Antwort, und wo es nichts zu suchen gab (ADR 0219).
   */
  fundstelle_fehlt?: 'nicht_gefunden';
  /**
   * Nur an einem Betrag, den `bereinigeMietbetraege` geleert hat (ADR 0281):
   * was gelesen war, in Cent. `wert` ist dann null, weil nichts vorbelegt
   * ist. Der Feldabgleich (ADR 0173) legt diesen Wert als gelesen ab, damit
   * ein Lesefehler messbar bleibt; vorgelegt war das leere Feld.
   */
  gelesen_vor_bereinigung?: number | null;
  /**
   * Nur an einem Feld, dessen Wert aus einer Antwort der Kurzabfrage kommt
   * (ADR 0351): was gelesen war. `wert` ist dann die Antwort, klar und ohne
   * Fundstelle; die Pruefseite zeigt sie als Vorbelegung und den gelesenen Wert
   * daneben, damit die Antwort nicht wie ein Lesefehler aussieht. Beim
   * Stockwerk (`einheit_etage`), das einer Antwort zur Lage widerspricht, ist
   * `wert` das Geschoss der Antwort („1. Obergeschoss“), oder leer, wenn sich
   * keines ableiten laesst (`etageDerLage`, #912, #1150).
   */
  aus_antwort?: { gelesen: string | number | null };
  /**
   * Nur an der Lage (`einheit_bezeichnung`): die Seiten, die der Vordruck
   * an dieser Stelle zur Wahl druckt ("links", "rechts", "Mitte"), wenn sich
   * nicht lesen liess, welche gilt. `wert` traegt dann die Lage ohne Seite,
   * und das Feld gilt als nicht klar gelesen. Gefragt wird, vorgegeben wird
   * keine (ADR 0390, Issue #911). Sonst fehlend.
   */
  seite_offen?: string[];
  /**
   * Nur an Kaution, Kaltmiete und den Vorauszahlungen: stehen an der Stelle
   * zwei Betraege, etwa ein gestrichener und ein neuer, hier beide in Cent, in
   * der Reihenfolge auf dem Blatt (`betraegeAnDerStelle`, ADR 0427). `wert`
   * ist dann leer: vorbelegt wird keiner, gefragt wird mit beiden. Sonst
   * fehlend.
   */
  betraege_zur_wahl?: number[];
  /**
   * Nur an der Postleitzahl (`objekt_plz`), wenn der Vertrag bei der
   * Anschrift des Objekts keine nennt: die Postleitzahl, die ein anderes
   * Dokument derselben Anschrift klar gelesen nennt (ADR 0390, Issue #911).
   * **Ein Vorschlag und nie der Wert**, wie `rechnerisch`: `wert` bleibt leer,
   * bis der Vermieter ihn nimmt. `beleg_id` ist das andere Dokument,
   * `ausschnitt` die Zeile mit der Anschrift dort, `satz` sagt es in Worten.
   * Sonst fehlend.
   */
  vorschlag_aus_dokument?: Plzvorschlag;
  /**
   * Nur an `an_zentralheizung` und `warmwasser_zentral` (ADR 0487): die Zeile
   * des Vertrags, aus der die Textprobe ihr Nein hat, mit Seite und Datei.
   * Einen Rahmen gibt es dafuer nicht; die Probe liest den Text, nicht die
   * Bloecke.
   */
  textstelle?: Heizungstextstelle;
};

/**
 * Ein Mieter aus dem Vertrag, mit Wortsicherheit und Stelle wie ein Feld.
 * ADR 0223, Issue #467.
 *
 * Die Rolle ist eine Vorbelegung und keine Lesung: der erste Mieter mit
 * Nachnamen ist Hauptmieter, die weiteren Mitmieter, wie in der
 * Stammdatenmaske. E-Mail, IBAN und Telefon liest der Fragebogen je Vertrag;
 * sie stehen weiter in `felder`.
 */
export type Vorschlagsmieter = {
  rolle: Mieterrolle;
  vorname: string | null;
  nachname: string;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
};

/**
 * Eine mitvermietete Sache aus dem Vertrag, mit Wortsicherheit und Stelle wie
 * ein Feld. Seit Issue #96, nach ADR 0181.
 *
 * `art_code` ist ein Eintrag des Katalogs (`MIETSACHEN` in lib/katalog.ts);
 * was das Modell nicht einordnen konnte, steht als `sonstiges` mit dem
 * Wortlaut in `bezeichnung`. `betrag_cent` ist null, wenn die Zeile keinen
 * lesbaren Betrag traegt oder der Vertrag in Mark steht. Die Uebernahme nimmt
 * die Liste als `mietverhaeltnis.mietsachen`, je Sache mit dem Betrag ab
 * Beginn.
 */
export type Vorschlagsmietsache = {
  art_code: string;
  bezeichnung: string | null;
  /**
   * Die Nummer der Sache ("Garage Nr. 4"), getrennt von der Bezeichnung wie
   * am Vermerk (`nummerAusBezeichnung`, #927, #1150). Null: keine genannt.
   * Die Uebernahme nimmt sie als `mietsachen[].nummer`. Freiwillig, weil
   * Nachbau und Tests Sachen auch selbst bauen; der Server schickt sie immer.
   */
  nummer?: string | null;
  betrag_cent: number | null;
  /** In Mark: der umgerechnete Betrag als Vorschlag, das Feld bleibt leer (ADR 0343). */
  rechnerisch?: number | null;
  /** In Mark: was auf dem Blatt stand, in Pfennig. */
  aus_dm_pfennig?: number | null;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
};

/**
 * Was zur Wohnung gehoert, ohne eigenen Betrag: ein Vermerk an der Wohnung
 * statt einer Sache am Mietverhaeltnis (ADR 0339). Er hat kein Betragsfeld
 * und geht in keine Sollmiete.
 *
 * `herkunft`: `marke`, wenn im Text der Erkennung eine Marke unmittelbar vor
 * dem Wort steht (Keller, Stellplatz, Garten ...), `zubehoer`, wenn er als
 * Wohnungszubehoer im Freitext steht (Einbaukueche, Kuechenmoebel) und dieser
 * Text wortlich auf dem Blatt steht.
 */
export type Vorschlagsvermerk = {
  art_code: string;
  bezeichnung: string | null;
  anzahl: number | null;
  nummer: string | null;
  herkunft: 'marke' | 'zubehoer';
  /** Die Zeile vom Blatt, gekuerzt. */
  zeile: string;
};

export type Vertragsvorschlag = {
  ok: true;
  beleg_id: string;
  /** Wieviele Blaetter das Dokument hat, aus ADR 0088. */
  seitenzahl: number | null;
  /**
   * Je gelesener Seite, was darauf erkannt wurde: die Paragraphen und
   * Ueberschriften, die dort anfangen, und ob dort ein Vertragskopf steht.
   * Issue #314, ADR 0165 (Offene Punkte). Aus dem abgelegten Text der
   * Texterkennung gezaehlt, ohne Modell (lib/beleg/seiteninhalt.ts).
   *
   * Damit kann die Oberflaeche bei einer fast leeren Auslesung sagen, was
   * vorliegt ("wir sehen nur die Seiten mit § 20 bis § 23"), statt zu
   * vermuten. Eine Seite ohne Text steht mit `mit_text: false` an ihrer
   * Stelle. Leer, wenn das Dokument keine Seiten hat.
   */
  seiten_inhalt: Seiteninhalt[];
  /**
   * Ob auf irgendeiner gelesenen Seite ein Vertragskopf stand -- Titel oder
   * Parteien, dort, wo Mieter, Anschrift und Miete stehen. Falsch: es gab
   * Text und keinen Kopf, vermutlich fehlen die ersten Seiten. Null: keine
   * Seite traegt Text, es ist nichts zu sagen. Issue #314.
   */
  vertragskopf: boolean | null;
  /**
   * Das Haus, zu dem der Vertrag gehoert, wenn eines im Bestand passt.
   *
   * Null heisst: keines passt, es ist eines anzulegen. Die Zuordnung kommt aus
   * derselben Anschriftspruefung wie beim Belegeingang (ADR 0065), also aus
   * dem **ganzen Blatttext**.
   *
   * Fuer die Uebernahme ist das die schlechtere Quelle, und sie wird dort nicht
   * benutzt: auf einem Mietvertrag stehen mehrere Anschriften — die des
   * Vermieters, die des Mieters, die der Wohnung —, und welche davon getroffen
   * hat, sagt die Zuordnung nicht. Was der Bildschirm anbietet, steht in
   * `objekt_vorschlag`. Siehe ADR 0092.
   */
  objekt_id: string | null;
  /**
   * Das Haus, das zu der Anschrift passt, die **der Vertrag selbst** nennt.
   *
   * Aus `objekt_strasse`, `objekt_hausnummer`, `objekt_plz` und `objekt_ort`
   * des Vorschlags, gehalten gegen den Bestand nach ADR 0228: die Strasse bis
   * auf Lesefehler, die Hausnummer genau, Postleitzahl und Ort bestaetigen nur.
   * Weicht eines von beiden ab, ist es trotzdem das Haus, und `plz_abweichend`
   * oder `ort_abweichend` tragen beide Werte (der Ort mit Stadtteil, ADR 0223,
   * ist ein Fall davon); weichen beide ab, ist es kein Vorschlag. `grund` ist
   * `strasse_hausnummer_und_plz` nur bei uebereinstimmender Postleitzahl; `satz`
   * sagt dem Vermieter, woran es erkannt wurde und was abweicht. `ungefaehr`
   * meint **nur die Strasse**: sie ist nicht buchstabengleich (ADR 0213); die
   * Oberflaeche begruendet es mit "Die Straße ist nur fast gleich".
   *
   * Null heisst: keines passt, es ist eines anzulegen. **Ein Vorschlag und
   * keine Zuordnung**: welches Haus es ist, entscheidet der Vermieter bei der
   * Uebernahme, und der Server nimmt dort, was er schickt. ADR 0092.
   */
  objekt_vorschlag: Objektvorschlag | null;
  /**
   * Passt die Anschrift des Vertrags auf mehrere Objekte, stehen sie hier, und
   * `objekt_vorschlag` ist null: bei Zweifel kein Vorschlag (ADR 0065). Leer im
   * Normalfall. Dazu steht in `befunde` ein Hinweis am Feld `objekt`
   * (`zuordnung_mehrere_objekte`), der die Namen nennt. Issue #86, Punkt 2.
   */
  passende_objekte: PassendesObjekt[];
  /**
   * Das Objekt zur Anschrift des Vertrags in der Form aus ADR 0294: sicher,
   * nicht sicher oder mehrere, mit Grund. Aus derselben Suche wie
   * `objekt_vorschlag` und `passende_objekte`; bei `sicher` steht dort dasselbe
   * Objekt. Neu ist `nicht_sicher` mit Kandidat (Issue #729): dann ist
   * `objekt_vorschlag` null, das Feld bleibt leer und ist **nicht** "Ein neues
   * Objekt", und `satz` und `abweichungen` sagen, was abweicht. Null nur, wenn
   * der Bestand nicht zu lesen war.
   */
  objekt_erkennung: Erkennung | null;
  /**
   * Dieselbe Datei liegt schon als anderes Dokument im Konto (`hochgeladen`),
   * oder in einem anderen Objekt und ist dort schon uebernommen
   * (`uebernommen`) -- die Warnung, solange dieser Vertrag noch zu pruefen
   * ist. Null im Normalfall. Ein Hinweis, keine Sperre. Issue #436.
   */
  dieselbe_datei: DieselbeDatei | null;
  /**
   * Die vorhandene Wohnung im vorgeschlagenen Haus, die die gelesene Lage
   * meint, und was mit ihren Mietverhaeltnissen geschieht, wenn der Vertrag
   * dazukommt. ADR 0213.
   *
   * Null heisst: kein Haus vorgeschlagen, keine Wohnung passt, oder die Lage
   * ist nicht lesbar. Wie beim Haus **ein Vorschlag und keine Zuordnung**:
   * zusammengelegt ist erst, wenn der Vermieter bei der Uebernahme
   * `einheit_id` nennt und, wo sich dabei ein Ende aendert,
   * `zusammenlegung_bestaetigt` mitschickt.
   */
  einheit_vorschlag: Einheitsvorschlag | null;
  /**
   * Die Einheit im Objekt, das gilt, in der Form aus ADR 0294: sicher, nicht
   * sicher oder mehrere, mit Grund. Die eine Regel fuer die Wohnung
   * (`erkenneWohnung`, Issue #740), wie `objekt_erkennung` fuer das Objekt.
   * Aus derselben Suche wie `einheit_vorschlag`: `sicher` genau dann, wenn
   * dort eine Einheit steht, und es ist dieselbe.
   *
   * - `sicher`: die Einheit vorbelegen, `satz` als Grund darunter, und eine
   *   Abweichung daneben, wo eine steht (die Lage anders geschrieben, bei
   *   einer Einheit, die ueber denselben Mieter oder den Zeitraum erkannt ist).
   * - `nicht_sicher` **mit** `kandidat`: das Feld bleibt leer; `kandidat` ist
   *   die naechstliegende Einheit, `abweichungen` nennt die Lage im Vertrag
   *   und im Bestand ("Wohnung 3" gegen "1. OG links"). Ein Klick nimmt sie.
   * - `nicht_sicher` **ohne** `kandidat`: "neu anlegen" vorwaehlen. Das Objekt
   *   hat keine Einheit (Lasse, 2026-10-05), oder jede widerspricht der Lage
   *   eindeutig, anderes Geschoss oder andere Seite (Lasse, 2026-10-07).
   * - `mehrere`: `kandidaten` oben in der Auswahl, vorbelegt ist keine.
   *
   * Null, solange kein Objekt feststeht (keines erkannt, oder nach der
   * Rueckfrage "neu"), und wenn der Bestand nicht zu lesen war.
   */
  einheit_erkennung: Wohnungserkennung | null;
  /**
   * Die Felder, benannt wie in der Stammdatenmaske.
   *
   * Flach und nicht geschachtelt: die Oberflaeche zeigt eine Liste von
   * Feldern, jedes mit Wert, Sicherheit und Herkunft. Wie sie daraus Objekt,
   * Einheit und Mietverhaeltnis zusammensetzt, entscheidet sie.
   *
   * Seit ADR 0219 zwei Felder mehr, beide ohne Gegenstueck in der Maske:
   * `befristung` (`unbefristet`, `befristet`, `unklar` oder null, mit der
   * Stelle des Kreuzes) und `waehrung` (`EUR`, `DM` oder null). Steht dort
   * `DM`, sind die Mietbetraege leer, und ein Befund sagt warum.
   */
  felder: Record<string, Vertragsfeld>;
  /**
   * Werte, an denen geprueft wird, die aber kein Feld der Maske sind, mit
   * ihrer Stelle auf dem Blatt. Heute nur die Gesamtmiete: die Saetze
   * `vertrag_gesamtmiete` und `vertrag_einmalzahlung_frage` nennen sie, und
   * der Vermieter will sehen, wo sie steht (Issue #1525, ADR 0455). Die
   * Fundstelle ist null, wo keine Gesamtmiete gelesen oder ihre Stelle nicht
   * zu finden ist.
   *
   * Seit dem 2026-11-11 (#1649, Punkt 1) dazu, was die Summenprobe am
   * Server braucht, damit die Maske sie mit den eingetippten Betraegen
   * nachstellt (`gesamtmieteGehtAuf` ueber lib/rechnen.ts), ohne die
   * Gesamtmiete selbst zu kennen:
   * - `gesamtmiete.cent`: der Betrag, mit dem die Probe rechnet. Null bei
   *   einem Vertrag in Mark und wo keine Gesamtmiete gelesen ist: dann gibt
   *   es keine Probe. Stehen an ihrer Stelle zwei Betraege und geht die Summe
   *   mit einem davon auf (ADR 0427), ist es dieser.
   * - `gesamtmiete.betraege_zur_wahl`: die Betraege an dieser Stelle nach
   *   ADR 0427, sonst leer. Geht die Summe mit einem davon auf, besteht sie.
   * - `mehrwertsteuer`: die Mietbetraege stehen netto zuzueglich
   *   Mehrwertsteuer (ADR 0341).
   * - `weitere_sachen`: Betraege, die die Probe mitzaehlt, die aber nicht
   *   unter `mietsachen` stehen, etwa eine Sache mit leerem Kaestchen
   *   (ADR 0401). `leer` ist ihre Stelle in `mietsachen_leer`, sonst null:
   *   legt der Vermieter sie doch an, steht sie in der Maske und zaehlt dort.
   */
  pruefwerte: {
    gesamtmiete: { fundstelle: Fundstelle | null; cent: number | null; betraege_zur_wahl: number[] };
    mehrwertsteuer: boolean;
    weitere_sachen: { cent: number; leer: number | null }[];
  };
  /**
   * Alle Mieter aus dem Vertrag, in seiner Reihenfolge. Seit ADR 0223, neben
   * `mieter_vorname` und `mieter_nachname` in `felder`, die weiter den ersten
   * tragen: additiv, damit die Oberflaeche umsteigen kann, ohne dass der Server
   * wartet (ADR 0142). Die Uebernahme nimmt die Liste als
   * `mietverhaeltnis.mieter`.
   */
  mieter: Vorschlagsmieter[];
  /**
   * Alles, was neben der Wohnung vermietet ist, je Zeile des Vertrags: Garage,
   * Keller, Moeblierung. Seit Issue #96 aus der Liste des Fragebogens; eine
   * Lesung von davor liefert ihre eine sonstige Miete als `sonstiges`. Leer,
   * wenn der Vertrag keine nennt.
   *
   * `felder.sonstige_miete_cent` bleibt daneben stehen, fuer eine Oberflaeche,
   * die die Liste noch nicht kennt: dort steht die Summe aller Betraege, und
   * `sonstige_miete_bezeichnung` traegt die Bezeichnung nur bei einer
   * einzigen Sache. Die Summenprobe rechnet mit jeder Sache.
   *
   * Wahlweise, damit der Nachbau der Oberflaeche nicht nachziehen muss; der
   * Server schickt sie immer.
   */
  mietsachen?: Vorschlagsmietsache[];
  /**
   * Was ohne eigenen Betrag zur Wohnung gehoert (ADR 0339). Die Uebernahme
   * legt es als Vermerk an der Wohnung an; die Oberflaeche zeigt es nur.
   * Wahlweise wie `mietsachen`; der Server schickt es immer.
   */
  vermerke?: Vorschlagsvermerk[];
  /**
   * Sachen mit Betrag, die nicht vorgeschlagen sind, weil ihr Kaestchen im
   * Vertrag sichtbar leer ist (ADR 0401, #1145). Je eine steht als leichter
   * Befund `vertrag_mietsache_kaestchen_leer` an ihrem Schluessel
   * (`mietsache.N`). Gibt es die Sache doch, nimmt die Oberflaeche sie mit
   * einem Klick in `mietverhaeltnis.mietsachen` auf. Wahlweise wie
   * `mietsachen`; der Server schickt es immer.
   */
  mietsachen_leer?: Vorschlagsmietsache[];
  /**
   * Was der Vertrag zur Umlage vereinbart, so wie die Uebernahme es setzen
   * wird (ADR 0433): `art` (`pauschal`, `einzeln` oder null fuer unbekannt),
   * bei `einzeln` die Kostenarten mit dem Wortlaut vom Blatt und die
   * Eintraege ohne Kostenart. Bei einer Garage null. Wahlweise wie
   * `mietsachen`; der Server schickt es immer.
   */
  umlage?: import('../umlagevereinbarung.ts').Umlagedeutung | null;
  /**
   * Was die Gegenrechnung gefunden hat. Seit ADR 0223 auch, was der Bestand
   * und das Profil dazu sagen: dieselbe Person mit einem laufenden
   * Mietverhaeltnis, eine Einheit mit derselben Lage, ein anderer Vermieter.
   * Seit ADR 0256 mit der Antwort des Vermieters, wo er eine geben kann.
   */
  befunde: Vorschlagsbefund[];
  /** Die Konfidenz aus der Gegenrechnung, nicht aus der Verankerung. */
  konfidenz: number | null;
  /**
   * Die Erhoehungsschreiben zu diesem Vertrag, das frueheste zuerst. Seit
   * ADR 0226, Issue #470: eine Mieterhoehung gehoert zu dem Vertrag, dessen
   * Miete sie aendert. Zugeordnet ueber Anschrift, Empfaenger und Datum;
   * `vorbelegt` nur, wenn alle drei hier und nirgends sonst passen. Mit der
   * Uebernahme bestaetigt der Vermieter sie in `mietanpassungen`, abgewaehlte
   * fehlen dort, geaenderte stehen geaendert da. Additiv: eine Oberflaeche,
   * die das Feld nicht kennt, uebernimmt den Vertrag wie bisher, und aus den
   * Schreiben entsteht nichts.
   */
  mietanpassungen: Vertragsanpassung[];
  /**
   * Ob das Modell selbst bestaetigt hat, dass ein Mietvertrag vorliegt.
   *
   * Falsch heisst: das Blatt wurde mit dem Vertragsfragebogen gelesen, aber
   * die Gegenprobe im Schema sagt etwas anderes. Dann ist der Vorschlag mit
   * Vorsicht zu behandeln.
   */
  ist_mietvertrag: boolean;
  /**
   * Wie weit der Vertrag uebernommen ist: nicht, ungeprueft (ohne
   * Pruefbildschirm, ADR 0203) oder geprueft. Beim Wiedereinstieg zeigt der
   * Pruefbildschirm einen ungeprueften Vertrag mit den uebernommenen Werten
   * und bestaetigt ihn, statt ihn neu zu uebernehmen. ADR 0206, Punkt 6.
   *
   * Wahlweise, damit der Nachbau der Oberflaeche nicht nachziehen muss; der
   * Server schickt es immer.
   */
  uebernahme?: Uebernahmezustand;
  /**
   * Der Vermieter hat den Vertrag aus dem Archiv zurueckgeholt, als frueheren
   * Vertrag (ADR 0227, Punkt 10). Dann wird er nie ohne Pruefbildschirm
   * uebernommen: die Oberflaeche nimmt ihn nicht ueber `vertragOhneBlick`, und
   * der Server lehnt `angesehen: false` ab (`nicht_klar_gelesen`, `unklar`
   * leer). Ein beim Markieren angegebener Auszug ist wieder anzugeben.
   *
   * Wahlweise, damit der Nachbau der Oberflaeche nicht nachziehen muss; der
   * Server schickt es immer.
   */
  zurueckgeholt?: boolean;
  /**
   * Gezielte Rueckfragen statt des Pruefbildschirms (ADR 0297, Issue #744):
   * ob der Vertrag ohne Bildschirm uebernommen werden kann, ob hoechstens drei
   * Fragen offen sind, oder ob es den Bildschirm braucht, und dann mit den
   * Feldern, die dort eine Eingabe brauchen. Null, wenn er schon uebernommen
   * ist. Wahlweise, damit der Nachbau nicht nachziehen muss; der Server
   * schickt es immer.
   */
  rueckfragen?: Rueckfragestand | null;
  /**
   * Nur bei einem Vertrag ueber eine Garage (die Nutzung `garage`), sonst
   * null: mit welchem Mietverhaeltnis der Wohnung sie verbunden wird und die
   * vorgeschlagene Betriebskostenpauschale. Bei `wartet` liegt der Vertrag der
   * Wohnung desselben Mieters noch unuebernommen da, und die Uebernahme weist
   * ab, bis er uebernommen ist. ADR 0346.
   */
  garage?: Garagenvorschlag | null;
  /**
   * Wer der Vermieter im Vertrag ist, vom Server verglichen (ADR 0389, #910,
   * #945): der gelesene Name ohne Vertreter, der Vertreter, der Name aus den
   * Profildaten, das Ergebnis gegen Profildaten und Liste bekannter Namen,
   * und welcher Vertrag es ist (Datei, Mieter, Anschrift, Lage). Die Zeile
   * „Vermieter“ und das Fenster lesen es hier, statt selbst zu vergleichen.
   * Wahlweise, damit der Nachbau der Oberflaeche nicht nachziehen muss; der
   * Server schickt es immer.
   */
  vermieter_abgleich?: Namensabgleich;
  /**
   * Ob das ganze Haus an einen Mieter vermietet ist (ADR 0507, Issue #1717).
   * Das Kaestchen „Das ganze Haus ist an einen Mieter vermietet“ zeigt
   * `gilt`; gesetzt wird es ueber `ganzesHausSetzen`. Gilt es, steht in
   * `felder.einheit_bezeichnung` der Name der Einheit, klar, und nach der
   * Lage wird nicht gefragt. Wahlweise, damit der Nachbau der Oberflaeche
   * nicht nachziehen muss; der Server schickt es immer.
   */
  ganzes_haus?: Ganzeshausvorschlag;
};

export type Vorschlagsantwort = Vertragsvorschlag | Fehler;

/**
 * Die Felder, die das **geprueffte** Ergebnis fuehrt.
 *
 * Der Schluessel links ist der Name in der Stammdatenmaske, `aus` der im
 * geprueften Vertrag, `verankert` der in der Verankerung — die drei sind nicht
 * durchgaengig gleich, und das ist der Grund, warum diese Liste existiert.
 * Betraege stehen hier schon in Cent, Flaechen in Hundertstel, Daten als
 * JJJJ-MM-TT: die Umrechnung ist in der Gegenrechnung passiert.
 */
const AUS_DER_PRUEFUNG: { name: string; aus: keyof GepruefterMietvertrag; verankert: string }[] = [
  { name: 'wohnflaeche_hundertstel', aus: 'wohnflaecheHundertstel', verankert: 'wohnflaeche_m2' },
  { name: 'beginn', aus: 'mietbeginn', verankert: 'mietbeginn' },
  { name: 'ende', aus: 'mietende', verankert: 'mietende' },
  { name: 'kaltmiete_cent', aus: 'kaltmieteCent', verankert: 'kaltmiete' },
  { name: 'kaution_cent', aus: 'kautionCent', verankert: 'kaution' },
  { name: 'vorauszahlung_betriebskosten_cent', aus: 'vorauszahlungBetriebskostenCent', verankert: 'vorauszahlung_betriebskosten' },
  { name: 'vorauszahlung_heizkosten_cent', aus: 'vorauszahlungHeizkostenCent', verankert: 'vorauszahlung_heizkosten' },
  { name: 'sonstige_miete_cent', aus: 'sonstigeMieteCent', verankert: 'sonstige_miete' },
  // Die Bezeichnung steht ausnahmsweise hier und nicht in AUS_DER_ROHFASSUNG:
  // die Gegenrechnung raeumt sie auf -- getrimmt, leer wird null -- und der
  // aufgeraeumte Wert ist der, der gespeichert wird. Siehe ADR 0126.
  { name: 'sonstige_miete_bezeichnung', aus: 'sonstigeMieteBezeichnung', verankert: 'sonstige_miete' },
];

/**
 * Die Felder, die **nur** in der Rohfassung stehen.
 *
 * Das ist der groessere Teil, und es ueberrascht: die Gegenrechnung eines
 * Mietvertrags rechnet Betraege, Flaechen und Daten nach und reicht alles
 * andere nicht weiter. Anschrift, Lage der Wohnung, Nutzungsart, IBAN und
 * Personenzahl — also gerade das, was die Stammdatenmaske braucht — stehen
 * allein in dem, was das Modell gelesen hat.
 *
 * `verankert` nennt, woher Sicherheit und Rahmen kommen. Bei der Anschrift
 * teilen sich alle vier Teile eine Fundstelle (ADR 0083). Bis zum 2026-09-29
 * liehen sich Etage, Zimmer, Nutzung und Personenzahl die Fundstelle der
 * Lage, E-Mail und Telefon die der IBAN — und der Rahmen zeigte auf eine
 * Zeile, in der sie nicht standen. Seit ADR 0219 haben Zimmer, Nutzung,
 * Personenzahl, E-Mail und Telefon eine eigene; die Etage hat keine, und
 * **null** heisst: kein Rahmen und keine Sicherheit. Lieber keiner als ein
 * geliehener.
 */
const AUS_DER_ROHFASSUNG: { name: string; roh: string; verankert: string | null }[] = [
  { name: 'objekt_strasse', roh: 'objekt_strasse', verankert: 'objekt_strasse' },
  { name: 'objekt_hausnummer', roh: 'objekt_hausnummer', verankert: 'objekt_hausnummer' },
  { name: 'objekt_plz', roh: 'objekt_plz', verankert: 'objekt_plz' },
  { name: 'objekt_ort', roh: 'objekt_ort', verankert: 'objekt_ort' },
  { name: 'einheit_bezeichnung', roh: 'einheit_lage', verankert: 'einheit_lage' },
  // Das Schema laesst die Etage leer, wenn sie in der Lage steht. Steht sie
  // da, kommt sie also von woanders — am 2026-09-29 aus einem fremden Brief
  // auf der letzten Seite derselben Datei. Die Zeile der Lage ist dann
  // gerade nicht ihre Stelle.
  { name: 'einheit_etage', roh: 'einheit_etage', verankert: null },
  { name: 'zimmer', roh: 'zimmer', verankert: 'zimmer' },
  { name: 'nutzungsart', roh: 'nutzungsart', verankert: 'nutzungsart' },
  { name: 'mieter_iban', roh: 'mieter_iban', verankert: 'mieter_iban' },
  { name: 'mieter_email', roh: 'mieter_email', verankert: 'mieter_email' },
  { name: 'mieter_telefon', roh: 'mieter_telefon', verankert: 'mieter_telefon' },
  { name: 'personenzahl_bei_einzug', roh: 'personenzahl_bei_einzug', verankert: 'personenzahl_bei_einzug' },
  { name: 'vermieter', roh: 'vermieter', verankert: 'vermieter' },
];

/**
 * Die Mietbetraege, die bei einem Vertrag in Mark leer bleiben. Die Kaution
 * steht nicht darunter: sie bekommt die Umrechnung als Vorschlag (ADR 0084).
 */
const MIETBETRAEGE = [
  'kaltmiete_cent', 'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent', 'sonstige_miete_cent',
] as const;

/** Die Felder, an deren Stelle zwei Betraege stehen koennen (ADR 0427): Feld, Schluessel der Lesung, Name im Satz. */
const ZWEI_BETRAEGE_AN = [
  ['kaution_cent', 'kaution', 'der Kaution'],
  ['kaltmiete_cent', 'kaltmiete', 'der Kaltmiete'],
  ['vorauszahlung_betriebskosten_cent', 'vorauszahlung_betriebskosten', 'der Vorauszahlung für die Betriebskosten'],
  ['vorauszahlung_heizkosten_cent', 'vorauszahlung_heizkosten', 'der Vorauszahlung für die Heizkosten'],
] as const;

/**
 * Befunde der Gegenrechnung, die an Betraegen haengen, und die bei einer
 * Lesung in Mark von vor ADR 0219 nichts mehr sagen: sie rechnen eine Mark
 * als Euro nach, und uebernommen wird keiner dieser Betraege.
 */
const BETRAGSBEFUNDE: ReadonlySet<Befundart> = new Set<Befundart>([
  'vertrag_betrag_unlesbar', 'vertrag_gesamtmiete', 'vertrag_kaltmiete_gerechnet', 'vertrag_kaution_hoch',
]);

/**
 * Die Befunde der Summenprobe und der Einmalzahlungen. Der Vorschlag rechnet
 * sie neu (`summeMitAntworten`) und ersetzt dabei die abgelegten. ADR 0257.
 */
const SUMMENBEFUNDE: ReadonlySet<Befundart> = new Set<Befundart>([
  'vertrag_gesamtmiete', 'vertrag_kaltmiete_gerechnet', 'vertrag_einmalzahlung', 'vertrag_einmalzahlung_frage',
]);

/**
 * Die Summenprobe eines gelesenen Vertrags, neu gerechnet mit den Antworten
 * des Vermieters. ADR 0257.
 *
 * **Beim Vorschlag und nicht nur beim Lesen**, weil die Gegenrechnung beim
 * Lesen abgelegt wird: ein Vertrag, der vor ADR 0257 gelesen ist, truege sonst
 * seine Abloese weiter als Miete. Gelesen wird dafuer nichts neu; Kaltmiete,
 * Vorauszahlungen und die Betraege der Sachen kommen aus der Gegenrechnung,
 * nur die Gesamtmiete aus der Rohfassung, weil die Gegenrechnung sie nicht
 * ablegt.
 *
 * Eine Zeile zaehlt nicht als Miete,
 * - wenn sie ein Wort wie "Abloese" traegt (lib/beleg/einmalzahlung.ts), es
 *   sei denn, der Vermieter hat `monatlich` geantwortet;
 * - wenn die Summe genau ohne sie aufgeht (die Frage aus `summenprobe`), es
 *   sei denn, er hat `monatlich` geantwortet. Vorgeschlagen ist Nein.
 *
 * Die Antwort `monatlich` nimmt eine Zeile zurueck in Sachen und Summe. Geht
 * die Summe dann ohne sie auf, steht die Frage mit dieser Antwort da und
 * nicht als schwerer Befund. Eine Zeile mit Wort und Antwort `monatlich`
 * bekommt keine zweite Frage: ihr Hinweis traegt die Antwort schon.
 */
export function summeMitAntworten(
  geprueft: Pick<GepruefterMietvertrag, 'kaltmieteCent' | 'vorauszahlungBetriebskostenCent'
    | 'vorauszahlungHeizkostenCent' | 'mietsachen' | 'sonstigeMieteCent' | 'sonstigeMieteBezeichnung'>,
  roh: Partial<RohMietvertrag>,
  antworten: Hinweisantworten,
  /**
   * Falsch bei einem Vertrag in Mark: dort gibt es keinen Betrag, der zaehlte,
   * und keine Summenprobe. Der Riegel gilt trotzdem -- eine Abloese in Mark
   * ist so wenig Miete wie eine in Euro (Durchsicht vom 2026-10-02).
   */
  mitSumme = true,
  /** Netto zuzueglich Mehrwertsteuer, auch nach dem Text der Seiten (ADR 0341). */
  brutto = mehrwertsteuerVereinbart(roh),
  /** Die Kaltmiete war die Gesamtmiete und ist geleert (`bereinigeMietbetraege`, Issue #1239). */
  kaltmieteWarGesamtmiete = false,
  /**
   * Stehen an der Stelle der Gesamtmiete zwei Betraege (`betraegeAnDerStelle`,
   * ADR 0427), beide in Cent. Geht die Summe mit einem davon auf, gilt die
   * Probe als bestanden, und ein Hinweis nennt beide. Leer: wie bisher.
   */
  gesamtmieteZurWahl: readonly number[] = [],
): {
  befunde: Befund[];
  kaltmieteRechnerischCent: number | null;
  /** Die Schluessel der Zeilen, die nicht als Miete zaehlen. */
  ausgenommen: Set<string>;
  /** Die Gesamtmiete, mit der die Probe gerechnet hat, oder null (#1649). */
  gesamtmieteCent: number | null;
  /** Die Sachen, die als Miete zaehlen, mit Betrag, nach `ausgenommen` (#1649). */
  gezaehlt: { schluessel: string; cent: number }[];
  sonstigeMieteCent: number | null;
  sonstigeMieteBezeichnung: string | null;
} {
  const zeilen = new Map(mietsachenAus(roh).map((z) => [z.schluessel, z]));
  const sachen = mietsachenDesVertrags(geprueft).map((s) => {
    const z = zeilen.get(s.schluessel);
    return {
      ...s,
      name: z?.name ?? (s.schluessel === 'sonstige_miete' ? 'sonstige Miete' : 'Sonstiges'),
      fundstelle: z?.fundstelle ?? null,
    };
  });
  const antwortAn = (art: 'vertrag_einmalzahlung' | 'vertrag_einmalzahlung_frage', s: GepruefteMietsache) =>
    antworten[`${art}|${zeilenbezug(s.schluessel, s.betragCent)}`]?.antwort ?? null;

  const befunde: Befund[] = [];
  const ausgenommen = new Set<string>();
  const mitWort = new Set<string>();
  for (const s of sachen) {
    if (!istEinmalzahlung(s)) continue;
    mitWort.add(s.schluessel);
    befunde.push(einmalzahlungsbefund(s, s.betragCent));
    if (antwortAn('vertrag_einmalzahlung', s) !== 'monatlich') ausgenommen.add(s.schluessel);
  }

  if (!mitSumme) {
    return {
      befunde, kaltmieteRechnerischCent: null, ausgenommen, gesamtmieteCent: null, gezaehlt: [],
      sonstigeMieteCent: geprueft.sonstigeMieteCent, sonstigeMieteBezeichnung: geprueft.sonstigeMieteBezeichnung,
    };
  }

  const gelesen = typeof roh.gesamtmiete === 'string' && roh.gesamtmiete.trim() !== ''
    ? zahlDesBetrags(roh.gesamtmiete) : null;
  const gezaehlt = () => sachen
    .filter((s): s is typeof s & { betragCent: number } => s.betragCent !== null && !ausgenommen.has(s.schluessel));
  const probeMit = (gesamt: number | null) => summenprobe({
    kaltmieteCent: geprueft.kaltmieteCent,
    vorauszahlungBetriebskostenCent: geprueft.vorauszahlungBetriebskostenCent,
    vorauszahlungHeizkostenCent: geprueft.vorauszahlungHeizkostenCent,
    sachen: gezaehlt().map((s) => ({ schluessel: s.schluessel, name: s.name, kurz: zeilenname(s), cent: s.betragCent })),
    gesamtmieteCent: gesamt,
    brutto,
    kaltmieteWarGesamtmiete,
  });
  // Zwei Gesamtmieten an einer Stelle (ADR 0427): die Probe mit der, die
  // aufgeht. Geht keine auf, bleibt es bei der gelesenen und ihrem Befund.
  let probe = probeMit(gelesen);
  let gesamtmieteCent = gelesen;
  if (gesamtmieteZurWahl.length > 1) {
    const passend = gesamtmieteZurWahl.find((g) => { const p = probeMit(g); return p.geprueft && p.bestanden; }) ?? null;
    if (passend !== null) {
      probe = probeMit(passend);
      gesamtmieteCent = passend;
    }
    befunde.push(zweiBetraegeBefund('gesamtmiete', 'der Gesamtmiete', gesamtmieteZurWahl, passend));
  }
  const ohne = probe.ohneZeile;
  befunde.push(...probe.befunde.filter((b) => !(b.art === 'vertrag_einmalzahlung_frage' && ohne !== null && mitWort.has(ohne))));
  const gefragt = ohne === null || mitWort.has(ohne) ? null : sachen.find((s) => s.schluessel === ohne) ?? null;
  if (gefragt && antwortAn('vertrag_einmalzahlung_frage', gefragt) !== 'monatlich') ausgenommen.add(gefragt.schluessel);
  // Was als Miete zaehlt, nach der Frage an eine Zeile: eine gefragte Zeile
  // ohne Antwort `monatlich` zaehlt so wenig wie in der Uebernahme.
  const gezaehltInDerProbe = gezaehlt().map((s) => ({ schluessel: s.schluessel, cent: s.betragCent }));

  // Was als Miete bleibt, fuer die beiden Felder der Oberflaechen, die die
  // Liste noch nicht kennen. Ohne Ausnahme bleibt es bei der Gegenrechnung.
  const rest = sachen.filter((s) => !ausgenommen.has(s.schluessel));
  const mitBetrag = rest.filter((s) => s.betragCent !== null);
  return {
    befunde,
    kaltmieteRechnerischCent: probe.kaltmieteRechnerischCent,
    ausgenommen,
    gesamtmieteCent,
    gezaehlt: gezaehltInDerProbe,
    sonstigeMieteCent: ausgenommen.size === 0 ? geprueft.sonstigeMieteCent
      : mitBetrag.length ? mitBetrag.reduce((summe, s) => summe + (s.betragCent as number), 0) : null,
    sonstigeMieteBezeichnung: ausgenommen.size === 0 ? geprueft.sonstigeMieteBezeichnung
      : rest.length === 1 ? rest[0].bezeichnung : null,
  };
}

/**
 * Der Hinweis auf zwei Betraege an einer Stelle (ADR 0427). Am Feld ist es
 * eine Frage, denn vorbelegt ist keiner; an der Gesamtmiete, die kein eigenes
 * Feld hat, nur der Hinweis, mit welchem die Summe aufgeht.
 */
function zweiBetraegeBefund(feld: string, wovon: string, betraege: readonly number[], passend: number | null = null): Befund {
  const genannt = betraege.map(inEuro);
  const beide = `${genannt.slice(0, -1).join(', ')} und ${genannt.at(-1)}`;
  return {
    feld,
    gewicht: 'leicht',
    art: 'vertrag_zwei_betraege',
    herkunft: HERKUNFT.vertrag_zwei_betraege,
    text: feld === 'gesamtmiete'
      ? `Bei ${wovon} stehen zwei Beträge, ${beide}. ${passend === null ? 'Zu den Beträgen darüber passt keiner.' : `Zu den Beträgen darüber passt ${inEuro(passend)}.`}`
      : `Bei ${wovon} stehen zwei Beträge, ${beide}, vermutlich ist einer gestrichen. Welcher gilt?`,
  };
}

/**
 * Haengt an jeden beantwortbaren Befund seinen Schluessel, die gespeicherte
 * Antwort und die zulaessigen Antworten. ADR 0256.
 */
export function mitAntworten(befunde: readonly Befund[], antworten: Hinweisantworten): Vorschlagsbefund[] {
  return befunde.map((b) => {
    const schluessel = schluesselZu(b);
    if (schluessel === null) return b;
    return {
      ...b,
      schluessel,
      antwort: antworten[schluessel] ?? null,
      antworten: HINWEISANTWORTEN[b.art as keyof typeof HINWEISANTWORTEN],
    };
  });
}

/** Welches Feld des Vorschlags an welcher Verankerung haengt, fuer die Mietbetraege. Issue #653. */
const FELD_ZUR_VERANKERUNG: readonly [string, string][] = [
  ['kaltmiete_cent', 'kaltmiete'],
  ['vorauszahlung_betriebskosten_cent', 'vorauszahlung_betriebskosten'],
  ['vorauszahlung_heizkosten_cent', 'vorauszahlung_heizkosten'],
];

/**
 * Die Mietbetraege eines Vertrags fuer `bereinigeMietbetraege`: die drei
 * festen Zeilen und die Sachen, mit Cent aus der Gegenrechnung, dem Wert aus
 * der Rohfassung und der Verankerung. Issue #653.
 */
export function mietbetraegeDesVertrags(
  geprueft: Pick<GepruefterMietvertrag, 'kaltmieteCent' | 'vorauszahlungBetriebskostenCent' | 'vorauszahlungHeizkostenCent'
    | 'mietsachen' | 'sonstigeMieteCent' | 'sonstigeMieteBezeichnung'>,
  roh: Partial<RohMietvertrag>,
  verankerung: Record<string, Verankerung>,
): Mietbetrag[] {
  const text = (w: unknown): string | null => (typeof w === 'string' && w.trim() !== '' ? w : null);
  const zeilen = new Map(mietsachenAus(roh).map((z) => [z.schluessel, z]));
  return [
    { feld: 'kaltmiete', name: 'Kaltmiete', fest: true, cent: geprueft.kaltmieteCent, wert: text(roh.kaltmiete), anker: verankerung.kaltmiete, fundstelle: text(roh.kaltmiete_fundstelle) },
    {
      feld: 'vorauszahlung_betriebskosten', name: 'Vorauszahlung Betriebskosten', fest: true,
      cent: geprueft.vorauszahlungBetriebskostenCent, wert: text(roh.vorauszahlung_betriebskosten),
      anker: verankerung.vorauszahlung_betriebskosten, fundstelle: text(roh.vorauszahlung_betriebskosten_fundstelle),
    },
    {
      feld: 'vorauszahlung_heizkosten', name: 'Vorauszahlung Heizkosten', fest: true,
      cent: geprueft.vorauszahlungHeizkostenCent, wert: text(roh.vorauszahlung_heizkosten),
      anker: verankerung.vorauszahlung_heizkosten, fundstelle: text(roh.vorauszahlung_heizkosten_fundstelle),
    },
    ...mietsachenDesVertrags(geprueft).map((s) => {
      const z = zeilen.get(s.schluessel);
      return {
        feld: s.schluessel,
        name: z ? zeilenname(z) : 'sonstige Miete',
        fest: false,
        cent: s.betragCent,
        wert: z?.betrag ?? null,
        anker: verankerung[s.schluessel],
        einmalig: istEinmalzahlung({ art_code: s.art_code, bezeichnung: s.bezeichnung, fundstelle: z?.fundstelle ?? null }),
        fundstelle: z?.fundstelle ?? null,
      };
    }),
  ];
}

/** Die Gegenrechnung ohne die Betraege, die leer bleiben. Issue #653. */
function ohneLeere(geprueft: GepruefterMietvertrag, bereinigt: BereinigteMietbetraege): GepruefterMietvertrag {
  const leer = bereinigt.leer;
  const sachen = mietsachenDesVertrags(geprueft).filter((s) => !leer.has(s.schluessel));
  const mitBetrag = sachen.filter((s) => s.betragCent !== null);
  return {
    ...geprueft,
    kaltmieteCent: leer.has('kaltmiete') ? null : geprueft.kaltmieteCent,
    vorauszahlungBetriebskostenCent: leer.has('vorauszahlung_betriebskosten') ? null : geprueft.vorauszahlungBetriebskostenCent,
    vorauszahlungHeizkostenCent: leer.has('vorauszahlung_heizkosten') ? null : geprueft.vorauszahlungHeizkostenCent,
    ...(Array.isArray(geprueft.mietsachen) ? { mietsachen: sachen } : {}),
    sonstigeMieteCent: mitBetrag.length ? mitBetrag.reduce((summe, s) => summe + (s.betragCent as number), 0) : null,
    sonstigeMieteBezeichnung: sachen.length === 1 ? sachen[0].bezeichnung : sachen.length ? geprueft.sonstigeMieteBezeichnung : null,
  };
}

/**
 * Die Rohfassung ohne die Betraege, die leer bleiben, und mit der Gesamtmiete,
 * mit der die Summenprobe rechnet. Eine Sache bleibt mit ihrem Betrag stehen,
 * aber ohne ihn: die Schluessel `mietsache.N` zaehlen die Stelle in der Liste.
 */
function rohOhneLeere(roh: Record<string, unknown>, bereinigt: BereinigteMietbetraege): Record<string, unknown> {
  const leer = bereinigt.leer;
  const neu: Record<string, unknown> = { ...roh };
  for (const feld of ['kaltmiete', 'vorauszahlung_betriebskosten', 'vorauszahlung_heizkosten', 'sonstige_miete']) {
    if (leer.has(feld)) neu[feld] = null;
  }
  if (Array.isArray(roh.mietsachen)) {
    neu.mietsachen = (roh.mietsachen as Record<string, unknown>[]).map((z, i) => (
      leer.has(`mietsache.${i + 1}`) ? { ...z, betrag: null } : z
    ));
  }
  // Als Text, wie die Rohfassung ihn fuehrt; ohne Division (Regel 1).
  const gesamt = bereinigt.gesamtmieteCent === null ? null : String(bereinigt.gesamtmieteCent).padStart(3, '0');
  neu.gesamtmiete = gesamt === null ? null : `${gesamt.slice(0, -2)},${gesamt.slice(-2)}`;
  return neu;
}

function feld(
  wert: string | number | null,
  verankerung: Verankerung | undefined,
  fehlt: string | null,
  fundstelle: Fundstelle | undefined = undefined,
): Vertragsfeld {
  return {
    wert,
    sicherheit: verankerung?.minimum ?? null,
    verankert: verankerung?.gefunden ?? false,
    fehlt,
    rechnerisch: null,
    aus_dm_pfennig: null,
    fundstelle: fundstelle ?? null,
  };
}

/**
 * Setzt `fundstelle_fehlt` an jedem Feld mit gelesenem Wert, das keine
 * Fundstelle traegt, obwohl seine Suche etwas zu suchen hatte (ADR 0434,
 * Punkt 4). Ein Feld aus einer Antwort oder ohne Suche bleibt ohne. Aendert
 * `felder` an Ort und Stelle; erst nach jedem Schritt, der Werte leert.
 */
export function markiereFehlendePositionen(
  felder: Record<string, Vertragsfeld>,
  verankerung: Readonly<Record<string, Verankerung>>,
): void {
  const schluessel = new Map<string, string>([
    ...AUS_DER_PRUEFUNG.map((f): [string, string] => [f.name, f.verankert]),
    ...AUS_DER_ROHFASSUNG.flatMap((f): [string, string][] => (f.verankert === null ? [] : [[f.name, f.verankert]])),
  ]);
  for (const [name, f] of Object.entries(felder)) {
    const anker = verankerung[schluessel.get(name) ?? ''];
    const hatWert = f.wert !== null && f.wert !== '';
    if (hatWert && f.fundstelle === null && f.aus_antwort === undefined && anker?.gesucht === true) {
      felder[name] = { ...f, fundstelle_fehlt: 'nicht_gefunden' };
    } else if (f.fundstelle_fehlt !== undefined) {
      const { fundstelle_fehlt: _weg, ...ohne } = f;
      void _weg;
      felder[name] = ohne;
    }
  }
}

/**
 * Baut den Vorschlag aus dem geprueften Vertrag, seiner Rohfassung und der
 * Verankerung.
 *
 * Rein und ohne Datenbank, damit ein Test ihn ohne Bestand durchspielen kann.
 * Die Zuordnung zu einem vorhandenen Haus kommt von aussen dazu.
 */
export function baueVorschlag(
  gelesenGeprueft: GepruefterMietvertrag,
  gelesenRoh: Record<string, unknown>,
  verankerung: Record<string, Verankerung>,
  /**
   * Wo die Felder auf dem Blatt stehen. Leer heisst: keine Rahmen — etwa weil
   * die Antwort des Anbieters keine Kaesten trug oder noch nicht gelesen ist.
   */
  stellen: Record<string, Fundstelle> = {},
  /**
   * Der Text jeder Seite des Dokuments, in seiner Reihenfolge. Seit ADR 0219
   * fuer drei Gegenproben: ob eine fremde Postleitzahl anderswo steht, ob der
   * Vordruck eine eigene Zeile fuer die Heizkosten hat, und ob in der Datei
   * ein zweites Schreiben beginnt. Leer heisst: diese drei schweigen.
   */
  seiten: readonly Textseite[] = [],
  /**
   * Was der Vermieter auf Hinweise geantwortet hat (`beleg.hinweis_antworten`).
   * Hier zaehlt nur die Antwort, ob eine Zeile zur Miete gehoert (ADR 0257).
   */
  antworten: Hinweisantworten = {},
  /**
   * Der Ort, den die Tabelle der Postleitzahlen zur gelesenen Postleitzahl
   * nennt (ADR 0479, Punkt 1), vom Aufrufer gelesen. Null: die Probe schweigt.
   */
  tabellenort: string | null = null,
): {
  felder: Record<string, Vertragsfeld>; mieter: Vorschlagsmieter[]; mietsachen: Vorschlagsmietsache[];
  vermerke: Vorschlagsvermerk[]; befunde: Befund[]; konfidenz: number;
  /** Sachen mit Betrag und sichtbar leerem Kaestchen, nicht vorgeschlagen (ADR 0401). */
  mietsachenLeer: Vorschlagsmietsache[];
  /** Die Stelle der Gesamtmiete, siehe `Vertragsvorschlag.pruefwerte`. */
  pruefwerte: Vertragsvorschlag['pruefwerte'];
  /** Das ganze Haus vermietet, siehe `Vertragsvorschlag.ganzes_haus` (ADR 0507). */
  ganzesHaus: Ganzeshausvorschlag;
} {
  const felder: Record<string, Vertragsfeld> = {};
  const seitentexteGelesen = seiten.map((s) => s.text);
  // Eine einzelne Ziffer ist kein Betrag (ADR 0479, Punkt 3): vor allem
  // anderen, damit Summenprobe und Bereinigung ohne sie rechnen.
  const ziffern = ohneZiffern(gelesenGeprueft, gelesenRoh);
  const geprueft = ziffern.geprueft;
  const roh = ziffern.roh;
  const fehltZu = new Map(geprueft.fehlend.map((f) => [f.feld, f.wozu]));

  for (const { name, aus, verankert } of AUS_DER_PRUEFUNG) {
    const wert = geprueft[aus] as string | number | null | undefined;
    felder[name] = feld(
      wert ?? null, verankerung[verankert], fehltZu.get(verankert) ?? null, stellen[verankert],
    );
  }

  // Der rechnerische Vorschlag haengt an dem Feld, das leer ist -- nicht an
  // einem eigenen Feld daneben und nicht im Fliesstext eines Befundes. Bis zum
  // 2026-09-18 stand die Zahl allein im Befund: `GepruefterMietvertrag` fuehrte
  // sie als `kaltmieteRechnerischCent`, und `AUS_DER_PRUEFUNG` fuehrte sie
  // nicht, also hat sie den Server nie verlassen. ADR 0114.
  //
  // Sie geht bewusst **nicht** durch AUS_DER_PRUEFUNG. Die Schleife oben haengt
  // an jedes Feld die Verankerung, den Satz aus `fehlend` und die Fundstelle
  // des gleichnamigen gelesenen Wertes. Fuer eine gerechnete Zahl ist alles
  // dreies falsch: sie hat keine Wortsicherheit, weil sie nie gelesen wurde,
  // sie fehlt nicht, und sie steht an keiner Stelle des Blattes.
  felder.kaltmiete_cent.rechnerisch = geprueft.kaltmieteRechnerischCent;
  // Die Kaution in Mark: umgerechnet in lib/abrechnung/geld.ts, und aus
  // demselben Grund ein Vorschlag am leeren Feld. Die Fundstelle bleibt, weil
  // die Zahl auf dem Blatt steht — nur in einer anderen Waehrung. Issue #315.
  felder.kaution_cent.rechnerisch = geprueft.kautionAusDmCent;
  felder.kaution_cent.aus_dm_pfennig = geprueft.kautionDmPfennig;

  for (const { name, roh: rohName, verankert } of AUS_DER_ROHFASSUNG) {
    // Die geprueffte Fassung geht vor, wo es sie gibt: sie hat den Wert schon
    // in Cent oder als Datum. Fuer die meisten Felder hier gibt es sie nicht.
    if (felder[name] !== undefined && felder[name].wert !== null) continue;
    const wert = roh[rohName];
    felder[name] = feld(
      typeof wert === 'string' || typeof wert === 'number' ? wert : null,
      verankert === null ? undefined : verankerung[verankert],
      verankert === null ? null : fehltZu.get(verankert) ?? null,
      verankert === null ? undefined : stellen[verankert],
    );
  }

  // Der Hauptmieter, wie bisher in zwei Feldern. Seit ADR 0223 stehen alle
  // Mieter zusaetzlich in `liste` (Issue #467): bis dahin ging der zweite hier
  // verloren und kam nur als Zahl mit.
  const mieter = Array.isArray(roh.mieter) ? (roh.mieter as Record<string, unknown>[]) : [];
  const mitNamen = (m: Record<string, unknown>) => typeof m.nachname === 'string' && m.nachname.trim() !== '';
  // Ein Name aus der Unterschriftszeile ist kein Mieter, wenn eine andere
  // Zeile einen nennt (ADR 0479, Punkt 2). Die Rolle kann auch in der Zeile
  // unter dem Namen stehen, deshalb mit dem Text der Seiten.
  const ausVertrag = mieter.filter((m) => mitNamen(m) && !istUnterschriftszeile(m.fundstelle, seitentexteGelesen));
  const unterschrift = (m: Record<string, unknown>) => ausVertrag.length > 0 && istUnterschriftszeile(m.fundstelle, seitentexteGelesen);
  const erster = mieter.find((m) => mitNamen(m) && !unterschrift(m)) ?? null;
  const ersterAnker = `mieter.${erster === null ? 1 : mieter.indexOf(erster) + 1}`;
  felder.mieter_vorname = feld(
    (erster?.vorname as string | null) ?? null, verankerung[ersterAnker], null, stellen[ersterAnker],
  );
  felder.mieter_nachname = feld(
    (erster?.nachname as string | null) ?? null, verankerung[ersterAnker],
    fehltZu.get('mieter') ?? null, stellen[ersterAnker],
  );
  const ohneUnterschrift = mieter.filter((m) => mitNamen(m) && !unterschrift(m)).length;
  felder.mieter_anzahl = feld(ohneUnterschrift < mieter.filter(mitNamen).length ? ohneUnterschrift : geprueft.mieter, undefined, null);

  // Der Schluessel der Verankerung zaehlt die Stelle in der gelesenen Liste,
  // auch ueber einen Eintrag ohne Nachnamen hinweg: 'mieter.2' ist der zweite
  // Eintrag, nicht der zweite Mieter.
  const liste: Vorschlagsmieter[] = [];
  mieter.forEach((m, i) => {
    const nachname = typeof m.nachname === 'string' ? m.nachname.trim() : '';
    if (nachname === '' || unterschrift(m)) return;
    const vorname = typeof m.vorname === 'string' && m.vorname.trim() !== '' ? m.vorname.trim() : null;
    const anker = verankerung[`mieter.${i + 1}`];
    liste.push({
      rolle: liste.length === 0 ? 'hauptmieter' : 'mitmieter',
      vorname,
      nachname,
      sicherheit: anker?.minimum ?? null,
      verankert: anker?.gefunden ?? false,
      fundstelle: stellen[`mieter.${i + 1}`] ?? null,
    });
  });

  // Gegenproben gegen den Textausschnitt und die Seiten,
  // lib/beleg/vertragsangaben.ts. Sie wirken hier und nicht beim Lesen, damit
  // sie auch bei Vertraegen greifen, die schon gelesen sind. Die Lage behaelt
  // ihre Fundstelle, wenn die Auswahl wegfaellt: der Rahmen zeigt weiter auf
  // die Zeile, in der nachzusehen ist. Die Postleitzahl nicht — sie steht in
  // ihrem Ausschnitt gar nicht, und ein Wert ohne Stuetze auf dem Blatt gilt
  // nicht als gelesen (ADR 0219).
  let befunde = [...geprueft.befunde, ...ziffern.befunde];
  const text = (w: unknown) => (typeof w === 'string' ? w : null);
  const seitentexte = seitentexteGelesen;

  const plz = plzAusObjektanschrift(text(felder.objekt_plz?.wert), text(roh.anschrift_fundstelle), seitentexte);
  if (felder.objekt_plz && plz.plz === null && felder.objekt_plz.wert !== null) {
    felder.objekt_plz = { ...felder.objekt_plz, wert: null, sicherheit: null, verankert: false, fundstelle: null };
  }
  if (plz.befund) befunde.push(plz.befund);

  // Der Ort folgt der Postleitzahl (ADR 0479, Punkt 1): nur, wenn die
  // Postleitzahl bei der Anschrift steht und die Tabelle genau einen Ort kennt.
  const ortfeld = felder.objekt_ort;
  const vergleich = ortfeld && felder.objekt_plz?.wert !== null && felder.objekt_plz?.wert !== undefined
    ? ortGegenTabelle(text(ortfeld.wert), tabellenort) : null;
  if (ortfeld && vergleich?.art === 'ortsteil' && vertragsfeldZustand(ortfeld) !== 'klar') {
    felder.objekt_ort = { ...ortfeld, wert: vergleich.ort, sicherheit: null, verankert: true };
    // Wortlaut offen, Meldungsdurchsicht.
    befunde.push({
      feld: 'objekt_ort', gewicht: 'leicht', art: 'vertrag_ortsteil_weggelassen',
      herkunft: HERKUNFT.vertrag_ortsteil_weggelassen,
      text: `Der Ortsteil „${vergleich.ortsteil}“ ist nicht sicher gelesen und weggelassen. `
        + `Der Ort ${vergleich.ort} folgt der Postleitzahl.`,
    });
  } else if (ortfeld && vergleich?.art === 'anders') {
    felder.objekt_ort = { ...ortfeld, verankert: false };
    // Wortlaut offen, Meldungsdurchsicht.
    befunde.push({
      feld: 'objekt_ort', gewicht: 'leicht', art: 'vertrag_ort_weicht_ab',
      herkunft: HERKUNFT.vertrag_ort_weicht_ab,
      text: `Gelesen ist der Ort „${String(ortfeld.wert)}“, zur Postleitzahl gehört ${vergleich.ort}. Welcher Ort gilt?`,
    });
  }

  // Die Erlaeuterung unter dem Feld des Vordrucks ist nie sein Wert
  // (ADR 0340, Punkt 3): ein leeres Feld fragt die Pruefseite nach.
  // Seit Issue #1317 (Notiz 15) auch an der Fundstelle: im Lauf vom
  // 2026-10-22 war der Wert „Vorderhaus“, die Fundstelle der ganze Hilfetext
  // des Vordrucks, und eine Einheit „Vorderhaus“ entstand.
  if (felder.einheit_bezeichnung && (istVordruckerlaeuterung(text(felder.einheit_bezeichnung.wert))
    || istVordruckerlaeuterung(text(roh.einheit_lage_fundstelle)))) {
    felder.einheit_bezeichnung = {
      ...felder.einheit_bezeichnung, wert: null, sicherheit: null, verankert: false, fundstelle: null,
    };
  }
  // Die Wohnflaeche nach ADR 0342: die als Wohnflaeche oder als Groesse der
  // Wohnung bezeichnete, nie die beheizte. Am Text der Erkennung, ohne
  // Modell; vierzehn von sechzehn Lesungen einer Vorlage hatten die Groesse
  // genommen, zwei die beheizte Flaeche (#938). Passt keine Bezeichnung und
  // stehen mehrere Flaechen da, ist die Wohnflaeche nicht klar.
  const flaeche = wohnflaecheNachRegel(seitentexte);
  const wf = felder.wohnflaeche_hundertstel;
  if (flaeche.art === 'wert' && wf && wf.wert !== flaeche.hundertstel) {
    felder.wohnflaeche_hundertstel = { ...wf, wert: flaeche.hundertstel, sicherheit: null, verankert: true, fundstelle: null };
  } else if (flaeche.art === 'unklar' && wf && wf.wert !== null) {
    felder.wohnflaeche_hundertstel = { ...wf, verankert: false };
    // Wortlaut offen, Meldungsdurchsicht.
    befunde.push({
      feld: 'wohnflaeche_m2',
      gewicht: 'leicht',
      art: 'vertrag_wohnflaeche_mehrere',
      herkunft: HERKUNFT.vertrag_wohnflaeche_mehrere,
      text: `Im Vertrag stehen mehrere Flächen (${flaeche.flaechen.map((h) => `${hundertstelAlsText(h)} m²`).join(', ')}), `
        + 'und keine ist als Wohnfläche bezeichnet. Sehen Sie auf dem Dokument nach, welche gilt.',
    });
  }

  // Ohne Nebenraeume (Issue #1317, Notiz 26): sie stehen in `mietsachen`.
  const lageGelesen = lageOhneNebenraeume(text(felder.einheit_bezeichnung?.wert));
  const lage = lageOhneAuswahl(lageGelesen);
  if (felder.einheit_bezeichnung) felder.einheit_bezeichnung.wert = lage.lage;
  if (lage.befund) befunde.push(lage.befund);
  // Druckt der Vordruck die Seiten zur Wahl, bleibt die Seite offen und wird
  // gefragt, nie vorgegeben (ADR 0390, Issue #911): die Streichung kommt in
  // keiner Lesung an. Das Feld gilt dann als nicht klar gelesen, damit die
  // Kurzabfrage oder die Pruefseite nach ihm fragt, und `seite_offen` nennt
  // die Seiten zur Wahl. Ebenso ein Geschoss, das sich nicht sicher lesen
  // laesst ("U6" ohne das gedruckte Wort dahinter).
  if (felder.einheit_bezeichnung && lage.lage !== null) {
    const offen = seiteOffen(lage.lage, text(roh.einheit_lage_fundstelle))
      ?? (lage.befund !== null && seitenZurWahl(lageGelesen).length >= 2
        ? { lage: lage.lage, seiten: seitenZurWahl(lageGelesen) } : null);
    if (offen !== null) {
      felder.einheit_bezeichnung = { ...felder.einheit_bezeichnung, wert: offen.lage, verankert: false, seite_offen: offen.seiten };
    } else if (lageUnklar(lage.lage)) {
      felder.einheit_bezeichnung = { ...felder.einheit_bezeichnung, verankert: false };
    }
  }
  // Die Wohnungsnummer vor der Lage steht getrennt (ADR 0340, Punkt 1):
  // "20 DG rechts" heisst "DG rechts", Nummer 20. Sie traegt die Sicherheit
  // der Lage, aus der sie stammt.
  const getrennt = wohnungsnummerVorDerLage(text(felder.einheit_bezeichnung?.wert));
  if (getrennt && felder.einheit_bezeichnung) {
    felder.einheit_bezeichnung = { ...felder.einheit_bezeichnung, wert: getrennt.lage };
  }
  // Nennt die Lage kein Geschoss, der Vertrag es aber getrennt (Etage "2.
  // Obergeschoss", Lage "links"), kommt es in die Bezeichnung: "2. OG links".
  // Die Etage selbst geht nicht mehr in die Einheit (ADR 0390, Durchsicht
  // Befund 4); ohne das hier ginge das Geschoss verloren.
  const lageOhneGeschoss = text(felder.einheit_bezeichnung?.wert);
  const geschossDerEtage = geschossAlsLage(text(felder.einheit_etage?.wert));
  if (felder.einheit_bezeichnung && lageOhneGeschoss !== null && geschossDerEtage !== null) {
    const zerlegt = zerlegeLage(lageOhneGeschoss, null);
    if (zerlegt !== null && zerlegt.geschoss === null) {
      felder.einheit_bezeichnung = { ...felder.einheit_bezeichnung, wert: `${geschossDerEtage} ${lageOhneGeschoss}` };
    }
  }
  // Seit ADR 0390 auch aus Kopf oder § 1 ("Wohnung Nr: 19"), am Text der
  // Seiten. Nennen Lage und Text zwei verschiedene, gilt keine: eine andere
  // Nummer heisst sicher eine andere Einheit, und eine falsche legte eine
  // Einheit doppelt an.
  //
  // Die Nummer traegt ihre Lesesicherheit (Durchsicht zu ADR 0390, Befund 3):
  // aus der Lage die der Lage, aus dem Text die ihrer Woerter. Nur eine klar
  // gelesene erkennt mit und wird an der Einheit abgelegt; eine Nummer aus
  // dem Text, die nicht klar gelesen ist, steht gar nicht da.
  const lagefeld = felder.einheit_bezeichnung;
  const vorDerLage = getrennt && lagefeld ? getrennt.nummer : null;
  const imText = wohnungsnummerImText(seiten);
  const textKlar = imText !== null && imText.verankert && imText.sicherheit !== null && imText.sicherheit >= SCHWELLE_KLAR;
  const widerspricht = vorDerLage !== null && imText !== null && nummernform(vorDerLage) !== nummernform(imText.nummer);
  if (!widerspricht && vorDerLage !== null && lagefeld) {
    felder.wohnungsnummer = {
      ...feld(vorDerLage, undefined, null), sicherheit: lagefeld.sicherheit, verankert: lagefeld.verankert, fundstelle: lagefeld.fundstelle,
    };
  } else if (!widerspricht && textKlar) {
    felder.wohnungsnummer = { ...feld(imText.nummer, undefined, null), sicherheit: imText.sicherheit, verankert: true };
  } else {
    felder.wohnungsnummer = feld(null, undefined, null);
  }
  // Die Lage stuetzt sich auf die sicher gelesene Nummer derselben Zeile, wo
  // ihre eigene Fundstelle sich nicht wiederfand (Issue #1317, Notiz 14,
  // Wohnung 005): dann steht hinter der Nummer dieselbe Lage, nur anders
  // geschrieben („2.OG re“ fuer „2. OG rechts“), und die Lage gilt als so
  // sicher gelesen wie die Nummer.
  if (lagefeld && lagefeld.wert !== null && !lagefeld.verankert && !widerspricht && textKlar && imText !== null) {
    const daneben = lageNebenDerNummer(seiten, imText.nummer);
    if (daneben !== null && dieselbeLageGelesen(daneben, String(lagefeld.wert))) {
      felder.einheit_bezeichnung = { ...lagefeld, verankert: true, sicherheit: imText.sicherheit };
    }
  }

  // Das ganze Haus vermietet (ADR 0507): die eine Einheit heisst wie im
  // Vertrag, sonst „Ganzes Haus“, klar, und nach der Lage wird nicht
  // gefragt. Die Angabe des Vermieters gilt vor der Lesung; `nein` laesst
  // die gelesene Lage stehen, wie sie oben geworden ist.
  const hausGelesen = ganzesHausGelesen(roh, seitentexteGelesen);
  const hausAngabe = ganzesHausAngabe(antworten);
  const hausGilt = ganzesHausGilt(hausGelesen, hausAngabe);
  const hausStelle = hausGelesen !== null ? stellen.mietgegenstand_haus ?? null : null;
  if (hausGilt) {
    const bisher = felder.einheit_bezeichnung;
    const { seite_offen: _offen, fundstelle_fehlt: _fehlt, ...ohne } = bisher ?? feld(null, undefined, null);
    void _offen; void _fehlt;
    felder.einheit_bezeichnung = {
      ...ohne, wert: nameDerEinheit(hausGelesen), sicherheit: null, verankert: true, fundstelle: hausStelle,
      // Aus der Angabe und nicht vom Blatt: wie eine Antwort (ADR 0351).
      ...(hausAngabe === true && hausGelesen === null ? { aus_antwort: { gelesen: bisher?.wert ?? null } } : {}),
    };
  }
  const ganzesHaus: Ganzeshausvorschlag = {
    gilt: hausGilt,
    gelesen: hausGelesen !== null,
    angabe: hausAngabe,
    bezeichnung: hausGelesen?.bezeichnung ?? null,
    ausschnitt: hausGelesen?.ausschnitt ?? null,
    fundstelle: hausStelle,
  };

  // Eine Personenzahl, die nur die Zahl der Mieter ist, ist gezaehlt und
  // nicht gelesen. Der Vermieter traegt sie selbst ein. Nur bei Lesungen, die
  // nach ihrer Fundstelle gefragt haben. ADR 0219.
  if (personenzahlGezaehlt(roh, geprueft.mieter)) {
    felder.personenzahl_bei_einzug = feld(null, undefined, null);
  }
  // Bis zum 2026-10-10 schlug der Code hier die Zahl der Mieter als
  // Personenzahl vor (ADR 0223, Punkt 7). Seit ADR 0338 fragt die Einrichtung
  // nicht nach der Personenzahl; die Zahl der Mieter ist der letzte Vorschlag
  // in der Frage der Abrechnung. Eine Zahl mit Fundstelle bleibt gelesen.

  // Ein Datum, das in seinem eigenen Ausschnitt nicht steht, wird nicht
  // berichtigt und nicht verworfen, sondern zur Pruefung vorgelegt.
  for (const [schema, name] of [['mietbeginn', 'beginn'], ['mietende', 'ende']] as const) {
    const befund = datumOhneStuetze(schema, text(felder[name]?.wert), roh[`${schema}_fundstelle`]);
    if (befund) befunde.push(befund);
  }

  // Die Waehrung. Eine Lesung von vor ADR 0219 kennt sie nicht und hat
  // Markbetraege womoeglich als Euro in Cent umgerechnet; der Vorschlag
  // bestimmt sie dann selbst und nimmt die Betraege zurueck. Eine neuere
  // Lesung hat das in der Gegenrechnung schon getan. Entschieden von Lasse
  // am 2026-09-29: eine Mark wird nie als Euro uebernommen.
  const rohVertrag = roh as Partial<RohMietvertrag>;
  const alteLesung = geprueft.waehrung === undefined;
  const waehrung = alteLesung ? waehrungDesVertrags(rohVertrag) : (geprueft.waehrung ?? null);
  if (alteLesung && waehrung === 'DM') {
    for (const name of MIETBETRAEGE) {
      if (felder[name]) felder[name] = { ...felder[name], wert: null, rechnerisch: null };
    }
    befunde = befunde.filter((b) => b.art === undefined || !BETRAGSBEFUNDE.has(b.art));
    if (!befunde.some((b) => b.art === 'vertrag_waehrung_dm')) befunde.push(markbefund());
  }
  // Die Kaution einer aelteren Lesung wird immer nachgesehen, nicht nur bei
  // einem Vertrag in Mark: sie steht oft als einzige Zahl in Mark, und die
  // Lesung nahm sie als Euro, sobald das Zeichen nur im Ausschnitt stand
  // (Issue #315, gemessen am 2026-09-29: "2100,00" zum Ausschnitt
  // "2.100,- DM"). Die Pruefungen, die mit dem Eurobetrag gerechnet haben,
  // fallen dann mit weg.
  const kaution = felder.kaution_cent;
  const mark = alteLesung ? markkaution(rohVertrag, waehrung === 'DM') : null;
  if (kaution && kaution.aus_dm_pfennig === null && mark !== null) {
    felder.kaution_cent = { ...kaution, wert: null, rechnerisch: mark.cent, aus_dm_pfennig: mark.pfennig };
    befunde = befunde.filter((b) => !(b.feld === 'kaution'
      && (b.art === 'vertrag_kaution_hoch' || b.art === 'vertrag_betrag_unlesbar')));
  }
  // Steht nur die Kaution in Mark und an der Miete gar keine Waehrung, kann
  // auch die Miete in Mark stehen. Sagen laesst sich das nicht; der Hinweis
  // bittet darum, nachzusehen. Fuer aeltere und neuere Lesungen gleich.
  const offen = markkautionOhneMietwaehrung(rohVertrag);
  if (offen && !befunde.some((b) => b.art === offen.art)) befunde.push(offen);
  felder.waehrung = feld(waehrung, verankerung.waehrung, null, stellen.waehrung);

  // In Mark bekommen Kaltmiete und Vorauszahlungen die Umrechnung als
  // Vorschlag am leeren Feld, wie die Kaution (ADR 0343). Das Feld bleibt
  // leer; uebernommen wird nur, was der Vermieter waehlt. Der Hinweis zur
  // Mark steht nur an der Kaltmiete: an jeder Vorauszahlung wiederholt,
  // haengte die Seite ihn an jeden anderen Satz des Feldes, und "Vertrag in
  // DM" sagt der Vorschlag am Feld schon selbst (Issue #1525, ADR 0455).
  const markvorschlag = waehrung === 'DM' ? markvorschlaege(rohVertrag) : {};
  // Dieselben Proben wie bei Euro, in Pfennig (ADR 0343 mit ADR 0281 und
  // 0344): was nicht im Text steht, was dieselbe Stelle zweimal belegt und
  // was die Gesamtmiete ist, bekommt keinen Vorschlag. Gemessen am
  // 2026-10-10: in zwei von drei Vertraegen in Mark lagen die Betraege in
  // verrutschten Zeilen, und die Summe stand als Vorauszahlung da.
  if (Object.keys(markvorschlag).length > 0) {
    const inPfennig = mietbetraegeDesVertrags(geprueft, rohVertrag, verankerung)
      .map((z) => ({ ...z, cent: z.wert === null ? null : zahlDesBetrags(z.wert) }));
    const gesamtPfennig = typeof roh.gesamtmiete === 'string' && roh.gesamtmiete.trim() !== ''
      ? zahlDesBetrags(roh.gesamtmiete) : null;
    const probe = bereinigeMietbetraege(inPfennig, { cent: gesamtPfennig, anker: verankerung.gesamtmiete }, seitentexte, 'DM');
    for (const feldname of probe.leer) delete markvorschlag[feldname];
    befunde.push(...probe.befunde);
  }
  for (const [name, schluessel] of [
    ['kaltmiete_cent', 'kaltmiete'],
    ['vorauszahlung_betriebskosten_cent', 'vorauszahlung_betriebskosten'],
    ['vorauszahlung_heizkosten_cent', 'vorauszahlung_heizkosten'],
  ] as const) {
    const m = markvorschlag[schluessel];
    if (!m || !felder[name] || (felder[name].wert !== null && felder[name].wert !== '')) continue;
    felder[name] = { ...felder[name], rechnerisch: m.cent, aus_dm_pfennig: m.pfennig };
  }

  // Netto zuzueglich Mehrwertsteuer (ADR 0341), auch fuer eine Lesung von
  // vor dieser Entscheidung: der Hinweis, und die Summenprobe unten rechnet
  // netto.
  const mwst = mehrwertsteuerVereinbart(rohVertrag, seitentexte);
  if (mwst && !befunde.some((b) => b.art === 'vertrag_mehrwertsteuer')) befunde.push(mehrwertsteuerbefund());

  // Ein Betrag, eine Zeile (Issue #653): was nirgends steht, was zweimal
  // dieselbe Stelle belegt und was die Summe anderer ist, wird nicht
  // vorbelegt. Ab hier rechnet der Vorschlag mit der bereinigten Fassung --
  // die Summenprobe, die Sachen und die gemeinsame Vorauszahlung. Bei Mark
  // gibt es keinen Betrag, der uebernommen wuerde.
  const bereinigt = waehrung === 'DM' ? null : bereinigeMietbetraege(
    mietbetraegeDesVertrags(geprueft, rohVertrag, verankerung),
    {
      cent: typeof roh.gesamtmiete === 'string' && roh.gesamtmiete.trim() !== '' ? zahlDesBetrags(roh.gesamtmiete) : null,
      anker: verankerung.gesamtmiete,
    },
    seitentexte,
  );
  const gepruefteFassung = bereinigt ? ohneLeere(geprueft, bereinigt) : geprueft;
  const rohFassung: Record<string, unknown> = bereinigt ? rohOhneLeere(roh, bereinigt) : roh;
  if (bereinigt) {
    for (const [name, schluessel] of FELD_ZUR_VERANKERUNG) {
      if (bereinigt.leer.has(schluessel) && felder[name]) {
        const vorher = felder[name].wert;
        felder[name] = {
          ...felder[name], wert: null, sicherheit: null, verankert: false, fundstelle: null,
          gelesen_vor_bereinigung: typeof vorher === 'number' ? vorher : null,
        };
      }
    }
    // Was die Gegenrechnung beim Lesen ueber die alten Betraege gesagt hat,
    // gilt nicht mehr; die Summenprobe unten rechnet neu.
    const geleert = bereinigt.leer;
    befunde = befunde.filter((b) => !(geleert.has(b.feld) && b.art !== undefined && BETRAGSBEFUNDE.has(b.art)));
    befunde.push(...bereinigt.befunde);

    // Ist eine der beiden Vorauszahlungen als Summe geleert, hat das Modell
    // die Zeilen dieses Blocks nachweislich falsch zugeordnet: die andere
    // bleibt stehen, gilt aber als nicht klar gelesen (ADR 0344, Punkt 4).
    // Gemessen am 2026-10-08: die Summe 940 als Betriebskosten, die echte
    // Vorauszahlung 160 als Heizkosten.
    const alsSumme = (f: string) => geleert.has(f) && bereinigt.befunde.some((b) => b.feld === f && b.art === 'vertrag_betrag_ist_summe');
    const summen = ['vorauszahlung_betriebskosten', 'vorauszahlung_heizkosten'].filter(alsSumme);
    if (summen.length === 1) {
      const andere = summen[0] === 'vorauszahlung_betriebskosten' ? 'vorauszahlung_heizkosten' : 'vorauszahlung_betriebskosten';
      const feldname = `${andere}_cent`;
      if (felder[feldname] && felder[feldname].wert !== null && !geleert.has(andere)) {
        felder[feldname] = { ...felder[feldname], verankert: false };
        // Wortlaut offen, Meldungsdurchsicht.
        befunde.push({
          feld: andere,
          gewicht: 'leicht',
          art: 'vertrag_vorauszahlung_zeile_unsicher',
          herkunft: HERKUNFT.vertrag_vorauszahlung_zeile_unsicher,
          text: 'Die Summe der Miete stand in einer Zeile der Vorauszahlung. In welcher Zeile dieser Betrag steht, '
            + 'ist deshalb nicht sicher. Sehen Sie auf dem Dokument nach.',
        });
      }
    }
  }

  // Kein gelesener Wert, sondern eine Auskunft ueber zwei andere — deshalb
  // ohne Verankerung und ohne Fundstelle, wie `mieter_anzahl`. Issue #215.
  // Bei einem Vertrag in Mark gibt es keinen Betrag, an dem sie stuende.
  // Seit ADR 0281 auch, wenn Betriebs- und Heizkosten derselbe Betrag an
  // derselben Stelle waren: er bleibt bei den Betriebskosten, gemeinsam.
  felder.vorauszahlung_gemeinsam = feld(
    waehrung !== 'DM' && (bereinigt?.gemeinsam || ziffern.gemeinsam || vorauszahlungInEinemBetrag(rohFassung, seitentexte)) ? 'ja' : 'nein',
    undefined, null,
  );

  // Derselbe Betrag aus derselben Stelle in zwei Feldern, gemessen an den
  // Seiten und nicht an der abgelegten Verankerung: die sagt nicht, ob sie den
  // Ausschnitt fand oder nur den Wert. Bei Mark gibt es keinen Betrag, der
  // uebernommen wuerde, und damit nichts zu klaeren.
  // Ein Paar, das `bereinigeMietbetraege` schon aufgeloest hat, steht dort mit
  // seinem eigenen Befund; hier bleibt, was nur am Ausschnitt zu sehen ist.
  if (waehrung !== 'DM') {
    // `rohFassung` traegt die geleerten Betraege nicht mehr, und ein Paar mit
    // eigenem Befund aus der Bereinigung kommt hier nicht noch einmal.
    const gemeldet = bereinigt?.gemeldet ?? new Set<string>();
    befunde.push(...doppelteBetraege(rohFassung, seitentexte).filter((b) => !gemeldet.has(b.feld)));
  }

  // Die Befristung, wie der Vertrag sie angekreuzt oder gestrichen hat.
  // `ende` bleibt, was es ist: bei `unbefristet` leer. Die Oberflaeche zeigt
  // daraus das Kaestchen "unbefristet" (ADR 0219).
  felder.befristung = feld(befristungAus(roh.befristung), verankerung.befristung, null, stellen.befristung);
  // Bei der Mietzeit entscheidet das Kaestchen der Texterkennung (ADR 0479,
  // Punkt 4). Widerspricht das Modell, gilt das Kaestchen, zur Pruefung.
  const kaestchen = befristungAmKaestchen(seitentexte);
  if (kaestchen !== null && felder.befristung.wert !== kaestchen) {
    const widerspricht = felder.befristung.wert !== null;
    felder.befristung = { ...felder.befristung, wert: kaestchen, verankert: !widerspricht, sicherheit: widerspricht ? felder.befristung.sicherheit : null };
    if (kaestchen === 'unbefristet' && felder.ende) {
      felder.ende = { ...felder.ende, wert: null, sicherheit: null, verankert: false, fundstelle: null };
      befunde = befunde.filter((b) => b.art !== 'vertrag_befristung_widerspruch' && b.feld !== 'mietende');
    }
    if (widerspricht) {
      // Wortlaut offen, Meldungsdurchsicht.
      befunde.push({
        feld: 'befristung', gewicht: 'leicht', art: 'vertrag_befristung_kaestchen',
        herkunft: HERKUNFT.vertrag_befristung_kaestchen,
        text: kaestchen === 'unbefristet'
          ? 'Angekreuzt ist „auf unbestimmte Zeit“, gelesen war befristet. Es gilt das Kreuz.'
          : 'Angekreuzt ist die befristete Mietzeit, gelesen war unbefristet. Es gilt das Kreuz.',
      });
    }
  }
  // „frühestens zum … kündbar“ ist nie ein Ende (Issue #1317, Lasse
  // 2026-10-22, ohne Hinweis): das Ende faellt weg, der Vertrag ist
  // unbefristet, und der Befund zum Widerspruch zwischen beiden mit.
  if (felder.ende && endeNurKuendbarkeit(text(felder.ende.wert), [text(roh.mietende_fundstelle), text(roh.befristung_fundstelle)], seitentexte)) {
    felder.ende = { ...felder.ende, wert: null, sicherheit: null, verankert: false, fundstelle: null };
    felder.befristung = { ...felder.befristung, wert: 'unbefristet' };
    befunde = befunde.filter((b) => b.art !== 'vertrag_befristung_widerspruch' && !(b.feld === 'mietende' && b.art === 'vertrag_datum_ohne_stuetze'));
  }

  // Die Anmerkung des Modells, wie bei Rechnung und Mietanpassung. Beim
  // Vertrag stand sie bis zum 2026-09-29 nur in der Lesung — "vermutlich ein
  // Tippfehler" beim Mietbeginn erreichte niemanden. Eine Rohrpost nach
  // ADR 0155, deshalb ohne Herkunft, und hier und nicht in der
  // Gegenrechnung: sie ist keine Probe und soll die Konfidenz nicht bewegen.
  const anmerkung = text(roh.anmerkung)?.trim() ?? '';
  if (anmerkung !== '' && !nurBeschriftung(anmerkung) && !befunde.some((b) => b.art === 'vertrag_modellanmerkung')) {
    befunde.push({
      feld: 'anmerkung',
      gewicht: 'leicht',
      art: 'vertrag_modellanmerkung',
      herkunft: null,
      text: `Das Modell merkt an: ${anmerkung}`,
    });
  }

  // Ein eigenes Schreiben in derselben Datei. Getrennt wird nichts; der
  // Hinweis sagt, ab welcher Seite. ADR 0219, Issue #460.
  const zweites = zweitesSchreiben(seiten);
  if (zweites) befunde.push(hinweisAufZweitesSchreiben(zweites, 'mietvertrag'));

  // Die Summenprobe neu, ohne Einmalzahlungen und mit den Antworten des
  // Vermieters (ADR 0257). Bei Mark nur der Riegel: es gibt keinen Betrag,
  // der zaehlte, und die Befunde der Summe sind oben schon weggenommen oder
  // nie entstanden.
  //
  // Nur bei einem Vertrag mit mitvermieteten Zeilen: ohne sie aendert ADR 0257
  // an der Summenprobe nichts, und die abgelegte gilt, wie sie ist.
  //
  // Und immer, wenn die Bereinigung etwas geleert hat: dann stimmt die beim
  // Lesen abgelegte Summenprobe nicht mehr (Issue #653).
  const ausgenommen = new Set<string>();
  // Die Gesamtmiete, mit der die Probe rechnet, und die Sachen, die sie
  // zaehlt, fuer die Maske (#1649). Ohne neue Probe die gelesene Gesamtmiete,
  // wie in der Gegenrechnung beim Lesen; Sachen gibt es dann keine.
  let gesamtmieteDerProbe = waehrung === 'DM' ? null
    : typeof roh.gesamtmiete === 'string' && roh.gesamtmiete.trim() !== '' ? zahlDesBetrags(roh.gesamtmiete) : null;
  let gezaehltDerProbe: { schluessel: string; cent: number }[] = [];
  const bereinigtGeaendert = bereinigt !== null && (bereinigt.leer.size > 0 || bereinigt.befunde.length > 0);
  // Zwei Gesamtmieten an einer Stelle, gedruckt und daneben berichtigt (ADR 0427).
  const gesamtZurWahl = waehrung === 'DM' ? [] : betraegeAnDerStelle(rohVertrag.gesamtmiete_fundstelle, seitentexte);
  if (mietsachenDesVertrags(geprueft).length > 0 || bereinigtGeaendert || mwst || gesamtZurWahl.length > 0 || ziffern.befunde.length > 0) {
    const mitSumme = waehrung !== 'DM';
    const summe = summeMitAntworten(
      gepruefteFassung, rohFassung as Partial<RohMietvertrag>, antworten, mitSumme, mwst, bereinigt?.kaltmieteWarGesamtmiete === true,
      gesamtZurWahl,
    );
    const ersetzt = (b: Befund) => b.art !== undefined
      && (mitSumme ? SUMMENBEFUNDE.has(b.art) : b.art === 'vertrag_einmalzahlung');
    befunde = [...befunde.filter((b) => !ersetzt(b)), ...summe.befunde];
    for (const s of summe.ausgenommen) ausgenommen.add(s);
    if (mitSumme) {
      gesamtmieteDerProbe = summe.gesamtmieteCent;
      gezaehltDerProbe = summe.gezaehlt;
      felder.kaltmiete_cent.rechnerisch = summe.kaltmieteRechnerischCent;
      // Gefragt wird mit dem Vorschlag, nicht nur gezeigt (Issue #1239).
      const gelesen = felder.kaltmiete_cent.gelesen_vor_bereinigung;
      if (bereinigt?.kaltmieteWarGesamtmiete === true && summe.kaltmieteRechnerischCent !== null && typeof gelesen === 'number') {
        felder.kaltmiete_cent.statt_gesamtmiete = gelesen;
      }
      if (felder.sonstige_miete_cent) felder.sonstige_miete_cent = { ...felder.sonstige_miete_cent, wert: summe.sonstigeMieteCent };
      if (felder.sonstige_miete_bezeichnung) {
        felder.sonstige_miete_bezeichnung = { ...felder.sonstige_miete_bezeichnung, wert: summe.sonstigeMieteBezeichnung };
      }
    }
  }

  // Zwei Betraege an der Stelle eines Betrags, etwa ein gestrichener und ein
  // neuer (ADR 0427): vorbelegt wird keiner, gefragt wird mit beiden. Was der
  // Befund zur Hoehe der Kaution sagt, gilt dann fuer keinen der beiden.
  if (waehrung !== 'DM') {
    for (const [name, schluessel, wovon] of ZWEI_BETRAEGE_AN) {
      const f = felder[name];
      if (!f || f.wert === null || f.wert === '') continue;
      const zurWahl = betraegeAnDerStelle(rohVertrag[`${schluessel}_fundstelle` as keyof RohMietvertrag], seitentexte);
      if (zurWahl.length < 2) continue;
      // Ist der andere die Summe aller Mietbetraege, steht dort die gedruckte
      // Gesamtmiete, keine Berichtigung (ADR 0479, Punkt 6).
      if (typeof f.wert === 'number' && andererIstDieSumme(zurWahl, f.wert, summeDerMiete(felder, gepruefteFassung, ausgenommen))) continue;
      felder[name] = { ...f, wert: null, rechnerisch: null, betraege_zur_wahl: zurWahl };
      befunde = befunde.filter((b) => !(b.feld === schluessel && b.art === 'vertrag_kaution_hoch'));
      befunde.push(zweiBetraegeBefund(schluessel, wovon, zurWahl));
    }
  }

  // Die mitvermieteten Sachen, je mit ihrer eigenen Stelle (Issue #96). Bei
  // einer aelteren Lesung in Mark bleiben die Betraege leer wie die anderen
  // Mietbetraege darueber. Eine Einmalzahlung steht nicht darunter, auch nicht
  // vorgeschlagen (ADR 0257); ihr Hinweis nennt sie.
  //
  // Seit ADR 0339 nur, was eigenes Geld kostet: eine Sache mit 0 EUR ist keine
  // (eine gedruckte Zeile "Einbaukueche/Moeblierung 0,00" ist kein Beleg), und
  // die Abstellplaetze ohne Preis, die das Modell liest (`ohne_preis.N`), werden
  // nicht mehr vorgeschlagen -- 42 von 55 waren am 2026-10-08 falsch. Was ohne
  // Betrag zur Wohnung gehoert, steht unten als Vermerk.
  //
  // Ohne Betrag auch nicht (Nachpruefung #909, 2026-10-15): bis dahin hiess
  // die Probe `betragCent !== 0`, und eine Sache, zu der das Modell gar keinen
  // Betrag las, ging als Sache durch -- eine Einbaukueche "(siehe Anm.)" ohne
  // Preis. Eigenes Geld ist ein Betrag ueber 0, in einem Vertrag in Mark der
  // Vorschlag zur Umrechnung, und ein Betrag, der dasteht, aber nicht lesbar
  // war: dessen Befund braucht seine Zeile.
  const mitEigenemGeld = (s: GepruefteMietsache) =>
    (s.betragCent !== null && s.betragCent > 0) || markvorschlag[s.schluessel] !== undefined
    || befunde.some((b) => b.feld === s.schluessel && b.art === 'vertrag_betrag_unlesbar');
  const allesachen = mietsachenDesVertrags(gepruefteFassung).filter((s) => !ausgenommen.has(s.schluessel));
  // Ein sichtbar leeres Kaestchen schlaegt den Betrag daneben (ADR 0401): die
  // Sache wird nicht vorgeschlagen, ein leichter Befund sagt es, und der
  // Betrag wandert nicht auf eine andere Zeile (Punkt 3). Im Fall aus #1145
  // war die Miete der Wohnung um eine Zeile zur Garage verrutscht.
  const leere = ausdruecklichLeereSachen(seitentexte);
  const mitGeld = allesachen.filter((s) => !s.schluessel.startsWith('ohne_preis.') && mitEigenemGeld(s));
  const leerGelassen = new Set(mitGeld.filter((s) => leerAmBlatt(s, leere)).map((s) => s.schluessel));
  for (const s of mitGeld.filter((x) => leerGelassen.has(x.schluessel))) {
    const dm = markvorschlag[s.schluessel];
    const betrag = dm ? `${centZuEuro(dm.pfennig)} DM` : s.betragCent !== null ? `${centZuEuro(s.betragCent)} €` : null;
    befunde.push({
      feld: s.schluessel, gewicht: 'leicht', art: 'vertrag_mietsache_kaestchen_leer',
      herkunft: HERKUNFT.vertrag_mietsache_kaestchen_leer,
      text: satzZu('mietsache_kaestchen_leer', { sache: leerAmBlatt(s, leere)?.wort ?? s.bezeichnung, betrag }),
    });
  }
  const alsVorschlag = (s: GepruefteMietsache): Vorschlagsmietsache => {
      const anker = verankerung[s.schluessel];
      // "Nr. 4" ist eine Nummer, keine Bezeichnung (#927, #1150). Bei
      // `sonstiges` ist die Bezeichnung der Wortlaut und bleibt ganz.
      const getrennt = s.art_code === 'sonstiges' ? { bezeichnung: s.bezeichnung, nummer: null } : nummerAusBezeichnung(s.bezeichnung);
      return {
        art_code: s.art_code,
        bezeichnung: getrennt.bezeichnung,
        nummer: getrennt.nummer,
        betrag_cent: alteLesung && waehrung === 'DM' ? null : s.betragCent,
        // Der Vorschlag zur Mark, wie an den festen Zeilen (ADR 0343).
        ...(markvorschlag[s.schluessel]
          ? { rechnerisch: markvorschlag[s.schluessel].cent, aus_dm_pfennig: markvorschlag[s.schluessel].pfennig }
          : {}),
        sicherheit: anker?.minimum ?? null,
        verankert: anker?.gefunden ?? false,
        fundstelle: stellen[s.schluessel] ?? null,
      };
    };
  const mietsachen = mitGeld.filter((s) => !leerGelassen.has(s.schluessel)).map(alsVorschlag);
  const mietsachenLeer = mitGeld.filter((s) => leerGelassen.has(s.schluessel)).map(alsVorschlag);
  befunde = befunde.filter((b) => b.art !== 'vertrag_mitvermietet_strich');

  const vermerke = vermerkeDesVertrags(seitentexte, mietsachen, allesachen, roh);

  // Ein angekreuztes „Eigentumswohnung“ (ADR 0479, Punkt 5): ein neues Haus
  // aus diesem Vertrag entsteht als Eigentuemergemeinschaft.
  felder.eigentumswohnung = feld(eigentumswohnungAngekreuzt(seitentexte) ? 'ja' : null, undefined, null);

  // Ob die Einheit an der Zentralheizung haengt und ihr Warmwasser zentral
  // kommt, nur als Nein und nur aus starken Mustern (ADR 0487, Punkt 2).
  // Ein Vorschlag zum Pruefen, nie klar gelesen (Regel 9): die Probe liest
  // Text, und ein Vordruck nennt Heizungsarten, die es nicht gibt. Daher eine
  // Sicherheit von 0 ohne Verankerung, also „prüfen“. Mit einer gelesenen
  // Vorauszahlung Heizkosten ueber 0 € schweigt sie.
  const hkGelesen = felder.vorauszahlung_heizkosten_cent?.wert;
  const heizung = heizungImVertrag(seiten, { heizkostenVorauszahlungCent: typeof hkGelesen === 'number' ? hkGelesen : null });
  for (const [name, wert, stelle] of [
    ['an_zentralheizung', heizung.an_zentralheizung, heizung.stelle_heizung],
    ['warmwasser_zentral', heizung.warmwasser_zentral, heizung.stelle_warmwasser],
  ] as const) {
    felder[name] = { ...feld(wert, undefined, null), ...(stelle ? { sicherheit: 0, verankert: false, textstelle: stelle } : {}) };
  }

  // Gesucht wird die Gesamtmiete schon immer (FELDTABELLEN.mietvertrag); bis
  // #1525 ging ihr Rahmen hier verloren, weil sie kein Feld der Maske ist.
  //
  // Fuer die Probe in der Maske (#1649): was die Probe am Server mitzaehlt,
  // aber nicht unter den Sachen steht, die die Maske zeigt.
  const imFormular = new Set(mitGeld.filter((s) => !leerGelassen.has(s.schluessel)).map((s) => s.schluessel));
  const stelleInLeer = new Map(mitGeld.filter((s) => leerGelassen.has(s.schluessel)).map((s, i) => [s.schluessel, i]));
  const pruefwerte = {
    gesamtmiete: {
      fundstelle: stellen.gesamtmiete ?? null,
      cent: gesamtmieteDerProbe,
      betraege_zur_wahl: gesamtmieteDerProbe === null ? [] : [...gesamtZurWahl],
    },
    mehrwertsteuer: mwst,
    weitere_sachen: gesamtmieteDerProbe === null ? []
      : gezaehltDerProbe.filter((z) => !imFormular.has(z.schluessel) && z.cent !== 0)
        .map((z) => ({ cent: z.cent, leer: stelleInLeer.get(z.schluessel) ?? null })),
  };
  return { felder, mieter: liste, mietsachen, vermerke, befunde, konfidenz: geprueft.konfidenz, mietsachenLeer, pruefwerte, ganzesHaus };
}

/** Die Mietbetraege, die eine einzelne Ziffer sein koennen: Schluessel der Lesung, Feld der Pruefung, Name im Satz. */
const ZIFFER_FELDER = [
  ['kaltmiete', 'kaltmieteCent', 'der Kaltmiete'],
  ['vorauszahlung_betriebskosten', 'vorauszahlungBetriebskostenCent', 'der Vorauszahlung für die Betriebskosten'],
  ['vorauszahlung_heizkosten', 'vorauszahlungHeizkostenCent', 'der Vorauszahlung für die Heizkosten'],
] as const;

/**
 * Die Lesung ohne Mietbetraege, die nur eine einzelne Ziffer sind (ADR 0479,
 * Punkt 3), mit einem Hinweis je Betrag. `gemeinsam`: die Ziffer stand bei den
 * Heizkosten und bei den Betriebskosten steht ein Betrag -- so liest sich die
 * Klammer ueber beide Zeilen. Rein.
 */
function ohneZiffern(
  geprueft: GepruefterMietvertrag, roh: Record<string, unknown>,
): { geprueft: GepruefterMietvertrag; roh: Record<string, unknown>; befunde: Befund[]; gemeinsam: boolean } {
  const weg = ZIFFER_FELDER.filter(([k]) => einzelneZiffer(roh[k], roh[`${k}_fundstelle`]));
  if (weg.length === 0) return { geprueft, roh, befunde: [], gemeinsam: false };
  const g: GepruefterMietvertrag = {
    ...geprueft, befunde: geprueft.befunde.filter((b) => !weg.some(([k]) => b.feld === k)),
  };
  const r: Record<string, unknown> = { ...roh };
  const befunde: Befund[] = [];
  for (const [k, c, name] of weg) {
    (g as unknown as Record<string, unknown>)[c] = null;
    // Wortlaut offen, Meldungsdurchsicht.
    befunde.push({
      feld: k, gewicht: 'leicht', art: 'vertrag_betrag_ziffer', herkunft: HERKUNFT.vertrag_betrag_ziffer,
      text: `Bei ${name} steht nur „${String(roh[k]).trim()}“, vermutlich ein Zeichen im Dokument wie eine Klammer. `
        + 'Der Betrag ist nicht vorbelegt.',
    });
    r[k] = null;
    r[`${k}_fundstelle`] = null;
  }
  const bk = r.vorauszahlung_betriebskosten;
  const gemeinsam = weg.length === 1 && weg[0][0] === 'vorauszahlung_heizkosten' && typeof bk === 'string' && bk.trim() !== '';
  return { geprueft: g, roh: r, befunde, gemeinsam };
}

/**
 * Die Summe aller Mietbetraege, wie sie am Vorschlag stehen: Kaltmiete,
 * Vorauszahlungen und die Sachen mit eigenem Geld. Null ohne Kaltmiete. Nur
 * zum Vergleich mit einem Betrag des Blattes (ADR 0479, Punkt 6).
 */
function summeDerMiete(
  felder: Readonly<Record<string, Vertragsfeld>>, geprueft: GepruefterMietvertrag, ausgenommen: ReadonlySet<string>,
): number | null {
  const zahl = (name: string) => (typeof felder[name]?.wert === 'number' ? (felder[name].wert as number) : 0);
  if (typeof felder.kaltmiete_cent?.wert !== 'number') return null;
  const sachen = mietsachenDesVertrags(geprueft)
    .filter((s) => !ausgenommen.has(s.schluessel) && s.betragCent !== null && s.betragCent > 0)
    .reduce((summe, s) => summe + (s.betragCent as number), 0);
  return zahl('kaltmiete_cent') + zahl('vorauszahlung_betriebskosten_cent') + zahl('vorauszahlung_heizkosten_cent') + sachen;
}

/**
 * Die leere Stelle des Blattes, die eine gelesene Sache trifft, oder null.
 * Rein. ADR 0401: dieselbe Art, bei `sonstiges` dazu derselbe Wortlaut in der
 * Bezeichnung ("Einstellplatz"), weil `sonstiges` vieles heisst.
 */
export function leerAmBlatt(
  s: Pick<GepruefteMietsache, 'art_code' | 'bezeichnung'>,
  leere: readonly LeereSache[],
): LeereSache | null {
  const bezeichnung = (s.bezeichnung ?? '').toLowerCase();
  return leere.find((l) => l.art === s.art_code
    && (s.art_code !== 'sonstiges' || (bezeichnung !== '' && bezeichnung.includes(l.wort.toLowerCase())))) ?? null;
}

// Die Regel, welche Vermerke eine Sache mit Betrag verbraucht, steht seit
// #1370 in lib/vermerkverbrauch.ts: das Speichern im Schritt Mieter braucht
// sie auch.
export { vermerkeOhneSachen } from '../vermerkverbrauch.ts';

/** Ein Text zum Vergleichen: klein, Leerraum und Tabellenstriche zusammengezogen. */
function zumVergleich(s: string): string {
  return s.toLowerCase().replace(/[\s|*]+/g, ' ').trim();
}

/** Was als Wohnungszubehoer im Freitext steht und keine Marke traegt. */
const ZUBEHOER: ReadonlySet<string> = new Set(['einbaukueche', 'moeblierung']);

/**
 * Was ohne eigenen Betrag zur Wohnung gehoert. Rein. ADR 0339.
 *
 * 1. Jede Sache, vor deren Wort im Text der Erkennung eine Marke steht
 *    (`markierteSachen`), ausser ihre Art ist schon eine Sache mit Betrag.
 * 2. Das Wohnungszubehoer aus dem Fragebogen (`wohnungszubehoer`), wenn sein
 *    Wortlaut oder seine Fundstelle woertlich im Text steht.
 * 3. Bei einer Lesung von davor: eine Einbaukueche oder Moeblierung, die das
 *    Modell mit 0 EUR oder ohne Betrag gelesen hat und deren Bezeichnung
 *    woertlich im Text steht ("neu eingebaute Kueche (Kuechenmoebel, ...)").
 *
 * Je Art ein Vermerk; bei `sonstiges` je Wortlaut.
 */
export function vermerkeDesVertrags(
  seitentexte: readonly string[],
  mietsachen: readonly Vorschlagsmietsache[],
  allesachen: readonly GepruefteMietsache[],
  roh: Record<string, unknown>,
): Vorschlagsvermerk[] {
  const angelegt = new Set(mietsachen.map((s) => s.art_code));
  const vermerke: Vorschlagsvermerk[] = [];
  const schon = new Set<string>();
  const dazu = (v: Vorschlagsvermerk) => {
    const schluessel = v.art_code === 'sonstiges' ? `sonstiges|${(v.bezeichnung ?? '').toLowerCase()}` : v.art_code;
    if (schon.has(schluessel) || (v.art_code !== 'sonstiges' && angelegt.has(v.art_code))) return;
    schon.add(schluessel);
    vermerke.push(v);
  };

  for (const m of markierteSachen(seitentexte)) {
    dazu({
      art_code: m.art,
      bezeichnung: m.art === 'sonstiges' ? m.wort : null,
      anzahl: m.anzahl,
      nummer: m.nummer,
      herkunft: 'marke',
      zeile: m.zeile,
    });
  }

  const text = zumVergleich(seitentexte.join('\n'));
  const steht = (s: unknown): s is string => typeof s === 'string' && s.trim() !== '' && text.includes(zumVergleich(s));
  const zubehoer = Array.isArray(roh.wohnungszubehoer) ? (roh.wohnungszubehoer as Record<string, unknown>[]) : [];
  for (const z of zubehoer) {
    const wortlaut = typeof z?.wortlaut === 'string' ? z.wortlaut.trim() : '';
    if (wortlaut === '') continue;
    // Die Fundstelle steht auf dem Blatt und traegt den Wortlaut; ohne sie nur
    // ein Wortlaut aus mehreren Woertern, der woertlich dasteht. "Kueche"
    // allein steht in fast jedem Vertrag (Durchsicht vom 2026-10-11).
    const mitFundstelle = steht(z.fundstelle) && zumVergleich(z.fundstelle).includes(zumVergleich(wortlaut));
    const mehrereWoerter = wortlaut.split(/\s+/).length >= 2 && steht(wortlaut);
    if (!mitFundstelle && !mehrereWoerter) continue;
    const art = typeof z.art === 'string' && ZUBEHOER.has(z.art) ? z.art : 'sonstiges';
    dazu({
      art_code: art, bezeichnung: wortlaut.slice(0, 120), anzahl: null, nummer: null, herkunft: 'zubehoer',
      zeile: (steht(z.fundstelle) ? z.fundstelle : wortlaut).slice(0, 160),
    });
  }

  for (const s of allesachen) {
    if ((s.betragCent !== 0 && s.betragCent !== null) || !ZUBEHOER.has(s.art_code) || !steht(s.bezeichnung)) continue;
    dazu({
      art_code: s.art_code, bezeichnung: (s.bezeichnung as string).slice(0, 120), anzahl: null, nummer: null,
      herkunft: 'zubehoer', zeile: (s.bezeichnung as string).slice(0, 160),
    });
  }

  return vermerke;
}

/**
 * Die mitvermieteten Sachen einer abgelegten Gegenrechnung, in beiden Formen.
 *
 * Seit Issue #96 traegt sie die Liste `mietsachen`. Eine Gegenrechnung von
 * davor kennt nur `sonstigeMieteCent` und `sonstigeMieteBezeichnung`; daraus
 * wird eine Sache der Art `sonstiges` unter dem Schluessel `sonstige_miete`,
 * wie ihre Verankerung ihn fuehrt. Gelesen wird nichts neu (Entscheidung von
 * Lasse vom 2026-09-30).
 */
export function mietsachenDesVertrags(
  geprueft: Pick<GepruefterMietvertrag, 'mietsachen' | 'sonstigeMieteCent' | 'sonstigeMieteBezeichnung'>,
): GepruefteMietsache[] {
  if (Array.isArray(geprueft.mietsachen)) return geprueft.mietsachen;
  if (geprueft.sonstigeMieteCent === null || geprueft.sonstigeMieteCent === undefined) return [];
  return [{
    art_code: 'sonstiges',
    bezeichnung: geprueft.sonstigeMieteBezeichnung ?? null,
    betragCent: geprueft.sonstigeMieteCent,
    schluessel: 'sonstige_miete',
  }];
}

/** Die Namen aus den Profildaten, wie der Vergleich sie braucht. */
function vermieterprofilAus(
  profil: Pick<Profil, 'anzeigename' | 'vorname' | 'nachname' | 'gesellschaft'> | null,
): Vermieterprofil | null {
  return profil === null ? null : {
    anzeigename: profil.anzeigename,
    gesellschaft_name: profil.gesellschaft?.name ?? null,
    vorname: profil.vorname,
    nachname: profil.nachname,
  };
}

/**
 * Die Gegenprobe Vermieter gegen Profil, als leichter Hinweis. ADR 0223,
 * Issue #468.
 *
 * Nennt der Vertrag keine Partei, die das Profil kennt, sagt der Hinweis das
 * und fragt, wer das ist. Er behauptet nichts darueber, was aus dem Vertrag
 * nach einem Verkauf wird; das ist eine Rechtsfrage und im Projekt
 * ungeprueft. Am 2026-09-29 hielt Lasse den Vertrag eines Voreigentuemers fuer
 * erledigt und entfernte ihn, obwohl das Mietverhaeltnis lief.
 *
 * Seit ADR 0389 aus dem Abgleich (`namensabgleichAus`): verglichen wird der
 * Vermieter ohne Vertreter und ohne einen Mieter des Vertrags, und der
 * Hinweis steht auch da, wenn die Liste bekannter Namen den Namen kennt --
 * dann mit deren Rolle als Antwort (`mitNamensrolle`), wie eine Antwort am
 * Dokument (ADR 0256, Punkt 4). Kein Befund, wenn der Name passt oder nichts
 * zu vergleichen ist.
 */
export function vermieterbefund(abgleich: Namensabgleich): Befund | null {
  const { ergebnis, gelesen, profilname } = abgleich;
  if ((ergebnis !== 'unterschied' && ergebnis !== 'bekannt') || gelesen === null || profilname === null) return null;
  return {
    feld: 'vermieter',
    gewicht: 'leicht',
    art: 'vertrag_anderer_vermieter',
    herkunft: 'nur_auffaellig',
    // Der Widerspruch ist dieser gelesene Name. Steht nach einem neuen Lesen
    // ein anderer da, ist es eine neue Frage (ADR 0256).
    bezug: gelesen.toLowerCase().replace(/\s+/g, ' '),
    text: `Dieser Vertrag nennt als Vermieter „${gelesen}“, Ihr Profil „${profilname}“. `
      + 'Das kann ein früherer Eigentümer sein. Wohnt der Mieter noch dort? '
      + 'Ist er ausgezogen, nutzen Sie ‚Mieter ausgezogen‘.',
  };
}

/**
 * Der Hinweis zum Vermieter ohne Liste und ohne Dokumentangaben: der Abgleich
 * gegen das Profil allein. `sicherheit` ist die des Vermieterfeldes: unter
 * `SCHWELLE_KLAR` macht ein abweichendes Wort den Vermieter nicht fremd,
 * solange der Familienname des Profils dasteht (lib/beleg/personen.ts).
 * Welche Schwelle gilt, entscheidet hier der Server.
 */
export function vermieterhinweis(
  gelesen: string | number | null | undefined,
  profil: Pick<Profil, 'anzeigename' | 'vorname' | 'nachname' | 'gesellschaft'> | null,
  sicherheit: number | null = null,
): Befund | null {
  if (!profil) return null;
  return vermieterbefund(namensabgleichAus({
    wortlaut: gelesen,
    profil: vermieterprofilAus(profil),
    namen: [],
    lesung: { sicherheit, schwelle: SCHWELLE_KLAR },
    dokument: { datei: null, mieter: [], anschrift: null, lage: null },
  }).abgleich);
}

/**
 * Der Hausvorschlag aus lib/anschrift.ts, wie er an die Oberflaeche geht
 * (`objekt_vorschlag`). Null bleibt null.
 */
export function objektvorschlagAus(haus: Hausvorschlag | null): Objektvorschlag | null {
  if (!haus) return null;
  return {
    objekt_id: haus.objekt_id,
    // Nur eine Postleitzahl, die uebereinstimmt, steht im Grund. Ohne sie
    // haben Strasse und Hausnummer entschieden, mit oder ohne Ort; der Satz
    // daneben sagt, was bestaetigt hat und was abweicht (ADR 0228).
    grund: haus.plz_ort.plz === 'passt' ? 'strasse_hausnummer_und_plz' : 'strasse_und_hausnummer',
    ungefaehr: haus.ungefaehr,
    satz: haus.satz,
    // Seit ADR 0223 auch fuer die Maschine: der Ort, wenn er abweicht -- zuerst
    // der Ort mit Stadtteil --, seit ADR 0228 ebenso die Postleitzahl. Sie
    // setzen `ungefaehr` nicht mehr: das Feld meint nur die Strasse, und die
    // Oberflaeche sagt dazu "Die Straße ist nur fast gleich". Der Ort und die
    // Postleitzahl stehen hier und im Satz.
    ort_abweichend: haus.ort_abweichend ?? null,
    plz_abweichend: haus.plz_abweichend ?? null,
  };
}

// --- Gezielte Rueckfragen, ADR 0297 -------------------------------------------------

/**
 * Eine Antwort zur Probe, fuer `vertragsvorschlag`. `nach` bekommt den Stand
 * vor der Antwort (null, wenn nicht gefragt wird) und die gespeicherten
 * Antworten und gibt die Antworten danach zurueck, oder null; dann setzt der
 * Vorschlag `stand` auf den Stand mit ihnen. Issue #934, Punkt 8.
 */
export type Antwortprobe = {
  nach: (vorher: Rueckfragestand | null, bisher: Hinweisantworten) => Hinweisantworten | null;
  stand?: Rueckfragestand | null;
};

/** Was `vertragsrueckfragen` liefert. */
export type Vertragsrueckfragen = {
  stand: Rueckfragestand;
  /** Was zum Objekt geklaert ist. */
  klaerung: Hausklaerung;
  /**
   * Die Einheit im Objekt, das nach den Antworten gilt, gesucht mit den
   * beantworteten Werten, oder null. Ohne Antwort die aus `zuordnung`.
   */
  einheit: Einheitsvorschlag | null;
  /**
   * Dieselbe Einheit in der Form aus ADR 0294 (Issue #740), im selben Objekt
   * und mit denselben Werten gesucht. Null, solange kein Objekt feststeht
   * oder es nach der Antwort "neu" ist.
   */
  einheit_erkennung: Wohnungserkennung | null;
  /** Ob eine Antwort die Einheit bestimmt hat: eine zum Objekt oder ein beantworteter Wert. */
  beantwortet: boolean;
  /**
   * Die Erhoehungen, auf deren Frage mit Ja geantwortet ist, so wie die
   * Uebernahme sie tragen muss (Issue #752). Leer ohne.
   */
  erhoehungen: Erhoehungsbestaetigung[];
  /**
   * Die beantworteten Werte je Feld (`vertragswerteNachAntworten`), auch
   * wenn danach die Pruefseite kommt: dort sind sie Vorbelegung (ADR 0351).
   */
  werte: Map<string, string>;
  /**
   * Das Objekt, noch einmal gesucht mit der Anschrift aus den Antworten, wenn
   * Strasse oder Hausnummer unsicher gelesen und beantwortet sind (Durchsicht
   * zu ADR 0390, Befund 2). Es gilt dann statt `zuordnung.objekt` und
   * `zuordnung.erkennung`. Sonst fehlend.
   */
  nach_anschrift?: { haus: Hausvorschlag | null; erkennung: Hauserkennung };
};

/**
 * Die Felder des Vorschlags, wie sie nach den Rueckfragen gelten: jeder
 * beantwortete Wert als klar gelesen, mit dem Wert der Antwort. Rein. Nur fuer
 * die Pruefung ohne Blick; der Feldabgleich vergleicht weiter mit der Lesung
 * (ADR 0173), damit der Lesefehler messbar bleibt.
 */
export function felderNachAntworten(
  felder: Readonly<Record<string, Vertragsfeld>>,
  stand: Pick<Rueckfragestand, 'rueckfragen'> | Map<string, string>,
): Record<string, Vertragsfeld> {
  const aus: Record<string, Vertragsfeld> = { ...felder };
  const werte = stand instanceof Map ? stand : beantworteteWerte(stand);
  for (const [feld, wert] of werte) {
    // Eine Person (`mieter.2`, ADR 0345) ist kein Feld des Vorschlags; ihre
    // Antwort prueft `bestandsmaengel` an der Anfrage.
    if (/^mieter\.\d+$/.test(feld)) continue;
    const bisher = felder[feld];
    // `keines`: kein Wert, klar so beantwortet (ADR 0345).
    // Ein Betrag bleibt eine Zahl in Cent, wie gelesen (die Kaltmiete, #1239).
    const alsWert = wert === '' ? null : feld.endsWith('_cent') && /^\d{1,12}$/.test(wert) ? Number(wert) : wert;
    aus[feld] = {
      ...(bisher ?? {}), wert: alsWert, sicherheit: null, verankert: true, fundstelle: null, fundstelle_fehlt: undefined,
      aus_antwort: { gelesen: bisher?.wert ?? null },
    } as Vertragsfeld;
  }
  // Das Stockwerk folgt der Antwort zur Lage, nie einem gelesenen Wert, dem
  // sie widerspricht (ADR 0351, Punkt 6): „1 Geschoss“ beantwortet, „21.
  // Obergeschoss“ gelesen, so am 2026-10-08 (#912). Seit dem 2026-10-16 steht
  // dann das Geschoss der Antwort da („1. Obergeschoss“, Sollwert aus #912),
  // und nur, wo sich keines ableiten laesst, bleibt es leer (#1150). Ein
  // Widerspruch ist es nur, wenn die gelesene Etage mit keiner Zaehlweise
  // passt: „1. Geschoss“ und „Erdgeschoss“ passen, wenn das Erdgeschoss
  // mitzaehlt, und dann bleibt die gelesene stehen (Durchsicht, Befund 3).
  const lage = werte.get('einheit_bezeichnung');
  const etage = felder.einheit_etage?.wert;
  if (lage !== undefined && typeof etage === 'string' && etage.trim() !== '') {
    const ausLage = geschossRang(lage, null);
    const gelesen = geschossRang(null, etage);
    if (ausLage !== null && gelesen !== null && ausLage !== gelesen && etagePasstZurLage(lage, etage) !== true) {
      aus.einheit_etage = {
        ...felder.einheit_etage!, wert: etageDerLage(lage), sicherheit: null, verankert: true, fundstelle: null, fundstelle_fehlt: undefined,
        aus_antwort: { gelesen: etage },
      };
    }
  }
  return aus;
}

/**
 * Ob die Einheit eines Vertrags den Weg ohne Pruefseite anhaelt. Rein.
 * Issue #740, ADR 0294 Punkt 6 (ADR 0206): ohne Blick wird eine Einheit nur
 * neu angelegt, wenn es keinen Kandidaten gibt: das Objekt hat noch keine,
 * oder jede widerspricht eindeutig (Lasse, 2026-10-07). Ist die Erkennung nicht sicher und nennt sie einen Kandidaten
 * oder mehrere, entscheidet der Vermieter auf der Pruefseite. Bis dahin legte
 * der Vertrag ohne Blick bei anderer Bezeichnung still eine zweite an.
 */
export function einheitHaeltAn(e: Wohnungserkennung | null | undefined): boolean {
  if (!e || e.antwort === 'sicher') return false;
  return e.kandidat !== null || e.kandidaten.length > 0;
}

/**
 * Die Rueckfragen zu einem gelesenen Mietvertrag, aus dem, was der Vorschlag
 * und die Uebernahme ohnehin geladen haben. ADR 0297.
 *
 * Steht das Objekt nach einer Antwort fest, wird die Einheit in ihm gesucht
 * (`wohnungImObjekt`), und nach ihr richtet sich, ob nach der Bezeichnung
 * der Einheit gefragt wird und ob eine Zusammenlegung ein Ende aendert.
 * `objekte` null heisst: der Bestand war nicht zu lesen.
 */
export function vertragsrueckfragen(e: {
  felder: Readonly<Record<string, Vertragsfeld>>;
  mieter: readonly Vorschlagsmieter[];
  objekte: readonly Objekt[] | null;
  haeuser: readonly Objektwahl[] | null;
  zuordnung: Zuordnungsvorschlag;
  tag: string;
  personen: readonly Person[];
  kopfId: string;
  antworten: Hinweisantworten;
  zurueckgeholt: boolean;
  /** Schreiben, die nicht in `anpassungen` stehen und deshalb nicht gefragt werden. */
  mietanpassungen: number;
  lesung: boolean;
  /** Dieselbe Datei im Konto ohne das andere Dokument: dann die Pruefseite. */
  dieselbeDatei?: boolean;
  /**
   * Die Erhoehungsschreiben zum Vertrag (`anpassungenZumVertrag`). Jedes, das
   * sich fragen laesst, wird gefragt, die anderen fuehren auf die Pruefseite.
   * Issue #752.
   */
  anpassungen?: readonly Erhoehungsschreiben[];
  /** Dieselbe Datei im Konto, mit dem anderen Dokument: dann eine Frage. Issue #752. */
  doppel?: DieselbeDatei | null;
}): Vertragsrueckfragen {
  const wert = (name: string): string | null => {
    const w = e.felder[name]?.wert;
    return w === null || w === undefined || w === '' ? null : String(w);
  };
  const anschrift = {
    strasse: wert('objekt_strasse'), hausnummer: wert('objekt_hausnummer'), plz: wert('objekt_plz'), ort: wert('objekt_ort'),
  };
  let klaerung = hausklaerungVertrag(
    e.objekte === null ? null : e.zuordnung.erkennung ?? null, anschrift, e.haeuser, e.antworten,
  );

  // Die Einheit und die Zusammenlegung mit den beantworteten Werten, etwa
  // einem berichtigten Mietbeginn (Durchsicht 1, 2026-10-06): mit dem
  // gelesenen sagte der Stand "ohne Pruefseite", und die Uebernahme wies dann
  // mit der Zusammenlegung ab.
  const werte = vertragswerteNachAntworten(e.felder, e.antworten);

  // Ein neues Objekt ohne Frage nur, wenn Strasse und Hausnummer klar gelesen
  // sind (ADR 0390, Punkt 5: "sicher gelesen"; Durchsicht, Befund 2). Sonst
  // fragt die Kurzabfrage nach ihnen, und mit den Antworten wird das Objekt
  // noch einmal gesucht: steht es schon im Bestand, gilt es oder die Frage
  // "dasselbe Objekt?", statt still ein zweites anzulegen.
  let nachAnschrift: ReturnType<typeof hausZurAnschrift> | null = null;
  const unsicher = ['objekt_strasse', 'objekt_hausnummer'].filter((f) => vertragsfeldZustand(e.felder[f]) !== 'klar');
  if (klaerung.objekt_neu === true && klaerung.frage === null && unsicher.length > 0 && e.objekte !== null) {
    if (unsicher.every((f) => werte.has(f))) {
      const beantwortet = {
        strasse: werte.get('objekt_strasse') ?? anschrift.strasse,
        hausnummer: werte.get('objekt_hausnummer') ?? anschrift.hausnummer,
        plz: werte.get('objekt_plz') ?? anschrift.plz,
        ort: werte.get('objekt_ort') ?? anschrift.ort,
      };
      nachAnschrift = hausZurAnschrift(e.objekte, beantwortet);
      klaerung = hausklaerungVertrag(nachAnschrift.erkennung, beantwortet, e.haeuser, e.antworten);
    } else {
      // Noch offen: neu angelegt wird nichts, bevor die Anschrift beantwortet ist.
      klaerung = { ...klaerung, objekt_neu: undefined };
    }
  }
  let beantwortet = klaerung.frage?.antwort != null || werte.size > 0;
  let einheit: Einheitsvorschlag | null = null;
  let einheitErkennung: Wohnungserkennung | null = null;
  let einheitNeu: boolean | null = null;
  let wohnung: Rueckfrage | null = null;
  if (klaerung.objekt === null) {
    einheitNeu = true;
  } else if (klaerung.objekt !== undefined) {
    const haus = e.objekte?.find((o) => o.id === klaerung.objekt);
    const nachAntworten = felderNachAntworten(e.felder, werte);
    if (!beantwortet && klaerung.objekt === e.zuordnung.objekt?.objekt_id) {
      einheit = e.zuordnung.einheit;
      einheitErkennung = e.zuordnung.einheit_erkennung ?? null;
    } else if (haus) {
      const w = wohnungImObjekt(haus, nachAntworten, e.tag, e.personen, e.kopfId);
      einheit = w.einheit;
      einheitErkennung = w.erkennung;
    }
    // Trifft die Lage auf eine Wohnung mit einem anderen Vertrag, fragt die
    // Kurzabfrage, ob es dieselbe ist, statt die Pruefseite zu oeffnen
    // (ADR 0351, Punkt 3). Die Antwort bestimmt die Wohnung.
    if (haus && einheitHaeltAn(einheitErkennung)) {
      const lage = werte.get('einheit_bezeichnung') ?? wert('einheit_bezeichnung') ?? '';
      wohnung = wohnungsfrageZu(haus, einheitErkennung!, lage, e.kopfId, e.antworten);
      const a = wohnung?.antwort ?? null;
      if (wohnung !== null && a !== null) {
        beantwortet = true;
        const id = a.antwort === 'ja' ? wohnung.wohnung!.einheit_id : a.antwort === 'andere' ? a.wert : null;
        einheit = id === null ? null : wohnungGewaehlt(haus, nachAntworten, e.tag, id);
        einheitErkennung = einheit !== null
          ? {
            antwort: 'sicher', kandidat: einheit.einheit_id, kandidaten: [], satz: einheit.satz,
            abweichungen: [], bestaetigt: [], berichtigen: false, sonst: einheitErkennung!.sonst,
          }
          // „Neue Wohnung“: keine Kandidatin mehr, also haelt nichts an.
          : { ...einheitErkennung!, antwort: 'nicht_sicher', kandidat: null, kandidaten: [] };
      }
    }
    einheitNeu = einheit === null;
  }

  // Ein frueherer Vertrag dieser Wohnung (ADR 0336, Punkt 2): eine Frage
  // statt der Pruefseite (Lasse, 2026-10-16; #913, #1150). Nicht, wenn schon
  // nach derselben Wohnung gefragt ist: deren Ja deckt den Fall
  // (`wohnungsantwortDeckt`).
  let frueher: Rueckfrage | null = null;
  const plan = einheit?.zusammenlegung ?? null;
  if (plan?.art === 'frueherer_vertrag' && wohnung === null && einheit !== null) {
    const x = e.objekte?.find((o) => o.id === klaerung.objekt)?.einheiten.find((w) => w.id === einheit!.einheit_id) ?? null;
    const nachfolger = x?.mietverhaeltnisse.find((m) => m.id === plan.nachfolger_id) ?? null;
    if (x !== null) {
      frueher = fruehererVertragFrage({
        einheit_id: x.id,
        name: [x.bezeichnung, x.etage].filter((t) => t && String(t).trim()).join(', '),
        mieter: nachfolger ? mieterName(nachfolger) : null,
        beginn: nachfolger?.beginn ?? null,
      }, e.antworten);
    }
  }

  // Die Erhoehungsschreiben (Issue #752): gefragt wird jedes, das sich ohne
  // Eintrag bestaetigen laesst, gegen Beginn und Ende nach den Antworten.
  const anpassungen = (e.anpassungen ?? []).filter((a) => !a.angewendet);
  // `keines` steht als leere Zeichenkette: kein Ende (ADR 0345).
  const gilt = (feld: string) => {
    const w = werte.get(feld);
    if (w !== undefined) return w === '' ? null : w;
    return typeof e.felder[feld]?.wert === 'string' ? String(e.felder[feld]!.wert) : null;
  };
  const vertrag = { beginn: gilt('beginn'), ende: gilt('ende') };
  const fragbar = anpassungen.filter((a): a is Erhoehungsschreiben & { gilt_ab: string } => erhoehungFragbar(a, anpassungen, vertrag));

  const nichtFragbar = nichtFragbarVertrag({
    zurueckgeholt: e.zurueckgeholt,
    mietanpassungen: e.mietanpassungen + anpassungen.length - fragbar.length,
    inMark: e.felder.waehrung?.wert === 'DM',
    // Nach Ja oder einer Wahl auf die Frage nach derselben Wohnung ist die
    // Zusammenlegung bestaetigt, wo die Antwort sie deckt (ADR 0351, Frage 29).
    zusammenlegung: frueher !== null || (wohnung?.antwort && ['ja', 'andere'].includes(wohnung.antwort.antwort)
      && wohnungsantwortDeckt(einheit?.zusammenlegung ?? null)) ? null : einheit?.zusammenlegung ?? null,
    // Ein fehlender Name ist seit #752 eine Frage (`namensfragen`).
    personenOhneNamen: false,
    lesung: e.lesung,
    dieselbeDatei: e.dieselbeDatei === true && !e.doppel,
    // Steht die Frage nach der Wohnung, ist sie keine Pruefseite mehr (ADR 0351).
    einheitUnsicher: wohnung === null && einheitHaeltAn(einheitErkennung),
    garage: istGaragenvertrag(e.felder),
  });
  const stand = rueckfragenZumVertrag({
    felder: e.felder, haus: klaerung, einheitNeu, nichtFragbar, antworten: e.antworten,
    erhoehungen: fragbar, dieselbeDatei: e.doppel ?? null, weitere: e.mieter.slice(1), wohnung, frueher,
  });
  const bejaht = new Set(stand.rueckfragen
    .filter((f) => f.art === 'rueckfrage_erhoehung' && f.antwort?.antwort === 'ja').map((f) => f.schluessel));
  const erhoehungen = stand.weg === 'pruefseite' ? [] : fragbar
    // Je Brief (ADR 0392): zwei Briefe einer Datei teilen das Dokument, nicht die Frage.
    .filter((a) => bejaht.has(erhoehungsschluessel(a)))
    .map(bestaetigungAus);
  return {
    stand, klaerung, einheit, einheit_erkennung: einheitErkennung, beantwortet, erhoehungen, werte,
    ...(nachAnschrift !== null ? { nach_anschrift: { haus: nachAnschrift.haus, erkennung: nachAnschrift.erkennung } } : {}),
  };
}

/**
 * Die Frage nach derselben Wohnung, oder null (ADR 0351). Rein.
 *
 * Gefragt wird nach der naechstliegenden Wohnung (`kandidat`, sonst die erste
 * der Kandidatinnen), aber nur, wenn in ihr schon ein anderer Vertrag steht:
 * dann sind es meist zwei Vertraege derselben Wohnung (Lasse, 2026-10-13). Ist
 * sie leer, bleibt es bei der Pruefseite (ADR 0351, Offene Punkte). Die Frage
 * nennt den Mieter des juengsten anderen Vertrags; zur Wahl stehen die
 * uebrigen Wohnungen des Hauses ohne Garagen.
 */
export function wohnungsfrageZu(
  haus: Objekt,
  erkennung: Wohnungserkennung,
  lage: string,
  kopfId: string,
  antworten: Hinweisantworten,
): Rueckfrage | null {
  const kandidatId = erkennung.kandidat ?? erkennung.kandidaten[0] ?? null;
  const kandidat = haus.einheiten.find((x) => x.id === kandidatId);
  if (!kandidat) return null;
  const wahl = (x: Objekt['einheiten'][number]): Wohnungswahl => {
    const juengstes = x.mietverhaeltnisse.filter((mv) => mv.beleg_id !== kopfId)
      .sort((a, b) => String(b.beginn ?? '').localeCompare(String(a.beginn ?? '')))[0];
    return {
      einheit_id: x.id,
      name: [x.bezeichnung, x.etage].filter((t) => t && String(t).trim()).join(', '),
      mieter: juengstes ? mieterName(juengstes) : null,
      beginn: juengstes?.beginn ?? null,
    };
  };
  const gefragt = wahl(kandidat);
  if (gefragt.mieter === null) return null;
  const uebrige = ohneGaragen(haus.einheiten).filter((x) => x.id !== kandidat.id).map(wahl);
  return wohnungsfrage(lage, gefragt, uebrige, antworten);
}

/**
 * Der Vorschlag zu einem gelesenen Mietvertrag.
 *
 * Der Beleg muss gelesen sein und ein Mietvertrag. Ist er eine Folgeseite,
 * wird der Kopf genommen — das Ergebnis steht dort, nicht am einzelnen Blatt
 * (ADR 0088).
 */
export async function vertragsvorschlag(
  angemeldet: Angemeldet,
  belegId: string,
  probe?: Antwortprobe,
): Promise<Vorschlagsantwort> {
  const { client } = angemeldet;

  const zeile = await client.from('beleg')
    .select('id, teil_von, seitenzahl, geltende_art, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, zurueckgeholt_am, erklaerte_art, original_dateiname')
    .eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const b = zeile.data as unknown as Record<string, unknown>;
  const kopfId = (b.teil_von as string | null) ?? belegId;

  const kopf = kopfId === belegId ? b : await (async () => {
    const k = await client.from('beleg')
      .select('id, teil_von, seitenzahl, geltende_art, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, zurueckgeholt_am, erklaerte_art, original_dateiname')
      .eq('id', kopfId).maybeSingle();
    return (k.data as unknown as Record<string, unknown> | null) ?? b;
  })();

  // Die geltende Art: bestaetigt vor gelesen (ADR 0234).
  const art = (kopf.geltende_art as string | null) ?? null;
  if (!istDokumentart(art) || art !== 'mietvertrag') {
    return fehler(
      'falsche_art',
      art === null
        ? 'Dieses Dokument ist noch nicht gelesen. Daraus entsteht noch kein Vorschlag.'
        // Die Beschriftung, nicht der Spaltenwert. → Issue #114
        : `Dieses Dokument ist als ${dokumentartText(art)} eingeordnet und nicht als Mietvertrag. `
          + 'Ein Vorschlag für die Stammdaten entsteht nur aus einem Vertrag.',
    );
  }

  const gebaut = await ladeVertragsfelder(client, kopfId);
  if (!gebaut.ok) return gebaut;

  // Haus und Wohnung gegen den Bestand, ADR 0213. Laesst sich der Bestand
  // nicht lesen, gibt es eben keinen Vorschlag: der Vorschlag ist eine Hilfe
  // und kein Grund, den ganzen Bildschirm scheitern zu lassen. Seit ADR 0223
  // mit den Mietern des Vertrags, und mit den Hinweisen, die nur der Bestand
  // geben kann. Der Kopf geht mit: ein Mietverhaeltnis, das aus diesem Vertrag
  // schon entstanden ist, ist kein Zeichen und kein Hinweis fuer ihn -- die
  // Seite holt den Vorschlag auch fuer uebernommene Vertraege.
  const tag = heute();
  const personen = personenDesVertrags(gebaut.mieter, gebaut.felder);
  const bestand = await ladeObjektbaeume(angemeldet);
  // Ein Garagenvertrag sucht seine Einheit nur unter den Garagen, ein
  // Wohnungsvertrag nur unter den uebrigen (ADR 0346).
  const garagenvertrag = istGaragenvertrag(gebaut.felder);
  // Seit Issue #1322 je gelesener Nutzung: eine Wohnung fragt nie nach dem
  // Gewerbe daneben (ADR 0223, Folgen vom 2026-10-26).
  const sicht = bestand.ok ? bestandFuerVertrag(bestand.objekte, garagenvertrag, gebaut.felder.nutzungsart?.wert) : null;
  const zuordnung = sicht !== null
    ? zuordnungAusBestand(sicht, gebaut.felder, tag, personen, kopfId)
    : { objekt: null, einheit: null };
  const hinweise = sicht !== null
    ? hinweiseZurZuordnung(sicht, gebaut.felder, personen, zuordnung, tag, kopfId)
    : [];

  // Die Postleitzahl fuer ein neues Objekt aus den anderen Vertraegen
  // derselben Anschrift (ADR 0390, Issue #911): nur, wo der Vertrag bei der
  // Anschrift keine nennt und kein Objekt des Bestands vorgeschlagen ist; mit
  // ihm gilt dessen Postleitzahl. Ein Vorschlag am leeren Feld, nie der Wert.
  if (gebaut.felder.objekt_plz && gebaut.felder.objekt_plz.wert === null && !zuordnung.objekt) {
    const plz = await plzVorschlagZu(angemeldet, kopfId, gebaut.felder);
    if (plz !== null) gebaut.felder.objekt_plz = { ...gebaut.felder.objekt_plz, vorschlag_aus_dokument: plz };
  }

  // Kein Haus vorgeschlagen, weil mehrere passen: sagen, welche (Issue #86,
  // Punkt 2). Die Namen brauchen `anschrift_nr`, und die steht nicht im
  // geladenen Bestand; geholt wird sie nur in diesem seltenen Fall.
  const passende = bestand.ok && !zuordnung.objekt
    ? await ladePassendeObjekte(angemeldet, mehrereHaeuserZumVertrag(bestand.objekte, gebaut.felder))
    : [];
  const mehrere = hinweisMehrereObjekte(passende.map((p) => p.name));

  // Die Gegenprobe gegen das Profil, ADR 0223. Aus demselben Grund still, wenn
  // das Profil nicht zu lesen ist. Die Wortsicherheit geht mit: ein unsicher
  // gelesenes Wort macht den Vermieter nicht fremd.
  //
  // Seit ADR 0389 auch gegen die Liste bekannter Namen: eine Antwort gilt fuer
  // den Namen in jedem Dokument (#945). Laesst sich die Liste nicht lesen,
  // wird gefragt wie ohne sie. Dazu, welches Dokument es ist (#910): Datei,
  // Mieter, Anschrift und Lage, aus dem Vorschlag und nicht aus der
  // Oberflaeche.
  const profil = await ladeProfil(angemeldet);
  const gemerkte = await ladeGemerkteNamen(angemeldet);
  const vermieterAbgleich = namensabgleichAus({
    wortlaut: gebaut.vordruck ?? gebaut.felder.vermieter?.wert,
    vordruck: gebaut.vordruck !== null,
    profil: vermieterprofilAus(profil.ok ? profil.profil : null),
    namen: Array.isArray(gemerkte) ? gemerkte : [],
    lesung: { sicherheit: gebaut.felder.vermieter?.sicherheit ?? null, schwelle: SCHWELLE_KLAR },
    mieter: personen,
    dokument: dokumentangabenDesVertrags((kopf.original_dateiname as string | null) ?? null, personen, gebaut.felder),
  });
  const vermieter = vermieterbefund(vermieterAbgleich.abgleich);

  // Die Erhoehungsschreiben zu diesem Vertrag, ADR 0226. Laesst sich etwas
  // nicht lesen, steht die Liste leer da: sie ist eine Hilfe, und ohne sie
  // geht der Vertrag trotzdem.
  const anpassungen = bestand.ok
    ? await anpassungenZumVertrag(
      angemeldet, kopfId, bestand.objekte, anfangAusFeldern(gebaut.felder), tag, zuordnung.objekt?.objekt_id ?? null,
    )
    : [];

  // Die gezielten Rueckfragen (ADR 0297), solange der Vertrag nicht
  // uebernommen ist. Steht das Objekt nach einer Antwort fest, ist die
  // vorgeschlagene Einheit die in diesem Objekt.
  const uebernahme = uebernahmezustand(
    kopf.vom_nutzer_geprueft === true, (kopf.automatisch_uebernommen_am as string | null) ?? null,
  );
  let rueckfragen: Vertragsrueckfragen | null = null;
  let eingabe: Parameters<typeof vertragsrueckfragen>[0] | null = null;
  const dateilage = await dateilageZu(client, kopfId);
  const dieselbe = dateilage.hinweis;
  // Gefragt wird erst, wenn die Station des Vertrags fertig gelesen und
  // zusammengefuegt ist: eine Antwort ist ein Nutzerzustand, und ein Kopf mit
  // Nutzerzustand wird nicht mehr zusammengefuegt (Durchsicht 1, 2026-10-06).
  const station = uebernahme === 'nicht_uebernommen'
    ? await stationsstand(angemeldet, (kopf.erklaerte_art as string | null) ?? null, kopfId) : null;
  // Ein Vertrag eines anderen Vermieters fragt nichts: er steht im Archiv,
  // und aus ihm entsteht kein Mietverhaeltnis (ADR 0389, Punkt 9).
  if (uebernahme === 'nicht_uebernommen' && station !== null && !station.offen && !vermieterAbgleich.abgleich.nicht_meins) {
    const namen = bestand.ok ? await ladeObjektnamen(client) : null;
    eingabe = {
      felder: gebaut.felder,
      mieter: gebaut.mieter,
      objekte: sicht,
      haeuser: namen === null ? null : [...namen].map(([objekt_id, name]) => ({ objekt_id, name })),
      zuordnung,
      tag,
      personen,
      kopfId,
      antworten: gebaut.antworten,
      zurueckgeholt: ((kopf.zurueckgeholt_am as string | null) ?? null) !== null,
      mietanpassungen: 0,
      anpassungen: Array.isArray(anpassungen) ? anpassungen : [],
      lesung: true,
      // Gefragt wird nur, wo der Hinweis die Uebernahme aufhaelt: das zuerst
      // hochgeladene Exemplar zeigt ihn, fragt aber nicht (ADR 0365, Punkt 4).
      doppel: dateilage.sperrt ? dieselbe : null,
    };
    rueckfragen = vertragsrueckfragen(eingabe);
  }
  // Der Stand nach einer Antwort, aus denselben geladenen Daten: die Route
  // `rueckfrage` baute den ganzen Vorschlag sonst ein zweites Mal (Issue #934,
  // Punkt 8). Rein bis auf das, was oben schon geladen ist.
  // Der Vorschlag zum Garagenvertrag (ADR 0346): mit welchem Mietverhaeltnis
  // die Garage verbunden wird, und die Pauschale aus dem Betrag, den der
  // Vertrag als Betriebskosten nennt.
  const garage = garagenvertrag ? {
    verbindung: await verbindungZumGaragenvertrag(angemeldet, {
      kopfId,
      mieter: personen,
      mietzeit: { beginn: wertAlsText(gebaut.felder.beginn?.wert), ende: wertAlsText(gebaut.felder.ende?.wert) },
      objekt: bestand.ok && zuordnung.objekt ? bestand.objekte.find((o) => o.id === zuordnung.objekt!.objekt_id) ?? null : null,
      gelesen: {
        strasse: wertAlsText(gebaut.felder.objekt_strasse?.wert), hausnummer: wertAlsText(gebaut.felder.objekt_hausnummer?.wert),
        plz: wertAlsText(gebaut.felder.objekt_plz?.wert), ort: wertAlsText(gebaut.felder.objekt_ort?.wert),
      },
    }),
    betriebskostenpauschale_cent: positiverBetrag(gebaut.felder.vorauszahlung_betriebskosten_cent?.wert),
  } : null;

  // Bekommt die vorgeschlagene Einheit, wie sie gespeichert ist, weder Heizung
  // noch Warmwasser aus der Zentralanlage (ADR 0487, Punkt 10): ohne Betrag
  // faellt „fehlt“ an der
  // Vorauszahlung Heizkosten weg, mit einem Betrag ueber 0 € steht ein Befund.
  const gewaehlt = rueckfragen !== null && rueckfragen.beantwortet ? rueckfragen.einheit : zuordnung.einheit;
  const ohneAnschluss = bestand.ok && gewaehlt !== null && bestand.objekte
    .some((o) => o.einheiten.some((e) => e.id === gewaehlt.einheit_id && e.an_zentralheizung === false && e.warmwasser_zentral === false));
  const heizkosten = heizkostenOhneAnschluss(
    rueckfragen !== null ? felderNachAntworten(gebaut.felder, rueckfragen.werte) : gebaut.felder, ohneAnschluss,
  );

  if (probe) {
    const danach = probe.nach(rueckfragen?.stand ?? null, gebaut.antworten);
    probe.stand = danach === null || eingabe === null ? null : vertragsrueckfragen({ ...eingabe, antworten: danach }).stand;
  }

  return {
    ok: true,
    beleg_id: kopfId,
    seitenzahl: kopf.seitenzahl === null || kopf.seitenzahl === undefined
      ? null : Number(kopf.seitenzahl),
    seiten_inhalt: gebaut.seiten,
    vertragskopf: vertragskopfGelesen(gebaut.seiten),
    objekt_id: (kopf.objekt_id as string | null) ?? null,
    // Nach der beantworteten Anschrift das dann gesuchte Objekt (Durchsicht zu
    // ADR 0390, Befund 2): sonst sagte die Seite "neu", obwohl es im Bestand steht.
    objekt_vorschlag: objektvorschlagAus(rueckfragen?.nach_anschrift ? rueckfragen.nach_anschrift.haus : zuordnung.objekt),
    passende_objekte: mehrere ? passende : [],
    objekt_erkennung: rueckfragen?.nach_anschrift?.erkennung ?? zuordnung.erkennung ?? null,
    dieselbe_datei: dieselbe,
    einheit_vorschlag: rueckfragen !== null && rueckfragen.beantwortet ? rueckfragen.einheit : zuordnung.einheit,
    // Aus derselben Suche wie `einheit_vorschlag` (Issue #740).
    einheit_erkennung: rueckfragen !== null && rueckfragen.beantwortet
      ? rueckfragen.einheit_erkennung : zuordnung.einheit_erkennung ?? null,
    // Mit den Antworten der Kurzabfrage, auch wenn die Pruefseite kommt: dort
    // sind sie Vorbelegung (ADR 0351, Punkt 2). Der Feldabgleich vergleicht
    // weiter mit der Lesung (`ladeVertragsfelder`).
    felder: heizkosten.felder,
    mieter: gebaut.mieter,
    mietsachen: gebaut.mietsachen,
    // Bei einer Garage keine: was ihr Vertrag nennt, ist sie selbst (ADR 0346).
    vermerke: garagenvertrag ? [] : gebaut.vermerke,
    mietsachen_leer: gebaut.mietsachenLeer,
    umlage: garagenvertrag ? null : gebaut.umlage,
    pruefwerte: gebaut.pruefwerte,
    // Jeder beantwortbare Befund mit seiner Antwort, ADR 0256; die Frage nach
    // dem Vermieter mit der Rolle aus der Liste, wo am Dokument keine liegt
    // (ADR 0389).
    befunde: mitNamensrolle(mitAntworten(
      [...gebaut.befunde, ...heizkosten.befunde, ...hinweise, ...(mehrere ? [mehrere] : []), ...(vermieter ? [vermieter] : [])],
      gebaut.antworten,
    ), vermieterAbgleich.eintrag),
    vermieter_abgleich: vermieterAbgleich.abgleich,
    konfidenz: gebaut.konfidenz,
    ist_mietvertrag: gebaut.istMietvertrag,
    mietanpassungen: Array.isArray(anpassungen) ? anpassungen : [],
    uebernahme,
    zurueckgeholt: ((kopf.zurueckgeholt_am as string | null) ?? null) !== null,
    rueckfragen: rueckfragen?.stand ?? null,
    garage,
    ganzes_haus: gebaut.ganzesHaus,
  };
}

/**
 * Die Vorauszahlung Heizkosten am Vertrag einer Einheit, die weder Heizung
 * noch Warmwasser aus der Zentralanlage bekommt (ADR 0487, Punkt 10; im
 * gemischten Fall kann sie das Warmwasser decken): ohne Betrag kein „fehlt“, mit
 * einem Betrag ueber 0 € ein Befund. Gemessen an der gespeicherten Einheit,
 * nicht am Vorschlag der Textprobe. Rein.
 */
export function heizkostenOhneAnschluss(
  felder: Record<string, Vertragsfeld>, ohneAnschluss: boolean,
): { felder: Record<string, Vertragsfeld>; befunde: Befund[] } {
  const hk = felder.vorauszahlung_heizkosten_cent;
  if (!ohneAnschluss || !hk) return { felder, befunde: [] };
  if (typeof hk.wert === 'number' && hk.wert > 0) {
    return {
      felder,
      befunde: [{
        feld: 'vorauszahlung_heizkosten', gewicht: 'leicht',
        text: satzZu('heizkosten_vorauszahlung_ohne_zentralheizung', { einheit: null, betrag: `${centZuEuro(hk.wert)} €` }),
      }],
    };
  }
  return { felder: { ...felder, vorauszahlung_heizkosten_cent: { ...hk, fehlt: null } }, befunde: [] };
}

/**
 * Die Felder des Vorschlags aus der juengsten Lesung eines Vertragskopfes.
 *
 * Herausgeloest aus `vertragsvorschlag`, weil zwei Leser sie brauchen: der
 * Vorschlag fuer den Bildschirm, und die Uebernahme fuer den Feldabgleich
 * (ADR 0173). Liefe die Uebernahme ueber `vertragsvorschlag` selbst, holte
 * sie sich den Objektvorschlag mit, den sie nicht braucht -- und liefen beide
 * getrennt, koennte die Uebernahme gegen andere Felder vergleichen, als der
 * Vermieter gesehen hat.
 *
 * `extraktionId` nennt die Lesung, gegen die gebaut wurde; sie steht spaeter
 * am Abgleich.
 */
export async function ladeVertragsfelder(
  client: Angemeldet['client'],
  kopfId: string,
): Promise<
  | {
    ok: true;
    extraktionId: string;
    felder: Record<string, Vertragsfeld>;
    mieter: Vorschlagsmieter[];
    /** Die mitvermieteten Sachen. Issue #96. */
    mietsachen: Vorschlagsmietsache[];
    /** Was ohne eigenen Betrag zur Wohnung gehoert. ADR 0339. */
    vermerke: Vorschlagsvermerk[];
    /** Sachen mit Betrag und sichtbar leerem Kaestchen, nicht vorgeschlagen. ADR 0401. */
    mietsachenLeer: Vorschlagsmietsache[];
    /** Was der Vertrag zur Umlage vereinbart, gedeutet. ADR 0433. */
    umlage: Umlagedeutung;
    befunde: Befund[];
    konfidenz: number;
    istMietvertrag: boolean;
    /** Was auf jeder Seite erkannt wurde. Issue #314. */
    seiten: Seiteninhalt[];
    /** Was der Vermieter auf Hinweise geantwortet hat. ADR 0256. */
    antworten: Hinweisantworten;
    /** Die Stelle der Gesamtmiete, siehe `Vertragsvorschlag.pruefwerte`. */
    pruefwerte: Vertragsvorschlag['pruefwerte'];
    /**
     * Der gelesene Vermieter, wenn er nur im Aufdruck des Vordrucks stand und
     * deshalb aus `felder.vermieter` genommen ist (ADR 0389). Sonst null.
     */
    vordruck: string | null;
    /** Das ganze Haus vermietet, siehe `Vertragsvorschlag.ganzes_haus` (ADR 0507). */
    ganzesHaus: Ganzeshausvorschlag;
  }
  | Fehler
> {
  const lesung = await juengsteLesung(client, kopfId);
  if (lesung !== null && 'ok' in lesung) return lesung;

  const geprueft = (lesung?.vorschlag ?? null) as GepruefterMietvertrag | null;
  if (lesung === null || geprueft === null || geprueft.form !== 'mietvertrag') {
    return absage('nicht_lesbar', 'noch_nicht_gelesen', {});
  }

  const roh = rohfassung(lesung.gelesen, lesung.rohantwort);

  // Die Seiten des Dokuments, einmal geholt fuer alles, was an ihnen haengt.
  const aufbau = await dokumentaufbau(client, kopfId);
  const seiten = aufbau?.seiten ?? [];

  // Die Verankerung ist die beim Lesen abgelegte (ADR 0083). Nur wo sie einen
  // Schluessel nicht kennt, weil es das Feld beim Lesen noch nicht gab --
  // E-Mail und Telefon haben seit ADR 0219 eine eigene Stelle --, wird sie
  // hier aus denselben Seiten nachgeholt wie die Rahmen. Sonst stuende an
  // einem Feld mit Rahmen "keine Aussage".
  const mitText = seiten.some((s) => (s.inhalt.markdown ?? '') !== '');
  const verankerung = mitText
    ? { ...verankereGelesenes('mietvertrag', roh, seiten.map((s) => s.inhalt)), ...lesung.verankerung }
    : lesung.verankerung;

  const textseiten: Textseite[] = seiten.map((s) => ({
    nummer: s.nummer, datei: s.beleg_id, text: s.inhalt.markdown ?? '',
    // Fuer die Lesesicherheit der Wohnungsnummer aus dem Text (ADR 0390).
    woerter: s.inhalt.confidenceScores?.wordConfidenceScores ?? [],
  }));

  // Die Rahmen. Sie werden bei jedem Aufruf frisch gebildet und nicht
  // abgelegt: sie haengen an den Rohantworten, die ohnehin dastehen, und der
  // Zeichenvergleich kostet nichts. Eine Spalte daneben waere dieselbe
  // Auskunft an einem zweiten Ort. Steht ein Wert mehrmals da, zeigt der
  // Rahmen auf die Stelle neben seiner Beschriftung, sonst auf eine im
  // Vertrag selbst, sonst gibt es keinen (Issue #1240, ADR 0422).
  const ohneRahmen = new Map<string, number | null>();
  const stellen = findeFundstellen('mietvertrag', roh, seiten, {
    beschriftung: BESCHRIFTUNG_IM_VERTRAG, fremdeSeiten: seitenFremderSchreiben(textseiten), ohneRahmen,
  });
  // Ohne Rahmen bleibt die Sicherheit, die die Fundstelle getragen haette:
  // der Zustand des Feldes nimmt das Kleinere von beiden (`zustandAusMessung`).
  for (const [schluessel, zeile] of ohneRahmen) {
    const v = verankerung[schluessel];
    if (v === undefined || v.minimum === null || zeile === null) continue;
    verankerung[schluessel] = { ...v, minimum: Math.min(v.minimum, zeile) };
  }

  // Die Antworten des Vermieters auf Hinweise, am Kopf (ADR 0256). Sie
  // entscheiden, ob eine Zeile zur Miete zaehlt (ADR 0257), und deshalb hier:
  // Vorschlag und Uebernahme sollen dieselben Sachen sehen. Laesst sich die
  // Spalte nicht lesen, gibt es eben keine Antworten -- dann steht jede Frage
  // offen da, und vorgeschlagen ist, was ohne Antwort vorgeschlagen ist.
  const spalte = await client.from('beleg').select('hinweis_antworten').eq('id', kopfId).maybeSingle();
  const antworten = spalte.error ? {} : liesAntworten((spalte.data as { hinweis_antworten?: unknown } | null)?.hinweis_antworten);

  // Der Ort zur gelesenen Postleitzahl, fuer die Probe aus ADR 0479, Punkt 1.
  const tabellenort = await ortZurPostleitzahl(roh.objekt_plz);
  const gebaut = baueVorschlag(geprueft, roh, verankerung, stellen, textseiten, antworten, tabellenort);

  // Der Verlag des Vordrucks ist nie der Vermieter (ADR 0389, #910 Notiz 6):
  // steht der gelesene Name nur in dessen Aufdruck, bleibt das Feld leer.
  const vermieterwert = gebaut.felder.vermieter?.wert;
  const vordruck = typeof vermieterwert === 'string'
    && stehtNurImVordruck(vermieterwert, textseiten.map((t) => t.text)) ? vermieterwert : null;
  if (vordruck !== null) {
    gebaut.felder.vermieter = { ...gebaut.felder.vermieter, wert: null, sicherheit: null, verankert: false, fundstelle: null };
  }
  markiereFehlendePositionen(gebaut.felder, verankerung);
  return {
    ok: true,
    extraktionId: lesung.id,
    vordruck,
    felder: gebaut.felder,
    mieter: gebaut.mieter,
    mietsachen: gebaut.mietsachen,
    vermerke: gebaut.vermerke,
    mietsachenLeer: gebaut.mietsachenLeer,
    umlage: deuteUmlagevereinbarung(roh.umlagevereinbarung as { text: string | null }[] | null | undefined),
    befunde: gebaut.befunde,
    konfidenz: gebaut.konfidenz,
    istMietvertrag: geprueft.istMietvertrag,
    seiten: seiteninhalt(textseiten),
    antworten,
    pruefwerte: gebaut.pruefwerte,
    ganzesHaus: gebaut.ganzesHaus,
  };
}

/**
 * Der Vorschlag zur Postleitzahl aus anderen Vertraegen derselben Anschrift,
 * oder null (ADR 0390). Die Regel steht rein in `plzAusDemselbenHaus`.
 */
async function plzVorschlagZu(
  angemeldet: Angemeldet,
  kopfId: string,
  felder: Readonly<Record<string, Vertragsfeld>>,
): Promise<Plzvorschlag | null> {
  const gelesen = {
    strasse: wertAlsText(felder.objekt_strasse?.wert), hausnummer: wertAlsText(felder.objekt_hausnummer?.wert),
    plz: wertAlsText(felder.objekt_plz?.wert), ort: wertAlsText(felder.objekt_ort?.wert),
  };
  if (gelesen.strasse === null || gelesen.hausnummer === null) return null;
  const gefunden = plzAusDemselbenHaus(gelesen, await plzZeugen(angemeldet, kopfId));
  if (gefunden === null) return null;
  return {
    wert: gefunden.plz,
    beleg_id: gefunden.zeuge.beleg_id,
    ausschnitt: gefunden.zeuge.ausschnitt,
    satz: satzZu('plz_aus_anderem_dokument', { plz: gefunden.plz }),
  };
}

/** Weiter von hier erreichbar, wie vor dem 2026-09-29. Sie steht in ./rohfassung.ts. */
export { rohfassung };

/** Ein Feldwert als Text oder null. */
function wertAlsText(w: unknown): string | null {
  return typeof w === 'string' && w.trim() !== '' ? w : null;
}

/** Ein Betrag in Cent ueber null, sonst null. */
function positiverBetrag(w: unknown): number | null {
  return typeof w === 'number' && Number.isSafeInteger(w) && w > 0 ? w : null;
}

/**
 * Welcher Vertrag gemeint ist, fuer das Fenster zum Vermieter (#910): Datei,
 * Mieter, Anschrift und Lage, wie der Vorschlag sie traegt. Rein.
 */
export function dokumentangabenDesVertrags(
  datei: string | null,
  mieter: readonly Person[],
  felder: Readonly<Record<string, Vertragsfeld>>,
): Dokumentangaben {
  const lage = wertAlsText(felder.einheit_bezeichnung?.wert);
  return {
    datei,
    mieter: mieternamen(mieter),
    anschrift: anschriftzeile(
      felder.objekt_strasse?.wert, felder.objekt_hausnummer?.wert, felder.objekt_plz?.wert, felder.objekt_ort?.wert,
    ),
    lage: lage === null ? null : lage.trim(),
  };
}
