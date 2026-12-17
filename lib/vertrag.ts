// Der Vertrag zwischen Oberflaeche und Server.
//
// Hier steht, welche Zugaenge es gibt, was hineingeht und was herauskommt.
// Beide Seiten lesen dieselbe Datei: `lib/server/` erfuellt sie,
// `app/anbindung/` verlangt sie. Damit ist eine Abweichung ein Uebersetzerfehler
// und keine Sache, die jemandem auffallen muss.
//
// Vorher lag dasselbe als Prosa im Repository der Oberflaeche — dreissig
// beschriebene Endpunkte, gemessen an einem Stand, der sechs Tage spaeter nicht
// mehr galt. Eine Beschreibung wird nicht rot. Siehe ADR 0060 und ADR 0063.
//
// **Diese Datei haelt keine Logik.** Typen, eine Liste, eine Zeichenkettenhilfe.
// Sie liest keine Umgebungsvariable, spricht mit nichts und rechnet nicht.
//
// (Der Satz nennt die Umgebung absichtlich nur mit Worten. Die Pruefung aus
// ADR 0045 liest Text und nicht Code; sie unterscheidet nicht, ob ein Name in
// einem Kommentar steht oder in einer Anweisung. Das ist der Preis dafuer, dass
// sie sich nicht austricksen laesst, und er ist richtig herum bezahlt.)
//
// Warum sie unter `lib/` liegt und nicht unter `app/`: sie gehoert dem Gruender,
// weil sie die Form der Daten festlegt, und die haengt am Schema. Die
// Oberflaeche darf sie lesen — verboten sind ihr nach ADR 0045 nur
// `lib/server/`, `lib/beleg/` und `lib/abrechnung/`.
//
// **Die Durchreichen unter `app/api/` duerfen sie nicht importieren**, auch
// nicht als Typ: Pruefung 3 aus ADR 0045 laesst dort ausschliesslich
// `lib/server/` und `next/` zu, und sie misst jeden `from`-Ausdruck, den
// `import type` eingeschlossen. Die Routen bekommen die Typen deshalb ueber
// `lib/server/`, das sie weiterreicht.

import type { Abrechnung } from './abrechnung/abrechnung.ts';
import type { Zeitraum } from './abrechnung/zeit.ts';
import type { Database as Datenbank } from './database.types.ts';
// Nur Typen, und das ist der Grund, aus dem es erlaubt ist: ein `import type`
// verschwindet beim Uebersetzen restlos, und im Browser landet von
// `lib/beleg/` dadurch nichts. → ADR 0045, ADR 0146
import type { Fundstelle } from './beleg/bloecke.ts';
import type { Lesezustand } from './lesezustand.ts';
import type { Doppelbefund } from './doppelerfassung.ts';
import type { Vorauszahlungsvergleich } from './vorauszahlungsvergleich.ts';
import type { Personenvorschlag } from './personen-bestaetigung.ts';
import type { Mangel, Meldungskennung, Meldungswerte } from './meldungen.ts';
import type { Mieterzeitraum } from './mieterzeitraeume.ts';
import type { Zahlungsfrage, Zahlungsmonat } from './abfluss.ts';
import type { Probe } from './beleg/praxis.ts';
import type { Befund } from './beleg/pruefung.ts';
import type { Hinweisantwort } from './beleg/hinweisantworten.ts';
// `Herkunft` heisst im Repository zweimal etwas anderes: weiter unten in dieser
// Datei, wie ein Beleg gelesen wurde ('xml', 'modell', …), und in
// `lib/umlagepraxis.ts`, woher eine Umlage-Entscheidung stammt
// ('eigene_abrechnung', 'vorjahr', …). Die beiden standen nie im selben Raum
// und fielen deshalb nie auf. Hier tun sie es; der Alias benennt den
// Unterschied, statt ihn zu verdecken.
import type { GeltendeZeile, Herkunft as Umlageherkunft, Vorlage } from './umlagepraxis.ts';
import type { OhneVorbelegung, Schluesselherkunft, Vorbelegungsherkunft } from './schluesselvorlage.ts';

// Zwei Hilfen, mit denen diese Datei ihre eigenen Zusagen prueft: `Sicher<X>`
// laesst sich nur schreiben, wenn X wahr ist, und `Gleich<A, B>` ist wahr, wenn
// beide Typen einander decken. Eine gebrochene Zusage ist damit ein
// Uebersetzerfehler in genau der Zeile, die sie ausspricht.
type Sicher<T extends true> = T;
type Gleich<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

// --- Fehler ------------------------------------------------------------------
//
// Eine Form fuer alle Zugaenge. Die Oberflaeche soll nicht danach unterscheiden
// muessen, welcher Teil des Servers geantwortet hat.
//
// `code` ist fuer die Maschine und aendert sich nie. `meldung` ist fuer den
// Menschen und darf umformuliert werden. Wer auf den Wortlaut prueft, prueft
// die falsche Haelfte.

export type Fehlercode =
  // Sitzung und Zugang
  | 'nicht_angemeldet'
  | 'testsitzung_aus'
  | 'zugangsdaten_fehlen'
  | 'anmeldung_gescheitert'
  | 'anmeldedaten_falsch'
  /**
   * Das Konto ist angemeldet, aber nicht vom Betreiber angelegt: ihm fehlt die
   * Kennzeichnung `eingeladen`, und ein Profil legt es deshalb nicht an
   * (ADR 0396, Migration 0137).
   */
  | 'nicht_eingeladen'
  /**
   * Der Anmeldedienst war nicht zu erreichen. Ausdruecklich **nicht**
   * `nicht_angemeldet`: ueber die Sitzung ist damit nichts gesagt, und wer
   * darauf abmeldet, wirft den Nutzer wegen einer wackelnden Leitung hinaus.
   * Die Anfrage darf wiederholt werden.
   */
  | 'anmeldedienst_nicht_erreichbar'
  /** Der Erneuerungsschein gilt nicht mehr. Dann hilft nur neu anmelden. */
  | 'erneuerung_abgelehnt'
  /**
   * Zu viele falsche Anmeldungen vom selben Absender oder fuer dieselbe
   * Adresse (ADR 0452). Kennung `anmeldung_gesperrt`, Wert `anzahl` (Minuten bis zum naechsten
   * Versuch).
   */
  | 'zu_viele_anmeldeversuche'
  /**
   * Ein Konto hat fuer heute so viel abgelegt, wie ein Tag erlaubt (#1549,
   * ADR 0464, Migration 0150). Kennung `tagesgrenze_erreicht`, Wert `was`.
   */
  | 'tagesgrenze_erreicht'
  /** Das neue Passwort genuegt nicht oder wird nicht angenommen (ADR 0452). */
  | 'passwort_ungueltig'
  // Anfrage
  | 'rumpf_ungueltig'
  // Beleg
  | 'datei_leer'
  | 'datei_zu_gross'
  | 'typ_nicht_erlaubt'
  | 'nicht_lesbar'
  | 'ablage_gescheitert'
  | 'beleg_nicht_gefunden'
  | 'bereits_bestaetigt'
  /** Diese Datei kann in dieser Station nicht liegen. ADR 0081. */
  | 'passt_nicht_zur_stufe'
  /** Gelesen wird erst, wenn der Vermieter die Station abgeschickt hat. ADR 0080. */
  | 'stufe_nicht_abgeschlossen'
  | 'angaben_unvollstaendig'
  | 'kostenart_unbekannt'
  /**
   * Dieser Beleg ist nicht die Art, die hier gebraucht wird.
   *
   * Aus einer Rechnung entsteht kein Vorschlag fuer ein Mietverhaeltnis, und
   * aus einem ungelesenen Blatt gar keiner. ADR 0089.
   */
  | 'falsche_art'
  // Objekt und Abrechnung
  | 'objekt_nicht_gefunden'
  /** Die Bewertung vor dem Kauf gibt es nicht (mehr). ADR 0349. */
  | 'kaufbewertung_nicht_gefunden'
  /** Den Eintrag in der Liste bekannter Namen gibt es nicht (mehr). ADR 0389. */
  | 'name_nicht_gefunden'
  /**
   * Am Objekt ist fuer dieses Dokument nichts zu berichtigen: die Erkennung
   * nennt es nicht als Kandidaten, oder bietet das Berichtigen nicht an.
   * ADR 0294, Issue #729.
   */
  | 'nicht_berichtigbar'
  | 'flaeche_weicht_ab'
  /**
   * An dieser Anschrift steht schon ein Haus, und die Bestaetigung fehlt.
   *
   * Kein Verbot: Vorderhaus und Hinterhaus gibt es wirklich. Es fehlt die
   * Angabe, dass ein zweites Gebaeude gemeint ist. ADR 0147, Issue #276.
   */
  | 'anschrift_belegt'
  /**
   * Die Anschrift auf der Abrechnung passt nicht zu dem gewaehlten Objekt, und
   * die ausdrueckliche Bestaetigung fehlt, dass sie trotzdem dazugehoert
   * (`objekt_trotz_anschrift: true`). Kein Verbot: der Vermieter darf jedes
   * seiner Objekte waehlen. Ohne die Bestaetigung entsteht aus einer fremden
   * Abrechnung keine Umlagepraxis. `feld` ist `objekt_trotz_anschrift`.
   * ADR 0391, Issue #942.
   */
  | 'anschrift_weicht_ab'
  /**
   * Das Mietverhaeltnis ueberschneidet sich mit einem anderen derselben
   * Einheit, und die Software kann nicht sagen, welches gilt: derselbe Beginn,
   * oder ein weiteres, das im Bestand selbst schon nicht passt. Gekuerzt wird
   * dann nichts. ADR 0213, Punkt 4. Seit ADR 0223 auch ein Auszug
   * (`auszug`) nach dem Einzug eines Nachfolgers, wenn das Mietverhaeltnis
   * angelegt wuerde, gleich wann der Nachfolger einzog: eine falsche Einheit
   * oder ein falsches Datum, weder ein frueherer Vertrag noch ein gekuerztes
   * Ende. Ein Ende, das nur der Vertrag nennt, fuehrt nicht hierher.
   */
  | 'ueberschneidung'
  /**
   * Der Vertrag kommt an eine Einheit mit Mietverhaeltnissen, und dabei
   * aendert sich ein Ende: das des Vormieters oder das eigene. Es fehlt die
   * Bestaetigung, dass die Zusammenlegung so gemeint ist. ADR 0213, Punkt 5.
   */
  | 'zusammenlegung_unbestaetigt'
  /**
   * Ein Mietverhaeltnis bekommt ein Ende, und eine Garage aus eigenem Vertrag
   * ist mit ihm verbunden. Es fehlt die Antwort, ob sie mitendet
   * (`garage_endet_mit` am Mietverhaeltnis). ADR 0346, Punkt 6.
   */
  | 'garage_frage'
  /**
   * Beim Aendern eines Objekts faellt eine Einheit weg, an der
   * Mietverhaeltnisse haengen, und die Bestaetigung fehlt oder gilt einem
   * anderen Stand. Die Antwort nennt sie mit ihren Mietern
   * (`EinheitEntfernenFrage`). ADR 0493.
   */
  | 'einheit_entfernen_frage'
  /**
   * Dieser Vertrag ist aelter als ein Mietverhaeltnis derselben Einheit, das
   * vor dem Stichtag begann. Er wird nicht uebernommen, sondern als frueherer
   * Vertrag abgelegt. ADR 0213, Punkt 4. Seit ADR 0223 auch, wenn der Tag
   * nach dem Auszug vor dem Stichtag liegt -- der Auszug zaehlt wie der Einzug
   * eines Nachfolgers am Tag danach --, oder wenn der Vermieter verneint hat,
   * dass fuer die Zeit bis zum Auszug noch etwas offen sein kann.
   */
  | 'frueherer_vertrag'
  /**
   * Eine Eingabe verletzt eine Regel der Datenbank, die der Server vorher nicht
   * selbst geprueft hat: ein Ende vor dem Beginn, ein Betrag unter null, ein
   * Eintrag, den es schon gibt. Bis zum 2026-10-04 kam das als `serverfehler`
   * an, mit dem Satz "nicht bei Ihren Angaben" -- das Gegenteil dessen, was
   * los ist (#630). Der Satz ist allgemein, weil die Regel nur ihren
   * Datenbanknamen traegt; wo der Server die Regel kennt, prueft er vorher
   * und nennt sie beim Namen. Gesetzt nur von `antwortFehler`.
   */
  | 'regel_verletzt'
  /**
   * Der Mieter ist ausgezogen, der Tag nach dem Auszug liegt am Stichtag oder
   * danach, und die Antwort auf die Frage fehlt, ob fuer diese Zeit noch
   * Rechnungen kommen oder Zahlungen des Mieters offen sein koennen. Die
   * Meldung ist der Satz, den die Oberflaeche fragt; `feld` ist
   * `auszug_noch_offen`. ADR 0223.
   */
  | 'auszug_frage'
  /**
   * Ein entferntes Dokument laesst sich nicht mehr zurueckholen: die
   * Viertelstunde ist um. ADR 0330, Punkt 5.
   */
  | 'wiederherstellen_abgelaufen'
  /**
   * Der Vermieter hat beim Uebernehmen einen gelesenen Betrag -- Kaltmiete
   * oder Vorauszahlung -- durch einen anderen ersetzt, kein mitbestaetigtes
   * Schreiben erklaert ihn, und die Antwort fehlt, ob er einen Lesefehler
   * berichtigt oder ob seitdem erhoeht wurde. `BetraegeUngeklaert` nennt die
   * Betraege; `feld` ist `ueberschrieben`. ADR 0236.
   *
   * **Seit ADR 0275 schickt der Server ihn nicht mehr**: ein ersetzter Betrag
   * ohne Angabe ist ein Lesefehler. Der Code bleibt, bis die Oberflaeche die
   * Rueckfrage entfernt hat.
   */
  | 'betrag_frage'
  /**
   * Die Art eines Dokuments soll von einem Sperrfach in eine Art wechseln, die
   * Kosten traegt -- etwa eine als eigene Abrechnung gelesene Datei als
   * Rechnung. Bestaetigt wird das erst mit `sperrfach_gesehen: true`. Die
   * Meldung ist der Satz aus der Weiche, dass aus dem Sperrfach nie eine
   * Kostenzeile entstehen darf; `feld` ist `sperrfach_gesehen`. ADR 0234,
   * Festlegung, ADR 0040.
   */
  | 'sperrfach_verlassen'
  /**
   * Die Aenderung wuerde eine Wohnung loeschen, an der noch etwas haengt:
   * ein Mietverhaeltnis, eine direkt zugeordnete Kostenposition oder ein Betrag
   * je Wohnung. Geloescht wird dann nichts. ADR 0121.
   */
  | 'wohnung_hat_anhang'
  /**
   * Das Speichern wuerde ein Mietverhaeltnis loeschen, an dem eine erfasste
   * Zahlung, eine Mietanpassung oder eine festgehaltene Abrechnung haengt.
   * Gespeichert wird dann nichts. Ein geaenderter Beginn ohne Kennung zaehlt
   * als neues Mietverhaeltnis und laesst das alte wegfallen. ADR 0191.
   */
  | 'mietverhaeltnis_hat_anhang'
  /**
   * Am Objekt haengt eine freigegebene Abrechnung, eine erfasste Zahlung oder
   * eine Mietanpassung. Geloescht wird dann nichts, auch keine Belegdatei.
   * ADR 0191.
   */
  | 'objekt_hat_anhang'
  | 'abrechnung_nicht_gefunden'
  /**
   * Diese Kostenzeile gibt es nicht — oder sie gehoert einem anderen.
   *
   * Beides derselbe Code, und das ist Absicht: wer die zwei Faelle
   * unterscheiden kann, kann Kennungen durchprobieren und erfaehrt, welche
   * vergeben sind. Dieselbe Ueberlegung wie bei `anmeldedaten_falsch`.
   *
   * Bis zum 2026-09-20 warf der Uebungsbestand hier `nicht_gefunden` — einen
   * Code, den dieser Vertrag nie gefuehrt hat. → Issue #110, ADR 0146
   */
  | 'position_nicht_gefunden'
  | 'nicht_rechenbar'
  | 'bereits_freigegeben'
  | 'zustand_unmoeglich'
  // Uebernahme ohne Pruefbildschirm (ADR 0206)
  | 'nicht_klar_gelesen'
  /**
   * Die Handlung nennt einen Fingerabdruck, und das Ergebnis, das der Server
   * jetzt rechnet, hat einen anderen. Die Zahlen haben sich seit dem Oeffnen
   * geaendert; gesetzt und gespeichert wurde nichts. ADR 0231.
   */
  | 'stand_geaendert'
  // Alles Uebrige
  | 'serverfehler';

/**
 * Welcher HTTP-Status zu welchem Code gehoert.
 *
 * Der Status steht **nicht** im Rumpf. Er stand dort bis zum 2026-09-08 als
 * Feld `status`, und an der Abrechnung trug dasselbe Wort zugleich den
 * Freigabezustand: `status: 409` im Fehlerfall, `status: 'geprueft'` im
 * Erfolgsfall. Ein Name, zwei Bedeutungen, in einem Typ.
 */
export const STATUS: Record<Fehlercode, number> = {
  nicht_angemeldet: 401,
  testsitzung_aus: 404,
  zugangsdaten_fehlen: 500,
  anmeldung_gescheitert: 502,
  // 503 und nicht 401: die Sitzung ist nicht abgelehnt, sie war nicht zu
  // pruefen. Die Oberflaeche wiederholt bei 5xx und meldet bei 401 ab.
  anmeldedienst_nicht_erreichbar: 503,
  erneuerung_abgelehnt: 401,
  zu_viele_anmeldeversuche: 429,
  tagesgrenze_erreicht: 429,
  passwort_ungueltig: 422,
  // 401 und nicht 422: die Angaben sind wohlgeformt, sie stimmen nur nicht.
  // Bewusst derselbe Code fuer "Adresse unbekannt" und "Passwort falsch" — wer
  // die beiden Faelle unterscheiden kann, kann Adressen durchprobieren.
  anmeldedaten_falsch: 401,
  // 403: angemeldet ist das Konto, nur nicht freigeschaltet.
  nicht_eingeladen: 403,
  rumpf_ungueltig: 422,
  datei_leer: 422,
  datei_zu_gross: 413,
  typ_nicht_erlaubt: 415,
  nicht_lesbar: 502,
  ablage_gescheitert: 502,
  beleg_nicht_gefunden: 404,
  bereits_bestaetigt: 409,
  // 422 und nicht 415: der Dateityp ist erlaubt, nur nicht hier. Wer 415
  // liest, sucht den Fehler an der Datei statt an der Station.
  passt_nicht_zur_stufe: 422,
  // 409: die Anfrage ist in Ordnung, der Zustand passt nicht zu ihr.
  stufe_nicht_abgeschlossen: 409,
  angaben_unvollstaendig: 422,
  kostenart_unbekannt: 422,
  // 409 und nicht 404: der Beleg ist da, er ist nur der falsche. Wer 404
  // liest, sucht nach einer Kennung, die stimmt.
  falsche_art: 409,
  objekt_nicht_gefunden: 404,
  kaufbewertung_nicht_gefunden: 404,
  name_nicht_gefunden: 404,
  // 409: Objekt und Dokument sind da, die Erkennung passt nur nicht dazu.
  nicht_berichtigbar: 409,
  // 409 und nicht 422: die Angaben sind in Ordnung und koennen richtig sein.
  // Es fehlt die Bestaetigung, dass die Abweichung so gewollt ist.
  flaeche_weicht_ab: 409,
  // 409 aus demselben Grund wie darueber: die Anschrift ist in Ordnung und
  // kann richtig sein. Es fehlt die Bestaetigung, dass ein zweites Gebaeude
  // an derselben Anschrift gemeint ist.
  anschrift_belegt: 409,
  anschrift_weicht_ab: 409,
  // 409: die Angaben sind in Ordnung, der Bestand steht dagegen.
  ueberschneidung: 409,
  // 409 wie `anschrift_belegt`: die Angaben koennen richtig sein, es fehlt
  // die Bestaetigung.
  zusammenlegung_unbestaetigt: 409,
  // 409 wie `zusammenlegung_unbestaetigt`: die Angaben koennen richtig sein,
  // es fehlt die Antwort des Vermieters.
  garage_frage: 409,
  // 409 wie `garage_frage`: die Aenderung kann richtig sein, es fehlt die
  // Bestaetigung des Vermieters.
  einheit_entfernen_frage: 409,
  // 409: der Vertrag ist in Ordnung, nur gehoert er nicht in den Bestand.
  frueherer_vertrag: 409,
  // 422 wie `angaben_unvollstaendig`: es liegt an der Eingabe, und ein
  // zweiter Versuch mit derselben scheitert wieder.
  regel_verletzt: 422,
  // 409 wie `zusammenlegung_unbestaetigt`: die Angaben koennen richtig sein,
  // es fehlt die Antwort des Vermieters.
  auszug_frage: 409,
  // 410: die Kennung war richtig, nur gilt sie nicht mehr. Ein zweiter
  // Versuch scheitert wieder.
  wiederherstellen_abgelaufen: 410,
  // 409 wie `auszug_frage`: die Angaben koennen richtig sein, es fehlt die
  // Antwort des Vermieters.
  betrag_frage: 409,
  sperrfach_verlassen: 409,
  // 409: die Angaben sind in Ordnung, der Bestand steht dagegen.
  wohnung_hat_anhang: 409,
  mietverhaeltnis_hat_anhang: 409,
  objekt_hat_anhang: 409,
  abrechnung_nicht_gefunden: 404,
  position_nicht_gefunden: 404,
  nicht_rechenbar: 409,
  bereits_freigegeben: 409,
  zustand_unmoeglich: 409,
  // 409: die Anfrage ist in Ordnung, nur ist das Blatt nicht durchweg klar
  // gelesen. Uebernommen wird dann auf dem Pruefbildschirm, wie bisher.
  nicht_klar_gelesen: 409,
  // 409: die Anfrage ist in Ordnung, nur gilt sie Zahlen, die es nicht mehr
  // gibt.
  stand_geaendert: 409,
  serverfehler: 500,
};

/** Die gemeinsame Form jeder Absage. */
export type Fehler = {
  ok: false;
  code: Fehlercode;
  /** Ein Satz fuer den Nutzer. Deutsch, ohne Fachbegriffe der Datenbank. */
  meldung: string;
  /** Das Eingabefeld, an dem die Meldung steht, falls es eines gibt. */
  feld?: string;
  /**
   * Welche Ursache das ist, als Kennung aus dem Katalog (lib/meldungen.ts,
   * ADR 0334). Daran erkennt die Oberflaeche den Fall und setzt Stufe und
   * Weg; `meldung` ist dann der Satz aus demselben Katalog. Fehlt, wo eine
   * Absage noch keinen Katalogeintrag hat.
   */
  kennung?: Meldungskennung;
  /** Die Werte, die im Satz zur Kennung vorkommen. */
  werte?: Meldungswerte;
  /**
   * Bei `serverfehler` und `anmeldedienst_nicht_erreichbar`: ob ein neuer Versuch helfen kann (ADR 0334,
   * Schritt 3). true: die Leitung oder ein Dienst war gestoert; false: die
   * Ursache bleibt, Neuladen hilft nicht; null: nicht zu erkennen.
   */
  voruebergehend?: boolean | null;
};

// --- Sitzung -----------------------------------------------------------------

/** Die beiden Testbestaende aus ADR 0046. Bestaende, keine Personen. */
export type Bestand = 'a' | 'b';

export type SitzungAngenommen = {
  ok: true;
  bestand: Bestand;
  token: string;
  /** Unix-Sekunden, wie Supabase sie liefert. Null, wenn unbekannt. */
  laeuft_ab: number | null;
  benutzer_id: string;
  email: string;
};

export type SitzungGelesen = {
  ok: true;
  benutzer_id: string;
  email: string;
};

/**
 * Was die Anmeldung entgegennimmt. ADR 0067.
 *
 * Das Passwort geht durch den Server an Supabase und wird nirgends abgelegt —
 * nicht in einer Zeile, nicht im Protokoll. Was bleibt, ist das Token.
 */
export type Anmeldedaten = {
  email: string;
  passwort: string;
};

/** Die angenommene Anmeldung. Wie SitzungAngenommen, aber ohne Bestand. */
/** Rumpf von `ZUGANG.passwortSetzen`. ADR 0452. */
export type PasswortSetzenAnfrage = {
  passwort: string;
};

export type AnmeldungAngenommen = {
  ok: true;
  token: string;
  /** Unix-Sekunden, wie Supabase sie liefert. Null, wenn unbekannt. */
  laeuft_ab: number | null;
  /**
   * Der Erneuerungsschein. Mit ihm holt `POST /api/anmeldung/erneuern` ein
   * neues Paar, bevor `laeuft_ab` erreicht ist — das Token gilt eine Stunde,
   * die Einrichtung dauert laenger. Er ist einmal gueltig: jede Erneuerung
   * liefert einen neuen, und der alte verfaellt (Rotation, supabase/config.toml).
   * Null, wenn der Dienst keinen ausgegeben hat.
   */
  erneuerung: string | null;
  benutzer_id: string;
  email: string;
};

/**
 * Die Abmeldung am Server. ADR 0396, Issue #699 Punkt 1.
 *
 * Rumpf `{ erneuerung? }`, das Token im Kopf wie bei jeder Anfrage, beides
 * freiwillig. Beendet wird die Sitzung dieses Geraets (`scope=local`, Lasse
 * 2026-10-18, Entscheidung 10), andere Geraete bleiben angemeldet. Ist das
 * Token abgelaufen, nimmt der Server den Erneuerungsschein, holt damit ein
 * frisches und beendet die Sitzung mit diesem.
 *
 * `widerrufen: false` heisst: der Server hatte nichts, womit er die Sitzung
 * beenden koennte -- weder ein gueltiges Token noch einen gueltigen Schein.
 * Dann ist sie am Server schon beendet oder nur noch mit einem Schein zu
 * erreichen, den der Browser nicht mehr hat. Die Oberflaeche raeumt in jedem
 * Fall danach auf.
 */
export type AbmeldungAngenommen = {
  ok: true;
  widerrufen: boolean;
};

// --- Klickspur (ADR 0441) ---------------------------------------------------

/**
 * Ein Ereignis der Klickspur. Pflicht sind `t`, die Uhr des Geraets in
 * Millisekunden seit 1970, und `art`, etwa `seite`, `klick`, `maus`,
 * `scrollen`, `feld_betreten`, `feld_verlassen`, `zeichen`, `geloescht`,
 * `abgeschickt`, `zurueck`, `fehler`, `fenster`, `start`. Alles Weitere legt die
 * Seite fest, die festhaelt.
 *
 * **Passwortfelder:** ein Ereignis an einem solchen Feld traegt
 * `feldtyp: 'password'`. Der Server nimmt ihm dann `zeichen`, `wert` und
 * `text` ab, bevor er es ablegt (ADR 0441, Punkt 3). Die Seite schickt sie
 * trotzdem besser gar nicht erst.
 */
export type Klickereignis = {
  t: number;
  art: string;
  feldtyp?: string;
  [weiteres: string]: unknown;
};

/**
 * Ein Paket der Klickspur: was sich seit dem letzten Senden gesammelt hat.
 * `sitzung` ist eine Kennung je Sitzung im Browser (eine UUID), `folge` die
 * laufende Nummer des Pakets darin, ab 0. Hoechstens `KLICKSPUR_GRENZEN`.
 */
export type Klickpaket = {
  sitzung: string;
  folge: number;
  ereignisse: Klickereignis[];
};

export const KLICKSPUR_GRENZEN = {
  ereignisseJePaket: 2_000,
  /** Der Rumpf als JSON, in Bytes. */
  bytesJePaket: 256 * 1024,
} as const;

/** Was an einem Passwortfeld nie festgehalten wird (ADR 0441, Punkt 3). */
const PASSWORTFELD_OHNE = ['zeichen', 'wert', 'text'] as const;

/**
 * Ob eine Beschriftung ein Passwortfeld nennt.
 *
 * Der zweite Riegel neben dem Typ des Felds (#1548): mit „Passwort anzeigen“
 * ist ein Passwortfeld fuer den Browser ein Textfeld, und am Typ allein ging
 * dann jedes Zeichen in die Spur.
 */
export function nenntPasswort(beschriftung: unknown): boolean {
  return typeof beschriftung === 'string' && /passwort|password|kennwort/i.test(beschriftung);
}

/**
 * Ein Ereignis der Klickspur ohne alles, was ein Passwort tragen koennte.
 *
 * Ein Passwortfeld ist eines mit `feldtyp: "password"` oder mit einer
 * Beschriftung, die ein Passwort nennt. Es verliert Zeichen, Wert und Text und
 * traegt danach `feldtyp: "password"`. Aus einem abgeschickten Formular
 * (`felder`) faellt jedes Feld weg, dessen Beschriftung ein Passwort nennt.
 * Gilt im Browser vor dem Puffer und am Server noch einmal. Unveraendert kommt
 * dasselbe Objekt zurueck.
 */
export function klickereignisOhnePasswort(e: Klickereignis): Klickereignis {
  let rest: Klickereignis | null = null;
  if (e.feldtyp === 'password' || nenntPasswort(e.feld)) {
    rest = { ...e, feldtyp: 'password' };
    for (const schluessel of PASSWORTFELD_OHNE) delete rest[schluessel];
  }
  const felder = e.felder;
  if (felder && typeof felder === 'object' && !Array.isArray(felder) && Object.keys(felder).some(nenntPasswort)) {
    rest ??= { ...e };
    rest.felder = Object.fromEntries(Object.entries(felder).filter(([name]) => !nenntPasswort(name)));
  }
  return rest ?? e;
}

/** `angenommen`: so viele Ereignisse sind abgelegt. */
export type KlickpaketAngenommen = {
  ok: true;
  angenommen: number;
};

// --- Feedback (ADR 0442) ----------------------------------------------------

/** Das gewaehlte Element: was darauf steht, welche Art, wo es liegt (Pixel). */
export type Feedbackelement = {
  beschriftung: string | null;
  art: string;
  lage: { x: number; y: number; breite: number; hoehe: number };
};

/**
 * Ein Feedback. Ohne `element` ist es allgemein. `klickspur` verweist auf das
 * letzte Paket der Klickspur vor dem Feedback (ADR 0441): Sitzung und Folge.
 * `geraet_zeit` ist die Uhr des Geraets in Millisekunden seit 1970.
 */
export type Feedbackeingang = {
  text: string;
  seite: string;
  element?: Feedbackelement | null;
  fenster?: { breite: number; hoehe: number } | null;
  klickspur?: { sitzung: string; folge: number } | null;
  geraet_zeit?: number | null;
};

export const FEEDBACK_GRENZEN = {
  zeichenImText: 5_000,
  zeichenInSeite: 500,
  zeichenInBeschriftung: 300,
} as const;

export type FeedbackAngenommen = { ok: true };

// --- Beleg -------------------------------------------------------------------

/**
 * Woher die gelesenen Angaben stammen. Wortgleich mit `Herkunft` in
 * `lib/beleg/verarbeitung.ts`; die Zusage darunter haelt beide zusammen.
 *
 * Die Oberflaeche zeigt daran, wie sicher ein Vorschlag ist: `xml` kommt aus
 * einer maschinenlesbaren Rechnung und ist exakt, `modell` ist gelesen und
 * gegengerechnet, `ohne-bildquelle` heisst, dass die Aufteilung von Hand
 * einzutragen ist.
 *
 * `nur-eingeordnet` kam mit ADR 0073 dazu und ist **kein Fehler**: das Blatt
 * ist erkannt, und es war nichts weiter daraus zu holen. Ein Kontoauszug, ein
 * Angebot, die eigene ausgehende Abrechnung — sie duerfen keine Kostenzeile
 * erzeugen, und ein zweiter Lesedurchgang kostet Geld ohne Ertrag. Die
 * Oberflaeche zeigt hier die Art und keinen Mangel.
 */
export type Herkunft =
  | 'abgelehnt' | 'xml' | 'xml-und-modell' | 'modell' | 'ohne-bildquelle'
  | 'nur-eingeordnet' | 'modellfehler'
  /** Aus mehreren Seiten vereinigt, nur am Kopf eines Dokuments. ADR 0088. */
  | 'zusammengefuehrt';

/**
 * Ab welcher Wortsicherheit ein gelesenes Feld als klar gilt.
 *
 * Gesetzt, nicht gemessen. ADR 0037, 0042 und 0083 lassen die Zahl
 * ausdruecklich offen — "an Sollwerten, die es noch nicht gibt". Dieselbe Zahl
 * steht in Lasses Messwerkzeug (`scripts/messe-extraktion.mjs`).
 *
 * Bis zum 2026-09-18 wohnte sie in `components/blattpruefer.tsx` mit dem
 * Zusatz "sie steht genau einmal, hier". Das galt, solange nur die Oberflaeche
 * sie brauchte. Seit die Benennung der Dokumente auf dem Server entscheidet,
 * ob ein Feld sicher genug fuer einen Namen ist, brauchen beide Seiten
 * dieselbe Zahl — und der Vertrag ist der Ort, an dem eine Zahl steht, die
 * beide Seiten binden soll. Die Oberflaeche reicht sie von hier weiter, damit
 * "genau einmal" wahr bleibt. → ADR 0113
 *
 * Wer sie misst, aendert diese Zeile und hakt den offenen Punkt in ADR 0091 ab.
 */
export const SCHWELLE_KLAR = 0.9;

/**
 * Die neunzehn Dokumentarten: sechzehn aus ADR 0040, die Mietanpassung aus
 * ADR 0085, die Hausgeldabrechnung aus ADR 0242 und der Wirtschaftsplan aus
 * ADR 0250. Seit Migration 0019 eine Spalte, seit 0033 mit der siebzehnten,
 * seit 0070 mit der achtzehnten, seit 0080 mit der neunzehnten.
 *
 * Nur sieben davon tragen Kosten, seit ADR 0242 mit der Hausgeldabrechnung. `eigene_abrechnung`, `mietvertrag`,
 * `mietanpassung`, `angebot`, `kontoauszug` und `wirtschaftsplan` duerfen **nie** eine
 * Kostenzeile erzeugen, auch wenn Betraege darauf stehen; welche Art wozu
 * gehoert, fuehrt `lib/beleg/feldverzeichnis.ts`.
 */
export type Dokumentart =
  | 'rechnung' | 'abschlagsrechnung' | 'gebuehrenbescheid' | 'versicherungsbeitrag'
  | 'mahnung' | 'messdienstabrechnung' | 'hausgeldabrechnung' | 'leistungsnachweis' | 'lieferschein'
  | 'informationsblatt' | 'eigene_notiz' | 'eigene_abrechnung' | 'mietvertrag'
  | 'mietanpassung' | 'angebot' | 'kontoauszug' | 'wirtschaftsplan' | 'sonstiges' | 'unlesbar';

export type ArtWieImBelegweg =
  Sicher<Gleich<Dokumentart, import('./beleg/feldverzeichnis.ts').Dokumentart>>;

/**
 * Wie eine Dokumentart heisst, wenn ein Mensch sie liest.
 *
 * Steht hier und nicht in der Oberflaeche, weil **beide Seiten** sie brauchen.
 * `Fehler.meldung` verspricht weiter unten "Deutsch, ohne Fachbegriffe der
 * Datenbank" — und bis zum 2026-09-20 brach der Server dieses Versprechen an
 * genau einer Stelle: die Absage der Abrechnungsuebernahme setzte den rohen
 * Spaltenwert in den Satz und schickte dem Vermieter "ist als
 * messdienstabrechnung eingeordnet". Das Wort kommt auf keinem seiner
 * Bildschirme vor. → Issue #114, ADR 0146
 *
 * Die Oberflaeche reicht diese Liste weiter, statt sie ein zweites Mal zu
 * fuehren: dasselbe Muster wie `SCHWELLE_KLAR` und aus demselben Grund.
 */
export const DOKUMENTART_TEXT: Record<Dokumentart, string> = {
  rechnung: 'Rechnung',
  abschlagsrechnung: 'Abschlagsrechnung',
  gebuehrenbescheid: 'Gebührenbescheid',
  versicherungsbeitrag: 'Versicherungsbeitrag',
  mahnung: 'Mahnung',
  messdienstabrechnung: 'Messdienstabrechnung',
  hausgeldabrechnung: 'Hausgeldabrechnung',
  leistungsnachweis: 'Leistungsnachweis',
  lieferschein: 'Lieferschein',
  informationsblatt: 'Informationsblatt',
  eigene_notiz: 'eigene Notiz',
  eigene_abrechnung: 'eigene Abrechnung',
  mietvertrag: 'Mietvertrag',
  mietanpassung: 'Mietanpassung',
  angebot: 'Angebot',
  kontoauszug: 'Kontoauszug',
  wirtschaftsplan: 'Wirtschaftsplan',
  sonstiges: 'Sonstiges',
  unlesbar: 'nicht lesbar',
};

/**
 * Die Arten, die der Vermieter fuer ein Dokument bestaetigen kann, in der
 * Reihenfolge von `DOKUMENTART_TEXT`. Alle bis auf `unlesbar`: das sagt etwas
 * ueber die Aufnahme und nicht ueber die Art, und der Weg dafuer bleibt "neu
 * aufnehmen". ADR 0234. Welche davon die Oberflaeche anbietet -- alle oder nur
 * die naheliegenden --, entscheidet sie (ADR 0234, Offene Punkte).
 */
export const BESTAETIGBARE_ARTEN: readonly Dokumentart[] =
  (Object.keys(DOKUMENTART_TEXT) as Dokumentart[]).filter((a) => a !== 'unlesbar');

/**
 * Die Beschriftung zu einer Dokumentart, auch wenn sie als blosses `string`
 * aus der Datenbank kommt.
 *
 * Faellt auf den rohen Wert zurueck, statt zu werfen. Greifen kann der
 * Rueckfall nur, wenn das Enum der Datenbank und diese Liste auseinander
 * gelaufen sind — und dann ist der rohe Wert die ehrlichste Auskunft, die zu
 * haben ist. Eine Absage, die gar nicht erst herauskommt, waere schlechter als
 * eine mit einem haesslichen Wort darin.
 */
export function dokumentartText(art: string): string {
  return Object.prototype.hasOwnProperty.call(DOKUMENTART_TEXT, art)
    ? DOKUMENTART_TEXT[art as Dokumentart]
    : art;
}

/**
 * Welches Haus die Software auf dem Beleg erkannt hat.
 *
 * `null` heisst: keines oder mehr als eines. Ein falscher Vorschlag ist
 * schlechter als keiner, weil er wie eine Antwort aussieht. Siehe ADR 0065.
 */
export type Objektvorschlag = {
  objekt_id: string;
  grund: 'strasse_und_hausnummer' | 'strasse_hausnummer_und_plz';
  /**
   * Die Strasse ist nicht buchstabengleich, sondern nur bis auf Lesefehler
   * erkannt (ADR 0213; beim Belegeingang seit ADR 0228). **Nur die Strasse:** die
   * Oberflaeche begruendet das Feld mit "Die Straße ist nur fast gleich".
   * Abweichungen von Postleitzahl und Ort stehen allein in `plz_abweichend`,
   * `ort_abweichend` und im Satz. Optional, weil der Nachbau es nicht immer
   * liefert.
   */
  ungefaehr?: boolean;
  /** Woran es erkannt wurde und was abweicht, als Satz. Vertrag und Belegeingang, ADR 0228. */
  satz?: string;
  /**
   * Der Ort weicht ab (ADR 0228; zuerst der Ort mit Stadtteil, ADR 0223), und
   * Strasse und Hausnummer haben entschieden. `gelesen` ist der Ort aus dem
   * Dokument, `bestand` der am Objekt. `ungefaehr` bleibt davon unberuehrt: der
   * Grund ist der Ort, nicht die Strasse, und der Ort steht hier und im Satz.
   * Sonst null. Beim Belegeingang nur, wenn Postleitzahl und Ort unmittelbar
   * hinter der Anschrift stehen.
   */
  ort_abweichend?: { gelesen: string; bestand: string } | null;
  /** Ebenso die Postleitzahl, wenn sie abweicht. ADR 0228. Sonst null. */
  plz_abweichend?: { gelesen: string; bestand: string } | null;
  /** Nur fast passend erkannt, beim Belegeingang (ADR 0511). Sonst fehlend. */
  fast_passend?: true;
};

export type VorschlagWieImBelegweg =
  Sicher<Gleich<Objektvorschlag, import('./beleg/objektzuordnung.ts').Objektvorschlag>>;

// --- Erkennung, ADR 0294 -------------------------------------------------------
//
// Was ein Dokument im Bestand wiedererkennen laesst, kommt an jeder Stelle in
// derselben Form: sicher, nicht sicher oder mehrere, jeweils mit Grund. Heute
// gibt es sie fuer das Objekt (Issue #729, `sucheHaus` in lib/anschrift.ts)
// und, als Grund ohne Vorschlag, fuer das Mietverhaeltnis eines
// Mieterhoehungsschreibens (Issue #741, `naechstesMietverhaeltnis` in
// lib/mietanpassung.ts), und seit Issue #740 fuer die Einheit
// (`erkenneWohnung` in lib/beleg/wiedererkennung.ts, `Wohnungserkennung`).
// Das Mietverhaeltnis uebernimmt sie mit seinen eigenen Merkmalen in `feld`;
// dafuer ist `Erkennung` offen fuer andere Merkmale.

/** Die drei Antworten aus ADR 0294, Punkt 2. */
export type Erkennungsantwort = 'sicher' | 'nicht_sicher' | 'mehrere';

/** Die Merkmale einer Anschrift, an denen ein Objekt erkannt wird (ADR 0228). */
export type Anschriftsmerkmal = 'strasse' | 'hausnummer' | 'plz' | 'ort';

/**
 * Die Merkmale, an denen ein Mieterhoehungsschreiben seinem Mietverhaeltnis
 * zugeordnet wird (ADR 0226, `istTreffer` in lib/mietanpassung.ts): der
 * Empfaenger, die Anschrift und das Datum. Dazu `ende`: das Schreiben gilt
 * nach dem Ende des Mietverhaeltnisses. Issue #741.
 *
 * Die Werte einer Abweichung: `empfaenger` die Namen, je „Vorname Nachname“,
 * mit Komma getrennt; `anschrift` Strasse, Hausnummer, Postleitzahl und Ort
 * in einer Zeile; `datum` das Datum des Schreibens gegen den Beginn des
 * Mietverhaeltnisses und `ende` sein „gilt ab“ gegen das Ende, beide als
 * JJJJ-MM-TT. Fehlt ein Wert, ist er leer.
 */
export type Schreibenmerkmal = 'empfaenger' | 'anschrift' | 'datum' | 'ende';

/**
 * Das Merkmal, an dem eine Einheit erkannt wird (Issue #740): ihre Lage, wie
 * sie das Dokument nennt und wie sie im Bestand steht. Die Werte einer
 * Abweichung sind Bezeichnung und Etage in einer Zeile, mit Komma getrennt,
 * so wie sie dastehen ("Wohnung 3" gegen "1. OG links"). Fehlt eine Lage auf
 * dem Dokument, ist `gelesen` leer.
 */
export type Lagemerkmal = 'lage';

/**
 * Die Erkennung einer Einheit in einem Objekt, nach der einen Regel
 * `erkenneWohnung` (lib/beleg/wiedererkennung.ts, ADR 0294, Issue #740).
 *
 * Zusaetzlich zu `Erkennung`:
 * - `nicht_sicher` **ohne** Kandidat heisst: "neu anlegen" ist vorzuwaehlen.
 *   Das ist so, wenn das Objekt noch keine Einheit hat (Lasse, 2026-10-05),
 *   und beim Mietvertrag, wenn jede Einheit des Objekts eindeutig
 *   widerspricht, etwa "EG links" gegen nur "DG" (Lasse, 2026-10-07). Sonst
 *   nennt die Antwort die naechstliegende (`nicht_sicher` mit Kandidat) oder
 *   mehrere.
 * - `berichtigen` ist immer falsch: an der Einheit wird nichts berichtigt.
 * - `bestaetigt` ist `['lage']`, wo die Lage ohne Abweichung passt, sonst leer.
 * - `sonst` ist `neu_anlegen` beim Mietvertrag, aus dem eine Einheit entstehen
 *   kann, und `anderes_waehlen` bei Abrechnung und Messdienst.
 */
export type Wohnungserkennung = Erkennung<Lagemerkmal>;

/**
 * Eine Angabe, die zwischen Dokument und Bestand abweicht, mit beiden Werten.
 * `gelesen` steht im Dokument, `bestand` am Objekt (oder an der Sache, um die
 * es geht).
 */
export type Abweichung<M extends string = Anschriftsmerkmal> = {
  feld: M;
  gelesen: string;
  bestand: string;
};

/**
 * Was die Erkennung einer Sache ergeben hat. ADR 0294, Punkt 2 und 3.
 *
 * - **sicher**: `kandidat` ist der Treffer, `satz` sagt, woran er erkannt ist.
 *   Die Seite belegt ihn vor. Weicht eine Angabe ab (beim Objekt: nur die
 *   Postleitzahl, nur der Ort, oder die Strasse ist nur fast gleich), steht
 *   sie in `abweichungen` und gehoert deutlich daneben.
 * - **nicht_sicher**: das Feld bleibt leer. `kandidat` ist der naechstliegende
 *   Treffer, wenn es einen gibt, `abweichungen` sagt, welche Angabe abweicht,
 *   mit beiden Werten, und `satz` sagt es in Worten. Ohne Kandidat (keine
 *   Anschrift gelesen, keines liegt nah) ist `kandidat` null; dann darf neu
 *   angelegt werden.
 * - **mehrere**: `kandidaten` sind die zur Wahl, in der Reihenfolge des
 *   Bestands, und `kandidat` ist null. Vorbelegt ist keiner.
 *
 * `berichtigen`: die Seite bietet an, die abweichende Angabe am Kandidaten zu
 * berichtigen, weil die im Bestand die falsche sein kann. Beim Objekt nur fuer
 * Postleitzahl und Ort, und nur ueber `objektAnschriftBerichtigen` mit der
 * Kennung des Dokuments; **nie ueber `PUT /api/objekte/[id]`**, das das ganze
 * Objekt samt Einheiten ersetzt. Der Server entscheidet, ob es angeboten
 * wird, die Oberflaeche nicht. Lasse, 2026-10-06 (ADR 0294, Folgen).
 *
 * `sonst`: der zweite Weg, den die Seite neben dem Vorschlag immer anbietet.
 * `neu_anlegen`, wo aus dem Dokument ein Objekt entstehen kann (der
 * Mietvertrag); `anderes_waehlen`, wo nie eines entsteht (Abrechnung,
 * Rechnung): dort waehlt der Vermieter ein anderes seiner Objekte. Lasse,
 * 2026-10-06.
 */
export type Erkennung<M extends string = Anschriftsmerkmal> = {
  antwort: Erkennungsantwort;
  kandidat: string | null;
  kandidaten: string[];
  satz: string;
  abweichungen: Abweichung<M>[];
  /**
   * Was beim Kandidaten ohne Abweichung und ohne Lesefehler gleich ist, etwa
   * `['strasse', 'hausnummer', 'plz']`. Leer ohne Kandidat. Daran haengt, ob
   * ein abweichender Ort ohne Pruefseite anhaelt (Lasse, 2026-10-06: nur ohne
   * bestaetigte Postleitzahl und bei einer anderen Stadt).
   */
  bestaetigt: M[];
  berichtigen: boolean;
  sonst: 'neu_anlegen' | 'anderes_waehlen';
};

/**
 * Zu welchem Objekt ein Dokument ohne Objekt passt, in einem Wort. Issue #794.
 *
 * Abgeleitet aus `objekt_erkennung` (ADR 0294) und der Anschrift, die das
 * Dokument fuer sein Objekt nennt (`gelesene_anschrift`), damit keine Seite
 * selbst deuten muss, was „nicht sicher ohne Kandidat“ heisst:
 *
 * - `sicher`: ein Objekt, erkannt an der Anschrift. Die Seite darf es
 *   vorbelegen (ADR 0294, Punkt 3).
 * - `nicht_sicher`: ein naheliegendes Objekt (`objekt_erkennung.kandidat`),
 *   aber etwas weicht ab. Das Feld bleibt leer.
 * - `mehrere`: die Anschrift passt auf mehrere Objekte. Das Feld bleibt leer.
 * - `keines`: das Dokument nennt eine Anschrift (`gelesene_anschrift`), und
 *   sie passt zu keinem Objekt im Konto, auch wenn es nur eines gibt. Nur hier
 *   fragt die Seite, ob es zu einem anderen Haus gehoert (Lasse, 2026-10-07:
 *   diesem Haus zuordnen, entfernen oder Haus anlegen).
 * - `unbekannt`: es ist nichts zu sagen. Das Dokument nennt keine Anschrift,
 *   die erkennbar die seines Objekts ist oder einem Objekt nahe kommt, es ist
 *   kein Text abgelegt, das Konto hat noch kein Objekt, oder die Lesungen
 *   waren nicht zu holen. Das Feld bleibt leer, und die Seite fragt nicht
 *   nach einem anderen Haus.
 *
 * Eine gekennzeichnete Anschrift geht vor: passt sie zu keinem Objekt, ist es
 * `keines`, auch wenn anderswo im Text ein eigenes Haus steht.
 */
export type Objektfall = 'sicher' | 'nicht_sicher' | 'mehrere' | 'keines' | 'unbekannt';

/** Was `objektAnschriftBerichtigen` erwartet: das Dokument, nach dem berichtigt wird. */
export type AnschriftBerichtigung = { beleg_id: string };

/** Was `objektAnschriftBerichtigen` zurueckgibt. */
export type AnschriftBerichtigt = {
  ok: true;
  objekt_id: string;
  /** Was uebernommen ist, ohne die Werte. */
  berichtigt: ('plz' | 'ort')[];
  /**
   * Die Erkennung fuer das Dokument danach, neu gerechnet: im Regelfall
   * `sicher` ohne Abweichung. Null, wenn sie sich nicht neu rechnen liess;
   * die Berichtigung gilt trotzdem.
   */
  erkennung: Erkennung | null;
};

export type ErkennungWieInDerRegel =
  Sicher<Gleich<Erkennung, import('./anschrift.ts').Hauserkennung>>;

// --- Gezielte Rueckfragen, ADR 0297 ---------------------------------------------
//
// Bis zu drei offene Punkte eines gelesenen Mietvertrags oder einer eigenen
// Abrechnung fragt die Anwendung einzeln, statt die Pruefseite zu oeffnen
// (Issue #744). Die Regel steht in lib/rueckfragen.ts, die Antworten liegen
// wie die Antworten auf Hinweise am Kopf des Dokuments (`beleg.hinweis_antworten`,
// ADR 0256), unter eigenen Arten.

/**
 * Die drei Arten von Rueckfragen.
 *
 * - `rueckfrage_haus`: welches Objekt das Dokument meint, wenn die Erkennung
 *   (ADR 0294) es nicht sicher sagt.
 * - `rueckfrage_weg`: nur nach der Antwort `neu` auf die Objektfrage eines
 *   Mietvertrags, ob das neue Objekt in einer Eigentuemergemeinschaft liegt
 *   (ADR 0149). Sie zaehlt nicht gegen die Grenze.
 * - `rueckfrage_wert`: ein einzelner Wert, der unsicher oder gar nicht
 *   gelesen ist. Seit Issue #752 auch der fehlende Vor- oder Nachname einer
 *   weiteren Person im Vertrag (`feld` wie im Feldabgleich, `mieter.2.vorname`).
 * - `rueckfrage_erhoehung` (Issue #752): ob ein Mieterhoehungsschreiben zu
 *   diesem Vertrag gehoert, je Schreiben eine. `ja` nimmt es mit dem Vertrag
 *   als bestaetigte Erhoehung mit, wie der Haken auf der Pruefseite; `nein`
 *   laesst es ohne Zuordnung (ADR 0227).
 * - `rueckfrage_doppel` (Issue #752): dieselbe Datei liegt schon als anderes
 *   Dokument im Konto. `ja` uebernimmt trotzdem; `nein` uebernimmt nicht, und
 *   der Stand ist danach die Pruefseite, bis die Kopie entfernt ist.
 * - `rueckfrage_wohnung` (ADR 0351, Issue #912): die Lage des Vertrags trifft
 *   auf eine Wohnung, in der schon ein anderer Vertrag steht, und die Wohnung
 *   ist nicht sicher erkannt. Statt der Pruefseite die Frage, ob es dieselbe
 *   Wohnung ist (`wohnung`). `ja`: dieselbe; `andere` mit der Kennung einer
 *   Wohnung aus `wohnungen` als `wert`; `neu`: eine neue Wohnung. Welcher
 *   Vertrag der fruehere ist, folgt aus den Beginndaten; der fruehere wird
 *   Vormieter.
 *
 * Seit ADR 0522 (Issue #1742) an einem Kostendokument dazu:
 * - `rueckfrage_kostenart`: die Kostenart einer Gruppe von Positionen mit
 *   derselben offenen Kostenart (`positionen`). `stimmt` (nur, wo `gelesen`
 *   einen Code traegt) oder `anders` mit einem Code aus dem Katalog als
 *   `wert`; `kandidaten` nennt die Codes einer mehrdeutigen Zeile.
 * - `rueckfrage_umlegbar`: die Rueckfrage zur Umlagefaehigkeit (ADR 0317,
 *   ADR 0495) je Kostenart, `umlagefaehig` oder `nicht_umlagefaehig`.
 * - `rueckfrage_vertrag`: die Vertragsfrage (ADR 0482, ADR 0495, Punkt 3),
 *   `umlegen` oder `nicht_umlegen`. Die Antwort geht wie ueber
 *   `vertragsfrageBeantworten` an die Mietverhaeltnisse.
 * - `rueckfrage_seiten` (ADR 0523): eine fehlende Seite, `nachreichen` oder
 *   `so_uebernehmen`. `so_uebernehmen` klickt die Luecke weg; `nachreichen`
 *   haelt an (`haelt`).
 * - `rueckfrage_doppelverdacht`: dieselbe Rechnung wie ein anderes Dokument
 *   (`dokument_id`)? `ja` heisst dasselbe und fuehrt auf die Pruefmaske,
 *   `nein` uebernimmt. Anders als bei `rueckfrage_doppel`.
 */
export type Rueckfrageart =
  | 'rueckfrage_haus' | 'rueckfrage_weg' | 'rueckfrage_wert' | 'rueckfrage_erhoehung' | 'rueckfrage_doppel'
  | 'rueckfrage_wohnung' | 'rueckfrage_frueher'
  | 'rueckfrage_kostenart' | 'rueckfrage_umlegbar' | 'rueckfrage_vertrag' | 'rueckfrage_seiten' | 'rueckfrage_doppelverdacht';

/**
 * Eine Wohnung zur Wahl in der Rueckfrage zur Wohnung (ADR 0351): ihre
 * Bezeichnung, wie sie im Bestand steht, und der Mieter des juengsten
 * Mietverhaeltnisses mit dessen Beginn, damit der Vermieter sie wiedererkennt.
 * `mieter` und `beginn` null: die Wohnung hat keines.
 */
export type Wohnungswahl = { einheit_id: string; name: string; mieter: string | null; beginn: string | null };

/** Ein Objekt zur Wahl, mit dem Namen, wie ihn die Dokumentnamen fuehren. */
export type Objektwahl = { objekt_id: string; name: string };

/**
 * Eine Postleitzahl, die ein anderes Dokument derselben Anschrift klar
 * gelesen nennt, fuer einen Vertrag, der bei der Anschrift des Objekts keine
 * nennt (ADR 0390, Issue #911). Ein Vorschlag, nie der Wert.
 *
 * - `wert`: fuenf Ziffern.
 * - `beleg_id`: das andere Dokument (sein Blatt zeigt
 *   `GET /api/belege/[id]/blatt`).
 * - `ausschnitt`: die Zeile mit der Anschrift dort, wie gelesen, oder null.
 * - `satz`: der Satz aus dem Katalog (`plz_aus_anderem_dokument`), ein
 *   Platzhalter fuer die Meldungsdurchsicht.
 */
export type Plzvorschlag = { wert: string; beleg_id: string; ausschnitt: string | null; satz: string };

/**
 * In welcher Form eine Antwort `anders` ihren Wert traegt:
 * `datum` JJJJ-MM-TT, `zeitraum` JJJJ-MM-TT/JJJJ-MM-TT, `cent` ganze Cent
 * als Ziffern (beim Ergebnis mit Minus fuer ein Guthaben), `text` ein nicht
 * leerer Text.
 */
export type Wertform = 'datum' | 'zeitraum' | 'cent' | 'text';

/** Eine gespeicherte Antwort auf eine Rueckfrage. */
export type Rueckfrageantwort = {
  antwort: string;
  /**
   * Bei `rueckfrage_haus` mit `dieses` die Kennung des Objekts, bei
   * `rueckfrage_wert` mit `anders` der richtige Wert in seiner `form`.
   * Sonst null.
   */
  wert: string | null;
  am: string;
};

/**
 * Eine gezielte Frage an den Vermieter. ADR 0297.
 *
 * `schluessel` ist Art und Bezug wie bei den Hinweisen (ADR 0256): der Bezug
 * nennt, was gelesen ist. Wird anders gelesen, gilt die Antwort nicht mehr,
 * und die Frage kommt neu.
 *
 * Die Antworten je Art (`antworten`):
 * - Objekt: `dieses` mit der Kennung eines Objekts aus `auswahl` als `wert`
 *   ("Ja, dieses Objekt" heisst `dieses` mit `kandidat`), beim Mietvertrag
 *   zusaetzlich `neu` (`Erkennung.sonst` ist `neu_anlegen`), bei der eigenen
 *   Abrechnung `keines` ("keines davon"), das auf die Pruefseite fuehrt. "Am Objekt berichtigen" ist keine Antwort: es geht ueber
 *   den Weg zum Berichtigen, und danach stellt sich die Frage von selbst nicht
 *   mehr. Angeboten wird es, wenn `berichtigen` wahr ist.
 * - Eigentuemergemeinschaft: `ja` oder `nein`.
 * - Wert: `stimmt` (nur, wenn etwas gelesen ist) oder `anders` mit dem
 *   richtigen Wert. Seit ADR 0345 beim Ende des Mietverhaeltnisses (`ende`)
 *   und bei einer weiteren Person (`mieter.2` ...) dazu `keines`, ohne Wert:
 *   kein Ende, die Person gehoert nicht dazu.
 * - Erhoehungsschreiben und dieselbe Datei: `ja` oder `nein`, ohne Wert.
 */
export type Rueckfrage = {
  schluessel: string;
  art: Rueckfrageart;
  /**
   * Woran die Frage haengt: `objekt`, `ist_weg`, beim Mietvertrag ein Feld
   * des Vorschlags (`beginn`, `mieter_vorname`, ...), bei der Abrechnung
   * `abrechnungszeitraum`, `gesamtkosten`, `vorauszahlung` oder `saldo`.
   * Dieselben Namen wie die Fundstellen, damit die Oberflaeche die Stelle im
   * Dokument zeigen kann. Seit Issue #752 dazu: `mieter.2.vorname`,
   * `mieter.2.nachname` (die zweite Person der Liste `mieter` im Vorschlag,
   * Namen wie im Feldabgleich), `mietanpassungen` (die Liste im Vorschlag;
   * welches Schreiben, sagt `dokument_id`) und `dieselbe_datei`.
   */
  feld: string;
  /** Die Frage als Satz. Die Wortwahl der Knoepfe liegt bei der Oberflaeche. */
  satz: string;
  /**
   * Beim Objekt: warum gefragt wird, als eigener Satz neben der Frage, etwa
   * "Straße bis auf einen Buchstaben gleich. Hausnummer und Postleitzahl
   * stimmen überein." Bis zum 2026-10-10 stand er vorn in `satz`; Lasse will
   * nur die Frage lesen (Issue #922, Notiz 44). Ob und wie klein er
   * erscheint, entscheidet die Oberflaeche; die Werte selbst stehen in
   * `abweichungen`. Null, wo es nichts zu begruenden gibt, und bei jeder
   * anderen Art. Freiwillig, damit aeltere Staende und Nachbauten ohne ihn
   * gelten.
   */
  begruendung?: string | null;
  /** Beim Wert: wie gelesen, in der `form` der Antwort. Null: nichts gelesen. Sonst null. */
  gelesen: string | null;
  /** Beim Wert die Form des richtigen Werts, sonst null. */
  form: Wertform | null;
  /** Beim Objekt das naechstliegende, nicht gewaehlt. Null bei mehreren oder keinem. */
  kandidat: Objektwahl | null;
  /**
   * Beim Objekt die Objekte zur Wahl: die Kandidaten zuerst, dann die uebrigen
   * eigenen. Sonst leer.
   */
  auswahl: Objektwahl[];
  /** Beim Objekt, was abweicht, mit beiden Werten (ADR 0294). Sonst leer. */
  abweichungen: Abweichung[];
  /** Beim Objekt: ob "Am Objekt berichtigen" angeboten wird (ADR 0294). */
  berichtigen: boolean;
  /** Die zulaessigen Antworten. */
  antworten: readonly string[];
  /** Die gegebene Antwort, oder null. */
  antwort: Rueckfrageantwort | null;
  /** Ob sie gegen die Grenze von drei zaehlt. Falsch nur bei `rueckfrage_weg`. */
  zaehlt: boolean;
  /**
   * Das Dokument, auf das die Frage zeigt: bei `rueckfrage_erhoehung` das
   * Schreiben (sein Blatt zeigt `GET /api/belege/[id]/blatt`), bei
   * `rueckfrage_doppel` das andere Dokument mit derselben Datei
   * (`DieselbeDatei.beleg_id`). Sonst null. Freiwillig, damit aeltere Staende
   * und Nachbauten ohne sie gelten; der Server schickt es bei diesen beiden
   * Arten immer. Issue #752.
   */
  dokument_id?: string | null;
  /**
   * Bei `rueckfrage_wohnung` die Wohnung, nach der gefragt wird, mit dem
   * Mieter des anderen Vertrags. Sonst null oder fehlend. ADR 0351.
   *
   * Bei `rueckfrage_frueher` (#913, #1150) die Einheit, deren frueherer
   * Vertrag das waere, mit dem Mieter und Beginn des Nachfolgers. Antworten
   * `ja` und `nein`, ohne Wert. Auf `ja` legt der Server den Vertrag als
   * frueheren ab (`legeAlsFruehererVertragAb`), auf `nein` kommt die
   * Pruefseite.
   */
  wohnung?: Wohnungswahl | null;
  /**
   * Bei `rueckfrage_wohnung` die anderen Wohnungen des Hauses fuer `andere`,
   * ohne die aus `wohnung` und ohne Garagen. Sonst leer oder fehlend.
   */
  wohnungen?: Wohnungswahl[];
  /**
   * Bei `rueckfrage_haus` eines Mietvertrags: die kurze Frage, ob es dasselbe
   * Objekt ist wie `kandidat` (ADR 0390, Issue #936). Gestellt, wenn genau
   * ein Objekt nahe liegt, die Anschrift aber nicht sicher passt (Strasse nur
   * aehnlich, Postleitzahl oder Ort weichen ab). `auswahl` traegt dann nur
   * den Kandidaten. **Ja** ist `dieses` mit `kandidat.objekt_id` als `wert`,
   * **Nein, ein anderes Objekt** ist `neu`: das Objekt wird neu angelegt.
   * `gelesen` traegt die Anschrift, wie sie im Vertrag steht, in einer Zeile.
   * Sonst fehlend.
   */
  dasselbe_objekt?: true;
  /**
   * Bei `rueckfrage_wert` zur Postleitzahl (`objekt_plz`): die Postleitzahl
   * aus einem anderen Dokument derselben Anschrift (ADR 0390, Issue #911).
   * Uebernommen wird sie nur als Antwort `anders` mit ihrem `wert`; still
   * eingetragen wird sie nie. Sonst fehlend.
   */
  vorschlag?: Plzvorschlag;
  /**
   * Bei `rueckfrage_wert` zur Lage (`einheit_bezeichnung`): die Seiten, die
   * der Vordruck zur Wahl druckt, wenn sich nicht lesen liess, welche gilt
   * (ADR 0390, Issue #911). `gelesen` ist die Lage ohne Seite; die Antwort
   * ist `anders` mit der Lage samt gewaehlter Seite, oder `stimmt`, wenn
   * keine Seite gilt. Sonst fehlend.
   */
  seiten?: string[];
  /**
   * Bei `rueckfrage_wert` zu einem Betrag: die zwei Betraege in Cent, die an
   * der Stelle stehen, etwa ein gestrichener und ein neuer (ADR 0427). Keiner
   * ist vorbelegt, `gelesen` ist null. Die Antwort ist `anders` mit einem der
   * beiden oder einem eigenen Betrag als `wert`. Sonst fehlend.
   */
  betraege?: number[];
  /**
   * Nur an einem Kostendokument (ADR 0522): die Positionen, fuer die die
   * Frage gilt, ab 1 wie in `unklar` (`position.<n>.…`). Eine Antwort gilt
   * fuer alle. Bei `rueckfrage_kostenart`, `rueckfrage_umlegbar`,
   * `rueckfrage_vertrag` und den Wertfragen zu Betrag und Zeitraum einer
   * Position. Sonst fehlend.
   */
  positionen?: number[];
  /**
   * Bei `rueckfrage_kostenart`: die Codes der Kostenarten, zwischen denen die
   * Lesung schwankt, als Auswahl vorn; leer, wenn es keine gibt (dann die
   * Liste des Katalogs). Sonst fehlend.
   */
  kandidaten?: string[];
  /**
   * Beantwortet, haelt aber an: bei `rueckfrage_seiten` mit `nachreichen`
   * (ADR 0523). Zaehlt unter `offen`, und nichts wird uebernommen, bis die
   * Antwort geaendert oder die Seite nachgereicht ist. Sonst fehlend.
   */
  haelt?: true;
};

/**
 * Wie es um ein gelesenes Dokument steht, das noch nicht uebernommen ist.
 * ADR 0297.
 *
 * - `ohne_pruefseite`: nichts ist offen. Der Server uebernimmt die Abrechnung
 *   selbst; beim Mietvertrag uebernimmt die Oberflaeche wie bisher mit
 *   `angesehen: false`, mit den Werten aus den Antworten.
 * - `fragen`: hoechstens drei offene Punkte, und keiner, der die Pruefseite
 *   braucht. Die Fragen stehen in `rueckfragen`; `offen` zaehlt die
 *   unbeantworteten. Das Dokument ist gelesen und wartet auf Antwort.
 * - `pruefseite`: mehr als drei Punkte, oder einer, der sich nicht in einer
 *   Frage klaeren laesst (`gruende`). Eine Eingabe brauchen nur die Felder in
 *   `felder`.
 */
export type Rueckfragestand = {
  weg: 'ohne_pruefseite' | 'fragen' | 'pruefseite';
  /** Alle Rueckfragen, beantwortet oder nicht. Bei `pruefseite` leer. */
  rueckfragen: Rueckfrage[];
  /** Wie viele davon noch keine Antwort haben. */
  offen: number;
  /**
   * Bei `pruefseite`: die Felder, die dort eine Eingabe brauchen, weil sie
   * unsicher oder gar nicht gelesen sind; alle anderen sind vorbelegt und
   * muessen nicht angefasst werden. Mit denselben Namen wie `feld`, dazu
   * `objekt`. Sonst leer.
   */
  felder: string[];
  /**
   * Bei `pruefseite`: die Felder aus `felder`, die die Uebernahme sperren,
   * solange sie leer sind. Nur die Speicher-Pflichtfelder (ADR 0318, Punkt 2),
   * und nur, was nicht klar gelesen ist:
   * - Mietvertrag: `objekt`, solange das Objekt nicht feststeht (auch wenn
   *   sich nicht danach fragen laesst); `einheit`, solange die Einheit nicht
   *   feststeht; Mietbeginn und Name; die Anschrift (`objekt_*`), wenn ein
   *   neues Objekt entsteht; `einheit_bezeichnung`, wenn eine neue Einheit
   *   entsteht oder die Einheit noch nicht feststeht.
   * - Eigene Abrechnung: `objekt`, solange es nicht feststeht, und
   *   `abrechnungszeitraum`.
   * Alle anderen Felder in `felder` sind ein Hinweis ("pruefen") und sperren
   * nie. Sonst leer.
   *
   * Die Wahl auf der Seite geht vor: waehlt der Vermieter ein vorhandenes
   * Objekt oder eine vorhandene Einheit, sperren Anschrift oder Bezeichnung
   * nicht mehr; waehlt er ein neues, kommen sie dazu (`pflichtangaben` in
   * components/pruefbildschirm.tsx).
   *
   * Der Server schickt sie immer; freiwillig, damit aeltere Staende und
   * Nachbauten ohne sie gelten.
   */
  sperrend?: string[];
  /** Bei `pruefseite`: warum, als Saetze. Sonst leer. */
  gruende: string[];
  /**
   * Bei `pruefseite`: die Gruende aus `gruende`, die sich an einem Feld der
   * Seite beheben lassen, mit dem Feld (dieselben Namen wie in `felder`).
   * Heute nur `objekt`: der Vertrag oder die Abrechnung gehoert zu keinem
   * oder zu mehreren Objekten. Damit die Oberflaeche vom Satz zum Feld
   * springen kann (Issue #874). `grund` ist der Satz, wie er in `gruende`
   * steht. Freiwillig, damit aeltere Staende und Nachbauten ohne sie gelten.
   */
  sprungziele?: Sprungziel[];
  /**
   * Beim Mietvertrag: das Objekt entsteht neu, ohne Frage, weil keines im
   * Bestand nahe liegt (ADR 0390, Issue #936). Dann gibt es keine
   * `rueckfrage_haus`, und die Uebernahme legt das Objekt mit der Anschrift
   * aus den Feldern an (`objekt_id` null). Bis zum 2026-10-16 ging ein solcher
   * Vertrag immer ueber die Pruefseite. Sonst fehlend.
   */
  objekt_neu?: true;
  /**
   * **Die eine Zaehlung fuer Offenes** (ADR 0417, Issue #1319): was noch zu
   * pruefen oder zu beantworten ist, je Zeile der Pruefmaske, mit dem Namen
   * dieser Zeile. Die Anschrift ist ein Punkt, nicht vier Felder; der
   * Hauptmieter einer, nicht Vor- und Nachname.
   *
   * - `pruefseite`: die Zeilen zu `felder`, in der Reihenfolge der Maske.
   *   Die Oberflaeche zeigt „prüfen“ nur an diesen Zeilen und zaehlt sonst
   *   nichts; die Zahl ist die Laenge dieser Liste.
   * - `fragen`: die Zeilen der Rueckfragen ohne Antwort.
   * - `ohne_pruefseite`: leer. Dann ist alles klar gelesen, und die Seite
   *   zeigt die Zusammenfassung mit „Anlegen“ statt der Maske.
   *
   * Freiwillig, damit aeltere Staende und Nachbauten ohne sie gelten.
   */
  offene_punkte?: Offenerpunkt[];
};

/** Ein offener Punkt: eine Zeile der Pruefmaske. ADR 0417. */
export type Offenerpunkt = {
  /** Der Name der Zeile, wie die Maske sie beschriftet: „Anschrift“, „Hauptmieter“. */
  name: string;
  /** Die Felder dieser Zeile, die offen sind, mit denselben Namen wie `felder`. */
  felder: string[];
  /** Ob die Uebernahme an diesem Punkt haengt, solange er leer ist (`sperrend`). */
  sperrt: boolean;
};

/** Ein Grund der Pruefseite und das Feld, an dem er sich beheben laesst. */
export type Sprungziel = { grund: string; feld: string };

/** Der Rumpf von `POST /api/belege/[id]/rueckfrage`. `antwort` null nimmt sie zurueck. */
export type Rueckfrageeingabe = {
  schluessel: string;
  antwort: string | null;
  wert?: string | null;
  /**
   * Nur speichern, ohne den Stand danach (ADR 0419, Issue #1318): beim
   * Mietvertrag rechnet der Server dann den Vorschlag nicht neu, prueft die
   * Antwort an ihrem Schluessel und antwortet in einer Runde zum Lesen und
   * einer zum Schreiben. `rueckfragen` ist dann null. Fuer die Oberflaeche,
   * die absendet und weiterarbeitet (wie #1312) und den Stand einmal holt,
   * wenn sie ihn braucht. Gilt nicht fuer die Frage nach dem frueheren
   * Vertrag und nicht bei der eigenen Abrechnung: dort folgt auf die Antwort
   * mehr als das Speichern. Ohne Angabe wie bisher.
   */
  ohne_stand?: boolean;
};

/**
 * Das ganze Haus vermietet, nach Lesung und Angabe (ADR 0507, Punkt 5).
 *
 * - `gilt`: ganz vermietet, nach der Angabe, sonst nach der Lesung.
 * - `gelesen`: der Vertrag sagt es, geprueft an Wort und Stelle
 *   (`ganzesHausGelesen`).
 * - `angabe`: was der Vermieter gesetzt hat, oder null, wenn nichts.
 * - `bezeichnung`: das Hauswort vom Blatt („Reihen-Mittel-Haus“), oder null.
 * - `ausschnitt`: die Zeile wortlich, aus der es stammt, oder null.
 * - `fundstelle`: der Rahmen um diese Zeile, oder null.
 */
export type Ganzeshausvorschlag = {
  gilt: boolean;
  gelesen: boolean;
  angabe: boolean | null;
  bezeichnung: string | null;
  ausschnitt: string | null;
  fundstelle: Fundstelle | null;
};

/**
 * Rumpf von `ganzesHausSetzen` (ADR 0507, Punkt 4): das Kaestchen „Das ganze
 * Haus ist an einen Mieter vermietet“. `true` setzt es, `false` waehlt es ab,
 * auch gegen die Lesung, `null` nimmt die Angabe zurueck, und es gilt wieder
 * die Lesung.
 */
export type Ganzeshauseingabe = { ganzes_haus: boolean | null };

/**
 * Die Antwort von `ganzesHausSetzen`: `ganzes_haus` ist der Stand danach,
 * `rueckfragen`, wie es danach um den Vertrag steht (die Frage nach der Lage
 * entfaellt, wenn `gilt`). Beide null, wenn der Vorschlag danach nicht zu
 * bauen war; gespeichert ist die Angabe dann trotzdem.
 */
export type Ganzeshausgesetzt = {
  ok: true;
  beleg_id: string;
  /** Der Schluessel der Angabe in `beleg.hinweis_antworten`: `angabe_ganzes_haus`. */
  schluessel: string;
  /** Was gespeichert ist: `ja`, `nein`, oder null, wenn die Angabe zurueckgenommen ist. */
  antwort: 'ja' | 'nein' | null;
  ganzes_haus: Ganzeshausvorschlag | null;
  rueckfragen: Rueckfragestand | null;
  /** Die Fassung der Antworten nach dem Speichern, wie bei `Rueckfragebeantwortet`. */
  fassung: number;
};

/** Die Antwort darauf. */
export type Rueckfragebeantwortet = {
  ok: true;
  beleg_id: string;
  schluessel: string;
  /** Art und Feld der Frage, ohne den gelesenen Wert: so steht sie im Protokoll. */
  art: Rueckfrageart;
  feld: string;
  antwort: Rueckfrageantwort | null;
  /**
   * Wie es danach steht. Null, wenn das Dokument inzwischen uebernommen ist,
   * und wenn die Anfrage `ohne_stand` war (ADR 0419): dann ist nur gespeichert,
   * und den Stand holt die Oberflaeche, wenn sie ihn braucht.
   */
  rueckfragen: Rueckfragestand | null;
  /**
   * Die Fassung der Antworten am Dokument nach dem Speichern (ADR 0419,
   * Migration 0146). Sie waechst mit jedem Schreiben. Trifft eine Antwort mit
   * kleinerer Fassung ein als die, deren Stand die Karte zeigt, ist sie die
   * aeltere, und ihr Stand gilt nicht mehr (Issue #1318). Freiwillig, damit
   * aeltere Staende und Nachbauten ohne sie gelten.
   */
  fassung?: number;
  /**
   * Nur bei der eigenen Abrechnung: der Stand nach dem Versuch, sie zu
   * uebernehmen. War es die letzte Antwort, ist sie jetzt uebernommen
   * (ungeprueft, ADR 0206). Beim Mietvertrag null; dort uebernimmt die
   * Oberflaeche.
   */
  eigene_abrechnung: EigeneAbrechnungNachLesen | null;
  /**
   * Nur nach `ja` auf `rueckfrage_frueher` (#913, #1150): der Vertrag ist als
   * frueherer Vertrag abgelegt, unter diesem Haus und dieser Einheit, wegen
   * dieses Nachfolgers. `rueckfragen` ist dann null: es gibt nichts mehr zu
   * uebernehmen. Sonst null oder fehlend. `schon_abgelegt`: die Anfrage
   * wiederholte ein Ja auf einen schon abgelegten Vertrag; dann sind Einheit
   * und Nachfolger null, und es ist nichts Neues geschehen.
   */
  frueherer_vertrag?: {
    objekt_id: string | null;
    einheit_id: string | null;
    nachfolger_id: string | null;
    schon_abgelegt: boolean;
  } | null;
  /**
   * Nur nach `keines` auf `rueckfrage_haus` einer eigenen Abrechnung: sie
   * gehoert zu keinem Objekt des Vermieters und liegt jetzt im Archiv
   * (ADR 0391), ohne Umweg ueber die Pruefseite. `rueckfragen` und
   * `eigene_abrechnung` sind dann null. Sonst fehlend.
   */
  abrechnung_archiviert?: AbrechnungArchiviert | null;
  /**
   * Nur an einem Kostendokument (ADR 0522, Punkt 7): war es die letzte
   * Antwort, hat der Server es ohne Karte uebernommen, ungeprueft. Null, wenn
   * nicht (noch offen, oder die Uebernahme wurde abgelehnt: dann sagt
   * `rueckfragen`, wie es steht). Sonst fehlend.
   */
  rechnung_uebernommen?: RechnungUebernommen | null;
};

/**
 * Die Antwort von `GET /api/rueckfragen`: je gelesenem, nicht uebernommenem
 * Mietvertrag und je eigener Abrechnung, die auf eine Antwort wartet, ihr
 * Stand. ADR 0297, Entscheidung 3.
 */
export type OffeneRueckfragen = {
  ok: true;
  dokumente: { beleg_id: string; art: 'mietvertrag' | 'eigene_abrechnung'; stand: Rueckfragestand }[];
};

/**
 * Ein Objekt, auf das die gelesene Anschrift passt, wenn es mehrere sind und
 * deshalb keines vorgeschlagen ist. Issue #86, Punkt 2.
 *
 * Die Liste sagt, **warum** kein Vorschlag kam, und zwischen welchen Objekten
 * der Vermieter waehlt. Gewaehlt ist keines; die Reihenfolge ist die des
 * Bestands und keine Rangfolge. Dazu steht ein Befund am Feld `objekt`
 * (`zuordnung_mehrere_objekte`, `nur_auffaellig`) mit einem Satz.
 */
export type PassendesObjekt = {
  objekt_id: string;
  /**
   * Der Name, wie ihn die Dokumentnamen fuehren (`hausnamen` in
   * lib/anschrift.ts): Strasse und Hausnummer, bei zwei Objekten an derselben
   * Anschrift mit der Stelle in Klammern, "Grünleswiesen 21 (2)". Heissen zwei
   * trotzdem gleich, weil sie in verschiedenen Orten liegen, steht
   * Postleitzahl und Ort dahinter.
   */
  name: string;
  /** Die Bezeichnung, die der Vermieter dem Objekt gegeben hat. */
  bezeichnung: string;
};

/**
 * Was der Vermieter beim Ablegen ueber das Blatt gesagt hat.
 *
 * Die vier Werte sind die Teilschritte des gefuehrten Uploads. Sie sind eine
 * **Vorauswahl und nie ein Ergebnis**: vier Stufen bilden nicht auf die
 * sechzehn Arten ab, und eine Stufe, die als `dokumentart` eingetragen wuerde,
 * koennte das Sperrfach `eigene_abrechnung` aufheben. Siehe ADR 0074.
 *
 * Die Liste steht damit an drei Orten: hier, in lib/beleg/weiche.ts und in der
 * Regel von Migration 0027. Die Zusage darunter haelt die ersten beiden
 * zusammen; die dritte haelt die Datenbank.
 */
export type Uploadstufe =
  | 'mietvertrag'
  | 'betriebskostenabrechnung'
  | 'rechnung'
  | 'stammdaten';

export type StufeWieImBelegweg =
  Sicher<Gleich<Uploadstufe, import('./beleg/weiche.ts').Vorauswahl>>;

/**
 * Die Datei liegt, die Zeile steht, gelesen ist nichts.
 *
 * Bis ADR 0079 trug diese Antwort auch den gelesenen Vorschlag: Ablegen und
 * Lesen waren ein Aufruf. Seitdem sind es zwei, und was das Blatt sagt, kommt
 * mit `BelegGelesen` aus dem zweiten.
 */
export type BelegAngenommen = {
  ok: true;
  beleg_id: string;
  /** Was der Vermieter gesagt hat. Null ausserhalb des gefuehrten Uploads. */
  erklaerte_art: Uploadstufe | null;
  /**
   * Dieselbe Datei liegt schon im Konto: im selben Objekt oder ohne Objekt
   * (`grund: 'hochgeladen'`), oder in einem anderen Objekt und ist dort schon
   * uebernommen (`grund: 'uebernommen'`). Null ist der Normalfall. Issue #436.
   *
   * **Ein Hinweis, keine Sperre** (ADR 0130): der Beleg ist angenommen, wenn
   * diese Antwort kommt. `name` ist hier immer null -- der Name haengt am
   * ganzen Stapel (ADR 0113), und die Liste, die die Oberflaeche nach dem
   * Hochladen holt, traegt ihn am selben Dokument.
   *
   * Freiwillig, weil die Oberflaeche die Antwort im Nachbau selbst baut; der
   * Server schickt es immer.
   */
  dieselbe_datei?: DieselbeDatei | null;
};

/**
 * Das Dokument, das dieselbe Datei schon traegt. Issue #436, entschieden von
 * Lasse am 2026-09-30; Regel `fruehereDateien` in lib/doppelerfassung.ts.
 *
 * Erkannt an denselben Bytes (sha256, `beleg.datei_sha256`, Migration 0065),
 * nicht am Namen der Datei und nicht am Inhalt. Belege von vor Migration 0065
 * haben keinen Fingerabdruck und werden nie genannt. Beide Faelle sind ein
 * Hinweis und keine Sperre (ADR 0130); den Satz schreibt die Oberflaeche.
 */
export type DieselbeDatei = {
  /**
   * `hochgeladen`: dieselbe Datei liegt im selben Objekt noch einmal, oder
   * eines der beiden Dokumente hat noch kein Objekt. Seit ADR 0365 traegt es
   * jedes Exemplar, das der Vermieter nicht bestaetigt hat, auch das zuerst
   * hochgeladene (`erstes_exemplar`); bis zum 2026-10-14 nur das spaetere.
   * `uebernommen`: dieselbe Datei liegt in einem anderen Objekt und ist dort
   * schon bestaetigt oder uebernommen; dieses Dokument ist es noch nicht. Die
   * Warnung gilt waehrend der Pruefung, uebernehmen darf der Vermieter
   * trotzdem ("wenn sie fuer beide Immobilien gilt"). Zwischen zwei Objekten
   * ohne Uebernahme gibt es keinen Hinweis (ADR 0130, "Viertens").
   */
  grund: 'hochgeladen' | 'uebernommen';
  /**
   * Das andere Dokument, wie die Liste es fuehrt: sein Kopf (ADR 0088). Bei
   * mehreren das zuerst hochgeladene. Ueber diese Kennung entfernt die
   * Oberflaeche die Kopie oder springt dorthin. Die Namen der Felder unten
   * sagen noch "frueher"; seit ADR 0365 kann das andere Dokument auch spaeter
   * gekommen sein, siehe `erstes_exemplar`.
   */
  beleg_id: string;
  /** Wie das fruehere Dokument in der Liste heisst (ADR 0113). Null in der Antwort des Hochladens. */
  name: string | null;
  /** Wie die fruehere Datei beim Hochladen hiess. */
  original_dateiname: string | null;
  /** Wann die fruehere Datei hochgeladen wurde, als ISO-Zeitpunkt. */
  hochgeladen_am: string;
  /** Das Objekt des anderen Dokuments. Null, wenn es noch keinem zugeordnet ist. */
  objekt_id: string | null;
  /**
   * Wie dieses Objekt in den Dokumentnamen heisst (`hausnamen` in
   * lib/anschrift.ts), "Grünleswiesen 21 (2)". Null ohne Objekt.
   */
  objekt_name: string | null;
  /**
   * Ob **dieses** Dokument vor jedem anderen Exemplar hochgeladen wurde
   * (ADR 0365). Dann ist das andere die Kopie, und der Satz lautet anders,
   * etwa "liegt noch einmal vor". Der Server schickt es immer; freiwillig nur,
   * damit ein Nachbau ohne es auskommt.
   */
  erstes_exemplar?: boolean;
  /**
   * Ob **dieses** Exemplar trotz des Hinweises ohne Klick zaehlen darf
   * (ADR 0365, Punkt 4; Issue #1109): es ist das zuerst hochgeladene, und kein
   * anderes Exemplar ist bestaetigt oder uebernommen, auch in keinem anderen
   * Objekt. Nur dann behaelt es den Ein-Klick-Knopf. Bei `uebernommen` immer
   * falsch. Der Server schickt es immer; freiwillig nur, damit ein Nachbau
   * ohne es auskommt.
   */
  frei?: boolean;
  /**
   * Alle anderen Exemplare zu diesem Grund, nach der Reihenfolge des
   * Hochladens, je Dokument einmal (ADR 0365, Punkt 2; Issue #1109). Das erste
   * ist das Dokument aus `beleg_id` oben. Freiwillig wie `erstes_exemplar`.
   */
  andere?: DieselbeDateiExemplar[];
};

/** Ein anderes Exemplar derselben Datei, mit denselben Feldern wie oben. */
export type DieselbeDateiExemplar = Pick<
  DieselbeDatei,
  'beleg_id' | 'name' | 'original_dateiname' | 'hochgeladen_am' | 'objekt_id' | 'objekt_name'
>;

/**
 * Was aus dem Blatt herausgelesen wurde.
 *
 * Die Antwort auf `belegAuslesen`, und die Grundlage des Bildschirms, auf dem
 * der Vermieter das Gelesene nachsieht.
 */
export type BelegGelesen = {
  ok: true;
  beleg_id: string;
  herkunft: Herkunft;
  /**
   * Der gelesene und gegengerechnete Vorschlag. Form: lib/beleg/pruefung.ts.
   *
   * Seit ADR 0083 sind es **drei** moegliche Formen und nicht eine:
   * `GepruefterBeleg`, `GeprueftesPaket` oder `GepruefterMietvertrag`. Welche
   * dasteht, sagt ihr Feld `form` — nicht das Vorhandensein anderer Felder.
   */
  vorschlag: unknown;
  /** Was bei der Gegenrechnung aufgefallen ist. */
  befunde: unknown;
  konfidenz: number | null;
  /**
   * Wie sicher jedes gelesene Feld auf dem Blatt zu lesen war.
   *
   * Der Schluessel ist derselbe wie bei den Befunden: 'lieferant',
   * 'position.2.betrag', 'einheitsbetrag.3'. Beide Listen lassen sich damit
   * nebeneinanderlegen.
   *
   * Zwei Zahlen nebeneinander, und sie messen Verschiedenes: `konfidenz` sagt,
   * ob die Zahlen zusammenpassen, `minimum` hier sagt, wie klar die Zeichen zu
   * lesen waren. Ein Betrag kann sauber gelesen und trotzdem aus der falschen
   * Zeile gegriffen sein.
   *
   * Null, wo kein Fragebogen gelaufen ist. **Ab welchem Wert die Oberflaeche
   * ein Feld vorausfuellt und ab welchem sie es markiert, ist nicht
   * entschieden** — siehe ADR 0037 und ADR 0042, Offene Punkte. Wer hier eine
   * Schwelle einbaut, setzt sie und misst sie nicht.
   */
  verankerung: Record<string, Verankerung> | null;
  /** Was das Blatt sagt, wenn die Art zu lesen war. */
  dokumentart: Dokumentart | null;
  /**
   * Die Art, die der Vermieter nach dem Lesen bestaetigt hat, oder null.
   * ADR 0234. Freiwillig wie `frueherer_vertrag` an `Beleg`; der Server
   * schickt es immer.
   */
  bestaetigte_art?: Dokumentart | null;
  /**
   * Die bestaetigte Art, wo sie gesetzt ist, sonst die gelesene. Sie
   * entscheidet Station, Vorschlag und `kostenbeleg`; die Oberflaeche rechnet
   * damit und nicht mit `dokumentart`. ADR 0234. Freiwillig wie darueber.
   */
  geltende_art?: Dokumentart | null;
  /** Was der Vermieter gesagt hat. Steht daneben und wird nie ueberschrieben. */
  erklaerte_art: Uploadstufe | null;
  /**
   * Stufe und gelesene Art widersprechen einander.
   *
   * **Kein Fehler.** Entweder liegt die Datei in der falschen Stufe, oder die
   * Einordnung hat sich vertan; entschieden wird das vom Vermieter und nicht
   * hier. Die Oberflaeche fragt daraufhin nach ("Ist das wirklich ein
   * Mietvertrag?") und zeigt das Blatt dazu. Siehe ADR 0074.
   *
   * Seit ADR 0234, Punkt 6, falsch, sobald der Vermieter eine Art bestaetigt
   * hat: der Widerspruch ist damit beantwortet.
   */
  widerspruch: boolean;
  /** Nur gesetzt, wenn der Beleg ohne Objekt hereinkam und eines passt. */
  vorschlag_objekt: Objektvorschlag | null;
  /**
   * Passt die Anschrift auf mehrere Objekte, stehen sie hier, und
   * `vorschlag_objekt` ist null. Leer im Normalfall. Nur, wo auch ein
   * Vorschlag gesucht wird: bei einem Beleg ohne Objekt. `befunde` traegt dann
   * den Satz dazu (`zuordnung_mehrere_objekte`). Issue #86, Punkt 2.
   *
   * Freiwillig, weil die Oberflaeche die Antwort im Nachbau selbst baut und
   * nicht jeder Weg des Lesens einen Vorschlag sucht.
   */
  passende_objekte?: PassendesObjekt[];
  /**
   * Welches Objekt die Anschrift im Text erkennen laesst, in der Form aus
   * ADR 0294: sicher, nicht sicher oder mehrere, mit Grund. Nur, wo auch
   * `vorschlag_objekt` gesucht wird: bei einem Beleg ohne Objekt, sonst null.
   * Ist die Antwort `sicher`, steht dasselbe Objekt in `vorschlag_objekt`.
   * Neu ist der Fall `nicht_sicher` mit Kandidat: das Feld bleibt leer, und
   * `satz` und `abweichungen` sagen, warum (Issue #729).
   *
   * Aus dem freien Text gelesen: ein abweichender Ort steht in `gelesen` klein
   * und mit ausgeschriebenen Umlauten, und `berichtigen` ist hier immer
   * falsch (der Weg zum Berichtigen rechnet die Erkennung neu, und den freien
   * Text gibt es nach dem Lesen nicht verlaesslich). `sonst` ist
   * `anderes_waehlen`: aus einer Rechnung entsteht kein Objekt.
   *
   * Freiwillig, weil der Nachbau es nicht liefert; der Server schickt es immer.
   */
  objekt_erkennung?: Erkennung | null;

  /**
   * Der Kopf des Dokuments, wenn dieses Blatt eine Folgeseite ist.
   *
   * Null heisst: dieser Beleg ist selbst der Kopf. Ein Vermieter fotografiert
   * einen elfseitigen Mietvertrag als elf Dateien; sie werden beim Lesen zu
   * einem Dokument verbunden, und das Ergebnis steht am Kopf. ADR 0088.
   */
  teil_von: string | null;
  /** Das wievielte Blatt des Dokuments. Eins am Kopf. */
  seite: number | null;
  /** Wieviele Blaetter das Dokument hat. Nur am Kopf. */
  seitenzahl: number | null;
  /**
   * Wieviele Seiten das Dokument selbst ankuendigt, aus "Seite 3 von 11".
   *
   * Weicht die Zahl von `seitenzahl` ab, fehlen Blaetter. Das ist die einzige
   * Probe, die dieser Weg ohne Sollwert zulaesst.
   */
  seiten_erwartet: number | null;
  /**
   * Woran der Anschluss erkannt wurde: seitenangabe, kennung, fusszeile,
   * gliederung, satzabbruch, briefschluss oder zustimmung. Die gueltige Liste
   * fuehrt lib/beleg/gruppierung.ts. Null an einem Kopf, der nie
   * angeschlossen wurde; `von_hand_geloest` an einem Dokument, das der
   * Vermieter von Hand abgespalten hat und das nie wieder von selbst mit einem
   * anderen verbunden wird, in keiner Richtung (ADR 0218).
   */
  anschluss_grund: string | null;
  /**
   * Wo zwei Seiten desselben Dokuments dasselbe Feld verschieden nennen.
   *
   * **Kein Befund der Gegenrechnung** und wird auch keiner: die Konfidenz
   * entsteht nach ADR 0037 aus den eigenen Pruefungen. Der Widerspruch sagt
   * etwas ueber die Blaetter, nicht ueber ihren Inhalt — und er trifft genau
   * den Fall, in dem zwei fremde Dokumente zusammengeklebt wurden. Leer, wo
   * nur ein Blatt vorliegt.
   */
  seitenwidersprueche: { feld: string; genommen: string; verworfen: { seite: number; wert: string }[] }[];
  /**
   * Nur wenn das Dokument eine eigene Abrechnung ist, gleich in welcher
   * Station es hochgeladen wurde: wie weit sie nach diesem Lesen ist, und was
   * auf ihr steht. Die Oberflaeche fuehrt danach auf den Weg der eigenen
   * Abrechnung, nie auf die Rechnungsseite. ADR 0279, Issue #656.
   *
   * Freiwillig, weil der Nachbau es nicht liefert und nicht jedes Lesen eine
   * eigene Abrechnung ergibt.
   */
  eigene_abrechnung?: EigeneAbrechnungNachLesen | null;
  /**
   * Je Blatt einer: die eben gelesene Abrechnung zuerst, dann jede weitere
   * derselben Station, die dieses Lesen uebernommen hat (etwa das Blatt der
   * zweiten Wohnung). Eine Zeile je Blatt. Freiwillig wie oben.
   */
  eigene_abrechnungen?: EigeneAbrechnungNachLesen[];
  /**
   * Die Rechnungen, die dieses Lesen ohne Karte uebernommen hat, weil sie
   * durchweg klar gelesen sind (ADR 0315, Folgen vom 2026-10-07). Nur bei
   * einem Blatt ohne Station; eine Station uebernimmt im Hintergrund, wenn
   * sie fertig ist, und dann sagt es die Belegliste (`uebernahme`). Leer ist
   * der Normalfall. Freiwillig wie oben.
   */
  rechnungen_uebernommen?: string[];
  /**
   * Nur an der Antwort auf das Lesen des letzten Blattes einer Station: der
   * Stapel ist danach zusammengefuegt (ADR 0278). Fehlt das Feld, war es nicht
   * das letzte, oder es gab nichts zusammenzufuegen.
   */
  zusammenfuegung?: Zusammenfuegung;
  /**
   * Nur beim Nachlesen eines zusammengefuegten Dokuments (ADR 0278): wie viele
   * seiner Blaetter danach noch neu zu lesen sind. Groesser als null heisst:
   * dieselbe Kennung noch einmal lesen lassen. **Fehlt das Feld, ist an diesem
   * Dokument nichts mehr nachzulesen** — die Antwort des gewohnten Lesens.
   */
  noch_nachzulesen?: number;
  /**
   * Nur beim Nachlesen: wie viele Blaetter dieses Dokuments nach drei
   * gescheiterten Versuchen nicht mehr nachgelesen werden. Sie behalten ihre
   * erste Lesung; das Dokument gilt als fertig. Ein Hinweis, keine Sperre.
   */
  nicht_nachgelesen?: number;
};

/**
 * Eine eigene Abrechnung nach dem Lesen. ADR 0279.
 *
 * Der Server hat sie gleich nach dem Lesen uebernommen, wenn sie sicher
 * gelesen ist (`uebernahme: 'ungeprueft'`, `ohne_karte` wahr). Sonst braucht
 * sie die Karte, und `karte_gruende` sagt, woran es lag.
 */
export type EigeneAbrechnungNachLesen = {
  /** Der Kopf des Dokuments: an ihm haengen Vorschlag und Uebernahme. */
  beleg_id: string;
  uebernahme: Uebernahmezustand;
  /**
   * Die Gruende, warum sie nicht ohne Karte uebernommen ist, mit denselben
   * Namen wie `unklaresDerAbrechnung` in lib/lesezustand.ts ('objekt',
   * 'objekt_plz', 'abrechnungszeitraum', 'positionen'), dazu
   * 'dieselbe_datei' (dieselbe Datei liegt schon als anderes Dokument im
   * Konto) und 'blaetter_ungelesen' (in derselben Station ist noch ein Blatt
   * ungelesen; uebernommen wird nach dem letzten). Seit der Durchsicht 1
   * zu E2 ausserdem: 'rechenprobe' (Zeilen minus Vorauszahlung ergeben nicht
   * das Ergebnis), 'gesamtkosten_unstimmig' (Gesamtkosten minus Vorauszahlung
   * ist nicht das Ergebnis, mit Vorzeichen), 'objekt_weicht_ab' (das Haus am
   * Blatt ist nicht das, auf das die gelesene Anschrift passt) und
   * 'abrechnung_schon_da' (dieselbe Abrechnung ist schon uebernommen, siehe
   * `karte_hinweis`). Mit dem Zusammenfuegen (ADR 0278): 'station_nicht_fertig'
   * (alle Blaetter der Station gelesen, aber noch nicht zusammengefuegt oder
   * nachgelesen; uebernommen wird danach). Leer, wenn uebernommen.
   */
  karte_gruende: string[];
  /**
   * Gezielte Rueckfragen statt der Karte (ADR 0297): bei hoechstens drei
   * offenen Punkten `fragen`, sonst `pruefseite` mit den Feldern, die eine
   * Eingabe brauchen. Null, wenn sie uebernommen ist oder noch auf das Lesen
   * eines Blattes der Station wartet. Freiwillig, weil der Nachbau es nicht
   * liefert; der Server schickt es immer.
   */
  rueckfragen?: Rueckfragestand | null;
  /** Der Satz zu 'abrechnung_schon_da': welche schon da ist und was zu tun ist. Sonst null. */
  karte_hinweis?: string | null;
  /**
   * Wahr, wenn eine andere, gleichzeitige Anfrage sie uebernommen hat und
   * nicht diese. Kein Abweisen: sie ist uebernommen.
   */
  schon_uebernommen?: boolean;
  /** Die Zusammenfassung, je Blatt eine. Null, wo nichts zu sagen ist. */
  zusammenfassung: Abrechnungszusammenfassung | null;
};

/**
 * Was auf einer eigenen Abrechnung steht, als Satz und in Bausteinen.
 * ADR 0279.
 *
 * **Nichts davon ist gerechnet.** Die drei Betraege sind gelesen; ein Betrag
 * steht nur hier, wenn er klar gelesen ist, die Gesamtkosten zusaetzlich nur,
 * wenn sie zu Vorauszahlung und Ergebnis passen. Haus, Wohnung und Mieter
 * kommen aus dem Bestand, wo sie eindeutig sind, sonst null (die Wohnung dann
 * woertlich vom Blatt). Die Bausteine sind genau die des Satzes: wer eigene
 * Worte waehlt, zeigt nichts, was der Satz weglaesst.
 */
export type Abrechnungszusammenfassung = {
  /** "2024", bei einem Wirtschaftsjahr "2023/2024". */
  jahr: string | null;
  haus: string | null;
  wohnung: string | null;
  mieter: string | null;
  gesamtkosten_cent: number | null;
  vorauszahlung_cent: number | null;
  /** Nachzahlung positiv, Guthaben negativ, null wenn nicht klar gelesen. */
  saldo_cent: number | null;
  /** Ohne Pruefbildschirm uebernommen; dann beginnt der Satz mit "Alle Angaben wurden zuverlässig gelesen." */
  ohne_karte: boolean;
  /**
   * Der fertige Satz, etwa: "Alle Angaben wurden zuverlässig gelesen. Die
   * Betriebskostenabrechnung 2024 für Musterweg 1, DG rechts, Erika Beispiel,
   * summierte sich auf 4.403,44 €. Nach 3.000 € Vorauszahlungen blieb eine
   * Nachzahlung von 1.403,44 €." Die Wortwahl der Anzeige liegt bei der
   * Oberflaeche.
   */
  satz: string;
};

/**
 * Eine eigene Abrechnung, wie sie nach der Uebernahme gespeichert ist
 * (`eigene_abrechnung`, `eigene_abrechnung_position` und die Kostenarten je
 * Zeile). Issue #621: nach dem Uebernehmen zeigt die Pruefung diese Werte
 * und nicht wieder das Gelesene, also auch die Berichtigungen des Vermieters.
 * Dieselben Einheiten wie der Vorschlag: Cent, Hundertstel, JJJJ-MM-TT.
 */
export type GespeicherteAbrechnung = {
  eigene_abrechnung_id: string;
  objekt_id: string;
  einheit_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  nutzung_von: string | null;
  nutzung_bis: string | null;
  versandt_am: string | null;
  gesamtflaeche_hundertstel: number | null;
  personen_gesamt_hundertstel: number | null;
  einheiten_gesamt: number | null;
  bezugsgroesse_einheit_hundertstel: number | null;
  /**
   * Die Miteigentumsanteile des Hauses und der Wohnung, wie die Abrechnung sie
   * nennt, in Zehntausendsteln (207,5 sind 2.075.000). Eine Lesung, an Haus
   * und Wohnung nur ein Vorschlag (ADR 0300). Null, wenn das Blatt keine
   * nennt; fehlt in aelteren Staenden.
   */
  miteigentumsanteile_gesamt_zehntausendstel?: number | null;
  miteigentumsanteil_einheit_zehntausendstel?: number | null;
  vorauszahlung_cent: number | null;
  saldo_cent: number | null;
  positionen: {
    id: string;
    kostenart_text: string;
    /** Die zugeordneten Kostenarten (ADR 0215); leer: keine zugeordnet. */
    kostenart_codes: string[];
    schluessel_text: string | null;
    schluessel: Umlageschluessel | null;
    grundanteil_hundertstel: number | null;
    gesamt_cent: number | null;
    betrag_einheit_cent: number | null;
    bezugsgroesse_text: string | null;
    bezugsgroesse_gesamt_text: string | null;
    /** Wahr: von Hand nachgetragen, nicht gelesen; nur eine solche Zeile laesst sich entfernen. ADR 0309. */
    von_hand?: boolean;
  }[];
};

/**
 * Ein Befund des Abrechnungsvorschlags, samt Antwort, wo er eine Frage stellt
 * (ADR 0256). Heute nur `abrechnung_anderer_absender` (Issue #622).
 */
export type Abrechnungsbefund = Befund & {
  /** Der Schluessel der Antwort: Art und Bezug. */
  schluessel?: string;
  antwort?: { antwort: string; am: string } | null;
  antworten?: readonly string[];
};

/**
 * Was beim Zusammenfuegen einer Station geschehen ist. ADR 0278.
 *
 * Die Einzelheiten — Vorschlag der Regeln, Vorschlag des Modells, Verstoesse,
 * Aufruf und Fassung — stehen im Protokoll (`stapel.zusammengefuegt`), nicht
 * hier.
 */
export type Zusammenfuegung = {
  /** Die Station; null beim Stapel ohne Station (ADR 0362). */
  stufe: Uploadstufe | null;
  /** Wie viele Blaetter eingingen; bestaetigte und von Hand getrennte nicht. */
  blaetter: number;
  /** Wie viele Dokumente daraus wurden. */
  dokumente: number;
  /**
   * `modell`: das Modell hat zusammengefuegt, gegen die harten Grenzen
   * geprueft. `regeln`: es gilt der Vorschlag der Regeln, weil das Modell
   * ausfiel oder unbrauchbar antwortete.
   */
  quelle: 'modell' | 'regeln';
  /** Wie viele Dokumente sich gegenueber dem Stand nach dem Lesen geaendert haben. */
  geaendert: number;
  /**
   * Die Koepfe der Dokumente, deren Blaetter mit dem Fragebogen ihres neuen
   * Dokuments neu zu lesen sind. Gelesen wird nicht in dieser Anfrage, sondern
   * mit `belegAuslesen` je Kennung, wiederholt, bis `noch_nachzulesen` null
   * ist. Leer, wenn nichts nachzulesen ist.
   */
  nachzulesen: string[];
  /**
   * Ob das Zusammenfuegen ganz durchlief. Nein heisst: geschrieben ist nichts
   * oder nur ein Teil, und der Grund steht im Protokoll. Was geschrieben ist,
   * bleibt stehen, jedes Dokument mit seinem Vermerk am Kopf; was nicht
   * geschrieben ist, steht wie nach dem Lesen, und der naechste Leseanstoss am
   * selben Blatt fuegt es zusammen.
   */
  vollstaendig: boolean;
  /**
   * Die Station hat mehr als 200 Blaetter: zusammengefuegt wird nichts, die
   * Dokumente stehen wie nach dem Lesen. Der Lesestand sagt dasselbe.
   */
  zu_gross?: true;
};

/**
 * Zwei Dokumente derselben Station, von Hand verbunden. ADR 0302.
 *
 * `POST /api/belege/[kopf]/verbinden` mit `{ "mit": "<Kopf des zweiten>" }`.
 * Der Kopf, an dem verbunden wird, bleibt der Kopf.
 */
export type DokumenteVerbunden = {
  ok: true;
  kopf_id: string;
  /** Die Blaetter in ihrer neuen Reihenfolge, der Kopf zuerst. */
  blaetter: string[];
  /**
   * Was gegen die Verbindung spricht, je Stelle ein Satz: eine andere
   * Einheit, ein anderes Jahr, dieselbe Seitenzahl zweimal. Verbunden ist
   * trotzdem; die Saetze sind fuer den Vermieter. Leer, wenn nichts dagegen
   * spricht.
   */
  hinweise: Array<{
    blatt: string;
    seite: number;
    grenze: 'wohnung' | 'objekt' | 'zustimmung' | 'art' | 'kennung' | 'seite_doppelt' | 'zeitraum' | 'brief';
    text: string;
  }>;
  /**
   * Ob noch neu zu lesen ist. Dann `belegAuslesen` am Kopf, wiederholt, bis
   * `noch_nachzulesen` null ist, wie nach dem Zusammenfuegen einer Station.
   */
  nachzulesen: boolean;
  /**
   * Nur wenn eines der beiden ein uebernommener Mietvertrag war (ADR 0435).
   * Er ist dann der Kopf (`kopf_id`), auch wenn an `mit` verbunden wurde.
   * Nach dem Lesen steht am Kopf ein Nachtrag: `GET /api/belege/[kopf]/nachtrag`.
   */
  nachgereicht?: true;
};

/**
 * Was eine nachgereichte Seite einem uebernommenen Mietvertrag hinzufuegt.
 * ADR 0435, Punkte 8 und 9, Issue #1379.
 *
 * `GET /api/belege/[id]/nachtrag`. Betraege in Cent, Daten als JJJJ-MM-TT.
 * Es zaehlt nur, was seine Fundstelle auf einem nachgereichten Blatt hat.
 */
export type Nachtrag = {
  ok: true;
  kopf_id: string;
  mietverhaeltnis_id: string;
  /**
   * Ob ein Nachtrag ansteht: ein nachgereichtes Blatt, dessen Nachtrag nicht
   * erledigt ist, liefert eine Ergaenzung oder eine Abweichung. Falsch heisst:
   * nichts zu zeigen, auch wenn die Seite nichts Neues traegt (ADR 0446,
   * Punkt 9; bis dahin offen, bis „Uebernehmen“ gedrueckt war).
   */
  offen: boolean;
  /** Die nachgereichten Blaetter mit offenem Nachtrag. */
  blaetter: string[];
  /**
   * Am Mietverhaeltnis fehlt der Wert, die Seite traegt ihn. Steht mit
   * „pruefen“ da und wird mit `POST …/nachtrag` eingetragen, wenn gewaehlt.
   */
  ergaenzungen: Array<{
    feld: Nachtragsergaenzung;
    wert: number;
    fundstelle: Fundstelle;
  }>;
  /**
   * Am Mietverhaeltnis steht ein anderer Wert als auf der Seite. Nur ein
   * Hinweis; geaendert wird nichts. Aendern geht ueber das Mietverhaeltnis.
   */
  abweichungen: Array<{
    feld: Nachtragsergaenzung | 'kaltmiete_cent' | 'beginn' | 'ende';
    auf_der_seite: number | string;
    am_mietverhaeltnis: number | string | null;
    fundstelle: Fundstelle;
  }>;
};

/** Was ein Nachtrag ergaenzen kann (ADR 0435, Punkt 8). */
export type Nachtragsergaenzung = 'kaution_cent' | 'vorauszahlung_betriebskosten_cent' | 'vorauszahlung_heizkosten_cent';

/**
 * Antwort auf `POST /api/belege/[id]/nachtrag` mit `{ "uebernehmen": [...] }`,
 * den gewaehlten Feldern aus `ergaenzungen` (auch leer: dann wird nur
 * abgeschlossen). Danach ist der Nachtrag erledigt.
 */
export type NachtragEingetragen = {
  ok: true;
  mietverhaeltnis_id: string;
  /** Eingetragen, weil der Wert noch fehlte. */
  eingetragen: Nachtragsergaenzung[];
  /** Gewaehlt, aber nicht eingetragen: inzwischen steht dort ein Wert, oder die Seite traegt ihn nicht mehr. */
  geblieben: Nachtragsergaenzung[];
};

/**
 * Antwort auf `POST /api/belege/[id]/nachreichen`, ein Formular mit `datei`
 * (ADR 0446, Punkt 11). Die Datei ist hochgeladen, mit dem Fragebogen des
 * Dokuments gelesen und an ihm einsortiert; was dabei gegen die Verbindung
 * spricht, steht wie beim Verbinden von Hand in `hinweise`.
 *
 * Danach wie nach dem Verbinden: `nachzulesen` heisst `belegAuslesen` am Kopf,
 * bis `noch_nachzulesen` null ist; das ist der Fall, wenn das Lesen in dieser
 * Anfrage scheiterte. Am uebernommenen Mietvertrag steht dann der Nachtrag
 * (`…/nachtrag`), an einer uebernommenen Rechnung der Rechnungsnachtrag
 * (`…/rechnungsnachtrag`).
 */
export type SeiteNachgereicht = DokumenteVerbunden & {
  /** Das neue Blatt. */
  beleg_id: string;
  /** Ob die neue Seite in dieser Anfrage gelesen wurde. */
  gelesen: boolean;
  /** Dieselbe Datei liegt schon im Account, wie beim Hochladen (Issue #436). Ein Hinweis, keine Sperre. */
  dieselbe_datei?: DieselbeDatei | null;
};

/**
 * Der Hinweis auf eine fehlende Seite des ganzen Dokuments, vor und nach der
 * Uebernahme. `GET /api/belege/[id]/fehlende-seiten`, ADR 0446, Punkt 12.
 * Null, wenn nichts fehlt oder der Vermieter genau diese Luecke weggeklickt
 * hat.
 */
export type FehlendeSeite = {
  ok: true;
  kopf_id: string;
  hinweis: {
    /** Zum Wegklicken: `POST …/fehlende-seiten` mit `{ "schluessel": ... }`. */
    schluessel: string;
    /** Der Satz fuer den Vermieter, derselbe wie im Befund `seiten`. */
    text: string;
  } | null;
  /**
   * Seit ADR 0513 (Issue #1746): einem Bescheid fehlen nur die letzten
   * Seiten, und sie sind fuer die Abrechnung nicht noetig (die Summe geht mit
   * den vorhandenen auf, der Betrag ist klar, nichts zeigt auf weitere
   * Betraege). Dann ist `hinweis` null, die Luecke haelt keine Uebernahme an,
   * und hier steht der leise Satz dazu (Kennung `seite_entbehrlich`), ohne
   * „pruefen“ und ohne Knopf. Fehlt in jedem anderen Fall.
   */
  entbehrlich?: {
    /** Die fehlenden Seitenzahlen, lueckenlos aufsteigend. */
    seiten: number[];
    /** Der Satz fuer den Vermieter. */
    text: string;
  };
};

/**
 * Antwort auf `POST /api/belege/[id]/fehlende-seiten` (ADR 0446, Punkt 13).
 * Ein Schluessel, der nicht mehr die heutige Luecke ist, wird mit
 * `frage_erledigt` abgewiesen.
 */
export type FehlendeSeiteWeggeklickt = { ok: true; kopf_id: string; schluessel: string };

/**
 * Die offenen Fragen „Gehören diese beiden Seiten zusammen?“ an einem
 * Dokument. `GET /api/belege/[id]/grenzfrage`, ADR 0524, Issue #1777.
 *
 * Gestellt beim Zusammenfuegen, wo die Zeichen auf zwei Seiten, die direkt
 * hintereinander fotografiert sind, sich widersprechen oder nur weiche dafuer
 * sprechen. Die beiden Seiten stehen bis zur Antwort in verschiedenen
 * Dokumenten; die Frage steht an beiden. Erledigt ist sie mit der Antwort
 * oder sobald beide in einem Dokument stehen.
 */
export type Grenzfragen = {
  ok: true;
  /** Der Kopf des Dokuments, an dem gefragt wurde. */
  kopf_id: string;
  fragen: {
    /** Was beim Beantworten zurueckgeht. */
    schluessel: string;
    /**
     * Die vordere und die hintere Seite, in der Reihenfolge der Aufnahme: je
     * die Kennung der Datei, der Kopf ihres Dokuments und ihre Seite darin.
     */
    blaetter: [Grenzfrageblatt, Grenzfrageblatt];
    /**
     * `zeichen_widersprechen`: etwas spricht dafuer, etwas dagegen, etwa die
     * Seitenzahl laeuft weiter, das „von“ nicht. `ohne_festes_zeichen`: nichts
     * Festes, aber die Seite sieht aus wie eine Folgeseite (dieselbe
     * Ueberschrift, „Seite 2“ nach einer Seite ohne Angabe).
     */
    grund: 'zeichen_widersprechen' | 'ohne_festes_zeichen';
    /** Die Frage, aus dem Katalog (`seiten_zusammen_frage`). */
    satz: string;
  }[];
};

/** Eine der beiden Seiten einer Frage. */
export type Grenzfrageblatt = { id: string; kopf_id: string; seite: number | null };

/**
 * Die Antwort auf eine Frage an einer Blattgrenze.
 * `POST /api/belege/[id]/grenzfrage` mit `{ "schluessel": "...", "antwort": "ja" | "nein" }`.
 * „ja“ verbindet die beiden Dokumente wie `POST /api/belege/[id]/verbinden`;
 * dessen Antwort steht unter `verbunden`, auch `nachzulesen`. „nein“ laesst
 * sie getrennt.
 */
export type Grenzfragebeantwortet = {
  ok: true;
  /** Der Kopf danach: nach „ja“ der des verbundenen Dokuments. */
  kopf_id: string;
  schluessel: string;
  antwort: 'ja' | 'nein';
  verbunden: DokumenteVerbunden | null;
};

/** Ein Kopffeld der Rechnung, das der Rechnungsnachtrag vergleicht. */
export type Rechnungsnachtragsfeld = 'lieferant' | 'rechnungsnummer' | 'rechnungsdatum' | 'bruttobetrag_cent' | 'nettobetrag_cent';

/**
 * Was eine nachgereichte Seite einer uebernommenen Rechnung Neues liefert.
 * `GET /api/belege/[id]/rechnungsnachtrag`, ADR 0446, Punkte 15 und 16.
 * Betraege in Cent, Daten als JJJJ-MM-TT.
 *
 * Die Rechnung bleibt uebernommen. Die neuen Werte gehoeren mit „pruefen“ in
 * die Maske; „Speichern“ uebernimmt neu wie an jeder uebernommenen Rechnung
 * (ADR 0359). Danach ist nichts mehr neu, und `offen` ist falsch. Laesst der
 * Vermieter die Werte liegen: `POST …/rechnungsnachtrag`.
 */
export type Rechnungsnachtrag = {
  ok: true;
  kopf_id: string;
  /** Ob die nachgereichte Seite etwas Neues liefert. Falsch heisst: nichts zu zeigen. */
  offen: boolean;
  /** Die nachgereichten Blaetter mit offenem Nachtrag. */
  blaetter: string[];
  /** Ein Kopffeld, das auf der Seite anders oder zusaetzlich steht. */
  felder: Array<{
    feld: Rechnungsnachtragsfeld;
    auf_der_seite: string | number;
    gespeichert: string | number | null;
    blatt: string;
  }>;
  /** Eine Zeile der Seite, die unter den gespeicherten Kostenzeilen fehlt. */
  positionen: Array<{
    bezeichnung: string | null;
    betrag_cent: number;
    von: string | null;
    bis: string | null;
    blatt: string;
  }>;
};

/** Antwort auf `POST /api/belege/[id]/rechnungsnachtrag`: erledigt, ohne zu aendern. */
export type RechnungsnachtragErledigt = { ok: true; kopf_id: string; blaetter: string[] };

/** Wie weit das Lesen einer Station ist. ADR 0278, Entscheidung 10. */
export type Stationslesestand = {
  stufe: Uploadstufe;
  /** Alle Blaetter der Station, eine Datei je Blatt. */
  insgesamt: number;
  /** Gelesen oder als nicht in Frage kommend abgelehnt. */
  gelesen: number;
  /**
   * Das juengste Lesen ist gescheitert, und das Blatt bekommt noch einen
   * Versuch: der Server nimmt es wieder auf (ADR 0311, Punkt 5).
   */
  gescheitert: number;
  /** Noch nie gelesen, und gerade liest es niemand. */
  offen: number;
  /** Der Server liest sie gerade, oder wartet zwischen zwei Versuchen (ADR 0311). */
  wird_gelesen: number;
  /**
   * Endgueltig gescheitert: jeder Versuch der Reihe ist gescheitert. Sie halten
   * die Station nicht an und bleiben je ein Dokument fuer sich; ein offener
   * Punkt mit "Noch einmal lesen" und "Entfernen" (ADR 0310, Punkt 5).
   */
  nicht_lesbar: string[];
  /**
   * Dieselben wie `nicht_lesbar`, mit dem Namen, den die Liste der Dokumente
   * zeigt (von Hand vergeben, sonst der Dateiname), und ob der Lesedienst
   * ausgefallen war (ADR 0420, Issue #1321). Fuer das Ergebnis am Ende der
   * Warteseite: „18 von 21 gelesen, 3 nicht lesbar“ mit Namen. Freiwillig,
   * damit aeltere Staende und Nachbauten ohne sie gelten.
   */
  nicht_lesbar_dokumente?: { beleg_id: string; name: string | null; ausfall: boolean }[];
  /**
   * Die Blaetter aus `nicht_lesbar`, deren letztes Lesen am Ausfall des
   * Lesedienstes scheiterte, nicht am Dokument (ADR 0420). Ist sie nicht
   * leer, zeigt die Warteseite den Satz `lesedienst_ausgefallen` statt des
   * Rats, neu hochzuladen oder zu entfernen. Freiwillig wie oben.
   */
  ausgefallen?: string[];
  /**
   * Jedes Blatt, das nicht gelesen ist, mit seinem Zustand und, solange der
   * Server zwischen zwei Versuchen wartet, dem Zeitpunkt des naechsten
   * (ADR 0311, Punkt 7). `ausfall`: das letzte Lesen scheiterte am Ausfall
   * des Lesedienstes (ADR 0420); sonst fehlend.
   */
  offene_blaetter: {
    beleg_id: string;
    zustand: 'ungelesen' | 'wird_gelesen' | 'gescheitert' | 'aufgegeben';
    naechster_versuch: string | null;
    ausfall?: true;
  }[];
  /**
   * Ob die Station zusammengefuegt ist: jedes Dokument, das nicht abgelehnt
   * und nicht vom Vermieter angefasst ist, traegt den Vermerk, und an keinem
   * ist noch etwas nachzulesen. ADR 0278.
   */
  zusammengefuegt: boolean;
  /**
   * Die Koepfe zusammengefuegter Dokumente, an denen noch nachzulesen ist,
   * aus dem Stand der Datenbank — nicht nur aus der Antwort des Anstosses,
   * der zusammengefuegt hat. Fuer jede Kennung `belegAuslesen`, bis sie hier
   * nicht mehr steht.
   */
  nachzulesen: string[];
  /** Wie viele Blaetter dieser Dokumente noch mit dem Fragebogen ihres Dokuments zu lesen sind. */
  noch_nachzulesen: number;
  /** Blaetter, deren Nachlesen dreimal gescheitert ist; sie behalten ihre erste Lesung. Ein Hinweis. */
  nicht_nachgelesen: number;
  /** Mehr als 200 Blaetter: diese Station wird nicht zusammengefuegt. */
  zu_gross: boolean;
  /**
   * Ob die Einrichtung weitergehen kann: jedes Blatt gelesen oder endgueltig
   * gescheitert, keines wird gerade gelesen, zusammengefuegt (oder zu gross
   * dafuer) und nichts mehr nachzulesen. ADR 0310.
   */
  fertig: boolean;
  /**
   * Wo die Station steht, fuer die Stufen der Warteseite (ADR 0326, Punkt 3):
   *
   *   lesen           mindestens ein Blatt ist noch nicht gelesen und nicht
   *                   endgueltig gescheitert
   *   zusammenfuegen  alles gelesen oder aufgegeben; zusammengefuegt,
   *                   nachgelesen oder uebernommen wird noch
   *   bereit          gleich `fertig`: die Pruefseite darf oeffnen
   *
   * Ein endgueltig gescheitertes Blatt haelt die Station nicht auf
   * (ADR 0326, Punkt 6); es steht unter `nicht_lesbar`.
   */
  zustand: 'lesen' | 'zusammenfuegen' | 'bereit';
  /**
   * Wie lange es noch etwa dauert, bis die Station bereit ist, als Spanne
   * ganzer Minuten ("noch etwa 4 bis 6 Minuten"), nach jedem Blatt neu
   * bestimmt (ADR 0326, Punkt 4). Gemessen am Durchsatz dieses Laufs, nicht
   * an der Dauer eines Aufrufs (`lib/beleg/restzeit.ts`).
   *
   * Null bei `bereit`, bei einer nicht abgeschickten Station, und solange
   * zu wenig gemessen ist: weniger als vier Blaetter seit dem Abschicken
   * fertig. Dann "wird geschaetzt".
   *
   * Dauert es laenger als geschaetzt, wird die Spanne nicht kleiner als
   * "1 bis 2"; warum, sagt `offene_blaetter` (ein Blatt mit
   * `naechster_versuch` wartet auf eine Wiederholung).
   */
  restzeit: { von_minuten: number; bis_minuten: number } | null;
  /**
   * Ob die Station abgeschickt ist (`upload_abschluss`, ADR 0080). Erst danach
   * liest der Server ihre Blaetter (ADR 0311). Eine Station, die nie
   * abgeschickt wurde, liest niemand: dort wartet die Warteseite nicht, und
   * ein Vermerk „wird gelesen“ in der Oberflaeche ist verwaist. Issue #904,
   * Nachpruefung vom 2026-10-15 (#1150).
   *
   * Der Server setzt beide immer. Freiwillig im Typ nur, damit der Nachbau
   * (`app/anbindung/mock.ts`, Nicos Bereich) sie nachziehen kann, ohne dass
   * diese Einreichung seine Datei aendert.
   */
  abgeschickt?: boolean;
  /** Wann sie abgeschickt wurde; null, solange sie es nicht ist. */
  abgeschickt_am?: string | null;
};

export type Lesestand = { ok: true; stationen: Stationslesestand[] };

/**
 * Ein Beleg, wie ihn die Liste zeigt.
 *
 * `objekt_id` ist null, solange er im Eingang liegt. Der Status ist abgeleitet
 * und keine Spalte: er ergibt sich daraus, ob eine Extraktion vorliegt, ob sie
 * gescheitert ist und ob der Nutzer bestaetigt hat.
 */
export type Belegstatus =
  /**
   * Abgelegt und noch nicht gelesen.
   *
   * Seit ADR 0079 der erste Zustand jeder hochgeladenen Datei. Er steht so
   * lange, bis der Vermieter seinen Teilschritt abschickt.
   */
  | 'abgelegt'
  | 'im_eingang'
  | 'nicht_lesbar'
  | 'zuordnung_pruefen'
  | 'gelesen'
  | 'geprueft';

// --- Das Archiv, ADR 0227 ----------------------------------------------------

/**
 * Die Dokumentgruppe: eine von fuenf Gruppen, unter denen das Archiv ein
 * Dokument fuehrt (ADR 0227, Punkt 7). Intern `dokumentgruppe`, weil
 * `Kategorie` besetzt ist (lib/beleg/feldverzeichnis.ts, ADR 0040). Das Wort
 * auf dem Bildschirm waehlt die Oberflaeche.
 */
export type Dokumentgruppe = 'mietvertrag' | 'rechnung' | 'betriebskostenabrechnung' | 'mietschreiben' | 'sonstiges';

/**
 * Zu welcher Dokumentgruppe jede der Dokumentarten gehoert. Die eine
 * Stelle dafuer (ADR 0227, Punkt 7), vollstaendig, damit eine neue Art hier
 * nicht fehlen kann. "Rechnung" sind genau die Arten mit `traegt_kosten`; die
 * Messdienstabrechnung ist die Abrechnung eines Dienstleisters und traegt
 * Kosten, die Betriebskostenabrechnung ist die eigene an den Mieter. Keine
 * Spalte: aendert sich die Art, folgt die Gruppe von selbst.
 */
export const DOKUMENTGRUPPE: Record<Dokumentart, Dokumentgruppe> = {
  mietvertrag: 'mietvertrag',
  mietanpassung: 'mietschreiben',
  eigene_abrechnung: 'betriebskostenabrechnung',
  rechnung: 'rechnung',
  abschlagsrechnung: 'rechnung',
  gebuehrenbescheid: 'rechnung',
  versicherungsbeitrag: 'rechnung',
  mahnung: 'rechnung',
  messdienstabrechnung: 'rechnung',
  // Eine Rechnung mit eigenem Namen (ADR 0242).
  hausgeldabrechnung: 'rechnung',
  leistungsnachweis: 'sonstiges',
  lieferschein: 'sonstiges',
  informationsblatt: 'sonstiges',
  eigene_notiz: 'sonstiges',
  angebot: 'sonstiges',
  kontoauszug: 'sonstiges',
  // Eine Unterlage zum Objekt und keine Rechnung, obwohl sie vom selben
  // Absender kommt wie die Hausgeldabrechnung (ADR 0250).
  wirtschaftsplan: 'sonstiges',
  sonstiges: 'sonstiges',
  unlesbar: 'sonstiges',
};

/**
 * Die Dokumentgruppe zur geltenden Art (`beleg.geltende_art`, ADR 0234), auch
 * wenn sie als blosses `string` aus der Datenbank kommt. Ungelesen oder
 * unbekannt: Sonstiges.
 */
export function dokumentgruppe(art: string | null | undefined): Dokumentgruppe {
  return typeof art === 'string' && Object.prototype.hasOwnProperty.call(DOKUMENTGRUPPE, art)
    ? DOKUMENTGRUPPE[art as Dokumentart]
    : 'sonstiges';
}

/**
 * Warum die Software ein Mieterhoehungsschreiben ins Archiv einordnet
 * (ADR 0227, Punkt 2). Die kurzen Worte und der Satz dazu kommen vom Server
 * (`grund_text`, `satz`, `archivsatz`).
 */
export type Einordnungsgrund = 'vor_beginn' | 'frueherer_vertrag' | 'schon_erfasst' | 'ueberholt' | 'in_mark' | 'fremde_anschrift';

/**
 * Warum ein Dokument im Archiv steht: von der Software eingeordnet
 * (`Einordnungsgrund`), vom Vermieter ohne Stufe archiviert
 * (`von_ihnen_archiviert`, Punkt 3), oder vom Vermieter als frueherer Vertrag
 * markiert (`von_ihnen_als_frueherer_vertrag`, Punkt 8; ADR 0213). Der letzte
 * Schluessel faellt mit Absicht nicht mit `frueherer_vertrag` zusammen: der
 * meint ein Schreiben, das zu einem solchen Vertrag gehoert. Seit ADR 0336,
 * Punkt 2, legt auch die Software einen Vertrag als frueheren ab, wenn der
 * Nachfolger vor der Grenze des Hauses einzog (`vormieter_vor_grenze`).
 * Seit ADR 0391 steht dort auch eine eigene Abrechnung, die nach dem Vermieter
 * zu keinem seiner Objekte gehoert (`von_ihnen_keinem_objekt`, Issue #942);
 * sie ist die erste Dokumentart neben Schreiben und Vertrag im Archiv.
 */
export type Archivgrund =
  | Einordnungsgrund | 'von_ihnen_archiviert' | 'von_ihnen_als_frueherer_vertrag' | 'vormieter_vor_grenze'
  | 'von_ihnen_keinem_objekt'
  /**
   * Ein Mietvertrag, dessen Vermieter der Vermieter in der Liste bekannter
   * Namen als „jemand anderes“ gemerkt hat (ADR 0389, Punkt 9). Zurueck geht
   * er, wenn der Eintrag eine andere Rolle bekommt oder entfernt wird
   * (`/api/bekannte-namen/[id]`), nicht ueber das Zurueckholen.
   */
  | 'vermieter_ist_jemand_anderes';

/**
 * Warum ein Mieterhoehungsschreiben eine offene Aufgabe bleibt (ADR 0227,
 * Punkte 4 und 5). Die Liste steht im Code und nicht in der Datenbank; eine
 * Oberflaeche, die einen Grund nicht kennt, zeigt `grund_text` und `satz`.
 */
export type Aufgabengrund =
  | 'kein_mietverhaeltnis' | 'aendert_miete' | 'vertrag_offen' | 'mehrdeutig' | 'betrag_fehlt' | 'ohne_stichtag'
  | 'zweites_schreiben' | 'keine_anpassung' | 'nicht_zuzuordnen' | 'frueherer_vertrag_im_zeitraum'
  | 'vor_beginn_offen' | 'nach_ende' | 'zurueckgeholt';

/**
 * Ein Mieterhoehungsschreiben, das eine offene Aufgabe ist. ADR 0227.
 *
 * Die Zuordnung -- `objekt_id`, `mietverhaeltnis_id`, `vertrag_id` -- ist
 * berechnet und steht nirgends gespeichert; sie fuehrt zum Vorschlag der
 * Belegseite und zur Wahl von Hand (`von_hand`). Ein Schreiben traegt sein
 * Objekt erst, wenn der Vermieter es anwendet oder archiviert.
 */
export type Schreibaufgabe = {
  /** Der Kopf des Schreibens. */
  beleg_id: string;
  archiv: false;
  grund: Aufgabengrund;
  /** Der Grund in kurzen Worten, etwa „kein Mietverhältnis gefunden“. */
  grund_text: string;
  /** Der Satz fuer den Vermieter, mit den Daten dieses Schreibens. */
  satz: string;
  /**
   * Das Objekt: das am Schreiben, sonst das eine zur Anschrift, sonst ohne
   * lesbare Anschrift das des Mieters, zu dem der Empfaenger genau passt. Null,
   * wenn keines feststeht -- auch, wenn der Empfaenger genau Mieter in einem
   * anderen Objekt ist als dem der Anschrift.
   */
  objekt_id: string | null;
  /** Das Mietverhaeltnis, nur wenn der Empfaenger genau passt und die Anschrift nicht widerspricht. */
  mietverhaeltnis_id: string | null;
  /** Der gelesene Vertrag, zu dem es gehoert: noch nicht uebernommen, oder als frueherer markiert. */
  vertrag_id: string | null;
};

/** Die gelesene Anschrift an einem Dokument im Archiv, wie gelesen. */
export type GeleseneArchivanschrift = {
  strasse: string | null;
  hausnummer: string | null;
  plz: string | null;
  ort: string | null;
};

/**
 * Ein Dokument im Archiv. ADR 0227, Punkte 7 bis 9.
 *
 * Am Dokument stehen die Dokumentgruppe, die gelesene Anschrift, der gelesene
 * Empfaenger und das gelesene Datum, aus der Rohfassung der juengsten Lesung.
 * **Keine Zuordnung zu Mieter, Einheit oder Mietverhaeltnis** und kein Objekt,
 * das nicht schon am Beleg stand (`objekt_id`).
 *
 * Wer es eingeordnet hat, sagt `eingeordnet_von`, und `archivsatz` ist der
 * Satz, der ueberall stehen muss, wo das Dokument erscheint (Punkt 9):
 * „Von der Software eingeordnet, nicht von Ihnen geprüft: {Grund}.“, „Von
 * Ihnen archiviert.“, oder beim frueheren Vertrag, dass der Vermieter ihn so
 * markiert hat und er nicht uebernommen ist. Zurueckholen laesst sich jedes
 * (`POST /api/belege/[id]/zurueckholen`).
 */
export type Archiveintrag = {
  /** Der Kopf des Dokuments. */
  beleg_id: string;
  archiv: true;
  grund: Archivgrund;
  /** Die Software (`Einordnungsgrund`) oder der Vermieter (seine beiden Gruende). */
  eingeordnet_von: 'software' | 'vermieter';
  /** Der Grund in kurzen Worten, etwa „Beträge in DM“. */
  grund_text: string;
  /** Der Satz mit den Daten dieses Dokuments, etwa „Die Beträge stehen in DM.“ */
  satz: string;
  /** Wer es eingeordnet hat und warum, fertig fuer den Bildschirm (Punkt 9). */
  archivsatz: string;
  /** Aus der geltenden Art (ADR 0234), `dokumentgruppe` in dieser Datei. */
  dokumentgruppe: Dokumentgruppe;
  /** Das Objekt, nur wenn es schon am Beleg steht. Das Einordnen setzt keines. */
  objekt_id: string | null;
  /** Die gelesene Anschrift. */
  anschrift: GeleseneArchivanschrift;
  /** Die gelesenen Empfaenger, beim Vertrag die Mieter, je „Vorname Nachname“. */
  empfaenger: string[];
  /** Beim Schreiben das Datum des Schreibens, sonst sein „gilt ab“; beim Vertrag der Mietbeginn. JJJJ-MM-TT. */
  datum: string | null;
};

/** Eine Einstufung: offene Aufgabe oder Dokument im Archiv. ADR 0227. */
export type Archiveinstufung = Schreibaufgabe | Archiveintrag;

/**
 * Die Einstufung fuer Archiv, Aufgaben und Zaehler:
 * `GET /api/mietanpassungen/einstufung`. ADR 0227, Punkte 8 und 11.
 *
 * Je Mieterhoehungsschreiben, das zu keiner Stufe geworden ist, eine
 * Einstufung, berechnet gegen den heutigen Stand; dazu jeder als frueher
 * markierte Vertrag. **Die eine Regel, was zum Archiv gehoert: `archiv`
 * wahr.** Andere Dokumentarten kommen nicht vor.
 */
export type Einstufungsliste = { ok: true; einstufungen: Archiveinstufung[] };

/**
 * Die Antwort auf das "Fertig" der Vertragspruefung,
 * `POST /api/mietanpassungen/archiv`. ADR 0227, Punkt 11. Geschrieben wird
 * dabei nichts.
 */
export type SchreibenEingeordnet = {
  ok: true;
  /** Die Schreiben, die die Software ins Archiv einordnet, mit Grund und Satz. */
  eingeordnet: Archiveintrag[];
  /** Die Schreiben, die eine Wirkung haben koennten: offene Aufgaben, mit Satz und Zuordnung. */
  offen: Schreibaufgabe[];
};

/**
 * Der Rumpf von `POST /api/belege/[id]/hinweisantwort`. ADR 0256.
 *
 * `schluessel` ist der eines Befundes aus dem Vorschlag, `antwort` eine seiner
 * `antworten`, oder null, um eine Antwort zurueckzunehmen.
 */
export type Hinweisantworteingabe = { schluessel: string; antwort: string | null };

/** Die Antwort darauf. */
export type Hinweisbeantwortet = {
  ok: true;
  /** Der Kopf des Dokuments, an dem die Antwort liegt. */
  beleg_id: string;
  schluessel: string;
  /** Die gespeicherte Antwort, oder null, wenn sie zurueckgenommen ist. */
  antwort: Hinweisantwort | null;
  /**
   * War die Antwort eine Rolle (ADR 0389), der Eintrag in der Liste bekannter
   * Namen, unter dem sie fuer alle Dokumente gilt. Sonst fehlt das Feld.
   */
  name?: BekannterName;
  /**
   * Nur nach `fremd` auf `abrechnung_anderer_absender` (ADR 0389, Punkt 7;
   * ADR 0391): die Abrechnungen, die dabei ins Archiv gegangen sind, diese
   * zuerst, dann jede andere offene desselben Absenders (gleicher Schluessel).
   * Sonst fehlt das Feld.
   */
  abrechnungen_archiviert?: AbrechnungArchiviert[];
};

/**
 * Wer ein Name auf einem Dokument ist, gemerkt je Account (ADR 0389,
 * Migration 0134): `bin_ich` (das bin ich, nur anders geschrieben),
 * `vertrete_ich` (ein Vermieter, den ich vertrete; steht am Namen des
 * Vertretenen, nie am Vertreter), `hausverwaltung` (meine Hausverwaltung),
 * `frueherer_eigentuemer` (der Vertrag gilt weiter, Vermieter ist heute, wer
 * in den Profildaten steht), `fremd` (jemand anderes, nicht mein Vertrag,
 * nicht meine Abrechnung: das Dokument steht im Archiv, es entsteht nichts
 * daraus).
 */
export type Namensrolle = 'bin_ich' | 'vertrete_ich' | 'hausverwaltung' | 'frueherer_eigentuemer' | 'fremd';

/** Ein Eintrag der Liste bekannter Namen. ADR 0389. */
export type BekannterName = {
  id: string;
  /** Der Name, wie er zuerst gelesen wurde: ohne Vertreter, ohne Anschrift. */
  name: string;
  rolle: Namensrolle;
  erstellt_am: string;
  geaendert_am: string;
};

/** `GET /api/bekannte-namen`: die ganze Liste, nach Namen sortiert. */
export type BekannteNamen = { ok: true; namen: BekannterName[] } | Fehler;

/**
 * Ein Treffer der kleinen Suche in der Zentrale (#1610, Punkt 5): ein Mieter,
 * eine Einheit oder ein Objekt. Jeder nennt sein Objekt, Mieter und Einheit
 * dazu ihre Einheit. Gesucht wird nur in Namen, Bezeichnungen und Anschrift,
 * nie im Text der Dokumente (#1358 bleibt draussen).
 *
 * Beim Mieter das Mietverhaeltnis, das heute laeuft oder noch beginnt; hat
 * die Einheit keines davon, das juengste. `stand` sagt, welches es ist.
 */
export type Suchtreffer = {
  art: 'mieter' | 'einheit' | 'objekt';
  objekt_id: string;
  objekt: string;
  /** „Strasse Nr, PLZ Ort“ des Objekts. */
  anschrift: string;
  einheit_id: string | null;
  einheit: string | null;
  /** Nur beim Mieter: alle Namen des Mietverhaeltnisses, Hauptmieter zuerst. */
  mieter: string | null;
  mietverhaeltnis_id: string | null;
  beginn: string | null;
  ende: string | null;
  stand: 'laufend' | 'kuenftig' | 'beendet' | null;
};

/**
 * `GET /api/suche?q=…`. Unter zwei Zeichen leer. Hoechstens `SUCHE_HOECHSTENS`
 * Treffer, `mehr` sagt, ob weitere da waeren.
 */
export type Suchergebnis = { ok: true; treffer: Suchtreffer[]; mehr: boolean } | Fehler;

/** So viele Treffer gehen hoechstens zurueck. */
export const SUCHE_HOECHSTENS = 20;

/** Ab so vielen Zeichen wird gesucht. */
export const SUCHE_AB_ZEICHEN = 2;

/** Der Rumpf von `PUT /api/bekannte-namen/[id]`: die neue Rolle. */
export type BekannterNameEingabe = { rolle: Namensrolle };

/** Die Antwort auf `PUT /api/bekannte-namen/[id]`. */
export type BekannterNameGesetzt = {
  ok: true;
  name: BekannterName;
  /**
   * Nur nach der Rolle `fremd` (ADR 0394, Punkt 1): die offenen eigenen
   * Abrechnungen, die dabei ins Archiv gegangen sind, weil ihr Absender jetzt
   * als „jemand anderes“ bekannt ist. Leer, wenn keine offen war. Sonst fehlt
   * das Feld.
   */
  abrechnungen_archiviert?: AbrechnungArchiviert[];
  /**
   * Nur beim Wechsel weg von `fremd` auf eine eigene Rolle (ADR 0394,
   * Punkt 2): wieviele eigene Abrechnungen wegen dieses Absenders im Archiv
   * liegen. Ueber null fragt die Oberflaeche, ob sie zurueckkommen
   * (`bekannterNameZurueckholen`); „Im Archiv lassen“ schickt nichts. Sonst
   * fehlt das Feld.
   */
  im_archiv_wegen_absender?: number;
} | Fehler;

/**
 * Die Antwort auf `POST /api/bekannte-namen/[id]/zurueckholen` (ADR 0394,
 * Punkt 2): die Abrechnungen, die wegen dieses Absenders im Archiv lagen und
 * jetzt wieder offen sind.
 */
export type AbsenderZurueckgeholt = { ok: true; name_id: string; zurueckgeholt: string[] } | Fehler;

/** Die Antwort auf `DELETE /api/bekannte-namen/[id]`. Danach fragt das Dokument wieder. */
export type BekannterNameEntfernt = { ok: true; id: string } | Fehler;

/**
 * Wer der Name auf einem Dokument ist, vom Server verglichen (ADR 0389,
 * #910): der Vermieter im Vertrag (`vermieter_abgleich`) oder der Absender
 * einer eigenen Abrechnung (`absender_abgleich`). Die Oberflaeche zeigt es
 * und rechnet nichts: welches Dokument, welcher Name, und was Profildaten und
 * Liste dazu sagen.
 */
export type Namensabgleich = {
  /**
   * `passt`: der Name nennt eine Partei der Profildaten. `bekannt`: er passt
   * nicht, steht aber in der Liste (`rolle`). `unterschied`: weder noch, die
   * Frage ist offen. Null: nichts zu vergleichen (kein Name gelesen, keine
   * Profildaten, oder der Name stand nur im Aufdruck des Vordrucks).
   */
  ergebnis: 'passt' | 'bekannt' | 'unterschied' | null;
  /**
   * Der Name, um den es geht: ohne Vertreter, ohne Anschrift und ohne einen
   * Mieter desselben Vertrags. Null, wenn keiner gelesen ist.
   */
  gelesen: string | null;
  /** Der Wortlaut vom Dokument, wie gelesen, samt „vertreten durch …“. */
  wortlaut: string | null;
  /** Wer laut Dokument fuer den Vermieter handelt („vertreten durch …“), oder null. */
  vertreter: string | null;
  /** Ob der Vertreter eine Partei der Profildaten ist. Null: keiner, oder nichts zu vergleichen. */
  vertreter_wie_profil: boolean | null;
  /** Die Rolle des Vertreters in der Liste, wenn er dort steht. */
  vertreter_rolle: Namensrolle | null;
  /** Der Name aus den Profildaten: die Gesellschaft, sonst der Anzeigename, sonst Vor- und Familienname. */
  profilname: string | null;
  /** Die Rolle des Namens in der Liste, auch bei `passt`, wenn er dort steht. */
  rolle: Namensrolle | null;
  /** Der Eintrag dazu, zum Aendern oder Entfernen ueber `/api/bekannte-namen/[id]`. */
  name_id: string | null;
  /**
   * Ein aehnlicher Eintrag der Liste, nur als Vorbelegung der offenen Frage:
   * gleich bis auf einen Lesefehler oder einen Namen mehr oder weniger, aber
   * nicht derselbe Schluessel („Hans Meier“ und „Hans Maier“). Er gilt nicht
   * als bekannt; die Frage bleibt offen (ADR 0389, Durchsicht von C1). Null
   * bei `passt` und `bekannt`.
   */
  vorbelegung: { name_id: string; name: string; rolle: Namensrolle } | null;
  /**
   * Der Name steht in der Liste als `fremd` und passt nicht zu den
   * Profildaten: nicht das Dokument des Vermieters. Ein Vertrag steht dann im
   * Archiv, und aus ihm entsteht kein Mietverhaeltnis (ADR 0389).
   */
  nicht_meins: boolean;
  /**
   * Der gelesene Vermieter stand nur im Aufdruck des Vordrucks (Fusszeile des
   * Verlags, #910 Notiz 6) und gilt nicht als Vermieter. Das Feld `vermieter`
   * des Vorschlags ist dann leer.
   */
  vordruck: boolean;
  /** Welches Dokument: der Dateiname beim Hochladen. */
  datei: string | null;
  /** Die Mieter, die das Dokument nennt, je mit Vor- und Familienname. */
  mieter: string[];
  /** Die Anschrift des Objekts laut Dokument: „Straße Nr, PLZ Ort“, soweit gelesen. */
  anschrift: string | null;
  /** Die Lage der Wohnung laut Dokument, etwa „2. OG links“. */
  lage: string | null;
};

/**
 * Die Antwort auf das Zurueckholen, `POST /api/belege/[id]/zurueckholen`.
 * ADR 0227, Punkt 10.
 */
export type Zurueckgeholt = {
  ok: true;
  /** Der Kopf des Dokuments. */
  beleg_id: string;
  /**
   * Wer es ins Archiv gebracht hatte: die Software (`eingeordnet`), der
   * Vermieter ohne Stufe (`archiviert`), oder er als frueheren Vertrag
   * (`frueherer_vertrag`). Das Dokument ist danach wieder offen: eine Aufgabe,
   * oder ein Vertrag auf dem Pruefbildschirm.
   */
  fall: 'eingeordnet' | 'archiviert' | 'frueherer_vertrag';
  /** Wann zurueckgeholt, wie in `beleg.zurueckgeholt_am`. */
  zurueckgeholt_am: string;
  /**
   * Beim frueheren Vertrag der Satz, dass ein beim Markieren angegebener
   * Auszug bei der Uebernahme wieder anzugeben ist: er steht nirgends am
   * Beleg. Sonst null.
   */
  hinweis: string | null;
};

export type Beleg = {
  id: string;
  objekt_id: string | null;
  /**
   * Wie das Blatt heisst — aus dem gebildet, was gelesen wurde.
   *
   * Nicht abgelegt, sondern bei jeder Abfrage neu gebildet
   * (`lib/beleg/benennung.ts`). Wird ein Blatt spaeter besser gelesen oder
   * einem Haus zugeordnet, verbessert sich sein Name von selbst.
   * `original_dateiname` steht weiterhin daneben und bleibt, was der Vermieter
   * hochgeladen hat. → ADR 0113
   *
   * Seit ADR 0277 gilt ein Name von Hand vor der Regel, ueberall. Ob `name`
   * von Hand kommt, sagt `name_von_hand`.
   */
  name: string;
  /**
   * Ob `name` von Hand vergeben ist (`PUT /api/belege/[id]/name`). ADR 0277.
   *
   * Freiwillig wie `frueherer_vertrag`; der Server schickt es immer.
   */
  name_von_hand?: boolean;
  /**
   * Der Name nach der Regel (ADR 0113, 0150), auch wenn ein Name von Hand
   * gilt: als Vorschlag beim Umbenennen, und weil Zuruecksetzen ihn wieder
   * gelten laesst. ADR 0277. Freiwillig; der Server schickt es immer.
   */
  name_nach_regel?: string;
  /**
   * Was die Einordnung gelesen hat. **Nicht** die Art, mit der gerechnet wird:
   * das ist `geltende_art`. Sie bleibt, auch wenn der Vermieter eine andere
   * bestaetigt, denn an ihr wird gemessen, wie gut die Einordnung liest.
   * ADR 0234.
   */
  dokumentart: Dokumentart | null;
  /**
   * Die Art, die der Vermieter nach dem Lesen bestaetigt hat, am Kopf des
   * Dokuments. Null: keine bestaetigt. ADR 0234.
   *
   * Freiwillig wie `frueherer_vertrag`; der Server schickt es immer.
   */
  bestaetigte_art?: Dokumentart | null;
  /** Wann sie bestaetigt wurde. Null, wenn keine bestaetigt ist. Freiwillig wie darueber. */
  art_bestaetigt_am?: string | null;
  /**
   * Die bestaetigte Art, wo sie gesetzt ist, sonst die gelesene (`dokumentart`).
   * **Mit ihr rechnet die Oberflaeche die Station** (`station()` in
   * components/upload.tsx), und nach ihr hat der Server `kostenbeleg`, den
   * Namen und den Vorschlag gebildet. Die Regel "bestaetigt vor gelesen" steht
   * nur am Server (Migration 0066, generierte Spalte). ADR 0234, Folgen.
   *
   * Freiwillig wie `frueherer_vertrag`; der Server schickt es immer.
   */
  geltende_art?: Dokumentart | null;
  /**
   * Der Teilschritt, in dem der Vermieter die Datei abgelegt hat.
   *
   * Aussage des Nutzers, nicht Ergebnis der Einordnung — die steht in
   * `dokumentart` daneben. Null heisst: ausserhalb des gefuehrten Uploads
   * hereingekommen. Siehe ADR 0074.
   */
  erklaerte_art: Uploadstufe | null;
  original_dateiname: string | null;
  /**
   * Wie gross die abgelegte Datei ist, in Bytes.
   *
   * **Null heisst: nicht festgehalten, und nicht null Bytes.** Eine leere Datei
   * nimmt die Ablage gar nicht an. Null trifft jeden Beleg, der vor
   * Migration 0041 abgelegt wurde, und jeden von Hand erfassten ohne Datei. Wer
   * daraus "0 B" macht, behauptet eine Groesse, die nie gemessen wurde.
   */
  groesse_bytes: number | null;
  /**
   * Der Medientyp der abgelegten Datei, etwa 'application/pdf'.
   *
   * Abgeleitet und keine Spalte: er ergibt sich aus der Endung des abgelegten
   * Pfades, den `ERLAUBT` beim Annehmen gesetzt hat. Null heisst: keine Datei,
   * oder eine Endung ausserhalb dieser Liste. Siehe medientypAus() in
   * lib/server/belege.ts und Migration 0041.
   */
  medientyp: string | null;
  /**
   * Ob zu diesem Beleg keine Datei vorliegt: eine Rechnung, die von Hand ohne
   * Datei erfasst ist (ADR 0383, `belegOhneDatei`). Sie hat nichts zum
   * Ansehen und wird nie gelesen; die Blattansicht liefert keine Seite. Aus
   * `datei_pfad` abgeleitet und keine Spalte: einen anderen Weg zu einem
   * Beleg ohne Datei gibt es nicht. Freiwillig fuer den Nachbau; der Server
   * schickt es immer.
   */
  ohne_datei?: boolean;
  lieferant: string | null;
  rechnungsnummer: string | null;
  rechnungsdatum: string | null;
  /** Das genaue Zahlungsdatum. Freiwillig, auch beim Abflussprinzip (ADR 0355). */
  zahlungsdatum: string | null;
  /**
   * Der Monat, in dem die Rechnung bezahlt wurde, als JJJJ-MM ("2025-08"),
   * wie der Vermieter ihn angibt. Null: nicht angegeben. Migration 0124,
   * ADR 0355. Freiwillig, weil die Oberflaeche Belege auch selbst baut; der
   * Server schickt ihn immer.
   */
  bezahlt_im_monat?: string | null;
  /**
   * Was die Seite zur Frage „bezahlt im …“ braucht, vom Server gerechnet
   * (ADR 0355): ob gefragt wird, wohin der Beleg faellt, welche Monate zur
   * Wahl stehen. Siehe `Zahlungsfrage`. Freiwillig wie darueber.
   */
  zahlungsfrage?: Zahlungsfrage;
  /**
   * Das Abrechnungsjahr, in dem die Rechnung bezahlt wurde, wie der Vermieter
   * es angab ("bezahlt im Abrechnungsjahr ..."). Null: nicht angegeben.
   * Migration 0077, ADR 0253. Seit ADR 0355 nicht mehr gefragt; gespeichert
   * zaehlt es weiter, nach dem Monat.
   *
   * Freiwillig, weil die Oberflaeche Belege auch selbst baut; der Server
   * schickt es immer.
   */
  bezahlt_im_jahr?: number | null;
  /**
   * In welches Abrechnungsjahr die Rechnung beim Abflussprinzip faellt, nach
   * der einen Regel aus ADR 0355: Zahlungsdatum, sonst `bezahlt_im_monat`
   * (ausser im Grenzmonat), sonst `bezahlt_im_jahr`, sonst bei Hausgeld- und
   * Messdienstabrechnungen der Leistungszeitraum (aus den Kostenzeilen, vor
   * dem Bestaetigen aus der Lesung), sonst das Rechnungsdatum. Null: nichts
   * davon ist bekannt.
   *
   * Abgeleitet und keine Spalte, nach dem Wirtschaftsjahr des Objekts, im
   * Eingang nach dem des vorbelegten Objekts (ADR 0352); ohne beides nach dem
   * Kalenderjahr. Das Jahr allein sagt dem Vermieter nichts, wenn das
   * Wirtschaftsjahr nicht am 1. Januar beginnt; ausgeschrieben steht es in
   * `zahlungsfrage.zeitraum`. Ohne eigene Angabe ist es das Jahr des
   * Leistungszeitraums oder des Rechnungsdatums -- die Vorbelegung fuer "bezahlt im Abrechnungsjahr",
   * ohne dass die Oberflaeche rechnet. Ob der Vermieter selbst etwas gesagt
   * hat, steht in `zahlungsdatum` und `bezahlt_im_jahr`.
   *
   * Freiwillig wie darueber; der Server schickt es immer.
   */
  abflussjahr?: number | null;
  bruttobetrag_cent: number | null;
  nettobetrag_cent: number | null;
  ocr_konfidenz: number | null;
  vom_nutzer_geprueft: boolean;
  /**
   * Ein Mietvertrag, der als frueherer Vertrag abgelegt und nicht uebernommen
   * ist: ein juengeres Mietverhaeltnis derselben Wohnung begann vor dem
   * Stichtag. Er bleibt ungeprueft und wirkt auf nichts. ADR 0213, Punkt 4.
   *
   * Freiwillig, weil die Oberflaeche Belege auch selbst baut; der Server
   * schickt es immer.
   */
  frueherer_vertrag?: boolean;
  /**
   * Das Objekt, mit dem das Dokument hochgeladen wurde, wenn die Erkennung es
   * nach dem Lesen einem anderen zugeordnet hat (ADR 0352). Sonst null. Dazu
   * gehoert der Hinweis mit dem Knopf „Zurueck zu ‹Objekt›“
   * (`belegObjektZurueck`). Freiwillig; der Server schickt es immer.
   */
  objekt_umgehaengt_von?: string | null;
  /**
   * Das Mietverhaeltnis, bei dem ein Dokument ohne Wirkung abgelegt ist
   * (ADR 0480, Punkt 6, Migration 0154). Freiwillig; der Server schickt es.
   */
  mietverhaeltnis_id?: string | null;
  /**
   * Wann die Software das Blatt ohne Pruefbildschirm uebernommen hat, weil
   * jedes Pflichtfeld klar gelesen war. Null: nie automatisch uebernommen.
   * Migration 0064, ADR 0206.
   *
   * Freiwillig aus demselben Grund wie `frueherer_vertrag`; der Server
   * schickt es immer.
   */
  automatisch_uebernommen_am?: string | null;
  /**
   * Nicht uebernommen, uebernommen und ungeprueft, oder geprueft. Abgeleitet
   * aus `vom_nutzer_geprueft` und `automatisch_uebernommen_am`
   * (`uebernahmezustand` in lib/lesezustand.ts). Ein Mietverhaeltnis erreicht
   * den Zustand seines Vertrags ueber `beleg_id`. ADR 0206, Punkt 1.
   *
   * Freiwillig wie darueber; der Server schickt es immer.
   */
  uebernahme?: Uebernahmezustand;
  /**
   * Nur bei einer eigenen Abrechnung: das Jahr der neueren Abrechnung
   * derselben Einheit, die sie abloest. Null, wenn sie nicht abgeloest ist.
   * Eine abgeloeste Abrechnung muss weder uebernommen noch bestaetigt
   * werden; ihr Zustand bleibt, wie er ist. ADR 0271, Issue #633.
   *
   * Freiwillig wie darueber; der Server schickt es immer.
   */
  abgeloest_durch_jahr?: number | null;
  /**
   * Nur bei einer eigenen Abrechnung ohne Objekt: das Objekt, zu dem die
   * gelesene Anschrift passt -- sicher erkannt und ohne abweichende Strasse
   * oder Postleitzahl (`hausOhnePruefseite`, ADR 0294). Nie ueber Absender,
   * Verwalter, Kontoinhaber oder Mieternamen. Null: keines passt, mehrere
   * passen gleich, keine Anschrift gelesen, oder die Abrechnung liegt im
   * Archiv. Die Liste der Abrechnungen gruppiert danach, wo `objekt_id` leer
   * ist; zugeordnet ist damit nichts. ADR 0391, Issue #918.
   *
   * Freiwillig, weil der Nachbau es nicht liefert; der Server schickt es bei
   * jeder eigenen Abrechnung.
   */
  erkanntes_objekt_id?: string | null;
  /**
   * Nur bei einer eigenen Abrechnung: ob der Vermieter sie ins Archiv gelegt
   * hat, weil sie zu keinem seiner Objekte gehoert (ADR 0391, Issue #942).
   * Sie ist dann nicht uebernommen und wartet auf nichts; zurueckholen geht
   * wie bei jedem Dokument im Archiv. Freiwillig wie darueber.
   */
  abrechnung_im_archiv?: boolean;
  /**
   * Nur am Kopf: wie viele Fragen „Gehören diese beiden Seiten zusammen?“ an
   * diesem Dokument offen sind (ADR 0524). Die Fragen selbst holt
   * `GET /api/belege/[id]/grenzfrage`. Freiwillig, weil der Nachbau es nicht
   * liefert; der Server schickt es an jedem Kopf.
   */
  grenzfragen_offen?: number;
  notiz: string | null;
  /**
   * Wann der Entwurf dieses Belegs zuletzt gespeichert wurde. Null: es liegt
   * keiner vor. Woran die Rechnungsliste „angefangen“ zeigt; den Inhalt holt
   * `belegEntwurfLesen`. ADR 0255, Issue #580.
   *
   * Freiwillig wie `frueherer_vertrag`; der Server schickt es immer.
   */
  entwurf_geaendert_am?: string | null;
  erstellt_am: string;
  status: Belegstatus;
  /** Die juengste Extraktion, falls es eine gibt. */
  vorschlag: unknown;
  befunde: unknown;
  /** Die Sicherheit je Feld aus derselben Extraktion. Siehe BelegGelesen. */
  verankerung: Record<string, Verankerung> | null;
  /**
   * Der Satz an den Vermieter, wenn das Lesen gescheitert ist und der Server
   * es nicht gerade selbst noch einmal versucht. Wartet er auf den naechsten
   * Versuch, ist es null, der Status `abgelegt` und `naechster_versuch`
   * gesetzt. Issue #944, Punkt 6.
   */
  lesefehler: string | null;
  /**
   * Wann der Server das Lesen von selbst noch einmal versucht, solange er
   * zwischen zwei Versuchen wartet. Sonst null. Issue #944.
   *
   * Freiwillig wie `frueherer_vertrag`; der Server schickt es immer.
   */
  naechster_versuch?: string | null;
  /**
   * Ob der Server das Blatt gerade in diesem Augenblick liest, statt zwischen
   * zwei Versuchen zu warten. Issue #1035, Wunsch aus #1057. Freiwillig wie
   * `naechster_versuch`; der Server schickt es immer.
   */
  liest_gerade?: boolean;
  /**
   * Das an der Anschrift sicher erkannte Objekt, wenn das Dokument noch keines
   * hat (`objekt_fall` ist `sicher`). Sonst null. Bis zum 2026-10-07 in der
   * Liste immer null (Issue #794).
   */
  vorschlag_objekt: Objektvorschlag | null;
  /**
   * Welches Objekt die Anschrift erkennen laesst, in der Form aus ADR 0294,
   * bei jedem Laden der Liste neu gerechnet aus den abgelegten Lesungen und
   * dem Bestand von heute (Issue #794). Nennt das Dokument die Anschrift
   * seines Objekts gekennzeichnet (`gelesene_anschrift`), ist es die Erkennung
   * nur dieser Anschrift. Dieselbe Regel und derselbe Text wie
   * beim Oeffnen der Rechnung (`BelegentwurfStand.objekt_erkennung`, #716):
   * ein Haus, das seither angelegt oder berichtigt wurde, zaehlt mit.
   *
   * Nur an einem ungeprueften Dokument ohne Objekt, und nicht an Mietvertrag,
   * Mieterhoehung und eigener Abrechnung: die erkennen ihr Haus auf ihrer
   * eigenen Seite aus den gelesenen Feldern, und aus einem Mietvertrag kann es
   * erst entstehen. Sonst fehlt das Feld. Null: nichts zu erkennen oder die
   * Lesungen nicht zu holen (`objekt_fall` ist dann `unbekannt`).
   *
   * Freiwillig, weil der Nachbau es nicht immer liefert; der Server schickt
   * es, wo es gilt.
   */
  objekt_erkennung?: Erkennung | null;
  /**
   * Passt die Anschrift auf mehrere Objekte, stehen sie hier, mit Namen; leer
   * im Normalfall. Nur, wo auch `objekt_erkennung` steht. Issue #794.
   */
  passende_objekte?: PassendesObjekt[];
  /**
   * Ob und wozu das Dokument passt, in einem Wort (`Objektfall`). Nur, wo
   * auch `objekt_erkennung` steht; dort nie null. Issue #794.
   */
  objekt_fall?: Objektfall;
  /**
   * Die Anschrift, die das Dokument fuer sein Objekt nennt, lesbar:
   * „Musterweg 12, 12345 Musterstadt“ (`genannteObjektanschrift` in
   * lib/anschrift.ts). Null, wenn keine Stelle des Dokuments das Objekt
   * nennt; bei einer Rechnung heisst das: keine Beschriftung wie
   * „Verbrauchsstelle:“ oder „Liegenschaft:“ mit einer Anschrift dahinter.
   * Bei `keines` steht hier immer eine.
   *
   * Steht sie da, wird nur sie erkannt (`objekt_erkennung`). Bei `keines` ist
   * sie die Ueberschrift fuer „Haus anlegen“ (Lasse, 2026-10-07: „Musterweg
   * 12 anlegen“); in das neue Haus wird aus ihr nichts uebernommen. Nur, wo
   * auch `objekt_erkennung` steht. Issue #794.
   */
  gelesene_anschrift?: string | null;
  /** Die Kostenpositionen, sobald der Beleg bestaetigt ist. Sonst leer. */
  positionen: PositionAusgang[];
  /**
   * Nur an einer uebernommenen Messdienstabrechnung, die Lohnkosten je
   * Wohnung gespeichert hat: diese, in der Folge des Blattes (ADR 0403). Die
   * Maske zeigt sie und schickt sie beim Speichern zurueck. Fehlt sonst.
   */
  lohnkosten_messdienst?: LohnkostenDesMessdienstes[];
  /**
   * Die Summe der Kostenzeilen, und was vom Gesamtbetrag nicht in ihnen steht:
   * etwa die Zeilen einer Hausgeldabrechnung, die nicht umgelegt werden.
   * Fuer die Zusammenfassung nach dem Speichern, damit die Oberflaeche nicht
   * selbst addiert (Issue #799, #511). Beide null ohne Kostenzeile; der Rest
   * auch ohne Gesamtbetrag. Liegt die Summe ueber dem Gesamtbetrag, ist der
   * Rest negativ: das weist das Bestaetigen sonst ab, an alten Daten kann es
   * stehen.
   */
  summe_positionen_cent: number | null;
  nicht_uebernommen_cent: number | null;
  /**
   * Ob aus diesem Beleg eine Kostenzeile entstehen kann.
   *
   * Abgeleitet und keine Spalte. Der Server sagt es, und nicht jede Seite fuer
   * sich: aus der eigenen ausgehenden Abrechnung darf nach ADR 0040 nie eine
   * Kostenzeile entstehen, und eine Sperre, die an vier Stellen nachgebaut
   * wird, ist an dreien falsch. Wer eine Rechnungsliste zeigt oder den
   * Pruefbedarf zaehlt, filtert danach. Siehe ADR 0078.
   */
  kostenbeleg: boolean;
  /**
   * Ob die juengste Lesung das Blatt als Aufstellung mehrerer Rechnungen
   * fuehrt (ADR 0363, Punkt 1) -- dieselbe Regel, mit der die Bestaetigung
   * das Rechnungsdatum erlaesst (ADR 0429). Seit ADR 0492, Punkt 10 (#1403):
   * damit eine bestaetigte Aufstellung ohne Datum nicht als offen zaehlt und
   * beim Wiederoeffnen kein „pruefen“ am leeren Datum traegt.
   */
  aufstellung: boolean;
  /**
   * Der Kopf des Dokuments, wenn dieses Blatt eine Folgeseite ist. ADR 0088.
   *
   * **Die Liste fuehrt nur Koepfe.** Ein elfseitiger Mietvertrag ist ein
   * Eintrag und nicht elf; die Folgeseiten haben keine eigene Kostenzeile und
   * keinen eigenen Pruefbedarf. Das Feld steht hier trotzdem, damit die
   * Oberflaeche es lesen kann, wenn ein Blatt einzeln abgerufen wird.
   */
  teil_von: string | null;
  /** Das wievielte Blatt des Dokuments. Eins am Kopf. */
  seite: number | null;
  /** Wieviele Blaetter dieses Dokument hat. Eins bei einem einzelnen Blatt. */
  seitenzahl: number | null;
  /**
   * Wieviele Seiten das Dokument ankuendigt. Weicht die Zahl von `seitenzahl`
   * ab, fehlen Blaetter.
   */
  seiten_erwartet: number | null;
  /**
   * Die Folgeseiten dieses Dokuments, in ihrer Reihenfolge.
   *
   * Leer bei einem Beleg aus einem einzigen Blatt. Wer die Datei einer
   * bestimmten Seite braucht — etwa um sie anzuzeigen —, findet sie hier.
   */
  seiten: { id: string; seite: number; anschluss_grund: string | null }[];
  /**
   * Eine Datei dieses Dokuments liegt schon als anderes Dokument im Konto:
   * im selben Objekt oder ohne Objekt (`grund: 'hochgeladen'`, nur am
   * spaeteren), oder in einem anderen Objekt und dort schon uebernommen
   * (`grund: 'uebernommen'`, nur solange dieses nicht bestaetigt ist). Null
   * ist der Normalfall. Wird das andere entfernt, faellt der Hinweis weg.
   * Issue #436, Regel `fruehereDateien` in lib/doppelerfassung.ts.
   *
   * Freiwillig wie `frueherer_vertrag`; der Server schickt es immer.
   */
  dieselbe_datei?: DieselbeDatei | null;
  /**
   * Fruehere Dokumente desselben Objekts, die wie dasselbe aussehen: **ein**
   * Verdacht je Dokument, mit allen frueheren darin. Null ist der Normalfall.
   * ADR 0314, Issue #795.
   *
   * Dieselbe Regel und derselbe Bestand wie `BelegBestaetigt.doppelverdacht`,
   * aber schon beim Laden, damit der Vermieter ihn sieht, wenn er das
   * Dokument oeffnet -- und in der Sammelpruefung, bevor die Karte nach dem
   * Speichern verschwindet. Nur das **spaetere** Dokument traegt ihn, wie bei
   * `dieselbe_datei`. Ein frueheres Dokument mit derselben Datei steht nicht
   * darin, sondern in `dieselbe_datei`: ein Sachverhalt, ein Hinweis.
   *
   * **Ein Hinweis zur Kenntnis, keine Sperre** (ADR 0130, ADR 0307 Stufe 3).
   * Kein deutscher Satz; der steht in `app/texte/`.
   *
   * Freiwillig wie `dieselbe_datei`; der Server schickt es immer.
   */
  doppelverdacht?: GebuendelterDoppelverdacht | null;
  /**
   * Das gelesene Kassenzeichen, nur an einem Dokument, das als
   * Gebuehrenbescheid gilt (ADR 0314). Zum Ansehen: es zaehlt fuer den
   * Doppelverdacht nie, wird nicht bestaetigt und nicht gespeichert. Die
   * Fundstelle steht in `verankerung.kassenzeichen`. Null bei jeder anderen
   * Art und bei einer Lesung von vor dem 2026-10-07.
   *
   * Freiwillig wie `dieselbe_datei`; der Server schickt es immer.
   */
  kassenzeichen?: string | null;
  /**
   * Wie eine Messdienstabrechnung Heiz- und Warmwasserkosten aufteilt, nach
   * Grund- und Verbrauchskosten, so wie es auf dem Blatt steht. Eine Zeile je
   * Art, fuer die das Blatt einen eindeutigen Anteil nennt; leer bei jedem
   * anderen Dokument und wo nichts zu lesen war.
   *
   * **Nur Angabe.** Nachgerechnet wird damit nichts, und am Objekt steht
   * dadurch nichts anders: dorthin kommt ein Anteil nur ueber
   * `verbrauchsanteilUebernehmen` (ADR 0241). Aus der abgelegten Lesung
   * gebildet, auch aus einer, die vor dem 2026-10-01 entstand. Issue #586.
   *
   * Freiwillig wie `frueherer_vertrag`; der Server schickt es immer.
   */
  aufteilung_grund_verbrauch?: AufteilungGrundVerbrauch[];
  /**
   * Die Kostenzeilen dieser Rechnung, die schon in einem Posten einer
   * Messdienstabrechnung desselben Hauses stehen und deshalb nicht in die
   * Abrechnung eingehen, oder doch, weil der Vermieter es so gesagt hat
   * (ADR 0372, Punkt 6). Leer ist der Normalfall, und bei jedem Dokument, das
   * keine bestaetigte oder ohne Karte uebernommene Rechnung ist.
   *
   * **Ein Hinweis, keine Sperre.** Freiwillig wie `frueherer_vertrag`; der
   * Server schickt es immer.
   */
  im_messdienst?: ImMessdienstAnDerRechnung[];
};

/**
 * Eine Zeile der Aufteilung nach Grund- und Verbrauchskosten. 3000 und 7000
 * sind 30 % Grundkosten und 70 % Verbrauchskosten. Issue #586.
 */
export type AufteilungGrundVerbrauch = {
  art: Verbrauchsart;
  grund_hundertstel: number;
  verbrauch_hundertstel: number;
  /** Kostenart und Schluessel, wie sie auf dem Blatt stehen. */
  wortlaut: string;
};

export type Belegliste = { ok: true; belege: Beleg[] };

/**
 * Die Antwort auf das Bestaetigen und auf das Zuruecknehmen einer Art.
 * ADR 0234.
 *
 * Die drei Angaben ueber die Art wie an `Beleg`: gelesen (`dokumentart`,
 * bleibt), bestaetigt (null nach der Ruecknahme), geltend. Dazu, was mit dem
 * Lesen geschehen ist: Wechselt mit der geltenden Art der Fragebogen, liest
 * der Server das Dokument einmal mit dem neuen, Blatt fuer Blatt, in derselben
 * Anfrage.
 *
 *   unveraendert  derselbe Fragebogen oder keiner, nichts gelesen
 *   neu_gelesen   mit dem Fragebogen der geltenden Art neu gelesen
 *   gescheitert   das Lesen ist gescheitert; die Bestaetigung steht trotzdem,
 *                 das Dokument zeigt den Lesefehler (`lesefehler`), und
 *                 gelesen wird beim naechsten Anstoss (`belegAuslesen`)
 *
 * Danach holt die Oberflaeche Liste und Vorschlag neu, wie nach jedem Lesen.
 */
export type ArtBestaetigt = {
  ok: true;
  beleg_id: string;
  dokumentart: Dokumentart | null;
  bestaetigte_art: Dokumentart | null;
  art_bestaetigt_am: string | null;
  geltende_art: Dokumentart | null;
  kostenbeleg: boolean;
  lesen: 'unveraendert' | 'neu_gelesen' | 'gescheitert';
  /** Der Satz an den Vermieter, wenn `lesen` gescheitert ist. Sonst null. */
  lesefehler: string | null;
  /**
   * Wie bei `BelegGelesen`: ist nach dem neuen Lesen eine eigene Abrechnung
   * daraus geworden, ihr Stand (ADR 0279). Freiwillig.
   */
  eigene_abrechnung?: EigeneAbrechnungNachLesen | null;
  eigene_abrechnungen?: EigeneAbrechnungNachLesen[];
};

// --- Die Vertraege der Einrichtung, geordnet (ADR 0235) -----------------------

/** Ein Dokument an seiner Stelle in der Ordnung. */
export type Ordnungsbeleg = {
  beleg_id: string;
  art: 'mietvertrag' | 'mietanpassung';
  /** Beim Vertrag der gelesene Beginn, beim Schreiben ab wann es gilt. */
  beginn: string | null;
  /** Uebernommen, als frueherer Vertrag abgelegt, oder als Schreiben angewendet. */
  erledigt: boolean;
  /** Ein Schreiben, das bei einem Vertrag vorbelegt ist (ADR 0226): dessen Kopf. Es steht direkt hinter ihm. */
  bei_vertrag: string | null;
};

/** Eine Wohnung mit ihren Dokumenten, der neueste Vertrag zuerst. */
export type Ordnungswohnung = {
  /** Die Einheit im Bestand, wenn sie schon da ist. */
  einheit_id: string | null;
  /** Aus dem Bestand, sonst die gelesene Lage des neuesten Vertrags. */
  bezeichnung: string | null;
  etage: string | null;
  /**
   * Die Dokumente dieses Hauses ohne erkannte Lage, und die Schreiben ohne
   * Vertrag. Steht am Ende des Hauses; keine Aussage, dass es eine Wohnung ist.
   */
  ohne_lage: boolean;
  belege: Ordnungsbeleg[];
};

/** Ein Haus mit seinen Wohnungen, von unten nach oben. */
export type Ordnungshaus = {
  /** Das Haus im Bestand. Null: noch nicht angelegt, die Gruppe steht allein aus den Lesungen. */
  objekt_id: string | null;
  /** Aus dem Bestand, sonst die Schreibweise, die die meisten Dokumente der Gruppe lesen. */
  strasse: string | null;
  hausnummer: string | null;
  plz: string | null;
  ort: string | null;
  /** Jedes Dokument dieses Hauses ist erledigt. Die Oberflaeche entscheidet, was daraus folgt (ADR 0235, Punkt 9). */
  alle_erledigt: boolean;
  wohnungen: Ordnungswohnung[];
};

/**
 * Ein Dokument, das sich keinem Haus sicher zuordnen laesst. ADR 0235, Punkt 5.
 *
 *   ohne_anschrift   Strasse oder Hausnummer nicht gelesen
 *   mehrere_haeuser  passt zu zwei Haeusern, im Bestand oder unter den Lesungen
 *   andere_art       gelesen, aber weder Vertrag noch Schreiben, und keine Art bestaetigt
 *   nicht_gelesen    noch nicht gelesen, oder wird gerade gelesen
 *   nicht_lesbar     jeder Versuch, es zu lesen, ist gescheitert (ADR 0310)
 *
 * Seit ADR 0326 oeffnet die Pruefseite erst, wenn die Station fertig ist;
 * dann steht dort nur noch `nicht_lesbar`. `nicht_gelesen` bleibt fuer die
 * Zeit davor und fuer ein Blatt, das nach "Noch einmal lesen" gerade gelesen
 * wird. Issue #904, Notiz 4.
 */
export type OhneZuordnung = {
  beleg_id: string;
  grund: 'ohne_anschrift' | 'mehrere_haeuser' | 'andere_art' | 'nicht_gelesen' | 'nicht_lesbar';
};

/**
 * Die Schreibweise der Strasse, die die Mehrheit der Dokumente desselben
 * Hauses liest, als Vorschlag fuer ein Dokument, das anders liest. ADR 0235,
 * Punkt 6. **Ein Vorschlag und nie der Wert**: bestaetigt wird am Feld der
 * Strasse auf dem Pruefbildschirm. Nur solange das Haus nicht im Bestand ist.
 */
export type Strassenmehrheit = {
  beleg_id: string;
  /** Das Feld des Vertragsvorschlags, an dem er steht. */
  feld: 'objekt_strasse';
  gelesen: string;
  vorschlag: string;
  /** Wie viele Dokumente die vorgeschlagene Schreibweise lesen, und von wie vielen in der Gruppe. */
  anzahl: number;
  von: number;
  /** Der Grund als Satz: "5 von 6 Dokumenten lesen „Brakonistraße“." */
  satz: string;
};

/**
 * Die Dokumente der Station "Mietvertraege", geordnet. ADR 0235.
 *
 * Haeuser nach Strasse und Hausnummer, darin Wohnungen nach Geschoss von unten
 * nach oben, darin der neueste Vertrag zuerst, jedes Schreiben hinter seinem
 * Vertrag; am Ende, was sich nicht zuordnen laesst. `reihenfolge` ist
 * dieselbe Ordnung flach. Einbezogen sind die Koepfe mit der geltenden Art
 * Mietvertrag und alle, die in dieser Stufe hochgeladen wurden -- ein wenig
 * mehr als die Station zeigt; was sie nicht zeigt, uebergeht die Oberflaeche.
 */
export type Vertragsordnung = {
  ok: true;
  haeuser: Ordnungshaus[];
  ohne_zuordnung: OhneZuordnung[];
  reihenfolge: string[];
  mehrheit: Strassenmehrheit[];
};

/** Was die Bestaetigung einer Art im Rumpf traegt. ADR 0234. */
export type ArtEingabe = {
  /** Eine der `BESTAETIGBARE_ARTEN`. */
  art: Dokumentart;
  /**
   * Nur von einem Sperrfach in eine Art, die Kosten traegt: der Vermieter hat
   * den Satz gesehen, dass aus dem Sperrfach nie eine Kostenzeile entstehen
   * darf. Ohne: `sperrfach_verlassen`.
   */
  sperrfach_gesehen?: boolean;
};

/**
 * Wie weit ein gelesenes Blatt uebernommen ist. ADR 0206, Punkt 1.
 *
 *   nicht_uebernommen  aus dem Blatt ist noch nichts entstanden
 *   ungeprueft         die Software hat es ohne Pruefbildschirm uebernommen,
 *                      und noch hat kein Mensch die Werte bestaetigt
 *   geprueft           ein Mensch hat bestaetigt, auf dem Pruefbildschirm,
 *                      am Abschluss oder in der Umlage
 *
 * Ein Mietvertrag, den der Server ohne Blick annimmt, ist seit ADR 0329 mit
 * der Uebernahme `geprueft`. `ungeprueft` ist dort nur ein Vertrag aus der
 * Zeit davor oder einer, dessen Bestaetigung zurueckgenommen ist.
 */
export type Uebernahmezustand = 'nicht_uebernommen' | 'ungeprueft' | 'geprueft';

/**
 * Wie klar ein Feld gelesen ist, ohne seinen Wert: dieselben zwei Angaben, die
 * ein Feld des Vertragsvorschlags neben `wert` und `fundstelle` traegt.
 * Issue #475.
 */
export type Lesesicherheit = {
  /** Die kleinste Wortsicherheit an der Fundstelle, 0 bis 1. Null: keine Aussage. */
  sicherheit: number | null;
  /** Ob der woertliche Ausschnitt auf dem Blatt wiedergefunden wurde. */
  verankert: boolean;
};

/**
 * Die Absage einer Uebernahme ohne Pruefbildschirm: der Server hat an der
 * gespeicherten Lesung festgestellt, dass nicht alles klar gelesen ist, oder
 * dass die Anfrage etwas traegt, das nur ein Mensch sagen kann. Die
 * Oberflaeche zeigt dann den Pruefbildschirm wie bisher. ADR 0206, Punkt 4.
 */
export type NichtKlarGelesen = Fehler & {
  code: 'nicht_klar_gelesen';
  /**
   * Was nicht klar ist, als Feldname: beim Vertrag die Namen aus dem
   * Vorschlag (`beginn`, `objekt_plz`), bei der eigenen Abrechnung die aus
   * `unklaresDerAbrechnung` (`abrechnungszeitraum`, `kostenart.2.schluessel`).
   * Dazu Saetze fuer das, was die Anfrage traegt und nicht tragen darf.
   */
  unklar: string[];
};

/**
 * Der offene Stapel aus „Objekt anlegen“, am Server hergeleitet (ADR 0481,
 * Folgen vom 2026-11-09): jeder ungepruefte Kopf der Station `stammdaten`
 * ohne Objekt. `wiederaufnehmen` falsch: nichts mehr zu tun, und
 * `beleg_ids` ist leer. `liest`: der Server liest an der Station noch.
 */
export type OffenerStapel = {
  ok: true;
  wiederaufnehmen: boolean;
  liest: boolean;
  beleg_ids: string[];
  /**
   * Nur wenn nichts mehr gelesen wird und kein Vertrag offen ist: die Koepfe
   * ohne Objekt, die die Zuordnung nimmt (mit Kosten, seit ADR 0485 auch
   * eigene Abrechnungen, Mietanpassungen, Leistungsnachweise und
   * Informationsblaetter), dazu die Koepfe mit Objekt, die noch nicht
   * uebernommen sind: mit Kosten, und seit ADR 0485 eigene Abrechnungen und
   * Mietanpassungen, damit die Antwort sie unter `abrechnungen_zu_pruefen`
   * und `zu_pruefen` nennt. Die Seite stoesst fuer sie `stapelZuordnen` noch
   * einmal an.
   */
  nachzuordnen: string[];
};

/**
 * Warum ein Dokument des Stapels ohne Objekt bleibt (ADR 0485, Punkt 4), als
 * Kennung aus dem Katalog:
 *
 * - `objekt_nicht_angelegt`: die Anschrift passt zu keinem Objekt; bei der
 *   eigenen Abrechnung auch, wenn sie nur ungefaehr passt und der Name zu
 *   keinem Mietverhaeltnis dort. Die Rueckfrage bietet dann keinen Kandidaten an.
 * - `einheit_nicht_eindeutig`: die Anschrift passt sicher zu einem Objekt mit
 *   mehreren Einheiten, aber weder Mietername noch Lage zeigen eindeutig auf
 *   eine (eigene Abrechnung, ADR 0491).
 * - `mieter_passt_nicht`: die Anschrift passt zu einem Objekt, aber ein
 *   lesbarer Mietername passt zu keinem Mieter dort (eigene
 *   Abrechnung, ADR 0491; die Rueckfrage bietet keinen Kandidaten an), oder das
 *   Schreiben trifft dort keinen Mieter eindeutig (Mietanpassung).
 * - `mieter_in_offenem_vertrag`: der Empfaenger des Schreibens steht genau in
 *   einem Mietvertrag, der noch nicht uebernommen ist (Mietanpassung).
 * - `anschrift_nicht_sicher`: die Anschrift passt nur ungefaehr und ein Mieter
 *   dort traegt den Namen, oder sie passt sicher mit einer Abweichung, die
 *   ohne Pruefseite anhaelt.
 * - `mehrere_objekte`: sie passt zu mehreren, oder die Schreiben einer Datei
 *   zeigen auf verschiedene Objekte.
 * - `keine_anschrift`: keine Anschrift gelesen, die erkennbar die eines
 *   Objekts ist; im freien Text kann trotzdem eine stehen.
 */
export type Stapelgrund = Extract<Meldungskennung,
  | 'objekt_nicht_angelegt' | 'einheit_nicht_eindeutig' | 'mieter_passt_nicht' | 'mieter_in_offenem_vertrag'
  | 'anschrift_nicht_sicher' | 'mehrere_objekte' | 'keine_anschrift'>;

/**
 * Was der Stapel je Objekt traegt, nach der Zuordnung (ADR 0485, Punkt 6).
 * Gezaehlt werden die Koepfe des Stapels, keine angehaengten Seiten. Jeder
 * Kopf mit Objekt steht in genau einer der drei Zahlen; zusammen sind sie
 * `dokumente`. Die Seite zaehlt nicht selbst.
 */
export type StapelJeObjekt = {
  objekt_id: string;
  dokumente: number;
  /** Vom Vermieter geprueft oder ohne Karte uebernommen, auch die eben uebernommenen. */
  uebernommen: number;
  /** Nicht uebernommen, mit Wirkung: Kosten, eigene Abrechnung, Mietanpassung, Mietvertrag. */
  zu_pruefen: number;
  /**
   * Nicht uebernommen, ohne Wirkung: Leistungsnachweis, Informationsblatt,
   * Sonstiges und was sonst nichts bucht, dazu ein frueherer Vertrag. Liegt
   * beim Objekt.
   */
  abgelegt: number;
  /**
   * Die eigenen Abrechnungen dieses Objekts, die zu pruefen sind, in der
   * Reihenfolge des Stapels. Fuer den ersten Knopf nach dem Anlegen (#1652).
   */
  abrechnungen_zu_pruefen: string[];
};

/** Ein Dokument des Stapels, das ohne Objekt bleibt, mit dem Grund (ADR 0485, Punkt 4). */
export type StapelOhneObjekt = {
  beleg_id: string;
  /**
   * Null, wo es keinen Grund gibt: eine Art, die nicht zugeordnet wird
   * (Sonstiges, Wirtschaftsplan, unlesbar, ein offener Mietvertrag), oder er
   * liess sich nicht feststellen, weil die Lesung oder der Bestand nicht zu
   * holen war.
   */
  kennung: Stapelgrund | null;
  /** Der Satz zur Kennung aus dem Katalog (lib/meldungen.ts); null wie `kennung`. */
  satz: string | null;
};

/**
 * Was der Server mit dem Stapel aus „Objekt anlegen“ getan hat (ADR 0481,
 * ADR 0485). `entschieden` falsch: ein Mietvertrag des Stapels ist noch
 * offen, und es ist nichts geschehen.
 */
export type StapelZugeordnet = {
  ok: true;
  entschieden: boolean;
  /** Die Dokumente mit Kosten, die in diesem Aufruf ein Objekt bekommen haben (ADR 0481). */
  zugeordnet: { beleg_id: string; objekt_id: string }[];
  /**
   * Die uebrigen, die in diesem Aufruf ein Objekt bekommen haben: eigene
   * Abrechnungen, Mietanpassungen, Leistungsnachweise und Informationsblaetter
   * (ADR 0485), mit ihrer geltenden Art. Optional wie `je_objekt`.
   */
  weitere_zugeordnet?: { beleg_id: string; objekt_id: string; art: string }[];
  /** Was danach ohne Karte uebernommen wurde, weil es durchweg klar war (ADR 0315). Nur Dokumente mit Kosten. */
  uebernommen: string[];
  /**
   * Je Objekt der Koepfe des Stapels die Zahlen, in der Reihenfolge, in der
   * das Objekt in der Anfrage zuerst vorkommt (ADR 0485, Punkt 6). Gezaehlt
   * ueber alle Koepfe der Station `stammdaten` mit diesem Objekt in der
   * Datenbank, nicht nur ueber die der Anfrage: nach dem Neuladen stehen
   * dieselben Zahlen da. Leer, solange `entschieden` falsch ist.
   * Optional, damit ein Nachbau ohne das Feld gueltig bleibt; der Server
   * liefert es immer.
   */
  je_objekt?: StapelJeObjekt[];
  /**
   * Jeder Kopf des Stapels, der danach ohne Objekt ist, in der Reihenfolge
   * des Stapels. Nicht darin: ein als frueherer abgelegter Vertrag und eine
   * eigene Abrechnung im Archiv (ADR 0391); sie sind abgelegt. Leer, solange
   * `entschieden` falsch ist. Optional wie `je_objekt`.
   */
  ohne_objekt?: StapelOhneObjekt[];
};

/**
 * Antwort auf die Uebernahme einer Rechnung ohne Karte, `POST
 * /api/belege/[id]/rechnung-uebernahme`. ADR 0315, Punkt 2.
 *
 * Die Rechnung ist uebernommen und ungeprueft (ADR 0206): ihre Kostenzeilen
 * zaehlen, `vom_nutzer_geprueft` bleibt falsch, und geprueft wird sie mit der
 * Freigabe der Abrechnung. `schon_uebernommen` heisst: eine fruehere Anfrage
 * hat sie uebernommen, und diese hat nichts geschrieben.
 *
 * Abgelehnt wird mit `nicht_klar_gelesen` (`unklar` nennt die Angaben mit den
 * Schluesseln der Rechnungsmaske, dazu `dieselbe_datei`, `doppelverdacht`,
 * `entwurf_gespeichert` oder `keine_vorbelegung`), mit `bereits_bestaetigt`
 * fuer eine schon gepruefte Rechnung, und mit den Maengeln der Bestaetigung,
 * wenn die Vorbelegung dort nicht durchginge.
 */
export type RechnungUebernommen = {
  ok: true;
  beleg_id: string;
  /** Die Zahl der Kostenzeilen; bei `schon_uebernommen` die vorhandenen. */
  positionen: number;
  schon_uebernommen: boolean;
  /**
   * Die Uebernahme hat die Antworten auf gezielte Rueckfragen genommen
   * (ADR 0522). Fuer den Vermerk; fehlt sonst.
   */
  nach_rueckfrage?: true;
};

/**
 * Antwort auf `uebernahmeBestaetigen(id)`: ein ungeprueft uebernommenes Blatt
 * ist bestaetigt. ADR 0206, Punkt 6.
 */
export type UebernahmeBestaetigt = {
  ok: true;
  /** Der Kopf des Dokuments. */
  beleg_id: string;
  dokumentart: 'mietvertrag' | 'eigene_abrechnung';
  /** Das Mietverhaeltnis aus dem Vertrag. Null bei einer eigenen Abrechnung. */
  mietverhaeltnis_id: string | null;
  /** Die Zeile aus der eigenen Abrechnung. Null bei einem Vertrag. */
  eigene_abrechnung_id: string | null;
};

/** Eine abgeschickte Station des gefuehrten Uploads. */
export type Stufenabschluss = {
  stufe: Uploadstufe;
  abgeschlossen_am: string;
};

export type Stufenliste = {
  ok: true;
  abgeschlossen: Stufenabschluss[];
  /**
   * Stationen, die der Vermieter mit „Es kommen keine Dokumente mehr“
   * vorgemerkt hat und die der Server abschickt, sobald das Hochladen fertig
   * ist (ADR 0489, Punkt 5). Freiwillig, damit Nachbau und aeltere Staende
   * ohne sie gelten. Im Speicher des Servers: nach einem Neustart leer.
   */
  vorgemerkt?: Uploadstufe[];
};

/** Ein Beleg, der abgelegt und angelegt, aber nicht zu lesen war. */
export type BelegNichtLesbar = Fehler & {
  code: 'nicht_lesbar' | 'serverfehler';
  /** Die Datei liegt und die Zeile steht; nur das Lesen ist gescheitert. */
  beleg_id: string;
  /**
   * Wann der Server es von selbst noch einmal versucht (ADR 0311, Punkt 3).
   * Fehlt das Feld, kommt kein Versuch mehr von selbst.
   */
  naechster_versuch?: string;
};

export const UMLAGESCHLUESSEL = [
  'wohnflaeche', 'personen', 'einheiten', 'verbrauch', 'miteigentumsanteile',
  'externe_abrechnung', 'direktzuordnung', 'nicht_umlagefaehig',
] as const;

/**
 * Wortgleich mit dem Enum `umlageschluessel` aus Migration 0001, Reihenfolge
 * eingeschlossen. Die Zusage darunter macht daraus einen Uebersetzerfehler,
 * sobald jemand einen Wert ergaenzt und diese Liste vergisst.
 */
export type Umlageschluessel = (typeof UMLAGESCHLUESSEL)[number];

export type SchluesselWieImSchema =
  Sicher<Gleich<Umlageschluessel, Datenbank['public']['Enums']['umlageschluessel']>>;

/**
 * Die Antwort auf die Rueckfrage zur Umlagefaehigkeit einer Kostenart mit
 * Klaerungsbedarf (`klaerung_erforderlich` im Katalog). ADR 0317, Issue #790.
 *
 * Wortgleich mit der Bedingung `kp_klaerung_antwort_bekannt` aus Migration
 * 0100. Die Spalte ist Text und kein Enum; eine Zusage gegen die erzeugten
 * Typen gibt es deshalb nicht, die Bedingung haelt die Werte.
 */
export const KLAERUNGSANTWORTEN = ['umlagefaehig', 'nicht_umlagefaehig'] as const;
export type Klaerungsantwort = (typeof KLAERUNGSANTWORTEN)[number];

export type PositionEingang = {
  kostenart_code: string;
  betrag_cent: number;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  /**
   * Freiwillig seit ADR 0254: fehlt er oder ist er null, ist die Position
   * trotzdem gueltig, und die Abrechnung haelt an, bis er in der Durchsicht
   * gesetzt ist (`kein_schluessel`). Woher er stammt, bestimmt der Server
   * (`herkunftDesSchluessels` in lib/schluesselvorlage.ts), nicht die Seite.
   */
  umlageschluessel?: Umlageschluessel | null;
  /** Nur bei `direktzuordnung`: die eine Einheit, die den ganzen Betrag traegt. */
  einheit_id?: string | null;
  /**
   * Nur bei `direktzuordnung`, statt `einheit_id`: die Einheiten mit ihrem
   * Anteil, verteilt wird im Verhaeltnis (ADR 0357). Ganze Zahlen ab 0, ohne
   * Einheit: die Zahl der Geraete oder der Betrag einer frueheren Abrechnung.
   * Eine Einheit ohne Eintrag traegt nichts; mindestens ein Anteil ist groesser
   * als 0. Hat genau eine Einheit einen Anteil ueber 0, speichert der Server
   * sie als `einheit_id`, wie bisher. Was hier ankommt, merkt sich das Objekt
   * je Kostenart als Vorbelegung fuer die naechste Rechnung
   * (`Schluesselvorlage.anteile`). Freiwillig; fehlt es oder ist es leer,
   * gilt `einheit_id`.
   */
  anteile_je_einheit?: AnteilJeEinheit[];
  /**
   * Nur neben `anteile_je_einheit`: was gezaehlt wird, im Plural, etwa
   * „Rauchwarnmelder“ (ADR 0510). Dann ist es eine Verteilung „Nach Anzahl“,
   * und das Dokument nennt es. Hoechstens 60 Zeichen; leer gilt als null.
   * Freiwillig.
   */
  anteile_bezeichnung?: string | null;
  /**
   * Die Einheiten, die bei dieser Zeile nicht mitzaehlen, weder mit ihrer
   * Groesse noch als Leerstand (ADR 0510, #1763). Nur bei Wohnflaeche,
   * Wohnungen, Miteigentumsanteilen, Verbrauch und Personen; mindestens eine
   * Einheit des Objekts bleibt. Freiwillig; fehlt es oder ist es leer, zaehlen
   * alle.
   */
  ohne_einheiten?: string[];
  betraege_je_einheit?: BetragJeEinheit[];
  /**
   * Die Antwort auf die Rueckfrage zur Umlagefaehigkeit (ADR 0317). Pflicht
   * bei jeder Kostenart, die der Katalog auf `klaerung_erforderlich` fuehrt;
   * fehlt sie dort, weist die Bestaetigung ab. Bei jeder anderen Kostenart
   * fehlt sie oder ist null; ein leerer Text gilt als null.
   *
   * `nicht_umlagefaehig` heisst Schluessel `nicht_umlagefaehig`: ohne
   * Schluessel setzt der Server ihn, ein verteilender ist ein Mangel.
   */
  klaerung_antwort?: Klaerungsantwort | null;
  /**
   * Der Betrag dieser Zeile, wie er auf dem Blatt steht, wenn die
   * Vorbelegung ihn umgerechnet hat: bei Netto-Zeilen, die zusammen den
   * Rechnungsbetrag tragen (ADR 0358, Punkt 6, `betrag_aus:
   * 'netto_auf_rechnungsbetrag'`). Die Oberflaeche rechnet damit nicht; sie
   * reicht ihn nur durch. Der Server ordnet ueber ihn die Zeile der gelesenen
   * zu, um sie gegen die Zwischensumme des Blattes zu pruefen, die netto
   * steht (ADR 0319). Freiwillig; geschrieben wird er nirgends.
   */
  betrag_gelesen_cent?: number | null;
  /**
   * Die Lohnkosten dieser Zeile in Cent, wie die Rechnung sie nennt (ADR 0379).
   * Freiwillig; fehlt das Feld, behaelt eine Zeile mit unveraenderter Kostenart
   * und unveraendertem Betrag die gelesenen Lohnkosten. Null: keine.
   */
  lohnkosten_cent?: number | null;
};

/** Der Anteil einer Einheit an einer Direktzuordnung (ADR 0357): eine ganze Zahl ab 0, ohne Einheit. */
export type AnteilJeEinheit = { einheit_id: string; anteil: number };

/**
 * Ein Betrag des Messdienstes fuer eine Wohnung (`externe_abrechnung`).
 *
 * Seit ADR 0291 (Issue #668) auch je Nutzungszeitraum: weist der Messdienst
 * nach einem Mieterwechsel je Nutzer einen eigenen Betrag aus, steht dieselbe
 * Wohnung mehrmals da, je mit `nutzung_von` und `nutzung_bis`. Die Zeitraeume
 * einer Wohnung duerfen sich nicht ueberschneiden. Ohne Zeitraum gilt der
 * Betrag fuer die ganze Wohnung und wird nach Tagen auf ihre Mietverhaeltnisse
 * geteilt, wie bisher. Beide Daten oder keines.
 */
export type BetragJeEinheit = {
  einheit_id: string;
  betrag_cent: number;
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
  /**
   * Die Bezeichnung der Zeile auf einer Messdienstabrechnung, woertlich
   * ("5-DG rechts", "Nutzer 04"). Daraus entsteht beim Bestaetigen die
   * Nummer des Messdienstes an der Wohnung (ADR 0340, Punkt 2). Freiwillig;
   * ohne sie gibt es keine Nummer. Die Vorbelegung setzt sie.
   */
  bezeichnung?: string | null;
} & Einheitsbetragslesung;

/**
 * Woher ein Betrag je Einheit einer Messdienstabrechnung kommt, und wie er
 * gelesen ist. Issue #1177, Punkt 3; ADR 0306, Punkt 1 und 2.
 *
 * Alle drei freiwillig. Die Vorbelegung setzt sie an jedem zugeordneten
 * Betrag, der Entwurf haelt `quellen`, und beim Lesen des Entwurfs kommt
 * `lesezustand` dazu. Eine bestaetigte Rechnung traegt keines: ihre Betraege
 * stehen in `kostenposition_einheit`, und dort gibt es keine Spalte dafuer.
 * Die Bestaetigung nimmt die Felder an und laesst sie liegen.
 */
export type Einheitsbetragslesung = {
  /**
   * Woher der Betrag stammt: die Lesung (`lesung`, die Kennung der
   * Extraktion) und ihre Zeilen (`zeilen`), als Schluessel von
   * `belegFundstellen`: `einheitsbetrag.<n>`. Mehrere Zeilen, wo die
   * Vorbelegung Zeilen derselben Einheit zusammengezaehlt hat (ADR 0301,
   * Punkt 4). Die Rahmen dazu liefert `GET /api/belege/[id]/fundstellen`.
   * Die Zeilen gelten nur fuer diese Lesung: ist der Beleg seither neu
   * gelesen, fehlen `fundstelle` und `lesezustand`.
   */
  quellen?: Quellen;
  /**
   * Der woertliche Ausschnitt der Zeile vom Blatt, wie an einer offenen
   * Zeile. Null, wenn mehrere Zeilen zusammengezaehlt sind oder keine einen
   * Ausschnitt hat. Nur in der Vorbelegung.
   */
  fundstelle?: string | null;
  /**
   * Wie der Betrag gelesen ist, nach `zustandDesEinheitsbetrags` in
   * lib/lesezustand.ts: `klar` nur, wenn jede seiner Zeilen klar gelesen ist.
   * Fehlt, wenn der Betrag nicht der gelesene ist (keine Quelle, oder der
   * Vermieter hat ihn geaendert); dann ist er nie klar.
   */
  lesezustand?: Lesezustand;
};

/** Die Lesung und ihre Zeilen, aus denen ein Betrag je Einheit stammt. Issue #1177. */
export type Quellen = { lesung: string; zeilen: string[] };

/**
 * Lohnkosten nach § 35a EStG, die der Messdienst fuer eine Wohnung druckt
 * (Promess), je Kostenposition eine. ADR 0403 (aendert ADR 0381, Punkt 7),
 * Issue #1172.
 *
 * **Wie gedruckt, nie gerechnet.** `anteil_cent` ist der Lohnanteil des
 * Nutzers vom Blatt und steht unveraendert auf der Lohnkostenseite des
 * Briefs. Was der Messdienst nicht druckt, gibt es nicht: es wird nichts aus
 * den Lohnkosten des Hauses verteilt. Gespeichert je Messdienstabrechnung
 * und Wohnung in `messdienst_lohnkosten` (Migration 0141).
 *
 * - `bezeichnung`: die Kostenposition woertlich, etwa „Kaminreinigung“.
 * - `art`: nach dem Paragraphen, den das Blatt nennt (`lohnartVomBlatt`).
 * - `gesamt_cent`, `lohnkosten_cent`: Betrag und Lohnanteil des Hauses, wie
 *   gedruckt; freiwillig, der Brief zeigt sonst einen Strich.
 * - `nutzung_von`, `nutzung_bis`: nur, wenn das Blatt einen Nutzungszeitraum
 *   nennt (wie in `BetragJeEinheit`). Ohne ihn gehen die Beträge nur an ein
 *   Mietverhaeltnis, wenn es das einzige der Wohnung im Zeitraum ist.
 * - `einheit_bezeichnung`: die Wohnung, wie das Blatt sie nennt; nur zur
 *   Anzeige, sie wird nicht gespeichert.
 *
 * Woher ein Eintrag kommt und wie er gelesen ist, wie bei einem Betrag je
 * Einheit (`Einheitsbetragslesung`), die Zeilen als `lohnkosten35a.<n>`.
 */
export type LohnkostenDesMessdienstes = {
  einheit_id: string;
  bezeichnung: string;
  art: 'haushaltsnah' | 'handwerk';
  gesamt_cent?: number | null;
  lohnkosten_cent?: number | null;
  anteil_cent: number;
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
  einheit_bezeichnung?: string | null;
} & Einheitsbetragslesung;

/**
 * Dasselbe im Entwurf und in der Vorbelegung: jedes Feld darf leer sein.
 * Eine Wohnung, die die Vorbelegung nicht sicher findet, steht mit
 * `einheit_id` null da und mit `einheit_bezeichnung` vom Blatt; eine Art,
 * die das Blatt nicht eindeutig nennt, mit `art` null. Beides traegt
 * „prüfen“ (Regel 9), und die Bestaetigung nimmt es so nicht an.
 */
export type LohnkostenDesMessdienstesEntwurf = {
  einheit_id: string | null;
  bezeichnung: string | null;
  art: 'haushaltsnah' | 'handwerk' | null;
  gesamt_cent: number | null;
  lohnkosten_cent: number | null;
  anteil_cent: number | null;
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
  einheit_bezeichnung?: string | null;
} & Einheitsbetragslesung;

/**
 * Der Rumpf von `POST /api/belege/ohne-datei` (ADR 0383): eine Bestaetigung
 * und die Kennung, unter der die Rechnung entsteht. Die Kennung macht die
 * Anfrage wiederholbar, ohne doppelt zu buchen (Folgen vom 2026-10-16).
 */
export type RechnungOhneDateiEingang = BestaetigungEingang & { beleg_id: string };

export type BestaetigungEingang = {
  /**
   * Das Objekt, das der Vermieter auf dem Pruefbildschirm gewaehlt hat.
   * Issue #578, Festlegung von Lasse am 2026-10-02.
   *
   * Steht der Beleg noch im Eingang, ordnet der Server ihn beim Bestaetigen
   * diesem Objekt zu, nach denselben Regeln wie `belegZuordnen`: es muss ein
   * eigenes sein, und die Datei zieht mit. Steht er schon bei einem Objekt,
   * muss es dasselbe sein; ein anderes wird abgewiesen und nicht still
   * umgehaengt. Freiwillig: ohne Objekt gilt das, was am Beleg steht, wie
   * bisher.
   */
  objekt_id?: string | null;
  /**
   * Ob `objekt_id` beim Oeffnen der Seite schon im Feld stand und der
   * Vermieter es so gelassen hat (true), oder ob er es selbst gesetzt hat
   * (false). Nur fuer die Messung (`zuordnungsabgleich.vorbelegt`, Migration
   * 0103, Issue #794); es aendert nichts an der Bestaetigung. Fehlt es oder
   * ist es kein Wahrheitswert, gilt es als nicht gemeldet.
   */
  objekt_vorbelegt?: boolean | null;
  lieferant?: string | null;
  rechnungsnummer?: string | null;
  rechnungsdatum?: string | null;
  /**
   * Das genaue Zahlungsdatum, freiwillig. Fehlt das Feld, bleibt das
   * gespeicherte; null leert es. ADR 0253.
   */
  zahlungsdatum?: string | null;
  /**
   * Der Monat der Zahlung als JJJJ-MM, freiwillig (ADR 0355, Migration 0124).
   * Fehlt das Feld, bleibt der gespeicherte; null leert ihn. Ein neuer Monat
   * ohne `bezahlt_im_jahr` im selben Rumpf leert das Jahr. Steht ein Datum
   * da, muss es im Monat liegen. Angenommen wird Januar 2000 bis Dezember des
   * laufenden Jahres plus eins.
   */
  bezahlt_im_monat?: string | null;
  /**
   * Das Abrechnungsjahr der Zahlung ("bezahlt im Abrechnungsjahr ..."),
   * freiwillig. Fehlt das Feld, bleibt das gespeicherte, etwa vom Haken in der
   * Rechnungsliste; null leert es. Stehen Datum und Jahr da, muss das Datum im
   * Jahr liegen. Angenommen wird 2000 bis zum laufenden Jahr plus eins.
   * ADR 0253, Migration 0077. Seit ADR 0355 fragt die Seite den Monat.
   */
  bezahlt_im_jahr?: number | null;
  /**
   * Null Cent bei einer Rechnung oder einem Bescheid heisst: eine Unterlage
   * ohne Kosten. Dann stehen keine Positionen dabei, und es entsteht keine
   * Kostenzeile (ADR 0260).
   */
  bruttobetrag_cent: number;
  nettobetrag_cent?: number | null;
  /**
   * Die Notiz am Beleg, freiwillig. Fehlt das Feld, bleibt die gespeicherte;
   * null leert sie. Seit ADR 0359: vorher kam sie mit und wurde nicht
   * geschrieben.
   */
  notiz?: string | null;
  /**
   * `neu_uebernehmen`: Speichern an einer schon uebernommenen Rechnung
   * (ADR 0359). Der Server prueft den neuen Stand, nimmt die Uebernahme
   * zurueck und uebernimmt neu; aendert sich nur Rechnungsnummer, Lieferant
   * oder Notiz, schreibt er nur diese. An einem noch nicht uebernommenen
   * Beleg ist es eine gewoehnliche Bestaetigung. Fehlt es, weist der Server
   * ein zweites Bestaetigen weiter mit `bereits_bestaetigt` ab.
   */
  modus?: 'neu_uebernehmen';
  /**
   * Die Lohnkosten nach § 35a der ganzen Rechnung in Cent, freiwillig
   * (#1193). Der Server verteilt sie auf die Positionen derselben Kostenart im
   * Verhaeltnis der Betraege und ueberschreibt dabei `lohnkosten_cent` jeder
   * Position (`lohnkostenDerRechnung`). Ergeben die Positionen schon diese
   * Summe, bleiben sie, wie sie sind. Bei verschiedenen Kostenarten verteilt
   * er nichts und sagt es (`lohnkosten_je_position`). 0: keine Lohnkosten,
   * an keiner Position. Fehlt das Feld oder ist es null, gelten die Werte je
   * Position wie bisher. Gespeichert wird nur je Position.
   */
  lohnkosten_rechnung_cent?: number | null;
  /**
   * Die Lohnkosten nach § 35a, die die Messdienstabrechnung je Wohnung druckt
   * (ADR 0403), freiwillig und nur an einer Messdienstabrechnung. Sie
   * ersetzen beim Bestaetigen die gespeicherten dieses Belegs. Fehlt das
   * Feld, entstehen keine; beim Neuuebernehmen (ADR 0359) bleiben dann die
   * gespeicherten. Eine leere Liste entfernt sie. In der Form des Entwurfs,
   * weil der Rumpf ungeprueft hereinkommt: ein leeres Feld weist die
   * Bestaetigung mit einem Mangel ab (`messdienstlohnMaengel`).
   */
  lohnkosten_messdienst?: LohnkostenDesMessdienstesEntwurf[];
  positionen: PositionEingang[];
};

/**
 * Eine bestaetigte Kostenposition, wie der Beleg sie zurueckbringt.
 *
 * Dieselbe Form wie auf dem Hinweg, um zwei Kennungen erweitert. Das ist der
 * ganze Punkt: was der Vermieter hingeschickt hat, kommt so zurueck, wie er es
 * hingeschickt hat.
 *
 * Vorher stand hier `unknown[]`, und der Server reichte die rohe Zeile der
 * Tabelle durch. Die traegt `kostenart_id`, eine uuid — die Oberflaeche kennt
 * aber nur Codes aus ihrem Katalog, und `betraege_je_einheit` steht ueberhaupt
 * nicht in dieser Zeile, sondern in `kostenposition_einheit`. Die Folge war
 * still: ein geprueftes Blatt haette als offen in der Liste gestanden, an jeder
 * Position mit der Aufforderung, die Kostenart auszuwaehlen, die der Vermieter
 * gerade ausgewaehlt hatte. Siehe Issue #67.
 *
 * `klaerung_antwort` kommt seit ADR 0317 mit zurueck. Bis dahin hatte die
 * Antwort keine Spalte (ADR 0086), die Oberflaeche setzte sie beim Laden auf
 * leer, und ein bestaetigter Beleg mit Rueckfrage stand fuer immer als offen
 * da (Issue #790).
 */
export type PositionAusgang = {
  id: string;
  beleg_id: string;
  kostenart_code: string;
  betrag_cent: number;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  /** Null: noch nicht festgelegt (ADR 0254). */
  umlageschluessel: Umlageschluessel | null;
  /** Nur bei `direktzuordnung` an genau eine Einheit gesetzt. */
  einheit_id: string | null;
  /**
   * Nur bei `direktzuordnung` an mehrere Einheiten gefuellt, sonst leer; nie
   * `undefined`. Dann ist `einheit_id` null. ADR 0357.
   */
  anteile_je_einheit: AnteilJeEinheit[];
  /** Was gezaehlt wird, neben den Anteilen (ADR 0510). Sonst null. */
  anteile_bezeichnung: string | null;
  /** Die Einheiten, die bei dieser Zeile nicht mitzaehlen (ADR 0510). Sonst leer, nie `undefined`. */
  ohne_einheiten: string[];
  /**
   * Nur bei `externe_abrechnung` gefuellt, sonst leer. Nie `undefined`.
   * Der Server setzt `nutzung_von`/`nutzung_bis` immer, null heisst: der
   * Betrag gilt fuer die ganze Wohnung (ADR 0291). Dieselbe Form wie auf dem
   * Hinweg, damit `PositionAusgangWieEingang` haelt.
   */
  betraege_je_einheit: BetragJeEinheit[];
  /**
   * Die Antwort auf die Rueckfrage zur Umlagefaehigkeit (ADR 0317). Null: die
   * Kostenart hat keine Rueckfrage, oder die Zeile ist vor Migration 0100
   * bestaetigt worden.
   */
  klaerung_antwort: Klaerungsantwort | null;
  /** Die Lohnkosten der Zeile in Cent (ADR 0379). Null: keine. */
  lohnkosten_cent: number | null;
};

/**
 * Macht optionale Felder verbindlich, ohne `null` zu verlieren.
 *
 * Auf dem Hinweg darf ein Feld fehlen — wer keine Direktzuordnung schickt,
 * laesst `einheit_id` weg. Auf dem Rueckweg fehlt nie etwas: der Server weiss,
 * was in der Zeile steht, und `null` beziehungsweise die leere Liste sagen es
 * deutlicher als ein abwesendes Feld. Verglichen werden soll trotzdem, und
 * dafuer werden die Luecken vorher geschlossen.
 */
type OhneLuecke<T> = { [K in keyof T]-?: Exclude<T[K], undefined> };

/**
 * Hinweg und Rueckweg tragen dieselben Felder.
 *
 * Beide Formen stehen von Hand da, und genau deshalb ist die Zusage keine
 * Tautologie: wer dem Hinweg ein Feld gibt und den Rueckweg vergisst, bekommt
 * einen Uebersetzerfehler und nicht einen Vermieter, dem eine Angabe fehlt.
 * Dasselbe Muster wie bei `Herkunft`, `Dokumentart` und `Verankerung`.
 * Ausgenommen `betrag_gelesen_cent`: er geht nur hin und wird nicht
 * gespeichert (ADR 0358).
 */
export type PositionAusgangWieEingang =
  Sicher<Gleich<Omit<PositionAusgang, 'id' | 'beleg_id'>, OhneLuecke<Omit<PositionEingang, 'betrag_gelesen_cent'>>>>;

export type HerkunftWieImBelegweg =
  Sicher<Gleich<Herkunft, import('./beleg/verarbeitung.ts').Herkunft>>;

/**
 * Wo ein gelesener Wert auf dem Blatt steht und wie sicher er dort war.
 *
 * Entsteht in lib/beleg/verankerung.ts aus den Wortsicherheiten des Anbieters,
 * nach ADR 0042. Reine Arithmetik, kein Modell.
 */
export type Verankerung = {
  /** Ob das Modell das Feld ueberhaupt gelesen hat. */
  gesucht: boolean;
  /** Ob der Ausschnitt im Seitentext wiederzufinden war. */
  gefunden: boolean;
  /** Wie oft er vorkommt. Mehr als einmal heisst: nicht zu entscheiden. */
  treffer: number;
  /** Zeichenbereich im Seitentext, halboffen. Null, wenn nicht gefunden. */
  von: number | null;
  bis: number | null;
  /**
   * Die kleinste Wortsicherheit im Bereich. **Das ist der Wert, mit dem zu
   * arbeiten ist:** eine einzige verlesene Ziffer ist der ganze Schaden, und
   * ein Mittelwert deckt sie zu.
   */
  minimum: number | null;
  /** Das Mittel ueber den Bereich. Steht daneben, damit beides sichtbar ist. */
  mittel: number | null;
  /** Wieviele Woerter den Bereich abdecken. */
  woerter: number;
};

export type DoppelverdachtWieInDerRegel =
  Sicher<Gleich<Doppelverdacht, import('./doppelerfassung.ts').Doppelverdacht>>;

export type GebuendelterDoppelverdachtWieInDerRegel =
  Sicher<Gleich<GebuendelterDoppelverdacht, import('./doppelerfassung.ts').GebuendelterDoppelverdacht>>;

export type VerankerungWieImBelegweg =
  Sicher<Gleich<Verankerung, import('./beleg/verankerung.ts').Verankerung>>;

export type ZeilenlueckeWieInDerRegel =
  Sicher<Gleich<Zeilenluecke, import('./zeilensumme.ts').Zeilenluecke>>;

export type SummenpruefungWieInDerRegel =
  Sicher<Gleich<Summenpruefung, import('./zeilensumme.ts').Summenpruefung>>;

export type SummenpruefungenWieInDerRegel =
  Sicher<Gleich<Summenpruefungen, import('./zeilensumme.ts').Summenpruefungen>>;

/**
 * Ein Pruefwert der Rechnung: Zeilen gegen einen Wert vom Blatt. ADR 0319,
 * Punkt 6, Issue #789. camelCase wie `Zeilenluecke`: das Ergebnis einer
 * reinen Regel (`summenpruefung` in lib/zeilensumme.ts), unveraendert
 * durchgereicht. Kein deutscher Satz; den schreibt die Oberflaeche.
 *
 * **Ein Hinweis, keine Sperre.** `differenzCent` ist Soll minus Summe: null
 * heisst, es geht auf; groesser null, es fehlt etwas; kleiner null, die
 * Zeilen ergeben mehr.
 */
export type Summenpruefung = {
  /** Die Summe der gezaehlten Zeilen, in ganzen Cent. */
  summeCent: number;
  /** Der Wert vom Blatt: die Zwischensumme oder der Rechnungsbetrag. */
  sollCent: number;
  /** Soll minus Summe. */
  differenzCent: number;
  /** Wie viele Zeilen in der Summe stecken. */
  zeilen: number;
  /** Davon ohne Kostenart. Sie zaehlen mit und werden genannt, nie still weggelassen. */
  ohneKostenart: number;
  /** Zeilen ohne Betrag: nicht in der Summe, aber genannt. */
  ohneBetrag: number;
};

/** Beide Pruefwerte einer Rechnung. Null heisst: nicht zu vergleichen. ADR 0319. */
export type Summenpruefungen = {
  /**
   * Die Zeilen, die in einem umlegbaren Abschnitt stehen -- gleich, welcher
   * Schluessel an ihnen steht --, gegen die Zwischensumme dieser Abschnitte.
   * Null, wenn das Blatt keine solche ausweist oder nicht sicher ist, welche
   * Zeilen in sie gehoeren. Bis zur Durchsicht vom 2026-10-07 hiess der Wert
   * `umlagefaehig` und zaehlte nach dem Schluessel.
   */
  umlegbar: Summenpruefung | null;
  /** Alle Zeilen gegen den Rechnungsbetrag. */
  gesamt: Summenpruefung | null;
};

/**
 * Was an den Zeilen fehlt, gemessen am Rechnungsbetrag.
 *
 * camelCase wie `Doppelverdacht` und aus demselben Grund: das Ergebnis einer
 * reinen Regel, unveraendert durchgereicht.
 */
export type Zeilenluecke = {
  /** Die Summe der erfassten Zeilen, in ganzen Cent. */
  summeCent: number;
  /** Der Rechnungsbetrag, gegen den sie steht. */
  betragCent: number;
  /** Die Differenz, immer groesser als null. */
  luecke: number;
  /**
   * `ohne_umsatzsteuer`: die Zeilen ergeben genau den Betrag der Rechnung
   * ohne Umsatzsteuer laut Lesung. Es fehlt dann die Steuer, keine Zeile
   * (ADR 0358, Punkt 7). Fehlt das Feld: eine Luecke in der Erfassung wie
   * bisher.
   */
  art?: 'ohne_umsatzsteuer';
};

/**
 * Woran ein Doppelverdacht haengt. Wortgleich `Verdachtsgrund` der Regel.
 *
 * `rechnungsnummer` ist das staerkere Zeichen und genuegt allein — auch bei
 * verschiedenem Betrag, denn die falsch getrennte mehrseitige Rechnung traegt
 * auf beiden Blaettern dieselbe Nummer und verschiedene Summen.
 * `lieferant_betrag_datum` greift, wenn auf mindestens einer Seite keine
 * brauchbare Nummer steht; dann muessen alle drei Angaben stimmen.
 */
export type Verdachtsgrund = 'rechnungsnummer' | 'lieferant_betrag_datum';

/**
 * Ein vorhandener Beleg, der wie derselbe aussieht.
 *
 * Die Angaben sind die des **anderen** Belegs, nicht die des eben
 * bestaetigten: der Hinweis soll sagen, welcher schon da ist.
 *
 * camelCase und nicht snake_case wie die Nachbarn: das ist das Ergebnis einer
 * reinen Regel, unveraendert durchgereicht. Siehe `Solleinnahme`.
 */
export type Doppelverdacht = {
  /** Der andere Beleg. */
  belegId: string;
  grund: Verdachtsgrund;
  lieferant: string | null;
  rechnungsnummer: string | null;
  /** JJJJ-MM-TT oder null. */
  rechnungsdatum: string | null;
  bruttobetragCent: number;
  /**
   * Wann der andere Beleg hochgeladen wurde, ISO-Zeitpunkt; null, wo unbekannt
   * (Issue #1109). Der Server schickt es immer; freiwillig nur, damit ein
   * Nachbau ohne es auskommt.
   */
  hochgeladenAm?: string | null;
};

/**
 * Ein Doppelverdacht je Dokument, wie die Liste ihn beim Laden mitliefert
 * (`Beleg.doppelverdacht`, ADR 0314). Gebuendelt, weil je frueherem Beleg ein
 * eigener Hinweis zwei fast gleiche Kaesten untereinander ergab (Issue #795,
 * Notiz 27).
 */
export type GebuendelterDoppelverdacht = {
  /**
   * Die frueheren Dokumente desselben Objekts, die wie dasselbe aussehen, in
   * der Reihenfolge des Hochladens. Nie leer. Je Eintrag der Grund und die
   * Angaben des **frueheren** Dokuments.
   */
  fruehere: Doppelverdacht[];
};

/**
 * Eine freigegebene Fassung an einen Mieter, die eine Aenderung an einem
 * Beleg nicht mehr trifft. ADR 0287, Issue #674.
 *
 * **Ein Hinweis, keine Sperre.** Die Aenderung ist geschrieben, wenn diese
 * Angabe ankommt. Die Fassung bleibt freigegeben und unveraendert beim
 * Mieter; ob eine neue entsteht, entscheidet der Vermieter. Kein deutscher
 * Satz, wie bei `doppelverdacht`: der Text steht in `app/texte/`.
 */
export type GetroffeneFassung = {
  fassung_id: string;
  /** Der festgehaltene Stand, aus dem die Fassung erzeugt ist. */
  abrechnung_id: string;
  /** Das Jahr, in dem der Zeitraum beginnt, wie ueberall. */
  jahr: number;
  zeitraum_von: string;
  zeitraum_bis: string;
  mietverhaeltnis_id: string;
  /** Wie das Ergebnis das Mietverhaeltnis nennt: Wohnung und Mieter. */
  bezeichnung: string;
  /** Die Nummer der Fassung, wie das Dokument sie traegt. */
  fassung: number | null;
  zustand: 'geprueft' | 'versendet';
  /**
   * `enthalten`: eine Kostenzeile des Belegs steht in der Fassung, und sie
   * hat jetzt keinen Beleg oder einen anderen Wert dahinter. `fehlt`: der
   * Beleg faellt durch eine neue Zahlungsangabe erst jetzt in ihr Jahr und
   * steht nicht in ihr (nur beim Abflussprinzip).
   */
  beleg: 'enthalten' | 'fehlt';
};

export type BelegBestaetigt = {
  ok: true;
  beleg_id: string;
  positionen: number;
  /**
   * Nur bei `belegOhneDatei` (ADR 0383): die Rechnung war unter dieser
   * Kennung schon erfasst, etwa nach einem Doppelklick oder einer
   * wiederholten Anfrage. Nichts ist neu gebucht; die Antwort beschreibt den
   * Stand, der schon da ist. Sonst fehlt das Feld.
   */
  schon_erfasst?: true;
  /**
   * Belege desselben Hauses, die wie derselbe aussehen.
   *
   * **Ein Hinweis, keine Sperre.** Der Beleg ist bestaetigt, wenn diese Liste
   * ankommt — sie haelt nichts auf. Eine Sperre hielte den Sonderfall auf, den
   * es wirklich gibt: dieselbe Nummer bei zwei Lieferanten, eine verlesene
   * Nummer, eine zweimal gestellte Rechnung. Entscheidung des Projektinhabers
   * vom 2026-09-19, Issue #137.
   *
   * Leer ist der Normalfall. Kein deutscher Satz: die Form ist dieselbe wie
   * bei `Serverhindernis`, und der Text steht in `app/texte/`.
   *
   * → ADR 0130
   */
  doppelverdacht: Doppelverdacht[];
  /**
   * Die Zeilen ergeben weniger als der Rechnungsbetrag.
   *
   * **Eine Aussage ueber unser Lesen, nicht ueber den Vermieter.** Was nicht
   * umgelegt wird, bekommt den Schluessel `nicht_umlagefaehig` und zaehlt
   * trotzdem in die Summe; eine Position bewusst wegzulassen sieht das System
   * gar nicht vor. Die Luecke ist damit immer eine Luecke in der Erfassung.
   * → ADR 0155, Sorte `nicht_gelesen`
   *
   * **Ein Hinweis, keine Sperre**, wie `doppelverdacht`: ein unleserliches
   * Foto kann der Vermieter nicht aufloesen, und der Schaden ist einseitig —
   * eine zu niedrig erfasste Rechnung geht zu seinen Lasten, nicht zu denen
   * des Mieters. Die Gegenrichtung — mehr Zeilen als Rechnungsbetrag — bleibt
   * ein Mangel und sperrt weiterhin.
   *
   * `null` ist der Normalfall. Kein deutscher Satz: die Form ist dieselbe wie
   * bei `doppelverdacht`, und der Text steht in `app/texte/`.
   *
   * → Issue #137
   */
  zeilenluecke: Zeilenluecke | null;
  /**
   * Der zweite Pruefwert neben `zeilenluecke` (ADR 0319, Issue #789): die
   * bestaetigten Zeilen, die in einem umlegbaren Abschnitt stehen, gleich
   * welcher Schluessel, gegen dessen Zwischensumme laut Lesung. Welche Zeile
   * wo steht, ordnet der Server ueber den Betrag zu; bleibt eine bestaetigte
   * Zeile ohne gelesene, fehlt der Wert.
   *
   * **Fehlt**, wenn die Lesung keine solche Zwischensumme kennt -- der
   * Normalfall bei jeder Rechnung ohne Abschnitte. Steht er da, steht er auch,
   * wenn er aufgeht (`differenzCent` 0), damit die Seite die Pruefung zeigen
   * kann. Ein Hinweis, keine Sperre.
   */
  zwischensummenpruefung?: Summenpruefung;
  /**
   * Das Objekt, dem der Beleg **bei diesem Bestaetigen** aus dem Eingang
   * zugeordnet wurde. Fehlt, wenn er schon eines hatte. Issue #578.
   */
  objekt_zugeordnet?: string;
  /**
   * Nur beim **Zuruecknehmen** der Bestaetigung und beim **Neuuebernehmen**
   * (ADR 0359): die freigegebenen Fassungen, in denen eine Kostenzeile dieses
   * Belegs stand. Sie hat jetzt keinen Beleg mehr im System; beim
   * Neuuebernehmen steht an ihrer Stelle eine neue. Ein Hinweis nach dem
   * Speichern, keine Sperre. Leer oder fehlend ist der Normalfall. ADR 0287.
   */
  freigegebene_fassungen?: GetroffeneFassung[];
  /**
   * Nur bei `modus: 'neu_uebernehmen'` an einer schon uebernommenen Rechnung
   * (ADR 0359): `kopf`, wenn sich nur Rechnungsnummer, Lieferant oder Notiz
   * geaendert haben und nur diese geschrieben sind -- die Kostenzeilen sind
   * unberuehrt --, `neu_uebernommen`, wenn die Uebernahme zurueckgenommen
   * und neu gesetzt ist. Fehlt bei einer ersten Bestaetigung.
   */
  aenderung?: 'kopf' | 'neu_uebernommen';
  /**
   * Nur neben `aenderung: 'kopf'`: es hatte sich gar nichts geaendert, und
   * nichts ist geschrieben (#1195, Befund B10-A). Fehlt, wenn der Kopf
   * geschrieben wurde. Bis zum 2026-10-16 sahen beide Faelle gleich aus.
   */
  unveraendert?: true;
  /**
   * Die Lohnkosten der Rechnung gleichen genau ihrer Umsatzsteuer, Brutto
   * minus Netto (#1193): `lohnkosten_wie_umsatzsteuer`, Stufe `zu_pruefen`,
   * am Feld `lohnkosten_rechnung_cent`. Ein Hinweis; gespeichert ist
   * trotzdem. Fehlt sonst. Vor dem Speichern prueft die Maske dasselbe mit
   * `lohnkostenWieUmsatzsteuer` aus `lib/rechnen.ts`.
   */
  lohnkosten_hinweis?: Mangel;
};

/** Was an den Angaben fehlt. Alle Maengel auf einmal, nicht der erste. */
export type MaengelGefunden = Fehler & {
  code: 'angaben_unvollstaendig' | 'kostenart_unbekannt' | 'wohnung_hat_anhang';
  maengel: string[];
  /**
   * Dieselben Maengel in derselben Reihenfolge, je mit Kennung, Werten und
   * Feld (ADR 0334). Daran setzt die Oberflaeche die rote Markierung am Feld.
   * Fehlt, wo eine Stelle noch nicht umgestellt ist.
   */
  maengel_mit_kennung?: Mangel[];
};

/**
 * Der Rumpf von `POST /api/belege/[id]/zahlung`: der Bezahlt-Haken in der
 * Rechnungsliste und "bezahlt im …" am Beleg. ADR 0253, ADR 0355.
 *
 * Geht bei einem ungeprueften wie bei einem bestaetigten Beleg und aendert
 * an der Bestaetigung nichts. Jedes Feld fuer sich: fehlt es, bleibt das
 * gespeicherte; null leert es. Ein neuer Monat ohne Jahr im selben Rumpf
 * leert das Jahr. Stehen danach Datum und Monat da, muss das Datum im Monat
 * liegen; Datum und Jahr, im Abrechnungsjahr; Monat und Jahr, ebenso (ausser
 * im Grenzmonat). Sonst `angaben_unvollstaendig`.
 */
export type BelegzahlungEingang = {
  /** JJJJ-MM (ADR 0355). */
  bezahlt_im_monat?: string | null;
  bezahlt_im_jahr?: number | null;
  zahlungsdatum?: string | null;
};

/**
 * Die Frage „bezahlt im …“ zu einem Beleg (ADR 0355), am Beleg in der
 * Belegliste. Alles darin rechnet der Server; die Seite zeigt es.
 *
 *   gestellt          ob gefragt wird: nicht beim Leistungsprinzip, nicht bei
 *                     0,00 Euro, nicht bei einem Dokument ohne Kosten; bei
 *                     offenem Prinzip (ADR 0353) und ohne Objekt ja.
 *   monat             der gespeicherte Monat, JJJJ-MM, oder null.
 *   grenzmonat        ob dieser Monat zwei Abrechnungsjahre beruehrt (das
 *                     Wirtschaftsjahr beginnt nicht am Monatsersten). Dann
 *                     zaehlt er nicht, und die Seite fragt nach dem Tag.
 *   eingeordnet_nach  wonach die Regel den Beleg einordnet: 'zahlungsdatum',
 *                     'monat', 'jahr' (gespeichert von vor ADR 0355),
 *                     'leistungszeitraum' (Hausgeld, Messdienst),
 *                     'rechnungsdatum', oder null. Ohne Angabe ist es das, was
 *                     die Seite statt einer Vorbelegung zeigt.
 *   zeitraum          der Abrechnungszeitraum, in den der Beleg danach faellt,
 *                     mit beiden Tagen. Null ohne Objekt oder ohne Angabe.
 *   objekt_id         das Objekt, nach dessen Wirtschaftsjahr gerechnet ist:
 *                     das des Belegs, sonst das vorbelegte (ADR 0352), sonst
 *                     null.
 *   monate            die Monate zur Wahl, aufsteigend, je mit dem Zeitraum,
 *                     in den sie fallen (`Zahlungsmonat`); ohne Objekt ohne
 *                     Zeitraum, im Grenzmonat ohne Zeitraum und mit
 *                     `grenzmonat`. Ein Jahr vor bis zwei Jahre nach dem Monat
 *                     des Rechnungsdatums, ohne Rechnungsdatum die 36 Monate
 *                     bis Dezember des naechsten Jahres. Leer, wenn nicht
 *                     gefragt wird.
 */
export type { Zahlungsfrage, Zahlungsmonat };

/** Die Antwort darauf: was jetzt gespeichert ist, und wohin die Rechnung faellt. */
export type BelegzahlungGesetzt = {
  ok: true;
  beleg_id: string;
  zahlungsdatum: string | null;
  /** JJJJ-MM oder null. Freiwillig fuer eine Antwort von vor ADR 0355. */
  bezahlt_im_monat?: string | null;
  bezahlt_im_jahr: number | null;
  /** Wie `Beleg.abflussjahr`, nach dem Speichern. */
  abflussjahr: number | null;
  /**
   * Wie `Zahlungsfrage.zeitraum`, nach dem Speichern: der Abrechnungszeitraum,
   * in den die Rechnung jetzt faellt, mit beiden Tagen. Null ohne Objekt
   * (weder eigenes noch vorbelegtes) oder ohne jede Angabe. Freiwillig wie
   * darueber.
   */
  zeitraum?: { von: string; bis: string } | null;
  /**
   * Ob der gespeicherte Monat ein Grenzmonat ist: dann zaehlt er nicht, und
   * die Seite fragt nach dem Tag. Ohne Objekt falsch. Freiwillig wie darueber.
   */
  grenzmonat?: boolean;
  /**
   * Die freigegebenen Fassungen, die der Wechsel des Abrechnungsjahrs
   * trifft: aus deren Jahr der Beleg herausfaellt (`enthalten`) oder in
   * deren Jahr er hineinfaellt (`fehlt`). Nur beim Abflussprinzip und nur,
   * wenn sich das Jahr aendert. Leer oder fehlend ist der Normalfall.
   * ADR 0287.
   */
  freigegebene_fassungen?: GetroffeneFassung[];
};

// --- Mehrere Antworten in einer Anfrage, ADR 0374 ---------------------------
//
// Wo die Abrechnung dieselbe Frage fuer mehrere Faelle stellt und die
// Antworten verschieden sind, steht eine Liste mit einem Speichern. Der
// Server nimmt alle Antworten in einer Anfrage an und schreibt sie ganz oder
// gar nicht: erst wird jede geprueft, und hat eine einen Mangel, wird nichts
// geschrieben (`angaben_unvollstaendig`, je Mangel mit `feld`
// `antworten.N…`, gezaehlt ab 1). Geschrieben wird dann mit einem einzigen
// Befehl an die Datenbank.

/**
 * Rumpf von `POST /api/objekte/[id]/vorauszahlungen/[jahr]`: je
 * Mietverhaeltnis, dem im Abrechnungszeitraum die Vorauszahlung fehlt (Buendel
 * `vorauszahlungen_fehlen`), die monatliche Vorauszahlung. Sie gilt ab dem
 * Beginn des Zeitraums, oder ab Mietbeginn, wenn der spaeter liegt; ueber die
 * Zeit davor sagt sie nichts (ADR 0374, Nachtrag). Betraege in Cent, ganz,
 * ab 0; `heizkosten_cent` fehlt oder null heisst 0.
 */
export type Vorauszahlungsantworten = {
  antworten: { mietverhaeltnis_id: string; betriebskosten_cent: number; heizkosten_cent?: number | null }[];
};

/**
 * Antwort darauf: je Mietverhaeltnis die Stufe, die entstanden ist, bis zum
 * Tag vor der naechsten eingetragenen Stufe, sonst bis zum Mietende (offen:
 * null). Herkunft `hand`. Gilt bei einem inzwischen eine am ersten Tag im
 * Zeitraum, entsteht keine (`stand_geaendert`); beruehrt eines den Zeitraum
 * nicht: `nicht_im_zeitraum`.
 */
export type VorauszahlungenEingetragen = {
  ok: true;
  eingetragen: {
    mietverhaeltnis_id: string;
    gueltig_ab: string;
    gueltig_bis: string | null;
    betriebskosten_cent: number;
    heizkosten_cent: number;
  }[];
};

/**
 * Rumpf von `POST /api/objekte/[id]/flaechen-und-anteile`: je Einheit des
 * Objekts die Wohnflaeche in Quadratmetern (die Spalte haelt zwei Stellen
 * nach dem Komma) und/oder der Miteigentumsanteil (hoechstens vier Stellen
 * nach dem Komma), fuer die Hindernisse
 * `keine_wohnflaeche` und `keine_miteigentumsanteile`. Fehlt ein Feld, bleibt
 * der gespeicherte Wert; eines von beiden muss da sein. Dieselben Regeln wie
 * im Objektformular (`einheitsmaengelMitKennung`): eine Flaeche ist groesser
 * null, ein Anteil nie negativ.
 */
export type FlaechenUndAnteile = {
  antworten: { einheit_id: string; wohnflaeche_m2?: number; miteigentumsanteil?: number }[];
};

/**
 * Antwort darauf: je Einheit beide Werte danach. Eine geaenderte Flaeche
 * stammt danach von Hand (`wohnflaeche_herkunft: 'hand'`), wie im
 * Objektformular; eine unveraenderte behaelt ihre Herkunft.
 */
export type FlaechenUndAnteileGesetzt = {
  ok: true;
  einheiten: {
    einheit_id: string;
    wohnflaeche_m2: number | null;
    miteigentumsanteil: number | null;
    wohnflaeche_herkunft: 'hand' | 'vertrag' | 'abrechnung' | null;
  }[];
};

/**
 * Rumpf von `POST /api/objekte/[id]/flaechenabweichungen`: die Antworten auf
 * den Hinweis `wohnflaeche_weicht_ab` in Schritt 1 der Abrechnung (ADR 0385),
 * je Einheit eine. `beleg_id` ist die Abrechnung, deren Flaeche der Vermieter
 * gesehen hat (`Flaechenabweichungseinheit.beleg_id`); weicht die Einheit
 * inzwischen von keiner oder einer anderen ab, wird nichts geschrieben.
 *
 * - `uebernehmen`: die Flaeche aus der Abrechnung wird die Wohnflaeche, mit
 *   der Herkunft `abrechnung` und dem Verweis auf diese Abrechnung. Die Zahl
 *   kommt vom Server, nie aus der Anfrage.
 * - `behalten`: die eingetragene bleibt, und die Antwort wird gemerkt, bis
 *   sich eine der beiden Zahlen aendert.
 * - `eigene`: `wohnflaeche_m2` (Quadratmeter, zwei Stellen nach dem Komma,
 *   groesser null) wird die Wohnflaeche, wie von Hand eingetragen
 *   (`wohnflaeche_herkunft: 'hand'`). Weicht sie weiter von der Abrechnung
 *   ab, gilt sie zugleich als behalten.
 *
 * Ganz oder gar nicht (ADR 0374): erst jede Antwort pruefen, dann ein Befehl.
 */
export type Flaechenabweichungsantworten = {
  antworten: (
    | { einheit_id: string; beleg_id: string; antwort: 'uebernehmen' | 'behalten' }
    | { einheit_id: string; beleg_id: string; antwort: 'eigene'; wohnflaeche_m2: number }
  )[];
};

/**
 * Antwort darauf: je Einheit die Wohnflaeche danach, ihre Herkunft und ob
 * die Abweichung jetzt als behalten gemerkt ist.
 */
export type FlaechenabweichungenBeantwortet = {
  ok: true;
  einheiten: {
    einheit_id: string;
    antwort: 'uebernehmen' | 'behalten' | 'eigene';
    wohnflaeche_m2: number;
    wohnflaeche_herkunft: 'hand' | 'vertrag' | 'abrechnung' | null;
    /** Bei `abrechnung`: deren Beleg. */
    wohnflaeche_aus_beleg_id: string | null;
    /** Die verglichene Abrechnung, wie in der Anfrage. */
    beleg_id: string;
    /** Wahr, wenn die Abweichung gemerkt ist und bis zur naechsten Aenderung schweigt. */
    behalten: boolean;
  }[];
};

/**
 * Rumpf von `POST /api/objekte/[id]/zahlungsmonate`: je Rechnung des Objekts
 * ein `BelegzahlungEingang` mit ihrer Kennung, fuer das Buendel
 * `zahlungsmonate_fehlen`. Jede Antwort folgt denselben Regeln wie
 * `POST /api/belege/[id]/zahlung` (ADR 0355), auch dem Grenzmonat.
 */
export type Zahlungsmonatsantworten = {
  antworten: (BelegzahlungEingang & { beleg_id: string })[];
};

/**
 * Antwort darauf: je Rechnung dasselbe wie `POST /api/belege/[id]/zahlung`,
 * in der Reihenfolge der Antworten, samt den freigegebenen Fassungen, die der
 * Wechsel trifft (ADR 0287).
 */
export type BelegzahlungenGesetzt = { ok: true; belege: BelegzahlungGesetzt[] };

/**
 * Rumpf von `POST /api/objekte/[id]/schluessel-je-kostenart/[jahr]`: der
 * Verteilerschluessel fuer eine Kostenart, als Antwort auf das Buendel
 * `schluessel_je_kostenart`. Dieselben Felder wie `PATCH
 * /api/kostenpositionen/[id]` (`umlageschluessel`, `umlagefaehig`,
 * `einheit_id` nur bei einer Direktzuordnung, dort Pflicht) und die
 * Kostenart.
 *
 * Er gilt fuer jede Kostenzeile dieser Kostenart, die in der Abrechnung des
 * Jahres zaehlt und keinen Schluessel hat, genau die, die das Hindernis
 * `kein_schluessel` nennt. Zeilen mit einem Schluessel bleiben, wie sie sind.
 * Herkunft `vermieter`; bei einer Kostenart mit Rueckfrage ist der Schluessel
 * zugleich die Antwort (ADR 0317, Punkt 5). Hat keine Zeile mehr einen
 * offenen Schluessel: `frage_erledigt`.
 */
export type SchluesselJeKostenart = {
  kostenart_code: string;
  umlageschluessel?: Umlageschluessel;
  umlagefaehig?: boolean;
  einheit_id?: string;
};

/** Antwort darauf: die Zeilen, die den Schluessel bekommen haben, und die freigegebenen Fassungen, die das trifft. */
export type SchluesselJeKostenartGesetzt = {
  ok: true;
  kostenart_code: string;
  umlageschluessel: Umlageschluessel;
  positionen: string[];
  freigegebene_fassungen: GetroffeneFassung[];
};

/**
 * Wo ein gelesener Wert auf dem Blatt steht, und was die Gegenrechnung an ihm
 * gefunden hat.
 *
 * **Weitergereicht und nicht abgeschrieben.** Beide wohnen im Belegweg, und
 * `app/**` darf von dort nicht importieren (ADR 0045) — was die Oberflaeche
 * bisher dazu zwang, sie von Hand zu fuehren. Die Abschrift war an einer
 * Stelle enger als der Kern: sie sagte `art: string`, wo der Kern
 * `art: string | null` gibt. Heute liest sie das Feld nicht, morgen vielleicht
 * doch, und dann waere es ein Absturz ohne Uebersetzerfehler davor.
 *
 * Ein `export type` verschwindet beim Uebersetzen restlos; im Browser landet
 * von `lib/beleg/` dadurch nichts. → Issue #112, ADR 0146
 */
export type { Fundstelle, Kastenanteil } from './beleg/bloecke.ts';
export type { Befund } from './beleg/pruefung.ts';
export type { Mieterzeitraum } from './mieterzeitraeume.ts';

// --- Der Entwurf einer Rechnung, ADR 0255 ------------------------------------

/**
 * Eine Position im Entwurf: dieselben Felder wie `PositionEingang`, und jedes
 * darf leer sein. Ein Entwurf ist per Konstruktion unvollstaendig.
 *
 * Leer heisst `null`, bei den Betraegen je Einheit die leere Liste. Eine leere
 * Zeichenkette in einem Feld, das eine Wahl ist (Kostenart, Schluessel,
 * Einheit) oder ein Datum, nimmt der Server als "nicht gewaehlt" an und gibt
 * `null` zurueck.
 */
export type PositionEntwurf = {
  kostenart_code: string | null;
  betrag_cent: number | null;
  leistungszeitraum_von: string | null;
  leistungszeitraum_bis: string | null;
  umlageschluessel: Umlageschluessel | null;
  einheit_id: string | null;
  /**
   * Die Anteile einer Direktzuordnung wie in `PositionEingang` (ADR 0357), ein
   * Anteil darf leer sein. Freiwillig: ein Entwurf ohne Anteile laesst das
   * Feld weg und sieht aus wie vorher.
   */
  anteile_je_einheit?: Array<{ einheit_id: string; anteil: number | null }>;
  /** Wie in `PositionEingang` (ADR 0510). Freiwillig, wie die Anteile. */
  anteile_bezeichnung?: string | null;
  ohne_einheiten?: string[];
  /** Mit Nutzungszeitraum wie in `BetragJeEinheit` (ADR 0291), sonst ohne. */
  betraege_je_einheit: Array<{
    einheit_id: string; betrag_cent: number | null; nutzung_von?: string | null; nutzung_bis?: string | null;
    /** Die Bezeichnung der Zeile auf einer Messdienstabrechnung, wie in `BetragJeEinheit` (ADR 0340). */
    bezeichnung?: string | null;
  } & Einheitsbetragslesung>;
  /**
   * Die Antwort auf die Rueckfrage, wie in `PositionEingang` (ADR 0317). Ein
   * Entwurf, der vor dem Feld gespeichert wurde, bringt sie als null zurueck.
   * Ein gespeicherter Entwurf traegt das Feld immer. Die Vorbelegung aus der
   * Lesung laesst es weg: sie beantwortet keine Rueckfrage (ADR 0097), mit
   * einer Ausnahme: an einer Zeile, die das Blatt nicht als umlegbar fuehrt,
   * steht „nicht umlagefaehig“, wenn ihre Kostenart eine Rueckfrage hat
   * (ADR 0319, Punkt 4). Im
   * Typ freiwillig, damit eine Seite, die es noch nicht schickt, weiter
   * uebersetzt und ihr Entwurf angenommen wird.
   */
  klaerung_antwort?: Klaerungsantwort | null;
  /** Wie in `PositionEingang`: der Betrag vom Blatt, wenn die Vorbelegung umgerechnet hat (ADR 0358). */
  betrag_gelesen_cent?: number | null;
  /**
   * Die Lohnkosten dieser Zeile in Cent, wie die Rechnung sie nennt (ADR 0379).
   * Freiwillig; fehlt das Feld, behaelt eine Zeile mit unveraenderter Kostenart
   * und unveraendertem Betrag die gelesenen Lohnkosten. Null: keine.
   */
  lohnkosten_cent?: number | null;
};

/**
 * Was der Vermieter auf der Rechnungsseite eingetragen hat, ohne den Haken
 * „Geprüft“. ADR 0255, Issue #580.
 *
 * **Zaehlt nie.** Keine Abrechnung, keine Finanzen und keine Pruefung liest
 * ihn; Zahlen macht nur die Bestaetigung (ADR 0052). Er wird deshalb nicht
 * gegen die Maengel geprueft, nur gegen die Form: Typen, Cent als ganze Zahl,
 * Datum als JJJJ-MM-TT, hoechstens 64 KiB.
 *
 * Dieselben Felder wie `BestaetigungEingang` und dazu die Notiz. Die Zusage
 * `EntwurfWieBestaetigung` darunter macht daraus einen Uebersetzerfehler,
 * sobald die Bestaetigung ein Feld bekommt und der Entwurf es vergisst.
 * Ausgenommen ist `objekt_vorbelegt`: es ist keine Angabe des Vermieters,
 * sondern eine Messung beim Zuordnen (Issue #794), und ein Entwurf ordnet
 * nichts zu. Ebenso `modus`: er sagt, wie gespeichert wird (ADR 0359), und
 * ist keine Angabe.
 */
export type Belegentwurf = {
  objekt_id: string | null;
  lieferant: string | null;
  rechnungsnummer: string | null;
  rechnungsdatum: string | null;
  zahlungsdatum: string | null;
  /** Das Abrechnungsjahr der Zahlung wie in `BestaetigungEingang` (ADR 0253);
   *  im Entwurf nur als ganze Zahl geprueft, die Spanne prueft die Bestaetigung. */
  bezahlt_im_jahr: number | null;
  /** Der Monat der Zahlung wie in `BestaetigungEingang` (ADR 0355), JJJJ-MM;
   *  im Entwurf nur auf die Form geprueft. Freiwillig fuer Entwuerfe von vorher. */
  bezahlt_im_monat?: string | null;
  bruttobetrag_cent: number | null;
  nettobetrag_cent: number | null;
  notiz: string | null;
  /** Wie in `BestaetigungEingang` (#1193). Freiwillig fuer Entwuerfe von vorher. */
  lohnkosten_rechnung_cent?: number | null;
  /**
   * Wie in `BestaetigungEingang` (ADR 0403), jedes Feld darf leer sein. Die
   * Vorbelegung einer Messdienstabrechnung setzt es, wenn das Blatt Lohnkosten
   * je Wohnung druckt; sonst fehlt es.
   */
  lohnkosten_messdienst?: LohnkostenDesMessdienstesEntwurf[];
  positionen: PositionEntwurf[];
};

export type EntwurfWieBestaetigung =
  Sicher<Gleich<keyof Belegentwurf, Exclude<keyof BestaetigungEingang, 'objekt_vorbelegt' | 'modus'> | 'notiz'>>;

export type PositionEntwurfWieEingang =
  Sicher<Gleich<keyof PositionEntwurf, keyof PositionEingang>>;

/** Der Entwurf eines Belegs, wie der Server ihn haelt. */
export type BelegentwurfStand = {
  ok: true;
  beleg_id: string;
  /** Null: es liegt keiner vor, oder er ist nicht mehr lesbar (`unlesbar`). */
  entwurf: Belegentwurf | null;
  /** Wann er zuletzt gespeichert wurde. Null, wenn keiner vorliegt. */
  geaendert_am: string | null;
  /**
   * Null im Normalfall. Passt ein gespeicherter Entwurf nicht mehr zur
   * heutigen Form -- etwa weil es einen Schluessel nicht mehr gibt --, ist
   * `entwurf` null, `geaendert_am` bleibt, und hier steht, warum. Verworfen
   * wird dabei nichts: erst ein neues Speichern ersetzt ihn.
   */
  unlesbar: string[] | null;
  /**
   * Was die Lesung fuer das Formular vorschlaegt, ADR 0261, Issue #584. Nur
   * an einem ungeprueften Kostenbeleg ohne gespeicherten Entwurf, mit Lesung;
   * sonst null. Vorrang auf der Seite: bestaetigte Positionen, dann `entwurf`,
   * dann dies. Ein Vorschlag, der nichts bestaetigt.
   */
  vorbelegung: Belegvorbelegung | null;
  /**
   * Welches Objekt die Anschrift im Text erkennen laesst, in der Form aus
   * ADR 0294, bei jedem Lesen des Entwurfs neu gerechnet aus der abgelegten
   * Lesung und dem Bestand von heute (Issue #716). Wie
   * `BelegGelesen.objekt_erkennung`, nur dass es nach dem Lesen nicht mehr
   * verloren geht.
   *
   * Nur an einem ungeprueften Beleg ohne Objekt; sonst fehlt das Feld. Null
   * heisst: es war nichts zu erkennen, etwa weil von einer E-Rechnung kein
   * Text abgelegt ist. Das ist nicht dasselbe wie "passt zu keinem Objekt";
   * das sagt `antwort: 'nicht_sicher'` ohne Kandidat.
   */
  objekt_erkennung?: Erkennung | null;
  /**
   * Passt die Anschrift auf mehrere Objekte, stehen sie hier, mit Namen; leer
   * im Normalfall. Wie `BelegGelesen.passende_objekte`. Nur, wo auch
   * `objekt_erkennung` steht. Issue #716, #86 Punkt 2.
   */
  passende_objekte?: PassendesObjekt[];
  /** Wie `Beleg.objekt_fall`. Nur, wo auch `objekt_erkennung` steht. Issue #794. */
  objekt_fall?: Objektfall;
  /** Wie `Beleg.gelesene_anschrift`. Nur, wo auch `objekt_erkennung` steht. Issue #794. */
  gelesene_anschrift?: string | null;
  /**
   * Nur mit `entwurf`: je Position des Entwurfs, in derselben Reihenfolge, der
   * Vorschlag „nicht umlegen“ (ADR 0360) oder null. Wie
   * `VorbelegteZeile.nicht_umlegen`, nur fuer einen gespeicherten Entwurf, der
   * keine Zeilen der Lesung traegt. Fehlt, wenn an keiner Position einer
   * steht, und in der Antwort auf das Speichern, die ihn nicht sucht.
   */
  nicht_umlegen?: Array<NichtUmlegenVorschlag | null>;
  /**
   * Je Position des gelieferten Formulars (`entwurf.positionen`, sonst
   * `vorbelegung.entwurf.positionen`), in derselben Reihenfolge: je Einheit
   * des Objekts die Mietverhaeltnisse im Leistungszeitraum der Position, auf
   * ihn beschnitten und nach Beginn (ADR 0291). Eine Einheit ohne
   * Mietverhaeltnis darin fehlt; ab zwei Eintraegen laesst sich der Betrag je
   * Mieter eintragen. Ein leerer Eintrag an einer Position ohne
   * Leistungszeitraum. Gerechnet mit `zeitraeumeJeMieterImObjekt`
   * (lib/mieterzeitraeume.ts, Abgrenzung aus lib/abrechnung/zeit.ts), damit
   * die Maske es nicht selbst tut (#1178, Punkt 5).
   *
   * Gilt fuer den Leistungszeitraum, wie er geliefert wird. Aendert der
   * Vermieter ihn, rechnet die Maske mit derselben Funktion ueber
   * lib/rechnen.ts. Fehlt ohne Objekt, wenn keine Position den Schluessel
   * `externe_abrechnung` oder Betraege je Einheit traegt (dann fragt der
   * Server gar nicht), wenn an keiner Position ein Mietverhaeltnis im
   * Zeitraum liegt, an einem bestaetigten
   * Beleg ohne Entwurf und in der Antwort auf das Speichern.
   */
  mieterzeitraeume?: Array<Record<string, Mieterzeitraum[]>>;
  /**
   * Die Frage nach dem Monat fuer das Haus, das die Seite gewaehlt hat
   * (`?objekt_id=`), solange am Beleg noch keines steht (#1191, B13-A). Die
   * Liste der Belege kennt dann kein Haus, und ihre Monate tragen keinen
   * Abrechnungszeitraum; hier tragen sie den des gewaehlten. Fehlt ohne Wahl,
   * mit Haus am Beleg oder bei einem fremden Haus.
   */
  zahlungsfrage?: Zahlungsfrage;
  /**
   * Die eine Einheit des Objekts (des Entwurfs, sonst des Belegs oder der
   * Vorbelegung), oder null, wenn es keine oder mehrere hat (ADR 0496,
   * Punkt 1). Gezaehlt am Server, die Seite zaehlt nicht. Steht eine da,
   * fragt die Maske je Position nur „Darf die Rechnung auf den Mieter
   * umgelegt werden?“: „Nein“ ist `umlageschluessel: 'nicht_umlagefaehig'`,
   * „Ja“ ist `umlageschluessel: 'direktzuordnung'` mit dieser `einheit_id`,
   * an einer Kostenart mit Rueckfrage dazu `klaerung_antwort: 'umlagefaehig'`.
   * Zurueck gelesen: `nicht_umlagefaehig` ist „Nein“, jeder andere Schluessel
   * „Ja“, keiner offen. Fehlt in der Antwort auf das Speichern.
   */
  einzige_einheit?: string | null;
  /**
   * Die Kostenarten, deren Rueckfrage an diesem Beleg entfaellt, wenn der
   * Vermieter sie selbst waehlt (ADR 0495, Punkt 5): heute hoechstens
   * `heizung_wartung`, und nur, wenn der Server sie fuer diesen Beleg nirgends
   * vorschlaegt. An einer Position mit einer dieser Kostenarten steht dann
   * kein Kasten; die Antwort „umlagefaehig“ setzt der Server beim Bestaetigen.
   * Fehlt in der Antwort auf das Speichern.
   */
  rueckfrage_erlassen?: string[];
  /**
   * Nur mit `entwurf`: je Position des gespeicherten Entwurfs, in derselben
   * Reihenfolge, die Vertragslage oder null (ADR 0495, Punkt 3), wie
   * `VorbelegteZeile.vertragslage` an der Vorbelegung, aber ohne die
   * Positionen zu aendern. Fehlt, wenn an keiner Position eine steht, und in
   * der Antwort auf das Speichern.
   */
  vertragslage?: Array<Vertragslage | null>;
};

/**
 * Das Formular einer Rechnung, vorbelegt aus der Lesung. ADR 0261.
 *
 * `entwurf` hat die Form des Entwurfs, damit die Seite ein Formular aus einer
 * Form fuellt. `zeilen` steht parallel zu `entwurf.positionen`, eine je
 * Position, und sagt, woher sie kommt.
 */
export type Belegvorbelegung = {
  entwurf: Belegentwurf;
  zeilen: VorbelegteZeile[];
  /**
   * Das Blatt ist eine Aufstellung mehrerer Rechnungen, keine einzelne
   * Rechnung (ADR 0363, Punkt 1): es nennt mehr als eine verschiedene
   * Rechnungsnummer oder mehr als ein verschiedenes Rechnungsdatum, und jedes
   * steht auf dem Blatt. Gezaehlt hat der Server, nicht das Modell.
   * Rechnungsnummer und Rechnungsdatum stehen dann leer im Entwurf, und die
   * Maske zeigt den Hinweis „Aufstellung mehrerer Rechnungen, keine einzelne
   * Rechnung“. Kein Pflichtklick: der Hinweis reicht.
   *
   * Fehlt, wenn es keine Aufstellung ist; freiwillig, damit der Nachbau der
   * Oberflaeche nicht nachziehen muss.
   */
  aufstellung?: true;
  /**
   * Was an dieser Rechnung **nicht** durchweg klar gelesen ist, nach ADR 0306,
   * Abschnitt "Was bei einer Rechnung klar heisst" (Issue #793). Gebildet von
   * `unklaresDerRechnung` in lib/lesezustand.ts, gegen dieselben Fundstellen,
   * die `belegFundstellen` liefert.
   *
   * - Leer: durchweg klar, die Rechnung ist "sauber gelesen".
   * - Sonst die Angaben, die es nicht sind, mit den Schluesseln der
   *   Rechnungsmaske: `objekt`, `lieferant`, `rechnungsdatum`,
   *   `bruttobetrag`, `positionen`, `position.<n>.kostenart`,
   *   `position.<n>.betrag`, `position.<n>.zeitraum`; `n` ist die Nummer der
   *   Position in `entwurf.positionen`, ab 1. Dazu seit ADR 0321
   *   `dokumentart`: Textmodell und Fragebogen sind uneins, ob das Dokument
   *   Kosten traegt (`unklaresDerArt`); dafuer gibt es kein Feld der Maske.
   *   Auch an einer Messdienstabrechnung, sonst dort null (siehe unten).
   * - Seit ADR 0319 (Folgen 2026-10-07), nur bei einem Blatt mit Abschnitten:
   *   `position.<n>.umlageschluessel`, wenn der Schluessel aus dem Abschnitt
   *   vorgeschlagen ist (`eingeklappt`), und `summe.umlegbar` oder
   *   `summe.gesamt`, wenn der Pruefwert nicht aufgeht oder eine Zeile ohne
   *   Betrag hat. Eine solche Rechnung geht nicht ohne Karte, solange der
   *   Fragebogen nicht gemessen ist.
   * - Null: keine Aussage. So bei einer Messdienstabrechnung, fuer die nicht
   *   festgelegt ist, was klar heisst (ADR 0306, offener Punkt), und wenn die
   *   Fundstellen nicht zu holen waren.
   *
   * Eine Aussage ueber die Lesung, keine Bestaetigung: "sauber gelesen" macht
   * nichts geprueft (harte Regel 8, ADR 0261 Punkt 8).
   *
   * Freiwillig, damit der Nachbau der Oberflaeche nicht nachziehen muss; der
   * Server schickt es immer.
   */
  unklar?: string[] | null;
  /**
   * Die Zwischensummen des Blattes, in seiner Reihenfolge (ADR 0319). Leer,
   * wenn keine gelesen ist. `abschnitt` ist die Ueberschrift des Abschnitts,
   * den sie abschliesst, wie in `VorbelegteZeile.abschnitt.wortlaut`, oder
   * null, wenn sie mehrere zusammenzaehlt.
   *
   * Freiwillig wie `unklar`; an einer Rechnung schickt der Server es immer,
   * an einer Messdienstabrechnung nie.
   */
  zwischensummen?: Array<{
    bezeichnung: string | null; betrag_cent: number; fundstelle: string | null; abschnitt: string | null;
  }>;
  /**
   * Beide Pruefwerte, gerechnet am Server an genau dieser Vorbelegung
   * (ADR 0319, Punkt 6): so, wie sie vorgeschlagen ist, ohne Aenderung des
   * Vermieters. Was nach dem Speichern gilt, sagt die Antwort des
   * Bestaetigens. Freiwillig wie `zwischensummen`.
   */
  summen?: Summenpruefungen;
  /**
   * Nur bei einer Messdienstabrechnung: woher das Objekt kommt, dessen
   * Wohnungen die Vorbelegung genommen hat (ADR 0324, Punkt 8). `beleg`: es
   * steht am Beleg. `gewaehlt`: die Seite hat es beim Lesen des Entwurfs
   * genannt (`objekt_id` an `belegEntwurfLesen`). `erkannt`: die Anschrift
   * laesst es sicher erkennen (ADR 0294, `objekt_fall: 'sicher'`). Null: kein
   * Objekt, jede Zeile bleibt offen. Steht es nicht am Beleg, steht es in
   * `entwurf.objekt_id` vorbelegt, damit Wohnungen und Objekt zusammenpassen.
   */
  objekt_aus?: 'beleg' | 'gewaehlt' | 'erkannt' | null;
  /**
   * Seit ADR 0475: die gelesenen Zeilen, die keine Position geworden sind,
   * mit dem Grund, wenn sie nicht schon unter einer zusammengefassten
   * Position aufklappen. Fehlt, wenn keine weggefallen ist.
   */
  weggefallen?: Einzelzeile[];
  /**
   * Seit ADR 0475 (#1602): das Dokument traegt einen Zahlvermerk mit Betrag,
   * auch handschriftlich, und die Positionen tragen den gezahlten Betrag
   * statt des Rechnungsbetrags. Vorgeschlagen, mit "pruefen". Fehlt sonst.
   */
  gezahlt?: { betrag_cent: number; datum: string | null; rechnungsbetrag_cent: number | null; fundstelle: string | null };
  /**
   * Seit ADR 0492, Punkt 11: die Angaben, die der Server **klar** misst, obwohl
   * ihre Fundstelle allein es nicht ist -- der Lieferant steht mehrfach auf
   * dem Blatt oder ist im Account bekannt, die Positionsbetraege ergeben den
   * Rechnungsbetrag. Schluessel wie in `unklar` (`lieferant`,
   * `position.<n>.betrag`). Fehlt, wenn keine.
   */
  zweite_quelle?: string[];
  /**
   * Seit ADR 0492, Punkt 11: die Angaben, die der Server **nicht klar** misst,
   * obwohl ihre Fundstelle es waere -- ein Lieferant vom Bildrand, ein Betrag
   * auf einer abgeschnittenen Seite. Schluessel wie in `unklar`. Fehlt, wenn
   * keine.
   */
  nicht_klar?: string[];
  /**
   * Seit ADR 0492, Punkt 9: Seiten des Dokuments (ab 1), die am Bildrand
   * abgeschnitten sind, mit dem Satz dazu (Kennung `blatt_abgeschnitten`).
   * Ihre Betraege tragen „pruefen“. Fehlt, wenn keine.
   */
  abgeschnitten?: { seiten: number[]; satz: string };
  /**
   * Seit ADR 0520 (#1747): Seiten des Dokuments (ab 1), die schon auf dem
   * Papier links abgeschnitten sind, mit dem Satz dazu (Kennung
   * `blatt_auf_papier_abgeschnitten`). Nur ein Hinweis, an derselben Stelle
   * wie `abgeschnitten`: anders als dort bleiben die Betraege, wie sie
   * gelesen sind, und nichts haelt an. Fehlt, wenn keine.
   */
  papierkante?: { seiten: number[]; satz: string };
};

/** Woher eine vorbelegte Position kommt. ADR 0261, Punkte 3 bis 5. */
export type VorbelegteZeile = {
  /** Der Text der gelesenen Zeile, woertlich. Null, wenn keine Zeile gelesen war. */
  wortlaut: string | null;
  /** Der woertliche Ausschnitt vom Blatt, oder null. */
  fundstelle: string | null;
  /**
   * Warum keine Kostenart vorgeschlagen ist, im Satz aus ADR 0214, Punkt 5.
   * Null, wenn eine vorgeschlagen ist oder keine Zeile gelesen war.
   */
  warum: string | null;
  /** Die Katalogcodes einer mehrdeutigen Zeile, sonst leer. */
  kandidaten: string[];
  /**
   * Woher der Betrag kommt: `zeile` vom Blatt, `rechnungsbetrag` der ganze
   * Betrag der Rechnung bei hoechstens einer gelesenen Zeile (Punkt 5),
   * `messdienst` die Summe der Zeilen dieser Kostenart auf einer
   * Messdienstabrechnung (ADR 0301), `netto_auf_rechnungsbetrag` der Anteil
   * am Rechnungsbetrag einer Zeile, die das Blatt ohne Umsatzsteuer fuehrt:
   * die Zeilen ergeben zusammen den Rechnungsbetrag, im Verhaeltnis ihrer
   * Betraege vom Blatt (ADR 0358, Punkt 6). Der Betrag vom Blatt steht dann
   * in der Lesung, nicht hier.
   */
  betrag_aus: 'zeile' | 'rechnungsbetrag' | 'messdienst' | 'netto_auf_rechnungsbetrag' | 'gezahlt';
  /**
   * Seit ADR 0475: die Nummer der gelesenen Zeile (ab 1), an der Betrag und
   * Zeitraum dieser Position in den Fundstellen stehen (`position.<n>`),
   * wenn sie nicht die Nummer der Position ist -- weil davor eine Zeile
   * weggefallen ist oder die Position mehrere Zeilen zusammenfasst. Fehlt,
   * wenn beide gleich sind. `betrag_aus: 'gezahlt'`: der Betrag ist der
   * gezahlte laut Zahlvermerk, nicht der Rechnungsbetrag (#1602), und traegt
   * "pruefen".
   */
  stelle?: number;
  /**
   * Seit ADR 0475 (#1600): eine Handwerkerrechnung mit einem Gewerk ist eine
   * Position, und hier stehen die gelesenen Zeilen, aus denen sie besteht,
   * zum Aufklappen, auch die, die keine Position geworden sind. Fehlt an
   * jeder anderen Position.
   */
  einzelzeilen?: Einzelzeile[];
  /**
   * Seit ADR 0475 (#1601): woran die Einheit einer Direktzuordnung aus der
   * Rechnung gefunden ist -- am Namen eines Mieters oder an der Lage. **Fuer
   * die Messung, nicht zum Zeigen.** Fehlt, wenn nichts vorbelegt ist.
   */
  einheit_aus?: 'name' | 'lage';
  /**
   * Nur an einer Zeile, die ein Rabatt oder Nachlass ist (ADR 0402): der
   * Betrag steht mit Minus, die Kostenart ist die der geminderten Zeilen, wo
   * sie eindeutig ist (sonst leer, mit dem Satz in `warum`). `gerechnet`: der
   * Betrag stand nicht auf dem Blatt, sondern ist aus dem Prozentsatz
   * gerechnet, und traegt deshalb "pruefen" (Punkt 4). Fehlt sonst.
   *
   * `aus_zeile`: diese Position ist ein weiterer Teil eines Rabatts, der
   * anteilig auf Zeilen verschiedener Kostenarten verteilt ist (Lasse,
   * 2026-10-18, Frage 50); die Zahl ist die Nummer der Position (ab 1), an
   * der der Rabatt auf dem Blatt steht. Gemessen wird dort. Der erste Teil
   * steht an jener Position selbst und traegt das Feld nicht.
   */
  nachlass?: { gerechnet: boolean; aus_zeile?: number };
  /**
   * Nur bei einer Messdienstabrechnung: die Zeilen dieser Kostenart, die
   * keiner Wohnung sicher gehoeren. Ihr Betrag steht in der Position, aber bei
   * keiner Wohnung; bis der Vermieter sie zuordnet, gehen die Betraege je
   * Wohnung nicht auf. ADR 0301, Punkte 3 und 5.
   */
  offen?: Array<{
    bezeichnung: string; betrag_cent: number;
    nutzung_von: string | null; nutzung_bis: string | null; fundstelle: string | null;
  }>;
  /**
   * Saetze zur Zuordnung, etwa dass der Messdienst einen Mieterwechsel nicht
   * getrennt ausweist und die Betraege deshalb zusammengezaehlt sind.
   * ADR 0301, Punkt 4.
   */
  hinweise?: string[];
  /**
   * Der Abschnitt des Blattes, unter dem die Zeile steht (ADR 0319): die
   * Ueberschrift woertlich, ihre Fundstelle und was die Ueberschrift selbst
   * ueber die Umlegbarkeit sagt (`umlegbar`, abgelesen, nicht beurteilt).
   * Fehlt, wenn das Blatt keine Abschnitte hat.
   */
  abschnitt?: { wortlaut: string; fundstelle: string | null; umlegbar: boolean | null };
  /**
   * Wahr, wenn das Blatt die Zeile nicht als umlegbar fuehrt (ADR 0319,
   * Punkt 3). Dann ist ihr Schluessel als `nicht_umlagefaehig` vorgeschlagen,
   * bei einer Kostenart mit Rueckfrage auch die Antwort, und sie steht
   * eingeklappt: der Vermieter muss sie nicht oeffnen, damit die Rechnung
   * durchgeht. Steht nur da, wo `abschnitt` steht.
   */
  eingeklappt?: boolean;
  /**
   * Nur bei einer Messdienstabrechnung: woran jede zugeordnete Bezeichnung
   * dieser Kostenart ihre Wohnung gefunden hat. `bezeichnung` ist die vom
   * Blatt, `grund` sagt, ob ueber die Bezeichnung selbst (ADR 0294), ueber
   * den Namen des Nutzers oder als einzige vermietete Wohnung eines
   * Einzelblattes (ADR 0324). **Fuer die Messung, nicht zum Zeigen**: die
   * Zuordnung steht vorbelegt da, ohne sichtbaren Grund (ADR 0324,
   * Punkt 7). Der Name selbst steht hier nie.
   */
  zugeordnet?: Array<{ bezeichnung: string; einheit_id: string; grund: 'bezeichnung' | 'name' | 'einzelblatt' }>;
  /**
   * Nur bei einer Messdienstabrechnung: der Schluessel, unter dem
   * `GET /api/belege/[id]/fundstellen` die Stelle dieser Position fuehrt,
   * etwa `gesamtkosten.2`. Steht nur da, wenn die Zeile der Gesamtkosten
   * denselben Wortlaut traegt und auf den Cent denselben Betrag wie die
   * Position; sonst steht die Summe nirgends auf dem Blatt, und das Feld
   * fehlt (ADR 0447). Die Oberflaeche schlaegt nur nach.
   */
  fundstelle_schluessel?: string;
  /**
   * Nur an einer Zeile „Abrechnungsdienst“ einer Hausgeldabrechnung: der
   * Vorschlag, sie nicht umzulegen, weil ihr Betrag fuer die ganze
   * Gemeinschaft auf den Cent die Verbrauchserfassung der
   * Messdienstabrechnung desselben Hauses ergibt (ADR 0360, Issue #858).
   * Steht neben der Rueckfrage und beantwortet sie nicht: `klaerung_antwort`
   * bleibt leer und beim Bestaetigen Pflicht. Fehlt, wenn nichts gleich ist.
   */
  nicht_umlegen?: NichtUmlegenVorschlag;
  /**
   * Seit ADR 0482 (#1604): bei einer Kostenart der sonstigen Betriebskosten,
   * was die Mietvertraege der betroffenen Mietverhaeltnisse zu ihr sagen.
   * Fehlt bei jeder anderen Kostenart und wo kein Mietverhaeltnis betroffen
   * ist.
   */
  vertragslage?: Vertragslage;
  /**
   * Seit ADR 0484, Punkt 2: die Kostenart kommt aus Ueberschrift oder
   * Betreff und gilt ohne „pruefen“ -- `warum` ist leer --, solange die
   * Stelle auf dem Blatt klar gelesen ist. Der Server misst sie an der
   * Fundstelle `ueberschrift` oder `betreff`; ist sie es nicht, setzt er den
   * Satz zur Herkunft in `warum`. **Fuer die Messung, nicht zum Zeigen.**
   * Fehlt an jeder anderen Position.
   */
  kostenart_aus?: { quelle: 'ueberschrift' | 'betreff'; wortlaut: string };
  /**
   * Seit ADR 0517 (#1745): die Kostenart kommt von einer frueher bestaetigten
   * Rechnung desselben Lieferanten. `klar`: gleiche Kunden-, Vertrags- oder
   * Zaehlernummer und gleicher Wortlaut, die Zeile traegt kein „pruefen“;
   * sonst steht `satz` auch in `warum`. `satz` nennt die Rechnung („wie bei
   * der Rechnung vom …“), zum Zeigen am Feld. Fehlt sonst.
   */
  kostenart_gemerkt?: { beleg_id: string; rechnungsdatum: string | null; klar: boolean; satz: string };
  /**
   * Seit ADR 0525 (#1744): was die letzte eigene Abrechnung desselben Hauses
   * (gleich fuer welches Jahr) zur Kostenart dieser Zeile sagt. `jahr` ist ihr
   * Abrechnungsjahr.
   * Steht nur, wenn sie die Kostenart fuehrt (oder, bei mehreren Kandidaten,
   * genau einen davon, der dann vorgeschlagen ist). `klar`: dazu passt der
   * Rechnungsbetrag auf hoechstens 25 % zu `betrag_cent`, und die Zeile traegt
   * kein „pruefen“. `betrag_cent`: der Betrag des Vorjahres, wo es genau einen
   * gibt. `satz` zum Zeigen am Feld: an einer klaren Kostenart, woher sie
   * klar ist; sonst derselbe Satz wie in `warum`. Fehlt ohne Vorjahr, wenn das
   * Vorjahr die Kostenart nicht fuehrt (dann sagt die Zeile nichts dazu), und
   * an jeder Zeile, die ohnehin klar ist.
   */
  kostenart_vorjahr?: { jahr: number; klar: boolean; betrag_cent: number | null; satz: string };
  /**
   * Seit ADR 0484, Punkt 5: die Position ist ein Abschnitt, den das Blatt
   * mit einer eigenen Summe schliesst („Summe (… umgelegt)“), und traegt deren
   * Betrag. Die Zahl ist die Nummer dieser Zwischensumme in der Lesung, ab 1;
   * gemessen wird an `zwischensumme.<n>`. Die Zeilen des Abschnitts stehen in
   * `einzelzeilen`. Fehlt an jeder anderen Position.
   */
  summe?: number;
  /**
   * Seit ADR 0492, Punkt 4: der Leistungszeitraum dieser Position kommt aus
   * dem Kopf des Dokuments, weil die Zeile keinen eigenen nennt. Gemessen
   * wird an der Fundstelle `leistungszeitraum`, nicht an
   * `position.<n>.zeitraum`. Fehlt an jeder anderen Position.
   */
  zeitraum_aus?: 'kopf';
};

/** Was der Vertrag eines Mietverhaeltnisses zu einer Kostenart sagt (ADR 0482, Punkt 3). */
export type Vertragsstand = 'vereinbart' | 'nicht_vereinbart' | 'unbekannt';

/**
 * Was eine Position traegt, wenn die Vertraege so stehen (ADR 0482,
 * Punkt 4): der Schluessel, bei einer Kostenart mit Rueckfrage deren Antwort,
 * und der Satz dazu. Die Maske setzt beide Felder, wie sie dastehen.
 */
export type Vertragsausgang = {
  umlageschluessel: Umlageschluessel | null;
  klaerung_antwort?: Klaerungsantwort;
  satz: string;
};

/**
 * Die Vertragslage an einer Position (ADR 0482).
 *
 * - `mietvertraege`: je betroffenes Mietverhaeltnis der Stand, bei
 *   `vereinbart` aus dem Vertrag der Wortlaut vom Blatt, und der Mietvertrag
 *   als Dokument (`beleg_id`), wo es einen gibt.
 * - `vorschlag`: was die Position traegt; schon an `entwurf.positionen`
 *   gesetzt. Null, solange ein Vertrag unbekannt ist.
 * - `frage`: nur dann. Seit ADR 0495 nie an einer Position mit
 *   `nicht_umlagefaehig` und nie im Objekt mit einer Einheit; bei einer
 *   Kostenart mit Rueckfrage steht sie schon da, erscheint aber erst nach der
 *   Antwort „umlagefaehig“ (`frage.nach_rueckfrage`, `vertragsfrageGestellt`
 *   in lib/vertragsklausel.ts).
 *   Die Antwort geht an `vertragsfrageBeantworten` (an der Rechnung, der
 *   Server rechnet nach); der alte Weg `umlageBeantworten` je
 *   Mietverhaeltnis bleibt, bis die Anzeige umgestellt ist. Danach setzt die
 *   Maske `umlegen` oder `nicht_umlegen`.
 */
export type Vertragslage = {
  kostenart_code: string;
  satz: string;
  mietvertraege: Array<{
    mietverhaeltnis_id: string;
    einheit: string;
    stand: Vertragsstand;
    wortlaut: string | null;
    beleg_id: string | null;
  }>;
  vorschlag: Vertragsausgang | null;
  frage?: {
    /**
     * Die Kostenart hat eine Rueckfrage (ADR 0495, Punkt 3): der Kasten
     * erscheint erst, wenn sie mit `umlagefaehig` beantwortet ist. Ohne
     * Rueckfrage gleich. Nie an einer Zeile mit `nicht_umlagefaehig`. Dieselbe
     * Bedingung prueft der Server beim Annehmen (`vertragsfrageGestellt`).
     */
    nach_rueckfrage: boolean;
    mietverhaeltnis_ids: string[];
    umlegen: Vertragsausgang;
    nicht_umlegen: Vertragsausgang;
  };
};

/**
 * Die Antwort auf `vertragsfrageBeantworten` (ADR 0495, Punkt 4): an welche
 * Mietverhaeltnisse der Server die Antwort geschrieben hat, und was die
 * Position danach traegt. Die Maske setzt `ausgang`, wie er dasteht.
 */
export type Vertragsfrageantwort = {
  ok: true;
  beleg_id: string;
  kostenart_code: string;
  mietverhaeltnis_ids: string[];
  umlegen: boolean;
  ausgang: Vertragsausgang;
};

/**
 * Eine gelesene Zeile einer Rechnung, wie sie unter einer zusammengefassten
 * Position aufklappt oder als weggefallene Zeile dasteht. ADR 0475.
 *
 * Alle Betraege in Cent, gerechnet am Server; die Seite zeigt sie nur.
 */
export type Einzelzeile = {
  /** Die Nummer der Zeile in der Lesung, ab 1. */
  stelle: number;
  wortlaut: string | null;
  /** Der Betrag, wie er auf dem Dokument steht. */
  betrag_cent: number | null;
  /** Der Betrag mit Umsatzsteuer, wenn die Zeile netto dastand (ADR 0358); fehlt sonst. */
  betrag_brutto_cent?: number | null;
  leistungszeitraum_von: string | null;
  leistungszeitraum_bis: string | null;
  /** Lohnkosten vom Dokument, wenn die Zeile welche nennt; fehlt sonst. */
  lohnkosten_cent?: number;
  fundstelle: string | null;
  /** Seit ADR 0476: der Fragebogen fuehrt die Zeile als Ersatzteil oder Material. Fehlt sonst. */
  ersatzteil?: true;
  /**
   * Warum die Zeile keine Position ist (lib/beleg/zeilen.ts); fehlt an einer,
   * die zaehlt. `ohne_preis` seit ADR 0484, Punkt 7; `doppelt` seit #1602
   * (Nachpruefung vom 2026-11-14).
   */
  wegfall?: 'nullbetrag' | 'kulanz' | 'hinweis' | 'zahlung' | 'steuer' | 'ohne_preis' | 'doppelt';
};

/** Wie ein Grund zum Wegfall einer Zeile neben ihr heisst. ADR 0475. */
export const WEGFALL_TEXT: Record<NonNullable<Einzelzeile['wegfall']>, string> = {
  nullbetrag: 'ohne Betrag',
  kulanz: 'auf Kulanz',
  hinweis: 'Hinweis ohne Betrag',
  zahlung: 'Zahlung, keine Kosten',
  steuer: 'Steuerzeile',
  ohne_preis: 'ohne eigenen Preis',
  doppelt: 'doppelt gelesen',
};

/**
 * Der Vorschlag „nicht umlegen“ an einer Zeile Abrechnungsdienst. ADR 0360.
 *
 * Gebildet von `nichtUmlegenVorschlag` in lib/abrechnungsdienst.ts. Alle
 * Betraege in Cent, gerechnet am Server; die Seite zeigt sie nur.
 */
export type NichtUmlegenVorschlag = {
  /** Die Messdienstabrechnung, in der dieselben Kosten stehen. */
  messdienst_beleg_id: string;
  /** Der Betrag der Spalte „Gesamt“ der Hausgeldzeile, fuer die ganze Gemeinschaft. */
  hausgeld_gesamt_cent: number;
  /** Was der Messdienst dafuer nennt: der eine Posten oder die Summe der Posten. Gleich `hausgeld_gesamt_cent`. */
  messdienst_cent: number;
  /** Die Posten der Verbrauchserfassung, die verglichen wurden, mit der Bezeichnung vom Blatt. */
  posten: Array<{ bezeichnung: string; cent: number }>;
  /** Die Kennung im Katalog der Meldungen (lib/meldungen.ts, ADR 0334). */
  kennung: 'nicht_umlegen_wie_messdienst';
  /** Die Werte des Satzes, in Euro geschrieben. */
  werte: { betrag: string; posten: string | null };
  /** Der Satz aus dem Katalog. */
  satz: string;
};

/** Ein Entwurf, der nicht die erwartete Form hat. Alle Maengel auf einmal. */
export type EntwurfAbgewiesen = Fehler & {
  code: 'rumpf_ungueltig';
  maengel: string[];
};

// --- Feldabgleich ------------------------------------------------------------

/**
 * Was aus einem gelesenen Feld bei der Uebernahme geworden ist. ADR 0173.
 *
 * Eine Zeile je Feld und Uebernahme, auch fuer Felder, die stehen blieben:
 * ein bestaetigter Wert ist ein Messpunkt dafuer, dass das Modell mit dieser
 * Sicherheit recht hatte. Die drei Werte stehen als Text in der Form des
 * Vorschlags -- Betraege in Cent, Flaechen in Hundertstel, Daten als
 * JJJJ-MM-TT.
 */
export type Feldabgleichzeile = {
  id: string;
  /** Die Lesung, gegen die verglichen wurde. Null, wenn sie nicht mehr da ist. */
  extraktion_id: string | null;
  /** Welcher Fragebogen gelesen hat: mietvertrag, eigene_abrechnung, rechnung. */
  bogen: string;
  /** Der Name des Feldes, wie der Vermieter es gesehen hat: `kaltmiete_cent`. */
  feld: string;
  /** Was das Modell gelesen hat. Null: nichts. */
  gelesen: string | null;
  /**
   * Was dem Vermieter vorgelegt wurde. Heute gleich `gelesen` -- die Spalte
   * steht fuer den Tag, an dem ein schwach gelesener Wert zurueckgehalten
   * wird.
   */
  vorgeschlagen: string | null;
  /** Was der Vermieter uebernommen hat. Null: leer gelassen. */
  eingegeben: string | null;
  /** Gemessen an `vorgeschlagen`. */
  ausgang: 'bestaetigt' | 'korrigiert' | 'ergaenzt' | 'geleert';
  /** Die kleinste Wortsicherheit des Feldes, 0 bis 1. Null: keine Aussage. */
  sicherheit: number | null;
  /** Ob der woertliche Ausschnitt auf dem Blatt wiedergefunden wurde. */
  verankert: boolean;
  /** Wo der Wert auf dem Blatt steht, oder null. */
  fundstelle: Fundstelle | null;
  /** JJJJ-MM-TTThh:mm:ss.sssZ. */
  erstellt_am: string;
  /**
   * Ob ein Mensch die Werte gesehen hat, als die Zeile entstand. Falsch nach
   * einer automatischen Uebernahme; die Bestaetigung schreibt danach einen
   * zweiten Abgleich mit wahr. Migration 0064, ADR 0206.
   *
   * Freiwillig, damit der Nachbau der Oberflaeche nicht nachziehen muss; der
   * Server schickt es immer.
   */
  angesehen?: boolean;
};

/** Antwort auf `belegFundstellen(id)`: je Feld die Stelle auf dem Blatt. Issue #360. */
export type Belegfundstellen = {
  ok: true;
  /** Der Kopf des Dokuments, auch wenn nach einer Folgeseite gefragt wurde. */
  beleg_id: string;
  /** Schluessel wie in der Feldtabelle des Fragebogens: `lieferant`, `position.1.betrag`, seit Issue #793 `position.1.zeitraum`. */
  fundstellen: Record<string, Fundstelle>;
};

/** Antwort auf `feldabgleich(id)`: die Abgleiche des Dokuments, aelteste zuerst. */
export type Feldabgleich = {
  ok: true;
  /** Der Kopf des Dokuments, auch wenn nach einer Folgeseite gefragt wurde. */
  beleg_id: string;
  zeilen: Feldabgleichzeile[];
};

/**
 * Das Rechenergebnis, so wie der Kern es herausgibt.
 *
 * Weitergereicht aus `lib/abrechnung/abrechnung.ts` und nicht abgeschrieben.
 * Die Oberflaeche fuehrte es bis zum 2026-09-21 von Hand nach, mit dem Vermerk
 * "wer hier umbenennt, muss am Verbindungstag abbilden" — und ADR 0148 hat der
 * Ergebniszeile zwei Felder gegeben, die drueben gefehlt haetten. Genau der
 * Fall, den Issue #112 beschreibt.
 *
 * `lib/abrechnung/` darf die Oberflaeche nicht importieren (ADR 0045); der
 * Rechenkern wird ueber `lib/rechnen.ts` erreicht. Ein `export type`
 * verschwindet beim Uebersetzen restlos, im Browser landet dadurch nichts.
 */
export type {
  ErgebnisMietverhaeltnis, ErgebniszeileMietverhaeltnis,
} from './abrechnung/abrechnung.ts';

// --- Abrechnung --------------------------------------------------------------

/**
 * Die Daten der Warnung, wenn eine Kostenzeile verteilt wird, deren Kostenart
 * nie umlagefaehig ist. ADR 0316, Punkt 2 (#796): der Ausweg „trotzdem
 * verteilen“ aus ADR 0288 bleibt, aber er wird gewarnt. Den Satz schreibt die
 * Oberflaeche.
 *
 * - `nie_umlagefaehig`: die Kostenart steht im Katalog auf `nein`. An
 *   `nicht_umlagefaehig_verteilt` und an `umlageBestaetigen` ist das heute
 *   immer wahr, denn beide gibt es nur bei einer solchen Kostenart. Es steht
 *   trotzdem da, damit die Warnung nicht aus der Art des Hindernisses
 *   geschlossen werden muss.
 * - `rechtsgrundlage`: die Angabe aus dem Katalog, null, wo er keine hat.
 *   `pruefstatus` ist die Herkunft der Aussage nach der Skala aus ADR 0105
 *   (`belegt`: im Wortlaut gelesen; `sekundaer`: nur aus einer Fachquelle;
 *   `ungeprueft`: nicht einmal das), so wie `docs/fachwissen/umlage.md` sie
 *   fuer die nie umlagefaehigen Kostenarten fuehrt. `geprueft` sagt, ob sie
 *   anwaltlich geprueft ist, und ist immer false: das ist keine Zeile des
 *   Katalogs (Migration 0002).
 */
export type Umlagewarnung = {
  nie_umlagefaehig: boolean;
  rechtsgrundlage: {
    text: string;
    pruefstatus: 'belegt' | 'sekundaer' | 'ungeprueft';
    geprueft: false;
  } | null;
};

/**
 * Was ein Mietverhaeltnis zur Umlage vereinbart, und die Antworten des
 * Vermieters (ADR 0433). Die Antwort auf `umlageBeantworten` und
 * `umlagevereinbarungSetzen`.
 *
 * - `umlagevereinbarung`: `pauschal`, `einzeln`, `keine` oder null fuer
 *   unbekannt.
 * - `kostenarten`: bei `quelle: 'vertrag'` die Einzelliste aus dem
 *   Mietvertrag mit dem Wortlaut vom Blatt, bei `quelle: 'vermieter'` eine
 *   Antwort mit Zeitpunkt. Nach Code geordnet.
 */
export type Umlagestand = {
  ok: true;
  mietverhaeltnis_id: string;
  umlagevereinbarung: 'pauschal' | 'einzeln' | 'keine' | null;
  kostenarten: {
    kostenart_code: string;
    quelle: 'vertrag' | 'vermieter';
    umlegen: boolean;
    wortlaut: string | null;
    beantwortet_am: string | null;
  }[];
};

/**
 * Die Antwort auf `PUT /api/mietverhaeltnisse/[id]/therme-wartung` (ADR 0487,
 * Punkt 2): was jetzt am Mietverhaeltnis steht. `an_zentralheizung` ist die
 * Angabe seiner Einheit; nur bei `false` geht die Antwort in die Abrechnung.
 */
export type Thermewartungsstand = {
  ok: true;
  mietverhaeltnis_id: string;
  einheit_id: string;
  an_zentralheizung: boolean;
  wartung_eigene_therme: 'mieter_selbst' | 'vermieter_legt_um' | null;
};

/** Ein Grund, aus dem serverseitig nicht gerechnet werden kann. */
export type Serverhindernis =
  | { art: 'objekt_fehlt' }
  | { art: 'keine_wohnung' }
  | { art: 'kein_mietverhaeltnis' }
  /**
   * Fuer dieses Mietverhaeltnis ist keine Vorauszahlung eingetragen. Ein
   * Eintrag je Mietverhaeltnis; als eine Frage mit Liste zusaetzlich im
   * Buendel `vorauszahlungen_fehlen` (ADR 0374), beantwortet ueber
   * `POST /api/objekte/[id]/vorauszahlungen/[jahr]`. Seit dem Nachtrag zu
   * ADR 0374 je Zeitraum: es steht, wenn am ersten Tag des Mietverhaeltnisses
   * im Zeitraum keine Stufe gilt, auch wenn spaeter eine beginnt.
   */
  | { art: 'keine_vorauszahlung'; mietverhaeltnis: string }
  /**
   * Fuer dieses Mietverhaeltnis ist nicht angegeben, was als Vorauszahlung
   * geleistet wurde. Abgezogen wird seit ADR 0303 die geleistete und nicht
   * die vereinbarte; ohne Angabe wird nicht gerechnet. Behoben im Schritt
   * Kosten: "vollstaendig gezahlt" oder der eingegangene Betrag
   * (`PUT /api/objekte/[id]/zahlungen/[jahr]`, `vollstaendig` oder `ist_cent`).
   */
  | { art: 'vorauszahlung_geleistet_offen'; mietverhaeltnis: string }
  /**
   * Es wird nach Personen verteilt, und fuer einen Tag der Mietzeit im
   * Zeitraum fehlt die Personenzahl. Geschaetzt wird nicht (ADR 0288, Issue
   * #666): bis zum 2026-10-05 setzte der Rechenkern fuer diese Tage den
   * Hausdurchschnitt ein, und der Mieter zahlte ihn.
   *
   * `ab` ist der erste Tag ohne Angabe: der Beginn des Zeitraums, oder der
   * Mietbeginn, wenn er spaeter liegt, oder der Tag nach der letzten Angabe.
   * `folgende_personen_hundertstel` ist die Zahl, die ab der naechsten
   * eingetragenen Angabe gilt, oder null, wenn keine folgt. Beantwortet ueber
   * `POST /api/mietverhaeltnisse/[id]/personenzahl` mit `ab` und einer Zahl;
   * „gilt seit ab“ schickt `folgende_personen_hundertstel` mit.
   */
  | {
    art: 'keine_personenzahl'; mietverhaeltnis: string; ab: string; folgende_personen_hundertstel: number | null;
    /**
     * Der Vorschlag fuer die Antwort, seit ADR 0338: aus der juengsten eigenen
     * Abrechnung, einer eingetragenen Zahl, dem Vertrag oder der Zahl der
     * Mieter, in dieser Reihenfolge. Null ohne Vorschlag; fehlt in aelteren
     * Staenden.
     */
    vorschlag?: Personenvorschlag | null;
  }
  /**
   * Es wird nach Personen verteilt, und fuer diese Mietverhaeltnisse hat
   * niemand die Personenzahl fuer den Zeitraum bestaetigt (ADR 0338, Punkt 3,
   * Issue #915). Ein Hindernis fuer alle, gefragt als eine Liste: „alle
   * stimmen noch“, oder je Mietverhaeltnis eine Zahl mit dem Tag, ab dem sie
   * gilt. Tage ohne jede Zahl stehen weiter in `keine_personenzahl`.
   * Beantwortet ueber `POST /api/objekte/[id]/personenzahlen-bestaetigen`.
   */
  | {
    art: 'personenzahl_bestaetigen';
    zeitraum: { von: string; bis: string };
    mietverhaeltnisse: { mietverhaeltnis: string; vorschlag: Personenvorschlag | null }[];
  }
  /**
   * Das Ende dieses Mietverhaeltnisses ist vorlaeufig: der Auszugstag eines
   * Vormieters ist unbekannt, und seine Mietzeit beruehrt den Zeitraum. Die
   * Abrechnung braucht den Tag (ADR 0336, Punkt 5, Issue #913).
   *
   * `ende_spaetestens` ist das vorlaeufige Ende, der Tag vor dem Einzug des
   * Nachfolgers oder der Tag der Uebernahme. `einzug_nachfolger` ist der Einzug
   * des Nachfolgers, nur als Hinweis und **nie zum Vorbelegen**: zwischen
   * Auszug und Einzug kann die Wohnung leer gestanden haben. Null ohne
   * bekannten Nachfolger. Beantwortet ueber
   * `PUT /api/mietverhaeltnisse/[id]/auszug` mit `{ auszug }`.
   */
  | { art: 'auszug_vorlaeufig'; mietverhaeltnis: string; ende_spaetestens: string; einzug_nachfolger: string | null }
  | { art: 'keine_rechnung' }
  /**
   * Das Abrechnungsprinzip des Hauses ist „noch offen“ (ADR 0353, Issue
   * #1044): ein Haus aus einem Vertrag hat keines, bis der Vermieter waehlt.
   * Ohne Prinzip steht nicht fest, welche Rechnungen in das Jahr gehoeren;
   * gerechnet wird nicht, und `keine_rechnung` steht dann nicht daneben.
   * Gefragt wird ohne Vorwahl. Beantwortet ueber
   * `PUT /api/objekte/[id]/abrechnungsprinzip` mit `{ abrechnungsprinzip }`.
   */
  | { art: 'abrechnungsprinzip_offen' }
  /**
   * Im Zeitraum liegt ein Kostenbeleg, der nicht als geprueft bestaetigt ist.
   *
   * **Seit ADR 0315 (2026-10-07) erzeugt der Server dieses Hindernis nicht
   * mehr.** Ein zu pruefender Beleg haelt die Abrechnung nicht an; er steht
   * im Hinweis `belege_ungeprueft` unter `hinweise_abrechnung`. Die Art
   * bleibt im Typ, damit die Oberflaeche, die sie noch behandelt, nicht
   * bricht. Bis dahin ADR 0122 und 0295.
   */
  | { art: 'beleg_ungeprueft'; beleg: string; lieferant: string | null }
  /**
   * Beim Abflussprinzip ist von einem bestaetigten Kostenbeleg nicht bekannt,
   * in welchem Jahr er bezahlt wurde: kein Zahlungsdatum, kein Zahlungsjahr,
   * kein Rechnungsdatum. Er kann in dieses Jahr gehoeren, also wird nicht
   * gerechnet. Ein Eintrag je Beleg; "2 Rechnungen ohne Zahlungsangabe" zaehlt
   * die Oberflaeche. Behoben ueber `POST /api/belege/[id]/zahlung`.
   * ADR 0253, Punkt 3, nach dem Muster von `beleg_ungeprueft`. Als eine
   * Frage mit Liste zusaetzlich im Buendel `zahlungsmonate_fehlen` (ADR 0374),
   * alle Antworten in einer Anfrage ueber `POST /api/objekte/[id]/zahlungsmonate`.
   */
  | { art: 'zahlungsangabe_fehlt'; beleg: string; lieferant: string | null }
  /**
   * Zu einer Abschlagsrechnung oder Mahnung fehlt die Rechnung, zu der sie
   * gehoert. Sie selbst zaehlt nie (ADR 0296); fehlt die Rechnung, ist die
   * Abrechnung unvollstaendig. Der Ausweg: die Rechnung hochladen und
   * bestaetigen, oder die Art des Belegs auf Rechnung stellen, wenn er die
   * Kosten selbst traegt -- bei einer Mahnung ohne Mahnkosten.
   */
  | { art: 'rechnung_fehlt'; beleg: string; lieferant: string | null; belegart: 'abschlagsrechnung' | 'mahnung' }
  /**
   * Eine Kostenzeile wird nach Wohnflaeche verteilt, und mindestens eine
   * Wohnung hat keine.
   *
   * `einheiten` nennt sie. Ohne diese Pruefung verteilt `verteile()` bei lauter
   * Nullen **nichts** — jede Wohnung bekaeme null Euro, der ganze Betrag
   * bliebe als Rest liegen, und niemand saehe es. Siehe ADR 0090.
   *
   * Seit ADR 0356 traegt es je Wohnung, deren eigene Abrechnung eine Flaeche
   * nennt, den Vorschlag (`vorschlaege`, hoechstens einer je Wohnung): Flaeche
   * in Hundertsteln, die Abrechnung als Herkunft, und warum er nicht still
   * eingetragen ist (`bedenken`). Uebernommen wird er ueber
   * `POST /api/einheiten/[id]/wohnflaeche` mit `{ beleg_id }`. Freiwillig,
   * weil aeltere Befunde ihn nicht tragen; der Server schickt ihn immer.
   */
  | { art: 'keine_wohnflaeche'; einheiten: string[]; vorschlaege?: import('./wohnflaeche.ts').Flaechenvorschlag[] }
  /**
   * In den Zeitraum faellt ein Mietverhaeltnis, dessen Vertrag die Software
   * ohne Pruefbildschirm uebernommen hat und das noch kein Mensch bestaetigt
   * hat. Ein falsch gelesener Mietbeginn verschoebe jede Zeitanteilsrechnung,
   * ohne dass es jemand saehe. `beleg` ist der Vertrag, bestaetigt wird er
   * ueber `uebernahmeBestaetigen` oder am Abschluss der Einrichtung.
   * ADR 0206, Punkt 7. Seit ADR 0329 nur noch fuer Vertraege aus der Zeit
   * davor: ein ohne Blick uebernommener Vertrag ist jetzt sofort geprueft.
   */
  | { art: 'mietverhaeltnis_ungeprueft'; mietverhaeltnis: string; beleg: string }
  /**
   * Eine Kostenzeile wird nach Miteigentumsanteilen verteilt, und mindestens
   * eine Einheit hat keinen oder einen Anteil von null.
   *
   * `einheiten` nennt sie. Ohne diese Pruefung truegen die uebrigen Einheiten
   * den fehlenden Anteil still mit, oder bei lauter Nullen bliebe der ganze
   * Betrag beim Vermieter. Issue #482, Gegenstueck zu `keine_wohnflaeche`.
   */
  | { art: 'keine_miteigentumsanteile'; einheiten: string[] }
  /**
   * Eine Kostenzeile im Zeitraum hat keinen Verteilerschluessel. Seit
   * ADR 0254 ist das an einer bestaetigten Rechnung zulaessig; festgelegt wird
   * er in der Durchsicht der Abrechnung, ueber `PATCH
   * /api/kostenpositionen/[id]`. Ein Eintrag je Zeile. Je Kostenart
   * zusaetzlich im Buendel `schluessel_je_kostenart` (ADR 0374); eine Antwort
   * fuer alle Zeilen der Kostenart ueber
   * `POST /api/objekte/[id]/schluessel-je-kostenart`.
   */
  | { art: 'kein_schluessel'; position: string; beleg: string; lieferant: string | null; kostenart_code: string }
  /**
   * Schluessel aus der alten Abrechnung, die in der Durchsicht noch nicht
   * bestaetigt sind. ADR 0254, Punkt 4.
   *
   * @deprecated Entsteht seit ADR 0368 nicht mehr: ein Schluessel gilt als
   * durchgesehen, sobald die Rechnung uebernommen ist. Bleibt im Typ, damit
   * eine Oberflaeche, die die Art noch kennt, nicht bricht.
   */
  | { art: 'schluessel_nicht_durchgesehen'; positionen: string[] }
  /**
   * Eine Kostenzeile im Zeitraum traegt `externe_abrechnung`, aber keine
   * Betraege je Einheit. Der Schluessel verteilte nichts, und die ganze Zeile
   * bliebe still beim Vermieter. Die Betraege kommen mit der
   * Messdienstabrechnung; sonst ist ein anderer Schluessel zu waehlen.
   * ADR 0254, Festlegung nach der Durchsicht (B1).
   */
  | { art: 'externe_ohne_betraege'; position: string; beleg: string; lieferant: string | null; kostenart_code: string }
  /**
   * Kostenzeilen im Zeitraum tragen `verbrauch`, und fuer Einheiten des
   * Hauses fehlt die abgelesene Wassermenge des Jahres. Ein Eintrag fuer die
   * ganze Abrechnung: die Mengen gelten je Haus und Jahr fuer alle Zeilen nach
   * Verbrauch, Wasser wie Abwasser. Eingetragen wird ueber `PUT
   * /api/objekte/[id]/verbrauchsmengen/[jahr]`; eine Wohnung ohne Verbrauch
   * traegt 0. ADR 0289, Punkt 7.
   *
   * Genannt ist auch eine Einheit, die je Nutzungszeitraum dasteht, wenn
   * eines ihrer Mietverhaeltnisse im Zeitraum von keinem dieser Zeitraeume
   * beruehrt wird: dieser Mieter truege sonst still nichts.
   */
  | { art: 'verbrauch_ohne_mengen'; positionen: string[]; einheiten: string[] }
  /**
   * Eine Vorauszahlung ist mit unbekanntem Stichtag eingetragen ("weiss ich
   * nicht" beim Uebernehmen, ADR 0236), und je nachdem, wann sie tatsaechlich
   * galt, rechnet dieser Zeitraum anders. Die Frage an den Vermieter: galt
   * die Vorauszahlung von `betriebskosten_cent` und `heizkosten_cent` in der
   * ganzen Zeit von `von` bis `bis` -- dem Teil des Zeitraums, in dem das
   * Mietverhaeltnis lief --, oder galt bis dahin noch die fruehere
   * (`frueher_...`, null, wenn es keine gibt)? Beantwortet ueber
   * `vorauszahlungStichtag` mit `stufe`; welche Antworten moeglich sind, sagt
   * `antworten`, und `ab` liegt zwischen `ab_von` und `ab_bis`.
   *
   * `fruehestens` und `spaetestens` sind die Spanne des Stichtags, wie sie
   * heute steht. Gerechnet wird erst nach der Antwort: der Rechenkern
   * bekommt keine Spanne (Regel 2).
   */
  | {
    art: 'vorauszahlung_stichtag_offen';
    mietverhaeltnis: string;
    stufe: string;
    betriebskosten_cent: number;
    heizkosten_cent: number;
    frueher_betriebskosten_cent: number | null;
    frueher_heizkosten_cent: number | null;
    fruehestens: string;
    spaetestens: string;
    von: string;
    bis: string;
    antworten: Stichtagsantwort['antwort'][];
    ab_von: string;
    ab_bis: string;
  }
  /**
   * Ein uebernommenes Schreiben nennt eine andere bisherige Vorauszahlung, als
   * das System fuer den Tag vor dem Stichtag kennt, und seit wann sie galt,
   * aendert diesen Zeitraum (ADR 0519, Issue #1718). Beispiel: das System
   * kennt 190 € aus dem Vertrag, das Schreiben vom 27.01.2025 nennt „bisher
   * 235 €“, der Zeitraum beginnt am 01.01.2025.
   *
   * `frage` ist der fertige Satz („Galt die Vorauszahlung von 235,00 € schon
   * vor dem 01.01.2025?“, Kennung `bisheriger_betrag_frage`). Die Antworten:
   * „Ja, davor“ nur, wenn `davor_moeglich`; sonst, oder bei „Nein“, ein Monat
   * aus `monate` (`monat` JJJJ-MM-01, `name` „Januar 2025“), vorgewaehlt
   * `vorausgewaehlt` (der Monat des Schreibens). Kein Monat liegt vor dem
   * Beginn des Zeitraums oder nach dem Monat des Schreibens. Gefragt wird nur,
   * wenn mindestens zwei Antworten fuer diesen Zeitraum verschieden rechnen
   * (Lasse, 2026-11-17); `monate` hat deshalb immer mindestens zwei Eintraege.
   * Liegt das Schreiben im ersten fraglichen Monat, kommt statt der Frage der
   * Hinweis `bisheriger_betrag_belegt`.
   *
   * `mietanpassung` ist die Anpassung aus dem Schreiben, `beleg_id` sein
   * Dokument. `laut_schreiben` und `laut_system` sind die beiden Betraege
   * (heute gespeichert, nicht beim Uebernehmen), `fruehestens` der erste
   * Monat, in dem der Betrag laut Schreiben gegolten haben kann, nur zur
   * Auskunft. Beantwortet ueber `bisherigerBetragBeantworten`
   * (`POST /api/objekte/[id]/abrechnung/[jahr]/bisheriger-betrag`) mit
   * `{ mietanpassung_id, antwort: 'davor' }` oder
   * `{ mietanpassung_id, antwort: 'ab', ab }`. Gefragt wird einmal: die
   * Antwort wird gemerkt.
   */
  | {
    art: 'bisheriger_betrag_offen';
    mietverhaeltnis: string;
    mietanpassung: string;
    beleg_id: string | null;
    frage: string;
    laut_schreiben: { betriebskosten_cent: number; heizkosten_cent: number };
    laut_system: { betriebskosten_cent: number; heizkosten_cent: number };
    schreiben_datum: string;
    stichtag: string;
    vor_dem: string;
    davor_moeglich: boolean;
    fruehestens: string;
    monate: { monat: string; name: string }[];
    vorausgewaehlt: string;
  }
  /**
   * Fuer eine Kostenart ist ein Vorwegabzug eingetragen, und keine ihrer
   * Zeilen im Zeitraum traegt ihn. Bis zum 2026-10-05 fiel er dann still weg,
   * und die Wohnungen zahlten den Anteil des Gewerbes mit (ADR 0288, Issue
   * #669).
   *
   * Einen Abzug tragen alle Schluessel ausser `externe_abrechnung`,
   * `direktzuordnung` und `nicht_umlagefaehig`. `schluessel` nennt die
   * Schluessel der Zeilen dieser Kostenart im Zeitraum; leer heisst, es gibt
   * im Zeitraum keine Zeile dieser Kostenart. Aufgeloest wird es, indem der
   * Abzug entfernt oder ein tragender Schluessel gewaehlt wird.
   */
  | { art: 'vorwegabzug_ohne_zeile'; kostenart_code: string; betrag_cent: number; schluessel: Umlageschluessel[] }
  /**
   * Eine Kostenzeile, deren Kostenart nach dem Katalog nie umlagefaehig ist
   * (`umlagefaehigkeit: 'nein'`, etwa Instandhaltung), steht auf einem
   * Schluessel, der an die Mieter verteilt. Fast immer ein Versehen (ADR 0288,
   * Issue #670). Aufgeloest wird es auf zwei Wegen: die Zeile auf
   * `nicht_umlagefaehig` stellen (`PATCH /api/kostenpositionen/[id]`), oder
   * ausdruecklich bestaetigen, dass sie trotzdem verteilt wird
   * (`POST /api/kostenpositionen/[id]/umlage-bestaetigen`). Ein Eintrag je
   * Zeile.
   *
   * Der zweite Weg bleibt bei jeder solchen Kostenart, wird aber gewarnt
   * (ADR 0316, Punkt 2): `nie_umlagefaehig` und `rechtsgrundlage` sind die
   * Daten der Warnung, siehe `Umlagewarnung`. Im Typ freiwillig, damit
   * bestehende Nachbauten nicht brechen; der Server setzt beide immer.
   */
  | {
    art: 'nicht_umlagefaehig_verteilt';
    position: string;
    beleg: string;
    lieferant: string | null;
    kostenart_code: string;
    schluessel: Umlageschluessel;
    nie_umlagefaehig?: Umlagewarnung['nie_umlagefaehig'];
    rechtsgrundlage?: Umlagewarnung['rechtsgrundlage'];
  }
  /**
   * Der Mietvertrag dieses Mietverhaeltnisses vereinbart Kostenarten nicht,
   * die im Zeitraum auf die Mieter verteilt werden (ADR 0433). Einmal je
   * Mietverhaeltnis, mit allen Kostenarten ohne Antwort. Nur bei
   * `vereinbarung` `einzeln` (der Vertrag zaehlt auf und nennt sie nicht)
   * oder `keine`. Heizung und Warmwasser und nie umlagefaehige Kostenarten
   * fragt es nicht.
   *
   * Beantwortet ueber `POST /api/mietverhaeltnisse/[id]/umlage`
   * (`umlageBeantworten`), je Kostenart „umlegen“ oder „nicht umlegen“. Bei
   * „nicht umlegen“ traegt der Vermieter den Anteil dieses Mieters. Die Art
   * selbst aendert `umlagevereinbarungSetzen`.
   */
  | {
    art: 'umlage_nicht_vereinbart';
    mietverhaeltnis: string;
    vereinbarung: 'einzeln' | 'keine';
    kostenart_codes: string[];
  }
  /**
   * Was der Rechenkern abweisen wuerde, als Satz. Seit ADR 0487 traegt es bei
   * einem Satz aus dem Katalog dessen Kennung und Werte, dazu, wovon die Rede
   * ist (alle freiwillig, die alten Saetze tragen sie nicht):
   *
   * - `therme_wartung_frage`: eine Rechnung fuer Wartung oder Schornsteinfeger
   *   ist einer Einheit ohne Anschluss an die Zentralheizung direkt
   *   zugeordnet, und das Mietverhaeltnis hat die Frage nicht beantwortet.
   *   `mietverhaeltnis_id` nennt es, `einheit_id` die Einheit; beantwortet ueber
   *   `PUT /api/mietverhaeltnisse/[id]/therme-wartung`.
   * - `heizkosten_verbunden_getrennt`: Heiz- und Warmwasserkosten in einem
   *   Betrag, und eine Einheit haengt nur an einem der beiden. `position_id`
   *   nennt die Kostenposition, `einheit_id` die Einheit.
   *
   * Die Kennungen heissen hier mit `_id`, weil die Oberflaeche `mietverhaeltnis`
   * und `position` an anderen Arten als Pflichtfeld liest.
   */
  | {
    art: 'rechenkern';
    meldung: string;
    kennung?: Meldungskennung;
    werte?: Meldungswerte;
    mietverhaeltnis_id?: string;
    einheit_id?: string;
    position_id?: string;
  };

/**
 * Dieselbe Frage der Abrechnung, einmal gestellt (ADR 0374, Issue #976).
 *
 * **Zusaetzlich zu den Hindernissen und nicht an ihrer Stelle.** Die
 * Hindernisse in `Pruefung.hindernisse` bleiben, wie sie sind, je Rechnung,
 * je Kostenzeile und je Mietverhaeltnis: an ihnen haengt, ob gerechnet wird,
 * und an ihrer Zahl, wie viele Punkte offen sind. Ein Buendel fasst die
 * Hindernisse einer Art zu einer Frage zusammen und nennt die Fälle als
 * Liste; wer es anzeigt, zeigt die Einzelpunkte dieser Art nicht noch einmal.
 * Es entsteht rein aus den Hindernissen (`buendeleHindernisse` in
 * lib/hindernisbuendel.ts), und es gibt eines je Art, beim Schluessel eines
 * je Kostenart. Auch bei einem einzigen Fall: ob ein Buendel mit einem Fall
 * als Einzelpunkt erscheint, entscheidet die Oberflaeche.
 *
 * Was schon vorher ein Punkt mit Liste war, kommt nicht als Buendel:
 * `keine_wohnflaeche`, `keine_miteigentumsanteile`, `verbrauch_ohne_mengen`
 * und `personenzahl_bestaetigen`. Ebenso die zu pruefenden Rechnungen, die
 * seit ADR 0315 ein Hinweis mit Liste sind (`belege_ungeprueft`).
 *
 *   zahlungsmonate_fehlen    aus `zahlungsangabe_fehlt`: beim Abflussprinzip
 *                            ist von diesen Rechnungen nicht bekannt, wann
 *                            sie bezahlt wurden. Eine Liste mit einem Feld je
 *                            Rechnung, gespeichert in einer Anfrage:
 *                            `POST /api/objekte/[id]/zahlungsmonate`.
 *   schluessel_je_kostenart  aus `kein_schluessel`, je Kostenart: diese
 *                            Kostenzeilen haben keinen Verteilerschluessel.
 *                            Eine Antwort gilt fuer alle Zeilen der Kostenart
 *                            im Zeitraum, die keinen haben:
 *                            `POST /api/objekte/[id]/schluessel-je-kostenart`.
 *   vorauszahlungen_fehlen   aus `keine_vorauszahlung`: fuer diese
 *                            Mietverhaeltnisse ist keine Vorauszahlung
 *                            eingetragen. Eine Liste mit einem Feld je
 *                            Mietverhaeltnis, gespeichert in einer Anfrage:
 *                            `POST /api/objekte/[id]/vorauszahlungen/[jahr]`.
 */
export type Hindernisbuendel =
  | {
    art: 'zahlungsmonate_fehlen';
    /** In der Reihenfolge der Hindernisse; nie leer. */
    belege: {
      beleg: string;
      lieferant: string | null;
      /** Der Rechnungsbetrag in Cent, wie er am Beleg steht; null, wenn keiner steht oder er nicht gelesen ist. */
      betrag_cent: number | null;
    }[];
    /**
     * Die Monate zur Wahl, je mit dem Abrechnungszeitraum, in den sie fallen
     * (wie `Zahlungsfrage.monate`). Fuer alle Rechnungen dieselben: keine
     * traegt ein Rechnungsdatum, sonst fehlte die Angabe nicht. Leer, wo der
     * Server sie nicht mitgibt (Startseite).
     */
    monate: Zahlungsmonat[];
  }
  | {
    art: 'schluessel_je_kostenart';
    /** Der Code der Kostenart. */
    kostenart_code: string;
    /** Die Kostenzeilen ohne Schluessel, in der Reihenfolge der Hindernisse; nie leer. */
    positionen: string[];
    /** Die Rechnungen dieser Zeilen, jede einmal. */
    belege: { beleg: string; lieferant: string | null }[];
    /**
     * Die Kostenart stellt die Rueckfrage zur Umlagefaehigkeit (ADR 0317):
     * der Schluessel ist zugleich die Antwort, „nicht umlagefähig“ oder
     * umlagefaehig nach diesem Schluessel. Ein Angebot aus dem Katalog gibt
     * es dann nicht (ADR 0368, Punkt 3).
     */
    rueckfrage: boolean;
    /**
     * Das Angebot des Katalogs fuer diese Kostenart, oder null: nach derselben
     * Regel wie an der Rechnung (`katalogangebot` ueber `schluesselvorlage`,
     * ADR 0368 Punkt 3, auch Frage 35). Nie vorbelegt; die Oberflaeche zeigt
     * es als Knopf, mit dem Satz „Wenn nichts anderes vereinbart ist: …“.
     * Waere es an den Rechnungen der Kostenart verschieden, ist es null.
     */
    katalog_vorschlag: Umlageschluessel | null;
  }
  | {
    art: 'vorauszahlungen_fehlen';
    /** In der Reihenfolge der Hindernisse; nie leer. */
    mietverhaeltnisse: string[];
  };

/**
 * Was einer Betriebskostenabrechnung je Objekt noch fehlt. ADR 0273,
 * Issue #624.
 *
 * Dieselben Hindernisse wie im Lauf der Abrechnung, fuer das Jahr, das als
 * naechstes faellig ist. Startseite und Abschluss zeigen sie, statt sie selbst
 * zu rechnen. Leer heisst: fuer dieses Objekt haelt die Abrechnung nichts an.
 */
export type OffenePunkteJeObjekt = {
  objekt_id: string;
  /** Das Jahr, in dem das Wirtschaftsjahr beginnt; beim Kalenderjahr das Jahr selbst. */
  jahr: number;
  zeitraum: { von: string; bis: string };
  /**
   * Das Wirtschaftsjahr laeuft noch. Dann stehen nur die Punkte da, die nicht
   * an Belegen haengen: die Rechnungen kommen erst noch.
   */
  laufend: boolean;
  hindernisse: Serverhindernis[];
};

export type OffenePunkte = { ok: true; objekte: OffenePunkteJeObjekt[] };
export type OffenePunkteAntwort = OffenePunkte | Fehler;

export type Gerechnet = {
  ok: true;
  zeitraum: Zeitraum;
  abrechnung: Abrechnung;
  /**
   * Bestaetigte Kostenzeilen, die nicht in die Abrechnung eingehen, mit
   * Grund. Leer ist der Normalfall. Freiwillig, weil die Oberflaeche den Typ
   * auch selbst baut; der Server schickt es immer. ADR 0259.
   */
  ausgelassen?: AusgelasseneZeile[];
  /**
   * Was gerechnet ist, aber nachzusehen ist, etwa Heizkosten, die doppelt
   * zaehlen koennen. Leer ist der Normalfall. Freiwillig wie darueber.
   * ADR 0259.
   */
  hinweise_abrechnung?: Abrechnungshinweis[];
  /**
   * Die Rechnungen, die ohne Karte uebernommen und noch ungeprueft sind und
   * deren Kostenzeilen in diesen Zeitraum fallen (ADR 0315, Punkt 2). Sie
   * werden mitgerechnet; mit der Freigabe dieser Abrechnung gelten sie als
   * geprueft (Punkt 3). Leer ist der Normalfall. Freiwillig wie darueber.
   */
  ungeprueft_uebernommen?: string[];
};

/**
 * Ein Beleg, der im Zeitraum liegt und noch zu pruefen ist: weder bestaetigt
 * noch ohne Karte uebernommen. Was ueber ihn bekannt ist, aus dem Kopf des
 * Belegs; null, wo nichts gelesen oder eingetragen ist. ADR 0315, Punkt 1.
 */
export type ZuPruefenderBeleg = {
  beleg_id: string;
  lieferant: string | null;
  rechnungsdatum: string | null;
  /** Der Rechnungsbetrag in Cent, wie er am Beleg steht. */
  betrag_cent: number | null;
  /**
   * Der Beleg haengt noch an keinem Haus (#1406). Dann gehoert er nicht
   * „vermutlich hierher“, sondern ist noch keinem Objekt zugeordnet, und er steht
   * im Hinweis jedes Hauses. Ein Haus bekommt er beim Bestaetigen. Fehlt das
   * Feld, haengt er an diesem Haus.
   */
  ohne_haus?: true;
};

/**
 * Ein Hinweis zur Abrechnung: gerechnet wird trotzdem, aber der Vermieter
 * soll nachsehen. Kein Hindernis, weil die Oberflaeche noch keinen Weg hat,
 * ihn aufzuloesen, und eine Sperre ohne Ausweg die Abrechnung blockierte.
 * ADR 0259, Durchsicht Befund N2.
 *
 *   heizkosten_teilweise_gedeckt  Messdienstzeilen derselben Art beruehren den
 *                                 Zeitraum der Heizkostenzeile einer
 *                                 Hausgeldabrechnung, decken ihn aber nicht.
 *                                 Die Zeile zaehlt, und der gedeckte Teil kann
 *                                 doppelt zaehlen.
 *   zahlung_nahe_zeitraumende     beim Abflussprinzip: das Rechnungsdatum liegt
 *                                 in den letzten 45 Tagen des Zeitraums (ab
 *                                 `ab`), und es fehlen ein genaues
 *                                 Zahlungsdatum und ein Monat der Zahlung (ein
 *                                 Grenzmonat zaehlt nicht). Zu pruefen, wann
 *                                 bezahlt wurde: eine Dezemberrechnung, die im
 *                                 Januar bezahlt ist, gehoert ins naechste
 *                                 Jahr. ADR 0355, Punkt 4.
 *   rechnung_in_anderem_jahr      beim Abflussprinzip: eine Rechnung ohne jede
 *                                 Zahlungsangabe faellt nach ihrem
 *                                 Rechnungsdatum in einen anderen
 *                                 Abrechnungszeitraum (`faellt_in`), aber eine
 *                                 ihrer Kostenzeilen beruehrt diesen. Zu
 *                                 pruefen, in welchem Monat sie bezahlt wurde.
 *                                 ADR 0355, Punkt 5.
 *   verteilung_zurueckgesetzt     eine uebernommene eigene Abrechnung gehoert
 *                                 jetzt zu einem anderen Haus, und die
 *                                 Verteilerschluessel, die aus ihr hier
 *                                 bestaetigt waren, sind weggefallen. Nur in
 *                                 der Pruefung (`ladePruefung`), bis eine
 *                                 Abrechnung dieses Hauses ueber den Entwurf
 *                                 hinaus ist oder jede genannte Kostenart
 *                                 wieder eine Praxis hat. ADR 0263, Punkt 5.
 *
 * `meldung` ist der Satz fuer den Vermieter, damit der Hinweis sichtbar ist,
 * bevor die Oberflaeche eigene Saetze dafuer hat; die Felder daneben sind
 * maschinenlesbar. Welche Felder es gibt, sagt `art`.
 */
export type Abrechnungshinweis =
  /**
   * Ob das Haus zu einer Eigentuemergemeinschaft gehoert, ist noch offen
   * (`objekt.ist_weg` null und keine Antwort festgehalten, ADR 0369, Punkt 6).
   * Eine Frage und keine Sperre: die Abrechnung
   * rechnet damit nichts (ADR 0337, Punkt 4, Issue #914). `beleg_id` ist eine
   * Hausgeldabrechnung des Hauses, der Vorschlag „ja“; null ohne Vorschlag.
   * Beantwortet ueber `PUT /api/objekte/[id]/eigentuemergemeinschaft` mit
   * `{ ist_weg: true | false }`. Der Satz in `meldung` ist ein Platzhalter.
   */
  | {
    art: 'eigentuemergemeinschaft_offen';
    meldung: string;
    beleg_id: string | null;
  }
  /**
   * Der Zeitraum laeuft noch, und fuer diese Mietverhaeltnisse ist nicht
   * angegeben, was an Vorauszahlungen gezahlt ist. Gerechnet ist mit dem
   * vereinbarten Betrag; gefragt wird erst nach dem Ende des Zeitraums, dann
   * als Hindernis `vorauszahlung_geleistet_offen` (ADR 0303, Folge vom
   * 2026-10-10, Issue #928). Ein Hinweis und keine Sperre, eine fuer alle.
   */
  | {
    art: 'vorauszahlung_angenommen';
    meldung: string;
    beleg_id: null;
    /** Die Mietverhaeltnisse ohne Angabe; nie leer. */
    mietverhaeltnisse: string[];
  }
  /**
   * Ein uebernommenes Schreiben nennt eine andere bisherige Vorauszahlung, und
   * der Zeitraum beginnt erst am oder nach seinem Datum, oder das Schreiben
   * liegt im ersten Monat, nach dem die Abrechnung fragen wuerde, sodass jede
   * Antwort dasselbe ergaebe (Lasse, 2026-11-17): ab dem Monat des Schreibens
   * (`ab`) ist mit dem Betrag laut Schreiben gerechnet, ohne Frage (ADR 0519,
   * Punkt 4). Die Stufe steht nur in der Rechnung, nicht am
   * Mietverhaeltnis. `beleg_id` ist das Schreiben. Kennung des Satzes
   * `bisheriger_betrag_belegt`.
   */
  | {
    art: 'bisheriger_betrag_belegt';
    meldung: string;
    beleg_id: string | null;
    mietverhaeltnis: string;
    ab: string;
    betriebskosten_cent: number;
    heizkosten_cent: number;
  }
  /**
   * Im Zeitraum liegen Belege, die noch zu pruefen sind. Gerechnet wird ohne
   * sie (ADR 0315, Punkt 1): kein Hindernis mehr, sondern eine Warnung, eine
   * fuer alle. Welche Belege es sind, bestimmen die Regeln aus ADR 0253,
   * 0260, 0290 und 0295, unveraendert (ADR 0315, Punkt 5).
   *
   * Ob die Oberflaeche je Beleg eine Wahl verlangt ("jetzt pruefen" oder
   * "ohne diese Rechnung abrechnen"), entscheidet sie; der Server rechnet
   * immer ohne diese Belege. Mit der Freigabe vermerkt das Protokoll ihre
   * Kennungen (Punkt 4).
   */
  | {
    art: 'belege_ungeprueft';
    meldung: string;
    /** Immer null: die Warnung gilt mehreren Belegen, sie stehen in `belege`. */
    beleg_id: null;
    /** In der Reihenfolge, in der sie hochgeladen wurden; nie leer. */
    belege: ZuPruefenderBeleg[];
  }
  /**
   * Fuer das Objekt liegt eine alte eigene Abrechnung, die weder bestaetigt
   * noch uebernommen ist, und es gibt weder eine bestaetigte Umlagepraxis
   * noch ein Vorjahr mit Kostenzeilen. Ohne sie werden die Schluessel nicht
   * mit dem Vorjahr verglichen. Ein Hinweis und keine Sperre (ADR 0304);
   * `beleg_id` ist das Blatt, das zu uebernehmen waere.
   */
  | {
    art: 'alte_abrechnung_nicht_uebernommen';
    meldung: string;
    beleg_id: string;
  }
  /**
   * Eine selbst abgelesene Wassermenge fuer die ganze Wohnung, in der im
   * Abrechnungsjahr der Mieter gewechselt hat. Ihr Anteil wird nach Tagen auf
   * die Mieter aufgeteilt; wurde beim Wechsel abgelesen, gehoert die Menge je
   * Nutzungszeitraum eingetragen. ADR 0289, Punkt 6.
   */
  | {
    art: 'verbrauch_nach_tagen';
    meldung: string;
    /** Immer null: die Mengen haengen am Haus, nicht an einer Rechnung. */
    beleg_id: null;
    einheit_id: string;
    menge_liter: number;
    /** Die Mietverhaeltnisse der Wohnung im Abrechnungszeitraum. */
    mietverhaeltnis_ids: string[];
  }
  /**
   * Die Summe der Wohnungen weicht um mehr als ein Fuenftel vom Hauptzaehler
   * ab. Verteilt wird trotzdem die ganze Rechnung im Verhaeltnis der
   * Wohnungen; ob die Differenz der Vermieter traegt, ist rechtlich nicht
   * geprueft. ADR 0289, Punkt 4.
   */
  | {
    art: 'hauptzaehler_abweichung';
    meldung: string;
    /** Immer null, wie bei `verbrauch_nach_tagen`. */
    beleg_id: null;
    hauptzaehler_liter: number;
    summe_liter: number;
  }
  /**
   * Ein Betrag des Messdienstes fuer die ganze Wohnung, in der im Zeitraum
   * seiner Abrechnung der Mieter gewechselt hat. Er wird nach Tagen geteilt;
   * weist der Messdienst je Mieter aus, gehoert er je Nutzungszeitraum
   * eingetragen (ADR 0291, Issue #668).
   */
  | {
    art: 'messdienst_nach_tagen';
    meldung: string;
    position_id: string;
    beleg_id: string;
    einheit_id: string;
    betrag_cent: number;
    /** Die Mietverhaeltnisse der Wohnung, die den Zeitraum beruehren. */
    mietverhaeltnis_ids: string[];
  }
  /**
   * Eine Kostenzeile steckt in einem Posten einer Messdienstabrechnung, die in
   * dieser Abrechnung zaehlt, und der Vermieter hat gesagt, sie doch umzulegen
   * (ADR 0372, Punkt 7). Sie ist mitgerechnet. Die Antwort laesst sich
   * zuruecknehmen: `DELETE /api/kostenpositionen/[position_id]/doch-umlegen`;
   * dann steht die Zeile wieder unter `ausgelassen`. `meldung` ist der
   * Platzhalter aus dem Katalog (`kennung`).
   */
  /**
   * Der Zweifelsfall (ADR 0376): fuer den Posten einer Messdienstabrechnung,
   * die in dieser Abrechnung zaehlt, kommt mehr als eine Kostenzeile in Frage
   * (`andere_kandidaten`), und der Vermieter hat noch keine gewaehlt. Keine
   * wird still ausgelassen; diese Zeile ist mitgerechnet. Der Knopf waehlt sie
   * als die, die nicht umgelegt wird:
   * `POST /api/kostenpositionen/[position_id]/nicht-umlegen`. Danach steht sie
   * unter `ausgelassen` (mit `gewaehlt_am`), und die anderen Kandidaten
   * verschwinden aus den Hinweisen. `meldung` ist der Platzhalter aus dem
   * Katalog.
   */
  | ImMessdienstGemeinsam & {
    art: 'im_messdienst_zweifel';
    meldung: string;
    kennung: 'im_messdienst_zweifel';
    werte: { kostenart: string | null; betrag: string; lieferant: string | null; summe: string | null };
  }
  | ImMessdienstGemeinsam & {
    art: 'im_messdienst_doch_umgelegt';
    meldung: string;
    doch_umlegen_am: string;
    kennung: 'im_messdienst_doch_umgelegt';
    werte: { kostenart: string | null; betrag: string; lieferant: string | null; summe: string | null };
  }
  | {
    art: 'heizkosten_teilweise_gedeckt';
    meldung: string;
    position_id: string;
    beleg_id: string;
    kostenart_code: string;
    betrag_cent: number;
    leistungszeitraum_von: string;
    leistungszeitraum_bis: string;
    messdienst_belege: string[];
    /** Summe der Messdienstzeilen derselben Art, die den Zeitraum beruehren. */
    messdienst_cent: number;
  }
  /**
   * Genannt wird jede solche Rechnung des Objekts, auch eine, die nach ihrem
   * angegebenen Jahr gar nicht in diesen Zeitraum faellt (`im_zeitraum`
   * falsch): genau diese Angabe ist zu pruefen.
   */
  | {
    art: 'zahlung_nahe_zeitraumende';
    meldung: string;
    beleg_id: string;
    lieferant: string | null;
    rechnungsdatum: string;
    /** Das angegebene Zahlungsjahr, oder null. */
    bezahlt_im_jahr: number | null;
    /** Ob die Rechnung nach der Regel in diesem Zeitraum gerechnet wird. */
    im_zeitraum: boolean;
    /** Der erste Tag des 45-Tage-Fensters. */
    ab: string;
  }
  /**
   * Eine bestaetigte Rechnung (oder eine ohne Karte uebernommene), die weder
   * Zahlungsdatum noch Monat noch Jahr der Zahlung traegt und deshalb nach
   * ihrem Rechnungsdatum in einen anderen Abrechnungszeitraum faellt, obwohl
   * eine ihrer Kostenzeilen mit ihrem Leistungszeitraum diesen beruehrt. Sie
   * ist in dieser Abrechnung nicht enthalten. Nicht bei Hausgeld- und
   * Messdienstabrechnungen. Haelt nichts an. Weg ist der Hinweis mit einem
   * Monat der Zahlung oder einem Zahlungsdatum, ueber
   * `POST /api/belege/[id]/zahlung`. Der Satz in `meldung` ist ein
   * Platzhalter. ADR 0355, Punkt 5.
   */
  | {
    art: 'rechnung_in_anderem_jahr';
    meldung: string;
    beleg_id: string;
    lieferant: string | null;
    rechnungsdatum: string;
    /** Der Rechnungsbetrag in Cent, wie er am Beleg steht; null, wenn keiner steht. */
    betrag_cent: number | null;
    /** Der Abrechnungszeitraum, in den die Rechnung nach ihrem Rechnungsdatum faellt. */
    faellt_in: { von: string; bis: string };
  }
  /**
   * Die Wohnflaeche einer oder mehrerer Einheiten weicht von der Flaeche ab,
   * die ihre juengste ganzjaehrige eigene Abrechnung nennt (ADR 0342,
   * Punkt 3; ADR 0385). Eine Frage und keine Sperre: gerechnet wird mit der
   * eingetragenen Flaeche, solange nicht geantwortet ist (ADR 0385, Punkt 4).
   * Je Einheit beide Zahlen mit Herkunft, als eine Liste (ADR 0374). Garagen
   * nie (ADR 0346). Eine Einheit mit gemerkter Antwort „behalten“ steht nicht
   * darin, solange beide Zahlen bleiben.
   *
   * Nur in der Pruefung (Schritt 1), und nur, wenn im Zeitraum eine Zeile nach
   * Wohnflaeche verteilt wird, dieselbe Bedingung wie `keine_wohnflaeche`.
   * Leerstehende Einheiten zaehlen mit. Verglichen wird in Zehnteln, der
   * Genauigkeit der Rechnung: 72,50 gegen 72,54 m² ist keine Abweichung.
   *
   * Beantwortet ueber `POST /api/objekte/[id]/flaechenabweichungen`
   * (`Flaechenabweichungsantworten`). `meldung` ist der Platzhalter aus dem
   * Katalog (`kennung`); `werte.anzahl` ist die Zahl der Einheiten.
   */
  /**
   * Fuer diese Mietverhaeltnisse ist ein Mietvertrag uebernommen, aber nicht
   * bekannt, was er zur Umlage vereinbart (ADR 0433, Punkt 6). Das System
   * prueft dort nicht, welche Kostenarten umgelegt werden duerfen. Haelt
   * nichts an. Weg: die Art ueber `umlagevereinbarungSetzen`. `meldung` ist
   * der Platzhalter aus dem Katalog (`kennung`).
   */
  | {
    art: 'umlagevereinbarung_unbekannt';
    meldung: string;
    kennung: 'umlagevereinbarung_unbekannt';
    werte: { anzahl: number };
    beleg_id: null;
    mietverhaeltnisse: string[];
  }
  | {
    art: 'wohnflaeche_weicht_ab';
    meldung: string;
    kennung: 'wohnflaeche_weicht_ab';
    werte: { anzahl: number };
    /** Immer null: die Abrechnungen stehen je Einheit in `einheiten`. */
    beleg_id: null;
    /** Nach der Bezeichnung; nie leer. */
    einheiten: import('./wohnflaeche.ts').Flaechenabweichungseinheit[];
  }
  /**
   * Je Wegfall ein Hinweis: eine Abrechnung, ein neues Haus, ein Zeitpunkt.
   * Genannt sind nur die Kostenarten, die noch keine Praxis wieder haben.
   */
  | {
    art: 'verteilung_zurueckgesetzt';
    meldung: string;
    /** Das Blatt, das umgezogen ist. Null, wenn es inzwischen entfernt wurde. */
    beleg_id: string | null;
    /** Das Haus, zu dem es jetzt gehoert. Null, wenn es inzwischen entfernt wurde. */
    neues_objekt_id: string | null;
    /** Die Kostenarten, deren Verteilung neu festzulegen ist. */
    kostenart_codes: string[];
    /** Wann die Praxis weggefallen ist. */
    weggefallen_am: string;
  }
  /**
   * Eine Rechnung der Zentralanlage, deren Kreis keine Einheit des Objekts
   * enthaelt (ADR 0487): niemand haengt an der Zentralheizung, und der Betrag
   * geht ganz an den Vermieter. Im Reihenhaus mit eigener Therme heisst das
   * meist, dass die Rechnung der Therme einer Einheit direkt zuzuordnen ist.
   * Ein Hinweis und keine Sperre.
   */
  | {
    art: 'zentralanlage_ohne_einheit';
    meldung: string;
    kennung: 'zentralanlage_ohne_einheit';
    werte: Meldungswerte;
    position_id: string;
    beleg_id: string;
    kostenart_code: string;
    betrag_cent: number;
  }
  /**
   * Die Einheit haengt nicht an der Zentralheizung, und eine Stufe der
   * Vorauszahlung im Zeitraum nennt Heizkosten ueber 0 € (ADR 0487, Punkt 3).
   * Nichts wird auf 0 gesetzt; die Vorauszahlung wird gutgeschrieben. Je
   * Mietverhaeltnis einer.
   */
  | {
    art: 'heizkosten_vorauszahlung_ohne_zentralheizung';
    meldung: string;
    kennung: 'heizkosten_vorauszahlung_ohne_zentralheizung';
    werte: Meldungswerte;
    beleg_id: null;
    mietverhaeltnis: string;
    einheit_id: string;
    heizkosten_cent: number;
  }
  /**
   * Mieter, die ihre Heizung selbst bezahlen, koennen einen Teil der
   * CO2-Kosten ihrer Rechnung zurueckverlangen (ADR 0487, Punkt 4). Einmal je
   * Abrechnung, mit den Mietverhaeltnissen der Einheiten ohne Anschluss an
   * die Zentralheizung. Nur ein Hinweis.
   */
  | {
    art: 'co2_selbstversorger';
    meldung: string;
    kennung: 'co2_selbstversorger';
    beleg_id: null;
    mietverhaeltnisse: string[];
  }
  /**
   * Eine Einheit bekommt nur das Warmwasser aus der Zentralanlage und traegt
   * Wartung oder Schornsteinfeger der Anlage voll mit (ADR 0487, Punkt 12):
   * womoeglich zu viel, weil die Kosten auch die Heizung betreffen. Je Einheit
   * einer, mit den Positionen. Nur ein Hinweis.
   */
  | {
    art: 'anlage_nur_warmwasser';
    meldung: string;
    kennung: 'anlage_nur_warmwasser';
    werte: Meldungswerte;
    beleg_id: null;
    einheit_id: string;
    position_ids: string[];
  };

/**
 * Eine bestaetigte Kostenzeile, die der Server nicht in die Abrechnung
 * nimmt, und warum. ADR 0259, Issue #587.
 *
 * Sie bleibt gespeichert und kommt zurueck, sobald der Grund wegfaellt. Kein
 * deutscher Satz, wie bei `Serverhindernis`: der Text gehoert der Oberflaeche.
 *
 *   heizkosten_beim_messdienst  die Heizkostenzeile einer Hausgeldabrechnung,
 *                               deren Kosten eine Messdienstabrechnung desselben
 *                               Objekts und Zeitraums schon traegt
 *   im_messdienst_enthalten     eine Kostenzeile einer Rechnung, die schon als
 *                               Posten in einer Messdienstabrechnung desselben
 *                               Hauses steht, die in dieser Abrechnung zaehlt:
 *                               gleiche Kostenart und auf den Cent derselbe
 *                               Betrag, allein oder in der Summe aller
 *                               Kostenzeilen dieser Kostenart (ADR 0372)
 *
 * Die Felder bis `messdienst_belege` hat jeder Grund; was danach kommt, sagt
 * `grund`.
 */
export type AusgelasseneZeile =
  | {
    grund: 'heizkosten_beim_messdienst';
    position_id: string;
    beleg_id: string;
    kostenart_code: string;
    betrag_cent: number;
    leistungszeitraum_von: string;
    leistungszeitraum_bis: string;
    /** Die Messdienstabrechnungen, die dieselben Kosten tragen. */
    messdienst_belege: string[];
  }
  /**
   * Am Hinweis steht ein Knopf, der die Zeile doch in die Abrechnung nimmt:
   * `POST /api/kostenpositionen/[position_id]/doch-umlegen`, ohne Rumpf. Danach
   * steht sie nicht mehr hier, sondern als Hinweis `im_messdienst_doch_umgelegt`
   * in `hinweise_abrechnung`. Satz und Knopf werden zusammen geschrieben: der
   * Knopf heisst nur dann „Doch umlegen“, wenn der Satz darueber dazu passt
   * (ADR 0372, Punkt 7). `satz` ist ein Platzhalter aus dem Katalog.
   */
  | ImMessdienstGemeinsam & {
    grund: 'im_messdienst_enthalten';
    leistungszeitraum_von: string;
    leistungszeitraum_bis: string;
    /** Die eine Messdienstabrechnung, als Liste wie bei ADR 0259. */
    messdienst_belege: string[];
    /**
     * Null: eindeutig erkannt, der Knopf ist „Doch umlegen“. Gesetzt: im
     * Zweifelsfall vom Vermieter gewaehlt (ADR 0376), mit dem Zeitpunkt; der
     * Knopf nimmt die Wahl zurueck,
     * `DELETE /api/kostenpositionen/[position_id]/nicht-umlegen`.
     */
    gewaehlt_am: string | null;
    kennung: 'im_messdienst_enthalten';
    werte: { kostenart: string | null; betrag: string; lieferant: string | null; summe: string | null };
    satz: string;
  };

/**
 * Was eine Kostenzeile, die im Messdienst steckt, an jeder Stelle traegt: in
 * der Abrechnung (`AusgelasseneZeile`, `Abrechnungshinweis`) und an der
 * Rechnung (`Beleg.im_messdienst`). ADR 0372.
 */
export type ImMessdienstGemeinsam = {
  position_id: string;
  /** Die Rechnung, an der die Kostenzeile steht. */
  beleg_id: string;
  kostenart_code: string;
  /** Der Betrag der Kostenzeile, wie gespeichert. */
  betrag_cent: number;
  /** Die Messdienstabrechnung, die dieselben Kosten traegt. */
  messdienst_beleg_id: string;
  /** Der Posten dort, wie gelesen: Bezeichnung vom Blatt und Betrag fuer die ganze Liegenschaft. */
  posten_bezeichnung: string;
  posten_cent: number;
  /** Ob erst die Summe aller Kostenzeilen dieser Kostenart den Posten ergibt. */
  ueber_summe: boolean;
  /**
   * Im Zweifelsfall (ADR 0376) die anderen Kostenzeilen, die fuer denselben
   * Posten in Frage kommen; im eindeutigen Fall leer.
   */
  andere_kandidaten: { position_id: string; beleg_id: string; betrag_cent: number }[];
};

/**
 * An einer Rechnung: eine ihrer Kostenzeilen steckt in einem Posten einer
 * Messdienstabrechnung und geht in die Abrechnung des Jahres `jahr` nicht ein,
 * oder doch, wenn der Vermieter es so gesagt hat (`doch_umlegen_am`). ADR
 * 0372, Punkt 6. Dieselbe Regel wie in der Abrechnung: `jahr` ist das Jahr von
 * `GET /api/objekte/[id]/abrechnung/[jahr]`, in dem die Zeile ausgelassen
 * wird.
 *
 * Ohne Antwort ist es der Hinweis mit dem Knopf „Doch umlegen“
 * (`POST /api/kostenpositionen/[position_id]/doch-umlegen`), mit Antwort der
 * Hinweis, der sich zuruecknehmen laesst (`DELETE` an derselben Adresse).
 * `satz` ist ein Platzhalter aus dem Katalog, je nach `kennung`.
 */
export type ImMessdienstAnDerRechnung = ImMessdienstGemeinsam & {
  jahr: number;
  doch_umlegen_am: string | null;
  /**
   * Im Zweifelsfall (ADR 0376): wann der Vermieter diese Zeile als die
   * gewaehlt hat, die nicht umgelegt wird. Ohne Wahl ist `kennung`
   * `im_messdienst_zweifel`, und der Knopf waehlt sie,
   * `POST /api/kostenpositionen/[position_id]/nicht-umlegen`; mit Wahl ist sie
   * `im_messdienst_enthalten`, und `DELETE` an derselben Adresse nimmt sie
   * zurueck.
   */
  nicht_umlegen_am: string | null;
  kennung: 'im_messdienst_enthalten' | 'im_messdienst_doch_umgelegt' | 'im_messdienst_zweifel';
  werte: { kostenart: string | null; betrag: string; lieferant: string | null; summe: string | null };
  satz: string;
};

/**
 * Die Antwort von `POST` und `DELETE` an
 * `/api/kostenpositionen/[id]/doch-umlegen` (ADR 0372, Punkt 7). Nach `POST`
 * steht der Zeitpunkt der Antwort da, nach `DELETE` null. Die Abrechnung
 * rechnet beim naechsten Laden mit der Antwort; ein festgehaltener Stand
 * aendert sich davon nicht.
 *
 * Absagen: `position_nicht_gefunden` (Kennung `gibt_es_nicht_mehr`) und beim
 * Setzen `zustand_unmoeglich` (Kennung `nicht_im_messdienst`), wenn die Zeile
 * in keinem Posten einer Messdienstabrechnung steckt, die in einem Jahr
 * zaehlt. Zuruecknehmen geht immer.
 */
export type DochUmlegen = {
  ok: true;
  id: string;
  beleg_id: string;
  doch_umlegen_am: string | null;
};

/**
 * Die Antwort von `POST` und `DELETE` an
 * `/api/kostenpositionen/[id]/nicht-umlegen` (ADR 0376): im Zweifelsfall die
 * eine Kostenzeile waehlen, die nicht umgelegt wird, und die Wahl
 * zuruecknehmen. `POST` leert dieselbe Wahl an den anderen Kandidaten
 * desselben Postens (eine Wahl je Posten) und eine Antwort „doch umlegen“ an
 * dieser Zeile. Nach `POST` steht der Zeitpunkt da, nach `DELETE` null.
 *
 * Absagen: `position_nicht_gefunden` (Kennung `gibt_es_nicht_mehr`) und beim
 * Setzen `zustand_unmoeglich` (Kennung `im_messdienst_ohne_wahl`), wenn fuer
 * diese Zeile nichts zu waehlen ist. Zuruecknehmen geht immer.
 */
export type NichtUmlegen = {
  ok: true;
  id: string;
  beleg_id: string;
  nicht_umlegen_am: string | null;
};

/**
 * Die Antwort von `GET /api/objekte/[id]/abrechnung/[jahr]`: das Ergebnis und
 * was ueber einen gespeicherten Stand zu wissen ist, **ohne zu schreiben**.
 * ADR 0231.
 *
 * Alles ueber `Gerechnet` hinaus ist dazugekommen und nichts weggefallen.
 */
export type Rechenansicht = Gerechnet & {
  /**
   * Der Abdruck des **frisch gerechneten** Ergebnisses. Jede Handlung, die
   * einen Stand festhaelt, schickt ihn mit -- an `objekt:jahr` oder an einem
   * Entwurf, denn beide rechnet der Server beim Handeln neu. Stimmt er dann
   * nicht mehr, kommt `stand_geaendert` zurueck, und nichts wird gesetzt.
   *
   * Fuer einen Stand, der kein Entwurf mehr ist, gilt stattdessen
   * `festgehalten.fingerabdruck`.
   */
  fingerabdruck: string;
  /**
   * Die Mietverhaeltnisse, deren Ergebnis abgehakt ist, aus einem
   * gespeicherten Stand **mit gleichem Ergebnis**. Gibt es keinen, leer.
   * Dieselbe Angabe wie `Festgehalten.freigegeben`, nur gelesen.
   */
  freigegeben: string[];
  /**
   * Es gibt einen gespeicherten Entwurf mit **anderem** Ergebnis. Seine Haken
   * und seine Einnahmenbestaetigung gelten nicht mehr: die naechste Handlung
   * ersetzt ihn (ADR 0205).
   */
  entwurf_abweichend: boolean;
  /**
   * Der gespeicherte Stand dieses Zeitraums, soweit es einen gibt, der nicht
   * ersetzt ist. `gleiches_ergebnis` sagt, ob er das Ergebnis oben traegt.
   *
   * `fingerabdruck` ist der Abdruck des **gespeicherten** Ergebnisses samt
   * seiner Fassung des Rechenkerns, nicht des frisch gerechneten oben. Er
   * gilt fuer eine Handlung an einem Stand, der kein Entwurf mehr ist
   * (`geprueft` nach `versendet` oder `ersetzt`, `versendet` nach
   * `ersetzt`), mit `abrechnung_id` als Kennung: ein solcher Stand aendert
   * sich nicht mehr, und der Server vergleicht mit dem, was gespeichert ist.
   * So bleibt er auch bedienbar, wenn sich seither Daten oder Rechenkern
   * geaendert haben. Bei gleichem Ergebnis sind beide Abdruecke gleich. Fuer
   * einen Entwurf und fuer `objekt:jahr` gilt er nicht: dort rechnet der
   * Server neu und vergleicht mit dem Abdruck oben. Seit der Durchsicht von
   * #509, 2026-09-30.
   */
  festgehalten: {
    abrechnung_id: string;
    status: Freigabe;
    gleiches_ergebnis: boolean;
    fingerabdruck: string;
  } | null;
};

/**
 * Nicht gerechnet, und warum.
 *
 * Nie ein halbes Ergebnis: entweder alle Zahlen oder alle Gruende. Dieselbe
 * Zusage macht `rechne()` in `lib/rechnen.ts` fuer die Browserseite.
 */
export type NichtGerechnet = Fehler & {
  code: 'nicht_rechenbar';
  gruende: Serverhindernis[];
  /**
   * Was ausgelassen wuerde, auch wenn nicht gerechnet wird: die Pruefung
   * zeigt es vor dem Rechnen. Wie an `Gerechnet`. ADR 0259.
   */
  ausgelassen?: AusgelasseneZeile[];
  /** Wie an `Gerechnet`. ADR 0259. */
  hinweise_abrechnung?: Abrechnungshinweis[];
  /** Wie an `Gerechnet`. ADR 0315. */
  ungeprueft_uebernommen?: string[];
};

/** Der Weg aus ADR 0002 und Regel 8. */
export type Freigabe = 'entwurf' | 'geprueft' | 'versendet' | 'ersetzt';

export type Festgehalten = {
  ok: true;
  abrechnung_id: string;
  /** Nach dem Festhalten immer `entwurf`, nach der Freigabe der neue Zustand. */
  status: Freigabe;
  positionen: number;
  /**
   * Die Mietverhaeltnisse, deren Ergebnis in diesem Stand abgehakt ist
   * (`abrechnung_position.freigegeben_am`). Nach einem neu angelegten Entwurf
   * leer. → ADR 0205
   */
  freigegeben: string[];
  /**
   * Ob ein vorhandener Entwurf mit gleichem Ergebnis stehen geblieben ist,
   * statt ersetzt zu werden. Falsch heisst: neu angelegt, und etwaige Haken
   * sind weggefallen. → ADR 0205
   */
  beibehalten: boolean;
  /**
   * Nur beim Uebergang von `entwurf` nach `geprueft` (ADR 0315): die ohne
   * Karte uebernommenen Rechnungen, die diese Freigabe als geprueft vermerkt
   * hat (Punkt 3), und die Belege, die dabei noch zu pruefen waren und ohne
   * die abgerechnet ist (Punkt 4). Beide auch im Protokoll.
   */
  rechnungen_geprueft?: string[];
  ohne_belege?: string[];
};

// --- Profil ------------------------------------------------------------------
//
// Wer die Abrechnung verschickt. Spalten seit Migration 0017.

export type Rechtsform = 'privatperson' | 'gesellschaft';

/**
 * Die Formen, die einem selbstverwaltenden Kleinvermieter begegnen.
 *
 * Wortgleich mit dem Enum `gesellschaftsform` aus Migration 0017; die Zusage
 * darunter haelt beide zusammen.
 */
export type Gesellschaftsform =
  | 'gbr' | 'egbr' | 'erbengemeinschaft'
  | 'gmbh' | 'gmbh_co_kg' | 'ug' | 'ag'
  | 'weg' | 'sonstige';

/**
 * Formkaufleute. Fuer sie wird `profil.ist_unternehmer` gesetzt.
 *
 * Eine WEG und eine wohnwirtschaftlich vermietende GbR gehoeren nicht dazu:
 * die Vermietung von Wohnraum ist nach § 4 Nr. 12a UStG umsatzsteuerfrei.
 * Anwaltlich ungeprueft, wie alle Paragraphenverweise im Projekt.
 */
export const FORMKAUFLEUTE: readonly Gesellschaftsform[] = ['gmbh', 'gmbh_co_kg', 'ug', 'ag'];

export type RechtsformWieImSchema =
  Sicher<Gleich<Rechtsform, Datenbank['public']['Enums']['rechtsform']>>;
export type GesellschaftsformWieImSchema =
  Sicher<Gleich<Gesellschaftsform, Datenbank['public']['Enums']['gesellschaftsform']>>;

export type Gesellschaft = {
  /** Der Name, unter dem die Abrechnung hinausgeht. */
  name: string;
  form: Gesellschaftsform;
  /** null bei Formen ohne Registereintrag. Ausdruecklich null, nicht leer. */
  registernummer: string | null;
};

export type Anschrift = {
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
};

/**
 * Wohin der Mieter eine Nachzahlung ueberweist. Steht auf jedem Dokument an
 * ihn. → ADR 0243, Migration 0071
 *
 * Als Standard im Profil, abweichend je Haus. Die IBAN ist vollstaendig, ohne
 * Leerzeichen und gross geschrieben; ihre Pruefziffer prueft der Server
 * (`lib/iban.ts`), anders als die eines Mieters (ADR 0142).
 */
export type Zahlungskonto = {
  iban: string;
  /** Auf wen das Konto laeuft. null: der Absender selbst (`anzeigename`). */
  kontoinhaber: string | null;
};

/**
 * Das Zahlungskonto, das fuer ein Haus gilt, und woher es kommt: vom Haus,
 * wenn es ein eigenes hat, sonst vom Profil. → ADR 0243
 */
export type GeltendesZahlungskonto = Zahlungskonto & {
  herkunft: 'objekt' | 'profil';
  /** Der Name, der als Kontoinhaber gedruckt wird -- nie leer. */
  inhaber_gedruckt: string;
};

export type Profil = {
  id: string;
  /** Abgeleitet: Gesellschaftsname, sonst Vor- und Nachname. */
  anzeigename: string;
  /** Abgeleitet: wahr allein fuer Formkaufleute. */
  ist_unternehmer: boolean;
  vorname: string;
  nachname: string;
  telefon: string | null;
  email_weitere: string | null;
  rechtsform: Rechtsform;
  /** null, solange die Rechtsform `privatperson` ist. */
  gesellschaft: Gesellschaft | null;
  rechnungsadresse: Anschrift;
  /**
   * Das Standardkonto fuer die Dokumente an den Mieter. null: keines
   * hinterlegt. Geschrieben ueber `PUT /api/profil/zahlungskonto`, nicht mit
   * dem Profil: wer das Profilformular speichert, soll die IBAN nicht
   * versehentlich leeren, weil sein Formular sie nicht kennt. → ADR 0243
   */
  zahlungskonto: Zahlungskonto | null;
  /**
   * Das Standardkonto laeuft auf einen anderen Namen als den Absender
   * (`kontoinhaberAbweichung` in lib/ausgang/angaben.ts, dieselbe Regel wie im
   * Brief). Ein Hinweis, keine Sperre (#1196). Abgeleitet; null: gleich oder
   * kein Kontoinhaber eingetragen. Freiwillig fuer aeltere Antworten.
   */
  kontoinhaber_weicht_ab?: Kontoinhaberabweichung | null;
};

/** Absender und Kontoinhaber, wenn sie verschieden heissen (#1196). */
export type Kontoinhaberabweichung = { absender: string; kontoinhaber: string };

/**
 * Was die Oberflaeche schickt. Die abgeleiteten Felder nicht, und das
 * Zahlungskonto nicht -- das hat seinen eigenen Weg.
 */
export type ProfilEingang = Omit<Profil, 'id' | 'anzeigename' | 'ist_unternehmer' | 'zahlungskonto' | 'kontoinhaber_weicht_ab'>;

/**
 * Eine Fassung eines Dokuments an einen Mieter, wie die Oberflaeche sie sieht.
 * Die Datei selbst kommt ueber `GET /api/ausgang/[id]`. ADR 0246, Migration 0072.
 *
 * `fassung` ist null, solange es ein Entwurf ist: ein Entwurf ist noch kein
 * Dokument und hat keine Nummer.
 */
export type Ausgangsfassung = {
  id: string;
  art: 'betriebskostenabrechnung';
  mietverhaeltnis_id: string;
  zeitraum_von: string;
  zeitraum_bis: string;
  zustand: 'entwurf' | 'geprueft' | 'versendet' | 'ersetzt';
  fassung: number | null;
  /** SHA-256 der Datei. Die Freigabe gilt genau dieser. */
  pruefsumme: string;
  groesse_bytes: number;
  erstellt_am: string;
  freigegeben_am: string | null;
  versendet_am: string | null;
  versandweg: 'post' | 'email' | 'persoenlich' | null;
};

/** Die Wege, auf denen der Vermieter ein Dokument verschickt. ADR 0243/0246. */
export const VERSANDWEGE = ['post', 'email', 'persoenlich'] as const;
export type Versandweg = (typeof VERSANDWEGE)[number];

/**
 * Die Antwort auf das Erzeugen eines Entwurfs. `hinweise` sperren nichts
 * (Fristhinweis, ADR 0246). `offen_ob_versendet` nennt eine freigegebene
 * Fassung derselben Reihe, deren Versand nicht eingetragen ist: ob der Mieter
 * sie hat, weiss die Software nicht, und die Oberflaeche fragt einmal nach.
 */
export type Ausgangsentwurf = {
  ok: true;
  fassung: Ausgangsfassung;
  hinweise: string[];
  offen_ob_versendet: { fassung_id: string; fassung: number; datum: string } | null;
};

/**
 * Ein Mangel beim Erzeugen des Dokuments an einen Mieter, mit seiner Kennung.
 * ADR 0316, Punkt 1 (#796).
 *
 * `satz` ist derselbe Satz wie in `maengel`. Die Oberflaeche waehlt den Weg
 * nach `art`, nie am Wortlaut; die Kennungen daneben sagen, wohin er fuehrt.
 *
 * - `profil_fehlt`: es gibt kein Profil, also keinen Absender.
 * - `kein_zahlungskonto`: weder im Profil noch am Objekt `objekt` ein Konto
 *   fuer Zahlungen (ADR 0246). Kommt nur, wenn ein Profil da ist.
 * - `kein_mieter`: zum Mietverhaeltnis ist kein Mieter mit Namen erfasst.
 *   `mieter` sind die erfassten Mieter ohne Namen, oft leer.
 * - `anschrift_nach_auszug`: das Mietverhaeltnis endete am `ende`, vor dem
 *   Tag des Dokuments, und es fehlt, wohin die Abrechnung danach geht. Zwei
 *   Antworten loesen es: eine Anschrift oder die bisherige Anschrift der
 *   Wohnung (`anschriftNachAuszugSetzen`, ADR 0316, Punkt 3). `mieter` sind
 *   alle Mieter des Mietverhaeltnisses, Hauptmieter zuerst.
 * - `nicht_druckbar`: Zeichen, die das Dokument nicht drucken kann. Kommt
 *   allein, erst wenn alle anderen Angaben da sind.
 */
export type Ausgangsmangel =
  | { art: 'profil_fehlt'; satz: string }
  | { art: 'kein_zahlungskonto'; satz: string; objekt: string }
  | { art: 'kein_mieter'; satz: string; mietverhaeltnis: string; mieter: string[] }
  | { art: 'anschrift_nach_auszug'; satz: string; mietverhaeltnis: string; mieter: string[]; ende: string }
  | { art: 'nicht_druckbar'; satz: string; zeichen: string[] };

/**
 * Die Absage beim Erzeugen des Dokuments an einen Mieter. `maengel` bleibt,
 * wie es war, Satz fuer Satz; `maengel_mit_art` traegt dieselben Maengel in
 * derselben Reihenfolge mit Kennung. ADR 0316, Punkt 1.
 */
export type AusgangsmaengelGefunden = MaengelGefunden & {
  code: 'angaben_unvollstaendig';
  maengel_mit_art: Ausgangsmangel[];
};

/**
 * Die Antwort auf `anschriftNachAuszugSetzen`: wohin die Abrechnung nach dem
 * Auszug geht. Hoechstens eines von beiden steht: eine Anschrift, oder
 * `an_wohnungsanschrift`, die bisherige Anschrift der Wohnung. Keins von
 * beiden heisst: nicht beantwortet. ADR 0246, ADR 0316, Punkt 3.
 */
export type AnschriftNachAuszug = {
  ok: true;
  anschrift: string | null;
  an_wohnungsanschrift: boolean;
  /**
   * Wahr, wenn eine Anschrift oder die Wahl gespeichert ist, obwohl das
   * Mietverhaeltnis kein Ende hat. Sie wirkt dann erst, wenn ein Ende
   * eingetragen wird. Nicht abgelehnt, nur zum Warnen: die Mieter koennen
   * etwa einen zweiten Wohnsitz haben (Lasse, 2026-10-07, ADR 0316, Folgen).
   */
  ohne_ende: boolean;
};

/** Je Mietverhaeltnis der Entwurf, falls einer da ist, und die freigegebenen Fassungen, die neueste zuerst. */
export type Ausgangsreihe = {
  mietverhaeltnis_id: string;
  entwurf: Ausgangsfassung | null;
  fassungen: Ausgangsfassung[];
};

export type Ausgangsliste = { ok: true; zeitraum: { von: string; bis: string }; reihen: Ausgangsreihe[] };

/**
 * Was die Oberflaeche beim Eintragen des Versands schickt. Der Tag ist
 * Pflicht, der Weg freiwillig: null heisst ohne Weg (ADR 0494). Eine
 * leere Wahl kommt als null, nicht als "". Der Server nimmt auch einen Rumpf
 * ohne das Feld; der Typ verlangt es, damit eine Stelle, die den Weg
 * weiterreicht, nie `undefined` in eine Fassung schreibt.
 */
export type Versandeingabe = { versendet_am: string; versandweg: Versandweg | null };

/**
 * Die Antwort auf die Freigabe einer Fassung. `abgeloest` ist die Kennung der Fassung, die sie ersetzt.
 * `rechnungen_geprueft` nennt die ohne Karte uebernommenen Rechnungen, die mit dieser Freigabe als
 * geprueft gelten (ADR 0315, Folge vom 2026-10-10); beim ersten Dokument einer Abrechnung, danach leer.
 * Der Server schickt es immer; freiwillig nur, damit der Nachbau der Oberflaeche ohne es auskommt.
 */
export type Fassungsfreigabe = {
  ok: true;
  fassung: Ausgangsfassung;
  abgeloest: string | null;
  hinweise: string[];
  rechnungen_geprueft?: string[];
};

/**
 * Wo die Einrichtung fortgesetzt wird.
 *
 * Die Werte sind Pfade unter `app/einrichtung/`; wer einen Ordner umbenennt,
 * aendert eine Antwort des Servers mit.
 *
 * Zwei Wege fuehren durch die Einrichtung, und die Liste enthaelt beide. Wer
 * Unterlagen hochlaedt, geht ueber die vier `upload/`-Stationen; wer selbst
 * eingibt, geht geradewegs auf `objekt`. Beide muenden in dieselben letzten
 * Schritte — der Upload endet von sich aus auf `mietverhaeltnisse` oder
 * `objekt`.
 *
 * `konto` steht nicht dabei: wer diese Antwort bekommt, ist angemeldet.
 * `upload/bestaetigen` auch nicht — die Bestaetigung am Ende des Uploads steht
 * allein im Browser, und sie fuehrt ohnehin nur auf die beiden Schritte, die
 * hier schon stehen. → ADR 0112
 *
 * **Drei der Werte sind Pruefschritte und keine Stationen.** Eine Station gilt
 * als erledigt, sobald sie abgeschickt ist; ein Pruefschritt erst, wenn das
 * Hochgeladene uebernommen beziehungsweise bestaetigt ist. Wer seine Vertraege
 * abschickt, beim Pruefen aufhoert und wiederkommt, gehoert zurueck ans
 * Pruefen und nicht an den naechsten Schritt. → ADR 0124, ADR 0143, Issue #169
 */
export type Einrichtungsschritt =
  | 'profil'
  | 'upload/mietvertraege'
  | 'upload/mietvertraege/pruefen'
  | 'upload/objekte'
  | 'upload/abrechnung'
  | 'upload/abrechnung/pruefen'
  | 'upload/abrechnung/umlage'
  | 'objekt'
  | 'mietverhaeltnisse'
  | 'abschluss';

export type Einrichtungsstand = {
  ok: true;
  /** null heisst: noch nicht bestaetigt. Nicht: noch keine Daten. */
  abgeschlossen_am: string | null;
  /**
   * Der erste Schritt, der noch aussteht — `null`, wenn keiner mehr aussteht.
   *
   * Damit traegt **ein** Feld die ganze Weiche der Startseite: `null` heisst
   * Anwendung, alles andere heisst Einrichtung und sagt gleich, wo. → ADR 0112
   */
  weiter: Einrichtungsschritt | null;
  /**
   * Nach dem Abschliessen: die Mietvertraege, die ungeprueft uebernommen waren
   * und mit dem Abschluss bestaetigt sind (ADR 0206, Punkt 6). Fehlt beim
   * Lesen des Stands und bei einem Abschluss, der schon geschehen war.
   */
  bestaetigte_vertraege?: string[];
  /**
   * In der Station "Betriebskostenabrechnung" liegt ein Blatt, das
   * hochgeladen und noch nicht gelesen ist. Solange wartet die Einrichtung
   * (ADR 0279, Issue #656); das Warten gilt dem Lesen, nicht der
   * Vollstaendigkeit (ADR 0273). Freiwillig, weil der Nachbau es nicht
   * liefert; der Server schickt es beim Lesen des Stands immer.
   */
  abrechnung_wird_gelesen?: boolean;
  /**
   * Dasselbe fuer die Station "Mietvertrag" (Issue #1325): solange wahr, fuehrt
   * die Einrichtung nicht zur Abrechnung, und die Warteseite der Vertraege
   * bietet sie nicht an. Freiwillig wie oben.
   */
  mietvertrag_wird_gelesen?: boolean;
  /**
   * Die Kennungen der Blaetter, auf deren Lesen gewartet wird: hochgeladen
   * vor weniger als zehn Minuten und noch nicht gelesen. Genau dann ist
   * `abrechnung_wird_gelesen` wahr. Die Oberflaeche kann sie lesen lassen
   * (`POST /api/belege/<id>/auslesen`), wenn es niemand mehr tut.
   */
  abrechnung_wartet_auf?: string[];
  /**
   * Offene Punkte statt Warten: Blaetter der Station, die laenger als zehn
   * Minuten ungelesen liegen oder deren Lesen gescheitert ist. Auf sie wartet
   * die Einrichtung nicht; der Vermieter liest sie neu oder entfernt sie.
   */
  abrechnung_nicht_gelesen?: string[];
  /**
   * Wahr, wenn sich der Lesestand nicht ermitteln liess. Dann fehlen die drei
   * Felder darueber; der uebrige Stand gilt. Die Oberflaeche wartet nicht.
   */
  abrechnung_lesestand_unbekannt?: boolean;
  /**
   * Wo der Vermieter „Spaeter weitermachen“ gewaehlt hat (#617, Migration
   * 0132): die Seite der Einrichtung (ohne Parameter, aus der Liste in
   * lib/server/einrichtungsvermerk.ts) und wann. Gesetzt ueber
   * `POST /api/einrichtung/vermerk` mit `spaeter_weitermachen`, geleert mit
   * dem naechsten `seite_besucht`. Null: nichts gemerkt, oder die Einrichtung
   * ist abgeschlossen. Freiwillig, weil der Nachbau es nicht liefert; der
   * Server schickt es beim Lesen des Stands immer.
   */
  spaeter_weitermachen?: { seite: string; am: string } | null;
};

// --- Objekt, Wohnung, Mietverhaeltnis ----------------------------------------
//
// Ein Baum, wo die Datenbank Fremdschluessel fuehrt: Objekt > Wohnung >
// Mietverhaeltnis > Stufen. Dieselben Zeilen, nur geschachtelt.
//
// Die Baumform steht hier und nicht in der Datenbank, weil die Einrichtung
// fachlich **ein** Vorgang ist: ein Objekt ohne seine Wohnungen ist kein
// halbes Objekt, sondern ein unbrauchbares. Der Server loest den Baum auf.
//
// Leerstand ist keine Eigenschaft, sondern die Luecke zwischen zwei
// Mietverhaeltnissen derselben Wohnung — so fuehrt es das Schema.

export type Heizungsart =
  | 'zentral_gas' | 'zentral_oel' | 'fernwaerme' | 'waermepumpe'
  | 'pellets' | 'dezentral_etagenheizung' | 'keine';

export type Abrechnungsprinzip = 'abfluss' | 'leistung';
export type Nutzungsart = 'wohnen' | 'gewerbe' | 'gemischt' | 'garage';

export type HeizungsartWieImSchema =
  Sicher<Gleich<Heizungsart, Datenbank['public']['Enums']['heizungsart']>>;
export type NutzungsartWieImSchema =
  Sicher<Gleich<Nutzungsart, Datenbank['public']['Enums']['nutzungsart']>>;
export type PrinzipWieImSchema =
  Sicher<Gleich<Abrechnungsprinzip, Datenbank['public']['Enums']['abrechnungsprinzip']>>;

/** Ein Betrag je Monat ab einem Stichtag. `gueltig_bis` leitet der Server ab. */
export type Vorauszahlungseingabe = {
  gueltig_ab: string;
  betriebskosten_cent: number;
  heizkosten_cent: number;
};

/**
 * Die Kaltmiete ab einem Stichtag. `gueltig_bis` leitet der Server ab.
 *
 * Eine Liste und kein einzelner Betrag, aus demselben Grund wie bei der
 * Vorauszahlung: eine Mieterhoehung nach § 558 BGB gilt ab ihrem Stichtag und
 * nicht rueckwirkend. Bis zum 2026-09-09 stand hier `kaltmiete_cent`, ein
 * Betrag -- und weil die Schnittstelle die Reihe nicht fuehren konnte, hat
 * jedes Speichern einer Wohnung die Mietgeschichte eingeebnet. Issue #44,
 * gefunden bei der Durchsicht von PR #39.
 */
export type Kaltmieteneingabe = {
  gueltig_ab: string;
  /**
   * Null: der Betrag fehlt. Dann entsteht keine Stufe, und fuer diese Zeit
   * fehlt die Kaltmiete (ADR 0318, Punkt 6). 0 ist eine Angabe und wird als
   * Stufe geschrieben. Null erlaubt seit dem 2026-10-07, damit die
   * Oberflaeche "fehlt" schicken kann statt 0.
   */
  betrag_cent: number | null;
  /**
   * Garage, Stellplatz, zusaetzlicher Keller, Moeblierungszuschlag — der
   * Betrag, der neben der Grundmiete in der Gesamtmiete steckt und keine
   * Vorauszahlung ist.
   *
   * Steht in derselben Stufe wie die Grundmiete, weil er sich mit der Zeit
   * genauso aendert. Fehlt er, gilt 0: keine sonstige Miete ist der
   * Normalfall, und die Spalte in der Datenbank steht auf `not null
   * default 0`. Freiwillig, damit die Oberflaeche umsteigen kann, ohne dass
   * der Server wartet. Siehe ADR 0126.
   */
  sonstige_miete_cent?: number;
};

/**
 * Was eine mitvermietete Sache in einer Mietstufe kostet.
 *
 * Die Stufe steht als Datum da und nicht als Kennung: die Oberflaeche baut
 * Stufen nach Stichtagen, Kennungen kennt sie erst, nachdem der Server
 * geschrieben hat. Dieselbe Wahl wie bei `kaltmieten`. Ein Datum, das zu
 * keiner Stufe passt, weist der Server ab — es waere ein Betrag ohne Zeitraum.
 */
export type Mietsachenbetrag = {
  gueltig_ab: string;
  betrag_cent: number;
};

/**
 * Eine Sache, die neben der Wohnung mitvermietet ist: Garage, Keller,
 * Einbaukueche, Moeblierungszuschlag.
 *
 * **Art und Bezeichnung sind zwei Angaben.** `art_code` kommt aus dem Katalog
 * `mietsache_art` und ordnet ein; `bezeichnung` traegt die Lage im Wortlaut
 * vom Blatt — "Nr. 4", "hinten links" — und ist freiwillig. Ein Feld fuer
 * beides war der Grund, aus dem das Modell es nicht fuellen konnte.
 *
 * Eine Art, die der Katalog nicht kennt, wird nicht abgewiesen, sondern zu
 * `sonstiges`; der gelesene Wortlaut wandert dann in die Bezeichnung. Siehe
 * ADR 0181.
 */
export type Mietsacheneingabe = {
  art_code: string;
  bezeichnung?: string | null;
  /**
   * Die Nummer der Sache, etwa der Garage ("Nr. 4"), getrennt von der
   * Bezeichnung (#927, #1150; Migration 0132). Fehlt sie in der Eingabe,
   * behaelt eine schon gespeicherte Sache derselben Art und Bezeichnung ihre
   * Nummer; null leert sie.
   */
  nummer?: string | null;
  betraege: Mietsachenbetrag[];
};

/** Personen in Hundertsteln: zwei Personen sind 200, damit 2,5 ohne Komma geht. */
export type Personenzahleingabe = {
  gueltig_ab: string;
  personen_hundertstel: number;
};

/**
 * Ein Mieter.
 *
 * Getrennt nach Vor- und Nachname, weil `mieter` beide Spalten `not null`
 * fuehrt. Am Whitespace zu trennen geht bei "Maria Schulz" gut und bei
 * "Anna von der Heide" schief.
 *
 * Bis Stufe B aus ADR 0016 stehen hier ausschliesslich **erfundene** Namen.
 * Die Zugriffsregel steht seit Migration 0018; die Sperre ist eine
 * Verhaltensregel, die keine Migration durchsetzen kann.
 *
 * Die drei Kontaktfelder sind freiwillig und werden **durchgereicht, nicht
 * gedeutet**: die IBAN wird nicht auf ihre Pruefziffer geprueft, die Adresse
 * nicht auf ihre Form. Eine Pruefziffer, die anschlaegt, ist eine Behauptung
 * ueber ein Blatt, das der Vermieter vor sich liegen hat -- und sie hat
 * unrecht, sobald die Texterkennung eine Ziffer verlesen hat. Der
 * Pruefbildschirm zeigt sie mit Lesezustand; wer sie spaeter benutzt, prueft
 * sie dort. → ADR 0142
 */
export type Mieter = {
  vorname: string;
  nachname: string;
  iban?: string | null;
  email?: string | null;
  telefon?: string | null;
};

/** Die Rolle eines Mieters im Mietverhaeltnis. Spiegelt das Enum aus 0001. */
export const MIETERROLLEN = ['hauptmieter', 'mitmieter'] as const;
export type Mieterrolle = (typeof MIETERROLLEN)[number];

export type MieterrolleWieImSchema =
  Sicher<Gleich<Mieterrolle, Datenbank['public']['Enums']['mieter_rolle']>>;

/**
 * Ein Mieter mit seiner Rolle -- ein Eintrag der Mieterliste.
 *
 * Rechtlich sind Mitmieter Gesamtschuldner, die Abrechnung geht an alle. Diese
 * Einordnung ist **nicht anwaltlich geprueft** und traegt die Sache nicht;
 * getragen wird sie davon, dass im Vertrag zwei Namen stehen koennen.
 * → ADR 0142
 */
export type Mieterzeile = Mieter & { rolle: Mieterrolle };

/**
 * Ein Eintrag in der Liste der Mietverhaeltnisse einer Wohnung, der ein
 * gespeichertes Mietverhaeltnis entfernt. ADR 0331.
 *
 * Nur so wird geloescht: ein Mietverhaeltnis, das in der Liste einfach fehlt,
 * bleibt stehen. Eine Kennung, die es in der Wohnung nicht gibt, aendert
 * nichts. Dieselbe Kennung zugleich als Eingabe: `rumpf_ungueltig`. Haengen
 * Zahlungen, Anpassungen, eine Abrechnung oder ein versandtes Schreiben
 * daran: `mietverhaeltnis_hat_anhang`, und gespeichert wird nichts
 * (ADR 0191).
 */
export type Mietverhaeltnisentfernung = { id: string; entfernen: true };

export type Mietverhaeltniseingabe = {
  /**
   * Die Kennung eines gespeicherten Mietverhaeltnisses, wenn die Eingabe eines
   * aendert.
   *
   * Freiwillig. Fehlt sie, erkennt der Server ein gespeichertes
   * Mietverhaeltnis an seinem Beginn wieder, sonst an seinem Hauptmieter
   * (ADR 0270); sind beide geaendert, wird ein neues daraus, und das alte
   * bleibt stehen (ADR 0331). Mit Kennung laesst sich auch der Beginn
   * aendern. ADR 0191.
   */
  id?: string;
  /** Ohne Gegenstueck: ein Merkzettel der Oberflaeche, kein Datenbankfeld. */
  bezeichnung: string;
  hauptmieter: Mieter;
  /**
   * Alle Mieter mit ihrer Rolle. Hat Vorrang vor `hauptmieter`, wenn sie
   * dasteht.
   *
   * Freiwillig, damit die Oberflaeche umsteigen kann, ohne dass der Server
   * wartet -- dasselbe Muster wie `kaltmieten` neben `kaltmiete_cent`. Beim
   * Lesen wird **beides** ausgegeben: `hauptmieter` bleibt gefuellt mit dem
   * ersten Eintrag der Rolle `hauptmieter`, damit die Oberflaeche nicht
   * bricht, solange sie die Liste nicht fuehrt. → ADR 0142
   */
  mieter?: Mieterzeile[];
  beginn: string;
  /** null = laufend. */
  ende: string | null;
  /**
   * Der heute geltende Betrag. Beim Lesen die Stufe, die gerade gilt.
   *
   * Beim Schreiben nur ein Notbehelf: wer ihn allein schickt, bekommt genau
   * eine Stufe ab Vertragsbeginn -- und ebnet damit die Mietgeschichte ein.
   * Wer die Reihe fuehren will, schickt `kaltmieten`. Siehe Issue #44.
   */
  kaltmiete_cent: number;
  /**
   * Die Mietstufen. Hat Vorrang vor `kaltmiete_cent`, wenn sie dasteht.
   *
   * Freiwillig, damit die Oberflaeche umsteigen kann, ohne dass der Server
   * wartet. Sobald sie sie fuehrt, entfaellt `kaltmiete_cent` als Eingabe.
   */
  kaltmieten?: Kaltmieteneingabe[];
  /**
   * Der heute geltende Betrag der sonstigen Miete, als Gegenstueck zu
   * `kaltmiete_cent`: beim Lesen die Stufe, die gerade gilt, beim Schreiben
   * derselbe Notbehelf. Fehlt er, gilt 0.
   */
  sonstige_miete_cent?: number;
  /**
   * Wofuer die sonstige Miete gezahlt wird, im Wortlaut des Vertrags — etwa
   * "Garage", "Stellplatz Nr. 4", "Kellerraum".
   *
   * Freitext und kein Auswahlfeld: welche Arten vorkommen, ist ungemessen.
   * Der Betrag steht je Stufe in `kaltmieten`. Null heisst: keine sonstige
   * Miete, oder der Vertrag nennt sie nicht beim Namen — der Betrag gilt auch
   * ohne Bezeichnung. Siehe ADR 0126.
   */
  sonstige_miete_bezeichnung?: string | null;
  /**
   * Was neben der Kaltmiete vereinbart ist, als Liste statt als einzelnes
   * Feld. Seit ADR 0181.
   *
   * Additiv und freiwillig wie `kaltmieten` neben `kaltmiete_cent`: steht sie
   * da, hat sie Vorrang vor `sonstige_miete_cent` und
   * `sonstige_miete_bezeichnung`. Fehlt sie, gelten die beiden alten Felder
   * weiter, damit die Oberflaeche umsteigen kann, ohne dass der Server wartet.
   * Eine leere Liste ist eine Aussage: es ist nichts vereinbart.
   */
  mietsachen?: Mietsacheneingabe[];
  /**
   * Die Antwort auf die Frage, ob eine verbundene Garage mit diesem
   * Mietverhaeltnis endet, wenn es ein Ende bekommt (`garage_frage`). Ja: sie
   * endet am selben Tag, und mit ihr ihre Miete. Nein: sie laeuft weiter.
   * Ohne Antwort fragt der Server, sobald eine solche Garage daran haengt.
   * ADR 0346, Punkt 6.
   */
  garage_endet_mit?: boolean;
  /**
   * Nur bei einer Einheit, die nicht an der Zentralheizung haengt: ob die
   * Mieter Wartung und Schornsteinfeger ihrer eigenen Therme selbst tragen
   * (`mieter_selbst`) oder der Vermieter sie bezahlt und umlegt
   * (`vermieter_legt_um`). Gilt fuer Rechnungen, die der Einheit direkt
   * zugeordnet sind (ADR 0487, Punkt 2). Null: nicht beantwortet. Freiwillig:
   * fehlt das Feld, bleibt die gespeicherte Antwort. Die Frage dazu steht im
   * Katalog unter `therme_wartung_frage`; beantwortet wird sie auch ueber
   * `PUT /api/mietverhaeltnisse/[id]/therme-wartung`.
   */
  wartung_eigene_therme?: 'mieter_selbst' | 'vermieter_legt_um' | null;
  kaution_cent: number;
  vorauszahlungen: Vorauszahlungseingabe[];
  personenzahlen: Personenzahleingabe[];
};

export type Einheitseingabe = {
  bezeichnung: string;
  etage: string | null;
  wohnflaeche_m2: number | null;
  miteigentumsanteil: number | null;
  zimmer: number | null;
  nutzungsart: Nutzungsart;
  wird_vermietet: boolean;
  hat_feuerstaette: boolean;
  /**
   * Ob die Einheit an der Zentralheizung des Objekts haengt, und ob ihr
   * Warmwasser aus der zentralen Anlage kommt (ADR 0487, Migration 0157).
   * Gefragt wird nach dem Anschluss, nicht danach, ob der Mieter heizt. Nein
   * heisst: die Kosten der Zentralanlage tragen die anderen Einheiten.
   *
   * Freiwillig in der Eingabe: fehlt ein Feld, bleibt der gespeicherte Wert,
   * und eine neue Einheit haengt an beidem. Der Server schickt beide immer.
   * Vorgeschlagen werden sie aus dem gelesenen Mietvertrag
   * (`felder.an_zentralheizung`, `felder.warmwasser_zentral`).
   */
  an_zentralheizung?: boolean;
  warmwasser_zentral?: boolean;
  mietverhaeltnisse: Mietverhaeltniseingabe[];
};

export type Objekteingabe = {
  bezeichnung: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
  /**
   * Ja, es ist ein **zweites** Gebaeude an einer Anschrift, an der schon eines
   * steht.
   *
   * Freiwillig und leer vorbelegt. Ohne sie weist der Server ein zweites Haus
   * an derselben Anschrift mit `anschrift_belegt` ab -- eine Sperre, die nur
   * im Browser sitzt, ist keine. Die Unterscheidungsnummer `anschrift_nr`
   * vergibt danach der Server und nie die Oberflaeche. → ADR 0147, Issue #276
   */
  anschrift_bestaetigt?: boolean;
  /**
   * Womit das Gebaeude beheizt wird.
   *
   * **Null heisst „noch nicht gewaehlt" und ausdruecklich nicht `keine`.**
   * Jener Wert ist eine Aussage des Vermieters, es gebe keine gemeinsame
   * Heizung, und schaltet die Heizkostenabrechnung fuer dieses Haus ab. Seit
   * Migration 0049 darf die Spalte leer sein; vorher war sie Pflicht und in
   * der Maske auf die Gasheizung vorbelegt.
   *
   * Nach § 1 Abs. 1 HeizkostenV entscheidet sie, ob die Verordnung ueberhaupt
   * greift. Gelesen wird sie heute von keinem Rechenweg. → ADR 0149
   */
  heizungsart: Heizungsart | null;
  warmwasser_verbunden: boolean;
  /**
   * Der Anteil der Heizkosten, der nach gemessenem Verbrauch verteilt wird.
   *
   * **Null heisst „noch nicht gewaehlt" und ausdruecklich nicht 0,70.** Die
   * HeizkostenV kennt eine Spanne von 0,50 bis 0,70 und keinen Regelwert; eine
   * Vorgabe am oberen Ende sah aus wie ein gesetzlicher Normalfall und war
   * keiner. Seit Migration 0045 darf die Spalte leer sein.
   *
   * Gelesen wird der Wert heute von keinem Rechenweg — die Rechenwege der
   * HeizkostenV sind nicht gebaut. → ADR 0128
   */
  verbrauchsanteil_heizung: number | null;
  /** Wie oben, fuer Warmwasser. § 8 Abs. 1 HeizkostenV, ohne zwingenden Satz. */
  verbrauchsanteil_warmwasser: number | null;
  ist_wohngebaeude: boolean;
  baujahr: number | null;
  /**
   * Ob das Haus zu einer Eigentuemergemeinschaft gehoert. **Null heisst „noch
   * offen“ und nie nein** (ADR 0337). Die Vertragspruefung fragt nicht mehr
   * danach; gefragt wird bei der Abrechnung, ohne sie anzuhalten.
   *
   * Beim Aendern (ADR 0369, Punkt 6): fehlt die Angabe oder ist sie gleich,
   * bleibt alles, wie es ist. Null setzt eine gegebene Antwort nicht zurueck:
   * steht nein, bleibt nein; steht ja, heisst null, dass das Kaestchen
   * abgewaehlt wurde, und es gilt nein. Jede wirkliche Aenderung haelt fest,
   * wann sie kam.
   */
  ist_weg: boolean | null;
  miteigentumsanteile_gesamt: number | null;
  /**
   * Was fuer das Abrechnungsjahr zaehlt. **Null heisst „noch offen“ und nie
   * `abfluss`** (ADR 0353). Ein Haus aus einem Vertrag entsteht so; die erste
   * Abrechnung fragt danach (Hindernis `abrechnungsprinzip_offen`). Wer ein
   * Haus von Hand anlegt, waehlt (ADR 0348).
   */
  abrechnungsprinzip: Abrechnungsprinzip | null;
  /** Kein Abrechnungszeitraum am Objekt: der entsteht je Jahr hieraus. */
  wirtschaftsjahr_beginn_monat: number;
  wirtschaftsjahr_beginn_tag: number;
  einheiten: Einheitseingabe[];
};

/**
 * Ein einzelnes Objekt aendern.
 *
 * Wohnungen mit `id` bleiben **dieselben Zeilen** und behalten ihre
 * Mietverhaeltnisse; ohne `id` entsteht eine neue. Das ist keine Bequemlichkeit:
 * `abrechnung_position` zeigt auf `mietverhaeltnis`, und ein Ersetzen durch
 * Loeschen wuerde einen freigegebenen Stand treffen.
 */
export type Objektaenderung = Omit<Objekteingabe, 'einheiten'> & {
  einheiten: (Einheitseingabe & { id?: string })[];
  /**
   * Die Bestaetigung, dass mit den wegfallenden Einheiten ihre
   * Mietverhaeltnisse gehen: die `schluessel` aus der Frage
   * (`EinheitEntfernenFrage`), unveraendert zurueckgereicht. Nur wenn sie
   * genau die Mietverhaeltnisse nennt, die der Server beim Entfernen findet,
   * wird entfernt; sonst kommt die Frage neu. Ohne wegfallende Einheit mit
   * Mietverhaeltnis ohne Bedeutung. ADR 0493.
   */
  entfernen_bestaetigt?: string[];
};

/**
 * Ein Mietverhaeltnis, das mit seiner Einheit ginge. ADR 0493.
 *
 * `schluessel` bildet der Server aus dem Mietverhaeltnis und seinen Mietern;
 * die Oberflaeche liest ihn nicht, sie reicht ihn mit der Bestaetigung
 * zurueck. Kommt ein Mieter dazu oder geht einer, aendert er sich, und eine
 * alte Bestaetigung gilt nicht mehr.
 */
export type MitgehendesMietverhaeltnis = {
  schluessel: string;
  mietverhaeltnis_id: string;
  einheit_id: string;
  /** Die Bezeichnung der Einheit, wie sie am Objekt steht. */
  einheit: string;
  beginn: string;
  ende: string | null;
  /** "Vorname Nachname" je Mieter, Hauptmieter zuerst. Leer, wenn keiner einen Namen hat. */
  mieter: string[];
};

/**
 * Die Frage vor dem Entfernen einer Einheit mit Mietverhaeltnissen (409).
 * `meldung` ist der Satz aus dem Katalog (`einheit_entfernen_bestaetigen`),
 * `mietverhaeltnisse` nennt jedes, das mitginge. Geschrieben ist nichts.
 * ADR 0493.
 */
export type EinheitEntfernenFrage = Fehler & {
  code: 'einheit_entfernen_frage';
  mietverhaeltnisse: MitgehendesMietverhaeltnis[];
};

/**
 * `erfasst_am` sagt, **wann die Stufe eingetragen wurde** -- nicht, ab wann sie
 * gilt; das ist `gueltig_ab`. Beide zusammen machen eine Erhoehung
 * nachvollziehbar: der Stichtag entscheidet die Rechnung, das Erfassungsdatum
 * beantwortet die Rueckfrage, seit wann man davon wusste.
 *
 * Die Spalte heisst in der Datenbank `erstellt_am`. Sie ueberlebt das
 * Speichern: der Server traegt sie ueber das Loeschen hinweg, zugeordnet ueber
 * den Stichtag. Ohne das stuende dort das Datum des letzten Speicherns.
 */
export type Vorauszahlung = Vorauszahlungseingabe & {
  id: string;
  mietverhaeltnis_id: string;
  erfasst_am: string;
  /** Tag vor der naechsten Stufe, sonst null. Leitet der Server ab. */
  gueltig_bis: string | null;
  /**
   * Die eigene Abrechnung, aus der diese Stufe stammt: ihre angekuendigte
   * Aenderung der Vorauszahlung, vom Vermieter bestaetigt (ADR 0325). Dann
   * ist `herkunft.art` `schreiben`, weil die Stufe ueber eine Anpassung mit
   * Dokument entsteht; „laut Mieterhöhung“ waere dort falsch, richtig ist
   * „aus Ihrer Abrechnung“. Null sonst. #919, #1150.
   *
   * Freiwillig, weil die Oberflaeche Stufen auch selbst baut; der Server
   * schickt sie immer. Nicht Teil der Eingabe.
   */
  aus_abrechnung?: Personenherkunft | null;
} & Stufenherkunft;

export type Personenzahl = Personenzahleingabe & {
  id: string;
  mietverhaeltnis_id: string;
  gueltig_bis: string | null;
  /**
   * Die eigene Abrechnung, aus der der Server diese Stufe still eingetragen
   * hat (ADR 0323): „aus Ihrer Abrechnung 2024“. Null: aus dem Vertrag oder
   * von Hand. Aendert sich die Zahl der Stufe, faellt sie weg.
   *
   * Freiwillig, weil die Oberflaeche Stufen auch selbst baut; der Server
   * schickt sie immer. Nicht Teil der Eingabe: was die Maske zurueckschickt,
   * liest der Server hier nicht.
   */
  aus_abrechnung?: Personenherkunft | null;
};

/** Woher eine Stufe der Personenzahl kommt, wenn aus einer eigenen Abrechnung. ADR 0323. */
export type Personenherkunft = {
  /** Der Beleg der Abrechnung. */
  beleg_id: string;
  /**
   * Das Jahr der Abrechnung, wie es im Satz steht: „2024“, bei einem
   * Wirtschaftsjahr „2023/2024“. Null, wenn die Abrechnung nicht mehr
   * uebernommen ist; der Beleg kann dann noch da sein.
   */
  jahr: string | null;
};

/** Wie bei der Vorauszahlung: `erfasst_am` ist das Eintragedatum. */
export type Kaltmiete = Omit<Kaltmieteneingabe, 'betrag_cent'> & {
  /** Gespeichert gibt es nur Stufen mit Betrag; "fehlt" ist keine Stufe. */
  betrag_cent: number;
  id: string;
  mietverhaeltnis_id: string;
  erfasst_am: string;
  gueltig_bis: string | null;
} & Stufenherkunft;

export type Mietverhaeltnis =
  Omit<Mietverhaeltniseingabe, 'vorauszahlungen' | 'personenzahlen' | 'kaltmieten' | 'mieter'> & {
    id: string;
    einheit_id: string;
    /**
     * Der Kopf des Dokuments, aus dessen bestaetigtem Vorschlag das
     * Mietverhaeltnis entstanden ist (Migration 0038). Null, wenn es von Hand
     * angelegt wurde. Damit erreicht die Oberflaeche den Feldabgleich des
     * Blattes (`GET /api/belege/[id]/feldabgleich`, ADR 0173). Issue #387.
     */
    beleg_id: string | null;
    /**
     * Ob das das aktuelle Mietverhaeltnis seiner Wohnung ist: das mit dem
     * spaetesten Beginn, der nicht nach heute liegt. Die Liste kommt das
     * juengste zuerst. ADR 0213, Punkt 3.
     *
     * Freiwillig, weil die Oberflaeche Mietverhaeltnisse auch selbst baut;
     * der Server schickt es immer.
     */
    aktuell?: boolean;
    /**
     * Ob das Mietverhaeltnis beendet ist: sein Ende liegt vor heute. Die
     * Oberflaeche zeigt es als "nicht mehr aktiv". Abgeleitet aus dem Ende und
     * nicht gespeichert; es entsteht etwa, wenn ein Vertrag mit ausgezogenem
     * Mieter uebernommen wird. `aktuell` bleibt davon unberuehrt: auch ein
     * beendetes kann das juengste begonnene sein. ADR 0223.
     *
     * Freiwillig aus demselben Grund wie `aktuell`; der Server schickt es immer.
     */
    beendet?: boolean;
    /**
     * Ob das Ende nur vorlaeufig ist: der spaetestmoegliche Tag, nicht der
     * bekannte Auszugstag. Die Abrechnung fragt nach dem Tag, wenn sie ihn
     * braucht. ADR 0336, Issue #913. Nicht Teil der Eingabe.
     */
    ende_vorlaeufig?: boolean;
    /**
     * Nur am Mietverhaeltnis einer Garage: das der Wohnung desselben Mieters,
     * mit dem es verbunden ist. Null: keine Verbindung. ADR 0346. Nicht Teil
     * der Eingabe; gesetzt wird es mit der Uebernahme des Garagenvertrags.
     */
    verbunden_mit?: string | null;
    /**
     * Die Vorauszahlung der juengsten eigenen Abrechnung dieser Wohnung neben
     * dem, was die eingetragenen Stufen fuer denselben Zeitraum ergeben. Nur
     * wenn beide abweichen; sonst null. Ein Vergleich, kein Wert: daraus
     * entsteht nichts. ADR 0335, Punkt 3, Issue #919. Nicht Teil der Eingabe.
     */
    vorauszahlung_vergleich?: Vorauszahlungsvergleich | null;
    /**
     * Bei Wohnraum: die Kaution liegt ueber drei Grundmieten am Mietbeginn
     * (ADR 0167, Regel in lib/kaution.ts). Ein Hinweis mit Kennung
     * `kaution_ueber_drei_kaltmieten` und Feld `kaution_cent`, kein
     * Hindernis; gespeichert ist trotzdem. Sonst null. Kommt mit dem Laden
     * und mit der Antwort auf das Speichern, damit die Maske die Grenze nicht
     * selbst rechnet (#1178, Punkt 2). Nicht Teil der Eingabe; freiwillig,
     * weil die Oberflaeche den Typ auch selbst baut.
     */
    kaution_hinweis?: Mangel | null;
    /**
     * Die Einheit haengt nicht an der Zentralheizung, und eine Stufe der
     * Vorauszahlung nennt Heizkosten ueber 0 € (ADR 0487, Punkt 3). Ein
     * Hinweis mit Kennung `heizkosten_vorauszahlung_ohne_zentralheizung` und
     * Feld `vorauszahlungen`; nichts wird auf 0 gesetzt, gutgeschrieben wird
     * die Vorauszahlung immer. Sonst null. Nicht Teil der Eingabe.
     */
    heizkosten_hinweis?: Mangel | null;
    /**
     * Die ganze Reihe. `kaltmiete_cent` daneben ist die heute geltende Stufe.
     *
     * Freiwillig, solange die Oberflaeche sie nicht fuehrt -- der Server
     * schickt sie immer. Sie wird Pflicht, sobald `kaltmiete_cent` als
     * Eingabe entfaellt. Issue #44.
     */
    kaltmieten?: Kaltmiete[];
    /**
     * Alle Mieter mit Rolle. `hauptmieter` daneben ist der erste Eintrag der
     * Rolle `hauptmieter`.
     *
     * Freiwillig aus demselben Grund wie `kaltmieten` -- der Server schickt sie
     * immer. Sie wird Pflicht, sobald `hauptmieter` als Eingabe entfaellt.
     * → ADR 0142, Issue #95
     */
    mieter?: Mieterzeile[];
    vorauszahlungen: Vorauszahlung[];
    personenzahlen: Personenzahl[];
  };

/**
 * Ein Miteigentumsanteil, wie ihn eine eigene Abrechnung nennt, mit ihrer
 * Herkunft. ADR 0300. Ein Vorschlag: eingetragen wird er erst, wenn der
 * Vermieter ihn uebernimmt und das Objekt speichert. `anteil` in derselben
 * Form wie `miteigentumsanteil` (bis zu vier Nachkommastellen).
 */
export type Anteilsvorschlag = {
  anteil: number;
  /** Die eigene Abrechnung, aus der er stammt. */
  beleg_id: string;
  zeitraum_von: string;
  zeitraum_bis: string;
};

export type Einheit = Omit<Einheitseingabe, 'mietverhaeltnisse'> & {
  id: string;
  objekt_id: string;
  mietverhaeltnisse: Mietverhaeltnis[];
  /**
   * Nur wenn `miteigentumsanteil` leer ist und eine eigene Abrechnung dieser
   * Wohnung einen nennt: der aus der juengsten. Sonst null. Nicht Teil der
   * Eingabe. ADR 0300, Issue #735.
   */
  miteigentumsanteil_vorschlag?: Anteilsvorschlag | null;
  /**
   * Die Wohnungsnummer des Vermieters, aus dem Vertrag ("09"). Nicht die des
   * Messdienstes. Null: keine bekannt. Nicht Teil der Eingabe. ADR 0340.
   */
  wohnungsnummer?: string | null;
  /**
   * Was ohne eigenen Betrag zur Wohnung gehoert: Keller, Stellplatz in der
   * Miete, Einbaukueche. Nur zum Zeigen; geschrieben wird es bei der
   * Uebernahme eines Vertrags. Nicht Teil der Eingabe. ADR 0339.
   */
  vermerke?: Einheitsvermerk[];
  /**
   * Nennt die juengste eigene Abrechnung, die ihr Mieter den ganzen Zeitraum
   * genutzt hat, eine andere Flaeche als `wohnflaeche_m2`: diese, mit
   * Herkunft. Sonst null. Nur ein Hinweis, ueberschrieben wird nichts. Nicht
   * Teil der Eingabe. ADR 0342, Punkt 3.
   */
  wohnflaeche_abweichung?: import('./wohnflaeche.ts').Flaechenabweichung | null;
  /**
   * Woher `wohnflaeche_m2` stammt: `hand` (Objektformular), `vertrag` (mit
   * der Wohnung aus einem Mietvertrag) oder `abrechnung` (aus einer eigenen
   * Abrechnung, still oder als uebernommener Vorschlag). Null: unbekannt, aus
   * der Zeit vor Migration 0125. Nicht Teil der Eingabe. ADR 0356, Punkt 2.
   */
  wohnflaeche_herkunft?: 'hand' | 'vertrag' | 'abrechnung' | null;
  /**
   * Bei `abrechnung`: die eigene Abrechnung, aus der die Flaeche stammt, mit
   * ihrem Zeitraum. Sonst null, auch wenn ihr Dokument entfernt ist. Nicht
   * Teil der Eingabe. ADR 0356, Punkt 2.
   */
  wohnflaeche_aus?: { beleg_id: string; zeitraum_von: string; zeitraum_bis: string } | null;
  /**
   * Bei `abrechnung`: wie die Flaeche eingetragen wurde (Migration 0132,
   * #1150). `still`: der Server hat sie ohne Frage eingetragen, weil sie klar
   * gelesen war (ADR 0356, Punkt 2), also „klar gelesen“. Sonst hat der
   * Vermieter den Vorschlag uebernommen; `bedenken` sind dann die Gruende,
   * aus denen er nicht still war („mit Bedenken uebernommen“), leer, wenn es
   * keine gab. Null bei jeder anderen Herkunft und fuer Flaechen von vor der
   * Migration. Von Hand eingetragen sagt `wohnflaeche_herkunft: 'hand'`.
   * Nicht Teil der Eingabe.
   */
  wohnflaeche_uebernahme?: Flaechenuebernahme | null;
  /**
   * Die Nummern, unter denen Messdienste die Wohnung fuehren, je Firma eine.
   * Nur zum Zeigen; geschrieben werden sie beim Bestaetigen einer
   * Messdienstabrechnung. Nicht Teil der Eingabe. ADR 0340, Punkt 2.
   */
  messdienstnummern?: Messdienstnummer[];
};

/** Wie eine Flaeche aus einer eigenen Abrechnung an die Einheit kam. Migration 0132, #1150. */
export type Flaechenuebernahme = {
  still: boolean;
  bedenken: import('./wohnflaeche.ts').Flaechenbedenken[];
};

/** Die Nummer eines Messdienstes an der Wohnung. ADR 0340, Migration 0112. */
export type Messdienstnummer = {
  /** Die Firma im Wortlaut des bestaetigten Lieferanten. */
  firma: string;
  nummer: string;
  /** Das Ende des Abrechnungszeitraums, aus dem sie stammt, oder null. */
  stand_bis: string | null;
  /** Das Dokument, aus dem sie stammt, oder null. */
  beleg_id: string | null;
};

/** Ein Vermerk an der Wohnung. ADR 0339, Migration 0110. */
export type Einheitsvermerk = {
  id: string;
  /** Code aus dem Katalog der Mietsachen (`MIETSACHEN` in lib/katalog.ts). */
  art_code: string;
  anzahl: number | null;
  nummer: string | null;
  /** Der Wortlaut vom Blatt, bei `sonstiges` das Wort selbst ("Einstellplatz"). */
  bezeichnung: string | null;
  /** Das Dokument, aus dem er stammt, oder null. */
  beleg_id: string | null;
};

export type Objekt = Omit<Objekteingabe, 'einheiten'> & {
  id: string;
  einheiten: Einheit[];
  /**
   * Das eigene Konto dieses Hauses, abweichend vom Profil. null: es gilt das
   * des Profils. Nicht Teil der `Objekteingabe`: geschrieben ueber
   * `PUT /api/objekte/[id]/zahlungskonto`. → ADR 0243
   */
  zahlungskonto: Zahlungskonto | null;
  /**
   * Nur wenn `miteigentumsanteile_gesamt` leer ist und eine eigene Abrechnung
   * dieses Hauses sie nennt: die aus der juengsten. Sonst null. Nicht Teil der
   * Eingabe. ADR 0300, Issue #735.
   */
  miteigentumsanteile_gesamt_vorschlag?: Anteilsvorschlag | null;
  /**
   * Woher der Beginn des Wirtschaftsjahres stammt: `vorgabe` (Kalenderjahr),
   * `abrechnung` (aus den eigenen Abrechnungen eingetragen) oder `hand`. Nicht
   * Teil der Eingabe; wer den Beginn im Formular aendert, setzt ihn von Hand.
   * ADR 0335, Punkt 1, Issue #919.
   */
  wirtschaftsjahr_herkunft?: 'vorgabe' | 'abrechnung' | 'hand';
  /**
   * Zwei volle eigene Abrechnungen des Hauses, die sich mit verschiedenem
   * Beginn ueberschneiden. Dann ist aus den Abrechnungen nichts eingetragen.
   * Sonst null. ADR 0335, Punkt 1.
   */
  wirtschaftsjahr_widerspruch?: [{ von: string; bis: string }, { von: string; bis: string }] | null;
  /**
   * Nur wenn `ist_weg` noch offen ist und fuer das Haus eine
   * Hausgeldabrechnung liegt: der Vorschlag „ja“, mit dem Dokument als Grund.
   * Eingetragen wird nichts. Sonst null. ADR 0337, Punkt 3, Issue #914. Nicht
   * Teil der Eingabe.
   */
  ist_weg_vorschlag?: { beleg_id: string } | null;
  /**
   * Wann der Vermieter gesagt hat, ob das Haus zu einer
   * Eigentuemergemeinschaft gehoert (ADR 0369, Punkt 6, Migration 0128). Null:
   * er hat nicht geantwortet, dann fragt die Abrechnung. Nicht Teil der
   * Eingabe: gesetzt wird es vom Server, wenn sich `ist_weg` wirklich aendert.
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  ist_weg_beantwortet_am?: string | null;
};

// --- Der Verbrauchsanteil aus den Abrechnungen (ADR 0241) -------------------

/** Fuer welche Kosten ein Verbrauchsanteil gilt. */
export type Verbrauchsart = 'heizung' | 'warmwasser';

/** Ein Dokument, auf dem ein Verbrauchsanteil steht. ADR 0241, Punkt 1. */
export type Verbrauchsanteilquelle = {
  beleg_id: string;
  art: 'messdienstabrechnung' | 'eigene_abrechnung';
  /** Das Ende des Abrechnungszeitraums. Null: nicht gelesen. */
  zeitraum_bis: string | null;
  /** 5000 sind 50 % nach Verbrauch. */
  verbrauch_hundertstel: number;
  /** Kostenart und Schluessel, wie sie auf dem Blatt stehen. */
  wortlaut: string;
  /** Zwischen 50 und 70 %. Ausserhalb wird nicht vorgeschlagen (Punkt 6). */
  in_spanne: boolean;
};

export type VerbrauchsanteilJeArt = {
  /** Was am Objekt steht, in Hundertstel Prozent. Null: noch nicht gewaehlt (ADR 0128). */
  am_objekt_hundertstel: number | null;
  /** Die juengste Quelle, wenn sie in der Spanne liegt (Punkt 2 und 6). */
  vorschlag: Verbrauchsanteilquelle | null;
  /** Alle Quellen, die juengste zuerst; bei gleichem Zeitraum der Messdienst zuerst. */
  quellen: Verbrauchsanteilquelle[];
  /** Ob die Quellen verschiedene Anteile nennen (Punkt 3). */
  uneinig: boolean;
  /**
   * Der offene Punkt am Objekt, als Satz fuer den Vermieter. Null: keiner,
   * weil Objekt und Vorschlag uebereinstimmen oder es keine Quelle gibt
   * (Punkt 4).
   */
  offener_punkt: string | null;
};

export type Verbrauchsanteilvorschlaege = {
  ok: true;
  objekt_id: string;
  heizung: VerbrauchsanteilJeArt;
  warmwasser: VerbrauchsanteilJeArt;
};

/**
 * Den Vorschlag uebernehmen. Genannt wird das Dokument, nicht die Zahl: die
 * setzt der Server aus dem, was er selbst gelesen hat (ADR 0241, Punkt 5).
 */
export type Verbrauchsanteiluebernahme = {
  art: Verbrauchsart;
  beleg_id: string;
};

export type VerbrauchsanteilUebernommen = {
  ok: true;
  objekt_id: string;
  art: Verbrauchsart;
  /** Der Wert, der jetzt am Objekt steht, in Hundertstel Prozent. */
  verbrauch_hundertstel: number;
};

/** Alle Objekte des Nutzers, vollstaendig. */
export type Objekte = { ok: true; objekte: Objekt[] };

/** Ein einzelnes Objekt nach dem Anlegen oder Aendern. */
export type EinObjekt = { ok: true; objekt: Objekt };

/** Eine Antwort ohne Rumpf, etwa nach dem Loeschen. */
export type Erledigt = { ok: true };

// --- Herkunft eines Betrags, ADR 0236 ----------------------------------------
//
// Woher eine Stufe der Kaltmiete oder der Vorauszahlung stammt, und die Frage,
// die der Server stellt, wenn der Vermieter beim Uebernehmen eines Vertrags
// einen gelesenen Betrag ueberschreibt. Die Saetze schreibt die Oberflaeche;
// hier stehen Kennung und Daten. Issue #523, Migration 0068.

/** Die Betraege eines Vertrags, nach denen beim Ueberschreiben gefragt wird. */
export const UEBERSCHREIBBARE_BETRAEGE = [
  'kaltmiete_cent', 'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent',
] as const;
export type UeberschreibbarerBetrag = (typeof UEBERSCHREIBBARE_BETRAEGE)[number];

/**
 * Woher eine Stufe stammt (ADR 0236, Punkt 4):
 *
 * - `vertrag`: laut Vertrag.
 * - `lesefehler`: beim Einrichten als Lesefehler korrigiert.
 * - `schreiben`: laut Mieterhoehung vom `datum`, dem Datum des Schreibens;
 *   null, wenn es keines nennt.
 * - `hand`: von Hand eingetragen am `datum`. Auch, wenn der Vermieter den
 *   Betrag einer Stufe spaeter in der Mietermaske aendert.
 *
 * `datum` ist bei `vertrag` und `lesefehler` null.
 */
export type Betragsherkunft = {
  art: 'vertrag' | 'lesefehler' | 'schreiben' | 'hand';
  datum: string | null;
};

/**
 * Was jede Stufe der Kaltmiete und der Vorauszahlung ueber ihre Herkunft
 * sagt. Freiwillig, weil die Oberflaeche Stufen auch selbst baut; der Server
 * schickt beides immer.
 */
export type Stufenherkunft = {
  herkunft?: Betragsherkunft;
  /**
   * Der Stichtag ist unbekannt ("weiss ich nicht"): dann steht hier der
   * frueheste moegliche Tag, und `gueltig_ab` ist der spaeteste -- der, mit
   * dem gerechnet wird. Null: der Stichtag ist bekannt. Der Server liest ihn
   * nicht aus einer Eingabe; er aendert sich ueber die Frage der Abrechnung
   * (`vorauszahlungStichtag`), und er faellt weg, wenn der Vermieter in der
   * Mietermaske einen anderen Stichtag eintraegt.
   */
  gueltig_ab_fruehestens?: string | null;
};

/**
 * Die Antwort auf die Frage zu einem ueberschriebenen Betrag. Beim Uebernehmen
 * in `ueberschrieben`, je Betrag, nach dem der Server gefragt hat.
 *
 * - `lesefehler`: der eingetragene Betrag ist der des Vertrags und gilt ab
 *   Beginn.
 * - `erhoeht`: der gelesene Betrag bleibt ab Beginn stehen, der eingetragene
 *   gilt ab `gilt_ab` (JJJJ-MM-TT, zwischen `fruehestens` und `spaetestens`
 *   der Frage). Null heisst "weiss ich nicht": dann gilt er ab
 *   `spaetestens`, und die Abrechnung fragt spaeter, wo es zaehlt.
 */
export type Betragsantwort =
  | { art: 'lesefehler' }
  | { art: 'erhoeht'; gilt_ab: string | null };

/**
 * Was der Vermieter beim Uebernehmen zu einem ersetzten Betrag angeben kann,
 * in `ueberschrieben`. ADR 0275.
 *
 * Ohne Angabe ist ein ersetzter Betrag ein Lesefehler, ohne Rueckfrage. Nur
 * `geaendert_ab` legt eine spaetere Stufe an: der gelesene Betrag gilt ab
 * Beginn, der eingetragene ab diesem Tag (JJJJ-MM-TT, zwischen dem Tag nach
 * dem Beginn und heute oder dem frueheren Ende). Null heisst "weiss ich
 * nicht", wie bei `erhoeht`. Die Antwortform aus ADR 0236 (`Betragsantwort`)
 * bleibt als Eingang erlaubt und bedeutet dasselbe.
 */
export type Betragsangabe = { geaendert_ab: string | null } | Betragsantwort;

/** Ein Betrag, den der Vermieter anders eingetragen hat, als er gelesen wurde, und den kein Schreiben erklaert. */
export type Betragsfrage = {
  feld: UeberschreibbarerBetrag;
  gelesen_cent: number;
  eingegeben_cent: number;
  /** Der frueheste Tag fuer `gilt_ab`: der Tag nach dem Beginn. */
  fruehestens: string;
  /** Der spaeteste: heute, oder das Ende des Mietverhaeltnisses, wenn es frueher liegt. */
  spaetestens: string;
};

/**
 * Die Uebernahme fragt, bevor sie etwas anlegt: zu mindestens einer Frage
 * fehlt die Antwort in `ueberschrieben`. `fragen` nennt alle auf einmal, auch
 * die schon beantworteten. `feld` ist `ueberschrieben`.
 *
 * Seit ADR 0275 nicht mehr geschickt; der Typ bleibt, bis die Oberflaeche die
 * Rueckfrage entfernt hat.
 */
export type BetraegeUngeklaert = Fehler & {
  code: 'betrag_frage';
  fragen: Betragsfrage[];
};

/** Eine Erhoehung, die aus einer Antwort `erhoeht` entstanden ist, als Mietanpassung von Hand. */
export type ErhoehungVonHand = {
  mietanpassung_id: string;
  /** Der Stichtag, mit dem gerechnet wird; bei unbekanntem der spaeteste. */
  gilt_ab: string;
  /** Nur bei unbekanntem Stichtag der frueheste, sonst null. */
  gilt_ab_fruehestens: string | null;
  felder: UeberschreibbarerBetrag[];
};

/**
 * Die Antwort auf die Frage der Abrechnung nach einem unbekannten Stichtag
 * (Hindernis `vorauszahlung_stichtag_offen`), fuer `vorauszahlungStichtag`.
 *
 * - `ganzer_zeitraum`: die neue Vorauszahlung galt in der ganzen Zeit von
 *   `von` bis `bis` des Hindernisses.
 * - `ab`: sie galt ab `ab` (JJJJ-MM-TT, zwischen `ab_von` und `ab_bis`).
 *   Dann steht der Stichtag fest.
 * - `frueher`: in dieser ganzen Zeit galt noch die fruehere.
 */
export type Stichtagsantwort = {
  stufe_id: string;
  antwort: 'ganzer_zeitraum' | 'ab' | 'frueher';
  ab?: string | null;
};

/**
 * Die Antwort auf die Frage der Abrechnung nach einem anderen bisherigen
 * Betrag (Hindernis `bisheriger_betrag_offen`), fuer
 * `bisherigerBetragBeantworten`. ADR 0519.
 *
 * - `davor`: der Betrag laut Schreiben galt schon vor `vor_dem`. Nur, wenn
 *   `davor_moeglich`.
 * - `ab`: er galt ab diesem Monat (`ab`, JJJJ-MM-01, einer aus `monate`).
 */
export type BisherigerBetragAntwort = {
  mietanpassung_id: string;
  antwort: 'davor' | 'ab';
  ab?: string | null;
};

/**
 * Was nach der Antwort am Mietverhaeltnis steht: eine Stufe der Vorauszahlung
 * mit dem Betrag laut Schreiben ab `gueltig_ab`, als Mietanpassung von Hand
 * (`stufe_mietanpassung_id`). `gueltig_ab_fruehestens` ist bei „davor“ der
 * frueheste moegliche Tag, sonst null.
 */
export type BisherigerBetragBeantwortet = {
  ok: true;
  mietanpassung_id: string;
  stufe_mietanpassung_id: string;
  gueltig_ab: string;
  gueltig_ab_fruehestens: string | null;
};

/** Was nach der Antwort an der Stufe steht. `gueltig_ab_fruehestens` null: der Stichtag steht fest. */
export type StichtagBeantwortet = {
  ok: true;
  stufe_id: string;
  gueltig_ab: string;
  gueltig_ab_fruehestens: string | null;
};

/**
 * Die Frage der Warnung beim Anlegen eines Objekts: steht diese Anschrift
 * schon im Bestand, auch anders geschrieben? Im Rumpf, nie in der Adresszeile.
 * `objekt_id` ist das Objekt, das gerade bearbeitet wird; es findet sich nie
 * selbst. Ein Feld darf nicht laenger sein als 200 Zeichen (Strasse, Ort), 20
 * (Hausnummer) oder 10 (Postleitzahl), sonst `rumpf_ungueltig`. ADR 0228, fuer
 * die Warnung aus ADR 0147.
 */
export type Anschriftsfrage = {
  strasse?: string | null;
  hausnummer?: string | null;
  plz?: string | null;
  ort?: string | null;
  objekt_id?: string | null;
};

/**
 * Ein vorhandenes Objekt, zu dem die gefragte Anschrift passt: nach der einen
 * Regel fuer Anschriften (lib/anschrift.ts), Strasse bis auf Lesefehler,
 * Hausnummer genau, Postleitzahl und Ort nicht beide abweichend.
 */
export type AehnlicheAnschrift = {
  objekt_id: string;
  /** Die Bezeichnung des vorhandenen Objekts. */
  name: string;
  /**
   * `gleich`: nach der Umformung Zeichen fuer Zeichen gleich ("Musterstrasse 12"
   * neben "Musterstraße 12"). `ungefaehr`: bis auf Lesefehler, oder
   * Postleitzahl oder Ort weichen ab.
   */
  art: 'gleich' | 'ungefaehr';
  /** Woran es erkannt wurde und was abweicht. */
  satz: string;
};

/** Die Antwort: jedes passende Objekt, leer, wenn keines passt. */
export type AnschriftGeprueft = { ok: true; anschriften: AehnlicheAnschrift[] };

/**
 * Ein Beleg ist entfernt — genau diese eine Datei.
 *
 * Was an ihm hing, ist **nicht** mitgeloescht: jedes angehaengte Dokument steht
 * danach fuer sich, mit seiner Datei, ungelesen, sofern es nicht bestaetigt
 * ist, und darf sich beim naechsten Lesen wieder anschliessen. `geloest` nennt
 * ihre Kennungen, leer, wo nichts daran hing. Bis zum 2026-09-29 gingen sie
 * still mit (Issue #462). ADR 0218.
 */
export type BelegEntfernt = {
  ok: true;
  geloest: string[];
  /** Womit und bis wann es sich zurueckholen laesst (ADR 0330). */
  wiederherstellen: Wiederherstellbar | null;
};

/**
 * Wie sich ein Entfernen zurueckholen laesst. ADR 0330.
 *
 * `kennung` geht an `belegWiederherstellen`. `bis` ist der Zeitpunkt, ab dem
 * der Server absagt (`wiederherstellen_abgelaufen`), eine Viertelstunde nach
 * dem Entfernen. Null in der Antwort heisst: entfernt, aber nicht
 * zurueckzuholen, weil das Festhalten gescheitert ist.
 */
export type Wiederherstellbar = { kennung: string; bis: string };

/**
 * Ein entferntes Dokument ist zurueckgeholt. ADR 0330.
 *
 * `wiederhergestellt` nennt die entfernten Dateien, die wieder da sind.
 * `eigenstaendig` nennt, was danach fuer sich steht: eine Datei, die an einem
 * seitdem angefassten Dokument hing, und ein freigewordenes Blatt, an dem der
 * Vermieter seitdem gearbeitet hat; es bleibt, wie er es hinterlassen hat.
 * `neu_zu_lesen` nennt, was ungelesen zurueckkam; die Oberflaeche stoesst das
 * Lesen an wie nach dem Aufteilen. Ein zweites Zurueckholen antwortet mit
 * leeren Listen.
 */
export type BelegWiederhergestellt = {
  ok: true;
  wiederhergestellt: string[];
  eigenstaendig: string[];
  neu_zu_lesen: string[];
};

/**
 * Ein Dokument ist umbenannt oder auf den Namen nach der Regel zurueckgesetzt.
 * ADR 0277. Die drei Namensangaben wie an `Beleg`.
 */
/** Ein Dokument beim Mietverhaeltnis abgelegt, oder die Ablage zurueckgenommen (ADR 0480, Punkt 6). */
export type Dokumentabgelegt = {
  ok: true;
  beleg_id: string;
  mietverhaeltnis_id: string | null;
  objekt_id: string | null;
};

export type BelegUmbenannt = {
  ok: true;
  beleg_id: string;
  name: string;
  name_von_hand: boolean;
  name_nach_regel: string;
};

/**
 * Wie ein Dokument aus mehreren Dateien aufgeteilt wird, am Kopf.
 *
 * Kennungen von Dateien dieses Dokuments, Kopf und angehaengte erlaubt,
 * zusammen mindestens eine, keine doppelt. Was nicht genannt ist, bleibt am
 * Kopf — oder wird geloest, wenn der Kopf selbst geht. ADR 0218.
 */
export type Aufteilung = {
  /** Diese Dateien werden ganz entfernt, wie mit `belegEntfernen`. */
  entfernen?: string[];
  /**
   * Diese Dateien werden eigene Dokumente, ungelesen, und werden nie wieder
   * von selbst mit einem anderen verbunden. Eine bestaetigte Datei behaelt
   * dabei ihre Lesung.
   */
  abspalten?: string[];
};

/**
 * Was beim Aufteilen geschehen ist. ADR 0218.
 *
 * `neu_zu_lesen` nennt jede Datei, die jetzt ein Dokument ohne Lesung ist —
 * abgespaltene und, wenn der Kopf ging, die geloesten, aber keine bestaetigte:
 * die behaelt ihre Lesung. Die Oberflaeche stoesst das Lesen fuer sie sofort
 * an (`belegAuslesen`).
 */
export type BelegAufgeteilt = {
  ok: true;
  entfernt: string[];
  abgespalten: string[];
  /** Blaetter, die frei wurden, weil ihr Kopf entfernt oder abgespalten wurde. */
  geloest: string[];
  neu_zu_lesen: string[];
  /** Womit und bis wann sich das Entfernen zurueckholen laesst; null ohne Entfernen. ADR 0330. */
  wiederherstellen: Wiederherstellbar | null;
};

/**
 * Eine Absage beim Aufteilen, nachdem schon Dateien behandelt waren. ADR 0218.
 *
 * Ohne Transaktion (ADR 0005) kann das Aufteilen mittendrin scheitern, und was
 * bis dahin geschehen ist, bleibt geschehen. `erledigt` nennt es, mit denselben
 * Listen wie `BelegAufgeteilt`. Ein zweiter Aufruf nennt nur noch, was fehlt:
 * eine schon entfernte oder abgespaltene Datei gehoert nicht mehr zum Dokument
 * und wird als fremd abgewiesen.
 */
export type AufteilungAbgebrochen = Fehler & {
  erledigt: Omit<BelegAufgeteilt, 'ok'>;
};

// --- Der Abrechnungslauf -----------------------------------------------------
//
// Vier Schritte: Pruefen, Kosten, Bestaetigen, Abschluss. Der **erreichte
// Schritt** hat bewusst kein Gegenstueck — er ist ein Notizzettel, kein
// Aktenvermerk, und aus dem Bestand ableitbar. Was der Vermieter dagegen
// aussagt, steht seit Migration 0020 in der Datenbank.
//
// Pruefung und Zahlungen haengen an **Objekt und Jahr**, nicht an einer
// Abrechnung: beide Schritte kommen vor dem Rechnen, und eine Zeile in
// `abrechnung` entsteht erst beim Festhalten (ADR 0054).

/** Womit die Kostenarten verglichen werden. */
/**
 * Woher der Sollwert der Vollstaendigkeitspruefung kommt.
 *
 * In dieser Reihenfolge, und sie ist eine Rangfolge:
 *
 *   `praxis`  — die vom Vermieter bestaetigte Umlagepraxis dieses Hauses
 *               (ADR 0097). Die belastbarste Aussage, die es gibt: er hat sie
 *               selbst bestaetigt und begruendet.
 *   `vorjahr` — die Kostenarten, die im Vorjahr tatsaechlich gebucht wurden.
 *               Gut, aber sie haengen daran, welche Rechnung zufaellig vorlag.
 *   `katalog` — was es geben KANN und nicht, was es geben muss. Blosser Anhalt.
 *
 * Seit dem 2026-09-15 dreistufig. `app/anbindung/typen.ts` fuehrt denselben Typ
 * von Hand und ist bis zur naechsten Anpassung dort enger.
 */
export type Vollstaendigkeitsquelle = 'praxis' | 'vorjahr' | 'katalog';

/** Ein Mietverhaeltnis im Zeitraum, wie die Checkliste es zeigt. */
export type Pruefmietverhaeltnis = {
  id: string;
  einheit_bezeichnung: string;
  hauptmieter: Mieter;
  beginn: string;
  ende: string | null;
  /** Auf den Abrechnungszeitraum beschnitten. */
  nutzung_von: string;
  nutzung_bis: string;
  /**
   * Die Stufen, die zu Beginn des Nutzungsteils gelten (`nutzung_von`), nicht
   * die aeltesten (Issue #1040). Hat dort noch keine begonnen, die erste, die
   * im Nutzungsteil beginnt. Null heisst: im Nutzungsteil gilt keine.
   */
  personen_hundertstel: number | null;
  /** Betriebs- und Heizkosten zusammen, je Monat. */
  vorauszahlung_monat_cent: number | null;
  /**
   * Alle Stufen, die im Nutzungsteil gelten, aufsteigend. Die erste beginnt
   * fruehestens an `nutzung_von`; jede gilt bis zur naechsten. Gleicher Wert
   * hintereinander ist eine Stufe. Das erste Element ist der Einzelwert oben;
   * leer, wenn der null ist.
   */
  personen_stufen: { ab: string; hundertstel: number }[];
  vorauszahlung_stufen: { ab: string; monat_cent: number }[];
  /**
   * @deprecated Seit ADR 0369, Punkt 1, gibt es keine Bestaetigung je
   * Mietverhaeltnis mehr; die Zeile ist eine Anzeige. Der Server schickt
   * immer `true`, damit eine Anzeige, die das Feld noch liest, nicht "nicht
   * bestaetigt" sagt. Freiwillig, damit ein Nachbau ohne es auskommt.
   */
  bestaetigt?: boolean;
  /**
   * Die Vorauszahlung, die die juengste eigene Abrechnung dieser Wohnung fuer
   * einen Zeitraum in der Mietzeit nennt, neben der Summe der eingetragenen
   * Stufen ueber denselben Zeitraum. Nur wenn beide verschieden sind; sonst
   * null. Ein Hinweis, der nichts anhaelt. Die Abrechnung findet ihre Wohnung
   * auch ohne eingetragene (ADR 0356, Punkte 1 und 3). Freiwillig, weil die
   * Oberflaeche den Typ auch selbst baut; der Server schickt es immer.
   *
   * Auch null, solange der Vermieter „Eingetragene behalten“ geantwortet hat
   * und sich keiner der beiden Betraege geaendert hat (ADR 0488, Issue #1626;
   * gesetzt mit `Pruefbestaetigung` der Art `vorauszahlung_behalten`).
   */
  vorauszahlung_vergleich?: Vorauszahlungsvergleich | null;
};

export type Pruefung = {
  ok: true;
  objekt_id: string;
  jahr: number;
  zeitraum_von: string;
  zeitraum_bis: string;
  zeitraum_beendet: boolean;
  /** Zwoelf Monate nach Zeitraumende, wie die generierte Spalte es rechnet. */
  frist_ende: string;
  frist_abgelaufen: boolean;
  /** Negativ, wenn die Frist vorbei ist. */
  tage_bis_frist: number;
  /**
   * Warum nicht gerechnet werden kann. Befunde und keine Saetze: die Wortwahl
   * gehoert der Oberflaeche (ADR 0049). Leer heisst, dass es sich rechnen
   * laesst — nicht, dass es geprueft ist.
   */
  hindernisse: Serverhindernis[];
  /**
   * Dieselben Hindernisse, wo eine Frage mehrmals kommt, als eine Frage mit
   * Liste (ADR 0374): je Art ein Buendel, beim Schluessel eines je Kostenart.
   * Siehe `Hindernisbuendel`. `hindernisse` bleibt daneben vollstaendig;
   * leer heisst, dass nichts zu buendeln ist.
   *
   * Freiwillig, weil die Oberflaeche den Typ auch selbst baut; der Server
   * schickt es immer.
   */
  gebuendelt?: Hindernisbuendel[];
  /**
   * Bestaetigte Kostenzeilen, die nicht in die Abrechnung eingehen, mit
   * Grund, etwa die Heizkostenzeile einer Hausgeldabrechnung neben einer
   * Messdienstabrechnung (ADR 0259). Ein Hinweis, kein Hindernis: gerechnet
   * wird trotzdem, nur ohne sie.
   *
   * Freiwillig, weil die Oberflaeche den Typ auch selbst baut; der Server
   * schickt es immer.
   */
  ausgelassen?: AusgelasseneZeile[];
  /**
   * Was gerechnet wird, aber nachzusehen ist, mit einem Satz je Hinweis: etwa
   * Heizkosten, die doppelt zaehlen koennen, weil die Messdienstabrechnung den
   * Zeitraum nur teilweise deckt (ADR 0259). Kein Hindernis. Freiwillig wie
   * darueber; der Server schickt es immer.
   */
  hinweise_abrechnung?: Abrechnungshinweis[];
  vollstaendigkeit: {
    quelle: Vollstaendigkeitsquelle;
    /** Codes der erwarteten Kostenarten ohne Position in diesem Jahr. */
    fehlend: string[];
    /** Davon die, in denen der Vermieter "keine Kosten" bestaetigt hat. */
    bestaetigt: string[];
  };
  mietverhaeltnisse: Pruefmietverhaeltnis[];
  /**
   * Was beim Erzeugen der Dokumente an die Mieter fehlen wuerde, schon in
   * Schritt 1 (ADR 0369, Punkt 3): fehlendes Profil, fehlendes Zahlungskonto,
   * ein Mieter ohne Namen, eine fehlende Anschrift nach dem Auszug. Dieselbe
   * Pruefung wie beim Erzeugen (`ladeAusgangsangaben` in
   * lib/server/ausgangsangaben.ts), dieselben Kennungen (`art`) wie in
   * `AusgangsmaengelGefunden.maengel_mit_art`. Ein Hinweis, der nichts
   * anhaelt: gesperrt wird weiter erst beim Erzeugen. Profil und Konto kommen
   * einmal, die Empfaenger je Mietverhaeltnis. Leer heisst: es fehlt nichts.
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  ausgangsmaengel?: Ausgangsmangel[];
  /**
   * Das Konto aus der alten Abrechnung des Hauses, als Vorschlag (ADR 0369,
   * Punkt 4, und Folge vom 2026-11-11, Issue #1568). Nur mit Profil, wenn das
   * Haus kein eigenes Konto hat und eine uebernommene eigene Abrechnung des
   * Hauses eines traegt, und dann in zwei Faellen, die `ziel` nennt:
   * - `profil`: in den Profildaten steht kein Konto. Das Feld neben dem
   *   Hinweis `kein_zahlungskonto`; gespeichert ueber `PUT
   *   /api/profil/zahlungskonto`.
   * - `objekt`: in den Profildaten steht ein anderes Konto. Kein Hinweis
   *   `kein_zahlungskonto`, aber die Frage „Zahlen die Mieter auf dieses
   *   Bankkonto?“; gespeichert am Haus ueber `PUT
   *   /api/objekte/[id]/zahlungskonto`. Danach hat das Haus ein eigenes Konto,
   *   und der Vorschlag kommt nicht wieder.
   * Gleicht das gelesene Konto dem in den Profildaten: null. Gespeichert wird
   * nur auf den Klick des Vermieters, mit `{ iban, kontoinhaber }`; nie still.
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  zahlungskonto_vorschlag?: Zahlungskontovorschlag | null;
  /**
   * Das geltende Konto des Hauses laeuft auf einen anderen Namen als den
   * Absender, mit derselben Regel wie die Bankzeile im Brief
   * (`kontoinhaberAbweichung`, lib/ausgang/angaben.ts). Ein Hinweis in
   * Schritt 1, der nichts anhaelt (#1196; ADR 0380, Punkt 2). Null: gleich,
   * kein Kontoinhaber eingetragen, kein Profil oder kein Konto.
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  kontoinhaber_weicht_ab?: Kontoinhaberabweichung | null;
};

/**
 * Ein Zahlungskonto, gelesen aus einer eigenen Abrechnung des Hauses, zum
 * Uebernehmen ins Profil oder an das Haus. ADR 0369, Punkt 4; Issue #1568.
 */
export type Zahlungskontovorschlag = {
  /** Ohne Leerzeichen, gross; die Pruefziffer stimmt. */
  iban: string;
  /**
   * Wohin ein Ja speichert: in die Profildaten, wenn dort keines steht, sonst
   * an das Haus (Issue #1568). Der Server schickt es immer; freiwillig nur,
   * damit ein Nachbau ohne es auskommt.
   */
  ziel?: 'profil' | 'objekt';
  /** Woertlich vom Blatt, wenn es ihn beim Konto nennt; sonst null (dann gilt der Absender). */
  kontoinhaber: string | null;
  /** Die Zeile, aus der es stammt, woertlich. Null, wenn die Lesung keine traegt. */
  fundstelle: string | null;
  /** Die Blaetter der juengsten Abrechnung, die das Konto nennt (eines je Wohnung). */
  quelle_beleg_ids: string[];
  /** Ihr Zeitraum. */
  zeitraum_von: string;
  zeitraum_bis: string;
  /** Ihr Name, "2024" oder "2024/2025" (ADR 0369, Punkt 5). */
  jahr_bezeichnung: string;
};

/**
 * Was der Vermieter im Schritt Pruefen bestaetigt. Die Art `mietverhaeltnis`
 * wird seit ADR 0369, Punkt 1, noch angenommen und gespeichert, aber nicht
 * mehr gelesen.
 */
export type Pruefbestaetigung = {
  /**
   * `vorauszahlung_behalten` ist die Antwort „Eingetragene behalten“ auf
   * `vorauszahlung_vergleich` (ADR 0488, Issue #1626). Sie gilt, bis sich die
   * eingetragene Summe oder die der alten Abrechnung aendert; zuruecknehmen
   * mit `bestaetigt: false`.
   */
  art: 'luecke' | 'mietverhaeltnis' | 'vorauszahlung_behalten';
  /**
   * Der Code der Kostenart oder die Kennung des Mietverhaeltnisses. Bei
   * `vorauszahlung_behalten` die Kennung des Mietverhaeltnisses und nichts
   * sonst: die Betraege setzt der Server aus dem Vergleich dazu.
   */
  schluessel: string;
  bestaetigt: boolean;
};

export type Zahlungsstand = 'vollstaendig' | 'rueckstand' | 'ueberzahlung' | 'offen';

export type Zahlungsmietverhaeltnis = {
  mietverhaeltnis_id: string;
  einheit_bezeichnung: string;
  hauptmieter: Mieter;
  /** Die Vorauszahlung laut Vertrag fuer den Zeitraum. Nicht schreibbar. */
  soll_cent: number;
  /**
   * Die eingegangene Summe. Null heisst: noch nicht eingetragen. Mit
   * `vollstaendig` steht hier der vereinbarte Betrag von heute.
   */
  ist_cent: number | null;
  /** ist minus soll. Positiv heisst Ueberzahlung. Null, solange ist fehlt. */
  differenz_cent: number | null;
  stand: Zahlungsstand;
  /**
   * Der Vermieter hat "vollstaendig gezahlt" erklaert (ADR 0303). Der Betrag
   * folgt dann dem vereinbarten, auch nach einer Berichtigung im Vertrag.
   */
  vollstaendig: boolean;
  /**
   * Die Vorauszahlung gilt als gezahlt, weil der Vermieter in den Finanzen die
   * ganze Miete des Jahres als vollstaendig gezahlt bestaetigt hat (ADR 0399,
   * Punkt 5). `vollstaendig` ist dann wahr, ohne Angabe hier im Schritt
   * Kosten; eine eigene Angabe hier geht vor. Die Oberflaeche sagt, woher.
   *
   * Freiwillig fuer den Nachbau; der Server schickt es immer.
   */
  vorauszahlung_aus_miete?: boolean;
  /**
   * Woher die Vorauszahlung stammt, mit der `soll_cent` im Zeitraum rechnet
   * (#919, #1150): aus allen Stufen, die die Mietzeit im Zeitraum beruehren.
   * Haben sie verschiedene Herkunft, `gemischt`; welche, sagt
   * `vorauszahlung_stufen`. Null: keine Stufe im Zeitraum. „laut Vertrag“
   * gehoert nur an `vertrag`.
   */
  vorauszahlung_herkunft: Vorauszahlungsherkunft | 'gemischt' | null;
  /** Die Stufen im Zeitraum, aelteste zuerst, je mit ihrer Herkunft. */
  vorauszahlung_stufen: Vorauszahlungsstufenherkunft[];
};

/**
 * Woher eine Stufe der Vorauszahlung stammt (#919, #1150), zusammengefasst
 * fuer die Anzeige:
 *
 *   vertrag     aus dem Vertrag, auch wenn der Vermieter einen Lesefehler
 *               berichtigt hat (`herkunft.art` `vertrag` oder `lesefehler`)
 *   abrechnung  aus einer eigenen (alten) Abrechnung: ihre angekuendigte
 *               Aenderung, bestaetigt nach ADR 0325
 *   schreiben   aus einem Schreiben, etwa einer Anpassung der Vorauszahlung
 *   eingabe     vom Vermieter eingetragen (`herkunft.art` `hand`)
 */
export type Vorauszahlungsherkunft = 'vertrag' | 'abrechnung' | 'schreiben' | 'eingabe';

/** Eine Stufe der Vorauszahlung mit ihrer Herkunft. */
export type Vorauszahlungsstufenherkunft = {
  gueltig_ab: string;
  /** Null: die Stufe sagt nichts ueber ihre Herkunft. */
  herkunft: Vorauszahlungsherkunft | null;
  /** Nur bei `abrechnung`: die eigene Abrechnung, aus der sie stammt. */
  aus_abrechnung: Personenherkunft | null;
};

export type Zahlungen = {
  ok: true;
  objekt_id: string;
  jahr: number;
  /** Solange falsch, traegt der Vermieter die Summe selbst ein. */
  bank_angebunden: boolean;
  mietverhaeltnisse: Zahlungsmietverhaeltnis[];
};

// --- Die Einnahmen des Zeitraums, ADR 0077 und ADR 0095 ----------------------
//
// Anders als Pruefung und Zahlungen haengt das hier an einer **Abrechnung**
// und nicht an Objekt und Jahr: die zwei Spalten aus Migration 0030 stehen an
// `abrechnung`, und die Zeile entsteht erst beim Festhalten (ADR 0054). Ohne
// gerechneten Stand gibt es nichts zu bestaetigen.
//
// Nicht zu verwechseln mit `Zahlungen` oben. Dort steht die **Vorauszahlung**
// je Mietverhaeltnis gegen den eingetragenen Eingang; hier steht, was im
// Zeitraum insgesamt hereinkommen sollte — Kaltmiete, sonstige Miete **und**
// beide Vorauszahlungen, anteilig ueber die Stufen. Weder Kaltmiete noch
// sonstige Miete gehen in eine Betriebskostenabrechnung ein; sie gehoeren
// allein in diesen Abgleich.

/**
 * Eine Zeile des Abgleichs, wortgleich `SollEinnahmen` des Rechenkerns.
 *
 * camelCase und nicht snake_case wie die Nachbarn: das ist das Ergebnis des
 * Kerns, unveraendert durchgereicht. Wer es hier umbenennt, bildet an einer
 * Stelle ab, die nichts entscheidet.
 */
export type Solleinnahme = {
  mietverhaeltnisId: string;
  /** Wohnung und Hauptmieter, zum Anzeigen. Nie eine Kennung. */
  bezeichnung: string;
  /** Tage im Zeitraum. Null heisst: lag gar nicht darin. */
  tage: number;
  /**
   * Die Grundmiete. Null ist hier **unbekannt** und nicht "nichts zu zahlen" —
   * `mieteBekannt` sagt, welches von beidem.
   */
  kaltmieteCent: number;
  mieteBekannt: boolean;
  vorauszahlungBetriebskostenCent: number;
  vorauszahlungHeizkostenCent: number;
  /**
   * Garage, Stellplatz, Keller, Moeblierungszuschlag. Null heisst hier
   * schlicht "keine" — anders als bei der Kaltmiete ist das Fehlen der
   * Normalfall und keine fehlende Angabe. Siehe ADR 0126.
   */
  sonstigeMieteCent: number;
  /** Kaltmiete, sonstige Miete und beide Vorauszahlungen. */
  gesamtCent: number;
};

export type SolleinnahmeWieImKern =
  Sicher<Gleich<Solleinnahme, import('./abrechnung/abrechnung.ts').SollEinnahmen>>;

/**
 * Ein Mietverhaeltnis, fuer das nicht gerechnet werden konnte.
 *
 * Bis zum 2026-09-20 nahm der erste solche Fall die ganze Ansicht weg: keine
 * Zeile, keine Summe, kein Haken, nur ein Satz mit einer Kennung darin. Jetzt
 * steht er neben den Zeilen, die in Ordnung sind. → ADR 0142, Issue #102
 */
export type Einnahmenluecke = {
  mietverhaeltnisId: string;
  /** Wohnung und Mieter, zum Anzeigen. Nie eine Kennung. */
  bezeichnung: string;
  /** Der Satz des Rechenkerns, unveraendert. Deutsch, mehrzeilig. */
  meldung: string;
};

export type Einnahmenansicht = {
  ok: true;
  /**
   * Der gespeicherte Stand, an dem der Haken steht. Null, wenn fuer den
   * Zeitraum noch keiner festgehalten ist: dann ist nichts bestaetigt, und
   * die erste Bestaetigung haelt ihn fest (ADR 0231).
   */
  abrechnung_id: string | null;
  zeilen: Solleinnahme[];
  /**
   * Was nicht gerechnet werden konnte. Leer ist der Normalfall.
   *
   * **Solange sie nicht leer ist, geht der Haken nicht.** Ein bestaetigter
   * Sollbetrag, dem eine Wohnung fehlt, ist zu niedrig und sieht richtig aus.
   *
   * **Heute ist sie immer leer, und das ist eine Staffelung.** Bei einer
   * Luecke gibt der Server gar keine Ansicht heraus, sondern die Absage
   * `nicht_rechenbar` mit dem Satz des Rechenkerns -- weil eine Liste ohne
   * die fehlende Wohnung, eine zu niedrige Summe darunter und ein Haken
   * daneben schlechter sind als eine ehrliche Absage. Das Feld steht schon
   * hier, damit die Oberflaeche es anbinden kann; sobald sie es anzeigt,
   * faellt die Sperre und die Liste fuellt sich.
   * → ADR 0142, Folgen vom 2026-09-20, Issue #102
   */
  luecken: Einnahmenluecke[];
  /**
   * Die Summe der `gesamtCent`, **vom Server** gerechnet.
   *
   * Die Oberflaeche addiert nicht (ADR 0045). Und was beim Bestaetigen in die
   * Spalte geht, ist genau diese Zahl — sonst stuende dort eine andere Summe
   * als die, die der Vermieter gesehen hat.
   */
  soll_cent: number;
  /** -> abrechnung.einnahmen_bestaetigt_am. Null: noch nicht bestaetigt. */
  bestaetigt_am: string | null;
  /**
   * -> abrechnung.einnahmen_bestaetigt_soll_cent.
   *
   * Steht hier etwas anderes als in `soll_cent`, hat sich seit dem Haken eine
   * Stufe geaendert und die Bestaetigung ist ueberholt. Den Vergleich zieht
   * die Oberflaeche; der Server nennt nur beide Zahlen.
   */
  bestaetigt_soll_cent: number | null;
};

export type Einnahmenantwort = Einnahmenansicht | Fehler;

/**
 * Der Rumpf von `PUT /api/abrechnungen/[id]/einnahmen`.
 *
 * Mit `fingerabdruck` (aus `Rechenansicht`) darf `[id]` auch `objekt:jahr`
 * sein: der Server haelt den Stand dann selbst fest, wenn das Ergebnis noch
 * dasselbe ist. ADR 0231.
 */
export type Einnahmenbestaetigung = { bestaetigt: boolean; fingerabdruck?: string };

export type Zahlungseingang = {
  mietverhaeltnis_id: string;
  /**
   * Null loescht die bestaetigte Summe. Mit `vollstaendig: true` wird er
   * nicht gelesen und darf fehlen.
   */
  ist_cent?: number | null;
  /**
   * "Vollstaendig gezahlt" (ADR 0303): als geleistet gilt der vereinbarte
   * Betrag, der jeweils gilt. Schliesst `ist_cent` aus.
   */
  vollstaendig?: boolean;
};

/**
 * Zeilen der Kostenliste, die im Brief eine Zeile sind (#1196, ADR 0371).
 * `erste` ist die Zeile, an deren Stelle die Gruppe steht; `ids` alle Zeilen,
 * die erste zuerst; `summe_cent` die Summe ihrer Betraege, im Kern addiert.
 */
export type Kostengruppe = { erste: string; ids: string[]; summe_cent: number };

/**
 * Eine Kostenzeile, wie die Abrechnung sie zeigt.
 *
 * Je Kostenposition eines Belegs und nicht je Kostenart summiert: so gibt der
 * Rechenkern sie herein, und so laesst sich ein Betrag zu seiner Rechnung
 * zurueckverfolgen. Der Schluessel ist der **wirksame**: eine Kostenart mit
 * Klaerungsbedarf, die der Vermieter als nicht umlagefaehig beantwortet hat,
 * schlaegt den am Beleg gewaehlten (`wirksamerSchluessel` in lib/rechnen.ts).
 */
export type Abrechnungsposition = {
  /** Die Kennung der Kostenposition. */
  id: string;
  beleg_id: string;
  kostenart_code: string;
  kostenart: string;
  lieferant: string;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  betrag_cent: number;
  /**
   * null heisst: noch nicht festgelegt. Seit ADR 0254 ein gueltiger Zustand
   * einer bestaetigten Rechnung; die Abrechnung haelt dann an.
   */
  umlageschluessel: Umlageschluessel | 'nicht_umlagefaehig' | null;
  umlagefaehig: boolean;
  /** `beleg.vom_nutzer_geprueft`. */
  geprueft: boolean;
  /**
   * Die Rechnung ist ohne Karte uebernommen und noch ungeprueft (ADR 0315,
   * Punkt 2): `geprueft` ist falsch, aber die Zeile zaehlt. Die Oberflaeche
   * zeigt sie mit "klar gelesen" und Stift (ADR 0306, Punkt 4). Freiwillig,
   * weil der Uebungsbestand sie nicht baut; der Server schickt es immer.
   */
  ungeprueft_uebernommen?: boolean;
  /**
   * Die Zeile gehoert mit anderen zu einer Zeile im Brief (#1196): gleiche
   * Kostenart, gleicher Schluessel, gleiche Bezugsgroesse (ADR 0371). Die
   * Kostenliste zeigt die Gruppe als eine Zeile mit der Summe aus dem Kern;
   * ein Schluessel gilt fuer alle ihre Zeilen. Fehlt oder null: die Zeile
   * steht fuer sich. Freiwillig, weil der Nachbau es nicht baut.
   */
  gruppe?: Kostengruppe | null;
  /**
   * Die gesammelte Durchsicht der Schluessel, ADR 0254. Freiwillig, weil der
   * Uebungsbestand in `app/anbindung/mock.ts` sie nicht baut; der Server
   * schickt sie immer.
   *
   * Woher der Schluessel stammt: `eigene_abrechnung` (aus der alten Abrechnung
   * uebernommen), `vermieter`, oder null ohne Schluessel. Wird weiter
   * angezeigt (ADR 0368, Punkt 4).
   */
  schluessel_herkunft?: Schluesselherkunft | null;
  /**
   * Wann der Schluessel durchgesehen wurde.
   *
   * @deprecated Seit ADR 0368 wird nichts mehr durchgesehen: ein Schluessel
   * gilt mit der Uebernahme der Rechnung als durchgesehen. Damit eine Anzeige,
   * die das Feld noch liest, nicht "bitte durchsehen" sagt, steht an jeder
   * uebernommenen Rechnung ein Zeitpunkt: der gespeicherte, sonst der der
   * Uebernahme ohne Karte, sonst der der Bestaetigung der Umlage, sonst der
   * der Abfrage. Null nur an einer noch nicht uebernommenen Rechnung.
   */
  schluessel_durchgesehen_am?: string | null;
  /**
   * Was fuer diese Kostenart vorbelegt waere, aus der bestaetigten Praxis oder
   * der alten Abrechnung, und was der Katalog anbietet. Fuer die Durchsicht,
   * vor allem bei einer Zeile ohne Schluessel.
   */
  vorlage?: Schluesselvorlage;
  /**
   * Wie der Katalog die Kostenart einstuft: `ja`, `nein` (nie umlagefaehig,
   * etwa Instandhaltung) oder `klaerung_erforderlich` (oft steckt ein nicht
   * umlagefaehiger Teil darin, etwa Reparaturen in der Hausmeisterrechnung).
   * ADR 0288, Issue #670. Freiwillig aus demselben Grund wie oben.
   */
  kostenart_umlagefaehigkeit?: 'ja' | 'nein' | 'klaerung_erforderlich';
  /**
   * Der Pruefhinweis der Kostenart, wo der Katalog einen hat, sonst null:
   * bei jeder Kostenart mit Klaerungsbedarf und bei einzelnen umlagefaehigen
   * (Wartung der Rauchwarnmelder). Ein Hinweis an der Zeile, der nichts
   * sperrt und nichts verlangt (ADR 0288). `text` ist der Satz aus dem
   * Katalog, `rechtsgrundlage` die Angabe daneben. Beides ist Fachwissen und
   * nicht anwaltlich geprueft; `geprueft` sagt es, damit die Seite es sagen
   * kann.
   */
  pruefhinweis?: { text: string; rechtsgrundlage: string | null; geprueft: false } | null;
  /**
   * Wann der Vermieter bestaetigt hat, dass diese Zeile verteilt wird, obwohl
   * ihre Kostenart nie umlagefaehig ist. Null: nicht bestaetigt. Nur von
   * Bedeutung bei `kostenart_umlagefaehigkeit: 'nein'`; siehe das Hindernis
   * `nicht_umlagefaehig_verteilt`.
   */
  umlage_bestaetigt_am?: string | null;
  /**
   * Die Antwort des Vermieters auf die Rueckfrage zur Umlagefaehigkeit, bei
   * `kostenart_umlagefaehigkeit: 'klaerung_erforderlich'` (ADR 0317). Null:
   * keine Rueckfrage, oder vor Migration 0100 bestaetigt. Wechselt der
   * Schluessel in der Durchsicht, zieht der Server sie nach. Freiwillig aus
   * demselben Grund wie oben; der Server schickt sie immer.
   */
  klaerung_antwort?: Klaerungsantwort | null;
};

/**
 * Ein Entwurf, abgeleitet aus den Belegen eines Objekts und Jahres.
 *
 * Es ist **keine Zeile in `abrechnung`**: die entsteht erst beim Festhalten
 * (ADR 0054). Der Entwurf ist die Sicht auf das, was da ist, und die Kennung
 * ist deshalb `objekt:jahr` und keine uuid.
 */
export type Abrechnungsentwurf = {
  /** `objekt:jahr`. */
  id: string;
  objekt_id: string;
  objekt_bezeichnung: string;
  jahr: number;
  /**
   * Der Name der Abrechnung: "2025" fuer ein Kalenderjahr, "2025/2026", wenn
   * der Zeitraum nicht am 1. Januar beginnt (ADR 0369, Punkt 5). Fuer Liste,
   * Kopf und Objektseite; die Oberflaeche rechnet ihn nicht. `id` und `jahr`
   * bleiben beim Jahr, in dem der Zeitraum beginnt.
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  jahr_bezeichnung?: string;
  anzahl_einheiten: number;
  zeitraum_von: string;
  zeitraum_bis: string;
  /**
   * Die Frist wie in `Pruefung`, aus derselben Funktion (`fristZu` in
   * lib/server/pruefung.ts). Seit Issue #491 hier, damit eine Seite mit
   * vielen Haeusern nicht je Haus eine Pruefung laden muss.
   */
  frist_ende: string;
  frist_abgelaufen: boolean;
  /** Negativ, wenn die Frist vorbei ist. */
  tage_bis_frist: number;
  /**
   * Ob der Zeitraum zu Ende ist, nach deutscher Zeit wie in `Pruefung`
   * (`heute`, lib/server/heute.ts). Fuer die Reihenfolge der Liste: beendete
   * Zeitraeume zuerst (Issue #1040, ADR 0369 Punkt 5), ohne dass die
   * Oberflaeche `zeitraum_bis` mit der Uhr des Browsers vergleicht.
   * Freiwillig nur fuer einen Nachbau ohne es.
   */
  zeitraum_beendet?: boolean;
  /** Der Zustand des festgehaltenen Standes, sonst `entwurf`. */
  status: Freigabe;
  /**
   * Ob die Abrechnung abgeschlossen ist: jedes Mietverhaeltnis des geltenden
   * Standes hat eine freigegebene Fassung, und bei keinem ist eine neue in
   * Arbeit. Der Versand zaehlt nicht. ADR 0283, Issue #643.
   *
   * Nicht dasselbe wie `status`: der meint den Rechenstand und bleibt
   * `entwurf`, auch wenn alles freigegeben ist. Startseite, Liste und Kopf
   * lesen den Abschluss hier und zaehlen nicht selbst (ADR 0045).
   */
  abgeschlossen: boolean;
  /** Die Kennung des festgehaltenen Standes, falls es einen gibt. */
  abrechnung_id: string | null;
  positionen: Abrechnungsposition[];
  /**
   * Die umlagefaehigen Kosten gesamt, in Cent. Issue #511.
   *
   * Aus derselben Auswahl wie die Abrechnung (`zeilenDerAbrechnung` in
   * lib/server/abrechnung.ts) und **nicht** die Summe der Positionen mit
   * `umlagefaehig`: nur bestaetigte Belege, und eine Heizkostenzeile des
   * Hausgelds, die der Messdienst deckt, zaehlt nicht (ADR 0259). Zeilen ohne
   * Schluessel zaehlen nicht, sie halten die Abrechnung an (ADR 0254). Vor dem
   * Vorwegabzug (ADR 0148). Rechnet die Abrechnung, ist es `gesamtCent -
   * nichtUmlagefaehigCent` des Rechenkerns.
   *
   * Die Oberflaeche zeigt diese Zahl und addiert nicht selbst (ADR 0045).
   */
  umlagefaehig_gesamt_cent: number;
  /**
   * Die Vorwegabzuege gesamt, in Cent; 0 ohne Abzug. Issue #511, Festlegung
   * von Lasse am 2026-10-02.
   *
   * Was die Abrechnung vor der Umlage abzieht, weil es die gewerbliche Einheit
   * traegt (ADR 0148): die Summe der auf die gezaehlten Zeilen verteilten
   * Abzuege, aus derselben Verteilung wie die Rechnung (`verteileVorwegabzug`
   * in lib/server/abrechnung.ts). `umlagefaehig_gesamt_cent` minus dieses Feld
   * ist, was auf die Wohnungen umgelegt wird. Ein Abzug ueber den Kosten
   * seiner Kostenart zaehlt nicht; die Abrechnung haelt dann an.
   */
  vorwegabzug_gesamt_cent: number;
  /**
   * Positionen, die dieselbe Rechnung sein koennten (ADR 0130, ADR 0178).
   * Gerechnet ueber **alle** Positionen, auch die nicht umgelegten: welche
   * davon noch etwas verlangen, entscheidet die Oberflaeche, damit der Befund
   * mit "nicht umlegen" von selbst geht. Ein Verdacht, keine Sperre.
   */
  doppelbefunde: Doppelbefund[];
  /**
   * Ob zu jeder Kostenart der letzten Abrechnung eine Rechnung in diesem
   * Zeitraum zaehlt (ADR 0406, Punkt 2; lib/erstellbar.ts). Null ohne letzte
   * Abrechnung.
   */
  vorjahresarten_belegt: boolean | null;
  /** Drei Monate nach dem Ende des Zeitraums: spaetestens dann gilt sie als erstellbar. */
  nachfrist_ende: string;
};

export type Entwurfsliste = { ok: true; entwuerfe: Abrechnungsentwurf[] };

// --- Die eigene Betriebskostenabrechnung, ADR 0098 und ADR 0146 --------------
//
// Vier Zugaenge, zwei Paare: `abrechnungsvorschlag` / `abrechnungUebernehmen`
// je Blatt, `umlagepraxisVorschlag` / `umlagepraxisBestaetigen` je Haus und
// Jahr.
//
// **Warum sie erst seit dem 2026-09-20 hier stehen.** Sie wohnten in
// `lib/server/eigene-abrechnung.ts`, und `app/**` darf von dort nichts holen
// (ADR 0045). Die Oberflaeche fuehrte deshalb rund ein Dutzend Typen von Hand
// nach — und genau das ist der Fall, gegen den ADR 0045 den Vertrag gesetzt
// hat: ein umbenanntes Feld faellt der Abschrift nicht auf, kommt als
// `undefined` an und steht als "—" auf dem Bildschirm.
//
// Die Abschrift lief bereits auseinander, an zwei Stellen und in beide
// Richtungen: `bezugsgroesse_gesamt_text` kam am 2026-09-20 in den Eingang und
// fehlte drueben, und die Fundstelle war drueben enger als hier.
//
// Der Server reicht sie aus dieser Datei weiter, statt sie zu fuehren; seine
// Routen und Funktionen bleiben unveraendert. → Issue #112, ADR 0146
//
// Die Antworten tragen `ok: true` wie ueberall in dieser Datei. Die
// Oberflaeche zieht es beim Weiterreichen ab: sie bekommt es zwar, aber
// verlassen soll sie sich auf die Huelle nicht.

/** Eine Kostenart des Blattes, samt Deutung. Nichts davon ist entschieden. */
export type Vorschlagsposition = {
  /** Woertlich vom Blatt. */
  kostenart_text: string;
  /** Der gedeutete Katalogcode. Null: keine Zuordnung, der Vermieter waehlt. */
  kostenart_code: string | null;
  /** Nicht leer heisst: der Text passt auf mehrere, und keiner ist entschieden. */
  kostenart_mehrdeutig: string[];
  /**
   * Die vorangekreuzten Kostenarten (ADR 0286): bei genau einer Kostenart
   * dieselbe wie `kostenart_code`, bei einer Sammelzeile jede erkannte
   * ("Heizung/Wasser" -> heizung und wasserversorgung). Leer: nichts gesetzt,
   * die Wahl ist offen. Freiwillig, weil der Nachbau es nicht liefert; der
   * Server schickt es immer.
   */
  kostenart_codes?: string[];
  /**
   * Ein Satz fuer den Vermieter, warum es keinen Vorschlag gibt: unbekannte
   * Bezeichnung, Sammelzeile, oder ein Wort, das bekanntermassen mehreres
   * meint. Null, wo ein Vorschlag steht. ADR 0214.
   *
   * Wahlweise, damit der Nachbau in `app/anbindung/mock.ts` nicht in derselben
   * Einreichung nachziehen muss; der Server schickt ihn immer.
   */
  kostenart_warum?: string | null;
  schluessel_text: string | null;
  schluessel: Umlageschluessel | null;
  schluessel_mehrdeutig: Umlageschluessel[];
  /** Warum nicht gedeutet wurde, wo es eine gemessene Begruendung gibt. */
  schluessel_warum: string | null;
  /**
   * Gesetzt, wenn das Blatt einen Verteilerschluessel nennt, den das System
   * noch nicht abbilden kann, etwa „nach Garage“ fuer einen Teil der Einheiten
   * (ADR 0400, Punkt 5; #941). `schluessel` ist dann null und wird auch nicht
   * aus der Praxis des Objekts vorbelegt; `schluessel_warum` traegt den Satz
   * zur Kennung (Platzhalter). Eine Wahl des Vermieters an dieser Zeile lernt
   * die Praxis nicht (`ausgelassen`, Grund `schluessel_nicht_moeglich`).
   * Wahlweise, damit der Nachbau nicht nachziehen muss; fehlt sonst.
   */
  schluessel_kennung?: 'schluessel_noch_nicht_moeglich';
  grundanteil_hundertstel: number | null;
  gesamt_cent: number | null;
  betrag_einheit_cent: number | null;
  /**
   * Die beiden Haelften der Verhaeltnisangabe, woertlich vom Blatt:
   * "76,00 m2" **von** "435,00 m2". Der Vorschlag traegt beide.
   */
  bezugsgroesse_gesamt_text: string | null;
  bezugsgroesse_einheit_text: string | null;
};

/**
 * Antwort auf `abrechnungsvorschlag(id)`: das gelesene Blatt zur Durchsicht.
 *
 * Legt nichts an und kostet nichts. Betraege in Cent, Flaechen und Personen in
 * Hundertsteln, Daten als JJJJ-MM-TT.
 */
// --- Die Aenderung der Vorauszahlung aus der eigenen Abrechnung, ADR 0325 ---

/** Die beiden monatlichen Vorauszahlungen, in Cent. Null: nicht genannt, bleibt. */
export type Vorauszahlungsbetraege = { betriebskosten_cent: number | null; heizkosten_cent: number | null };

/**
 * Eine Aenderung der Vorauszahlung, die eine eigene Abrechnung ausspricht
 * ("ab der Mietzahlung fuer August 2025 von 200 EUR auf 240 EUR"). ADR 0325.
 *
 * Berechnet bei jedem Laden, nie gespeichert (Punkt 8). `stand`:
 *
 * - `vorschlag`: das Mietverhaeltnis der Abrechnung steht fest
 *   (`mietverhaeltnis_id`). Der Vermieter bestaetigt mit einem Klick
 *   (`vorauszahlungsaenderungBestaetigen`); erst dann entsteht die Stufe.
 *   Fehlt `gilt_ab`, traegt er den Tag dabei ein.
 * - `aufgabe`: kein passendes Mietverhaeltnis; `satz` sagt warum.
 *   `waehlbar` sind die Mietverhaeltnisse des Hauses der Abrechnung, aus
 *   denen er ausdruecklich waehlen kann (`von_hand`). Leer, wenn kein Haus
 *   feststeht.
 * - `eingetragen`: aus dieser Abrechnung ist schon eine Anpassung entstanden
 *   (`mietanpassung_id`).
 * - `schon_erfasst`: am Mietverhaeltnis gelten an diesem Tag schon genau die
 *   neuen Betraege, etwa von Hand eingetragen. Nichts zu tun.
 *
 * Offen sind `vorschlag` und `aufgabe`; nur sie stehen in der Liste
 * (`vorauszahlungsaenderungenLesen`).
 */
export type Vorauszahlungsaenderung = {
  /** Der Kopf der eigenen Abrechnung. */
  beleg_id: string;
  stand: 'vorschlag' | 'aufgabe' | 'eingetragen' | 'schon_erfasst';
  /** Ab wann die neue Vorauszahlung gilt, wie gelesen; null, wenn kein Tag gelesen ist. */
  gilt_ab: string | null;
  /** Die neuen monatlichen Betraege, wie gelesen. */
  neu: Vorauszahlungsbetraege;
  /** Die bisherigen laut Blatt, als Gegenprobe; nie zum Rechnen. */
  alt_laut_blatt: Vorauszahlungsbetraege;
  /** Was am Mietverhaeltnis an `gilt_ab` gilt. Null ohne Mietverhaeltnis oder ohne Tag. */
  bisher: Vorauszahlungsbetraege | null;
  /** Der Satz oder die Zeile mit alt und neu, woertlich vom Blatt. */
  fundstelle: string | null;
  objekt_id: string | null;
  einheit_id: string | null;
  mietverhaeltnis_id: string | null;
  waehlbar: string[];
  /** Was ist, in einem Satz: der Vorschlag, oder warum es eine Aufgabe ist. */
  satz: string;
  /** Etwa: der bisherige Betrag laut Blatt weicht von dem am Mietverhaeltnis ab. */
  hinweise: string[];
  mietanpassung_id: string | null;
};

/**
 * Was der Vermieter beim Bestaetigen schickt. ADR 0325, Punkt 5 und 7.
 *
 * `mietverhaeltnis_id` ist das vorgeschlagene; bei einer Aufgabe eines aus
 * `waehlbar`, dann mit `von_hand: true`. `gilt_ab` und die Betraege nur, wenn
 * er sie aendert; fehlen sie, gilt das Gelesene.
 */
export type VorauszahlungsaenderungEingabe = {
  mietverhaeltnis_id: string;
  von_hand?: boolean;
  gilt_ab?: string;
  betriebskosten_neu_cent?: number | null;
  heizkosten_neu_cent?: number | null;
};

export type VorauszahlungsaenderungEingetragen = {
  ok: true;
  beleg_id: string;
  mietverhaeltnis_id: string;
  mietanpassung_id: string;
  gilt_ab: string;
};

/** Die offenen Aenderungen aller eigenen Abrechnungen: Vorschlaege und Aufgaben. ADR 0325, Punkt 8. */
export type Vorauszahlungsaenderungen = { ok: true; offen: Vorauszahlungsaenderung[] };

/**
 * Eine Einheit, wie sie im Zeitraum einer Abrechnung belegt war. ADR 0391,
 * Issue #918. Der Server rechnet mit den Daten; die Oberflaeche setzt nur den
 * Text.
 *
 * `stand`:
 * - `vermietet`: mindestens ein Mietverhaeltnis laeuft im Zeitraum; `mieter`
 *   nennt dessen Mieter. Laufen mehrere und trifft der Name vom Blatt genau
 *   eines, nur dessen.
 * - `leerstand`: keines laeuft, aber eines endete davor und ein anderes begann
 *   danach. Leerstand ist die Luecke zwischen zwei Mietverhaeltnissen.
 * - `ohne_mietverhaeltnis`: keines laeuft, und eine Luecke ist es nicht; etwa,
 *   weil der Vertrag nie hochgeladen wurde. Dann steht nur die Lage da.
 * - `ohne_zeitraum`: die Abrechnung nennt keinen Zeitraum; `mieter` ist leer.
 */
export type EinheitImZeitraum = {
  einheit_id: string;
  objekt_id: string;
  /** Die Bezeichnung der Einheit, etwa „EG links“. */
  lage: string;
  /** Je Mieter „Vorname Nachname“, in der Reihenfolge des Mietbeginns. */
  mieter: string[];
  stand: 'vermietet' | 'leerstand' | 'ohne_mietverhaeltnis' | 'ohne_zeitraum';
};

export type Abrechnungsvorschlag = {
  ok: true;
  beleg_id: string;
  seitenzahl: number | null;
  objekt_id: string | null;
  /**
   * Welches Objekt die Anschrift auf der Abrechnung erkennen laesst, solange
   * am Dokument keines steht (`objekt_id` null), in der Form aus ADR 0294:
   * sicher, nicht sicher oder mehrere, mit Grund. Issue #729.
   *
   * Null heisst eines von zweien, zu unterscheiden an `objekt_id`: am Dokument
   * steht schon ein Objekt (`objekt_id` gesetzt, es gilt), oder der Bestand
   * liess sich nicht lesen (`objekt_id` null). Ist keine Anschrift gelesen,
   * ist es nicht null, sondern `nicht_sicher` ohne Kandidat, mit dem Satz.
   *
   * Die Seite belegt das Feld "Objekt" nur bei `sicher` mit `kandidat` vor,
   * auch mit einer Abweichung von Postleitzahl, Ort oder Strasse, die dann
   * daneben steht (Lasse, 2026-10-05: "A wie bisher"). Bei `nicht_sicher`
   * bleibt es leer, und `satz` nennt den Kandidaten und beide Werte. Ohne
   * Pruefseite wird strenger uebernommen (ADR 0279, `hausOhnePruefseite`).
   *
   * Freiwillig, weil der Nachbau es nicht liefert; der Server schickt es immer.
   */
  objekt_erkennung?: Erkennung | null;
  /**
   * Nur ohne Objekt am Dokument: warum der Server die Abrechnung keinem Objekt
   * zuordnet, nach derselben Regel wie im Stapel von „Objekt anlegen“ und
   * ohne Karte (ADR 0485, Punkt 4; ADR 0491), mit Kennung und Satz aus dem
   * Katalog. Etwa beim Nachbarhaus, das nicht angelegt ist, wo
   * `objekt_erkennung` nur „passt vermutlich zu“ einem anderen sagt. Null mit
   * Objekt am Dokument, wenn die Regel ein Objekt ergibt, oder wenn sich kein
   * Grund feststellen laesst. Optional, damit ein Nachbau ohne das Feld
   * gueltig bleibt; der Server liefert es immer.
   */
  ohne_objekt_grund?: { kennung: Stapelgrund; satz: string } | null;
  /**
   * Die Personen der Wohnung, wie die Zeilen nach Personen sie nennen, in
   * Hundertsteln, auch mit Nachkommastellen (81 fuer „0,81 Pers.“). Wie die
   * Summe des Hauses aufs Jahr gerechnet, und zum Zeigen daneben, damit diese
   * nicht nach Koepfen aussieht. Null, wenn keine Zeile nach Personen verteilt
   * oder die Zeilen verschiedene Zahlen nennen. ADR 0335, Punkt 4, Issue #919.
   */
  personen_einheit_hundertstel?: number | null;
  /**
   * Nur wenn die Abrechnung keine Personen im Objekt nennt und das Objekt
   * feststeht (am Dokument, oder `objekt_erkennung` sicher): was die erfassten
   * Mietverhaeltnisse dieses Objekts im Abrechnungszeitraum zusammen nennen.
   * Issue #731, ADR 0305.
   *
   * `art`: `fest` - an jedem Tag dieselbe Summe, sie ist `hundertstel`;
   * `wechselnd` - die Summe aendert sich im Zeitraum, kein Vorschlag;
   * `luecke` - ein laufendes Mietverhaeltnis hat an einem Tag keine Zahl;
   * `keine` - kein geprueftes Mietverhaeltnis im Zeitraum, nur ungepruefte.
   * `nur_erfasste`: die Summe gilt nur fuer die erfassten Einheiten - die
   * Abrechnung nennt nicht genau so viele Einheiten wie der Bestand, eine
   * Einheit hat keinen geprueften Vertrag im Zeitraum oder wird nicht
   * vermietet, oder ein ungepruefter Vertrag liegt vor (ADR 0305, Punkt 6).
   * `ungepruefte`: Vertraege, die automatisch uebernommen und noch nicht
   * abgehakt sind (ADR 0206). Sie zaehlen nicht und stehen hier mit der
   * Anschrift aus ihrer Lesung, damit der Vermieter sie erkennt (ADR 0305,
   * Punkt 5).
   *
   * Ob gefragt wird, entscheidet die Seite an den Schluesseln der Zeilen:
   * nur wenn eine nach Personen verteilt wird. Sonst null. Freiwillig, weil
   * der Nachbau es nicht immer liefert.
   */
  personen_aus_vertraegen?: {
    objekt_id: string;
    art: 'fest' | 'wechselnd' | 'luecke' | 'keine';
    hundertstel: number | null;
    vertraege: number;
    nur_erfasste: boolean;
    ungepruefte: Array<{
      mietverhaeltnis_id: string;
      beleg_id: string;
      anschrift: { strasse: string | null; hausnummer: string | null; plz: string | null; ort: string | null };
    }>;
  } | null;
  /**
   * Dieselbe Datei liegt schon als anderes Dokument im Konto, oder ist in
   * einem anderen Objekt schon uebernommen. Wie `Beleg.dieselbe_datei`, fuer
   * den Pruefbildschirm. Issue #436. Freiwillig, weil der Nachbau es nicht
   * liefert; der Server schickt es immer.
   */
  dieselbe_datei?: DieselbeDatei | null;
  /** Wie `Beleg.abgeloest_durch_jahr`, fuer den Pruefbildschirm. ADR 0271. */
  abgeloest_durch_jahr?: number | null;
  /** Wie `Beleg.abrechnung_im_archiv`. ADR 0391. Freiwillig; der Server schickt es immer. */
  im_archiv?: boolean;
  /**
   * Zu welchen Objekten die gelesene Anschrift passt, nach derselben Regel wie
   * `Beleg.erkanntes_objekt_id` (ADR 0391): ein Objekt, sicher erkannt ohne
   * abweichende Strasse oder Postleitzahl, oder alle, auf die sie gleich gut
   * passt. Leer: sie passt zu keinem. Null: keine Anschrift gelesen, oder die
   * Objekte liessen sich nicht lesen.
   *
   * **Wer ein Objekt waehlt, das hier nicht steht, schickt beim Uebernehmen
   * `objekt_trotz_anschrift: true` mit**, nachdem der Vermieter ausdruecklich
   * bestaetigt hat, dass die Abrechnung trotzdem dazugehoert. Sonst weist der
   * Server mit `anschrift_weicht_ab` ab. Bei null fragt er nicht.
   * Freiwillig; der Server schickt es immer.
   */
  anschrift_passt_zu?: string[] | null;
  /**
   * Je Einheit aller Objekte (ohne Garagen), wer sie im Nutzungszeitraum dieser
   * Abrechnung bewohnte, fuer die Auswahl der Einheit (Issue #918, Notiz 42):
   * nie der heutige Mieter, sondern der aus dem Zeitraum. Ohne Nutzungszeitraum
   * gilt der Abrechnungszeitraum. Den Text („Mieter – Lage“) setzt die
   * Oberflaeche. ADR 0391. Freiwillig; der Server schickt es immer.
   */
  einheiten_im_zeitraum?: EinheitImZeitraum[];
  ist_eigene_abrechnung: boolean;
  /**
   * Wer die Abrechnung erstellt hat, woertlich vom Briefkopf.
   *
   * **Und ausdruecklich keine Sperre.** ADR 0098 sah vor, die Uebernahme
   * abzuweisen, wenn der Absender nicht der Vermieter ist. Gemessen an den
   * neun echten Blaettern haelt das nicht: dort steht die Hausverwaltung, die
   * fuer die Gesellschaft schreibt, und ein Namensvergleich gegen das Profil
   * wiese alle neun ab. Der Absender wird deshalb **gezeigt** und die
   * Gegenprobe daneben genannt; entscheiden tut der Vermieter.
   */
  absender: string | null;
  /** Null heisst: einer von beiden fehlt, es ist nichts zu vergleichen. */
  absender_wie_profil: boolean | null;
  objekt_strasse: string | null;
  objekt_hausnummer: string | null;
  objekt_plz: string | null;
  objekt_ort: string | null;
  einheit_bezeichnung: string | null;
  /**
   * Die Wohnung des Hauses, die das Blatt nennt, als Vorschlag fuer die Karte
   * (#784). Mit ihr laesst sich eine Direktzuordnung ("Direktzuord.") gleich
   * der richtigen Wohnung zuordnen. Null, wenn kein Haus feststeht oder keine
   * Wohnung eindeutig ist. Gesetzt wird die Wohnung nur vom Vermieter
   * (ADR 0206); ohne Blick waehlt der Server keine. Wahlweise, damit der
   * Nachbau nicht nachziehen muss.
   */
  einheit_vorschlag?: string | null;
  /**
   * Dieselbe Wohnung in der Form aus ADR 0294: sicher, nicht sicher oder
   * mehrere, mit Grund. Die eine Regel fuer die Wohnung (`erkenneWohnung`,
   * Zweck `zuordnen`, Issue #740), aus derselben Suche wie
   * `einheit_vorschlag`: `sicher` genau dann, wenn dort eine Einheit steht,
   * und es ist dieselbe. Ein eigenes Feld daneben und keine Erweiterung von
   * `einheit_vorschlag`, weil das eine Kennung ist und eine andere Form
   * nicht additiv waere; so stehen auch `objekt_id` und `objekt_erkennung`
   * nebeneinander.
   *
   * - `sicher`: vorbelegen, `satz` darunter; eine Abweichung steht daneben,
   *   wo die Wohnung nur als einzige des Objekts oder hinter einer
   *   Nutzernummer erkannt ist.
   * - `nicht_sicher` mit `kandidat`: leer lassen, die naechstliegende
   *   Wohnung mit einem Klick anbieten, `abweichungen` nennt beide Werte.
   * - `nicht_sicher` ohne `kandidat`: das Objekt hat keine Einheit (die
   *   Abrechnung legt keine an; ein Widerspruch macht hier keine
   *   Kandidatin ungueltig).
   * - `mehrere`: `kandidaten` oben in der Auswahl.
   *
   * `sonst` ist `anderes_waehlen`: aus einer Abrechnung entsteht keine
   * Einheit. Null wie `einheit_vorschlag`: kein Objekt steht fest, oder die
   * Einheiten liessen sich nicht lesen. Wahlweise, damit der Nachbau nicht
   * nachziehen muss; der Server schickt es immer.
   */
  einheit_erkennung?: Wohnungserkennung | null;
  /**
   * Woran `einheit_erkennung` die Wohnung sicher erkannt hat: an der
   * Bezeichnung (ADR 0294) oder am Namen des Mieters vom Blatt (ADR 0324).
   * Null, wenn sie nicht sicher ist. **Fuer die Messung, nicht zum Zeigen**
   * (ADR 0324, Punkt 7). Freiwillig; der Server schickt es immer.
   */
  einheit_grund?: 'bezeichnung' | 'name' | null;
  /**
   * Eine Aenderung der Vorauszahlung, die die Abrechnung ausspricht, als
   * Vorschlag oder Aufgabe (ADR 0325). Null, wenn das Blatt keine ausspricht.
   * Freiwillig; der Server schickt es immer.
   */
  vorauszahlungsaenderung?: Vorauszahlungsaenderung | null;
  zeitraum_von: string | null;
  zeitraum_bis: string | null;
  /**
   * Der Zeitraum, fuer den dieser Mieter abgerechnet wird, wenn die Abrechnung
   * nur einen Teil des Abrechnungszeitraums gilt (Mieterwechsel). Beide oder
   * keiner; leer heisst der ganze Abrechnungszeitraum. ADR 0272, Issue #632.
   */
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
  erstellt_am: string | null;
  gesamtflaeche_hundertstel: number | null;
  personen_gesamt_hundertstel: number | null;
  einheiten_gesamt: number | null;
  bezugsgroesse_einheit_hundertstel: number | null;
  /**
   * Die Miteigentumsanteile des Hauses und der Wohnung, wie die Abrechnung sie
   * nennt, in Zehntausendsteln (207,5 sind 2.075.000). Eine Lesung, an Haus
   * und Wohnung nur ein Vorschlag (ADR 0300). Null, wenn das Blatt keine
   * nennt; fehlt in aelteren Staenden.
   */
  miteigentumsanteile_gesamt_zehntausendstel?: number | null;
  miteigentumsanteil_einheit_zehntausendstel?: number | null;
  /**
   * Die Kosten dieser Wohnung zusammen, wie sie auf dem Blatt stehen
   * ("Ihre Gesamtkosten"), gelesen und nicht addiert. ADR 0279. Fehlt in
   * aelteren Lesungen. Freiwillig wie die Felder unten.
   */
  gesamtkosten_cent?: number | null;
  vorauszahlung_cent: number | null;
  saldo_cent: number | null;
  positionen: Vorschlagsposition[];
  /**
   * Seit Issue #622 mit dem beantwortbaren Hinweis `abrechnung_anderer_absender`
   * (ADR 0256), samt Schluessel und Antwort.
   */
  befunde: Abrechnungsbefund[];
  /**
   * Der Absender ist geklaert: er passt zum Profil, oder der Vermieter hat
   * geantwortet, wer es ist. Seit ADR 0389 gilt die Antwort je Absender in
   * allen Abrechnungen (Liste bekannter Namen, `absender_abgleich.rolle`).
   * Null, wenn es nichts zu vergleichen gibt. Issue #622. Freiwillig wie
   * darunter.
   */
  absender_geklaert?: boolean | null;
  /**
   * Wer der Absender ist, vom Server verglichen (ADR 0389, #918 Notiz 37):
   * gegen die Profildaten und die Liste bekannter Namen. Bei der Rolle
   * `fremd` ist es nicht die Abrechnung des Vermieters. Null, wenn kein
   * Absender gelesen ist. Freiwillig wie darunter; der Server schickt es immer.
   */
  absender_abgleich?: Namensabgleich | null;
  /** Die Zusammenfassung des Blattes (ADR 0279). Freiwillig wie darunter. */
  zusammenfassung?: Abrechnungszusammenfassung | null;
  /**
   * Nach der Uebernahme: was gespeichert ist. Die Anzeige zeigt dann diese
   * Werte und nicht die gelesenen darueber (Issue #621). Null, solange nicht
   * uebernommen. Freiwillig wie darunter.
   */
  gespeichert?: GespeicherteAbrechnung | null;
  konfidenz: number;
  /** Was die Vollstaendigkeitspruefung des Feldverzeichnisses vermisst. */
  fehlend: { feld: string; wozu: string }[];
  /**
   * Wo jeder gelesene Wert auf dem Blatt steht, als Kasten in Prozent.
   *
   * Der Schluessel ist derselbe wie bei den Befunden — 'absender',
   * 'abrechnungszeitraum', 'kostenart.3' —, sodass die Oberflaeche Wert,
   * Befund und Rahmen nebeneinanderlegen kann, ohne eine dritte Benennung
   * einzufuehren (ADR 0083, ADR 0092). Bis zum 2026-09-20 galt das fuer den
   * Zeitraum nicht; siehe Issue #116.
   */
  fundstellen: Record<string, Fundstelle>;
  /**
   * Wie klar jeder gelesene Wert auf dem Blatt steht, **unter denselben
   * Schluesseln wie `fundstellen`**: 'objekt_plz', 'abrechnungszeitraum',
   * 'kostenart.3'. Issue #475.
   *
   * Eine Karte neben `fundstellen` und kein Feld an jedem Wert, weil der
   * Vorschlag seine Werte flach traegt und die Messung nicht je Wert besteht:
   * von und bis des Zeitraums teilen sich eine (Issue #116), und eine Zeile
   * hat eine fuer Kostenart, Schluessel und Betrag zusammen. Je Wert
   * angehaengt stuende dieselbe Zahl dreimal da, und eine dritte Benennung
   * waere noetig, die ADR 0146 gerade abgeschafft hat. Mit Wert und Fundstelle
   * ergibt sich der Zustand wie beim Vertrag: `zustandAusMessung` in
   * lib/lesezustand.ts, und ob das ganze Blatt klar ist,
   * `unklaresDerAbrechnung` daneben -- dieselbe Regel, die der Server bei der
   * Uebernahme anwendet (ADR 0206, Punkt 4).
   *
   * Wahlweise, damit der Nachbau in `app/anbindung/mock.ts` nicht in derselben
   * Einreichung nachziehen muss; der Server schickt sie immer.
   */
  sicherheiten?: Record<string, Lesesicherheit>;
  /**
   * Wie weit das Blatt uebernommen ist. ADR 0206. Wahlweise wie darueber.
   */
  uebernahme?: Uebernahmezustand;
};

/**
 * Eine Zeile des Blattes, wie der Vermieter sie bestaetigt hat.
 *
 * Nicht was gelesen wurde: berichtigt, wo er berichtigt hat.
 */
export type AbrechnungPositionEingang = {
  kostenart_text: string;
  /**
   * Die gewaehlte Kostenart, wenn es genau eine ist. Null: keine, oder die
   * Wahl steht in `kostenart_codes`.
   *
   * Pflicht geblieben, damit der Nachbau in `app/anbindung/mock.ts` nicht in
   * derselben Einreichung nachziehen muss. Wer `kostenart_codes` schickt,
   * setzt hier null; beides zugleich weist der Server ab. ADR 0215.
   */
  kostenart_code: string | null;
  /**
   * Die gewaehlten Kostenarten einer Zeile, eine oder mehrere, jede hoechstens
   * einmal. Eine Sammelzeile wie "Frisch- und Abwasser" traegt beide; der
   * Schluessel der Zeile gilt fuer alle (ADR 0215).
   *
   * Wahlweise: fehlt sie, gilt `kostenart_code` als Liste mit einem Eintrag.
   */
  kostenart_codes?: string[];
  schluessel_text: string | null;
  schluessel: Umlageschluessel | null;
  grundanteil_hundertstel: number | null;
  gesamt_cent: number | null;
  betrag_einheit_cent: number | null;
  /**
   * Die Bezugsgroesse **dieser Wohnung**, woertlich: "72,50 m2".
   *
   * Bis zum 2026-09-20 stand hier nur dieses eine Feld, und welche der beiden
   * Groessen aus dem Vorschlag gemeint war, sagte weder Typ noch Kommentar.
   * Die Oberflaeche nahm die der Wohnung -- eine Annahme, keine Absprache.
   * Jetzt steht es da, und der Nenner daneben. → ADR 0146, Issue #113
   */
  bezugsgroesse_text: string | null;
  /**
   * Die Bezugsgroesse **des ganzen Hauses**, woertlich: "435,00 m2".
   *
   * Freiwillig, damit die Oberflaeche umsteigen kann, ohne dass der Server
   * wartet -- dasselbe Muster wie `kaltmieten` in ADR 0077. Fehlt sie, wird
   * null gespeichert, und das heisst "nicht erfasst": die Haelfte einer
   * Verhaeltnisangabe zu erfinden waere schlimmer, als sie leer zu lassen.
   */
  bezugsgroesse_gesamt_text?: string | null;
};

/**
 * Der Rumpf von `abrechnungUebernehmen(id, …)`.
 *
 * `einheit_id` null ist erlaubt: die Wohnung ordnet der Vermieter zu, wenn er
 * es kann — ein Vorschlag dafuer waere geraten (ADR 0092 sinngemaess).
 */
export type AbrechnungUebernahmeeingabe = {
  /** Das Haus, zu dem dieses Blatt gehoert. */
  objekt_id: string;
  /** Die abgerechnete Wohnung. Null: noch nicht zugeordnet, und das ist erlaubt. */
  einheit_id?: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  /**
   * Der Zeitraum, fuer den dieser Mieter abgerechnet wird, wenn die Abrechnung
   * nur einen Teil des Abrechnungszeitraums gilt (Mieterwechsel). Beide oder
   * keiner; leer heisst der ganze Abrechnungszeitraum. ADR 0272, Issue #632.
   */
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
  gesamtflaeche_hundertstel?: number | null;
  personen_gesamt_hundertstel?: number | null;
  einheiten_gesamt?: number | null;
  bezugsgroesse_einheit_hundertstel?: number | null;
  /**
   * Die Miteigentumsanteile des Hauses und der Wohnung, wie die Abrechnung sie
   * nennt, in Zehntausendsteln (207,5 sind 2.075.000). Eine Lesung, an Haus
   * und Wohnung nur ein Vorschlag (ADR 0300). Null, wenn das Blatt keine
   * nennt; fehlt in aelteren Staenden.
   */
  miteigentumsanteile_gesamt_zehntausendstel?: number | null;
  miteigentumsanteil_einheit_zehntausendstel?: number | null;
  vorauszahlung_cent?: number | null;
  saldo_cent?: number | null;
  versandt_am?: string | null;
  positionen: AbrechnungPositionEingang[];
  /**
   * Ob ein Mensch die Werte gesehen hat. Falsch heisst: ohne Karte
   * uebernommen, weil das Blatt durchweg klar gelesen ist (ADR 0216). Der
   * Server prueft das selbst an der gespeicherten Lesung und weist sonst mit
   * `nicht_klar_gelesen` ab; das Blatt bleibt dann ungeprueft, bis der
   * Vermieter die Umlage des Hauses bestaetigt. ADR 0206, Punkt 3.
   *
   * Pflicht seit dem 2026-10-10, als die Oberflaeche es an jeder Stelle
   * schickte: eine fehlende Angabe weist der Server ab (Issue #617). Siehe
   * `angesehenAngabe` in lib/server/feldabgleich.ts.
   */
  angesehen?: boolean;
  /**
   * Die ausdrueckliche Bestaetigung, dass die Abrechnung zum gewaehlten Objekt
   * gehoert, obwohl ihre Anschrift nicht dazu passt (ADR 0391, Issue #942).
   * Nur `true` zaehlt. Fehlt sie bei einem Objekt, das nicht in
   * `Abrechnungsvorschlag.anschrift_passt_zu` steht, weist der Server mit
   * `anschrift_weicht_ab` ab, bevor etwas entsteht. Ohne Karte gilt sie nicht:
   * dort fragt die Rueckfrage nach dem Objekt (ADR 0297).
   */
  objekt_trotz_anschrift?: boolean;
};

export type AbrechnungUebernommen = {
  ok: true;
  beleg_id: string;
  eigene_abrechnung_id: string;
  positionen: number;
  /** Wie uebernommen wurde. Falsch: ohne Karte, das Blatt ist ungeprueft. ADR 0206. */
  angesehen?: boolean;
  /**
   * Nur mit Karte (`angesehen` wahr): die Praxis der Kostenarten, die der
   * Server im selben Aufruf bestaetigt hat, im Jahr des Zeitraumendes, mit
   * dem, was vorher galt, und dem, was ausgelassen ist (Direktzuordnung ohne
   * Wohnung, dieselbe Kostenart zweimal mit anderem Schluessel: die erste
   * gilt). `fehler`: die Praxis liess sich nicht schreiben, die Abrechnung
   * ist trotzdem uebernommen. `bleibt` ist hier immer leer. ADR 0293, #1178
   * Punkt 4. Ein zweiter Aufruf von `umlagepraxisBestaetigen` ist danach
   * nicht mehr noetig und schadet nicht.
   */
  praxis?: Praxisberichtigung;
};

/**
 * Eine Rechenprobe ueber die Blaetter eines Hauses, die nicht aufging.
 * Arithmetik, keine Rechtsaussage.
 *
 * Weitergereicht aus `lib/beleg/praxis.ts` und nicht abgeschrieben. Der
 * Kommentar dort sagt, eine neue Art ohne Text in `app/texte/proben.ts` sei
 * ein Uebersetzerfehler — bis zum 2026-09-20 stimmte das nicht, weil die
 * Oberflaeche die Liste spiegelte. Jetzt stimmt es. → Issue #112
 */
export type { Probe } from './beleg/praxis.ts';

/**
 * Antwort auf `umlagepraxisVorschlag(objektId, jahr)`: was die bestaetigten
 * Blaetter des Hauses zusammen ueber die Umlage sagen.
 *
 * Ohne bestaetigtes Blatt: `blaetter: 0` und leere Listen.
 */
export type Praxisvorschlag = {
  ok: true;
  objekt_id: string;
  jahr: number;
  /** Wie viele bestaetigte Blaetter in die Zusammenfassung eingegangen sind. */
  blaetter: number;
  zeilen: Vorlage[];
  proben: Probe[];
  /**
   * Je uebernommenem Blatt, was davon **gespeichert** ist: Zeitraum und
   * Positionen mit Kostenart, Schluessel und Betraegen. Issue #476.
   *
   * Die gespeicherten und nicht die gelesenen Werte: hat der Vermieter beim
   * Uebernehmen berichtigt, steht hier die Berichtigung, also das, womit die
   * Praxis abgeleitet wird. Seit ADR 0216 bestaetigt die Umlage auch diese
   * Werte; `uebernahme` sagt je Blatt, ob das noch aussteht.
   *
   * Wahlweise, damit der Nachbau in `app/anbindung/mock.ts` nicht in derselben
   * Einreichung nachziehen muss; der Server schickt sie immer.
   */
  eckdaten?: Blatteckdaten[];
};

/** Was von einem uebernommenen Blatt gespeichert ist. Issue #476. */
export type Blatteckdaten = {
  /** Der Kopf des Dokuments. */
  beleg_id: string;
  eigene_abrechnung_id: string;
  /** Die abgerechnete Wohnung, wenn der Vermieter sie zugeordnet hat. */
  einheit_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  vorauszahlung_cent: number | null;
  saldo_cent: number | null;
  /** Ungeprueft, bis die Umlage bestaetigt ist; sonst geprueft. ADR 0206. */
  uebernahme: Uebernahmezustand;
  positionen: Eckdatenposition[];
};

/** Eine gespeicherte Zeile eines uebernommenen Blattes. Issue #476. */
export type Eckdatenposition = {
  kostenart_text: string;
  /** Die Kostenarten der Zeile, eine oder mehrere (ADR 0215). Leer: keine zugeordnet. */
  kostenart_codes: string[];
  schluessel_text: string | null;
  schluessel: Umlageschluessel | null;
  grundanteil_hundertstel: number | null;
  gesamt_cent: number | null;
  betrag_einheit_cent: number | null;
};

/**
 * Die Berichtigung einzelner gespeicherter Werte eines uebernommenen Blattes.
 * ADR 0240, Issue #529.
 *
 * **Was fehlt, bleibt, wie es ist; `null` leert.** Der Zeitraum laesst sich
 * nicht leeren, er ist Pflicht, ebenso das Haus. Eine Position wird ueber
 * ihren Text gefunden, wie er auf dem Blatt steht (`eap_je_text_einmal`);
 * Kostenart und Schluessel berichtigt die Praxis, nicht dieser Weg.
 *
 * **Seit ADR 0263 auch Haus und Wohnung** (Issue #570), in derselben Anfrage
 * wie die Werte. Wechselt das Haus, wird die Wohnung mitgenannt: eine Wohnung
 * des neuen Hauses, oder leer, wenn das Blatt keine hatte. Die Datei zieht mit
 * allen angehaengten Seiten mit, und beim alten Haus fallen die Zeilen der
 * Umlagepraxis weg, deren Quelle dieses Blatt ist. Bestaetigt wird nichts.
 */
export type AbrechnungBerichtigung = {
  /**
   * Das Haus. ADR 0263, Punkt 1.
   *
   * **`null` legt die Abrechnung ins Archiv** (ADR 0391, Issue #942): sie
   * gehoert zu keinem Objekt des Vermieters. Die gespeicherten Werte fallen
   * weg, die Umlagepraxis aus ihr beim bisherigen Objekt auch (festgehalten
   * wie beim Wechsel), und das Dokument steht ohne Objekt im Archiv. Andere
   * Angaben in derselben Anfrage weist der Server dann ab. Bis zum 2026-10-16
   * hiess `null` „nicht leerbar“.
   */
  objekt_id?: string | null;
  /**
   * Wie `AbrechnungUebernahmeeingabe.objekt_trotz_anschrift`, beim Wechsel zu
   * einem Objekt, zu dem die Anschrift nicht passt. ADR 0391.
   */
  objekt_trotz_anschrift?: boolean;
  /**
   * Die Wohnung, eine des Hauses, das nach der Berichtigung gilt; `null`
   * leert. Pflicht, wenn das Haus wechselt und das Blatt eine Wohnung hatte.
   * ADR 0263, Punkt 2.
   */
  einheit_id?: string | null;
  zeitraum_von?: string;
  zeitraum_bis?: string;
  /** Beide zusammen; beide `null` leert. ADR 0272. */
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
  vorauszahlung_cent?: number | null;
  saldo_cent?: number | null;
  positionen?: Positionsberichtigung[];
  /** Zeilen, die beim Lesen gefehlt haben, von Hand nachgetragen. ADR 0309, Punkt 3. */
  neue_positionen?: NachgetrageneZeile[];
  /**
   * Die Texte von Hand nachgetragener Zeilen, die wieder entfernt werden.
   * Eine gelesene Zeile laesst sich nicht entfernen. ADR 0309, Punkt 3.
   */
  entfernte_positionen?: string[];
};

/**
 * Was an einer Zeile berichtigt wird. Die Betraege seit ADR 0240, Kostenart
 * und Schluessel seit ADR 0309: was fehlt, bleibt; `null` beim Schluessel
 * und eine leere Liste bei den Kostenarten leeren.
 */
export type Positionsberichtigung = {
  kostenart_text: string;
  gesamt_cent?: number | null;
  betrag_einheit_cent?: number | null;
  /** Die Kostenarten der Zeile aus dem Katalog, eine oder bei einer Sammelzeile mehrere (ADR 0286), jede einmal. */
  kostenart_codes?: string[];
  schluessel?: Umlageschluessel | null;
};

/**
 * Eine Zeile, die beim Lesen gefehlt hat. ADR 0309, Punkt 3. Der Text ist,
 * was der Vermieter eingibt, und darf auf dem Blatt noch nicht vorkommen;
 * mindestens einer der beiden Betraege steht da.
 */
export type NachgetrageneZeile = {
  kostenart_text: string;
  gesamt_cent?: number | null;
  betrag_einheit_cent?: number | null;
  kostenart_codes: string[];
  schluessel: Umlageschluessel;
};

export type AbrechnungBerichtigt = {
  ok: true;
  beleg_id: string;
  eigene_abrechnung_id: string;
  /**
   * Die Felder, die sich geaendert haben, in der Schreibweise des
   * Feldabgleichs: `objekt_id`, `einheit_id`, `zeitraum_von`, `saldo_cent`,
   * `position.<Text>.gesamt_cent`. Leer: die Anfrage nannte nur Werte, die
   * schon so gespeichert waren, und geschrieben ist nichts.
   */
  geaendert: string[];
  /**
   * Nur wenn das Haus gewechselt hat: wie viele Zeilen der Umlagepraxis beim
   * alten Haus weggefallen sind, weil ihre Quelle dieses Blatt war. Null ist
   * moeglich -- dann war die Umlage dort noch nicht bestaetigt. ADR 0263,
   * Punkt 4.
   */
  praxis_weggefallen?: number;
  /** Das Blatt bleibt, wie es war: eine Berichtigung bestaetigt nichts. ADR 0240, Punkt 3. */
  uebernahme: Uebernahmezustand;
  /**
   * Nur wenn `objekt_id: null` die Abrechnung ins Archiv gelegt hat (ADR 0391):
   * wahr. `eigene_abrechnung_id` nennt dann die Zeile, die es nicht mehr gibt,
   * `uebernahme` ist `nicht_uebernommen`, und `praxis_weggefallen` sagt, wie
   * viele Zeilen der Umlagepraxis beim bisherigen Objekt weggefallen sind.
   */
  im_archiv?: boolean;
  /**
   * Nur wenn Kostenart oder Schluessel einer Zeile berichtigt, eine Zeile
   * nachgetragen oder entfernt ist: was das fuer die Umlagepraxis des Objekts
   * heisst. ADR 0309, Punkt 4.
   */
  praxis?: Praxisberichtigung;
  /**
   * Nur wenn eine Zeile oder ein Betrag berichtigt ist: ob die Summe der
   * Zeilen minus die Vorauszahlung jetzt das Ergebnis ergibt. Null: nicht
   * pruefbar. Ein Hinweis, er sperrt nichts. ADR 0309, Punkt 6.
   */
  rechenprobe?: boolean | null;
};

/**
 * Die Antwort auf `POST /api/belege/[id]/abrechnung-archiv`: die eigene
 * Abrechnung gehoert zu keinem Objekt des Vermieters und liegt jetzt im
 * Archiv. ADR 0391, Issue #942.
 *
 * Uebernommen oder nicht: danach gibt es zu ihr keine gespeicherten Werte,
 * keine Umlagepraxis und kein Objekt. Zurueckholen geht ueber
 * `POST /api/belege/[id]/zurueckholen` (`fall: 'archiviert'`); sie ist dann
 * wieder eine offene Abrechnung.
 */
export type AbrechnungArchiviert = {
  ok: true;
  /** Der Kopf des Dokuments. */
  beleg_id: string;
  im_archiv: true;
  /**
   * Ob sie vorher uebernommen war (mit oder ohne Karte). Hat ein frueherer
   * Aufruf abgebrochen, zaehlt ein schon festgehaltener Wegfall als Zeichen.
   */
  war_uebernommen: boolean;
  /**
   * Wie viele Zeilen der Umlagepraxis beim bisherigen Objekt weggefallen sind,
   * auch die eines frueheren, abgebrochenen Aufrufs.
   */
  praxis_weggefallen: number;
  /** Ob sie schon vor diesem Aufruf im Archiv lag; dann ist nur Fehlendes nachgeholt. */
  schon_im_archiv?: boolean;
};

/** Was eine Berichtigung fuer die Umlagepraxis bewirkt hat. ADR 0309, Punkt 4. */
export type Praxisberichtigung = {
  objekt_id: string;
  jahr: number;
  /** Je Kostenart, was jetzt bestaetigt ist, und was vorher galt (null: nichts). */
  bestaetigt: { kostenart_code: string; schluessel: Umlageschluessel; vorher: Umlageschluessel | null }[];
  /**
   * Kostenarten, die eine Zeile verloren hat oder die mit einer entfernten
   * Zeile gingen, deren bestaetigte Praxis aber stehen bleibt. Geaendert wird
   * sie unter Objekt → Umlagepraxis.
   */
  bleibt: string[];
  /**
   * Was nicht in die Praxis ging: eine Direktzuordnung ohne bekannte Wohnung,
   * dieselbe Kostenart zweimal mit anderem Schluessel, oder seit ADR 0400 eine
   * Zeile, deren Schluessel auf dem Blatt das System noch nicht abbilden kann
   * (`schluessel_nicht_moeglich`): was dort gewaehlt ist, lernt die Praxis nicht.
   */
  ausgelassen: { kostenart_text: string; kostenart_code: string; grund: 'ohne_wohnung' | 'doppelt' | 'schluessel_nicht_moeglich' }[];
  /** Die Praxis liess sich nicht schreiben; die Berichtigung der Zeilen steht trotzdem. */
  fehler: string | null;
};

/**
 * Eine Zeile der Praxis, wie der Vermieter sie bestaetigt hat.
 *
 * `begruendung` ist Pflicht und darf nicht leer sein; "unveraendert
 * uebernommen" ist eine. Das ist die Handlung aus ADR 0097: vor ihr steht in
 * `umlagepraxis` keine Zeile.
 */
export type PraxiszeileEingang = {
  kostenart_code: string;
  schluessel: Umlageschluessel;
  grundanteil_hundertstel?: number | null;
  /**
   * Woher die Entscheidung stammt — und **nicht** die `Herkunft` weiter oben
   * in dieser Datei, die sagt, wie ein Beleg gelesen wurde. Zwei Listen,
   * dasselbe Wort; siehe den Alias am Kopf.
   */
  herkunft: Umlageherkunft;
  quelle_beleg_id?: string | null;
  begruendung: string;
  /**
   * Nur bei `direktzuordnung`, und dort Pflicht: die Wohnung, die die
   * Kostenart allein traegt, aus `Vorlage.einheitId` oder vom Vermieter
   * gewaehlt (ADR 0280, Punkt 6; Migration 0088). Bei jedem anderen
   * Schluessel leer.
   */
  einheit_id?: string | null;
};

/**
 * Der Eingang von `uebernimmPraxis`.
 *
 * **Und nicht der Rumpf der Anfrage.** Das Jahr steht im Pfad, wie bei
 * `/api/objekte/[id]/abrechnung/[jahr]`; die Route setzt es ein. Was der
 * Client schickt, ist `Omit<PraxisUebernahmeeingabe, 'jahr'>` — so steht es
 * auch in der Route, und so reicht die Oberflaeche es weiter.
 */
export type PraxisUebernahmeeingabe = {
  /** Das Jahr, fuer das abgerechnet wird. */
  jahr: number;
  zeilen: PraxiszeileEingang[];
  /**
   * Die Blaetter (`beleg_id` aus `Praxisvorschlag.eckdaten`), die der
   * Vermieter beim Bestaetigen vor sich hatte. Nur sie werden mitbestaetigt,
   * wenn sie ungeprueft uebernommen sind (ADR 0216, Punkt 2; ADR 0206).
   * Fehlt die Liste, wird kein Blatt bestaetigt. Eine Kennung, die nicht zu
   * einem ungeprueften Blatt dieses Hauses und Jahres gehoert, wird
   * uebergangen. Seit der Durchsicht von #509, 2026-09-30; wahlweise, damit
   * die Oberflaeche nicht in derselben Einreichung nachziehen muss.
   */
  gesehene_blaetter?: string[];
};

export type PraxisUebernommen = {
  ok: true;
  objekt_id: string;
  jahr: number;
  zeilen: number;
  /**
   * Die Blaetter des Hauses und Jahres, die ungeprueft uebernommen waren und
   * mit dieser Bestaetigung geprueft sind (ADR 0216, Punkt 2) -- seit der
   * Durchsicht von #509 nur die, die `gesehene_blaetter` nennt. Leer, wenn
   * keines ausstand oder keines genannt war. Wahlweise wie `eckdaten`; der
   * Server schickt es immer.
   */
  bestaetigte_blaetter?: string[];
};

/**
 * Antwort auf `umlagepraxisStand(objektId, jahr?)`: was fuer dieses Haus gilt.
 *
 * **Der Unterschied zu `Praxisvorschlag`** ist der ganze Zweck: jener liest
 * die *Blaetter* und schlaegt vor, dieser liest die *bestaetigte Praxis* und
 * sagt, was gilt. Vor dieser Einreichung gab es fuer die zweite Frage keinen
 * Zugang — `geltendePraxis()` stand, war aber nur intern erreichbar, und die
 * Objektseite konnte nicht zeigen, was der Vermieter selbst entschieden hat.
 *
 * Jede Zeile traegt Herkunft, Bestaetigungsdatum, Begruendung und das Blatt.
 * **Ohne diese vier wird nicht vorbelegt** — das ist die Bedingung aus
 * ADR 0097 und keine Ausschmueckung. → Issue #115, ADR 0146
 *
 * `jahr` nennt das Stichjahr, das die Antwort genommen hat. Fragt der Aufrufer
 * ohne Jahr, steht hier das laufende Kalenderjahr: "geltend" ist ohne
 * Stichjahr nicht beantwortbar, und es zu verschweigen hiesse, den Leser raten
 * zu lassen.
 */
export type Praxisstand = {
  ok: true;
  objekt_id: string;
  jahr: number;
  zeilen: GeltendeZeile[];
  /**
   * Je Kostenart des Katalogs: was die Rechnungsseite vorbelegt und was sie
   * nur anbietet. ADR 0254. Freiwillig, weil der Uebungsbestand sie nicht
   * baut; der Server schickt sie immer.
   *
   * `vorbelegung` steht im Feld, mit Herkunft ("aus Ihrer Abrechnung 2025");
   * `katalog_vorschlag` steht nie im Feld, nur auf dem Knopf ("Wenn nichts
   * anderes vereinbart ist: ...", ADR 0368). Die Rangfolge (bestaetigte
   * Praxis vor alter Abrechnung) hat der Server schon angewendet.
   */
  vorlagen?: Schluesselvorlage[];
};

/** Eine Vorbelegung des Verteilerschluessels. ADR 0254. */
export type Schluesselvorbelegung = {
  schluessel: Umlageschluessel;
  /**
   * Nur bei `direktzuordnung` an eine einzige Einheit. Null bei einer
   * Direktzuordnung an mehrere Einheiten: dann stehen sie mit ihren Anteilen
   * in `Schluesselvorlage.anteile` (ADR 0357).
   */
  einheit_id: string | null;
  /**
   * `praxis`: bestaetigte Praxis des Hauses. `eigene_abrechnung`: alte
   * Abrechnung. `messdienst`: vom Messdienst abgerechnet (Heizung und
   * Warmwasser einer Messdienstabrechnung mit Betraegen je Einheit, nur mit
   * `?beleg=`).
   */
  herkunft: Vorbelegungsherkunft;
  /** Das Jahr der alten Abrechnung, bei der Praxis ihr `gilt_ab_jahr`, beim Messdienst null. */
  jahr: number | null;
  /** Die Blaetter, aus denen sie stammt. */
  quelle_beleg_ids: string[];
  /**
   * Nur bei `eigene_abrechnung`: eines der Blaetter, aus denen sie stammt, ist
   * noch nicht vom Vermieter geprueft, etwa weil es ohne Pruefbildschirm
   * uebernommen wurde. Die Oberflaeche sagt dann "aus Ihrer Abrechnung 2024,
   * noch nicht geprueft". ADR 0280. Optional, damit ein Nachbau ohne das Feld
   * gueltig bleibt; der Server liefert es immer.
   */
  noch_nicht_geprueft?: boolean;
};

/** Was fuer eine Kostenart vorbelegt waere und was der Katalog anbietet. ADR 0254. */
export type Schluesselvorlage = {
  kostenart_code: string;
  vorbelegung: Schluesselvorbelegung | null;
  /** Warum nichts vorbelegt ist. Null genau dann, wenn vorbelegt ist. */
  ohne_vorbelegung: OhneVorbelegung | null;
  /**
   * Das Angebot des Katalogs. Wird nie vorbelegt. Seit ADR 0368, Punkt 3, nur
   * da, wo fuer die Kostenart kein Schluessel bekannt ist (keine Vorbelegung,
   * keine bestaetigte Praxis), sie keine Rueckfrage zur Umlagefaehigkeit
   * stellt und der Katalog nicht "nicht umlagefaehig" sagt; sonst null. Die
   * Oberflaeche zeigt den Knopf genau dann, wenn der Wert da ist.
   */
  katalog_vorschlag: Umlageschluessel | null;
  /**
   * Die Anteile einer Direktzuordnung an mehreren Einheiten, still
   * vorbelegt, ohne eigene Bestaetigung (ADR 0357 Punkt 2, ADR 0306). Steht
   * da, sobald das Objekt sie fuer diese Kostenart kennt, auch wenn der
   * Schluessel nicht vorbelegt ist: waehlt der Vermieter die Direktzuordnung,
   * stehen die Anteile schon im Feld. Null: keine bekannt, der Vermieter
   * traegt sie ein. Freiwillig, damit ein Nachbau ohne das Feld gueltig
   * bleibt; der Server schickt es immer.
   */
  anteile?: Anteilsvorbelegung | null;
  /**
   * Was die juengste Rechnung derselben Kostenart im Objekt herausgenommen
   * und gezaehlt hat (ADR 0510, Punkt 4): die Maske belegt es vor, sichtbar
   * und aenderbar, wenn der Vermieter einen Schluessel waehlt, bei dem es
   * gilt. Null: keine solche Rechnung, oder sie nimmt nichts heraus und
   * zaehlt nichts. Freiwillig wie `anteile`.
   */
  zuletzt?: { ohne_einheiten: string[]; anteile_bezeichnung: string | null } | null;
};

/**
 * Die vorbelegten Anteile einer Direktzuordnung und woher sie stammen.
 * ADR 0357, Punkte 2 und 4.
 *
 * - `herkunft: 'abrechnung'`: die Betraege je Einheit der eigenen Abrechnung
 *   des Objekts fuer diese Kostenart, im Zeitraum `zeitraum_von` bis
 *   `zeitraum_bis`, aus den Abrechnungen `quelle_beleg_ids`.
 * - `herkunft: 'hand'`: vom Vermieter bei einer frueheren Rechnung
 *   eingetragen.
 * - `gemerkt`: wahr, wenn die Anteile bei einer frueheren Rechnung bestaetigt
 *   und gemerkt sind; falsch, wenn sie eben aus der alten Abrechnung stammen.
 *   Gemerkte gehen vor (eine Aenderung des Vermieters gilt, bis er sie wieder
 *   aendert).
 * - `anteile`: jede Einheit, die die Quelle nennt, auch mit 0 (die Einheit
 *   hatte in der alten Abrechnung keine Zeile). Eine Einheit, die fehlt,
 *   traegt ebenso nichts.
 */
export type Anteilsvorbelegung = {
  anteile: AnteilJeEinheit[];
  herkunft: 'abrechnung' | 'hand';
  gemerkt: boolean;
  zeitraum_von: string | null;
  zeitraum_bis: string | null;
  quelle_beleg_ids: string[];
  /** Eine der Abrechnungen, aus denen sie stammen, ist noch nicht vom Vermieter geprueft (ADR 0280). */
  noch_nicht_geprueft: boolean;
};

/**
 * Der Rumpf von `POST /api/objekte/[id]/schluesseldurchsicht`: die
 * Kostenzeilen, deren Schluessel der Vermieter in der gesammelten Durchsicht
 * gesehen und bestaetigt hat. ADR 0254, Punkt 4.
 *
 * Ausdruecklich die Kennungen und nicht "alle des Jahres": was nach dem
 * Oeffnen dazugekommen ist, hat er nicht gesehen.
 */
export type SchluesseldurchsichtEingang = { position_ids: string[] };

export type SchluesseldurchsichtBestaetigt = {
  ok: true;
  objekt_id: string;
  /** Wie viele Zeilen dieser Aufruf als durchgesehen vermerkt hat. */
  durchgesehen: number;
  /**
   * Ihre Kennungen: Zeilen mit Schluessel aus der alten Abrechnung, die noch
   * nicht durchgesehen waren. Eine schon durchgesehene oder vom Vermieter
   * gewaehlte haelt nichts an und wird nicht noch einmal vermerkt.
   */
  vermerkt: string[];
  /** Zeilen ohne Schluessel: nichts durchzusehen, sie halten weiter an. */
  ohne_schluessel: string[];
};

// --- Der Vorwegabzug fuer gewerbliche Einheiten, ADR 0148 --------------------
//
// Was je Haus, Kostenart und Jahr auf ein Gewerbe entfaellt und vor der Umlage
// abgezogen wird. Die Zahl kommt vom Vermieter, nie aus einer Rechnung der
// Software: die Praxis kennt vier Wege, und drei davon liegen ausserhalb.

/**
 * Woher die Zahl stammt.
 *
 * **Die vier haben eine Rangfolge, und `flaeche` ist der Rueckfall.** Getrennt
 * zu erfassen ist vorrangig; nach Flaeche aufzuteilen ist erst zulaessig, wenn
 * das unmoeglich ist. Die Reihenfolge hier ist die der Rangfolge und nicht
 * zufaellig. Siehe docs/fachwissen/verteilerschluessel.md, Abschnitt 8.
 */
export const ABZUGSQUELLEN = [
  'eigene_rechnung', 'zwischenzaehler', 'angabe_dritter', 'flaeche',
] as const;

export type Abzugsquelle = (typeof ABZUGSQUELLEN)[number];

/** Eine Zeile, wie der Vermieter sie eintraegt. */
export type Vorwegabzugseingabe = {
  kostenart_code: string;
  /** Immer groesser als null. Ein Abzug von 0 ist kein Abzug. */
  betrag_cent: number;
  quelle: Abzugsquelle;
  /** Freiwillig. Die Quelle ist die Begruendung; das hier ist der Zusatz. */
  bemerkung?: string | null;
  /**
   * Die Einheit, die den Abzug verursacht, ADR 0266: sie traegt ihn, und beim
   * Rest der Kostenart zaehlt sie nicht mit. Eine aus `gewerbeeinheiten`.
   *
   * Freiwillig, solange das Haus genau eine gewerbliche Einheit hat: dann
   * setzt der Server sie ein. Bei mehreren fehlt sonst die Antwort, und die
   * Zeile wird abgewiesen.
   */
  einheit_id?: string | null;
  /**
   * In der Pauschalmiete der Einheit inbegriffen: den Betrag traegt der
   * Vermieter. Aus dem Rest faellt die Einheit trotzdem heraus (ADR 0266).
   * Fehlt heisst nein.
   */
  in_pauschalmiete?: boolean;
};

/**
 * Der Rumpf von `PUT /api/objekte/[id]/vorwegabzug/[jahr]`.
 *
 * **Ersetzt, was da war** — dieselbe Bauart wie `mietverhaeltnisseSchreiben`.
 * Eine leere Liste loescht alle Abzuege des Jahres, und das ist die Antwort
 * auf "wie nehme ich einen zurueck": die Zeile verschwindet, statt auf 0 zu
 * gehen. Eine Zeile, die nichts bewirkt, saehe aus wie eine Entscheidung.
 */
export type Vorwegabzugseingaben = { zeilen: Vorwegabzugseingabe[] };

/**
 * Eine selbst abgelesene Wassermenge einer Wohnung, ADR 0289.
 *
 * In Litern, als ganze Zahl: 42,5 m³ sind 42500. Umrechnen und anzeigen mit
 * `kubikmeterZuLiter` und `kubikmeterText` aus `lib/menge.ts`. Ohne
 * Nutzungszeitraum gilt die Menge fuer das ganze Abrechnungsjahr; bei einem
 * Mieterwechsel mit Zwischenablesung steht die Wohnung einmal je Zeitraum da,
 * beide Daten oder keines, ohne Ueberschneidung.
 */
export type Verbrauchsmengeneingabe = {
  einheit_id: string;
  menge_liter: number;
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
};

/**
 * Der Rumpf von `PUT /api/objekte/[id]/verbrauchsmengen/[jahr]`.
 *
 * **Ersetzt, was da war**, wie beim Vorwegabzug: der Rumpf traegt den
 * vollstaendigen Stand des Jahres. Was die Maske nicht mitschickt, ist danach
 * weg. `hauptzaehler_liter` ist freiwillig; null oder fehlend heisst: keiner
 * eingetragen.
 */
export type Verbrauchsmengeneingaben = {
  mengen: Verbrauchsmengeneingabe[];
  hauptzaehler_liter?: number | null;
};

/** Eine Einheit des Hauses mit ihren Mietverhaeltnissen im Abrechnungsjahr. */
export type Verbrauchswohnung = {
  id: string;
  bezeichnung: string;
  mietverhaeltnisse: { id: string; beginn: string; ende: string | null }[];
};

export type Verbrauchsmengenansicht = {
  ok: true;
  objekt_id: string;
  jahr: number;
  /** Der Abrechnungszeitraum dieses Jahres, nach dem Wirtschaftsjahr des Hauses. */
  zeitraum: { von: string; bis: string };
  mengen: (Verbrauchsmengeneingabe & { nutzung_von: string | null; nutzung_bis: string | null })[];
  hauptzaehler_liter: number | null;
  /**
   * Alle Einheiten des Hauses, nach Bezeichnung, je mit den Mietverhaeltnissen,
   * die den Zeitraum beruehren. Zwei oder mehr heisst: hier hat der Mieter
   * gewechselt, und die Maske kann je Mieter fragen.
   */
  wohnungen: Verbrauchswohnung[];
};

/** Eine eingetragene Zeile, wie der Server sie herausgibt. */
export type Vorwegabzugszeile = Vorwegabzugseingabe & {
  bemerkung: string | null;
  /** Wann der Vermieter sie eingetragen hat. */
  bestaetigt_am: string;
  /*
   * `einheit_id` und `in_pauschalmiete` setzt der Server immer, die Einheit
   * als null, wo sie noch fehlt -- dann haelt die Abrechnung an. Optional
   * bleiben sie hier nur, weil die Uebungsdaten der Oberflaeche sie noch
   * nicht kennen (ADR 0266, Folgen).
   */
};

/** Eine Einheit, die einen Vorwegabzug tragen kann. ADR 0266 */
export type Gewerbeeinheit = { id: string; bezeichnung: string };

export type Vorwegabzugsansicht = {
  ok: true;
  objekt_id: string;
  jahr: number;
  zeilen: Vorwegabzugszeile[];
  /**
   * Ob dieses Haus ueberhaupt eine gewerbliche Einheit hat.
   *
   * Aus `einheit.nutzungsart` — `gewerbe` oder `gemischt` bei mindestens einer
   * Wohnung. **Der Server sagt es, damit die Oberflaeche nicht selbst sucht**:
   * sie entscheidet daran, ob sie den Vorwegabzug ueberhaupt anbietet, und
   * eine zweite Regel dafuer liefe auseinander.
   *
   * Falsch heisst nicht, dass eine vorhandene Zeile ungueltig wird: der
   * Vermieter kann die Nutzungsart nachtraeglich geaendert haben, und ein
   * stillschweigend fallengelassener Abzug waere schlimmer als ein sichtbarer,
   * der nicht mehr passt.
   */
  hat_gewerbe: boolean;
  /**
   * Die Einheiten, die einen Abzug tragen koennen: `gewerbe` oder `gemischt`,
   * nach Bezeichnung. Genau eine heisst, die Oberflaeche muss nicht fragen.
   * ADR 0266. Der Server setzt die Liste immer; optional nur wegen der
   * Uebungsdaten, wie die Felder der Zeile.
   */
  gewerbeeinheiten?: Gewerbeeinheit[];
};

// --- Finanzen, ADR 0109 ------------------------------------------------------
//
// Der Bereich Finanzen zeigt je Haus und ueber alle Haeuser, was hereinkommt,
// was der Vermieter traegt und was uebrig bleibt. Einnahmen, Kosten und
// Zahlungen kommen aus dem Bestand; Kaufpreis und Darlehen aus den zwei
// Tabellen der Migration 0040. Gerechnet wird beim Lesen in lib/finanzen/,
// gespeichert wird keine Kennzahl.

/** -> anschaffung. Eine Zeile je Haus, oder keine. */
export type Anschaffungseingabe = {
  kaufpreis_cent: number;
  /** Grunderwerbsteuer, Notar, Grundbuch, Makler als eine Summe. */
  nebenkosten_cent: number;
  gekauft_am: string | null;
};

/** -> darlehen. Die Angaben aus dem Vertrag und der Jahresmitteilung der Bank. */
export type Darlehenseingabe = {
  bezeichnung: string;
  darlehenssumme_cent: number;
  auszahlung_am: string;
  /** Sollzins in Hundertstel Prozent: 3,25 % als 325. */
  zins_hundertstel: number;
  rate_monat_cent: number;
  restschuld_cent: number;
  /** Der Tag, fuer den die Restschuld gilt. */
  restschuld_am: string;
  zinsbindung_bis: string | null;
};

export type Darlehen = Darlehenseingabe & { id: string };

/** Der Rumpf von `PUT /api/objekte/[id]/finanzierung`. Ersetzt, was da war. */
export type Finanzierungseingabe = {
  anschaffung: Anschaffungseingabe | null;
  darlehen: Darlehenseingabe[];
};

export type Finanzierung = {
  anschaffung: Anschaffungseingabe | null;
  darlehen: Darlehen[];
};

export type FinanzierungGespeichert = { ok: true; objekt_id: string; finanzierung: Finanzierung };
export type Finanzierungsantwort = FinanzierungGespeichert | MaengelGefunden | Fehler;

/**
 * Die gerechneten Formen kommen unveraendert aus lib/finanzen/kennzahlen.ts —
 * camelCase wie das Rechenergebnis der Abrechnung und aus demselben Grund:
 * sie werden durchgereicht und nicht abgebildet.
 */
export type {
  Finanzkennzahlen, Finanzmonat, Darlehensstand, Restschuldjahr,
} from './finanzen/kennzahlen.ts';
export type { Kostenart as Finanzkostenart } from './finanzen/kennzahlen.ts';

// --- Bewertung vor dem Kauf (ADR 0349) ---------------------------------------
//
// Eingaben und Ergebnis kommen unveraendert aus lib/finanzen/, camelCase wie
// die Kennzahlen oben und aus demselben Grund. Gespeichert werden nur die
// Eingaben; das Ergebnis rechnet der Server bei jedem Abruf.

export type {
  Kaufbewertungseingabe, Nutzungsartangaben, Bundesland,
} from './finanzen/kaufbewertung-vorgaben.ts';
export type {
  Kaufbewertungsergebnis, Jahreszeile as Kaufbewertungsjahr, Kaufnebenkosten,
} from './finanzen/kaufbewertung.ts';

/** Der Rumpf von Anlegen und Aendern. */
export type Kaufbewertungsrumpf = {
  bezeichnung: string;
  eingaben: import('./finanzen/kaufbewertung-vorgaben.ts').Kaufbewertungseingabe;
};

export type Kaufbewertung = {
  id: string;
  bezeichnung: string;
  erstellt_am: string;
  geaendert_am: string;
  eingaben: import('./finanzen/kaufbewertung-vorgaben.ts').Kaufbewertungseingabe;
  /**
   * Null, wenn die gespeicherten Angaben nicht (mehr) zu rechnen sind. Die
   * Eingaben kommen trotzdem, damit Aendern und Entfernen erreichbar bleiben.
   */
  ergebnis: import('./finanzen/kaufbewertung.ts').Kaufbewertungsergebnis | null;
};

export type KaufbewertungGeladen = { ok: true; kaufbewertung: Kaufbewertung };
export type Kaufbewertungsantwort = KaufbewertungGeladen | MaengelGefunden | Fehler;

/** Eine Zeile der Liste: was fuer den Vergleich mehrerer Kandidaten reicht. */
export type Kaufbewertungseintrag = {
  id: string;
  bezeichnung: string;
  erstellt_am: string;
  geaendert_am: string;
  /** Null, wenn die gespeicherten Angaben auch aufgefuellt nicht zu rechnen sind. */
  gesamt_cent: number | null;
  cashflow_nach_steuern_monat_cent: number | null;
  bruttomietrendite_hundertstel: number | null;
};

export type Kaufbewertungsliste = { ok: true; kaufbewertungen: Kaufbewertungseintrag[] } | Fehler;
export type KaufbewertungEntfernt = { ok: true; id: string } | Fehler;
/** Antwort der Vorschau: nur das Ergebnis, nichts gespeichert. */
export type Kaufbewertungsrechnung =
  | { ok: true; ergebnis: import('./finanzen/kaufbewertung.ts').Kaufbewertungsergebnis }
  | MaengelGefunden
  | Fehler;

export type Objektfinanzen = {
  objekt_id: string;
  bezeichnung: string;
  zeitraum_von: string;
  zeitraum_bis: string;
  /**
   * Der Name des Wirtschaftsjahrs dieses Hauses: "2025", oder "2025/2026",
   * wenn es nicht am 1. Januar beginnt (ADR 0369, Punkt 5).
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  jahr_bezeichnung?: string;
  kennzahlen: import('./finanzen/kennzahlen.ts').Finanzkennzahlen;
  monate: import('./finanzen/kennzahlen.ts').Finanzmonat[];
  kosten_nach_art: import('./finanzen/kennzahlen.ts').Kostenart[];
  darlehen: import('./finanzen/kennzahlen.ts').Darlehensstand[];
  restschuldverlauf: import('./finanzen/kennzahlen.ts').Restschuldjahr[];
  /** Was gespeichert ist, zum Aendern. */
  finanzierung: Finanzierung;
  /**
   * Saetze fuer den Vermieter zu diesem Haus, leer im Normalfall. Heute einer:
   * eine Messdienstabrechnung im Jahr, aber kein Hausgeld (ADR 0262). Der
   * Server schickt es immer; freiwillig fuer den Uebungsbestand.
   */
  hinweise?: string[];
  /**
   * Die Mietverhaeltnisse, die in den Zeitraum fallen und keine Kaltmiete
   * tragen (keine Stufe). Leer im Normalfall. Steht hier eines, ist
   * `kennzahlen.mieteBekannt` falsch, das Soll ohne dieses Mietverhaeltnis
   * gerechnet, und jede Verhaeltniszahl aus der Kaltmiete null. Die Oberflaeche
   * fragt danach, statt mit 0 zu rechnen. ADR 0318, Punkt 6.
   *
   * Der Server schickt sie immer; freiwillig fuer den Uebungsbestand.
   */
  kaltmiete_fehlt?: FehlendeKaltmiete[];
  /**
   * Die Mietverhaeltnisse, die in den Zeitraum fallen und aus einem Vertrag
   * stammen, den die Software ohne Blick uebernommen und noch kein Mensch
   * bestaetigt hat. Leer im Normalfall. Sie zaehlen im Soll mit; die
   * Oberflaeche nennt sie, damit der Vermieter sieht, worauf die Zahl steht.
   * Auch Garagen, anders als in der Abrechnung. ADR 0398, Punkt 3, Issue #702.
   *
   * Der Server schickt sie immer; freiwillig fuer den Uebungsbestand.
   */
  vertrag_unbestaetigt?: UnbestaetigterVertrag[];
  /**
   * Die Mietverhaeltnisse, deren Miete fuer dieses Abrechnungsjahr noch nicht
   * bestaetigt ist: die dezente Zeile „Miete <Jahr> noch nicht bestätigt“
   * (ADR 0399, Punkt 1). Leer, wenn alles bestaetigt ist, wenn
   * Einzelzahlungen der Bank vorliegen, oder wenn das Jahr noch nicht
   * begonnen hat. Im laufenden Jahr reicht eine Bestaetigung bis zu dessen
   * Ende; danach steht ein Mietverhaeltnis wieder hier, wenn sie nicht ueber
   * das ganze Jahr reicht. Bestaetigt wird mit `mieteBestaetigen`. Die Finanzen
   * halten deshalb nicht an (ADR 0353, Punkt 4).
   *
   * Der Server schickt sie immer; freiwillig fuer den Uebungsbestand.
   */
  miete_nicht_bestaetigt?: MieteNichtBestaetigt[];
  /**
   * Bis zu welchem Tag „vollständig gezahlt“ jetzt gilt: das Ende der
   * begonnenen Monate, nach einem vergangenen Jahr dessen Ende (ADR 0399,
   * Punkt 3). Im laufenden Jahr heisst der Knopf deshalb „bis heute
   * vollständig“. Null, wenn das Jahr noch nicht begonnen hat.
   */
  miete_bestaetigung_bis?: string | null;
  /**
   * Dieselben Kennzahlen und Monate unter der **Annahme**, dass seit der
   * letzten Bestaetigung alles bezahlt wurde, und ab welchem Tag angenommen
   * ist (`angenommenAb`, „alles bezahlt seit …“). Issue #1234, ADR 0399,
   * Folgen vom 2026-10-18. Null, wenn es keinen Unterschied zum bestaetigten
   * Stand gibt. Die Oberflaeche zeigt es nur deutlich als Annahme
   * gekennzeichnet, nie anstelle von `kennzahlen`, und rechnet nichts selbst.
   *
   * Der Server schickt es immer; freiwillig fuer den Uebungsbestand.
   */
  unter_annahme?: import('./finanzen/kennzahlen.ts').UnterAnnahme | null;
};

/**
 * Ein Mietverhaeltnis, dessen Miete noch nicht bestaetigt ist. Dieselben
 * Felder wie `FehlendeKaltmiete`. ADR 0399, Punkt 1.
 */
export type MieteNichtBestaetigt = FehlendeKaltmiete & {
  /** Bis wohin die Miete schon bestaetigt ist (aus dem laufenden Jahr), oder null. */
  bestaetigt_bis: string | null;
  /**
   * Ob die Vorauszahlung im Schritt Kosten schon bestaetigt ist. Dann steht
   * sie in den Finanzen gegen die vereinbarte Vorauszahlung, und nur die
   * Kaltmiete ist nicht erfasst (`kennzahlen.kaltmieteNichtErfasstCent`).
   */
  vorauszahlung_bestaetigt: boolean;
};

/**
 * Der Rumpf von `mieteBestaetigen`: je Mietverhaeltnis und Abrechnungsjahr
 * entweder „vollständig gezahlt“ oder ein Betrag, nicht beides. Ein Betrag
 * `null` ohne `vollstaendig` nimmt die Bestaetigung zurueck. ADR 0399, Punkt 2.
 */
export type Mietbestaetigungseingabe = {
  mietverhaeltnis_id: string;
  vollstaendig?: boolean;
  /** Die Summe, die fuer Kaltmiete und Vorauszahlung eingegangen ist. */
  betrag_cent?: number | null;
};

/**
 * Eine Zeile des Fensters „Mieteingänge“: ein Mietverhaeltnis in einem Monat.
 * ADR 0458, ADR 0466.
 *
 * Bezahlt ist der Monat, wenn das Bankkonto eine Zahlung zeigt (`bank_am`)
 * oder der Vermieter „bezahlt“ gesetzt hat (`von_hand`). Eine
 * Jahresbestaetigung aus den Finanzen erscheint als `von_hand` mit
 * `aus_jahresbestaetigung`; ein Klick nimmt sie fuer diesen Monat zurueck.
 */
export type Mieteingangszeile = {
  mietverhaeltnis_id: string;
  /** JJJJ-MM. */
  monat: string;
  objekt_id: string;
  objekt: string;
  einheit_id: string;
  einheit: string;
  /** Der Hauptmieter mit Vor- und Nachname; null, wenn keiner eingetragen ist. */
  mieter: string | null;
  /**
   * Kaltmiete und Vorauszahlung des Monats, im Monat des Ein- oder Auszugs
   * anteilig. Null, wenn die Kaltmiete fehlt.
   */
  soll_cent: number | null;
  /**
   * Ob die Miete des Monats schon faellig ist: ab dem Tag nach dem dritten
   * Werktag (ADR 0466, Punkt 1). Ein kommender Monat ist nicht faellig und
   * kann trotzdem schon bezahlt sein.
   */
  faellig: boolean;
  bezahlt: boolean;
  /** Laut Bankkonto ueberwiesen: der frueheste Tag, JJJJ-MM-TT; sonst null. */
  bank_am: string | null;
  /** Von Hand als bezahlt bestaetigt, auch aus einer Jahresbestaetigung. Nie zugleich mit `bank_am`. */
  von_hand: boolean;
  /** Bezahlt nur aus einer Jahresbestaetigung der Finanzen, ohne Klick im Fenster. */
  aus_jahresbestaetigung: boolean;
  /** Der Tag des Klicks, der fuer diesen Monat gilt, JJJJ-MM-TT; sonst null. */
  geaendert_am: string | null;
};

/**
 * Der Wert der Kachel „Mieteingang ‹Monat›“ der Zentrale (ADR 0457, Punkt 2).
 */
export type Mieteingangskachel = {
  /** Der letzte faellige Monat, JJJJ-MM. */
  monat: string;
  /** Mietverhaeltnisse, die fuer den Monat Miete schulden. */
  erwartet: number;
  /** Davon bezahlt; null, wenn fuer den Monat nichts bekannt ist („Nicht bestätigt“). */
  eingegangen: number | null;
  /** Der spaeteste Klick auf „bezahlt“ im Monat, JJJJ-MM-TT; null ohne Klick. */
  bestaetigt_am: string | null;
};

/**
 * Antwort von `mieteingaengeLesen` und `mieteingaengeSetzen`. Die Zeilen
 * stehen nach Monat, der neueste zuerst; darin nach Objekt und Wohnung.
 */
export type Mieteingaenge = {
  ok: true;
  /** Der Tag, nach dem `faellig` gerechnet ist. */
  heute: string;
  zeilen: Mieteingangszeile[];
  /** Null, wenn im letzten faelligen Monat niemand Miete schuldet: dann steht keine Kachel da. */
  kachel: Mieteingangskachel | null;
};

/**
 * Rumpf von `mieteingaengeSetzen`: die Monate, die auf einmal gesetzt oder
 * zurueckgenommen werden. Ein Klick ist ein Eintrag; „Alle bezahlt“ sind alle
 * Eintraege eines Monats.
 */
export type Mieteingangseingabe = {
  monate: Array<{ mietverhaeltnis_id: string; monat: string }>;
  bezahlt: boolean;
};

/**
 * Ein Mietverhaeltnis aus einem unbestaetigten Vertrag. Dieselben Felder wie
 * `FehlendeKaltmiete`, dazu das Blatt des Vertrags, damit die Oberflaeche
 * dorthin fuehren kann, wo er bestaetigt wird. ADR 0398, Punkt 3.
 */
export type UnbestaetigterVertrag = FehlendeKaltmiete & {
  /** Der Kopf des Vertrags (`mietverhaeltnis.beleg_id`). */
  beleg_id: string;
};

/**
 * Ein Mietverhaeltnis ohne Kaltmiete im Zeitraum. Was die Oberflaeche braucht,
 * um danach zu fragen und dorthin zu fuehren, wo sie eingetragen wird.
 * ADR 0318.
 */
export type FehlendeKaltmiete = {
  mietverhaeltnis_id: string;
  einheit_id: string;
  /** Die Bezeichnung der Einheit, wie sie am Objekt steht. */
  einheit: string;
  /** Vor- und Nachname des Hauptmieters, oder null, wenn keiner dasteht. */
  mieter: string | null;
  beginn: string;
  ende: string | null;
};

export type Finanzuebersicht = {
  ok: true;
  /** Das Jahr, in dem das Wirtschaftsjahr beginnt — wie bei der Abrechnung. */
  jahr: number;
  /** Die Jahre, fuer die es etwas zu zeigen gibt, aufsteigend. */
  jahre: number[];
  /**
   * Der Name von `jahr` ueber alle Haeuser (ADR 0369, Punkt 5): "2025/2026",
   * wenn das Wirtschaftsjahr jedes Hauses nicht am 1. Januar beginnt, "2025",
   * wenn jedes am 1. Januar beginnt. Sind die Haeuser verschieden, oder gibt
   * es keines, das Jahr allein; die Namen je Haus stehen an `objekte`.
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  jahr_bezeichnung?: string;
  /**
   * Der Name jedes Jahres aus `jahre`, in derselben Reihenfolge und nach
   * derselben Regel wie `jahr_bezeichnung`. Fuer die Reiter.
   *
   * Der Server schickt es immer; freiwillig nur, damit ein Nachbau ohne es
   * auskommt.
   */
  jahre_bezeichnungen?: string[];
  /** Die Summen aller Haeuser, mit den Verhaeltnissen daraus. */
  gesamt: import('./finanzen/kennzahlen.ts').Finanzkennzahlen;
  monate: import('./finanzen/kennzahlen.ts').Finanzmonat[];
  /**
   * `gesamt` und `monate` unter der Annahme „seit der letzten Bestaetigung
   * alles bezahlt“ (Issue #1234): je Haus `unter_annahme`, ein Haus ohne
   * Unterschied mit seinen bestaetigten Werten; `angenommenAb` ist der
   * frueheste Tag. Null, wenn kein Haus einen Unterschied hat.
   *
   * Der Server schickt es immer; freiwillig fuer den Uebungsbestand.
   */
  gesamt_unter_annahme?: import('./finanzen/kennzahlen.ts').UnterAnnahme | null;
  restschuldverlauf: import('./finanzen/kennzahlen.ts').Restschuldjahr[];
  objekte: Objektfinanzen[];
};

export type Finanzantwort = Finanzuebersicht | Fehler;

// --- Die Zugaenge ------------------------------------------------------------
//
// Ein Eintrag je Route. Das Muster ist der Pfad, wie Next ihn schreibt, mit
// `[name]` fuer einen Platzhalter — so steht er auch im Dateibaum unter
// `app/api/`, und `tests/vertrag.test.ts` haelt beides gegeneinander, in beide
// Richtungen. Eine Route ohne Eintrag macht rot, ein Eintrag ohne Route auch.

export type Zugang = {
  readonly methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly muster: string;
};

export const ZUGANG = {
  /** Einen Testbestand annehmen und sein Token bekommen. ADR 0046. */
  sitzungAnnehmen: { methode: 'POST', muster: '/api/sitzung' },
  /** Wer ist gerade angemeldet. */
  sitzungLesen: { methode: 'GET', muster: '/api/sitzung' },
  /** Anmeldung mit eigener Adresse und eigenem Passwort. ADR 0067. */
  anmelden: { methode: 'POST', muster: '/api/anmeldung' },
  /**
   * Aus dem Erneuerungsschein ein neues Paar machen. Traegt **keine**
   * Sitzung im Kopf — sie ist der Weg, auf dem man eine abgelaufene ersetzt.
   * Antwort wie `anmelden`.
   */
  anmeldungErneuern: { methode: 'POST', muster: '/api/anmeldung/erneuern' },
  /**
   * Die Sitzung am Server beenden, bevor der Browser sie vergisst (ADR 0396,
   * #699). Token im Kopf, `{ erneuerung }` im Rumpf, beides freiwillig.
   * Antwort `AbmeldungAngenommen`. 503 `anmeldedienst_nicht_erreichbar` mit
   * Kennung `abmelden_nicht_erreicht`, wenn der Dienst nicht antwortet.
   */
  abmelden: { methode: 'POST', muster: '/api/abmeldung' },
  /**
   * Das eigene Passwort setzen, mit dem Link aus `scripts/lege-person-an.mjs
   * --link` (ADR 0452, #699). Der Link fuehrt auf die Seite
   * `/passwort-setzen` und traegt im Fragment (`#access_token=…`) ein Token;
   * die Seite schickt es im Kopf wie jedes andere. Rumpf
   * `PasswortSetzenAnfrage`, Antwort `AnmeldungAngenommen`: danach ist der
   * Mensch mit dem neuen Passwort angemeldet. 401 `nicht_angemeldet`, wenn
   * der Link nicht mehr gilt; 422 `passwort_ungueltig` mit Kennung
   * `passwort_zu_kurz`, `passwort_zu_lang` oder `passwort_abgelehnt`.
   */
  passwortSetzen: { methode: 'POST', muster: '/api/passwort' },
  /**
   * Ein Paket der Klickspur ablegen (ADR 0441, #1428). Rumpf `Klickpaket`,
   * Antwort `KlickpaketAngenommen`. Die Seite schickt alle paar Sekunden und
   * beim Verlassen mit `fetch(…, { keepalive: true })`; `sendBeacon` kann das
   * Token nicht mitschicken. Eine Absage (`rumpf_ungueltig`) zeigt die Seite
   * niemandem.
   */
  klickspurSenden: { methode: 'POST', muster: '/api/klickspur' },
  /**
   * Ein Feedback ablegen (ADR 0442, #1429). Rumpf `Feedbackeingang`, Antwort
   * `FeedbackAngenommen`. Absage `rumpf_ungueltig` mit Kennung
   * `angaben_unvollstaendig`, wenn der Text leer ist oder etwas nicht passt.
   */
  feedbackSenden: { methode: 'POST', muster: '/api/feedback' },
  /**
   * Datei ablegen und verzeichnen. Erst Bucket, dann Zeile — ADR 0051.
   *
   * Gelesen wird hier **nicht** mehr. Das kostet Geld und braucht die
   * Zustimmung des Vermieters; beides gehoert an den Abschluss des
   * Teilschritts und nicht an jede einzelne Datei. Siehe ADR 0079.
   */
  belegAnnehmen: { methode: 'POST', muster: '/api/belege' },
  /** Aus einem gelesenen Beleg werden Zahlen. Einmalig. ADR 0052. */
  belegBestaetigen: { methode: 'POST', muster: '/api/belege/[id]/bestaetigen' },
  /**
   * „Reparatur, trage ich selbst“ (ADR 0495, Punkt 7): Rumpf wie
   * `belegBestaetigen`, wie die Maske ihn zeigt. Der Server bestaetigt mit
   * einer Position: Instandhaltung, `nicht_umlagefaehig`, Betrag die Summe der
   * Positionen, Zeitraum vom fruehesten Anfang bis zum spaetesten Ende,
   * Lohnkosten die Summe, keine Frage. Antwort und Maengel wie dort. Nur an
   * einer Rechnung (geltende Art `rechnung`), sonst `selbst_tragen_nur_rechnung`.
   */
  belegSelbstTragen: { methode: 'POST', muster: '/api/belege/[id]/selbst-tragen' },
  /**
   * Die Antwort auf die Vertragsfrage an einer Position (ADR 0495, Punkt 4):
   * `{ position: { kostenart_code, umlageschluessel, einheit_id,
   * leistungszeitraum_von, leistungszeitraum_bis, klaerung_antwort },
   * umlegen, objekt_id? }`. Der Server rechnet nach, ob die Frage gestellt
   * ist, und schreibt nur dann je Mietverhaeltnis mit unbekanntem Vertrag;
   * sonst `vertragsfrage_nicht_gestellt`. `objekt_id`: das Haus der Maske,
   * sonst gilt das am Beleg. Antwort `Vertragsfrageantwort`.
   */
  vertragsfrageBeantworten: { methode: 'POST', muster: '/api/belege/[id]/vertragsfrage' },
  /**
   * Eine Rechnung ohne Datei erfassen und mit den Angaben uebernehmen, in
   * einem Schritt (ADR 0383). Rumpf wie `belegBestaetigen`
   * (`BestaetigungEingang`), `objekt_id` ist hier Pflicht. Antwort wie dort
   * (`BelegBestaetigt`, Status 201), `beleg_id` ist die Kennung des neuen
   * Belegs. Maengel wie dort, mit dem Objekt am Feld `objekt_id`; bei einem
   * Mangel entsteht kein Beleg.
   *
   * Rumpf `RechnungOhneDateiEingang`: dazu `beleg_id`, Pflicht, eine uuid,
   * die die Maske einmal beim Oeffnen erzeugt. Dieselbe Kennung zweimal
   * bucht nicht zweimal: steht darunter schon die Rechnung, antwortet der
   * Server mit ihr (201, `schon_erfasst: true`). Gehoert sie einem Dokument
   * mit Datei: `zustand_unmoeglich`, Kennung `kennung_vergeben`. Ist die
   * Rechnung inzwischen zurueckgenommen und hat einen Entwurf:
   * `stand_geaendert`.
   */
  belegOhneDatei: { methode: 'POST', muster: '/api/belege/ohne-datei' },
  /**
   * Die Bestaetigung zuruecknehmen, damit ein Tippfehler nicht endgueltig ist.
   * Eine freigegebene Abrechnung sperrt das nicht; steht der Beleg in einer
   * freigegebenen Fassung, nennt die Antwort sie in `freigegebene_fassungen`
   * (ADR 0287, Issue #674).
   */
  belegBestaetigungZuruecknehmen: { methode: 'DELETE', muster: '/api/belege/[id]/bestaetigen' },
  /**
   * Der Entwurf einer Rechnung, ADR 0255. Antwort `BelegentwurfStand`; ohne
   * Entwurf ist `entwurf` null. Ohne Entwurf an einem ungeprueften, gelesenen
   * Kostenbeleg traegt `vorbelegung` das Formular aus der Lesung (ADR 0261).
   */
  belegEntwurfLesen: { methode: 'GET', muster: '/api/belege/[id]/entwurf' },
  /**
   * Den Entwurf speichern, ohne zu bestaetigen. Rumpf `Belegentwurf`, Antwort
   * `BelegentwurfStand`. Ersetzt den vorigen ganz. Geprueft wird nur die Form
   * (`EntwurfAbgewiesen`, `rumpf_ungueltig`), und zwar vor allem anderen.
   * Ein bestaetigter Beleg mit stimmiger Form: `bereits_bestaetigt` -- erst
   * dann `belegBestaetigungZuruecknehmen` und noch einmal speichern; ein 422
   * heisst, nichts zuruecknehmen. Eine angehaengte Datei statt des Kopfes:
   * `zustand_unmoeglich`.
   */
  belegEntwurfSpeichern: { methode: 'PUT', muster: '/api/belege/[id]/entwurf' },
  /** Den Entwurf verwerfen. Antwort `BelegentwurfStand` ohne Entwurf. */
  belegEntwurfVerwerfen: { methode: 'DELETE', muster: '/api/belege/[id]/entwurf' },
  /** Alle Belege des Nutzers, samt Eingang. */
  belegeLesen: { methode: 'GET', muster: '/api/belege' },
  /**
   * Genau diese eine Datei entfernen, nur solange sie nicht bestaetigt ist.
   * Was an ihr haengt, wird geloest und nicht mitgeloescht; die Antwort nennt
   * es (`BelegEntfernt`), dazu die Kennung zum Zurueckholen. ADR 0218,
   * ADR 0330.
   */
  belegEntfernen: { methode: 'DELETE', muster: '/api/belege/[id]' },
  /**
   * Ein Dokument aus mehreren Dateien aufteilen, am Kopf: Rumpf `Aufteilung`,
   * Antwort `BelegAufgeteilt`. Ein bestaetigter Kopf oder eine bestaetigte
   * Datei unter `entfernen`: `bereits_bestaetigt` — abspalten darf man eine
   * bestaetigte Datei. Am angehaengten Blatt statt am Kopf:
   * `zustand_unmoeglich`. Eine fremde, doppelte oder gar keine Kennung:
   * `rumpf_ungueltig`. Scheitert es mittendrin: `serverfehler` mit
   * `erledigt` (`AufteilungAbgebrochen`). ADR 0218.
   */
  belegAufteilen: { methode: 'POST', muster: '/api/belege/[id]/aufteilen' },
  /**
   * Ein Entfernen zurueckholen, eine Viertelstunde lang: Rumpf
   * `{ kennung }` aus `wiederherstellen` der Antwort von `belegEntfernen` oder
   * `belegAufteilen`, Antwort `BelegWiederhergestellt`. Zu spaet:
   * `wiederherstellen_abgelaufen`. Eine unbekannte Kennung:
   * `beleg_nicht_gefunden`. ADR 0330.
   */
  belegWiederherstellen: { methode: 'POST', muster: '/api/belege/wiederherstellen' },
  /**
   * Zwei Dokumente derselben Station von Hand verbinden, am Kopf des vorderen:
   * Rumpf `{ mit }`, Antwort `DokumenteVerbunden`. Danach wie nach dem
   * Zusammenfuegen `belegAuslesen` am Kopf, solange `nachzulesen`. Ein
   * angehaengtes Blatt statt eines Kopfes: `zustand_unmoeglich`. Zwei
   * Schritte, zwei Objekte, Angaben des Vermieters am zweiten Dokument oder
   * ein fehlendes `mit`: `rumpf_ungueltig` mit `feld: "mit"`. Geprueft oder
   * uebernommen: `bereits_bestaetigt`. ADR 0302. Seit ADR 0435 darf eines
   * der beiden ein uebernommener Mietvertrag sein, seit ADR 0446 auch eine
   * uebernommene Rechnung: es ist dann der Kopf, und die Antwort traegt
   * `nachgereicht`.
   */
  belegeVerbinden: { methode: 'POST', muster: '/api/belege/[id]/verbinden' },
  /**
   * Was eine nachgereichte Seite einem uebernommenen Mietvertrag hinzufuegt,
   * am Kopf oder an einem Blatt: Antwort `Nachtrag`. Ohne uebernommenes
   * Mietverhaeltnis: `zustand_unmoeglich` mit `noch_nicht_uebernommen`.
   * ADR 0435, Issue #1379.
   */
  belegNachtrag: { methode: 'GET', muster: '/api/belege/[id]/nachtrag' },
  /**
   * Die gewaehlten Ergaenzungen eintragen, Rumpf `{ uebernehmen: [...] }`
   * aus `Nachtragsergaenzung`, auch leer: Antwort `NachtragEingetragen`.
   * Eingetragen wird nur in Luecken; der Nachtrag ist danach erledigt. Ein
   * unbekanntes Feld: `rumpf_ungueltig`. ADR 0435.
   */
  belegNachtragEintragen: { methode: 'POST', muster: '/api/belege/[id]/nachtrag' },
  /**
   * Eine fehlende Seite am Dokument selbst nachreichen, als Formular mit
   * `datei`, am Kopf oder an einem Blatt: Antwort `SeiteNachgereicht`. Die
   * Datei wird im Schritt und beim Haus des Dokuments abgelegt, mit dessen
   * Fragebogen gelesen und an ihrer Seitenzahl eingehaengt. Ein uebernommenes
   * Dokument, das nichts nimmt: `bereits_bestaetigt`, und nichts ist
   * abgelegt. Sonst die Absagen des Hochladens und des Verbindens. ADR 0446,
   * Issue #1464.
   */
  belegNachreichen: { methode: 'POST', muster: '/api/belege/[id]/nachreichen' },
  /**
   * Der Hinweis auf eine fehlende Seite des ganzen Dokuments, vor und nach
   * der Uebernahme: Antwort `FehlendeSeite`. ADR 0446, Punkt 12.
   */
  belegFehlendeSeite: { methode: 'GET', muster: '/api/belege/[id]/fehlende-seiten' },
  /**
   * Den Hinweis wegklicken, Rumpf `{ schluessel }` aus `FehlendeSeite`:
   * Antwort `FehlendeSeiteWeggeklickt`. Ein Schluessel, der nicht die heutige
   * Luecke ist: `zustand_unmoeglich` mit `frage_erledigt`. ADR 0446, Punkt 13.
   */
  belegFehlendeSeiteWegklicken: { methode: 'POST', muster: '/api/belege/[id]/fehlende-seiten' },
  /**
   * Die offenen Fragen „Gehören diese beiden Seiten zusammen?“ am Dokument:
   * Antwort `Grenzfragen`. ADR 0524, Issue #1777.
   */
  belegGrenzfragen: { methode: 'GET', muster: '/api/belege/[id]/grenzfrage' },
  /**
   * Eine davon beantworten, Rumpf `{ schluessel, antwort: 'ja' | 'nein' }`:
   * Antwort `Grenzfragebeantwortet`. „ja“ verbindet wie `belegVerbinden`, mit
   * dessen Absagen. Eine Frage, die nicht mehr offen ist: `zustand_unmoeglich`
   * mit `frage_erledigt`. ADR 0524.
   */
  belegGrenzfrageBeantworten: { methode: 'POST', muster: '/api/belege/[id]/grenzfrage' },
  /**
   * Was eine nachgereichte Seite einer uebernommenen Rechnung Neues liefert:
   * Antwort `Rechnungsnachtrag`. Nicht uebernommen: `zustand_unmoeglich` mit
   * `noch_nicht_uebernommen`. ADR 0446, Punkte 15 und 16.
   */
  belegRechnungsnachtrag: { methode: 'GET', muster: '/api/belege/[id]/rechnungsnachtrag' },
  /**
   * Die neuen Werte liegen lassen: Antwort `RechnungsnachtragErledigt`. An
   * der Rechnung aendert sich nichts. ADR 0446, Punkt 16.
   */
  belegRechnungsnachtragErledigen: { methode: 'POST', muster: '/api/belege/[id]/rechnungsnachtrag' },
  /**
   * Ein Dokument von Hand umbenennen, am Kopf. Rumpf `{ name: string | null }`,
   * Antwort `BelegUmbenannt`. Leer, nur Leerraum oder null setzt auf den Namen
   * nach der Regel zurueck. Mehr als 120 Zeichen oder Steuerzeichen:
   * `rumpf_ungueltig` mit `feld: 'name'`. Am angehaengten Blatt statt am Kopf:
   * `zustand_unmoeglich`. Auch an einem bestaetigten Dokument. ADR 0277.
   */
  belegUmbenennen: { methode: 'PUT', muster: '/api/belege/[id]/name' },
  dokumentAblegen: { methode: 'PUT', muster: '/api/belege/[id]/ablage' },
  /** Einen Beleg aus dem Eingang einem Haus zuordnen oder umhaengen. */
  belegZuordnen: { methode: 'POST', muster: '/api/belege/[id]/zuordnung' },
  /**
   * Der Weg zurueck (ADR 0352): ein umgehaengtes Dokument wieder dem Objekt
   * zuordnen, mit dem es hochgeladen wurde. Ohne Rumpf. Eine ohne Karte
   * uebernommene Rechnung wird dabei zurueckgenommen; eine gepruefte nicht.
   */
  belegObjektZurueck: { methode: 'POST', muster: '/api/belege/[id]/objekt-zurueck' },
  /**
   * Die Rechnungen eines Stapels aus „Objekt anlegen“ ihrem Objekt zuordnen,
   * sobald jeder Mietvertrag des Stapels entschieden ist (ADR 0481), seit
   * ADR 0485 auch eigene Abrechnungen, Mietanpassungen und begleitende
   * Dokumente, mit den Zahlen je Objekt. Rumpf
   * `{ beleg_ids: string[] }`, hoechstens 200, Antwort `StapelZugeordnet`.
   * Ob es so weit ist, prueft der Server; ein zweiter Aufruf ist harmlos.
   */
  stapelZuordnen: { methode: 'POST', muster: '/api/belege/stapel-zuordnen' },
  /**
   * Der offene Stapel aus „Objekt anlegen“, damit die Seite nach dem
   * Neuladen dort weitermacht (ADR 0481, Folgen vom 2026-11-09). Antwort
   * `OffenerStapel`.
   */
  stapelOffen: { methode: 'GET', muster: '/api/belege/stapel-zuordnen' },
  /**
   * Die Art eines Dokuments bestaetigen, nach dem Lesen, am Kopf. Rumpf
   * `ArtEingabe`, Antwort `ArtBestaetigt`. Wechselt der Fragebogen, liest der
   * Server das Dokument in derselben Anfrage neu -- ein Modellaufruf je Blatt.
   * Nur solange aus dem Dokument nichts uebernommen ist (geprueft, ein
   * Mietverhaeltnis, eine Mietanpassung, eine Kostenzeile, eine eigene
   * Abrechnung, als frueherer Vertrag abgelegt): sonst `bereits_bestaetigt`.
   * Von einem Sperrfach in eine Art, die Kosten traegt, erst mit
   * `sperrfach_gesehen`: sonst `sperrfach_verlassen`. ADR 0234.
   */
  artBestaetigen: { methode: 'POST', muster: '/api/belege/[id]/art' },
  /**
   * Die bestaetigte Art zuruecknehmen. Unter denselben Bedingungen wie das
   * Bestaetigen; danach gilt wieder die gelesene Art, und wechselt damit der
   * Fragebogen, wird ebenso neu gelesen. Antwort `ArtBestaetigt`. Ist keine
   * bestaetigt, geschieht nichts. ADR 0234, Punkt 5.
   */
  artZuruecknehmen: { methode: 'DELETE', muster: '/api/belege/[id]/art' },
  /**
   * Das abgelegte Blatt lesen. Ein Modellaufruf, ausdruecklich angestossen.
   *
   * Je Beleg einer und nicht je Stapel: zwoelf Vertraege in einem Aufruf sind
   * vierundzwanzig Modellaufrufe hintereinander, und die Anfrage laeuft ab,
   * bevor der letzte zurueck ist. Die Oberflaeche ruft der Reihe nach und
   * zeigt, wie weit sie ist. Siehe ADR 0079.
   *
   * Traegt der Beleg eine Stufe, muss deren Station abgeschickt sein. Sonst
   * `stufe_nicht_abgeschlossen`. Siehe ADR 0080.
   */
  belegAuslesen: { methode: 'POST', muster: '/api/belege/[id]/auslesen' },
  /**
   * Der Stammdatenvorschlag aus einem gelesenen Mietvertrag. Legt nichts an.
   * ADR 0089.
   */
  vertragsvorschlag: { methode: 'GET', muster: '/api/belege/[id]/vertragsvorschlag' },
  /**
   * Der Vorschlag aus einem gelesenen Anpassungsschreiben: welches
   * Mietverhaeltnis gemeint sein koennte, was sich aendert, und wie weit der
   * auf dem Blatt genannte bisherige Betrag vom gespeicherten abweicht. Legt
   * nichts an. ADR 0119. Seit ADR 0227 `von_hand`: schlaegt die Belegseite
   * kein Mietverhaeltnis vor -- keines gefunden, oder das Schreiben gilt nach
   * dem Ende des gefundenen --, das Objekt, das die Einstufung ihm zuordnet,
   * und seine Mietverhaeltnisse, aus denen der Vermieter selbst waehlt; sonst
   * null.
   */
  anpassungsvorschlag: { methode: 'GET', muster: '/api/belege/[id]/anpassungsvorschlag' },
  /**
   * Die Anpassung anwenden. Der Rumpf traegt das vom Vermieter gewaehlte
   * Mietverhaeltnis — die Wahl ist der Grund, aus dem diese Route getrennt
   * vom Vorschlag steht. ADR 0119. Seit ADR 0226 wahlweise auch `gilt_ab`,
   * die drei neuen Betraege und `ohne_stufe` (ohne Stufe als erledigt
   * vermerken); `Anwendungsangaben` in lib/server/mietanpassung.ts. Seit
   * ADR 0227 `von_hand: true` fuer ein Mietverhaeltnis aus `von_hand` im
   * Vorschlag, und `ohne_stufe` ohne `mietverhaeltnis_id`: das Schreiben unter
   * seinem Objekt archivieren. Die Antwort traegt `von_hand`, und
   * `mietverhaeltnis_id` ist beim Archivieren null.
   */
  anpassungAnwenden: { methode: 'POST', muster: '/api/belege/[id]/anpassung' },
  /**
   * Die Aenderung der Vorauszahlung aus einer eigenen Abrechnung als Stufe
   * eintragen, auf die Bestaetigung des Vermieters. Rumpf
   * `VorauszahlungsaenderungEingabe`, Antwort
   * `VorauszahlungsaenderungEingetragen`. ADR 0325.
   */
  vorauszahlungsaenderungBestaetigen: { methode: 'POST', muster: '/api/belege/[id]/vorauszahlungsaenderung' },
  /**
   * Die offenen Aenderungen der Vorauszahlung aus allen eigenen
   * Abrechnungen, Vorschlaege und Aufgaben, berechnet. Antwort
   * `Vorauszahlungsaenderungen`. ADR 0325, Punkt 8.
   */
  vorauszahlungsaenderungenLesen: { methode: 'GET', muster: '/api/vorauszahlungsaenderungen' },
  /**
   * Eine Mietanpassung eintragen, **ohne** dass ein Schreiben vorliegt.
   *
   * Das Gegenstueck zu `anpassungAnwenden`: dort kommt sie aus einem
   * hochgeladenen Blatt, hier aus der Hand des Vermieters. Bis zum 2026-09-22
   * gab es nur den ersten Weg — die Zeile mit `beleg_id: null` sieht
   * Migration 0042 seit jeher vor („Null heisst: von Hand eingetragen"), und
   * herstellen konnte sie nichts.
   *
   * Am Objekt und nicht am Mietverhaeltnis: das Mietverhaeltnis steht im
   * Rumpf und wird gegen die dieses Hauses gehalten. Eine falsch zugeordnete
   * Anpassung aendert die Miete eines fremden Mieters.
   *
   * **Das Schreiben an den Mieter erzeugt diese Route nicht.** → ADR 0111,
   * ADR 0156, Issue #209
   */
  anpassungEintragen: { methode: 'POST', muster: '/api/objekte/[id]/mietanpassungen' },
  /**
   * Die Antwort auf "Hat der Mieter zugestimmt?". Drei Gestalten, nicht zwei:
   * ja, nein-mit-anderer-Zahl, nein-bleibt-beim-alten. ADR 0119. Seit
   * ADR 0226 auch zu einer Mieterhoehung, die mit ihrem Vertrag bestaetigt ist
   * und schon galt (`nicht_noetig`): gefragt wird dort nicht, eine Antwort des
   * Mieters laesst sich trotzdem eintragen.
   */
  zustimmungBeantworten: { methode: 'POST', muster: '/api/mietanpassungen/[id]/zustimmung' },
  /**
   * Die Anpassungen, zu denen noch eine Antwort aussteht — die offenen Punkte
   * im Dashboard. ADR 0119.
   */
  offeneZustimmungen: { methode: 'GET', muster: '/api/mietanpassungen/offen' },
  /**
   * Das "Fertig" der Vertragspruefung. Stuft die ungeprueften
   * Mieterhoehungsschreiben gegen den heutigen Stand ein. Ohne Rumpf. Antwort
   * `SchreibenEingeordnet`: `eingeordnet` (von der Software ins Archiv
   * eingeordnet, mit Grund und Satz) und `offen` (was eine Wirkung haben
   * koennte, mit Satz und berechneter Zuordnung). Schreibt nichts: kein
   * Objekt, keine Stufe, kein Haken -- nur den Vermerk im Protokoll. Die
   * Oberflaeche ruft sie, wenn der Vermieter die Pruefung seiner Vertraege
   * abschliesst. ADR 0227, Punkt 11.
   */
  schreibenEinordnen: { methode: 'POST', muster: '/api/mietanpassungen/archiv' },
  /**
   * Die Einstufung fuer Archiv, Aufgaben und Zaehler: jedes
   * Mieterhoehungsschreiben, das zu keiner Stufe geworden ist, und jeder als
   * frueher markierte Vertrag -- berechnet bei jedem Aufruf, einmal Bestand je
   * Anfrage. Im Archiv steht, was `archiv: true` traegt. Aendert nichts.
   * Antwort `Einstufungsliste`. Getrennt von `belegeLesen`, weil die Liste der
   * Belege beim Hochladen oft abgefragt wird. ADR 0227, Punkte 8 und 11.
   */
  schreibenEinstufen: { methode: 'GET', muster: '/api/mietanpassungen/einstufung' },
  /**
   * Holt ein Dokument aus dem Archiv zurueck, gleich wer es dorthin gebracht
   * hat: die Software, der Vermieter ohne Stufe, oder er als frueheren
   * Vertrag. Ohne Rumpf. Danach ist es wieder offen, und die Software ordnet
   * es nie wieder von selbst ein; ein Vertrag geht dann nur noch ueber den
   * Pruefbildschirm. Antwort `Zurueckgeholt`. Keine Miete und keine Stufe
   * aendert sich. ADR 0227, Punkt 10.
   */
  zurueckholen: { methode: 'POST', muster: '/api/belege/[id]/zurueckholen' },
  /**
   * Speichert die Antwort des Vermieters auf einen Hinweis des
   * Pruefbildschirms, oder nimmt sie zurueck (`antwort: null`). Rumpf
   * `Hinweisantworteingabe`, Antwort `Hinweisbeantwortet`. Nur auf eine Frage,
   * die der Vorschlag gerade stellt; sonst `zustand_unmoeglich`. Bei einer
   * Zeile entscheidet die Antwort, ob sie zur Miete zaehlt (ADR 0257); sonst
   * aendert sie nichts. ADR 0256.
   */
  hinweisantwort: { methode: 'POST', muster: '/api/belege/[id]/hinweisantwort' },
  /**
   * Beantwortet eine gezielte Rueckfrage zu einem gelesenen Mietvertrag oder
   * einer eigenen Abrechnung, oder nimmt die Antwort zurueck (`antwort:
   * null`). Rumpf `Rueckfrageeingabe`, Antwort `Rueckfragebeantwortet`. Nur auf
   * eine Frage, die der Server gerade stellt, und nur in ihrer Form; sonst
   * `zustand_unmoeglich` oder `rumpf_ungueltig`. Nach der letzten Antwort auf
   * eine eigene Abrechnung uebernimmt der Server sie, ungeprueft. ADR 0297.
   */
  rueckfrageBeantworten: { methode: 'POST', muster: '/api/belege/[id]/rueckfrage' },
  /**
   * Setzt die Angabe „Das ganze Haus ist an einen Mieter vermietet“ an einem
   * gelesenen, nicht uebernommenen Mietvertrag, waehlt sie ab oder nimmt sie
   * zurueck. Rumpf `Ganzeshauseingabe`, Antwort `Ganzeshausgesetzt`. Gilt sie,
   * heisst die Einheit wie im Vertrag, sonst „Ganzes Haus“, und nach der Lage
   * wird nicht gefragt. Dieselbe Angabe ist die Antwort `ganzes_haus` auf die
   * Frage nach der Lage. ADR 0507.
   */
  ganzesHausSetzen: { methode: 'PUT', muster: '/api/belege/[id]/ganzes-haus' },
  /**
   * Wie es um ein gelesenes, nicht uebernommenes Dokument steht:
   * `Rueckfragestand` mit `weg` (`ohne_pruefseite`, `fragen`, `pruefseite`).
   * Antwort `{ ok, beleg_id, art, stand }`, `stand` null, wenn es uebernommen
   * ist oder seine Station noch gelesen wird. Legt nichts an. ADR 0297.
   */
  rueckfragen: { methode: 'GET', muster: '/api/belege/[id]/rueckfragen' },
  /**
   * Die Dokumente, die auf eine Antwort warten, fuer die Liste nach dem
   * Hochladen. Antwort `OffeneRueckfragen`. Legt nichts an. ADR 0297,
   * Entscheidung 3.
   */
  offeneRueckfragen: { methode: 'GET', muster: '/api/rueckfragen' },
  /**
   * Wann eine Rechnung bezahlt wurde: der Bezahlt-Haken der Rechnungsliste
   * und "bezahlt im …" am Beleg. Rumpf `BelegzahlungEingang`
   * (`bezahlt_im_monat`, `bezahlt_im_jahr`, `zahlungsdatum`; fehlt ein Feld,
   * bleibt es, null leert es), Antwort `BelegzahlungGesetzt`. ADR 0355. Geht bei einem ungeprueften
   * wie bei einem bestaetigten Beleg und aendert an der Bestaetigung nichts.
   * Ein Datum ausserhalb des angegebenen Abrechnungsjahrs ist
   * `angaben_unvollstaendig`, ebenso ein Jahr ausserhalb von 2000 bis zum
   * laufenden Jahr plus eins. Eine freigegebene Abrechnung sperrt nichts;
   * trifft der Wechsel des Jahres eine freigegebene Fassung, nennt die
   * Antwort sie in `freigegebene_fassungen` (ADR 0287). ADR 0253, Issue #582.
   */
  belegZahlung: { methode: 'POST', muster: '/api/belege/[id]/zahlung' },
  /**
   * Die Seiten des Dokuments als kurzlebige, signierte URLs auf die abgelegten
   * Dateien.
   *
   * Der Bucket ist privat; ohne diese Route kommt der Browser nicht an die
   * eigene Aufnahme. Die Signaturen laufen nach fuenfzehn Minuten ab — dann
   * erneut aufrufen, das kostet nichts. ADR 0092.
   */
  vertragsblatt: { methode: 'GET', muster: '/api/belege/[id]/blatt' },
  /**
   * Was aus den gelesenen Feldern dieses Dokuments bei der Uebernahme
   * geworden ist: je Feld gelesen, vorgelegt, uebernommen, Sicherheit und
   * Stelle auf dem Blatt. Entsteht beim Uebernehmen von selbst; diese Route
   * liest nur. Ein Dokument ohne Uebernahme antwortet mit einer leeren
   * Liste. ADR 0173.
   */
  feldabgleich: { methode: 'GET', muster: '/api/belege/[id]/feldabgleich' },
  /**
   * Wo jedes gelesene Feld eines Belegs auf dem Blatt steht, nach dem
   * Fragebogen, mit dem er gelesen wurde. Fuer die Rahmen neben der Maske
   * einer Rechnung, die keinen Vorschlag hat (Issue #360). Legt nichts an;
   * ein ungelesener Beleg antwortet mit einer leeren Sammlung.
   */
  belegFundstellen: { methode: 'GET', muster: '/api/belege/[id]/fundstellen' },
  /**
   * Aus dem bestaetigten Vorschlag werden Haus, Wohnung und Mietverhaeltnis.
   *
   * Jeder Wert kommt aus dem Rumpf, also aus dem, was der Vermieter geprueft
   * hat — der Server liest den Vorschlag nicht noch einmal ein. Er vermerkt
   * danach `vom_nutzer_geprueft` am Blatt und laesst das Mietverhaeltnis darauf
   * zeigen. Regel 8, ADR 0002, ADR 0092.
   */
  vertragUebernehmen: { methode: 'POST', muster: '/api/belege/[id]/uebernahme' },
  /**
   * Ein ungeprueft uebernommenes Blatt bestaetigen: einen Mietvertrag, den
   * die Software ohne Pruefbildschirm uebernommen hat, oder eine eigene
   * Abrechnung ebenso. Rumpf `{ bestaetigt: true }`, sonst geschieht nichts.
   * Es entsteht nichts Neues: das Blatt wird geprueft, und der Feldabgleich
   * haelt fest, was zu diesem Zeitpunkt am Mietverhaeltnis beziehungsweise an
   * der Abrechnung steht. Berichtigt wird vorher ueber die Stammdaten.
   * ADR 0206, Punkt 6.
   */
  uebernahmeBestaetigen: { methode: 'POST', muster: '/api/belege/[id]/uebernahme/bestaetigung' },
  /**
   * Einen Mietvertrag als frueheren Vertrag ablegen, statt ihn zu uebernehmen.
   *
   * Nur, wenn die gewaehlte Wohnung ein juengeres Mietverhaeltnis hat, das vor
   * dem Stichtag begann -- der Vorschlag sagt das mit
   * `einheit_vorschlag.zusammenlegung.art === 'frueherer_vertrag'`, und der
   * Server rechnet es selbst nach. Es entsteht kein Mietverhaeltnis. ADR 0213.
   * Seit ADR 0223 auch mit `auszug`, wenn der Tag nach dem Auszug vor dem
   * Stichtag liegt oder der Vermieter die Frage danach verneint hat; Objekt und
   * Einheit sind dann freiwillig.
   */
  vertragFrueherAblegen: { methode: 'POST', muster: '/api/belege/[id]/frueherer-vertrag' },
  /**
   * Die gelesene eigene Betriebskostenabrechnung zur Durchsicht. ADR 0098.
   * Legt nichts an und kostet nichts.
   */
  abrechnungsvorschlag: { methode: 'GET', muster: '/api/belege/[id]/abrechnungsvorschlag' },
  /**
   * Aus der bestaetigten Abrechnung werden Zeilen — aber keine Kostenzeile und
   * keine Umlagepraxis. ADR 0098.
   */
  abrechnungUebernehmen: { methode: 'POST', muster: '/api/belege/[id]/abrechnung-uebernahme' },
  /**
   * Einzelne gespeicherte Werte eines uebernommenen Blattes berichtigen:
   * Zeitraum, Vorauszahlung, Saldo, je Zeile die beiden Betraege. Was fehlt,
   * bleibt; null leert. Bestaetigt nichts. ADR 0240, Issue #529.
   */
  abrechnungBerichtigen: { methode: 'PATCH', muster: '/api/belege/[id]/abrechnung-uebernahme' },
  /**
   * Die eigene Abrechnung gehoert zu keinem Objekt des Vermieters: sie geht
   * ins Archiv, uebernommen oder nicht. Ohne Rumpf, wiederholbar. Antwort
   * `AbrechnungArchiviert`; zurueck ueber `zurueckholen`. ADR 0391, Issue #942.
   */
  abrechnungArchivieren: { methode: 'POST', muster: '/api/belege/[id]/abrechnung-archiv' },
  /**
   * Eine durchweg klar gelesene Rechnung ohne Karte uebernehmen, ungeprueft
   * (ADR 0315, Punkt 2). Ohne Rumpf: die Werte kommen aus der gespeicherten
   * Lesung, und ob sie klar genug sind, stellt der Server fest. Antwort
   * `RechnungUebernommen`, sonst `nicht_klar_gelesen`.
   */
  rechnungUebernehmen: { methode: 'POST', muster: '/api/belege/[id]/rechnung-uebernahme' },
  /**
   * Die Umlagepraxis eines Hauses fuer ein Jahr. GET schlaegt sie aus den
   * bestaetigten Blaettern vor, POST ist die Bestaetigung, die sie anlegt —
   * die Handlung aus ADR 0097.
   */
  umlagepraxisVorschlag: { methode: 'GET', muster: '/api/objekte/[id]/umlagepraxis/[jahr]' },
  umlagepraxisBestaetigen: { methode: 'POST', muster: '/api/objekte/[id]/umlagepraxis/[jahr]' },
  /**
   * Was fuer dieses Haus **gilt** — und nicht, was die Blaetter vorschlagen.
   *
   * Ohne Jahr im Pfad, mit freiwilligem `?jahr=`. Die beiden daruber lesen die
   * Blaetter eines bestimmten Jahres; dieser liest die bestaetigte Praxis und
   * sagt, welcher Schluessel heute gilt, seit wann, woher und mit welcher
   * Begruendung. ADR 0097 verlangt genau diese Angaben, bevor irgendwo
   * vorbelegt wird. → Issue #115, ADR 0146
   */
  umlagepraxisStand: { methode: 'GET', muster: '/api/objekte/[id]/umlagepraxis' },
  /**
   * Der Verbrauchsanteil aus den Abrechnungen. GET: je Art Vorschlag, Quellen
   * und offener Punkt. POST: den Vorschlag eines Dokuments uebernehmen, die
   * Zahl setzt der Server. ADR 0241, Issue #354.
   */
  verbrauchsanteilVorschlag: { methode: 'GET', muster: '/api/objekte/[id]/verbrauchsanteil' },
  verbrauchsanteilUebernehmen: { methode: 'POST', muster: '/api/objekte/[id]/verbrauchsanteil' },
  /**
   * Das eigene Konto eines Hauses setzen oder, mit `null`, entfernen -- dann
   * gilt wieder das des Profils. Gelesen wird es mit dem Objekt. ADR 0243.
   */
  objektZahlungskontoSetzen: { methode: 'PUT', muster: '/api/objekte/[id]/zahlungskonto' },
  /**
   * Rechnen, ohne zu schreiben. ADR 0047. Die Antwort ist eine
   * `Rechenansicht`: dazu der Fingerabdruck, den jede Handlung mitschickt,
   * und die Haken eines gespeicherten Standes mit gleichem Ergebnis. ADR 0231.
   */
  abrechnungRechnen: { methode: 'GET', muster: '/api/objekte/[id]/abrechnung/[jahr]' },
  /**
   * Die Antwort auf die Frage der Abrechnung nach einem unbekannten Stichtag
   * einer Vorauszahlung (Hindernis `vorauszahlung_stichtag_offen`). Rumpf
   * `Stichtagsantwort`, Antwort `StichtagBeantwortet`. Der Server rechnet den
   * Zeitraum aus Objekt und Jahr selbst und prueft die Antwort gegen die
   * Spanne; danach wird neu gerechnet. ADR 0236, Issue #523.
   */
  vorauszahlungStichtag: { methode: 'POST', muster: '/api/objekte/[id]/abrechnung/[jahr]/vorauszahlung' },
  /**
   * Die Antwort auf die Frage der Abrechnung nach einem anderen bisherigen
   * Betrag (Hindernis `bisheriger_betrag_offen`). Rumpf
   * `BisherigerBetragAntwort`, Antwort `BisherigerBetragBeantwortet`. Der
   * Server rechnet den Zeitraum aus Objekt und Jahr selbst, stellt die Frage
   * noch einmal und haelt die Antwort dagegen; danach wird neu gerechnet.
   * ADR 0519, Issue #1718.
   */
  bisherigerBetragBeantworten: { methode: 'POST', muster: '/api/objekte/[id]/abrechnung/[jahr]/bisheriger-betrag' },
  /**
   * Was je Kostenart auf eine gewerbliche Einheit entfaellt und vor der Umlage
   * abgezogen wird. PUT ersetzt, was da war; eine leere Liste loescht.
   * → ADR 0148, Issue #158
   */
  vorwegabzugLesen: { methode: 'GET', muster: '/api/objekte/[id]/vorwegabzug/[jahr]' },
  vorwegabzugSchreiben: { methode: 'PUT', muster: '/api/objekte/[id]/vorwegabzug/[jahr]' },
  /**
   * Die selbst abgelesenen Wassermengen eines Hauses und Jahres, fuer den
   * Schluessel `verbrauch`. PUT ersetzt den ganzen Stand des Jahres. ADR 0289.
   */
  verbrauchsmengenLesen: { methode: 'GET', muster: '/api/objekte/[id]/verbrauchsmengen/[jahr]' },
  verbrauchsmengenSchreiben: { methode: 'PUT', muster: '/api/objekte/[id]/verbrauchsmengen/[jahr]' },
  /**
   * Den Verteilerschluessel einer einzelnen Kostenzeile aendern.
   *
   * **An der Position und nicht an der Abrechnung**, weil die Abrechnung ein
   * Entwurf ist und keine Zeile (ADR 0054). Der Browser baute die Adresse bis
   * zum 2026-09-20 von Hand — es gab sie nicht, und bedient wurde sie nur vom
   * Uebungsbestand.
   *
   * Eine Begruendung wird **nicht** verlangt: ADR 0097 fordert sie fuer die
   * Praxis des Hauses, nicht fuer die Berichtigung einer Rechnung.
   *
   * Eine freigegebene Abrechnung sperrt nichts. Steht die Zeile in einer
   * freigegebenen Fassung und aendert sich ihr Schluessel, nennt die Antwort
   * die Fassung in `freigegebene_fassungen` (ADR 0287).
   * → Issue #110, ADR 0146
   */
  positionSchluesselSetzen: { methode: 'PATCH', muster: '/api/kostenpositionen/[id]' },
  /**
   * Bestaetigen, dass eine Kostenzeile verteilt wird, obwohl ihre Kostenart
   * nie umlagefaehig ist. Ohne Rumpf, Antwort `Umlagebestaetigung` aus
   * lib/server/bestaetigen.ts. Loest `nicht_umlagefaehig_verteilt`. ADR 0288.
   * Die Antwort traegt seit ADR 0316, Punkt 2, die Daten der Warnung
   * (`Umlagewarnung`: `nie_umlagefaehig`, `rechtsgrundlage`).
   */
  umlageBestaetigen: { methode: 'POST', muster: '/api/kostenpositionen/[id]/umlage-bestaetigen' },
  /**
   * Die Antworten auf `umlage_nicht_vereinbart` (ADR 0433): Rumpf
   * `{ antworten: [{ kostenart_code, umlegen }] }`, alle oder keine. Eine
   * schon gegebene Antwort darf geaendert werden, eine vereinbarte Kostenart
   * wird abgewiesen, ebenso jede Antwort bei unbekannter Vereinbarung
   * (`frage_erledigt`; dort antwortet die Rechnung, ADR 0495, Punkt 4).
   * Antwort `Umlagestand`.
   */
  umlageBeantworten: { methode: 'POST', muster: '/api/mietverhaeltnisse/[id]/umlage' },
  /**
   * Die Art der Umlagevereinbarung lesen und selbst setzen (ADR 0433): Rumpf
   * `{ umlagevereinbarung: 'pauschal' | 'einzeln' | 'keine' | null }`. Aendert
   * sich die Art, entfallen die Antworten des Vermieters. Antwort
   * `Umlagestand`.
   */
  umlagevereinbarungLesen: { methode: 'GET', muster: '/api/mietverhaeltnisse/[id]/umlagevereinbarung' },
  umlagevereinbarungSetzen: { methode: 'PUT', muster: '/api/mietverhaeltnisse/[id]/umlagevereinbarung' },
  /**
   * Die Antwort auf die Frage nach Wartung und Schornsteinfeger der eigenen
   * Therme (ADR 0487, Punkt 9): Rumpf `{ wartung_eigene_therme:
   * 'mieter_selbst' | 'vermieter_legt_um' | null }`, null nimmt sie zurueck.
   * Antwort `Thermewartungsstand`.
   */
  thermeWartungSetzen: { methode: 'PUT', muster: '/api/mietverhaeltnisse/[id]/therme-wartung' },
  /**
   * Eine Kostenzeile doch umlegen, obwohl dieselben Kosten schon als Posten
   * in einer Messdienstabrechnung desselben Hauses stehen (Hinweis
   * `im_messdienst_enthalten`), und diese Antwort zuruecknehmen. Beide ohne
   * Rumpf, Antwort `DochUmlegen`. ADR 0372, Punkt 7.
   */
  dochUmlegen: { methode: 'POST', muster: '/api/kostenpositionen/[id]/doch-umlegen' },
  dochUmlegenZuruecknehmen: { methode: 'DELETE', muster: '/api/kostenpositionen/[id]/doch-umlegen' },
  /**
   * Im Zweifelsfall die eine Kostenzeile waehlen, die nicht umgelegt wird
   * (Hinweis `im_messdienst_zweifel`), und die Wahl zuruecknehmen. Beide ohne
   * Rumpf, Antwort `NichtUmlegen`. ADR 0376.
   */
  nichtUmlegen: { methode: 'POST', muster: '/api/kostenpositionen/[id]/nicht-umlegen' },
  nichtUmlegenZuruecknehmen: { methode: 'DELETE', muster: '/api/kostenpositionen/[id]/nicht-umlegen' },
  /**
   * Die gesammelte Durchsicht der Verteilerschluessel bei der Abrechnung
   * bestaetigen. Rumpf `SchluesseldurchsichtEingang` mit den Kennungen der
   * gesehenen Zeilen, Antwort `SchluesseldurchsichtBestaetigt`. ADR 0254,
   * Issue #581. Seit ADR 0368 haengt nichts mehr daran: der Vermerk wird noch
   * gespeichert, aber nicht mehr gelesen.
   */
  schluesseldurchsichtBestaetigen: { methode: 'POST', muster: '/api/objekte/[id]/schluesseldurchsicht' },
  /**
   * Einen Rechenstand als Entwurf festhalten. ADR 0054. Seit ADR 0231 nicht
   * mehr beim Oeffnen noetig: jede Handlung haelt mit ihrem Fingerabdruck
   * selbst fest. Nur mit `fingerabdruck` im Rumpf, und nur, wenn die Zahlen
   * gleich sind; ohne ihn seit dem 2026-10-06 `rumpf_ungueltig` (#701).
   */
  abrechnungFesthalten: { methode: 'POST', muster: '/api/abrechnungen' },
  /**
   * entwurf zu geprueft zu versendet. Regel 8.
   *
   * Fuer diese beiden und `einnahmenBestaetigen` gilt seit ADR 0231: mit
   * `fingerabdruck` im Rumpf darf `[id]` auch `objekt:jahr` sein, der Server
   * haelt den Stand selbst fest und lehnt mit `stand_geaendert` ab, wenn die
   * Zahlen nicht mehr die gesehenen sind. Ohne ihn seit dem 2026-10-06
   * `rumpf_ungueltig`: der Uebergang aus ADR 0231 ist abgeschaltet (#701).
   */
  abrechnungFreigeben: { methode: 'POST', muster: '/api/abrechnungen/[id]/freigabe' },
  /** Ein einzelnes Ergebnis als geprueft und gelesen abhaken. ADR 0066. */
  ergebnisFreigeben: {
    methode: 'PUT', muster: '/api/abrechnungen/[id]/freigaben/[mietverhaeltnisId]',
  },
  /**
   * Die Entwuerfe je Objekt und Jahr, aus den Belegen abgeleitet, samt dem
   * Zustand eines festgehaltenen Standes. Die Seite Abrechnungen zeigt sie,
   * und von hier fuehrt der Weg in den Lauf.
   */
  abrechnungenLesen: { methode: 'GET', muster: '/api/abrechnungen' },
  /** Schritt Pruefen: was das System allein weiss, und was der Vermieter sagt. */
  pruefungLesen: { methode: 'GET', muster: '/api/objekte/[id]/pruefung/[jahr]' },
  pruefungBestaetigen: { methode: 'PUT', muster: '/api/objekte/[id]/pruefung/[jahr]' },
  /** Schritt Kosten: Soll aus den Stufen, Ist vom Vermieter. */
  zahlungenLesen: { methode: 'GET', muster: '/api/objekte/[id]/zahlungen/[jahr]' },
  zahlungSetzen: { methode: 'PUT', muster: '/api/objekte/[id]/zahlungen/[jahr]' },
  /**
   * Schritt Abschluss: was im Zeitraum hereinkommen sollte, und der Haken
   * darunter.
   *
   * An der Abrechnung und nicht an Objekt und Jahr — die zwei Spalten aus
   * Migration 0030 stehen dort. ADR 0077, ADR 0095. Seit ADR 0231 darf `[id]`
   * auch `objekt:jahr` sein: gelesen wird dann auch ohne gespeicherten Stand,
   * und bestaetigt wird mit dem Fingerabdruck.
   */
  einnahmenLesen: { methode: 'GET', muster: '/api/abrechnungen/[id]/einnahmen' },
  einnahmenBestaetigen: { methode: 'PUT', muster: '/api/abrechnungen/[id]/einnahmen' },
  /** Wer die Abrechnung verschickt. Migration 0017. */
  profilLesen: { methode: 'GET', muster: '/api/profil' },
  profilSchreiben: { methode: 'PUT', muster: '/api/profil' },
  /**
   * Das Standardkonto fuer die Dokumente an den Mieter setzen oder, mit `null`,
   * entfernen. Gelesen wird es mit dem Profil. ADR 0243.
   */
  profilZahlungskontoSetzen: { methode: 'PUT', muster: '/api/profil/zahlungskonto' },
  /**
   * Den Entwurf des Dokuments fuer ein Mietverhaeltnis erzeugen und ablegen,
   * aus dem festgehaltenen Stand. `[id]` ist ein Stand oder, mit
   * Fingerabdruck, `objekt:jahr` (ADR 0231). Fehlt etwas, kommt
   * `angaben_unvollstaendig` mit allen Maengeln. ADR 0246.
   */
  abrechnungsdokumentErzeugen: { methode: 'POST', muster: '/api/abrechnungen/[id]/dokumente/[mietverhaeltnisId]' },
  /** Die PDF-Datei einer Fassung. ADR 0246. */
  ausgangsfassungLaden: { methode: 'GET', muster: '/api/ausgang/[id]' },
  /** Alle Dokumente und Stammdaten als ZIP. Issue #1348, lib/server/export.ts. */
  datenHerunterladen: { methode: 'GET', muster: '/api/export' },
  /**
   * Die Fassungen einer Abrechnung je Mietverhaeltnis: Entwurf und
   * freigegebene. `[id]` ist ein Stand oder `objekt:jahr`. ADR 0246.
   */
  abrechnungsdokumenteLesen: { methode: 'GET', muster: '/api/abrechnungen/[id]/dokumente' },
  /**
   * Einen Entwurf freigeben. Der Rumpf nennt die Pruefsumme der Datei, die der
   * Vermieter gesehen hat; stimmt sie nicht, wird nichts gesetzt. Regel 8.
   */
  ausgangsfassungFreigeben: { methode: 'POST', muster: '/api/ausgang/[id]/freigabe' },
  /** Den Versand einer freigegebenen Fassung eintragen: Tag und Weg. ADR 0246. */
  ausgangsfassungVersendet: { methode: 'POST', muster: '/api/ausgang/[id]/versand' },
  /**
   * Die Anschrift nach Auszug fuer die Mieter eines Mietverhaeltnisses setzen
   * oder, mit null, entfernen. ADR 0246.
   *
   * Seit ADR 0316, Punkt 3, auch der Ausweg: `{ an_wohnungsanschrift: true }`
   * heisst, die Abrechnung geht nach dem Auszug an die bisherige Anschrift der
   * Wohnung. Je Mietverhaeltnis gemerkt; eine gespeicherte Anschrift faellt
   * dabei weg. `{ an_wohnungsanschrift: false }` nimmt nur die Wahl zurueck,
   * und `{ anschrift }` (Text oder null) nimmt sie immer zurueck. Beide
   * Schluessel zugleich sind eine Absage. Antwort `AnschriftNachAuszug`.
   */
  anschriftNachAuszugSetzen: { methode: 'PUT', muster: '/api/mietverhaeltnisse/[id]/anschrift-nach-auszug' },
  /**
   * Eine Personenzahl ab einem Tag nachtragen: `{ ab, personen_hundertstel }`,
   * Antwort die neue Stufe. Loest `keine_personenzahl`; legt genau eine Stufe
   * an, ohne das Mietverhaeltnis neu zu speichern. ADR 0288.
   */
  personenzahlNachtragen: { methode: 'POST', muster: '/api/mietverhaeltnisse/[id]/personenzahl' },
  /**
   * Die Personenzahlen eines Objekts fuer den Zeitraum einer Abrechnung
   * bestaetigen oder ab einem Tag neu setzen: `{ von, bis, antworten: [{
   * mietverhaeltnis_id, personen_hundertstel, ab }] }`, Antwort `{ ok,
   * bestaetigt }`. Loest `personenzahl_bestaetigen`; „alle stimmen noch“ ist
   * je Zeile der Vorschlag mit `ab: null`. Widerspricht eine Antwort den
   * eingetragenen Stufen, wird nichts geschrieben. ADR 0338, Issue #915.
   */
  personenzahlenBestaetigen: { methode: 'POST', muster: '/api/objekte/[id]/personenzahlen-bestaetigen' },
  /**
   * Die Vorauszahlung fuer mehrere Mietverhaeltnisse, denen sie im
   * Abrechnungszeitraum des Jahres fehlt, in einer Anfrage, ganz oder gar
   * nicht: Rumpf `Vorauszahlungsantworten`, Antwort
   * `VorauszahlungenEingetragen`. Loest das Buendel `vorauszahlungen_fehlen`
   * (Hindernis `keine_vorauszahlung`). Jahr im Pfad wie bei
   * `schluesselJeKostenartSetzen`. ADR 0374.
   */
  vorauszahlungenEintragen: { methode: 'POST', muster: '/api/objekte/[id]/vorauszahlungen/[jahr]' },
  /**
   * Wohnflaeche und Miteigentumsanteil mehrerer Einheiten eines Objekts, im
   * Schritt der Abrechnung, in einer Anfrage, ganz oder gar nicht: Rumpf
   * `FlaechenUndAnteile`, Antwort `FlaechenUndAnteileGesetzt`. Loest
   * `keine_wohnflaeche` und `keine_miteigentumsanteile`. ADR 0374.
   */
  flaechenUndAnteileSetzen: { methode: 'POST', muster: '/api/objekte/[id]/flaechen-und-anteile' },
  /**
   * Die Antworten auf eine abweichende Wohnflaeche aus der eigenen
   * Abrechnung, im Schritt der Abrechnung, in einer Anfrage, ganz oder gar
   * nicht: Rumpf `Flaechenabweichungsantworten`, Antwort
   * `FlaechenabweichungenBeantwortet`. Beantwortet den Hinweis
   * `wohnflaeche_weicht_ab`. ADR 0385.
   */
  flaechenabweichungenBeantworten: { methode: 'POST', muster: '/api/objekte/[id]/flaechenabweichungen' },
  /**
   * Wann mehrere Rechnungen eines Objekts bezahlt wurden, in einer Anfrage,
   * ganz oder gar nicht: Rumpf `Zahlungsmonatsantworten`, Antwort
   * `BelegzahlungenGesetzt`. Loest das Buendel `zahlungsmonate_fehlen`
   * (Hindernis `zahlungsangabe_fehlt`). ADR 0374.
   */
  zahlungsmonateSetzen: { methode: 'POST', muster: '/api/objekte/[id]/zahlungsmonate' },
  /**
   * Ein Verteilerschluessel fuer eine Kostenart im Jahr einer Abrechnung,
   * fuer alle ihre Zeilen ohne Schluessel: Rumpf `SchluesselJeKostenart`,
   * Antwort `SchluesselJeKostenartGesetzt`. Loest das Buendel
   * `schluessel_je_kostenart` (Hindernis `kein_schluessel`). ADR 0374.
   */
  schluesselJeKostenartSetzen: { methode: 'POST', muster: '/api/objekte/[id]/schluessel-je-kostenart/[jahr]' },
  /**
   * Den Auszugstag eines Mietverhaeltnisses mit vorlaeufigem Ende nachtragen:
   * `{ auszug }`, Antwort `{ ok, mietverhaeltnis_id, ende }`. Loest
   * `auszug_vorlaeufig`; der Tag liegt zwischen Beginn und vorlaeufigem Ende.
   * Die offenen Stufen enden mit ihm. ADR 0336, Issue #913.
   */
  auszugNachtragen: { methode: 'PUT', muster: '/api/mietverhaeltnisse/[id]/auszug' },
  /** Alle Objekte des Nutzers, als Baum. */
  objekteLesen: { methode: 'GET', muster: '/api/objekte' },
  objektAnlegen: { methode: 'POST', muster: '/api/objekte' },
  /**
   * Ob das Haus zu einer Eigentuemergemeinschaft gehoert: `{ ist_weg }`, ja
   * oder nein. Beantwortet den Hinweis `eigentuemergemeinschaft_offen` der
   * Abrechnung; setzt nur diese Angabe. ADR 0337, Issue #914.
   */
  eigentuemergemeinschaftSetzen: { methode: 'PUT', muster: '/api/objekte/[id]/eigentuemergemeinschaft' },
  /**
   * Was fuer das Abrechnungsjahr zaehlt: `{ abrechnungsprinzip: 'abfluss' |
   * 'leistung' }`. Beantwortet das Hindernis `abrechnungsprinzip_offen` der
   * Abrechnung; setzt nur diese Angabe, ohne Vorwahl. ADR 0353, Issue #1044.
   */
  abrechnungsprinzipSetzen: { methode: 'PUT', muster: '/api/objekte/[id]/abrechnungsprinzip' },
  /**
   * Je Objekt, was der naechsten Betriebskostenabrechnung noch fehlt
   * (`OffenePunkteAntwort`). Dieselben Hindernisse wie im Lauf der
   * Abrechnung. ADR 0273, Issue #624.
   */
  offenePunkteLesen: { methode: 'GET', muster: '/api/objekte/offene-punkte' },
  /**
   * Steht diese Anschrift schon im Bestand, auch anders geschrieben oder bis
   * auf Lesefehler? Rumpf `Anschriftsfrage`, Antwort `AnschriftGeprueft`. Fuer
   * die Warnung beim Anlegen (ADR 0147), nach der einen Regel fuer Anschriften
   * (ADR 0228). Legt nichts an und sperrt nichts; die Sperre beim Anlegen
   * folgt noch dem buchstabengleichen Schluessel, bis das Formular hier fragt.
   * POST, damit die Anschrift im Rumpf steht und nie in der Adresszeile.
   */
  anschriftVergleichen: { methode: 'POST', muster: '/api/objekte/anschrift' },
  objektAendern: { methode: 'PUT', muster: '/api/objekte/[id]' },
  /**
   * Postleitzahl und Ort eines Objekts nach einem Dokument berichtigen.
   * Rumpf `AnschriftBerichtigung` (nur die Kennung des Dokuments), Antwort
   * `AnschriftBerichtigt`. Der Server rechnet die Erkennung fuer das Dokument
   * selbst neu und uebernimmt die Werte vom Dokument nur, wenn sie fuer dieses
   * Objekt `berichtigen` sagt; sonst `nicht_berichtigbar`. Nie Strasse oder
   * Hausnummer, nie Einheiten. Lasse, 2026-10-06 (ADR 0294), Issue #729.
   */
  objektAnschriftBerichtigen: { methode: 'POST', muster: '/api/objekte/[id]/anschrift-berichtigen' },
  objektLoeschen: { methode: 'DELETE', muster: '/api/objekte/[id]' },
  /**
   * Die Mietverhaeltnisse einer Wohnung speichern, samt Stufen. Rumpf: eine
   * Liste aus `Mietverhaeltniseingabe` und `Mietverhaeltnisentfernung`.
   * Gespeichert wird jede Eingabe, geloescht nur, was ausdruecklich zum
   * Entfernen genannt ist; was fehlt, bleibt stehen. ADR 0191, ADR 0331.
   */
  mietverhaeltnisseSchreiben: { methode: 'PUT', muster: '/api/einheiten/[id]/mietverhaeltnisse' },
  /**
   * Die Wohnflaeche einer Einheit aus einer eigenen Abrechnung uebernehmen:
   * der Vorschlag am Hindernis `keine_wohnflaeche`. Rumpf `{ beleg_id }`,
   * Antwort `Wohnflaecheuebernommen` (lib/server/wohnung-der-abrechnung.ts).
   * Die Zahl kommt nie aus der Anfrage; der Server nimmt nur, was er selbst
   * vorschlaegt, und nie ueber eine vorhandene Flaeche
   * (`wohnflaeche_schon_eingetragen`). Ist der Vorschlag entfallen:
   * `wohnflaeche_vorschlag_entfallen`. ADR 0356, Punkt 2, Issue #1029.
   */
  wohnflaecheUebernehmen: { methode: 'POST', muster: '/api/einheiten/[id]/wohnflaeche' },
  /**
   * Die Wohnflaechen eines Objekts aus seinen eigenen Abrechnungen still
   * nachziehen, vor dem Oeffnen der Abrechnung (vor `GET …/pruefung/[jahr]`).
   * Ohne Rumpf, wiederholbar; traegt nur in leere Flaechen ein, nie in eine
   * von Hand geleerte. Antwort `Wohnflaechennachgezogen`
   * (lib/server/wohnung-der-abrechnung.ts): was eingetragen ist und die
   * uebrigen Vorschlaege. ADR 0356, Punkt 2, Issue #1029.
   */
  wohnflaechenNachziehen: { methode: 'POST', muster: '/api/objekte/[id]/wohnflaechen' },
  /** Ob die Einrichtung ausdruecklich abgeschlossen ist. Regel 8. */
  einrichtungLesen: { methode: 'GET', muster: '/api/einrichtung/abschluss' },
  einrichtungAbschliessen: { methode: 'POST', muster: '/api/einrichtung/abschluss' },
  /**
   * Ein Vermerk, was der Vermieter in der Einrichtung tut, ohne zu speichern:
   * `{ art, seite, beleg_id? }` mit `art` aus `seite_besucht`,
   * `pruefseite_verlassen`, `spaeter_weitermachen` und `seite` aus der festen
   * Liste in lib/server/einrichtungsvermerk.ts. Antwort `{ ok: true }`.
   * Issue #617.
   */
  einrichtungVermerken: { methode: 'POST', muster: '/api/einrichtung/vermerk' },
  /** Welche Stationen des gefuehrten Uploads abgeschickt sind. ADR 0080. */
  uploadStufenLesen: { methode: 'GET', muster: '/api/einrichtung/upload/abschluss' },
  /**
   * Eine Station abschicken.
   *
   * Eine eigene Route und kein Feld an etwas anderem, wie der Abschluss der
   * Einrichtung: sie gibt das Lesen der abgelegten Blaetter frei, und das
   * kostet Geld. Was zaehlt, ist ein eigener Schritt.
   */
  uploadStufeAbschliessen: { methode: 'POST', muster: '/api/einrichtung/upload/abschluss' },
  /**
   * Wie weit das Lesen je Station ist: insgesamt, gelesen, gescheitert, offen
   * (`Lesestand`). Fuer den Zaehler "Wird gelesen und zusammengefuegt". Dass
   * zusammengefuegt ist, sagt die Antwort auf das Lesen des letzten Blattes
   * (`zusammenfuegung` an `BelegGelesen`). ADR 0278.
   */
  uploadLesestand: { methode: 'GET', muster: '/api/einrichtung/upload/lesestand' },
  /**
   * Die Dokumente der Station "Mietvertraege" nach Haus und Wohnung geordnet,
   * der neueste Vertrag zuerst, mit dem Vorschlag der Mehrheit fuer eine
   * verlesene Strasse (`Vertragsordnung`). Legt nichts an, fragt kein Modell,
   * wird bei jedem Aufruf neu gebildet -- nach jeder Uebernahme also neu
   * holen. ADR 0235.
   */
  vertragsordnung: { methode: 'GET', muster: '/api/einrichtung/upload/mietvertraege' },
  /**
   * Die Finanzuebersicht eines Jahres ueber alle Haeuser des Nutzers, mit
   * den Zahlen je Haus darin. Rechnet beim Lesen und schreibt nichts. ADR 0109.
   */
  finanzenLesen: { methode: 'GET', muster: '/api/finanzen/[jahr]' },
  /** Kaufpreis und Darlehen eines Hauses ersetzen. Migration 0040, ADR 0109. */
  finanzierungSchreiben: { methode: 'PUT', muster: '/api/objekte/[id]/finanzierung' },
  /**
   * Die gezahlte Miete eines Mietverhaeltnisses fuer ein Abrechnungsjahr
   * bestaetigen, ohne Bankanbindung (ADR 0399): Rumpf
   * `Mietbestaetigungseingabe`, entweder `vollstaendig: true` oder
   * `betrag_cent`; `betrag_cent: null` nimmt sie zurueck. Im laufenden Jahr
   * gilt „vollständig“ bis zum Ende der begonnenen Monate. Antwort
   * `Finanzantwort` des Jahres, wie `finanzenLesen`. Eine vollstaendige
   * Bestaetigung ueber das ganze Jahr gilt auch als gezahlte Vorauszahlung im
   * Schritt Kosten (`vorauszahlung_aus_miete`).
   */
  mieteBestaetigen: { methode: 'PUT', muster: '/api/objekte/[id]/miete/[jahr]' },
  /**
   * Das Fenster „Mieteingänge“ und der Wert der Kachel der Zentrale, ueber
   * alle Objekte: Antwort `Mieteingaenge`. ADR 0458, ADR 0466.
   */
  mieteingaengeLesen: { methode: 'GET', muster: '/api/mieteingaenge' },
  /**
   * Monate auf „bezahlt“ setzen oder zuruecknehmen, sofort: Rumpf
   * `Mieteingangseingabe`, Antwort `Mieteingaenge`. Ganz oder gar nicht; ein
   * Monat ausserhalb des Fensters sagt ab (`nicht_im_zeitraum`).
   */
  mieteingaengeSetzen: { methode: 'PUT', muster: '/api/mieteingaenge' },
  /**
   * Die Bewertungen vor dem Kauf, als Liste mit den drei Zahlen fuer die
   * Uebersicht (`Kaufbewertungsliste`). Rechnet beim Lesen. ADR 0349.
   */
  kaufbewertungenLesen: { methode: 'GET', muster: '/api/kaufbewertungen' },
  /** Eine Bewertung anlegen. Rumpf `Kaufbewertungsrumpf`, Antwort `Kaufbewertungsantwort`. */
  kaufbewertungAnlegen: { methode: 'POST', muster: '/api/kaufbewertungen' },
  /** Eine Bewertung mit Eingaben und Ergebnis, gerechnet beim Lesen. */
  kaufbewertungLesen: { methode: 'GET', muster: '/api/kaufbewertungen/[id]' },
  /** Bezeichnung und Eingaben ersetzen. Rumpf `Kaufbewertungsrumpf`. */
  kaufbewertungAendern: { methode: 'PUT', muster: '/api/kaufbewertungen/[id]' },
  kaufbewertungEntfernen: { methode: 'DELETE', muster: '/api/kaufbewertungen/[id]' },
  /**
   * Nur rechnen, nichts speichern: die Vorschau beim Tippen. Rumpf
   * `{ eingaben }`, Antwort `Kaufbewertungsrechnung`.
   */
  kaufbewertungRechnen: { methode: 'POST', muster: '/api/kaufbewertungen/rechnen' },
  /**
   * Die Liste bekannter Namen des Accounts (`BekannteNamen`), ADR 0389. Ein
   * Name kommt nur ueber `hinweisBeantworten` mit einer Rolle hinein.
   */
  bekannteNamenLesen: { methode: 'GET', muster: '/api/bekannte-namen' },
  /** Eine andere Rolle. Rumpf `BekannterNameEingabe`, Antwort `BekannterNameGesetzt`. */
  bekannterNameAendern: { methode: 'PUT', muster: '/api/bekannte-namen/[id]' },
  /** Den Eintrag entfernen; danach fragt jedes Dokument mit diesem Namen wieder. Antwort `BekannterNameEntfernt`. */
  bekannterNameEntfernen: { methode: 'DELETE', muster: '/api/bekannte-namen/[id]' },
  /**
   * Nach dem Wechsel weg von „jemand anderes“ die Abrechnungen dieses
   * Absenders aus dem Archiv zurueckholen (ADR 0394, Punkt 2). Ohne Rumpf,
   * Antwort `AbsenderZurueckgeholt`.
   */
  bekannterNameZurueckholen: { methode: 'POST', muster: '/api/bekannte-namen/[id]/zurueckholen' },
  /**
   * Die kleine Suche der Zentrale ueber Mieter, Einheiten und Objekte
   * (#1610, Punkt 5). Abfrage `?q=…`, Antwort `Suchergebnis`. Nur lesend.
   */
  sucheLesen: { methode: 'GET', muster: '/api/suche' },
  /**
   * Die Drehung einer Seite nach ihrem Inhalt setzen, der Notweg zum Knopf
   * „Drehen“ im Viewer. Rumpf `{ seite_in_datei, grad }`, `grad` 0, 90, 180
   * oder 270 im Uhrzeigersinn, die ganze Drehung dieser Seite
   * (`Blattdrehung`). ADR 0490, Punkt 5.
   */
  belegDrehen: { methode: 'PUT', muster: '/api/belege/[id]/drehung' },
} as const satisfies Record<string, Zugang>;

export type Zugangsname = keyof typeof ZUGANG;

export const ZUGAENGE: readonly Zugang[] = Object.values(ZUGANG);

/**
 * Setzt die Platzhalter eines Musters.
 *
 * Die einzige Funktion in dieser Datei. Sie steht hier und nicht in der
 * Oberflaeche, damit ein Pfad nirgends als Zeichenkette getippt wird: wer das
 * Muster aendert, aendert den Aufruf mit, und wer einen Platzhalter vergisst,
 * bekommt es gesagt statt eine Adresse mit eckigen Klammern darin.
 */
export function pfad(zugang: Zugang, werte: Record<string, string | number> = {}): string {
  return zugang.muster.replace(/\[([^\]]+)\]/g, (_, name: string) => {
    const wert = werte[name];
    if (wert === undefined) {
      throw new Error(`Im Muster ${zugang.muster} fehlt der Wert fuer [${name}].`);
    }
    return encodeURIComponent(String(wert));
  });
}

// --- Was die Oberflaeche allein fuehrt ---------------------------------------
//
// Ohne Gegenstueck im Server, und zwar bewusst. Wer eines dieser Dinge
// speichern will, braucht zuerst eine Migration und eine Entscheidung.
//
//   Lauf-Schritt          welcher der vier Schritte erreicht ist. Aus dem
//                         Bestand ableitbar, deshalb ohne Spalte.
//   Uploadstand           Fortschritt des gefuehrten Uploads waehrend der
//                         Einrichtung. Reiner Einrichtungsfortschritt.
//   Einstellungen         die drei Schalter zur Zuordnung.
//   Bankverbindungen      es gibt keine Bankanbindung. ADR 0002.
//   Konto anlegen         Registrierung gehoert zu Stufe C. ADR 0016, ADR 0046.
//
// Mit einer Entscheidung und einer Migration versehen, aber noch nicht gebaut:
//
//   Pruefbestaetigungen   "keine Kosten in dieser Kostenart" ist eine Aussage
//                         des Vermieters und gehoert datiert in die Datenbank.
//   Gezahlte Betraege     ohne Bankanbindung traegt der Vermieter sie ein.
//   Freigabe je Wohnung   heute gibt der Server eine Abrechnung als Ganzes
//                         frei; das Haekchen je Mietverhaeltnis bekommt eine
//                         eigene Spalte.

// --- Lesetempo und Drehung (ADR 0489, ADR 0490) ------------------------------

/**
 * Antwort auf `POST /api/einrichtung/upload/abschluss` mit
 * `sobald_hochgeladen` (ADR 0489, Punkt 5): „Es kommen keine Dokumente mehr“.
 *
 * - `gestartet`: nichts wurde mehr hochgeladen, und die Station hat Blaetter;
 *   sie ist mit dieser Anfrage abgeschickt, und das Lesen laeuft.
 * - `vorgemerkt`: es wird noch hochgeladen, oder die Station ist leer; der
 *   Server schickt sie ab, sobald das letzte Hochladen fertig ist. Danach
 *   fehlt sie unter `vorgemerkt` der Stationsliste, und der Lesestand nennt
 *   sie im Zustand `lesen`. `abgeschickt` im Lesestand allein sagt es nicht:
 *   eine Station, die schon einmal abgeschickt war, traegt es schon vorher.
 * - `abschluss`: die Zeile der Station, wenn sie schon einmal abgeschickt war
 *   (ADR 0080 zaehlt das erste Mal), sonst null. Sie allein sagt nicht, dass
 *   jetzt gelesen wird.
 *
 * Mit `sobald_hochgeladen: false` nimmt der Server eine Vormerkung zurueck,
 * die noch nicht abgeschickt ist; dann sind beide falsch.
 */
export type Stufenvormerkung = {
  ok: true;
  abschluss: Stufenabschluss | null;
  vorgemerkt: boolean;
  gestartet: boolean;
};

/**
 * Antwort auf `PUT /api/belege/[id]/drehung` (ADR 0490, Punkt 5): die
 * Drehung je Seite der Datei nach dem Inhalt, wie sie jetzt am Blatt steht,
 * 0, 90, 180 oder 270 Grad im Uhrzeigersinn. Die Blattansicht zeigt danach
 * die gedrehte Fassung und dreht die Rahmen mit; je Seite steht dort
 * `drehung`.
 */
export type Blattdrehung = { ok: true; beleg_id: string; inhaltsdrehung: number[] };
