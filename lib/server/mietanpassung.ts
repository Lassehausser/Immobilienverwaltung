// Der Weg vom gelesenen Anpassungsschreiben in das Mietverhaeltnis.
//
// Die Regeln stehen rein in `lib/mietanpassung.ts` — welcher Anlass eine
// Zustimmung verlangt, wie eine Stufe in eine Reihe faellt, welche Stufe an
// einem Tag gilt, welches Mietverhaeltnis gemeint sein koennte. Hier steht nur,
// woher die Zahlen kommen und wohin die Zeilen gehen. → ADR 0119, ADR 0226
//
// Drei Schritte, und der mittlere ist eine Nutzerhandlung:
//
//   1. `anpassungsvorschlag` liest das Blatt und schlaegt Mietverhaeltnisse vor.
//   2. Der Vermieter waehlt eines.
//   3. `wendeAnpassungAn` schreibt die Anpassung und ihre Stufen.
//
// Der zweite Schritt laesst sich nicht wegoptimieren. Eine falsch zugeordnete
// Anpassung aendert die Miete eines **fremden** Mieters, und auffallen wuerde
// es erst bei seiner naechsten Abrechnung.
//
// Seit ADR 0226 gibt es einen zweiten Weg: das Schreiben kommt mit dem Vertrag,
// dessen Miete es aendert, und wird mit dessen Uebernahme bestaetigt
// (lib/server/vertragsanpassungen.ts). Beide Wege ordnen ueber dieselben drei
// Zeichen zu und schreiben ueber dieselbe Stelle (`trageAnpassungEin`).

import { absage, fehler, type Angemeldet } from './supabase.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { halteFest as halteAbgleichFest, juengsteLesung } from './feldabgleich.ts';
import { ausgang as zuordnungsausgang, halteZuordnungFest, heute } from './wiedererkennung.ts';
import { vergleiche } from '../beleg/abgleich.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { rohfassung } from './rohfassung.ts';
import { dokumentaufbau } from './blatt.ts';
import { fremdeKoepfe } from './bekannte-namen.ts';
import { hinweisAufZweitesSchreiben, schreibenAnfaenge, type ZweitesSchreiben } from '../beleg/schreiben.ts';
import { briefeAus } from '../beleg/briefe.ts';
import { liesAntworten, type Hinweisantworten } from '../beleg/hinweisantworten.ts';
import { grenzeDerSchreiben } from '../abrechnungsjahr.ts';
import { satzZu } from '../meldungen.ts';
import { abweichungBeimUebernehmen, monatsname } from '../bisheriger-betrag.ts';
import { MIETSACHEN } from '../katalog.ts';
import { centZuEuro } from '../geld-text.ts';
import { blattprobe, plzAusObjektanschrift } from '../beleg/vertragsangaben.ts';
import {
  gehoertZuKeinemHaus, lesartenDerAnschrift, passtInEinerLesart, sucheHaus, type GeleseneAnschrift, type Hauserkennung,
} from '../anschrift.ts';
import { vollerName } from '../beleg/personen.ts';
import { gleicheAb, ladeReihe } from './reihe.ts';
import {
  abweichendeBetraege, abweichungCent, bisZumEnde, anschriftszeile, antwortMoeglich, datumText, ergaenzeAusGeltender, gesamtCent,
  fruehestensVor, giltAm, grundAus, istTreffer, naechstesMietverhaeltnis, ohneBetrag, ordneSchreibenZu, reiheMitStufe, reiheOhneStufe,
  sachbetraegeDerStufe, stichtagDes, stichtagNachGrenze, zahlungBestaetigt, zeichensatz, zeichenZu, zustimmungMitVertrag, zustimmungsstand,
  STICHTAG_AUS_SCHREIBEN, type Stichtagsfrage,
  type Anpassungsziel, type Betraege, type Mietverhaeltniserkennung, type Namensteile, type Schreibenzeichen,
  type Zeichen, type Zuordnungsvorschlag, type Zustimmungsstand,
} from '../mietanpassung.ts';
import { findeFundstellen, type Fundstelle } from '../beleg/bloecke.ts';
import { verankereGelesenes, type Verankerung } from '../beleg/verankerung.ts';
import { klarOhneBefund, zustandDerAngabe, type Lesezustand } from '../lesezustand.ts';
import {
  ANLAESSE, istDatum, mitZuschlagDerNebenkosten, pruefeMietanpassung,
  type Anlass, type Befund, type GepruefteMietanpassung, type GepruefterMietvertrag, type RohMietanpassung,
} from '../beleg/pruefung.ts';
import type { Fehler, GeleseneArchivanschrift, Mietverhaeltnis, Objekt } from '../vertrag.ts';

/** Die drei Betraege, die eine Anpassung anfassen kann. Null heisst: nicht. Steht seit ADR 0226 in lib/mietanpassung.ts. */
export type { Betraege };

/**
 * Ein Mietverhaeltnis, zu dem das Schreiben gehoeren kann. Seit ADR 0226 nur
 * eines, an dessen Mieter es geht: der Empfaenger genau mit Anschrift oder
 * Datum, ungefaehr nur mit der Anschrift (`istTreffer`).
 */
export type Anpassungskandidat = Zuordnungsvorschlag & {
  /**
   * Was zum Stichtag gespeichert ist; nennt das Schreiben keinen, zum Datum
   * des Schreibens. Null heisst: dazu gibt es keine Stufe, oder es ist kein
   * Tag bekannt.
   */
  gespeichert: Betraege;
  /** Blatt minus Bestand. Null heisst: nicht vergleichbar. */
  abweichung: Betraege;
  /**
   * Seit ADR 0226: welche der drei Zeichen passen -- Anschrift, Empfaenger,
   * Datum --, und der Satz dazu. `grund` daneben sagt es in den Worten von
   * bisher und bleibt, damit die Oberflaeche nicht bricht.
   */
  zeichen: Zeichen;
  satz: string;
  /** Das Objekt des Mietverhaeltnisses. Seit ADR 0226 wird jedes durchsucht, solange das Schreiben keines hat. */
  objekt_id: string;
  /**
   * Das Schreiben ist eine reine Bestaetigung, und jeder Betrag, den es
   * nennt, gleicht dem, was an diesem Mietverhaeltnis am Stichtag schon gilt:
   * es entstuende keine Stufe. Dann ist es nicht vorausgewaehlt, und der
   * naheliegende Weg ist `ohne_stufe`, als erledigt vermerken; anwenden laesst
   * es sich mit einem anderen "gilt ab" oder Betrag. Nie wahr fuer ein
   * Schreiben, aus dem kein Betrag in Euro gelesen ist -- das sagt
   * `betrag_fehlt` am Vorschlag, und dort fragt die Oberflaeche den Betrag ab.
   * ADR 0226, zweite Durchsicht vom 2026-09-30.
   */
  aendert_nichts: boolean;
};

export type Anpassungsvorschlag = {
  ok: true;
  beleg_id: string;
  anlass: string | null;
  /**
   * Ab wann die neuen Betraege gelten. Bei einer reinen Bestaetigung ohne
   * eigenen Stichtag das Datum des Schreibens (ADR 0226); dann ist
   * `stichtag_aus_schreiben` wahr. Null, wenn das Schreiben keinen Stichtag
   * nennt: dann ist nichts vorausgewaehlt, und der Vermieter gibt beim
   * Anwenden `gilt_ab` an (zweite Durchsicht vom 2026-09-30).
   */
  gilt_ab: string | null;
  schreiben_datum: string | null;
  /** Die neuen Betraege laut Blatt. */
  neu: Betraege;
  /**
   * Es fehlt ein Betrag in Euro: keiner ist gelesen, oder einer steht in Mark
   * und bleibt deshalb leer. Die Oberflaeche fragt dann den Betrag ab und
   * schickt ihn beim Anwenden mit; ohne Stufe erledigen bleibt zusaetzlich
   * moeglich, nie statt des Anwendens. ADR 0226, zweite Durchsicht vom
   * 2026-09-30.
   */
  betrag_fehlt: boolean;
  /** Die bisherigen laut Blatt — nur fuer die Gegenprobe. */
  alt_laut_blatt: Betraege;
  /** Mit welchem Stand die Anpassung eingetragen wuerde. */
  zustimmung: Zustimmungsstand;
  kandidaten: Anpassungskandidat[];
  /**
   * Vorausgewaehlt wird seit ADR 0226 nur das Mietverhaeltnis, auf das
   * Anschrift, Empfaenger (genau) und Datum passen, und nur, wenn es das
   * einzige solche ist -- auch unter den Vertraegen, die noch nicht
   * uebernommen sind. Nie vorausgewaehlt wird, was auch beim Vertrag nicht
   * vorbelegt wuerde (`vorbelegbar`): ein Schreiben ohne Stichtag, eines aus
   * einer Datei mit einem zweiten, eines in Mark, eines ohne neuen Betrag --
   * und eines, das an diesem Mietverhaeltnis nichts aendert
   * (`aendert_nichts`).
   */
  vorauswahl: string | null;
  /**
   * Hinweise zum Schreiben, seit ADR 0219: dass in derselben Datei ab einer
   * Seite ein eigenes Schreiben steht und die Betraege aus beiden stammen
   * koennen (gemessen am 2026-09-29: eine Bestaetigung von 2025 und eine
   * Erhoehung von 2019 in einer Datei, gelesen als Mischung). Seit ADR 0226
   * auch, dass die Betraege in Mark stehen. Leer heisst: nichts aufgefallen.
   */
  befunde: Befund[];
  /**
   * Jede Angabe des Schreibens mit Fundstelle, Sicherheit, Zustand und den
   * Befunden an ihr, fuer Lesemarke und Klarzeile wie beim Mietvertrag
   * (ADR 0306, Punkt 1, 2 und 5; Issue #1177). Die Schluessel und welche
   * Angabe des Vorschlags sie tragen, nennt `anpassungsfelder`. Seit dem
   * 2026-10-16.
   */
  felder: Record<string, Anpassungsfeld>;
  /**
   * Der Erhoehungsbetrag, wie er auf dem Blatt steht ("um 50 EUR"), in Cent.
   * Seit ADR 0226. Seit ADR 0437 null, wenn der gelesene Betrag nicht im Text
   * steht und genau neue minus alte Miete ist.
   */
  erhoehung_cent: number | null;
  /** Die Erhoehung, wie das System sie rechnet (`erhoehungGerechnet`, ADR 0437). */
  erhoehung_gerechnet_cent: number | null;
  /** Das Schreiben bestaetigt nur die geltende Miete. Seit ADR 0226. */
  nur_bestaetigung: boolean;
  /** Der Stichtag ist nur das Datum des Schreibens, und der Satz dazu. Seit ADR 0226. */
  stichtag_aus_schreiben: boolean;
  stichtag_satz: string | null;
  /**
   * Seit ADR 0392, Punkt 7: steht kein Stichtag fest, welche Frage gestellt
   * wird -- `ab_wann` bei einer Erhoehung, immer, `seit_wann` bei einer
   * Bestaetigung, deren Datum nicht vor der Grenze des Hauses liegt
   * (`grenzeDerSchreiben`). Dann ist `gilt_ab` null, und angewendet wird nur
   * mit einem angegebenen `gilt_ab`. Sonst null.
   */
  frage?: Stichtagsfrage | null;
  /** Der Satz zur Frage, aus dem Katalog (`ab_wann_frage`, `seit_wann_frage`). */
  frage_satz?: string | null;
  /**
   * Eine Bestaetigung ohne Stichtag vor der Grenze des Hauses: `gilt_ab` ist
   * ihr Datum, und sie gilt spaetestens ab ihm (ADR 0392, Punkt 7).
   */
  spaetestens?: boolean;
  /**
   * Zur Frage „Seit wann?“ laesst sich mit dem Knopf „Ab Briefdatum“
   * antworten (`KNOPF_AB_BRIEFDATUM`, ADR 0392, Frage 37; auf der Belegseite
   * seit ADR 0394, Punkt 3): die Anwendung schickt dann
   * `gilt_ab_briefdatum: true` und `gilt_ab` gleich `schreiben_datum`. Nur
   * bei `frage: 'seit_wann'` und einem gelesenen Datum; nie bei „Ab wann?“.
   * Dieselbe Regel wie `ab_briefdatum` beim Vertrag
   * (lib/server/vertragsanpassungen.ts).
   */
  ab_briefdatum?: boolean;
  /**
   * Wieviele weitere offene Briefe dieselbe Datei traegt (ADR 0392,
   * Punkt 3). Die Belegseite nimmt einen nach dem anderen; die Datei gilt
   * erst als geprueft, wenn jeder erledigt ist.
   */
  weitere_briefe?: number;
  /** Der Brief, um den es in diesem Vorschlag geht (`schreiben_id`, ADR 0392). */
  schreiben_id?: string;
  /**
   * Aus der Datei ist schon eine Mietanpassung entstanden, die keinem Brief
   * zuzuordnen ist (vor Migration 0135). Angewendet wird dann nichts.
   */
  angewendet_unklar?: boolean;
  /**
   * Schlaegt die Belegseite kein Mietverhaeltnis vor -- zu dem Schreiben wurde
   * keines gefunden, oder es gilt nach dem Ende des gefundenen -- und passt
   * kein noch nicht uebernommener Vertrag, steht das Objekt aber fest, das die
   * Einstufung dem Schreiben zuordnet: dessen Mietverhaeltnisse, aus denen der
   * Vermieter selbst waehlt (`handwahlObjekt`). Angewendet wird dann mit
   * `von_hand: true`. Nur in diesem Fall, und nur, wenn das Objekt
   * Mietverhaeltnisse hat; sonst null. Seit ADR 0227, nach dem Ende seit der
   * Durchsicht vom 2026-09-30.
   */
  von_hand: Handwahl | null;
  /**
   * Woran es scheitert, wenn die Belegseite kein Mietverhaeltnis vorschlaegt
   * (`kandidaten` leer); sonst null, dann sagen es `zeichen` und `satz` an
   * jedem Kandidaten. Seit Issue #741.
   */
  ohne_kandidat: Ohnekandidat | null;
};

/**
 * Warum zu einem Schreiben kein Mietverhaeltnis vorgeschlagen ist, und ob es
 * sich archivieren laesst. Issue #741, in der Form aus ADR 0294.
 */
export type Ohnekandidat = {
  /**
   * Was auf dem Schreiben steht, wie gelesen: die Empfaenger je „Vorname
   * Nachname“, die Anschrift, und das Datum, mit dem verglichen wird (das des
   * Schreibens, sonst sein „gilt ab“), als JJJJ-MM-TT.
   */
  gelesen: { empfaenger: string[]; anschrift: GeleseneArchivanschrift; datum: string | null };
  /**
   * Das naechstliegende Mietverhaeltnis (`naechstesMietverhaeltnis` in
   * lib/mietanpassung.ts): `nicht_sicher` mit Kandidat und je Merkmal beiden
   * Werten in `abweichungen`, `mehrere` mit allen gleich nahen, oder
   * `nicht_sicher` ohne Kandidat, wenn keines nah liegt. Nie `sicher`.
   */
  mietverhaeltnis: Mietverhaeltniserkennung;
  /**
   * Das Objekt, unter dem „ohne Stufe archivieren“ das Schreiben ablegt
   * (`objektDesSchreibens`). Null: es steht keines fest, und das Archivieren
   * wird abgelehnt; warum, sagt `objekt_satz`.
   */
  objekt_id: string | null;
  /** Das Objekt nach der gelesenen Anschrift (`sucheHaus`, ADR 0228 und 0294), wie `objekt_erkennung` an Abrechnung und Vertrag. */
  objekt_erkennung: Hauserkennung;
  /** Warum kein Objekt feststeht, mit der gelesenen Anschrift. Null, wenn eines feststeht. */
  objekt_satz: string | null;
};

/** Ein Mietverhaeltnis, das der Vermieter von Hand waehlen kann, mit Einheit und Mietern. ADR 0227. */
export type Handwahlkandidat = {
  mietverhaeltnis_id: string;
  einheit: string;
  /** Die Mieter, wie sie am Mietverhaeltnis stehen: "Vorname Nachname". */
  mieter: string[];
  beginn: string | null;
  ende: string | null;
  /** Was dort am Stichtag gilt, sonst am Datum des Schreibens; wie `gespeichert` am Kandidaten. */
  gespeichert: Betraege;
};

/** Das Objekt eines Schreibens ohne Mietverhaeltnis und dessen Mietverhaeltnisse zur Wahl. ADR 0227. */
export type Handwahl = { objekt_id: string; mietverhaeltnisse: Handwahlkandidat[] };

export type Vorschlagsantwort = Anpassungsvorschlag | Fehler;

/**
 * Eine Absage, nach der etwas stehen geblieben ist, das sich nicht
 * zuruecknehmen liess: Schreiben, die als geprueft unter einem Objekt stehen,
 * ohne dass eine Stufe aus ihnen wurde, und bei einer Uebernahme das neue
 * Objekt, an dem sie haengen. Die Meldung sagt es dem Vermieter und was er
 * tun kann; die Route vermerkt es im Protokoll
 * (`beleg.unvollstaendig_zurueckgenommen`). ADR 0226, zweite Durchsicht vom
 * 2026-09-30: bis dahin stand es nur auf der Serverkonsole, und die Schreiben
 * galten still als erledigt.
 */
export type Liegengeblieben = Fehler & {
  stehen_geblieben: {
    /** Der Kopf des Dokuments, dessen Uebernahme oder Anwenden gescheitert ist. */
    beleg_id: string;
    /** Das Objekt, unter dem die Schreiben stehen oder das stehen blieb. */
    objekt_id: string;
    /** Ob dieses Objekt mit der gescheiterten Uebernahme entstanden ist. */
    objekt_neu: boolean;
    /** Die Koepfe der Schreiben, die als geprueft stehen blieben. */
    schreiben: string[];
  };
};

export type Angewendet =
  | {
    ok: true;
    /** Die entstandene Anpassung; null, wenn das Schreiben ohne Stufe als erledigt vermerkt ist. */
    mietanpassung_id: string | null;
    /** Der Kopf des Schreibens, das Objekt und das Mietverhaeltnis, unter denen es jetzt steht. Seit ADR 0226. */
    beleg_id: string;
    objekt_id: string;
    /** Null, wenn das Schreiben ohne Stufe und ohne Mietverhaeltnis archiviert ist. Seit ADR 0227. */
    mietverhaeltnis_id: string | null;
    /** Das Mietverhaeltnis hat der Vermieter von Hand gewaehlt, weil keines gefunden wurde. Seit ADR 0227. */
    von_hand: boolean;
    /**
     * Das Schreiben nennt eine andere bisherige Kaltmiete, und sie gilt jetzt
     * ab dem Monat des Schreibens, mit dem Hinweis in einer Zeile (ADR 0519,
     * Punkt 5). Fehlt, wenn nichts nachgetragen wurde.
     */
    bisherige_kaltmiete?: BisherigeKaltmiete;
    /**
     * Das Schreiben nennt fuer mitvermietete Sachen (Garage, Stellplatz)
     * andere bisherige Betraege, und sie gelten jetzt ab dem Monat des
     * Schreibens, je Sache mit dem Hinweis in einer Zeile (ADR 0519,
     * Entscheidung 2 vom 2026-11-17). Fehlt, wenn nichts nachgetragen wurde.
     */
    bisherige_sachen?: BisherigeSache[];
  }
  | Liegengeblieben
  | OhneObjekt
  | Fehler;

/**
 * Die Absage beim Archivieren ohne Mietverhaeltnis, wenn zum Schreiben kein
 * Objekt feststeht: die gelesene Anschrift und das, was die Erkennung des
 * Objekts dazu sagt. Code `zustand_unmoeglich`, wie bisher. Seit Issue #741;
 * bis dahin nur ein Satz ohne die Anschrift.
 */
export type OhneObjekt = Fehler & {
  kein_objekt: { anschrift: GeleseneArchivanschrift; objekt_erkennung: Hauserkennung };
};

/**
 * Warum ein Schreiben, das schon geprueft ist, ohne dass eine Stufe daraus
 * wurde, nicht noch einmal genommen wird -- mit beiden Lesarten, die dieser
 * Zustand hat. Welche zutrifft, weiss der Server nicht: ein Schreiben, das
 * der Vermieter ohne Stufe erledigt hat, sieht in der Datenbank aus wie eines,
 * das nach einem doppelten Fehler so stehen blieb. ADR 0226, zweite
 * Durchsicht vom 2026-09-30; bis dahin hiess es nur "als erledigt vermerkt".
 */
export const GEPRUEFT_OHNE_STUFE = 'schon als geprüft vermerkt, ohne dass eine Mietstufe daraus geworden ist: '
  + 'ohne Stufe erledigt, oder nach einem Fehler, der sich nicht ganz zurücknehmen ließ, so stehen geblieben.';

/** Was zum Stichtag gilt, aus den Reihen des Mietverhaeltnisses gelesen. */
export function bestandAm(mv: Pick<Mietverhaeltnis, 'kaltmieten' | 'vorauszahlungen'>, tag: string): Betraege {
  const km = giltAm(mv.kaltmieten ?? [], tag);
  const vz = giltAm(mv.vorauszahlungen ?? [], tag);
  return {
    kaltmiete_cent: km ? km.betrag_cent : null,
    vorauszahlung_betriebskosten_cent: vz ? vz.betriebskosten_cent : null,
    vorauszahlung_heizkosten_cent: vz ? vz.heizkosten_cent : null,
  };
}


// --- Das Schreiben und die Ziele, ADR 0226 ------------------------------------

/** Ein gelesenes Anpassungsschreiben, so viel wie Zuordnung und Vorschlag brauchen. */
export type GelesenesSchreiben = {
  /** Der Kopf des Dokuments. An ihm haengen Lesung, Haken und Anpassung. */
  beleg_id: string;
  objekt_id: string | null;
  vom_nutzer_geprueft: boolean;
  /**
   * Der Vermieter hat es aus dem Archiv zurueckgeholt (`beleg.zurueckgeholt_am`,
   * ADR 0227, Punkt 10): die Software ordnet es nie wieder von selbst ein.
   */
  zurueckgeholt: boolean;
  geprueft: GepruefteMietanpassung;
  roh: Record<string, unknown>;
  /**
   * Die beim Lesen abgelegte Verankerung (ADR 0083), fuer `messeSchreiben`.
   * Fehlt, wo das Schreiben ohne sie gebildet ist; dann holt die Messung sie
   * aus den Seiten nach. Issue #1177.
   */
  verankerung?: Record<string, Verankerung>;
  /** Ab wann es gilt; bei einer reinen Bestaetigung ohne eigenen Stichtag das Datum des Schreibens. */
  stichtag: string | null;
  stichtag_aus_schreiben: boolean;
  zeichen: Schreibenzeichen;
  /**
   * Welcher Brief der Datei gemeint ist (ADR 0392). Beim ersten und bei dem
   * einer Datei mit nur einem Brief der Kopf selbst, bei jedem weiteren
   * `<Kopf>@<Briefdatum>`. Fehlt, wo das Schreiben nicht nach Briefen
   * geladen ist; dann gilt der Kopf (`schreibenId`).
   */
  schreiben_id?: string;
  /**
   * Die Datei traegt mehrere Briefe, und jeder ist fuer sich gelesen
   * (`weitere_schreiben`, ADR 0392). Dann stammen die Betraege dieses
   * Schreibens nicht aus zwei Briefen, und das zweite Schreiben in der Datei
   * schliesst die Vorbelegung nicht aus -- solange der Text nicht mehr Briefe
   * nennt als gelesen (`briefe_in_datei`).
   */
  briefe_getrennt?: boolean;
  /** Wie viele Briefe aus der Datei gelesen sind. Fehlt, wo sie nicht nach Briefen geladen ist. */
  briefe_in_datei?: number;
  /**
   * Woran der Brief in seiner Datei zu erkennen ist (`briefkennung`): so
   * steht er an der Mietanpassung, die aus ihm wird (`mietanpassung.brief`,
   * Migration 0135).
   */
  brief?: string;
  /**
   * Der Brief ist ohne Mietanpassung erledigt (ADR 0392): `abgewaehlt` bei
   * der Uebernahme seines Vertrags, `ohne_stufe` als Bestaetigung, die nichts
   * aendert, oder auf der Belegseite ohne Stufe vermerkt. Gemerkt am Kopf in
   * `beleg.hinweis_antworten` unter `erledigtschluessel`. Ein so erledigter
   * Brief erscheint nicht wieder; ein nur nicht angehakter bleibt offen.
   */
  erledigt?: Brieferledigung;
};

/** Wie ein Brief ohne Mietanpassung erledigt ist. ADR 0392. */
export type Brieferledigung = 'abgewaehlt' | 'ohne_stufe';

/** Der Schluessel, unter dem ein ohne Mietanpassung erledigter Brief am Kopf steht. ADR 0392. */
export function erledigtschluessel(schreibenId: string): string {
  return `brief_erledigt|${schreibenId}`;
}

/** Die Kennung eines Briefes: `schreiben_id`, sonst der Kopf. ADR 0392. */
export function schreibenId(s: Pick<GelesenesSchreiben, 'beleg_id' | 'schreiben_id'>): string {
  return s.schreiben_id ?? s.beleg_id;
}

/**
 * Woran ein Brief in seiner Datei zu erkennen ist: Briefdatum, Stichtag und
 * neue Betraege in Cent. Rein. ADR 0392, Migration 0135. Gleich, wie das
 * Modell die Briefe einer Datei ordnet; und zwei Briefe, die in allen drei
 * gleichen, sind derselbe.
 */
export function briefkennung(g: Pick<GepruefteMietanpassung,
  'schreibenDatum' | 'giltAb' | 'kaltmieteNeuCent' | 'vorauszahlungBetriebskostenNeuCent' | 'vorauszahlungHeizkostenNeuCent'>): string {
  const b = (x: number | null | undefined) => (x === null || x === undefined ? '-' : String(x));
  return `${g.schreibenDatum ?? 'ohne-datum'}~${g.giltAb ?? 'ohne-stichtag'}`
    + `~${b(g.kaltmieteNeuCent)}.${b(g.vorauszahlungBetriebskostenNeuCent)}.${b(g.vorauszahlungHeizkostenNeuCent)}`;
}

/**
 * Jeder Brief eines gelesenen Schreibens als eigenes Schreiben, das erste
 * zuerst. Rein. ADR 0392, Punkt 3: eine Datei mit zwei Briefen bleibt ganz,
 * und jeder Brief wird gelesen, vorgeschlagen und bestaetigt wie ein eigenes
 * Schreiben. Ein weiterer Brief nimmt Empfaenger, Anschrift und Lage vom
 * ersten (`briefeAus`) und hat keine beim Lesen abgelegte Verankerung: seine
 * Fundstellen sucht `messeSchreiben` in den Seiten.
 *
 * Die Kennung (`schreiben_id`) ist bei einer Datei mit einem Brief der Kopf,
 * sonst `<Kopf>@<briefkennung>` fuer jeden Brief, auch den ersten: welcher
 * oben steht, entscheidet das Modell, und daran darf die Kennung nicht
 * haengen. `antworten` sind die des Kopfes; aus ihnen kommt `erledigt`.
 */
export function briefeDesSchreibens(s: GelesenesSchreiben, antworten: Hinweisantworten = {}): GelesenesSchreiben[] {
  const erledigung = (id: string): Brieferledigung | null => {
    const a = antworten[erledigtschluessel(id)]?.antwort;
    return a === 'abgewaehlt' || a === 'ohne_stufe' ? a : null;
  };
  return briefeEinzeln(s).map((b) => {
    const e = erledigung(schreibenId(b));
    return e === null ? b : { ...b, erledigt: e };
  });
}

function briefeEinzeln(s: GelesenesSchreiben): GelesenesSchreiben[] {
  const briefe = briefeAus(s.roh);
  if (briefe.length < 2) return [{ ...s, schreiben_id: s.beleg_id, brief: briefkennung(s.geprueft), briefe_in_datei: 1 }];
  const kopf = {
    id: s.beleg_id, objekt_id: s.objekt_id, vom_nutzer_geprueft: s.vom_nutzer_geprueft,
    zurueckgeholt_am: s.zurueckgeholt ? 'zurueckgeholt' : null,
  };
  const raus: GelesenesSchreiben[] = [];
  briefe.forEach((roh, i) => {
    const brief = i === 0 ? { ...s, roh } : schreibenAusLesung(kopf, s.geprueft, roh);
    if (brief === null) return;
    const kennung = briefkennung(brief.geprueft);
    raus.push({
      ...brief, schreiben_id: `${s.beleg_id}@${kennung}`, brief: kennung, briefe_getrennt: true, briefe_in_datei: briefe.length,
    });
  });
  return raus;
}

function textOderNull(w: unknown): string | null {
  return typeof w === 'string' && w.trim() !== '' ? w.trim() : null;
}

/** Die Personen einer Rohfassung, mit Nachnamen. */
export function personenAus(roh: Record<string, unknown>): Namensteile[] {
  const liste = Array.isArray(roh.mieter) ? (roh.mieter as Record<string, unknown>[]) : [];
  return liste
    .map((m) => ({ vorname: textOderNull(m?.vorname), nachname: textOderNull(m?.nachname) }))
    .filter((m) => m.nachname !== null);
}

/**
 * Ein Schreiben aus seiner juengsten Lesung. Rein, damit es sich ohne
 * Datenbank pruefen laesst.
 *
 * **Die Gegenrechnung laeuft hier noch einmal**, aus der abgelegten
 * Rohfassung: so gelten die Regeln aus ADR 0226 -- "zuzueglich
 * Nebenkosten" ist die Kaltmiete, eine Mark nie Euro -- auch fuer Schreiben,
 * die vorher gelesen wurden. Das ist dieselbe Funktion, die beim Lesen lief,
 * auf demselben Text; nur ohne Rohfassung bleibt es bei der abgelegten.
 */
export function schreibenAusLesung(
  kopf: {
    id: string; objekt_id: string | null; vom_nutzer_geprueft?: boolean | null; zurueckgeholt_am?: string | null;
  },
  vorschlag: unknown,
  roh: Record<string, unknown>,
  verankerung?: Record<string, Verankerung>,
): GelesenesSchreiben | null {
  const abgelegt = vorschlag as GepruefteMietanpassung | null;
  if (abgelegt === null || typeof abgelegt !== 'object' || abgelegt.form !== 'mietanpassung') return null;
  // Ohne den Text der Seiten (er steht in der grossen Rohantwort) sagt die
  // abgelegte Verankerung, ob ein Betrag dasteht (ADR 0437).
  const geprueft = Object.keys(roh).length > 0
    ? pruefeMietanpassung(roh as unknown as RohMietanpassung, null, blattprobe([], verankerung ?? {}))
    : abgelegt;
  const { stichtag, aus_schreiben } = stichtagDes(geprueft);
  return {
    beleg_id: kopf.id,
    objekt_id: kopf.objekt_id ?? null,
    vom_nutzer_geprueft: kopf.vom_nutzer_geprueft === true,
    zurueckgeholt: (kopf.zurueckgeholt_am ?? null) !== null,
    geprueft,
    roh,
    ...(verankerung === undefined ? {} : { verankerung }),
    stichtag,
    stichtag_aus_schreiben: aus_schreiben,
    zeichen: {
      strasse: textOderNull(roh.objekt_strasse),
      hausnummer: textOderNull(roh.objekt_hausnummer),
      // Postleitzahl und Ort bestaetigen nur (ADR 0228): weichen beide ab,
      // passt die Anschrift nicht. Wie gelesen; im Briefkopf steht die
      // Postleitzahl oft in der Zeile unter der Fundstelle (ADR 0219).
      plz: textOderNull(roh.objekt_plz),
      ort: textOderNull(roh.objekt_ort),
      empfaenger: personenAus(roh),
      datum: geprueft.schreibenDatum ?? stichtag,
      stichtag,
    },
  };
}

/** Ein Ziel aus dem Bestand, mit dem, was die Belegseite zeigt. */
export type Bestandsziel = Anpassungsziel & {
  art: 'mietverhaeltnis';
  objekt_id: string;
  einheit: string;
  /** Die Einheit und ihre Etage: fuer das fruehere Mietverhaeltnis und die gelesene Lage (ADR 0227). */
  einheit_id: string;
  einheit_etage: string | null;
  nachname: string;
  /** Der Vertrag, aus dem das Mietverhaeltnis entstanden ist, oder null. */
  beleg_id: string | null;
  mv: Mietverhaeltnis;
};

/** Die Mietverhaeltnisse des Bestands als Ziele: die Anschrift des Hauses, alle Mieter, Beginn und Ende. */
export function zieleAusBestand(objekte: readonly Objekt[]): Bestandsziel[] {
  const ziele: Bestandsziel[] = [];
  for (const o of objekte) {
    for (const e of o.einheiten) {
      for (const mv of e.mietverhaeltnisse) {
        const mieter = mv.mieter?.length ? mv.mieter : (mv.hauptmieter ? [mv.hauptmieter] : []);
        ziele.push({
          art: 'mietverhaeltnis',
          id: mv.id,
          strasse: o.strasse,
          hausnummer: o.hausnummer,
          plz: o.plz,
          ort: o.ort,
          mieter,
          beginn: mv.beginn,
          ende: mv.ende,
          objekt_id: o.id,
          einheit: e.bezeichnung,
          einheit_id: e.id,
          einheit_etage: e.etage ?? null,
          nachname: mv.hauptmieter?.nachname ?? '',
          beleg_id: mv.beleg_id ?? null,
          mv,
        });
      }
    }
  }
  return ziele;
}

/**
 * Ein gelesener Vertrag, der noch nicht uebernommen ist, als Ziel. `garage`
 * steht nur bei einem Vertrag ueber eine Garage (ADR 0346): auf ihn wartet
 * kein anderer Garagenvertrag.
 */
export type Vertragsziel = Anpassungsziel & { art: 'vertrag'; garage?: true };

/**
 * Ein Vertrag aus seiner juengsten Lesung als Ziel. Rein.
 *
 * Anschrift und Mieter aus der Rohfassung, der Beginn aus der Gegenrechnung.
 * Ein Ende wird nicht genommen: ein gelesenes Mietende ist oft keines (#424),
 * und ein falsches schloesse hier ein Schreiben aus.
 */
export function vertragszielAusLesung(kopfId: string, vorschlag: unknown, roh: Record<string, unknown>): Vertragsziel | null {
  const geprueft = vorschlag as GepruefterMietvertrag | null;
  if (geprueft === null || typeof geprueft !== 'object' || geprueft.form !== 'mietvertrag') return null;
  return {
    art: 'vertrag',
    id: kopfId,
    strasse: textOderNull(roh.objekt_strasse),
    hausnummer: textOderNull(roh.objekt_hausnummer),
    // Die Postleitzahl nur mit Stuetze bei der Anschrift, wie im
    // Vertragsvorschlag (ADR 0219): am 2026-09-29 stand eine erfundene da, und
    // mit einem anders geschriebenen Ort hiesse sie "anderer Ort" (ADR 0228).
    plz: plzAusObjektanschrift(textOderNull(roh.objekt_plz), textOderNull(roh.anschrift_fundstelle)).plz,
    ort: textOderNull(roh.objekt_ort),
    mieter: personenAus(roh),
    beginn: geprueft.mietbeginn ?? null,
    ende: null,
    ...(roh.nutzungsart === 'garage' ? { garage: true as const } : {}),
  };
}

// --- Das Objekt eines Schreibens, ADR 0227 -----------------------------------
//
// Wohin ein Schreiben gehoert, wenn kein Mietverhaeltnis dazu passt: die
// Anschrift ist der Anker (Lasse, 2026-09-30). Hier und nicht in
// lib/server/archiv.ts, weil auch die Belegseite es braucht -- die
// Einstufung haengt von diesem Modul ab und nicht umgekehrt.
//
// Berechnet und nie geschrieben (Durchsicht vom 2026-09-30): bis dahin setzte
// das "Fertig" das Objekt aus dieser Zuordnung an jedes Schreiben, und danach
// zaehlten fuer Einstufung und Belegseite nur noch dessen Mietverhaeltnisse --
// auch wenn die Anschrift verlesen war oder der Empfaenger in einem anderen
// Objekt wohnte. Geschrieben wird das Objekt nur noch, wenn der Vermieter
// handelt: beim Anwenden und beim Archivieren.

/** Die Anschrift eines Objekts, so viel wie der Vergleich braucht. */
export type Objektanschrift = {
  id: string; strasse: string | null; hausnummer: string | null; plz?: string | null; ort?: string | null;
};

/** Ob Strasse und Hausnummer dastehen. Ohne beide ist eine Anschrift nicht zu vergleichen. */
export function anschriftLesbar(z: { strasse: string | null; hausnummer: string | null }): boolean {
  return (z.strasse ?? '').trim() !== '' && (z.hausnummer ?? '').trim() !== '';
}

/** Was `zurAnschrift` ueber eine gelesene Anschrift sagt. */
export type Anschriftzuordnung<T> = {
  /** Strasse und Hausnummer stehen da. Sonst ist alles andere leer oder falsch. */
  lesbar: boolean;
  /** Die Ziele, zu denen die Anschrift nach ADR 0228 passt (Stufe `passt`). */
  passend: T[];
  /**
   * Das eine Ziel, das die Anschrift meint (`sucheHaus`, ADR 0228): unter
   * mehreren passenden entscheiden bei derselben Strasse und Hausnummer
   * Postleitzahl und Ort. Null, wenn keines oder keines sicher.
   */
  eines: T | null;
  /**
   * Die Anschrift gehoert zu keinem der Ziele: jedes ist `fremd`, die Strasse
   * also klar eine andere (`gehoertZuKeinemHaus`, ADR 0228). Nie ohne Ziele.
   * Dazwischen -- weder passend noch fremd -- ist sie `unklar`.
   */
  fremd: boolean;
};

/**
 * Zu welchen Objekten die gelesene Anschrift eines Schreibens gehoert. Rein.
 * ADR 0227, Punkt 6.
 *
 * **Die eine Stelle**, an der Einstufung, Wahl von Hand und Archivieren eine
 * gelesene Anschrift einem Objekt -- oder einem gelesenen Vertrag -- zuordnen
 * oder feststellen, dass sie zu keinem gehoert. Die Regel ist die aus
 * ADR 0228 (lib/anschrift.ts): `passt` so streng wie beim Vertrag, `fremd` erst
 * bei klar anderer Strasse, dazwischen `unklar`. Bis zum 2026-09-30 stand hier
 * der Vergleich aus ADR 0226, und eine Anschrift, die zu keinem Objekt
 * gehoerte, legte vorerst nichts ins Archiv (Festlegung 16).
 */
export function zurAnschrift<T extends { id: string; strasse: string | null; hausnummer: string | null; plz?: string | null; ort?: string | null }>(
  gelesen: GeleseneAnschrift,
  ziele: readonly T[],
): Anschriftzuordnung<T> {
  // In den Lesarten, mit denen `sucheHaus` liest: die Hausnummer im
  // Strassenfeld, ein Zusatz dahinter. Sonst sagte die Erkennung des Objekts
  // "sicher" und diese Zuordnung "nicht lesbar" (Issue #741, Durchsicht).
  const formen = lesartenDerAnschrift(gelesen);
  const lesbar = formen.some(anschriftLesbar);
  if (!lesbar) return { lesbar, passend: [], eines: null, fremd: false };
  const passend = ziele.filter((z) => passtInEinerLesart(gelesen, z));
  const gesucht = passend.length === 0 ? null : sucheHaus(gelesen, passend).haus;
  const eines = gesucht === null ? null : passend.find((z) => z.id === gesucht.objekt_id) ?? null;
  // Fremd nur, wenn es jede Lesart ist: im Zweifel nicht fremd (ADR 0228).
  const fremd = passend.length === 0 && formen.every((f) => gehoertZuKeinemHaus(f, ziele));
  return { lesbar, passend, eines, fremd };
}

/** Welches Objekt ein Schreiben meint, und woran es liegt, wenn keines. */
export type Objektwahl = {
  /** Das Objekt, oder null. */
  objekt_id: string | null;
  /** Ob die Anschrift des Schreibens lesbar ist. */
  lesbar: boolean;
  /** Wie viele Objekte zu ihr passen. */
  passend: number;
  /**
   * Die Objekte, zu denen die Anschrift gehoert (`zurAnschrift`): das eine,
   * das sie meint, sonst alle passenden.
   */
  objekte_der_anschrift: string[];
  /** Die Anschrift ist lesbar und gehoert zu keinem Objekt (ADR 0228, `fremd`). */
  fremd: boolean;
  /**
   * Die Anschrift gehoert zu genau einem Objekt, der Empfaenger ist aber
   * genau Mieter nur in anderen, in einem Mietverhaeltnis, das die Belegseite
   * vorschlaegt: eines von beiden ist verlesen, und das Objekt steht nicht
   * fest. Durchsicht vom 2026-09-30.
   */
  anderswo: boolean;
};

/**
 * Welches Objekt ein Schreiben meint, mit der Anschrift als Anker. Rein.
 * ADR 0227.
 *
 * Das Objekt am Schreiben, wenn der Vermieter es zugeordnet hat. Sonst das
 * eine, zu dem die Anschrift gehoert (`zurAnschrift`) -- ausser der Empfaenger
 * ist genau Mieter nur in anderen Objekten, in einem Mietverhaeltnis, das die
 * Belegseite vorschlaegt (nicht vor dem Stichtag beendet): dann ist eines von
 * beiden verlesen, und es ist keines (`anderswo`). Dieses Mietverhaeltnis ist
 * ein Vorschlag nach ADR 0226, und das Objekt der Anschrift darf ihm nicht
 * seine Mietverhaeltnisse zur Wahl von Hand unterschieben (Durchsicht vom
 * 2026-09-30, "Fertig" schrieb es fest). Sonst -- und nur ohne lesbare
 * Anschrift -- das eine Objekt der Mietverhaeltnisse, zu deren Mietern der
 * Empfaenger genau passt. Passt eine lesbare Anschrift zu keinem oder zu
 * zweien, ist es keines: der Name des Mieters ueberstimmt die Anschrift nicht.
 */
export function objektDesSchreibens(
  s: Pick<GelesenesSchreiben, 'objekt_id' | 'zeichen'>,
  objekte: readonly Objektanschrift[],
  bestand: readonly Bestandsziel[],
): Objektwahl {
  const { lesbar, passend, eines, fremd } = zurAnschrift(s.zeichen, objekte);
  const objekteDerAnschrift = eines ? [eines.id] : passend.map((o) => o.id);
  const wahl = (objektId: string | null, anderswo = false): Objektwahl => ({
    objekt_id: objektId, lesbar, passend: passend.length, objekte_der_anschrift: objekteDerAnschrift, anderswo, fremd,
  });
  if (s.objekt_id !== null) return wahl(s.objekt_id);
  const genau = bestand.filter((z) => { const x = zeichenZu(s.zeichen, z); return x.empfaenger_genau && istTreffer(x); });
  if (eines) {
    const vorgeschlagen = genau.filter((z) => nichtVorbei(s.zeichen.stichtag, z));
    const anderswo = vorgeschlagen.length > 0 && !vorgeschlagen.some((z) => z.objekt_id === eines.id);
    return wahl(anderswo ? null : eines.id, anderswo);
  }
  if (lesbar) return wahl(null);
  const ueberMieter = [...new Set(genau.map((z) => z.objekt_id))];
  return wahl(ueberMieter.length === 1 ? ueberMieter[0] : null);
}

/** Ob ein Ziel am Stichtag noch nicht beendet ist: so filtert `ordneSchreibenZu` die Vorschlaege. */
function nichtVorbei(stichtag: string | null, z: Pick<Anpassungsziel, 'ende'>): boolean {
  return !(stichtag !== null && z.ende !== null && stichtag > z.ende);
}

/**
 * Das Objekt, in dem der Vermieter das Mietverhaeltnis eines Schreibens selbst
 * waehlen darf, oder null. Rein. ADR 0227.
 *
 * Nur, wenn die Belegseite kein Mietverhaeltnis vorschlaegt und kein noch nicht
 * uebernommener Vertrag passt: kein Treffer (`istTreffer`) -- im Objekt des
 * Schreibens, wenn es eines hat, sonst in allen --, ausser in einem
 * Mietverhaeltnis, das vor dem Stichtag endete. Das sind die Aufgaben „Zu
 * diesem Schreiben wurde kein Mietverhaeltnis gefunden.“ und, seit der
 * Durchsicht vom 2026-09-30, „nach dem Ende des Mietverhaeltnisses“: dort
 * schlaegt die Belegseite das beendete nicht vor, und ohne die Wahl von Hand
 * gab es keinen Weg. Und nur im Objekt, das die Einstufung dem Schreiben
 * zuordnet (`objektDesSchreibens`). Sonst bleibt es bei der Sperre aus
 * ADR 0119: angewendet wird nur an einem vorgeschlagenen Mietverhaeltnis.
 */
export function handwahlObjekt(
  s: Pick<GelesenesSchreiben, 'objekt_id' | 'zeichen'>,
  bestand: readonly Bestandsziel[],
  vertraege: readonly Vertragsziel[],
  objekte: readonly Objektanschrift[],
): string | null {
  const imObjekt = s.objekt_id === null ? bestand : bestand.filter((z) => z.objekt_id === s.objekt_id);
  if (vertraege.some((z) => istTreffer(zeichenZu(s.zeichen, z)))) return null;
  if (imObjekt.some((z) => nichtVorbei(s.zeichen.stichtag, z) && istTreffer(zeichenZu(s.zeichen, z)))) return null;
  return objektDesSchreibens(s, objekte, imObjekt).objekt_id;
}

/** Die gelesene Anschrift eines Schreibens, wie sie am Archiveintrag steht. */
function geleseneAnschrift(z: Schreibenzeichen): GeleseneArchivanschrift {
  return { strasse: z.strasse, hausnummer: z.hausnummer, plz: z.plz ?? null, ort: z.ort ?? null };
}

/**
 * Warum zu einem Schreiben kein Objekt feststeht, mit der gelesenen Anschrift,
 * oder null, wenn eines feststeht. Rein. Die Faelle sind die aus
 * `objektDesSchreibens`. Issue #741.
 */
export function objektsatz(wahl: Objektwahl, gelesen: GeleseneAnschrift, erkennung: Hauserkennung): string | null {
  if (wahl.objekt_id !== null) return null;
  const a = anschriftszeile(gelesen);
  if (!wahl.lesbar) {
    return `Auf dem Schreiben ist keine Anschrift mit Straße und Hausnummer gelesen${a === '' ? '' : ` (nur „${a}“)`}, `
      + 'und der Empfänger ist nicht in genau einem Ihrer Objekte Mieter.';
  }
  const die = `Die Anschrift auf dem Schreiben, „${a}“,`;
  if (wahl.anderswo) {
    return `${die} gehört zu einem Ihrer Objekte, der Empfänger ist aber Mieter in einem anderen. Eines von beiden ist verlesen.`;
  }
  if (wahl.passend > 1) return `${die} passt auf mehrere Ihrer Objekte.`;
  // Die Erkennung liest die Hausnummer auch am Objekt aus dem Strassenfeld,
  // die Zuordnung zum Archiv nicht (Durchsicht vom 2026-09-30). Dann sagt der
  // Satz, woran es liegt, statt "passt zu keinem".
  if (erkennung.antwort === 'sicher') {
    return `${die} passt zu einem Ihrer Objekte nur, wenn man dort die Hausnummer aus dem Straßenfeld liest. `
      + 'Tragen Sie die Hausnummer am Objekt in ihr eigenes Feld ein.';
  }
  // Dazwischen (ADR 0228, `unklar`): das naechstliegende Objekt mit dem, was
  // abweicht, wie es die Erkennung sagt.
  if (!wahl.fremd && erkennung.antwort === 'nicht_sicher' && erkennung.kandidat !== null) {
    return `${die} passt zu keinem Ihrer Objekte sicher. ${erkennung.satz}`;
  }
  if (!wahl.fremd && erkennung.antwort === 'mehrere') {
    return `${die} passt zu keinem Ihrer Objekte sicher, und mehrere liegen gleich nah.`;
  }
  return `${die} passt zu keinem Ihrer Objekte.`;
}

/**
 * Woran es scheitert, wenn zu einem Schreiben kein Mietverhaeltnis
 * vorgeschlagen ist, und ob es sich archivieren laesst. Rein. Issue #741.
 *
 * `imBestand` sind die Mietverhaeltnisse, unter denen gesucht wurde: die des
 * Objekts am Schreiben, wenn es eines traegt, sonst alle. Danach richtet sich
 * der Satz (`imObjekt`). `alle` sind die des ganzen Bestands, wie
 * `objektDesSchreibens` sie fuer das Archivieren nimmt.
 */
export function grundOhneKandidat(
  s: Pick<GelesenesSchreiben, 'objekt_id' | 'zeichen'>,
  imBestand: readonly Bestandsziel[],
  vertraege: readonly Vertragsziel[],
  objekte: readonly Objektanschrift[],
  alle: readonly Bestandsziel[],
): Ohnekandidat {
  const wahl = objektDesSchreibens(s, objekte, alle);
  const objektErkennung = sucheHaus(s.zeichen, objekte, { wer: 'Das Schreiben', zweck: 'zuordnen' }).erkennung;
  return {
    gelesen: {
      empfaenger: s.zeichen.empfaenger.map((p) => vollerName(p)).filter((n) => n !== ''),
      anschrift: geleseneAnschrift(s.zeichen),
      datum: s.zeichen.datum,
    },
    // Hat der Vermieter das Schreiben einem Objekt zugeordnet, sucht
    // `belegvorschlag` nur dort (#469), und der Satz sagt nur das.
    mietverhaeltnis: naechstesMietverhaeltnis(s.zeichen, imBestand, vertraege, { imObjekt: s.objekt_id !== null }),
    objekt_id: wahl.objekt_id,
    objekt_erkennung: objektErkennung,
    objekt_satz: objektsatz(wahl, s.zeichen, objektErkennung),
  };
}

type Lesung = { vorschlag: unknown; roh: Record<string, unknown>; verankerung: Record<string, Verankerung> };

/**
 * Die juengste Lesung je Kopf, fuer viele Koepfe in einem Zug.
 *
 * Ohne `rohantwort`: sie traegt die Seiten und ist gross. Nur fuer eine Zeile
 * von vor ADR 0089, die keine eigene Rohfassung hat, wird sie nachgeholt.
 * Mit der beim Lesen abgelegten Verankerung, fuer `messeSchreiben`
 * (Issue #1177): so kostet die Messung je Schreiben keine zweite Abfrage der
 * Lesung.
 */
async function juengsteLesungen(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
): Promise<Map<string, Lesung> | Fehler> {
  const raus = new Map<string, Lesung>();
  if (koepfe.length === 0) return raus;
  const { client } = angemeldet;
  const zeilen = await client.from('beleg_extraktion')
    .select('id, beleg_id, vorschlag, gelesen, verankerung, erstellt_am')
    .in('beleg_id', [...koepfe]).order('erstellt_am', { ascending: false });
  if (zeilen.error) return fehler('serverfehler', `Lesungen nachschlagen: ${zeilen.error.message}`);
  for (const z of zeilen.data as unknown as Record<string, unknown>[]) {
    const kopf = String(z.beleg_id);
    if (raus.has(kopf)) continue;
    let roh = rohfassung(z.gelesen ?? null, null);
    if (Object.keys(roh).length === 0) {
      const alt = await client.from('beleg_extraktion').select('rohantwort').eq('id', String(z.id)).maybeSingle();
      if (!alt.error && alt.data) roh = rohfassung(null, (alt.data as Record<string, unknown>).rohantwort ?? null);
    }
    raus.set(kopf, {
      vorschlag: z.vorschlag ?? null, roh, verankerung: (z.verankerung ?? {}) as Record<string, Verankerung>,
    });
  }
  return raus;
}

/**
 * Die gelesenen Anpassungsschreiben des Vermieters, Kopf fuer Kopf.
 *
 * `nur` grenzt auf bestimmte Koepfe ein. Ein Schreiben ohne gelesene Fassung
 * einer Mietanpassung kommt nicht vor.
 */
export async function ladeSchreiben(
  angemeldet: Angemeldet,
  nur: readonly string[] | null = null,
  /** Je Brief ein Schreiben (`briefeDesSchreibens`, ADR 0392); sonst je Kopf eines. */
  jeBrief = false,
): Promise<GelesenesSchreiben[] | Fehler> {
  let abfrage = angemeldet.client.from('beleg')
    .select('id, objekt_id, vom_nutzer_geprueft, zurueckgeholt_am, hinweis_antworten')
    .eq('geltende_art', 'mietanpassung').is('teil_von', null);
  if (nur !== null) {
    if (nur.length === 0) return [];
    abfrage = abfrage.in('id', [...nur]);
  }
  const koepfe = await abfrage;
  if (koepfe.error) return fehler('serverfehler', `Schreiben nachschlagen: ${koepfe.error.message}`);
  const zeilen = koepfe.data as unknown as {
    id: string; objekt_id: string | null; vom_nutzer_geprueft: boolean; zurueckgeholt_am: string | null;
    hinweis_antworten?: unknown;
  }[];

  const lesungen = await juengsteLesungen(angemeldet, zeilen.map((z) => z.id));
  if (!(lesungen instanceof Map)) return lesungen;

  const raus: GelesenesSchreiben[] = [];
  for (const z of zeilen) {
    const l = lesungen.get(z.id);
    if (!l) continue;
    const schreiben = schreibenAusLesung(z, l.vorschlag, l.roh, l.verankerung);
    if (schreiben) raus.push(...(jeBrief ? briefeDesSchreibens(schreiben, liesAntworten(z.hinweis_antworten)) : [schreiben]));
  }
  return raus;
}

/**
 * Die Vertraege, die gelesen und noch nicht uebernommen sind, als Ziele.
 *
 * Sie zaehlen mit, wenn gefragt wird, ob ein Schreiben genau ein Ziel trifft:
 * beim Einrichten liegen die Vertraege und ihre Erhoehungen nebeneinander, und
 * ein Schreiben, das auf einen noch nicht uebernommenen Vertrag ebenso passt
 * wie auf ein Mietverhaeltnis, ist nicht eindeutig. Abgelegte fruehere
 * Vertraege zaehlen nicht (ADR 0213).
 */
export async function offeneVertraege(angemeldet: Angemeldet): Promise<Vertragsziel[] | Fehler> {
  const koepfe = await angemeldet.client.from('beleg')
    .select('id')
    .eq('geltende_art', 'mietvertrag').is('teil_von', null)
    .eq('vom_nutzer_geprueft', false).eq('frueherer_vertrag', false);
  if (koepfe.error) return fehler('serverfehler', `Verträge nachschlagen: ${koepfe.error.message}`);
  const ids = (koepfe.data as unknown as { id: string }[]).map((z) => z.id);

  const lesungen = await juengsteLesungen(angemeldet, ids);
  if (!(lesungen instanceof Map)) return lesungen;
  // Ein Vertrag eines anderen Vermieters ist kein Ziel (ADR 0389, Punkt 9).
  const fremd = await fremdeKoepfe(angemeldet, ids);
  if (!(fremd instanceof Set)) return fremd;

  const raus: Vertragsziel[] = [];
  for (const id of ids) {
    const l = lesungen.get(id);
    if (!l || fremd.has(id)) continue;
    const ziel = vertragszielAusLesung(id, l.vorschlag, l.roh);
    if (ziel) raus.push(ziel);
  }
  return raus;
}

// --- Im Stapel von „Objekt anlegen“ (ADR 0485, Punkt 2) ----------------------

/**
 * Was die Stapelzuordnung von einem Schreiben braucht: die Zeichen jedes
 * Briefes der Datei (ADR 0392), die Mietverhaeltnisse des Bestands und die
 * noch nicht uebernommenen Vertraege als Ziele, wie die Belegseite sie
 * nimmt (`belegvorschlag`). Die Regel selbst steht rein in
 * lib/server/stapel-zuordnen.ts (`zielDesSchreibens`).
 */
export type SchreibenImStapel = {
  briefe: Schreibenzeichen[];
  imBestand: Bestandsziel[];
  /** Null, wenn sie sich nicht lesen lassen: dann wird nichts vorbelegt, wie auf der Belegseite. */
  offen: Vertragsziel[] | null;
};

/**
 * Die Schreiben dieser Koepfe fuer die Stapelzuordnung, je Kopf. Ein Kopf,
 * der hier fehlt, ist nicht als Mietanpassung gelesen. Bestand und offene
 * Vertraege einmal fuer alle.
 */
export async function schreibenImStapel(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
): Promise<Map<string, SchreibenImStapel> | Fehler> {
  const raus = new Map<string, SchreibenImStapel>();
  if (koepfe.length === 0) return raus;
  const briefe = await ladeSchreiben(angemeldet, koepfe, true);
  if (!Array.isArray(briefe)) return briefe;
  if (briefe.length === 0) return raus;
  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return baeume;
  const imBestand = zieleAusBestand(baeume.objekte);
  const offen = await offeneVertraege(angemeldet);
  for (const b of briefe) {
    const s = raus.get(b.beleg_id) ?? { briefe: [], imBestand, offen: Array.isArray(offen) ? offen : null };
    s.briefe.push(b.zeichen);
    raus.set(b.beleg_id, s);
  }
  return raus;
}

/**
 * Ein Mietvertrag, der als frueherer abgelegt ist (ADR 0213, Punkt 4, und
 * ADR 0223; `beleg.frueherer_vertrag`), so viel, wie die Einstufung braucht.
 * ADR 0227, Durchsicht vom 2026-09-30: ein Schreiben an seinen Mieter aus
 * seiner Zeit gehoert zu ihm und hat keine Wirkung.
 */
export type FruehererVertrag = {
  /** Der Kopf des Vertrags. */
  id: string;
  /** Das Objekt, unter dem er abgelegt ist; null, wenn er nach einem Auszug ohne Objekt abgelegt wurde (ADR 0223). */
  objekt_id: string | null;
  mieter: Namensteile[];
  beginn: string | null;
  /**
   * Das gelesene Mietende, wo eines dasteht. Nur als Grenze nach oben: ein
   * gelesenes Ende ist oft keines (#424), und frueher als gelesen endet hier
   * nichts.
   */
  ende: string | null;
  /** Die gelesene Lage der Einheit und ihre Etage, fuer den Vergleich mit dem Schreiben. */
  lage: string | null;
  etage: string | null;
  /**
   * Die gelesene Anschrift des Objekts, wie gelesen: fuer das Archiv, wo der
   * Vertrag mit Anschrift, Mietern und Beginn steht (ADR 0227, Punkt 7).
   */
  strasse: string | null;
  hausnummer: string | null;
  plz: string | null;
  ort: string | null;
  /** Ob eine Lesung als Mietvertrag vorliegt. Ohne sie ist alles Gelesene leer. */
  gelesen: boolean;
  /** Die geltende Art des Kopfes (ADR 0234), fuer die Dokumentgruppe im Archiv. */
  art: string | null;
  /** Ob die Software ihn selbst abgelegt hat und nicht der Vermieter (ADR 0336, Punkt 2). */
  selbst: boolean;
};

/**
 * Ein als frueher abgelegter Vertrag aus seiner juengsten Lesung. Rein.
 *
 * Ohne Lesung als Mietvertrag steht er trotzdem da, mit leeren Angaben
 * (`gelesen` falsch): im Archiv gehoert er dazu, und fuer die Einstufung hat
 * er ohne Beginn keine Zeit, in die ein Schreiben fallen koennte.
 */
export function fruehererVertragAusLesung(
  kopf: { id: string; objekt_id: string | null; geltende_art?: string | null; frueherer_vertrag_selbst_am?: string | null },
  vorschlag: unknown,
  roh: Record<string, unknown>,
): FruehererVertrag {
  const geprueft = vorschlag as GepruefterMietvertrag | null;
  const gelesen = geprueft !== null && typeof geprueft === 'object' && geprueft.form === 'mietvertrag';
  const r = gelesen ? roh : {};
  return {
    id: kopf.id,
    objekt_id: kopf.objekt_id ?? null,
    mieter: personenAus(r),
    beginn: gelesen ? geprueft.mietbeginn ?? null : null,
    ende: gelesen ? geprueft.mietende ?? null : null,
    lage: textOderNull(r.einheit_lage),
    etage: textOderNull(r.einheit_etage),
    strasse: textOderNull(r.objekt_strasse),
    hausnummer: textOderNull(r.objekt_hausnummer),
    plz: textOderNull(r.objekt_plz),
    ort: textOderNull(r.objekt_ort),
    gelesen,
    art: kopf.geltende_art ?? null,
    selbst: !!kopf.frueherer_vertrag_selbst_am,
  };
}

/**
 * Die Vertraege, die als fruehere abgelegt sind (ADR 0213), mit ihrer
 * juengsten Lesung. Sie sind kein Ziel einer Anpassung -- ihre Zeit liegt vor
 * dem Stichtag, und ein Mietverhaeltnis gibt es zu ihnen nicht --, aber ein
 * Schreiben aus ihrer Zeit an ihren Mieter gehoert zu ihnen. ADR 0227.
 */
export async function fruehereVertraege(angemeldet: Angemeldet): Promise<FruehererVertrag[] | Fehler> {
  const koepfe = await angemeldet.client.from('beleg')
    .select('id, objekt_id, geltende_art, frueherer_vertrag_selbst_am')
    .is('teil_von', null).eq('frueherer_vertrag', true);
  if (koepfe.error) return fehler('serverfehler', `Frühere Verträge nachschlagen: ${koepfe.error.message}`);
  const zeilen = koepfe.data as unknown as {
    id: string; objekt_id: string | null; geltende_art: string | null; frueherer_vertrag_selbst_am: string | null;
  }[];

  const lesungen = await juengsteLesungen(angemeldet, zeilen.map((z) => z.id));
  if (!(lesungen instanceof Map)) return lesungen;

  // Jeder Kopf mit der Kennzeichnung, gleich welcher Art er heute ist: nur ein
  // Mietvertrag bekommt sie (ADR 0213), und im Archiv soll keiner fehlen.
  return zeilen.map((z) => {
    const l = lesungen.get(z.id);
    return fruehererVertragAusLesung(z, l?.vorschlag ?? null, l?.roh ?? {});
  });
}

/**
 * Welche Schreiben schon zu einer geltenden Anpassung geworden sind, und zu
 * welchem Mietverhaeltnis.
 */
export async function angewendeteSchreiben(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
): Promise<Map<string, string> | Fehler> {
  const raus = new Map<string, string>();
  if (koepfe.length === 0) return raus;
  const zeilen = await angemeldet.client.from('mietanpassung')
    .select('beleg_id, mietverhaeltnis_id')
    .in('beleg_id', [...koepfe]).eq('ausgang', 'gilt');
  if (zeilen.error) return fehler('serverfehler', `Anpassungen nachschlagen: ${zeilen.error.message}`);
  for (const z of zeilen.data as unknown as { beleg_id: string; mietverhaeltnis_id: string }[]) {
    raus.set(z.beleg_id, z.mietverhaeltnis_id);
  }
  return raus;
}

/** Was aus den Briefen geworden ist. ADR 0392. */
export type Briefstand = {
  ok: true;
  /** Je `schreibenId` das Mietverhaeltnis der geltenden Anpassung, die aus dem Brief stammt. */
  angewendet: Map<string, string>;
  /**
   * Die Dateien (Kopf), aus denen eine geltende Anpassung keinem Brief
   * zuzuordnen ist: eine Zeile ohne `brief` von vor Migration 0135, deren
   * Datum mehrdeutig ist. Ihre Briefe bleiben offen, mit Hinweis, und lassen
   * sich nicht anwenden -- sonst entstuende dieselbe Stufe womoeglich zweimal.
   */
  unklar: Set<string>;
};

/** Eine geltende Anpassung, so viel wie die Zuordnung zu ihrem Brief braucht. */
export type Briefzeile = { beleg_id: string; mietverhaeltnis_id: string; schreiben_datum: string | null; brief: string | null };

/**
 * Ordnet die geltenden Anpassungen ihren Briefen zu. Rein. ADR 0392,
 * Migration 0135.
 *
 * - Traegt die Datei einen Brief, gehoert jede Anpassung aus ihr zu ihm.
 * - Sonst ueber `brief`, die Kennung, die beim Anlegen geschrieben wurde.
 * - Eine Zeile ohne Kennung, von vor 0135, nur, wenn ihr Datum genau einen
 *   Brief der Datei trifft. Sonst, und bei einer Kennung, die keinen Brief
 *   mehr trifft (neu gelesen), faellt nie etwas auf den ersten Brief zurueck:
 *   die Datei ist `unklar`.
 */
export function ordneAnpassungenZu(briefe: readonly GelesenesSchreiben[], zeilen: readonly Briefzeile[]): Briefstand {
  const angewendet = new Map<string, string>();
  const unklar = new Set<string>();
  for (const z of zeilen) {
    const derDatei = briefe.filter((b) => b.beleg_id === z.beleg_id);
    if (derDatei.length === 0) continue;
    let brief: GelesenesSchreiben | null = null;
    if (derDatei.length === 1) brief = derDatei[0];
    else if (z.brief !== null) brief = derDatei.find((b) => b.brief === z.brief) ?? null;
    else {
      const amDatum = derDatei.filter((b) => z.schreiben_datum !== null && b.geprueft.schreibenDatum === z.schreiben_datum);
      brief = amDatum.length === 1 ? amDatum[0] : null;
    }
    if (brief === null) unklar.add(z.beleg_id);
    else angewendet.set(schreibenId(brief), z.mietverhaeltnis_id);
  }
  return { ok: true, angewendet, unklar };
}

/** Holt die geltenden Anpassungen der Dateien dieser Briefe und ordnet sie zu (`ordneAnpassungenZu`). */
export async function angewendeteBriefe(
  angemeldet: Angemeldet,
  briefe: readonly GelesenesSchreiben[],
): Promise<Briefstand | Fehler> {
  const koepfe = [...new Set(briefe.map((b) => b.beleg_id))];
  if (koepfe.length === 0) return { ok: true, angewendet: new Map(), unklar: new Set() };
  const zeilen = await angemeldet.client.from('mietanpassung')
    .select('beleg_id, mietverhaeltnis_id, schreiben_datum, brief')
    .in('beleg_id', koepfe).eq('ausgang', 'gilt');
  if (zeilen.error) return fehler('serverfehler', `Anpassungen nachschlagen: ${zeilen.error.message}`);
  return ordneAnpassungenZu(briefe, zeilen.data as unknown as Briefzeile[]);
}

/**
 * Welche Dateien erledigt sind (ADR 0392): jeder ihrer Briefe hat eine
 * Mietanpassung -- schon vorher, oder jetzt aus `jetzt` --, ist ohne
 * Mietanpassung erledigt (`erledigt`, vorher oder jetzt in `ohne`), oder hat
 * nach `ohneWirkung` keine Wirkung (die Archivregel aus ADR 0227). Nur sie
 * werden als geprueft vermerkt; eine Datei mit einem offenen Brief bleibt
 * offen, und der Brief erscheint wieder. Rein.
 */
export function erledigteDateien(
  briefe: readonly GelesenesSchreiben[],
  jetzt: readonly Pick<GelesenesSchreiben, 'beleg_id' | 'schreiben_id'>[],
  ohne: readonly string[],
  angewendet: ReadonlyMap<string, string>,
  ohneWirkung: (b: GelesenesSchreiben) => boolean = () => false,
): string[] {
  const erledigt = new Set([...jetzt.map(schreibenId), ...ohne, ...angewendet.keys()]);
  const dateien = [...new Set([...jetzt.map((p) => p.beleg_id),
    ...briefe.filter((b) => ohne.includes(schreibenId(b))).map((b) => b.beleg_id)])];
  return dateien.filter((datei) => briefe.filter((b) => b.beleg_id === datei)
    .every((b) => erledigt.has(schreibenId(b)) || b.erledigt !== undefined || ohneWirkung(b)));
}

/**
 * Merkt Briefe als ohne Mietanpassung erledigt, am Kopf ihrer Datei in
 * `beleg.hinweis_antworten` (ADR 0392), und gibt den Rueckweg zurueck. Laesst
 * sich ein Kopf nicht schreiben, bleibt sein Brief offen und erscheint
 * wieder; das ist der vorsichtige Ausgang, und der Aufrufer scheitert daran
 * nicht.
 */
export async function merkeBriefe(
  angemeldet: Angemeldet,
  briefe: readonly { beleg_id: string; schreiben_id: string; wie: Brieferledigung }[],
): Promise<() => Promise<void>> {
  // Bedingt geschrieben (ADR 0419), auf die Spalte, wie sie jetzt steht. Der
  // Rueckweg nimmt nur die eigenen Eintraege zurueck, mit dem, was vorher
  // unter ihrem Schluessel stand: eine Antwort, die inzwischen dazukam, bleibt.
  const vorher = new Map<string, Map<string, Hinweisantworten[string] | undefined>>();
  const am = new Date().toISOString();
  for (const kopf of [...new Set(briefe.map((a) => a.beleg_id))]) {
    const eigene = briefe.filter((x) => x.beleg_id === kopf);
    let alt = new Map<string, Hinweisantworten[string] | undefined>();
    const gesetzt = await schreibeAntworten(angemeldet, kopf, (spalte) => {
      const antworten = liesAntworten(spalte);
      alt = new Map(eigene.map((a) => [erledigtschluessel(a.schreiben_id), antworten[erledigtschluessel(a.schreiben_id)]]));
      for (const a of eigene) antworten[erledigtschluessel(a.schreiben_id)] = { antwort: a.wie, am };
      return { spalte: antworten };
    });
    if (!gesetzt.ok || !gesetzt.gefunden) {
      console.error(`Erledigte Briefe merken, Kopf ${kopf}: ${gesetzt.ok ? 'nicht gefunden' : gesetzt.meldung}`);
      continue;
    }
    vorher.set(kopf, alt);
  }
  return async () => {
    for (const [kopf, alt] of vorher) {
      const zurueck = await schreibeAntworten(angemeldet, kopf, (spalte) => {
        const antworten = liesAntworten(spalte);
        for (const [schluessel, war] of alt) {
          if (war === undefined) delete antworten[schluessel];
          else antworten[schluessel] = war;
        }
        return { spalte: antworten };
      });
      if (!zurueck.ok) console.error(`Erledigte Briefe zurücknehmen, Kopf ${kopf}: ${zurueck.meldung}`);
    }
  };
}

/**
 * Aus welchen Schreiben ueberhaupt eine Anpassung entstanden ist, gleich mit
 * welchem Ausgang -- auch eine, die spaeter zurueckgenommen oder ersetzt
 * wurde. Ein solches Schreiben steht nicht als "von Ihnen archiviert" im
 * Archiv und laesst sich nicht zurueckholen: eine Stufe ist daraus geworden
 * (ADR 0227, Punkte 3 und 10).
 */
export async function schreibenMitAnpassung(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
): Promise<Set<string> | Fehler> {
  if (koepfe.length === 0) return new Set();
  const zeilen = await angemeldet.client.from('mietanpassung').select('beleg_id').in('beleg_id', [...koepfe]);
  if (zeilen.error) return fehler('serverfehler', `Anpassungen nachschlagen: ${zeilen.error.message}`);
  return new Set((zeilen.data as unknown as { beleg_id: string | null }[]).map((z) => String(z.beleg_id)));
}

/** Die neuen Betraege laut Blatt, aus der Gegenrechnung. */
export function neueBetraege(g: GepruefteMietanpassung): Betraege {
  return {
    kaltmiete_cent: g.kaltmieteNeuCent,
    vorauszahlung_betriebskosten_cent: g.vorauszahlungBetriebskostenNeuCent,
    vorauszahlung_heizkosten_cent: g.vorauszahlungHeizkostenNeuCent,
  };
}

/** Die bisherigen Betraege laut Blatt, aus der Gegenrechnung. */
export function alteBetraege(g: GepruefteMietanpassung): Betraege {
  return {
    kaltmiete_cent: g.kaltmieteAltCent,
    vorauszahlung_betriebskosten_cent: g.vorauszahlungBetriebskostenAltCent,
    vorauszahlung_heizkosten_cent: g.vorauszahlungHeizkostenAltCent,
  };
}

/**
 * Der Anlass, mit dem die Anpassung eingetragen wird. Eine reine Bestaetigung
 * aendert nichts aus einem Anlass; sie steht als `sonstiges` da und fragt
 * nicht nach einer Zustimmung (ADR 0226). Ein Schreiben ohne erkennbaren
 * Anlass bleibt, wie bisher, `sonstiges` mit offener Frage.
 *
 * `mitVertrag`: die Erhoehung wird mit ihrem Vertrag bestaetigt. Gilt sie vor
 * heute, fragt sie nicht (`zustimmungMitVertrag`); auf der Belegseite fragt
 * sie wie bisher.
 */
export function anlassUndZustimmung(
  g: GepruefteMietanpassung,
  mitVertrag: { giltAb: string | null; heute: string } | null = null,
): { anlass: Anlass; zustimmung: Zustimmungsstand } {
  if (g.nurBestaetigung === true) return { anlass: 'sonstiges', zustimmung: 'nicht_noetig' };
  return {
    anlass: g.anlass ?? 'sonstiges',
    zustimmung: mitVertrag === null
      ? zustimmungsstand(g.anlass)
      : zustimmungMitVertrag(g.anlass, mitVertrag.giltAb, mitVertrag.heute),
  };
}

/**
 * Ob ein Betrag in Euro fehlt: aus dem Schreiben ist keiner gelesen, oder
 * einer stand in Mark und bleibt deshalb leer -- eine Mark ist nie ein Euro
 * (ADR 0219). Dann fragt die Oberflaeche den Betrag ab. Rein. ADR 0226,
 * zweite Durchsicht vom 2026-09-30: bis dahin stand derselbe Fall unter
 * `aendert_nichts`, und die Anweisung an die Oberflaeche hiess dort "ohne
 * Stufe erledigen" statt "anwenden".
 */
export function betragFehlt(g: GepruefteMietanpassung): boolean {
  return g.inMark === true || ohneBetrag(neueBetraege(g));
}

/**
 * Ob ein Schreiben an einem Mietverhaeltnis nichts aendert (`aendert_nichts`
 * auf der Belegseite): eine reine Bestaetigung mit gelesenen Betraegen, von
 * denen jeder dem gleicht, was dort am Stichtag schon gilt. `bestand` ist
 * dieser Stand; null, wenn kein Tag bekannt ist -- dann ist nichts zu sagen.
 * Nie fuer ein Schreiben, dem ein Betrag in Euro fehlt (`betragFehlt`): es
 * aendert etwas, es ist nur nicht zu lesen, wie viel. Rein. ADR 0226, zweite
 * Durchsicht vom 2026-09-30.
 */
export function aendertNichts(g: GepruefteMietanpassung, bestand: Betraege | null): boolean {
  return g.nurBestaetigung === true && !betragFehlt(g) && bestand !== null
    && ohneBetrag(abweichendeBetraege(neueBetraege(g), bestand));
}

/**
 * Ob ein Schreiben ueberhaupt vorbelegt werden darf, gleich wo. ADR 0226,
 * Punkt 2. Rein, fuer den Vertrag und die Belegseite dieselbe Regel.
 *
 * Nie vorbelegt wird ein Schreiben aus einer Datei, in der ein zweites
 * beginnt, solange die Briefe nicht einzeln gelesen sind -- die Betraege
 * koennen aus beiden stammen. Sind sie es (`briefe_getrennt`), gibt der
 * Aufrufer `false` (ADR 0392, Punkt 4). Nie vorbelegt wird eines in Mark -- eine
 * Mark ist nie ein Euro, und was dort in Euro dasteht, traegt der Vermieter
 * selbst --, und eines ohne jeden neuen Betrag (`betragFehlt`). Ohne Stichtag
 * belegt `ordneSchreibenZu` nirgends vor. Ob es am Ziel etwas aendert, haelt
 * der Aufrufer gegen dessen Stand.
 */
export function vorbelegbar(g: GepruefteMietanpassung, zweitesSchreiben: boolean): boolean {
  return !zweitesSchreiben && !betragFehlt(g);
}

/** Die Befunde, die der Vorschlag zum Schreiben weitergibt: die Mark und das zweite Schreiben. */
export function befundeZumSchreiben(g: GepruefteMietanpassung, zweites: ZweitesSchreiben | null): Befund[] {
  const raus = g.befunde.filter((b) => b.art === 'anpassung_waehrung_dm');
  if (zweites) raus.push(hinweisAufZweitesSchreiben(zweites, 'mietanpassung'));
  return raus;
}


// --- Wo jede Angabe steht, und ob sie klar gelesen ist (Issue #1177) ----------
//
// Der Fragebogen liest zu jeder Angabe eines Schreibens ihren woertlichen
// Ausschnitt (`*_fundstelle`), und die Verankerung findet ihn im Text der
// Seiten. Bis zum 2026-10-16 ging beides unterwegs verloren: der Vorschlag
// trug nur die Werte, und die Belegseite konnte klar und unklar nicht
// unterscheiden. Seither je Angabe dieselbe Messung wie beim Mietvertrag
// (`Vertragsfeld`): Wert, Sicherheit, Verankerung und Fundstelle, dazu der
// Zustand nach `lib/lesezustand.ts` und die Befunde der Gegenrechnung an ihr.
// ADR 0306, Punkt 1, 2 und 5. Ob das ganze Schreiben klar ist (Punkt 3), ist
// nicht festgelegt (ADR 0306, Offene Punkte vom 2026-10-06) und steht hier
// nicht.

/**
 * Eine Angabe des Schreibens, gemessen wie ein Feld des Vertragsvorschlags.
 *
 * `wert` in der Form des Vorschlags: Betraege in Cent, Tage als JJJJ-MM-TT,
 * alles andere als Text, wie gelesen. `sicherheit`, `verankert` und
 * `fundstelle` wie an `Vertragsfeld`: die kleinste Wortsicherheit des
 * Ausschnitts, ob er im Text wiedergefunden wurde, und Seite und Kasten mit
 * der Sicherheit der Zeile. `zustand` nach `zustandDerAngabe`, `befunde` die
 * der Gegenrechnung an dieser Angabe (gleich welchen Gewichts), und `klar`
 * beides zusammen (`klarOhneBefund`): wahr heisst fertige Zeile mit Haken und
 * Stift, falsch heisst „prüfen“.
 *
 * Klar verlangt keine Fundstelle, wie beim Vertrag (`zustandAusMessung`): ein
 * verankerter Ausschnitt mit sicheren Woertern ist klar, auch wenn kein Block
 * der Seite ihn traegt und es deshalb keinen Rahmen gibt. Mit Fundstelle
 * zaehlt zusaetzlich die Sicherheit ihrer Zeile.
 */
export type Anpassungsfeld = {
  wert: string | number | null;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
  zustand: Lesezustand;
  befunde: Befund[];
  klar: boolean;
};

/**
 * Um wieviel die Kaltmiete steigt, gerechnet vom System aus der alten und der
 * neuen Kaltmiete, wo das Schreiben keinen Erhoehungsbetrag nennt, der im
 * Text steht. ADR 0437: das Modell hatte die Erhoehung in acht von acht
 * Faellen ohne Stelle selbst gerechnet; jetzt rechnet sie der Server, und die
 * Anzeige sagt, dass sie gerechnet ist. Null ohne beide Kaltmieten, ohne
 * Anstieg, oder wenn ein Erhoehungsbetrag dasteht. Rein.
 */
export function erhoehungGerechnet(g: Pick<GepruefteMietanpassung, 'erhoehungCent' | 'kaltmieteDifferenzCent'>): number | null {
  if ((g.erhoehungCent ?? null) !== null) return null;
  const differenz = g.kaltmieteDifferenzCent;
  return differenz !== null && differenz > 0 ? differenz : null;
}

/**
 * Die Angaben eines Schreibens, deren Wert ein Betrag ist: Schluessel der
 * Verankerung und der Wert aus der Gegenrechnung.
 */
const BETRAGSANGABEN: readonly [string, keyof GepruefteMietanpassung][] = [
  ['kaltmiete_alt', 'kaltmieteAltCent'],
  ['kaltmiete_neu', 'kaltmieteNeuCent'],
  ['vorauszahlung_betriebskosten_alt', 'vorauszahlungBetriebskostenAltCent'],
  ['vorauszahlung_betriebskosten_neu', 'vorauszahlungBetriebskostenNeuCent'],
  ['vorauszahlung_heizkosten_alt', 'vorauszahlungHeizkostenAltCent'],
  ['vorauszahlung_heizkosten_neu', 'vorauszahlungHeizkostenNeuCent'],
  ['gesamtmiete_alt', 'gesamtmieteAltCent'],
  ['gesamtmiete_neu', 'gesamtmieteNeuCent'],
  ['erhoehung_betrag', 'erhoehungCent'],
];

/** Die Angaben, deren Wert Text vom Blatt ist, wie gelesen. */
const TEXTANGABEN = [
  'vermieter', 'objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort', 'einheit_lage',
] as const;

/**
 * Jede Angabe eines Schreibens mit ihrer Messung. Rein, damit ein Test sie
 * ohne Seiten und Datenbank durchspielen kann.
 *
 * Die Schluessel sind die der Verankerung und der Befunde (`FELDTABELLEN` in
 * lib/beleg/verankerung.ts), nicht die des Vorschlags: `kaltmiete_neu` traegt
 * `neu.kaltmiete_cent`, `kaltmiete_alt` traegt `alt_laut_blatt.kaltmiete_cent`,
 * `erhoehung_betrag` traegt `erhoehung_cent`, `gilt_ab` und `schreiben_datum`
 * die gleichnamigen. Dazu `zustimmung_datum`, die Anschrift, `vermieter`,
 * `einheit_lage` und je Empfaenger `mieter.<n>` (Wert: der Nachname).
 *
 * Zwei Angaben stehen an der Stelle einer anderen, weil ihr Wert von dort
 * kommt:
 * - `gilt_ab` einer reinen Bestaetigung ohne eigenen Stichtag ist das Datum
 *   des Schreibens (`stichtagAusSchreiben`, ADR 0226) und wird an
 *   `schreiben_datum` gemessen.
 * - Eine Kaltmiete, die als Gesamtmiete „zuzueglich Nebenkosten“ gelesen ist
 *   (Gegenrechnung, Punkt 5), wird an der Gesamtmiete gemessen; die
 *   Gesamtmiete dieser Seite steht dann nicht da.
 *
 * Zwei Befunde stehen an mehr als einer Angabe:
 * - Die Befunde an der Gesamtmiete einer Seite, darunter die Summenprobe
 *   (`anpassung_gesamtmiete`), stehen auch an der Kaltmiete derselben Seite,
 *   nicht an den Vorauszahlungen. So haelt es der Pruefbildschirm des
 *   Vertrags (`befundfelder: ["kaltmiete", "gesamtmiete"]` an der Zeile
 *   Kaltmiete): dieselbe Marke an derselben Stelle auf jedem Dokument
 *   (ADR 0306, Begruendung).
 * - Beginnt in der Datei ein zweites Schreiben (`zweites`), koennen Betraege
 *   und Daten aus beiden stammen (ADR 0226). Der Hinweis steht dann an jeder
 *   Betrags- und Datumsangabe, und keine davon ist klar.
 */
export function anpassungsfelder(
  g: GepruefteMietanpassung,
  roh: Record<string, unknown>,
  verankerung: Readonly<Record<string, Verankerung>>,
  stellen: Readonly<Record<string, Fundstelle>>,
  stichtag: { tag: string | null; ausSchreiben: boolean },
  zweites: Befund | null = null,
): Record<string, Anpassungsfeld> {
  const gelesen = (schluessel: string): boolean => textOderNull(roh[schluessel]) !== null;
  const miss = (
    wert: string | number | null, an: string, gelesenOhneWert: boolean, befundAn: readonly string[], ausBeiden = false,
  ): Anpassungsfeld => {
    const anker = verankerung[an];
    const gemessen = {
      wert,
      sicherheit: anker?.minimum ?? null,
      verankert: anker?.gefunden ?? false,
      fundstelle: stellen[an] ?? null,
    };
    const zustand = zustandDerAngabe(gemessen, gelesenOhneWert);
    const befunde = [
      ...g.befunde.filter((b) => befundAn.includes(b.feld)),
      ...(ausBeiden && zweites !== null ? [zweites] : []),
    ];
    return { ...gemessen, zustand, befunde, klar: klarOhneBefund(zustand, befunde) };
  };

  const felder: Record<string, Anpassungsfeld> = {};
  felder.schreiben_datum = miss(g.schreibenDatum, 'schreiben_datum', gelesen('schreiben_datum'), ['schreiben_datum'], true);
  felder.gilt_ab = stichtag.ausSchreiben
    ? miss(stichtag.tag, 'schreiben_datum', false, ['gilt_ab'], true)
    : miss(stichtag.tag, 'gilt_ab', gelesen('gilt_ab'), ['gilt_ab'], true);
  felder.zustimmung_datum = miss(g.zustimmungDatum, 'zustimmung_datum', gelesen('zustimmung_datum'), ['zustimmung_datum'], true);

  // „zuzueglich Nebenkosten“ hinter der Gesamtmiete: sie ist die Kaltmiete.
  const zuschlag = (seite: 'alt' | 'neu'): boolean => gelesen(`gesamtmiete_${seite}`)
    && mitZuschlagDerNebenkosten(textOderNull(roh[`gesamtmiete_${seite}`]), textOderNull(roh[`gesamtmiete_${seite}_fundstelle`]));
  for (const [schluessel, aus] of BETRAGSANGABEN) {
    const wert = (g[aus] as number | null | undefined) ?? null;
    const seite = schluessel.endsWith('_alt') ? 'alt' : 'neu';
    if (schluessel.startsWith('gesamtmiete_') && zuschlag(seite)) continue;
    const kalt = schluessel.startsWith('kaltmiete_');
    const befundAn = kalt ? [schluessel, `gesamtmiete_${seite}`] : [schluessel];
    const ausGesamt = kalt && !gelesen(schluessel) && wert !== null && zuschlag(seite);
    felder[schluessel] = ausGesamt
      ? miss(wert, `gesamtmiete_${seite}`, false, befundAn, true)
      : miss(wert, schluessel, gelesen(schluessel), befundAn, true);
  }

  for (const schluessel of TEXTANGABEN) {
    felder[schluessel] = miss(textOderNull(roh[schluessel]), schluessel, false, [schluessel]);
  }
  const mieter = Array.isArray(roh.mieter) ? (roh.mieter as Record<string, unknown>[]) : [];
  mieter.forEach((m, i) => {
    felder[`mieter.${i + 1}`] = miss(textOderNull(m?.nachname), `mieter.${i + 1}`, false, [`mieter.${i + 1}`]);
  });
  return felder;
}

/**
 * Was die Seiten eines Schreibens hergeben: ob in seiner Datei ein zweites
 * beginnt, und jede Angabe mit ihrer Messung (`anpassungsfelder`). Die Seiten
 * werden dafuer einmal geholt.
 *
 * Beginnt ein zweites Schreiben, koennen die Betraege aus beiden stammen --
 * am 2026-09-29 der Stichtag von 2019 mit den Betriebskosten von 2025 --,
 * und vorbelegt wird nichts (ADR 0226). Bis zum 2026-10-16 stand das allein
 * in `zweitesSchreibenIn`.
 *
 * Die Verankerung ist die beim Lesen abgelegte (`GelesenesSchreiben.verankerung`,
 * mit der Lesung geholt); nur wo sie einen Schluessel nicht kennt, wird sie
 * aus denselben Seiten nachgeholt, wie beim Vertragsvorschlag. Die Rahmen entstehen bei jedem Aufruf frisch
 * (`findeFundstellen`). Sind Seiten oder Lesung nicht zu holen, gibt es eben
 * keinen Rahmen und keine Sicherheit: dann ist keine Angabe klar, und der
 * Vorschlag scheitert daran nicht.
 */
export async function messeSchreiben(
  angemeldet: Angemeldet,
  schreiben: GelesenesSchreiben,
): Promise<{ zweites: ZweitesSchreiben | null; felder: Record<string, Anpassungsfeld> }> {
  const aufbau = await dokumentaufbau(angemeldet.client, schreiben.beleg_id);
  const seiten = aufbau?.seiten ?? [];
  // Sind die Briefe der Datei einzeln gelesen, stammen die Betraege dieses
  // Schreibens aus einem Brief, und der Hinweis entfaellt -- ausser der Text
  // nennt mehr Briefe, als gelesen sind: dann bleibt er, am ersten Brief, der
  // nicht gelesen ist (ADR 0392, Durchsicht vom 2026-10-16).
  const anfaenge = aufbau === null ? [] : schreibenAnfaenge(seiten.map((s) => ({
    nummer: s.nummer, datei: s.beleg_id, text: s.inhalt.markdown ?? '',
  })));
  const zweites = ungelesenesSchreiben(anfaenge, schreiben);
  const abgelegt = schreiben.verankerung ?? {};
  const mitText = seiten.some((s) => (s.inhalt.markdown ?? '') !== '');
  const verankerung = mitText
    ? { ...verankereGelesenes('mietanpassung', schreiben.roh, seiten.map((s) => s.inhalt)), ...abgelegt }
    : abgelegt;
  const stellen = findeFundstellen('mietanpassung', schreiben.roh, seiten);
  return {
    zweites,
    felder: anpassungsfelder(schreiben.geprueft, schreiben.roh, verankerung, stellen, {
      tag: schreiben.stichtag, ausSchreiben: schreiben.stichtag_aus_schreiben,
    }, zweites === null ? null : hinweisAufZweitesSchreiben(zweites, 'mietanpassung')),
  };
}


/**
 * Der Hinweis auf ein Schreiben in der Datei, das nicht gelesen ist, oder
 * null. Rein. ADR 0392, Durchsicht vom 2026-10-16.
 *
 * `anfaenge` sind die Seiten, auf denen der Text ein weiteres Schreiben
 * beginnen laesst (`schreibenAnfaenge`). Sind die Briefe der Datei nicht
 * einzeln gelesen, gilt einer als gelesen, und der Hinweis kommt beim ersten
 * weiteren, wie bisher. Sind sie es, bleibt er nur, wo der Text mehr Briefe
 * nennt als gelesen: am ersten, der fehlt.
 */
export function ungelesenesSchreiben(
  anfaenge: readonly ZweitesSchreiben[],
  s: Pick<GelesenesSchreiben, 'briefe_getrennt' | 'briefe_in_datei'>,
): ZweitesSchreiben | null {
  const gelesen = s.briefe_getrennt === true ? s.briefe_in_datei ?? 1 : 1;
  return anfaenge.length + 1 > gelesen ? anfaenge[gelesen - 1] ?? null : null;
}

// --- Die Belegseite -----------------------------------------------------------

/**
 * Das Schreiben, seine Kennungen und seine Zuordnung, fuer Vorschlag und
 * Anwenden. `handwahl` sind die Mietverhaeltnisse, aus denen der Vermieter von
 * Hand waehlen darf, weil keines gefunden wurde (ADR 0227); sonst null.
 */
type Belegvorschlag = {
  ok: true;
  vorschlag: Anpassungsvorschlag;
  /** Der Brief, um den es geht: der erste offene der Datei (ADR 0392). */
  schreiben: GelesenesSchreiben;
  /** Alle Briefe der Datei und was aus ihnen geworden ist. */
  briefe: GelesenesSchreiben[];
  stand: Briefstand;
  kandidaten: Map<string, Bestandsziel>;
  handwahl: Map<string, Bestandsziel> | null;
};

/**
 * Das gelesene Schreiben zu einem Beleg, und das Objekt, das an ihm steht --
 * mit den Absagen, wenn der Beleg keines ist. Fuer den Vorschlag und fuer das
 * Archivieren ohne Mietverhaeltnis (ADR 0227).
 */
async function schreibenZumBeleg(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ ok: true; schreiben: GelesenesSchreiben; briefe: GelesenesSchreiben[]; stand: Briefstand; objektId: string | null } | Fehler> {
  const { client } = angemeldet;

  const zeile = await client.from('beleg')
    .select('id, teil_von, geltende_art, objekt_id').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const b = zeile.data as unknown as Record<string, unknown>;
  // Die geltende Art: bestaetigt vor gelesen (ADR 0234).
  const art = (b.geltende_art as string | null) ?? null;
  if (art !== 'mietanpassung') {
    return fehler(
      'falsche_art',
      art === null
        ? 'Dieses Dokument ist noch nicht gelesen. Daraus entsteht noch kein Vorschlag.'
        : 'Dieses Dokument ist kein Schreiben zur Mietanpassung. Ein Vorschlag für die Miete '
          + 'entsteht nur aus einem solchen Schreiben.',
    );
  }

  const kopfId = (b.teil_von as string | null) ?? belegId;
  // Je Brief (ADR 0392): die Belegseite nimmt den ersten offenen Brief der
  // Datei; ist er erledigt, den naechsten. Sind alle erledigt, den ersten,
  // und das Anwenden sagt, was mit ihm ist.
  const briefe = await ladeSchreiben(angemeldet, [kopfId], true);
  if (!Array.isArray(briefe)) return briefe;
  if (briefe.length === 0) {
    return absage('nicht_lesbar', 'noch_nicht_gelesen', {});
  }
  const stand = await angewendeteBriefe(angemeldet, briefe);
  if (!stand.ok) return stand;
  const schreiben = briefe.find((x) => !stand.angewendet.has(schreibenId(x)) && x.erledigt === undefined) ?? briefe[0];
  return { ok: true, schreiben, briefe, stand, objektId: (b.objekt_id as string | null) ?? schreiben.objekt_id };
}

/**
 * Die Grenze „vor dem Abrechnungsjahr“ eines Hauses (`grenzeDerSchreiben`,
 * ADR 0392, Punkt 6): sein Abrechnungsjahr (ADR 0335) und die abgerechneten
 * Zeitraeume -- eigener Abrechnungen und solcher in der Anwendung, die
 * geprueft, versendet oder ersetzt sind. Ohne Haus das
 * Kalenderjahr. Laesst sich nichts lesen, gilt der zuletzt abgeschlossene
 * Zeitraum: die Frage nach dem Tag kommt dann eher einmal zu oft.
 */
export async function grenzeFuerHaus(
  angemeldet: Angemeldet,
  objekte: readonly Pick<Objekt, 'id' | 'wirtschaftsjahr_beginn_monat' | 'wirtschaftsjahr_beginn_tag'>[],
  objektId: string | null,
  tag: string,
): Promise<string> {
  const haus = objektId === null ? null : objekte.find((o) => o.id === objektId) ?? null;
  if (haus === null) return grenzeDerSchreiben(tag, null);
  const beginn = { monat: Number(haus.wirtschaftsjahr_beginn_monat), tag: Number(haus.wirtschaftsjahr_beginn_tag) };
  const [eigene, erzeugt] = await Promise.all([
    angemeldet.client.from('eigene_abrechnung').select('zeitraum_von, zeitraum_bis').eq('objekt_id', haus.id),
    angemeldet.client.from('abrechnung').select('zeitraum_von, zeitraum_bis').eq('objekt_id', haus.id)
      .in('status', ['geprueft', 'versendet', 'ersetzt']),
  ]);
  const zeitraeume = (r: { error: unknown; data: unknown }): { von: string; bis: string }[] => {
    if (r.error) {
      console.error(`Abgerechnete Zeitraeume lesen: ${String((r.error as { message?: string }).message ?? r.error)}`);
      return [];
    }
    return ((r.data as { zeitraum_von: string | null; zeitraum_bis: string | null }[] | null) ?? [])
      .filter((z) => typeof z.zeitraum_von === 'string' && typeof z.zeitraum_bis === 'string')
      .map((z) => ({ von: z.zeitraum_von as string, bis: z.zeitraum_bis as string }));
  };
  return grenzeDerSchreiben(tag, beginn, [...zeitraeume(eigene), ...zeitraeume(erzeugt)]);
}

/** Der Satz zu einer Frage nach dem Stichtag, aus dem Katalog. ADR 0392. */
export function fragesatz(frage: Stichtagsfrage, schreibenDatum: string | null): string {
  const datum = schreibenDatum === null ? null : datumText(schreibenDatum);
  return frage === 'ab_wann' ? satzZu('ab_wann_frage', { datum }) : satzZu('seit_wann_frage', { datum });
}

async function belegvorschlag(angemeldet: Angemeldet, belegId: string): Promise<Belegvorschlag | Fehler> {
  const gefunden = await schreibenZumBeleg(angemeldet, belegId);
  if (!gefunden.ok) return gefunden;
  const { schreiben, objektId, briefe, stand } = gefunden;
  // Ein Schreiben ohne Stichtag -- eine Erhoehung, deren "gilt ab" nicht
  // gelesen ist, oder eine Bestaetigung aus einer Lesung von vor ADR 0226 --
  // bekommt seinen Vorschlag trotzdem, ohne Vorauswahl: den Stichtag gibt der
  // Vermieter beim Anwenden an, oder er erledigt es ohne Stufe. Bis zur zweiten
  // Durchsicht vom 2026-09-30 endete es hier, und das Schreiben blieb fuer
  // immer im Eingang. Verglichen wird dann mit dem Stand am Datum des
  // Schreibens.
  const { geprueft } = schreiben;
  const gelesenerStichtag = schreiben.stichtag;
  const bezugstag = gelesenerStichtag ?? geprueft.schreibenDatum ?? null;

  // Seit ADR 0226 liegt ein Schreiben nicht mehr fest, nur weil es noch kein
  // Objekt hat: die Anschrift ist eines der drei Zeichen, und gesucht wird in
  // jedem Objekt. Hat es eines, bleibt es bei dessen Mietverhaeltnissen --
  // dann hat der Vermieter schon zugeordnet (#469).
  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return baeume;
  const imBestand = zieleAusBestand(baeume.objekte).filter((z) => objektId === null || z.objekt_id === objektId);
  if (imBestand.length === 0) {
    return fehler(
      'zustand_unmoeglich',
      objektId === null
        ? 'Es gibt noch kein Mietverhältnis, dessen Miete sich ändern könnte.'
        : 'Zu diesem Objekt gibt es noch kein Mietverhältnis, dessen Miete sich ändern könnte.',
    );
  }

  // Ob das Schreiben genau ein Ziel trifft, zaehlt auch unter den Vertraegen,
  // die noch nicht uebernommen sind. Lassen sie sich nicht lesen, wird nichts
  // vorausgewaehlt: im Zweifel keine Vorauswahl.
  const offen = await offeneVertraege(angemeldet);
  const zuordnung = ordneSchreibenZu(schreiben.zeichen, [...imBestand, ...(Array.isArray(offen) ? offen : [])]);
  const jeId = new Map(imBestand.map((z) => [z.id, z]));

  const kandidaten = new Map<string, Bestandsziel>();
  const liste: Anpassungskandidat[] = [];
  const alt = alteBetraege(geprueft);
  const neu = neueBetraege(geprueft);
  const fehlt = betragFehlt(geprueft);
  const unbekannt: Betraege = { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
  const mitKandidat = (ziel: Bestandsziel, zeichen: Zeichen, grund: Anpassungskandidat['grund']) => {
    const gespeichert = bezugstag === null ? unbekannt : bestandAm(ziel.mv, bezugstag);
    kandidaten.set(ziel.id, ziel);
    liste.push({
      mietverhaeltnis_id: ziel.id,
      einheit: ziel.einheit,
      nachname: ziel.nachname,
      grund,
      gespeichert,
      abweichung: {
        kaltmiete_cent: abweichungCent(alt.kaltmiete_cent, gespeichert.kaltmiete_cent),
        vorauszahlung_betriebskosten_cent: abweichungCent(
          alt.vorauszahlung_betriebskosten_cent, gespeichert.vorauszahlung_betriebskosten_cent,
        ),
        vorauszahlung_heizkosten_cent: abweichungCent(
          alt.vorauszahlung_heizkosten_cent, gespeichert.vorauszahlung_heizkosten_cent,
        ),
      },
      zeichen,
      satz: zeichensatz(zeichen),
      objekt_id: ziel.objekt_id,
      // Nur eine Bestaetigung mit gelesenen Betraegen, die dem Bestand
      // gleichen. Ein Schreiben ohne Betrag in Euro aendert sehr wohl etwas --
      // es ist nur nicht zu lesen, wie viel (`betrag_fehlt`). Zweite
      // Durchsicht vom 2026-09-30.
      aendert_nichts: aendertNichts(geprueft, bezugstag === null ? null : gespeichert),
    });
  };
  // Angeboten werden nur die Treffer: Mietverhaeltnisse, an deren Mieter das
  // Schreiben geht, genau oder -- an derselben Anschrift -- ungefaehr
  // (ADR 0226). Das einzige Mietverhaeltnis eines Hauses ohne Treffer, bis
  // dahin als Ausschluss genannt (ADR 0119), ist keiner mehr: Anschrift und
  // Datum allein machen ein fremdes Mietverhaeltnis nicht zum Kandidaten.
  // Entschieden von Lasse am 2026-09-29. Derselbe Familienname in einem
  // anderen Haus auch nicht (zweite Durchsicht vom 2026-09-30).
  for (const t of zuordnung.treffer) {
    const ziel = jeId.get(t.id);
    if (ziel) mitKandidat(ziel, t.zeichen, grundAus(t.zeichen));
  }

  // Vorausgewaehlt nur, was auch beim Vertrag vorbelegt waere: das
  // eindeutige Ziel mit allen drei Zeichen -- ohne Stichtag gibt es keines --,
  // ein Schreiben, das vorbelegt werden darf, und nur, wenn es dort etwas
  // aendert. Eine Bestaetigung ohne Abweichung, ein Schreiben in Mark und
  // eines ohne Betrag stehen deshalb nicht als etwas Anzuwendendes da
  // (Durchsicht vom 2026-09-30).
  const { zweites, felder } = await messeSchreiben(angemeldet, schreiben);
  const vorbelegt = liste.find((k) => k.mietverhaeltnis_id === zuordnung.vorbelegt) ?? null;
  // Ohne lesbaren Stichtag kein geratenes Datum (ADR 0392, Punkt 7): die
  // Grenze ist die des Hauses, an dem das Schreiben steht, sonst die des
  // vorbelegten Mietverhaeltnisses.
  const grenze = await grenzeFuerHaus(angemeldet, baeume.objekte, objektId ?? vorbelegt?.objekt_id ?? null, heute());
  const st = stichtagNachGrenze(
    { stichtag: gelesenerStichtag, aus_schreiben: schreiben.stichtag_aus_schreiben, nurBestaetigung: geprueft.nurBestaetigung === true },
    grenze,
  );
  const stichtag = st.stichtag;
  // Traegt die Datei weitere Briefe, nimmt die Belegseite einen nach dem
  // anderen; die Datei gilt erst als geprueft, wenn jeder erledigt ist
  // (ADR 0392). Ist eine Anpassung der Datei keinem Brief zuzuordnen, wird
  // nichts vorausgewaehlt: sie koennte aus diesem stammen.
  const unklar = stand.unklar.has(schreiben.beleg_id);
  const weitereBriefe = briefe.filter((x) => schreibenId(x) !== schreibenId(schreiben)
    && !stand.angewendet.has(schreibenId(x)) && x.erledigt === undefined).length;
  const vorauswahl = vorbelegt !== null && stichtag !== null && Array.isArray(offen) && !unklar
    && vorbelegbar(geprueft, zweites !== null) && !vorbelegt.aendert_nichts
    ? vorbelegt.mietverhaeltnis_id : null;
  const { zustimmung } = anlassUndZustimmung(geprueft);

  // Schlaegt die Belegseite kein Mietverhaeltnis vor -- keines gefunden, oder
  // das Schreiben gilt nach dem Ende des gefundenen --, waehlt der Vermieter
  // eines aus dem Objekt, das die Einstufung dem Schreiben zuordnet, und nur
  // dann (ADR 0227). Lassen sich die offenen Vertraege nicht lesen, koennte
  // einer davon passen: dann keine Wahl.
  const alleZiele = zieleAusBestand(baeume.objekte);
  const handwahlId = Array.isArray(offen)
    ? handwahlObjekt({ objekt_id: objektId, zeichen: schreiben.zeichen }, alleZiele, offen, baeume.objekte)
    : null;
  const zurWahl = handwahlId === null ? [] : alleZiele.filter((z) => z.objekt_id === handwahlId);
  const handwahl = zurWahl.length === 0 ? null : new Map(zurWahl.map((z) => [z.id, z]));

  return {
    ok: true,
    schreiben,
    briefe,
    stand,
    kandidaten,
    handwahl,
    vorschlag: {
      ok: true,
      beleg_id: belegId,
      schreiben_id: schreibenId(schreiben),
      angewendet_unklar: unklar,
      anlass: geprueft.nurBestaetigung === true ? 'sonstiges' : geprueft.anlass,
      gilt_ab: stichtag,
      schreiben_datum: geprueft.schreibenDatum,
      neu,
      betrag_fehlt: fehlt,
      alt_laut_blatt: alt,
      zustimmung,
      kandidaten: liste,
      vorauswahl,
      befunde: befundeZumSchreiben(geprueft, zweites),
      felder,
      erhoehung_cent: geprueft.erhoehungCent ?? null,
      erhoehung_gerechnet_cent: erhoehungGerechnet(geprueft),
      nur_bestaetigung: geprueft.nurBestaetigung === true,
      stichtag_aus_schreiben: schreiben.stichtag_aus_schreiben && stichtag !== null,
      stichtag_satz: schreiben.stichtag_aus_schreiben && stichtag !== null ? STICHTAG_AUS_SCHREIBEN : null,
      frage: st.frage,
      frage_satz: st.frage === null ? null : fragesatz(st.frage, geprueft.schreibenDatum),
      spaetestens: st.spaetestens,
      ab_briefdatum: st.frage === 'seit_wann' && geprueft.schreibenDatum !== null,
      weitere_briefe: weitereBriefe,
      von_hand: handwahl === null || handwahlId === null ? null : {
        objekt_id: handwahlId,
        mietverhaeltnisse: zurWahl.map((z) => ({
          mietverhaeltnis_id: z.id,
          einheit: z.einheit,
          mieter: z.mieter.map((m) => vollerName(m)).filter((n) => n !== ''),
          beginn: z.beginn,
          ende: z.ende,
          gespeichert: bezugstag === null ? unbekannt : bestandAm(z.mv, bezugstag),
        })),
      },
      ohne_kandidat: liste.length > 0 ? null : grundOhneKandidat(
        { objekt_id: objektId, zeichen: schreiben.zeichen }, imBestand, Array.isArray(offen) ? offen : [],
        baeume.objekte, alleZiele,
      ),
    },
  };
}

/**
 * Liest das Blatt und schlaegt vor, zu welchem Mietverhaeltnis es gehoert.
 *
 * Entscheidet nichts: es kommt eine geordnete Liste zurueck, und `vorauswahl`
 * ist nur gesetzt, wenn Anschrift, Empfaenger und Datum bei genau einem Ziel
 * passen (ADR 0226). Auch ein Schreiben ohne Stichtag bekommt seinen
 * Vorschlag, mit `gilt_ab: null` und ohne Vorauswahl.
 */
export async function anpassungsvorschlag(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<Vorschlagsantwort> {
  const ergebnis = await belegvorschlag(angemeldet, belegId);
  return ergebnis.ok ? ergebnis.vorschlag : ergebnis;
}

/**
 * Die Betraege, die aus einem Schreiben in die Stufen gehen. Bei einer reinen
 * Bestaetigung nur die, die von dem abweichen, was am Stichtag gilt: sie
 * aendert sonst nichts, und eine Stufe mit demselben Betrag waere eine Stufe
 * ohne Aussage (ADR 0226).
 */
export function betraegeFuerStufe(neu: Betraege, nurBestaetigung: boolean, bisher: Betraege): Betraege {
  return nurBestaetigung ? abweichendeBetraege(neu, bisher) : neu;
}

/**
 * Was der Vermieter beim Anwenden auf der Belegseite mitschicken kann, alles
 * wahlweise. Seit der Durchsicht vom 2026-09-30, ADR 0226.
 *
 * Ein Betragsfeld, das dasteht, ersetzt den gelesenen Betrag; `null` heisst
 * dort: dieser Betrag bleibt, wie er ist. Fehlt das Feld, gilt der gelesene.
 */
export type Anwendungsangaben = {
  /**
   * JJJJ-MM-TT. Ersetzt das "gilt ab" des Schreibens -- bei einer reinen
   * Bestaetigung ist es nur das Datum des Schreibens. Nennt das Schreiben
   * keinen Stichtag (`gilt_ab: null` im Vorschlag), ist es zum Anwenden
   * noetig; ohne Stufe erledigen geht ohne.
   */
  gilt_ab?: string | null;
  /**
   * Die Antwort „Ab Briefdatum“ auf „Seit wann?“ (ADR 0392, Frage 37;
   * ADR 0394, Punkt 3): `gilt_ab` ist dann das Datum des Schreibens, und der
   * Betrag gilt spaetestens seit ihm. Nur bei einem Vorschlag mit
   * `ab_briefdatum`; sonst Absage `ab_briefdatum_nur_seit_wann`.
   */
  gilt_ab_briefdatum?: boolean;
  kaltmiete_neu_cent?: number | null;
  vorauszahlung_betriebskosten_neu_cent?: number | null;
  vorauszahlung_heizkosten_neu_cent?: number | null;
  /**
   * Das Schreiben ohne Stufe als erledigt vermerken. Dann ohne Datum und ohne
   * Betraege. Seit ADR 0227 auch ohne `mietverhaeltnis_id`: dann archiviert
   * der Vermieter es unter dem Objekt, das zu ihm feststeht.
   */
  ohne_stufe?: boolean;
  /**
   * Das Mietverhaeltnis hat der Vermieter selbst gewaehlt, weil zu diesem
   * Schreiben keines gefunden wurde. Genommen wird dann ein Mietverhaeltnis
   * aus `von_hand` im Vorschlag, und nur in diesem Fall. ADR 0227.
   */
  von_hand?: boolean;
};

/** Wie die Betragsfelder im Satz heißen. */
const BETRAGSNAME = {
  kaltmiete_neu_cent: 'Die neue Kaltmiete',
  vorauszahlung_betriebskosten_neu_cent: 'Die neue Vorauszahlung Betriebskosten',
  vorauszahlung_heizkosten_neu_cent: 'Die neue Vorauszahlung Heizkosten',
} as const;

const ANGEGEBENE_BETRAEGE = [
  ['kaltmiete_neu_cent', 'kaltmiete_cent'],
  ['vorauszahlung_betriebskosten_neu_cent', 'vorauszahlung_betriebskosten_cent'],
  ['vorauszahlung_heizkosten_neu_cent', 'vorauszahlung_heizkosten_cent'],
] as const;

/**
 * Was an den Angaben nicht passt, alle Maengel auf einmal. Rein. Die Grenzen
 * des Mietverhaeltnisses prueft `stichtagsmangel`, sobald es gewaehlt ist.
 */
export function anwendungsmaengel(angaben: unknown): string[] {
  if (angaben === null || angaben === undefined) return [];
  if (typeof angaben !== 'object' || Array.isArray(angaben)) return ['Die Angaben sind kein Objekt.'];
  const a = angaben as Record<string, unknown>;
  const gefunden: string[] = [];

  const tag = a.gilt_ab;
  const mitTag = tag !== undefined && tag !== null;
  if (mitTag && !(typeof tag === 'string' && DATUM.test(tag) && istDatum(tag))) {
    gefunden.push('Der Tag, ab dem die neue Miete gilt, ist kein Datum.');
  }
  let mitBetrag = false;
  for (const [feld] of ANGEGEBENE_BETRAEGE) {
    const wert = a[feld];
    if (wert === undefined || wert === null) continue;
    mitBetrag = true;
    // Regel 1: ganze Cent. → ADR 0004
    if (typeof wert !== 'number' || !Number.isSafeInteger(wert) || wert < 0) {
      gefunden.push(`${BETRAGSNAME[feld]} ist kein Betrag in Euro ab 0,00 €.`);
    }
  }
  if (a.ohne_stufe !== undefined && typeof a.ohne_stufe !== 'boolean') {
    gefunden.push('ohne_stufe ist weder ja noch nein.');
  }
  if (a.gilt_ab_briefdatum !== undefined && typeof a.gilt_ab_briefdatum !== 'boolean') {
    gefunden.push('gilt_ab_briefdatum ist weder ja noch nein.');
  }
  if (a.ohne_stufe === true && (mitTag || mitBetrag || a.gilt_ab_briefdatum === true)) {
    gefunden.push('Ohne Stufe werden weder „gilt ab“ noch Beträge genommen.');
  }
  if (a.von_hand !== undefined && typeof a.von_hand !== 'boolean') {
    gefunden.push('von_hand ist weder ja noch nein.');
  }
  return gefunden;
}

/** Ein Datum in der Form, in der es der Vermieter liest. Steht seit #741 in lib/mietanpassung.ts. */
export { datumText };

/**
 * Ob der Stichtag in das Mietverhaeltnis faellt, mit dem Satz, wenn nicht:
 * nach dem Beginn und nicht nach dem Ende -- dieselbe Pruefung wie beim
 * Vertrag (`bestaetigungsmaengel`). Eine Stufe am Beginn ersetzte die Miete
 * des Vertrags selbst, eine davor gaelte fuer eine Zeit, in der es das
 * Mietverhaeltnis nicht gab. Rein. ADR 0226, Durchsicht vom 2026-09-30.
 */
export function stichtagsmangel(tag: string, ziel: { beginn: string | null; ende: string | null }): string | null {
  if (ziel.beginn !== null && tag <= ziel.beginn) {
    return `Das Schreiben gilt ab dem ${datumText(tag)}, das Mietverhältnis beginnt am ${datumText(ziel.beginn)}. `
      + 'Eine Anpassung gilt nach dem Beginn; bis dahin gilt die Miete des Vertrags.';
  }
  if (ziel.ende !== null && tag > ziel.ende) {
    return `Das Schreiben gilt ab dem ${datumText(tag)}, das Mietverhältnis endet am ${datumText(ziel.ende)}.`;
  }
  return null;
}

/** Die Betraege, die gelten sollen: was der Vermieter angibt, sonst was gelesen ist. */
export function betraegeMitAngaben(gelesen: Betraege, angaben: Anwendungsangaben): Betraege {
  const raus: Betraege = { ...gelesen };
  for (const [feld, betrag] of ANGEGEBENE_BETRAEGE) {
    if (angaben[feld] !== undefined) raus[betrag] = angaben[feld] ?? null;
  }
  return raus;
}

/**
 * Wendet das Schreiben an einem der vorgeschlagenen Mietverhaeltnisse an:
 * traegt die Anpassung ein und schreibt ihre Stufen -- oder vermerkt es ohne
 * Stufe als erledigt (`ohne_stufe`).
 *
 * Seit ADR 0226 vermerkt sie auch das Schreiben: es gehoert danach zum Objekt
 * des Mietverhaeltnisses und ist vom Vermieter geprueft -- die Belegseite
 * zeigt es dann als erledigt, und kein zweiter Weg nimmt es noch einmal. Der
 * Vermerk kommt zuerst und wird zurueckgenommen, wenn das Eintragen scheitert.
 *
 * Seit der Durchsicht vom 2026-09-30:
 * - "gilt ab" und Betraege lassen sich angeben (`Anwendungsangaben`) -- vor
 *   allem fuer eine reine Bestaetigung, deren Datum nur das des Schreibens
 *   ist, und fuer ein Schreiben in Mark, dessen Betraege nie als Euro gelten.
 * - Der Stichtag muss in das gewaehlte Mietverhaeltnis fallen, wie beim
 *   Vertrag (`stichtagsmangel`).
 * - Jedes Schreiben laesst sich an einem der vorgeschlagenen
 *   Mietverhaeltnisse ohne Stufe als erledigt vermerken. So bleibt keines
 *   fuer immer im Eingang: nicht die Bestaetigung, die nichts aendert, nicht
 *   das Schreiben in Mark, nicht das zu einem frueheren Vertrag.
 * - Ein schon angewendetes oder erledigtes Schreiben antwortet zuerst mit
 *   `bereits_bestaetigt`, gleich welches Mietverhaeltnis gewaehlt ist.
 *
 * Seit der zweiten Durchsicht vom 2026-09-30:
 * - Ein Schreiben ohne Stichtag laesst sich anwenden, wenn der Vermieter
 *   `gilt_ab` angibt, und ohne Stufe erledigen; sonst `rumpf_ungueltig` am
 *   Feld `gilt_ab`.
 * - Laesst sich das Schreiben nicht zuruecksetzen, nachdem das Eintragen
 *   gescheitert ist, sagt die Absage das (`Liegengeblieben`), statt eines
 *   Serverfehlers, nach dem ein zweiter Versuch "schon erledigt" hoerte.
 *
 * Seit ADR 0227, fuer ein Schreiben, zu dem kein Mietverhaeltnis gefunden
 * wurde (Lasse, 2026-09-30), und seit der Durchsicht vom selben Tag fuer eines
 * nach dem Ende des gefundenen:
 * - Mit `von_hand: true` nimmt sie ein Mietverhaeltnis, das nicht unter den
 *   Vorschlaegen steht -- nur, wenn es keinen Vorschlag gibt, und nur aus dem
 *   Objekt, das die Einstufung dem Schreiben zuordnet (`von_hand` im
 *   Vorschlag). Sonst bleibt die Sperre aus ADR 0119.
 * - Mit `ohne_stufe` und ohne Mietverhaeltnis archiviert der Vermieter das
 *   Schreiben unter diesem Objekt: geprueft, ohne Stufe. Erst diese Handlung
 *   schreibt das Objekt an das Schreiben.
 */
/**
 * Was aus dem gelesenen Schreiben geworden ist. ADR 0265.
 *
 * Bis zum 2026-10-02 hielt nur der Mietvertrag fest, was gelesen und was
 * uebernommen wurde; beim Erhoehungsschreiben verschwand beides. Jetzt zwei
 * Messungen: im Feldabgleich Stichtag und Betraege (gelesen gegen das, womit
 * die Stufe eingetragen wurde), im Zuordnungsabgleich das Mietverhaeltnis
 * (vorausgewaehlt gegen gewaehlt). Ohne Stufe nur das Mietverhaeltnis: dann
 * wurde kein Betrag uebernommen.
 *
 * Die Messung ist die Nebensache, wie beim Feldabgleich (ADR 0173): sie wirft
 * nie und kippt die Anwendung nicht.
 */
async function halteAnwendungFest(
  angemeldet: Angemeldet,
  belegId: string,
  vorschlag: Anpassungsvorschlag,
  kandidaten: ReadonlyMap<string, Bestandsziel>,
  gewaehlt: { id: string; ziel: Bestandsziel; vonHand: boolean },
  uebernommen: { giltAb: string; betraege: Betraege } | null,
  angesehen = true,
): Promise<void> {
  try {
    const name = (z: Bestandsziel | undefined | null) => (z ? `${z.einheit}, ${z.nachname}` : null);
    await halteZuordnungFest(angemeldet, belegId, [{
      art: 'mietverhaeltnis',
      gelesen: null,
      vorgeschlagen: name(vorschlag.vorauswahl ? kandidaten.get(vorschlag.vorauswahl) : null),
      gewaehlt: name(gewaehlt.ziel),
      eingegeben: null,
      ausgang: zuordnungsausgang(vorschlag.vorauswahl, gewaehlt.id),
      fehler_name: null,
      endung_gelesen: null,
      endung_gesetzt: null,
      grund: gewaehlt.vonHand ? 'von_hand' : null,
    }]);
    if (uebernommen === null) return;

    const lesung = await juengsteLesung(angemeldet.client, belegId);
    const extraktionId = lesung !== null && 'id' in lesung ? lesung.id : null;
    await halteAbgleichFest(angemeldet, {
      belegId,
      extraktionId,
      bogen: 'mietanpassung',
      angesehen,
      zeilen: vergleiche([
        { feld: 'gilt_ab', gelesen: vorschlag.gilt_ab, eingegeben: uebernommen.giltAb },
        ...ANGEGEBENE_BETRAEGE.map(([feld, betrag]) => ({
          feld, gelesen: vorschlag.neu[betrag], eingegeben: uebernommen.betraege[betrag],
        })),
      ]),
    });
  } catch (f) {
    console.error(`Anwendung festhalten: ${f instanceof Error ? f.message : String(f)}`);
  }
}

/**
 * `ohneBlick`: die Software wendet ein klar gelesenes Schreiben selbst an
 * (ADR 0407, `wendeSchreibenSelbstAn`). Dann haelt die Messung `angesehen:
 * false` fest, und am Schreiben steht `automatisch_uebernommen_am`, wie beim
 * Vertrag ohne Pruefbildschirm (ADR 0206, ADR 0329).
 */
export async function wendeAnpassungAn(
  angemeldet: Angemeldet,
  belegId: string,
  mietverhaeltnisId: string | null,
  angaben: unknown = null,
  { ohneBlick = false }: { ohneBlick?: boolean } = {},
): Promise<Angewendet> {
  if (mietverhaeltnisId === null) {
    const ohneStufe = typeof angaben === 'object' && angaben !== null && (angaben as Anwendungsangaben).ohne_stufe === true;
    if (ohneStufe) return archiviereOhneMietverhaeltnis(angemeldet, belegId, angaben);
    return absage('rumpf_ungueltig', 'kein_mietverhaeltnis_gewaehlt', {}, 'mietverhaeltnis_id');
  }

  const ergebnis = await belegvorschlag(angemeldet, belegId);
  if (!ergebnis.ok) return ergebnis;
  const { vorschlag, schreiben, briefe, stand } = ergebnis;

  if (stand.angewendet.has(schreibenId(schreiben))) {
    return absage('bereits_bestaetigt', 'schreiben_schon_angewendet', {});
  }
  if (stand.unklar.has(schreiben.beleg_id)) {
    return absage('bereits_bestaetigt', 'brief_angewendet_unklar', {});
  }
  if (schreiben.vom_nutzer_geprueft || schreiben.erledigt !== undefined) {
    return absage('bereits_bestaetigt', 'schreiben_ohne_anpassung_erledigt', {});
  }
  // Die Datei wird erst als geprueft vermerkt, wenn mit diesem jeder ihrer
  // Briefe erledigt ist (ADR 0392); sonst bleibt sie offen, und der naechste
  // Brief kommt auf die Belegseite.
  const dateiFertig = erledigteDateien(briefe, [schreiben], [], stand.angewendet).length > 0;

  const maengel = anwendungsmaengel(angaben);
  if (maengel.length > 0) return fehler('rumpf_ungueltig', maengel.join(' '));
  const a = (angaben ?? {}) as Anwendungsangaben;

  /* Das gewaehlte Mietverhaeltnis muss eines der vorgeschlagenen sein. Die
     Zugriffsregel haelt den fremden Bestand, aber nicht das falsche
     Mietverhaeltnis im eigenen Haus — und genau das ist der Schaden, den
     niemand bemerkt. Einzige Ausnahme seit ADR 0227: die Belegseite schlaegt
     keines vor, und der Vermieter waehlt ausdruecklich (`von_hand`) eines aus
     dem Objekt, das die Einstufung dem Schreiben zuordnet. */
  let ziel = ergebnis.kandidaten.get(mietverhaeltnisId) ?? null;
  let vonHand = false;
  if (ziel === null && a.von_hand === true) {
    ziel = ergebnis.handwahl?.get(mietverhaeltnisId) ?? null;
    if (ziel === null) {
      return fehler(
        'rumpf_ungueltig',
        ergebnis.handwahl === null
          ? 'Von Hand wählen lässt sich ein Mietverhältnis nur, wenn zu diesem Schreiben keines vorgeschlagen ist '
            + 'und das Objekt feststeht.'
          : 'Dieses Mietverhältnis gehört nicht zum Objekt dieses Schreibens.',
        'mietverhaeltnis_id',
      );
    }
    vonHand = true;
  }
  if (ziel === null) {
    return absage('rumpf_ungueltig', 'mietverhaeltnis_nicht_vorgeschlagen', {}, 'mietverhaeltnis_id');
  }
  const wo = {
    beleg_id: schreiben.beleg_id, objekt_id: ziel.objekt_id, mietverhaeltnis_id: mietverhaeltnisId, von_hand: vonHand,
  };

  if (a.ohne_stufe === true) {
    if (dateiFertig) {
      const vermerkt = await vermerkeSchreiben(angemeldet, [schreiben.beleg_id], ziel.objekt_id);
      if (!vermerkt.ok) return vermerkt;
    } else {
      await merkeBriefe(angemeldet, [{ beleg_id: schreiben.beleg_id, schreiben_id: schreibenId(schreiben), wie: 'ohne_stufe' }]);
    }
    await halteAnwendungFest(angemeldet, schreiben.beleg_id, vorschlag, ergebnis.kandidaten,
      { id: mietverhaeltnisId, ziel, vonHand }, null);
    return { ok: true, mietanpassung_id: null, ...wo };
  }

  const giltAb = a.gilt_ab ?? vorschlag.gilt_ab;
  if (giltAb === null) {
    return fehler(
      'rumpf_ungueltig',
      'Das Schreiben nennt keinen Stichtag. Geben Sie an, ab wann die neue Miete gilt, '
        + 'oder vermerken Sie es ohne Stufe als erledigt.',
      'gilt_ab',
    );
  }
  // „Ab Briefdatum“ nur auf „Seit wann?“, und nur mit dem Datum des
  // Schreibens (ADR 0392, Frage 37; ADR 0394, Punkt 3), wie beim Vertrag.
  if (a.gilt_ab_briefdatum === true && (vorschlag.ab_briefdatum !== true || giltAb !== vorschlag.schreiben_datum)) {
    return absage('rumpf_ungueltig', 'ab_briefdatum_nur_seit_wann', {}, 'gilt_ab');
  }
  const mangel = stichtagsmangel(giltAb, ziel);
  if (mangel !== null) return fehler('rumpf_ungueltig', mangel, 'gilt_ab');

  /* Was am Stichtag gilt, am gewaehlten "gilt ab" und nicht am gelesenen:
     eine Bestaetigung aendert nur, was an diesem Tag abweicht. Zuerst, ob
     ueberhaupt ein Betrag dasteht: eine Bestaetigung ohne gelesenen Betrag
     bestaetigt nicht, was schon gilt, sie ist nur nicht zu lesen. */
  const bisher = bestandAm(ziel.mv, giltAb);
  const nurBestaetigung = schreiben.geprueft.nurBestaetigung === true;
  const angegeben = betraegeMitAngaben(vorschlag.neu, a);
  if (ohneBetrag(angegeben)) {
    return fehler(
      'zustand_unmoeglich',
      schreiben.geprueft.inMark === true
        ? 'Das Schreiben nennt keinen Betrag in Euro. Tragen Sie die neue Miete in Euro ein, '
          + 'oder vermerken Sie es ohne Stufe als erledigt.'
        : 'Das Schreiben nennt keinen neuen Betrag. Tragen Sie ihn ein, '
          + 'oder vermerken Sie es ohne Stufe als erledigt.',
    );
  }
  const neu = betraegeFuerStufe(angegeben, nurBestaetigung, bisher);
  if (ohneBetrag(neu)) {
    return fehler(
      'zustand_unmoeglich',
      'Das Schreiben bestätigt, was an diesem Tag schon gilt. Es entsteht keine neue Stufe; '
        + 'vermerken Sie es ohne Stufe als erledigt.',
    );
  }

  const vermerkt = dateiFertig
    ? await vermerkeSchreiben(angemeldet, [schreiben.beleg_id], ziel.objekt_id)
    : { ok: true as const, zuruecknehmen: async () => [] as string[] };
  if (!vermerkt.ok) return vermerkt;

  const { anlass, zustimmung } = anlassUndZustimmung(schreiben.geprueft);
  // Spaetestens seit dem Briefdatum: die Antwort „Ab Briefdatum“, oder eine
  // Bestaetigung vor dem Abrechnungsjahr, deren Tag der Vermieter nicht
  // geaendert hat. Das bleibt an der Stufe sichtbar (ADR 0392, Form aus
  // ADR 0236).
  const spaetestens = a.gilt_ab_briefdatum === true
    || (vorschlag.spaetestens === true && vorschlag.gilt_ab !== null && giltAb === vorschlag.gilt_ab);
  const eingetragen = await trageAnpassungEin(angemeldet, {
    mietverhaeltnisId,
    belegId: schreiben.beleg_id,
    brief: schreiben.brief ?? null,
    ...(spaetestens ? { fruehestens: fruehestensVor(ziel.mv, giltAb, neu) } : {}),
    anlass,
    giltAb,
    schreibenDatum: vorschlag.schreiben_datum,
    neu,
    alt: vorschlag.alt_laut_blatt,
    zustimmung,
    bisher,
    // Die Sachen laut Schreiben (ADR 0479, Punkt 7). Die Seite zeigt sie
    // nicht zum Aendern; sie kommen aus der Lesung.
    sachen: (schreiben.geprueft.sachen ?? []).map((x) => ({ art_code: x.art_code, neu_cent: x.neu_cent })),
    sachenBisher: (schreiben.geprueft.sachen ?? []).map((x) => ({ art_code: x.art_code, alt_cent: x.alt_cent })),
    // Den bisherigen Betrag laut Schreiben gegen das System halten (ADR 0519).
    bisherigenBetragHalten: !nurBestaetigung,
  });
  if (!eingetragen.ok) {
    const geblieben = await vermerkt.zuruecknehmen();
    if (geblieben.length === 0) return eingetragen;
    /* Das Eintragen ist gescheitert, und das Schreiben liess sich danach
       nicht zuruecksetzen: es steht geprueft unter dem Objekt, ohne Stufe.
       Ein Serverfehler sagte "versuchen Sie es noch einmal", und der zweite
       Versuch hoerte "schon erledigt". Die Absage sagt, was ist. */
    console.error(`Anpassung anwenden gescheitert, Schreiben bleibt geprüft: ${eingetragen.meldung}`);
    return {
      ...fehler(
        'zustand_unmoeglich',
        `${eingetragen.code === 'serverfehler' ? 'Die Anpassung ließ sich nicht eintragen.' : eingetragen.meldung} `
          + 'Das Schreiben ließ sich danach nicht zurücksetzen: es steht jetzt als geprüft unter dem Objekt, '
          + 'ohne dass eine Mietstufe daraus geworden ist. Tragen Sie die neue Miete am Mietverhältnis von Hand ein, '
          + 'wenn sie gilt.',
      ),
      stehen_geblieben: { beleg_id: schreiben.beleg_id, objekt_id: ziel.objekt_id, objekt_neu: false, schreiben: geblieben },
    };
  }
  if (ohneBlick && dateiFertig) {
    const vermerk = await angemeldet.client.from('beleg')
      .update({ automatisch_uebernommen_am: new Date().toISOString() }).eq('id', schreiben.beleg_id);
    if (vermerk.error) console.error(`Schreiben ohne Blick vermerken: ${vermerk.error.message}`);
  }
  await halteAnwendungFest(angemeldet, schreiben.beleg_id, vorschlag, ergebnis.kandidaten,
    { id: mietverhaeltnisId, ziel, vonHand }, { giltAb, betraege: angegeben }, !ohneBlick);
  return {
    ok: true, mietanpassung_id: eingetragen.mietanpassung_id, ...wo,
    ...(eingetragen.bisherige_kaltmiete ? { bisherige_kaltmiete: eingetragen.bisherige_kaltmiete } : {}),
    ...(eingetragen.bisherige_sachen ? { bisherige_sachen: eingetragen.bisherige_sachen } : {}),
  };
}

/**
 * Der Vermieter archiviert ein Schreiben, ohne dass eine Stufe daraus wird und
 * ohne ein Mietverhaeltnis: geprueft, unter dem Objekt, das zu ihm feststeht.
 * ADR 0227.
 *
 * Das ist seine Entscheidung, und deshalb darf sie gespeichert sein -- ueber
 * den Haken und das Objekt, wie `ohne_stufe` an einem Mietverhaeltnis. Das
 * Objekt ist dasselbe, das die Einstufung dem Schreiben zuordnet
 * (`objektDesSchreibens`): das am Schreiben, sonst das eine zur Anschrift,
 * ausser der Empfaenger ist genau Mieter in einem anderen, sonst ohne lesbare
 * Anschrift das eine des Mieters, zu dem der Empfaenger genau passt. Steht
 * keines fest, wird nichts vermerkt: ein geprueftes Schreiben braucht sein
 * Objekt (`beleg_geprueft_hat_objekt`).
 */
async function archiviereOhneMietverhaeltnis(angemeldet: Angemeldet, belegId: string, angaben: unknown): Promise<Angewendet> {
  const gefunden = await schreibenZumBeleg(angemeldet, belegId);
  if (!gefunden.ok) return gefunden;
  const { schreiben, objektId, briefe, stand } = gefunden;

  if (stand.angewendet.has(schreibenId(schreiben))) {
    return absage('bereits_bestaetigt', 'schreiben_schon_angewendet', {});
  }
  if (schreiben.vom_nutzer_geprueft || schreiben.erledigt !== undefined) {
    return absage('bereits_bestaetigt', 'schreiben_ohne_anpassung_erledigt', {});
  }
  const maengel = anwendungsmaengel(angaben);
  if (maengel.length > 0) return fehler('rumpf_ungueltig', maengel.join(' '));

  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return baeume;
  const wahl = objektDesSchreibens(
    { objekt_id: objektId, zeichen: schreiben.zeichen }, baeume.objekte, zieleAusBestand(baeume.objekte),
  );
  const objekt = wahl.objekt_id;
  if (objekt === null) {
    // Seit #741 mit der gelesenen Anschrift und dem, was die Erkennung des
    // Objekts dazu sagt; bis dahin nur der Satz ohne Werte.
    const erkennung = sucheHaus(schreiben.zeichen, baeume.objekte, { wer: 'Das Schreiben', zweck: 'zuordnen' }).erkennung;
    const warum = objektsatz(wahl, schreiben.zeichen, erkennung) ?? 'Zu diesem Schreiben steht kein Objekt fest.';
    return {
      ...absage('zustand_unmoeglich', 'ohne_objekt_nicht_archivierbar', { grund: warum }),
      kein_objekt: { anschrift: geleseneAnschrift(schreiben.zeichen), objekt_erkennung: erkennung },
    };
  }
  // Mehrere Briefe: die Datei geht erst ins Archiv, wenn jeder erledigt ist;
  // bis dahin ist nur dieser Brief erledigt (ADR 0392).
  if (erledigteDateien(briefe, [schreiben], [], stand.angewendet).length > 0) {
    const vermerkt = await vermerkeSchreiben(angemeldet, [schreiben.beleg_id], objekt);
    if (!vermerkt.ok) return vermerkt;
  } else {
    await merkeBriefe(angemeldet, [{ beleg_id: schreiben.beleg_id, schreiben_id: schreibenId(schreiben), wie: 'ohne_stufe' }]);
  }
  return {
    ok: true, mietanpassung_id: null, beleg_id: schreiben.beleg_id, objekt_id: objekt, mietverhaeltnis_id: null, von_hand: false,
  };
}

/**
 * Vermerkt Schreiben als geprueft und legt sie unter das Objekt, zu dessen
 * Mietverhaeltnis sie gehoeren. ADR 0226, Serverhaelfte von #469.
 *
 * Objekt und Haken in einem Schreibvorgang, wie bei der Uebernahme eines
 * Vertrags: `beleg_geprueft_hat_objekt` (Migration 0019) verlangt von einem
 * gepruefften Beleg sein Haus. Das Mietverhaeltnis haelt die Anpassung fest
 * (`mietanpassung.beleg_id`); eine eigene Spalte am Beleg braeuchte eine
 * Migration und saegte dasselbe zweimal.
 *
 * Gibt zurueck, wie es sich zuruecknehmen laesst. Das Zuruecknehmen nennt
 * die Schreiben, die sich nicht zuruecksetzen liessen: sie stehen danach
 * geprueft unter dem Objekt, ohne Stufe, und der Aufrufer sagt es in seiner
 * Absage (zweite Durchsicht vom 2026-09-30).
 */
export async function vermerkeSchreiben(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
  objektId: string,
): Promise<{ ok: true; zuruecknehmen: () => Promise<string[]> } | Fehler> {
  const { client } = angemeldet;
  if (koepfe.length === 0) return { ok: true, zuruecknehmen: async () => [] };

  const vorher = await client.from('beleg').select('id, objekt_id, vom_nutzer_geprueft').in('id', [...koepfe]);
  if (vorher.error) return fehler('serverfehler', `Schreiben nachschlagen: ${vorher.error.message}`);
  const stand = vorher.data as unknown as { id: string; objekt_id: string | null; vom_nutzer_geprueft: boolean }[];

  const zuruecknehmen = async () => {
    const geblieben: string[] = [];
    for (const z of stand) {
      const zurueck = await client.from('beleg')
        .update({ vom_nutzer_geprueft: z.vom_nutzer_geprueft, objekt_id: z.objekt_id }).eq('id', z.id);
      if (zurueck.error) {
        geblieben.push(z.id);
        console.error(`Schreiben zurücksetzen, Rückweg unvollständig: ${JSON.stringify({ beleg: z.id, fehler: zurueck.error.message })}`);
      }
    }
    return geblieben;
  };

  const gesetzt = await client.from('beleg')
    .update({ vom_nutzer_geprueft: true, objekt_id: objektId }).in('id', [...koepfe]);
  if (gesetzt.error) {
    await zuruecknehmen();
    return fehler('serverfehler', `Schreiben als geprüft vermerken: ${gesetzt.error.message}`);
  }
  return { ok: true, zuruecknehmen };
}

/** Was eine Anpassung beim Eintragen traegt. */
export type Einzutragen = {
  mietverhaeltnisId: string;
  /** Der Kopf des Schreibens; null bei einer Anpassung von Hand (ADR 0156). */
  belegId: string | null;
  /** Der Brief in dieser Datei (`briefkennung`, Migration 0135); null von Hand. */
  brief?: string | null;
  anlass: Anlass;
  giltAb: string;
  schreibenDatum: string | null;
  neu: Betraege;
  /** Die bisherigen Betraege: laut Blatt beim Schreiben, aus dem Bestand von Hand. */
  alt: Betraege;
  zustimmung: Zustimmungsstand;
  /** Was am Stichtag gilt, fuer die Vorauszahlung, die das Schreiben nicht nennt. */
  bisher: Betraege;
  /**
   * Der frueheste Tag je Reihe, wenn der Stichtag unbekannt ist ("weiss ich
   * nicht", ADR 0236); `giltAb` ist dann der spaeteste. Fehlt es, ist der
   * Stichtag bekannt.
   */
  fruehestens?: { kaltmiete: string | null; vorauszahlung: string | null };
  /**
   * Die neuen Betraege der mitvermieteten Sachen, laut Schreiben (ADR 0479,
   * Punkt 7). Fehlt es oder ist es leer, erbt die neue Stufe wie bisher.
   */
  sachen?: readonly { art_code: string; neu_cent: number | null }[];
  /**
   * Den bisherigen Betrag laut Schreiben (`alt`) gegen die Stufe am Tag vor
   * dem Stichtag halten (ADR 0519): eine andere Vorauszahlung wird an der
   * Anpassung gemerkt, eine andere Kaltmiete gilt ab dem Monat des
   * Schreibens. Nur fuer eine Erhoehung aus einem Schreiben, nie fuer eine
   * reine Bestaetigung oder eine Anpassung von Hand.
   */
  bisherigenBetragHalten?: boolean;
  /**
   * Die bisherigen Betraege der mitvermieteten Sachen laut Schreiben
   * (`alt_cent` der Lesung, ADR 0479, Punkt 7). Nur mit
   * `bisherigenBetragHalten`: weicht einer von dem laut System ab, gilt er ab
   * dem Monat des Schreibens (ADR 0519, Entscheidung 2 vom 2026-11-17).
   */
  sachenBisher?: readonly { art_code: string; alt_cent: number | null }[];
};

/** Was beim Uebernehmen eines Schreibens an der Kaltmiete nachgetragen wurde (ADR 0519, Punkt 5). */
export type BisherigeKaltmiete = {
  /** Ab dem Monat des Schreibens. */
  ab: string;
  betrag_cent: number;
  /** Was das System bis dahin kannte. */
  vorher_cent: number;
  /** Der Hinweis in einer Zeile, Kennung `bisherige_kaltmiete_uebernommen`. */
  meldung: string;
};

/**
 * Was beim Uebernehmen eines Schreibens an einer mitvermieteten Sache
 * nachgetragen wurde (ADR 0519, Entscheidung 2 vom 2026-11-17): ihr bisheriger
 * Betrag laut Schreiben, ab dem Monat des Schreibens, an der Stufe der
 * Kaltmiete, die dort beginnt.
 */
export type BisherigeSache = {
  mietsache_id: string;
  art_code: string;
  /** Ab dem Monat des Schreibens. */
  ab: string;
  betrag_cent: number;
  /** Was das System bis dahin kannte. */
  vorher_cent: number;
  /** Der Hinweis in einer Zeile, Kennung `bisherige_sache_uebernommen`. */
  meldung: string;
};

/**
 * Die eine Stelle, an der eine Anpassung entsteht: die Zeile und ihre Stufen.
 * Fuer die Belegseite, den Vertrag (ADR 0226) und die Eingabe von Hand
 * (ADR 0156) -- drei Wege, eine Schreibweise.
 *
 * Ohne Transaktion, wie ueberall hier: supabase-js kann keine. Die Anpassung
 * entsteht zuerst; scheitert danach eine Stufe, wird sie wieder entfernt. Das
 * ist kein Rollback, aber es laesst keine Anpassung ohne Wirkung stehen.
 */
export async function trageAnpassungEin(
  angemeldet: Angemeldet,
  a: Einzutragen,
): Promise<{
  ok: true; mietanpassung_id: string; bisherige_kaltmiete?: BisherigeKaltmiete; bisherige_sachen?: BisherigeSache[];
} | Fehler> {
  const { client, benutzerId } = angemeldet;

  const angelegt = await client.from('mietanpassung').insert({
    benutzer_id: benutzerId,
    mietverhaeltnis_id: a.mietverhaeltnisId,
    beleg_id: a.belegId,
    brief: a.brief ?? null,
    anlass: a.anlass,
    gilt_ab: a.giltAb,
    schreiben_datum: a.schreibenDatum,
    kaltmiete_neu_cent: a.neu.kaltmiete_cent,
    vorauszahlung_betriebskosten_neu_cent: a.neu.vorauszahlung_betriebskosten_cent,
    vorauszahlung_heizkosten_neu_cent: a.neu.vorauszahlung_heizkosten_cent,
    kaltmiete_alt_cent: a.alt.kaltmiete_cent,
    vorauszahlung_betriebskosten_alt_cent: a.alt.vorauszahlung_betriebskosten_cent,
    vorauszahlung_heizkosten_alt_cent: a.alt.vorauszahlung_heizkosten_cent,
    zustimmung: a.zustimmung,
  }).select('id').maybeSingle();
  if (angelegt.error) {
    /* Die eindeutige Bedingung aus Migration 0054 haengt an
       (mietverhaeltnis_id, gilt_ab) und gilt nur fuer geltende Anpassungen.
       Sie ist der einzige Fall, den der Vermieter selbst aufloesen kann --
       deshalb bekommt er hier einen Satz und nicht die Meldung der Datenbank. */
    if (angelegt.error.code === '23505') {
      return absage('rumpf_ungueltig', 'anpassung_zum_tag_vorhanden', {}, 'gilt_ab');
    }
    return fehler('serverfehler', `Anpassung anlegen: ${angelegt.error.message}`);
  }
  if (!angelegt.data) {
    return fehler('serverfehler', 'Anpassung anlegen: keine Zeile zurückbekommen.');
  }
  const anpassungId = String(angelegt.data.id);

  // Woher die Stufen stammen (ADR 0236): aus dem Schreiben, oder von Hand.
  const herkunft = { herkunft: a.belegId === null ? 'hand' : 'schreiben', herkunft_am: heute() };
  // Aendert das Schreiben nur eine Sache, entsteht die Stufe mit der
  // Kaltmiete, die am Stichtag gilt (ADR 0479, Punkt 7): an ihr haengt der
  // Betrag der Sache.
  const sachen = (a.sachen ?? []).filter((x): x is { art_code: string; neu_cent: number } => x.neu_cent !== null);
  const neu = sachen.length > 0 && a.neu.kaltmiete_cent === null && a.bisher.kaltmiete_cent !== null
    ? { ...a.neu, kaltmiete_cent: a.bisher.kaltmiete_cent } : a.neu;
  const gesetzt = await setzeStufen(angemeldet, a.mietverhaeltnisId, a.giltAb, neu, a.bisher, herkunft, a.fruehestens);
  const mitSachen = gesetzt.ok && sachen.length > 0 && neu.kaltmiete_cent !== null
    ? await setzeSachen(angemeldet, a.mietverhaeltnisId, a.giltAb, sachen) : gesetzt;
  if (!mitSachen.ok) {
    await client.from('mietanpassung').delete().eq('id', anpassungId);
    return mitSachen;
  }
  if (a.bisherigenBetragHalten !== true || a.belegId === null || a.schreibenDatum === null) {
    return { ok: true, mietanpassung_id: anpassungId };
  }
  const gehalten = await halteBisherigenBetrag(
    angemeldet, anpassungId, a.mietverhaeltnisId, a.alt, a.schreibenDatum, a.giltAb, a.sachenBisher ?? [],
  );
  if (!gehalten.ok) {
    await client.from('mietanpassung').delete().eq('id', anpassungId);
    return gehalten;
  }
  return {
    ok: true, mietanpassung_id: anpassungId,
    ...(gehalten.kaltmiete ? { bisherige_kaltmiete: gehalten.kaltmiete } : {}),
    ...(gehalten.sachen.length > 0 ? { bisherige_sachen: gehalten.sachen } : {}),
  };
}

/**
 * Der bisherige Betrag laut Schreiben gegen die Stufe am Tag vor dem
 * Stichtag, nachdem die Stufe zum Stichtag steht. ADR 0519, Punkte 1 und 5.
 *
 * - **Vorauszahlung:** weicht sie ab, merkt sich die Anpassung den Betrag
 *   laut System (`vorauszahlung_*_bisher_cent`, Migration 0162). Eine Stufe
 *   entsteht nicht; erst die Abrechnung fragt, wenn es sie betrifft.
 * - **Kaltmiete:** weicht sie ab, gilt der Betrag laut Schreiben ohne Frage ab
 *   dem Monat des Schreibens, als Stufe aus dem Schreiben. Fuer fruehere
 *   Monate belegt das Schreiben nichts.
 * - **Mitvermietete Sachen** (Entscheidung 2 vom 2026-11-17): wie die
 *   Kaltmiete. Ihr Betrag haengt an der Stufe der Kaltmiete; die Stufe ab dem
 *   Monat des Schreibens entsteht deshalb auch, wenn nur eine Sache abweicht,
 *   dann mit der bisherigen Kaltmiete, und erbt die anderen Sachen.
 *
 * Die Regel steht rein in `abweichungBeimUebernehmen` (lib/bisheriger-betrag.ts).
 */
async function halteBisherigenBetrag(
  angemeldet: Angemeldet,
  anpassungId: string,
  mietverhaeltnisId: string,
  alt: Betraege,
  schreibenDatum: string,
  giltAb: string,
  sachenBisher: readonly { art_code: string; alt_cent: number | null }[],
): Promise<{ ok: true; kaltmiete: BisherigeKaltmiete | null; sachen: BisherigeSache[] } | Fehler> {
  const km = await ladeReihe(angemeldet, 'kaltmiete_zeitraum', mietverhaeltnisId, ['betrag_cent']);
  if (!Array.isArray(km)) return km;
  const vz = await ladeReihe(angemeldet, 'vorauszahlung_zeitraum', mietverhaeltnisId, ['betriebskosten_cent', 'heizkosten_cent']);
  if (!Array.isArray(vz)) return vz;
  const zahl = (w: unknown) => Number(w ?? 0);

  // Die Sachen nur lesen, wenn das Schreiben fuer eine einen bisherigen Betrag nennt.
  const gelesen = sachenBisher.filter((x) => x.alt_cent !== null);
  let sachenstand: Parameters<typeof abweichungBeimUebernehmen>[5] = null;
  if (gelesen.length > 0) {
    const vorhanden = await angemeldet.client.from('mietsache').select('id, art_code').eq('mietverhaeltnis_id', mietverhaeltnisId);
    if (vorhanden.error) return fehler('serverfehler', `Mitvermietetes lesen: ${vorhanden.error.message}`);
    const betraege = km.length === 0 ? { data: [], error: null } : await angemeldet.client.from('mietsache_betrag')
      .select('mietsache_id, stufe_id, betrag_cent').in('stufe_id', km.map((s) => s.id));
    if (betraege.error) return fehler('serverfehler', `Mitvermietetes lesen: ${betraege.error.message}`);
    sachenstand = {
      gelesen,
      vorhanden: (vorhanden.data ?? []).map((v) => ({ id: String(v.id), art_code: String(v.art_code) })),
      betraege: (betraege.data ?? []).map((b) => ({
        mietsache_id: String(b.mietsache_id), stufe_id: String(b.stufe_id), betrag_cent: zahl(b.betrag_cent),
      })),
    };
  }

  const abweichung = abweichungBeimUebernehmen(
    alt, schreibenDatum, giltAb,
    vz.map((s) => ({ gueltig_ab: s.gueltig_ab, betriebskosten_cent: zahl(s.betriebskosten_cent), heizkosten_cent: zahl(s.heizkosten_cent) })),
    km.filter((s) => s.betrag_cent !== null && s.betrag_cent !== undefined)
      .map((s) => ({ id: s.id, gueltig_ab: s.gueltig_ab, betrag_cent: zahl(s.betrag_cent) })),
    sachenstand,
  );

  if (abweichung.vorauszahlung) {
    const gemerkt = await angemeldet.client.from('mietanpassung').update({
      vorauszahlung_betriebskosten_bisher_cent: abweichung.vorauszahlung.betriebskosten_cent,
      vorauszahlung_heizkosten_bisher_cent: abweichung.vorauszahlung.heizkosten_cent,
    }).eq('id', anpassungId);
    if (gemerkt.error) return fehler('serverfehler', `Bisherige Vorauszahlung merken: ${gemerkt.error.message}`);
  }

  const stufe = abweichung.kaltmiete_der_stufe;
  if (!stufe) return { ok: true, kaltmiete: null, sachen: [] };
  // Eine Stufe der Kaltmiete ab dem Monat des Schreibens; sie erbt die Sachen
  // der Stufe davor (ADR 0191), danach bekommen die abweichenden ihren Betrag.
  const leer = { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
  const gesetzt = await setzeStufen(
    angemeldet, mietverhaeltnisId, stufe.ab, { ...leer, kaltmiete_cent: stufe.betrag_cent }, leer,
    { herkunft: 'schreiben', herkunft_am: heute() },
  );
  if (!gesetzt.ok) return gesetzt;
  if (abweichung.sachen.length > 0) {
    const geschrieben = await schreibeSachbetraege(angemeldet, mietverhaeltnisId, stufe.ab,
      abweichung.sachen.map((x) => ({ mietsache_id: x.mietsache_id, betrag_cent: x.betrag_cent })));
    if (!geschrieben.ok) return geschrieben;
  }

  const k = abweichung.kaltmiete;
  const datum = datumText(schreibenDatum);
  return {
    ok: true,
    kaltmiete: k ? {
      ...k,
      meldung: satzZu('bisherige_kaltmiete_uebernommen', {
        datum, betrag: `${centZuEuro(k.betrag_cent)} €`,
        vorher: `${centZuEuro(k.vorher_cent)} €`, monat: monatsname(k.ab),
      }),
    } : null,
    sachen: abweichung.sachen.map((x) => ({
      ...x,
      meldung: satzZu('bisherige_sache_uebernommen', {
        datum, sache: MIETSACHEN.find((a) => a.code === x.art_code)?.bezeichnung ?? x.art_code,
        betrag: `${centZuEuro(x.betrag_cent)} €`, vorher: `${centZuEuro(x.vorher_cent)} €`, monat: monatsname(x.ab),
      }),
    })),
  };
}

/** Schreibt Betraege mitvermieteter Sachen an die Stufe der Kaltmiete, die an `ab` beginnt. */
async function schreibeSachbetraege(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  ab: string,
  zeilen: readonly { mietsache_id: string; betrag_cent: number }[],
): Promise<{ ok: true } | Fehler> {
  const { client, benutzerId } = angemeldet;
  const stufe = await client.from('kaltmiete_zeitraum').select('id')
    .eq('mietverhaeltnis_id', mietverhaeltnisId).eq('gueltig_ab', ab).maybeSingle();
  if (stufe.error) return fehler('serverfehler', `Stufe lesen: ${stufe.error.message}`);
  if (!stufe.data) return fehler('serverfehler', `Stufe ab ${ab} fehlt nach dem Eintragen.`);
  const geschrieben = await client.from('mietsache_betrag').upsert(
    zeilen.map((z) => ({ ...z, stufe_id: String(stufe.data!.id), benutzer_id: benutzerId })),
    { onConflict: 'mietsache_id,stufe_id' },
  );
  if (geschrieben.error) return fehler('serverfehler', `Mitvermietetes schreiben: ${geschrieben.error.message}`);
  return { ok: true };
}

/**
 * Setzt an der Stufe der Kaltmiete, die am Stichtag beginnt, den neuen Betrag
 * jeder gelesenen Sache: fuer die Sache des Mietverhaeltnisses mit derselben
 * Art, wenn es genau eine gibt. Sonst bleibt, was die Stufe geerbt hat.
 * ADR 0479, Punkt 7. Die Regel der Zuordnung steht rein in
 * `sachbetraegeDerStufe` (lib/mietanpassung.ts).
 */
async function setzeSachen(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  giltAb: string,
  sachen: readonly { art_code: string; neu_cent: number }[],
): Promise<{ ok: true } | Fehler> {
  const { client, benutzerId } = angemeldet;
  const [stufe, vorhanden] = await Promise.all([
    client.from('kaltmiete_zeitraum').select('id').eq('mietverhaeltnis_id', mietverhaeltnisId).eq('gueltig_ab', giltAb).maybeSingle(),
    client.from('mietsache').select('id, art_code').eq('mietverhaeltnis_id', mietverhaeltnisId),
  ]);
  if (stufe.error) return fehler('serverfehler', `Stufe lesen: ${stufe.error.message}`);
  if (vorhanden.error) return fehler('serverfehler', `Mitvermietetes lesen: ${vorhanden.error.message}`);
  if (!stufe.data) return { ok: true };
  const zeilen = sachbetraegeDerStufe(sachen, (vorhanden.data ?? []) as { id: string; art_code: string }[])
    .map((z) => ({ ...z, stufe_id: String(stufe.data!.id), benutzer_id: benutzerId }));
  if (zeilen.length === 0) return { ok: true };
  const geschrieben = await client.from('mietsache_betrag').upsert(zeilen, { onConflict: 'mietsache_id,stufe_id' });
  if (geschrieben.error) return fehler('serverfehler', `Mitvermietetes schreiben: ${geschrieben.error.message}`);
  return { ok: true };
}

/**
 * Setzt eine Stufe in eine der beiden Reihen und gleicht die Reihe ab.
 *
 * Abgleichen und nicht neu schreiben, seit ADR 0191: eine Stufe, deren
 * Stichtag bleibt, bleibt dieselbe Zeile, und mit ihr die Betraege fuer Garage
 * und Keller, die an ihr haengen. Die neue Stufe erbt sie von der, die am
 * Stichtag galt. Bis zum 2026-09-23 raeumte dieser Weg die ganze Reihe und
 * schrieb sie neu, und jede Mieterhoehung setzte die Garage auf nichts.
 *
 * Einmal fuer beide Tabellen, weil sich nur die Spaltennamen unterscheiden —
 * derselbe Ablauf zweimal hingeschrieben liefe beim naechsten Eingriff
 * auseinander.
 */
async function schreibeReihe(
  angemeldet: Angemeldet,
  tabelle: 'kaltmiete_zeitraum' | 'vorauszahlung_zeitraum',
  /**
   * Die Betragsspalten dieser Tabelle, einzeln benannt.
   *
   * Kein `select('*')`: `gueltigkeit` ist eine erzeugte Spalte und wuerde
   * beim Zurueckschreiben abgewiesen. Verglichen und geschrieben wird nur,
   * was hier steht und was die neue Stufe nennt.
   */
  spalten: readonly string[],
  mietverhaeltnisId: string,
  neu: Record<string, unknown> & { gueltig_ab: string; gueltig_bis: string | null },
): Promise<{ ok: true } | Fehler> {
  const alt = await ladeReihe(angemeldet, tabelle, mietverhaeltnisId, spalten);
  if (!Array.isArray(alt)) return alt;

  /* Was das Schreiben nicht nennt, erbt die neue Stufe von der, die am
     Stichtag gilt. Die Regel steht in lib/mietanpassung.ts und wird dort
     geprueft; hier stuende sie ungetestet. Siehe ADR 0126. */
  const mitNeuer = reiheMitStufe(alt, ergaenzeAusGeltender(alt, neu, spalten));

  // `reiheMitStufe` laesst die letzte Stufe offen. Hat das Mietverhaeltnis
  // ein Ende, endet sie mit ihm, auch nach einer Erhoehung (ADR 0336, Punkt 6;
  // Durchsicht vom 2026-10-10).
  const mv = await angemeldet.client.from('mietverhaeltnis').select('ende').eq('id', mietverhaeltnisId).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  const reihe = bisZumEnde(mitNeuer, (mv.data as { ende: string | null } | null)?.ende ?? null);

  const abgeglichen = await gleicheAb(angemeldet, tabelle, mietverhaeltnisId, alt, reihe, spalten);
  return abgeglichen.ok ? { ok: true } : abgeglichen;
}

/**
 * Was eine Stufe ueber ihre Herkunft traegt (ADR 0236, Migration 0068). Die
 * neue Stufe nennt alle drei selbst; so erbt sie sie nicht von der, die am
 * Stichtag galt, und eine vorhandene Stufe zum selben Stichtag bekommt sie
 * gesetzt.
 */
const HERKUNFTSSPALTEN = ['herkunft', 'herkunft_am', 'gueltig_ab_fruehestens'] as const;

/**
 * Schreibt beide Reihen, soweit die Anpassung sie betrifft.
 *
 * `bisher` ist der Bestand zum Stichtag, vom Aufrufer durchgereicht statt
 * noch einmal geholt: dort ist er schon gelesen, und ein zweiter Blick koennte
 * inzwischen etwas anderes sehen.
 */
async function setzeStufen(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  giltAb: string,
  neu: Betraege,
  bisher: Betraege,
  herkunft: { herkunft: string; herkunft_am: string },
  fruehestens: { kaltmiete: string | null; vorauszahlung: string | null } = { kaltmiete: null, vorauszahlung: null },
): Promise<{ ok: true } | Fehler> {
  if (neu.kaltmiete_cent !== null) {
    const km = await schreibeReihe(
      angemeldet, 'kaltmiete_zeitraum', ['betrag_cent', 'sonstige_miete_cent', ...HERKUNFTSSPALTEN],
      mietverhaeltnisId, {
      gueltig_ab: giltAb, gueltig_bis: null, betrag_cent: neu.kaltmiete_cent,
      ...herkunft, gueltig_ab_fruehestens: fruehestens.kaltmiete,
      /* sonstige_miete_cent steht absichtlich nicht hier: eine Mieterhoehung
         nach § 558 BGB aendert die Grundmiete, nicht die Garagenmiete. Der
         Wert wird oben von der geltenden Stufe uebernommen. */
    });
    if (!km.ok) return km;
  }

  const vzBetroffen = neu.vorauszahlung_betriebskosten_cent !== null
    || neu.vorauszahlung_heizkosten_cent !== null;
  if (!vzBetroffen) return { ok: true };

  /* Was das Schreiben nicht nennt, bleibt wie es war. Sonst setzte eine reine
     Heizkostenanpassung die Betriebskosten stillschweigend auf null. */
  return schreibeReihe(
    angemeldet, 'vorauszahlung_zeitraum', ['betriebskosten_cent', 'heizkosten_cent', ...HERKUNFTSSPALTEN],
    mietverhaeltnisId, {
    gueltig_ab: giltAb,
    gueltig_bis: null,
    ...herkunft,
    gueltig_ab_fruehestens: fruehestens.vorauszahlung,
    betriebskosten_cent: neu.vorauszahlung_betriebskosten_cent
      ?? bisher.vorauszahlung_betriebskosten_cent ?? 0,
    heizkosten_cent: neu.vorauszahlung_heizkosten_cent
      ?? bisher.vorauszahlung_heizkosten_cent ?? 0,
  });
}


// --- Die Antwort auf die Zustimmungsfrage ------------------------------------

/**
 * Was der Vermieter auf "Hat der Mieter zugestimmt?" antwortet.
 *
 * Das Nein hat zwei Gestalten, und der Unterschied ist der ganze Punkt: man
 * hat sich auf **eine andere Zahl** geeinigt, oder es bleibt beim **alten**
 * Preis. Ein einziges Nein wuesste nicht, welche der beiden gemeint ist.
 */
export type Zustimmungsantwort =
  | { art: 'erteilt'; am: string }
  | { art: 'verweigert'; am: string; stattdessen_kaltmiete_cent: number | null };

export type Beantwortet = { ok: true; zustimmung: Zustimmungsstand } | Fehler;

/**
 * Traegt die Antwort ein und zieht die Stufe nach, wenn noetig.
 *
 * Bei `erteilt` bleibt alles stehen — die Anpassung galt von Anfang an, das
 * Ja bestaetigt nur. Bei `verweigert` wird die Stufe entweder auf den
 * vereinbarten Betrag gesetzt oder ganz herausgenommen; dann laeuft die vorige
 * wieder weiter.
 *
 * Nur die Kaltmiete wird zurueckgenommen. Die Vorauszahlung braucht keine
 * Zustimmung (§ 560 Abs. 4 BGB) — sie stand nie zur Debatte und bleibt, wie
 * sie ist. → ADR 0119
 *
 * Beantworten laesst sich eine offene Frage und, seit der zweiten Durchsicht
 * vom 2026-09-30, eine Mieterhoehung, die mit ihrem Vertrag bestaetigt ist und
 * schon galt (`nicht_noetig`, ADR 0226): dort wird nicht gefragt, aber das
 * Nein eines Mieters, das erst noch kommt, muss sich eintragen lassen
 * (`antwortMoeglich`).
 */
export async function beantworteZustimmung(
  angemeldet: Angemeldet,
  anpassungId: string,
  antwort: Zustimmungsantwort,
): Promise<Beantwortet> {
  const { client } = angemeldet;

  const zeile = await client.from('mietanpassung')
    .select('id, mietverhaeltnis_id, gilt_ab, anlass, zustimmung, kaltmiete_neu_cent')
    .eq('id', anpassungId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Anpassung nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) {
    // Bis zum 2026-10-21 frei: „Zu dieser Anpassung gibt es nichts.“
    return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietanpassung' });
  }

  const a = zeile.data as unknown as Record<string, unknown>;
  if (!antwortMoeglich(a.anlass as string | null, a.zustimmung as Zustimmungsstand)) {
    return absage('zustand_unmoeglich', 'frage_erledigt', {});
  }

  const mvId = String(a.mietverhaeltnis_id);
  const giltAb = String(a.gilt_ab);

  if (antwort.art === 'verweigert') {
    const nachgezogen = antwort.stattdessen_kaltmiete_cent === null
      ? await nimmStufeZurueck(angemeldet, mvId, giltAb)
      : await schreibeReihe(angemeldet, 'kaltmiete_zeitraum', ['betrag_cent'], mvId, {
        gueltig_ab: giltAb,
        gueltig_bis: null,
        betrag_cent: antwort.stattdessen_kaltmiete_cent,
      });
    if (!nachgezogen.ok) return nachgezogen;
  }

  const gesetzt = await client.from('mietanpassung').update({
    zustimmung: antwort.art,
    zustimmung_am: antwort.am,
    ...(antwort.art === 'verweigert' && antwort.stattdessen_kaltmiete_cent !== null
      ? { kaltmiete_neu_cent: antwort.stattdessen_kaltmiete_cent }
      : {}),
  }).eq('id', anpassungId).select('zustimmung').maybeSingle();
  if (gesetzt.error) return fehler('serverfehler', `Antwort setzen: ${gesetzt.error.message}`);
  if (!gesetzt.data) {
    return absage('zustand_unmoeglich', 'antwort_nicht_eingetragen', {});
  }

  return { ok: true, zustimmung: gesetzt.data.zustimmung as Zustimmungsstand };
}

/**
 * Nimmt die Kaltmietenstufe zu diesem Stichtag wieder heraus.
 *
 * Die Stufe faellt samt ihren Betraegen fuer Garage und Keller; die vorige
 * laeuft mit den ihren weiter. Alle anderen Stufen bleiben dieselben Zeilen.
 */
async function nimmStufeZurueck(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  giltAb: string,
): Promise<{ ok: true } | Fehler> {
  const alt = await ladeReihe(angemeldet, 'kaltmiete_zeitraum', mietverhaeltnisId, ['betrag_cent']);
  if (!Array.isArray(alt)) return alt;

  const abgeglichen = await gleicheAb(
    angemeldet, 'kaltmiete_zeitraum', mietverhaeltnisId, alt, reiheOhneStufe(alt, giltAb),
    ['betrag_cent'],
  );
  return abgeglichen.ok ? { ok: true } : abgeglichen;
}

export type OffenerPunkt = {
  mietanpassung_id: string;
  mietverhaeltnis_id: string;
  gilt_ab: string;
  anlass: string;
  kaltmiete_alt_cent: number | null;
  kaltmiete_neu_cent: number | null;
};

/**
 * Die Anpassungen, zu denen noch eine Antwort aussteht.
 *
 * Das, was im Dashboard als offener Punkt erscheint. Nur `offen` — was keine
 * Zustimmung braucht, ist kein Punkt, und was beantwortet ist, verschwindet.
 */
export async function offeneZustimmungen(
  angemeldet: Angemeldet,
): Promise<{ ok: true; punkte: OffenerPunkt[] } | Fehler> {
  const zeilen = await angemeldet.client.from('mietanpassung')
    .select('id, mietverhaeltnis_id, gilt_ab, anlass, kaltmiete_alt_cent, kaltmiete_neu_cent')
    .eq('zustimmung', 'offen').order('gilt_ab');
  if (zeilen.error) return fehler('serverfehler', `Offene Punkte lesen: ${zeilen.error.message}`);

  return {
    ok: true,
    punkte: (zeilen.data as unknown as Record<string, unknown>[]).map((z) => ({
      mietanpassung_id: String(z.id),
      mietverhaeltnis_id: String(z.mietverhaeltnis_id),
      gilt_ab: String(z.gilt_ab),
      anlass: String(z.anlass),
      kaltmiete_alt_cent: z.kaltmiete_alt_cent === null ? null : Number(z.kaltmiete_alt_cent),
      kaltmiete_neu_cent: z.kaltmiete_neu_cent === null ? null : Number(z.kaltmiete_neu_cent),
    })),
  };
}

/**
 * Prueft, ob eine eingegangene Zahlung eine offene Anpassung bestaetigt.
 *
 * Der Gedanke des Projektinhabers: zahlt der Mieter ab dem Stichtag den neuen
 * Betrag, hat er der Sache nach zugestimmt. Aufgerufen wird das dort, wo der
 * Vermieter eintraegt, was eingegangen ist — heute der Einnahmenabgleich, und
 * spaeter die Bankanbindung, ohne dass sich hier etwas aendert.
 *
 * Gibt die bestaetigte Anpassung zurueck oder `null`. Die Zahlung selbst wird
 * nicht angefasst: sie gehoert dem Einnahmenabgleich, hier wird nur gelesen.
 */
export async function pruefeZahlungAufZustimmung(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  gezahltCent: number,
  am: string,
): Promise<{ ok: true; bestaetigt: string | null } | Fehler> {
  const { client } = angemeldet;

  const offen = await client.from('mietanpassung')
    .select('id, gilt_ab, kaltmiete_neu_cent, kaltmiete_alt_cent, '
      + 'vorauszahlung_betriebskosten_neu_cent, vorauszahlung_heizkosten_neu_cent, '
      + 'vorauszahlung_betriebskosten_alt_cent, vorauszahlung_heizkosten_alt_cent')
    .eq('mietverhaeltnis_id', mietverhaeltnisId).eq('zustimmung', 'offen')
    .lte('gilt_ab', am).order('gilt_ab', { ascending: false }).limit(1);
  if (offen.error) return fehler('serverfehler', `Offene Anpassung lesen: ${offen.error.message}`);

  const a = (offen.data as unknown as Record<string, number | string | null>[])[0];
  if (!a) return { ok: true, bestaetigt: null };

  const zahl = (w: number | string | null): number | null => (w === null ? null : Number(w));
  const passt = zahlungBestaetigt(
    gesamtCent({
      kaltmiete_cent: zahl(a.kaltmiete_neu_cent),
      vorauszahlung_betriebskosten_cent: zahl(a.vorauszahlung_betriebskosten_neu_cent),
      vorauszahlung_heizkosten_cent: zahl(a.vorauszahlung_heizkosten_neu_cent),
    }),
    gesamtCent({
      kaltmiete_cent: zahl(a.kaltmiete_alt_cent),
      vorauszahlung_betriebskosten_cent: zahl(a.vorauszahlung_betriebskosten_alt_cent),
      vorauszahlung_heizkosten_cent: zahl(a.vorauszahlung_heizkosten_alt_cent),
    }),
    gezahltCent,
  );
  if (!passt) return { ok: true, bestaetigt: null };

  const anpassungId = String(a.id);
  const gesetzt = await beantworteZustimmung(angemeldet, anpassungId, { art: 'erteilt', am });
  if (!gesetzt.ok) return gesetzt;
  return { ok: true, bestaetigt: anpassungId };
}

// --- Der Weg ohne Schreiben --------------------------------------------------
//
// Bis zum 2026-09-22 konnte eine Mietanpassung **nur** aus einem hochgeladenen
// Blatt entstehen: der einzige `insert` stand in `wendeAnpassungAn`, und davor
// stand die Sperre, dass das Mietverhaeltnis unter den Kandidaten **zu diesem
// Schreiben** stehen muss. Ohne Schreiben gab es keine Kandidaten.
//
// Das Datenmodell sah den Fall die ganze Zeit vor. Migration 0042 sagt zu
// `beleg_id` woertlich: "Null heisst: von Hand eingetragen." Herstellen konnte
// den Zustand nichts. → Issue #209, ADR 0156
//
// Der Vermieter setzte sein Schreiben also ausserhalb auf, schickte es ab und
// lud es danach bei sich selbst hoch, damit die Software liest, was er zehn
// Minuten vorher getippt hatte. Oder er trug nur die neue Zahl als Stufe ein
// und verlor Anlass und Zustimmungsstand.
//
// **Das Schreiben erzeugt dieser Weg nicht.** Vorlage, Entwurf, Freigabe und
// Versand sind nach AGENTS.md ein eigener Bereich, und den eroeffnet nur eine
// ausdrueckliche Entscheidung. → ADR 0111

/** Was der Vermieter eintraegt, wenn kein Blatt dazu vorliegt. */
export type Anpassungseingabe = {
  mietverhaeltnis_id: string;
  anlass: Anlass;
  /** JJJJ-MM-TT. Ab diesem Tag gelten die neuen Betraege. */
  gilt_ab: string;
  kaltmiete_neu_cent: number | null;
  vorauszahlung_betriebskosten_neu_cent: number | null;
  vorauszahlung_heizkosten_neu_cent: number | null;
};

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Was an der Eingabe fehlt. Alle Maengel auf einmal, nicht der erste.
 *
 * Rein und ohne Datenbank, damit sie sich ohne Uebungsdatenbank pruefen
 * laesst — dasselbe Muster wie `maengel()` in `bestaetigen.ts`.
 */
export function anpassungsmaengel(eingang: Anpassungseingabe): string[] {
  const gefunden: string[] = [];

  if (typeof eingang.mietverhaeltnis_id !== 'string' || eingang.mietverhaeltnis_id === '') {
    gefunden.push('mietverhaeltnis_id ist erforderlich.');
  }
  if (!ANLAESSE.includes(eingang.anlass)) {
    gefunden.push(`anlass ist unbekannt: ${String(eingang.anlass)}.`);
  }
  if (typeof eingang.gilt_ab !== 'string' || !DATUM.test(eingang.gilt_ab)) {
    gefunden.push('Der Tag, ab dem die neue Miete gilt, fehlt oder ist kein Datum.');
  }

  const betraege = [
    ['kaltmiete_neu_cent', eingang.kaltmiete_neu_cent],
    ['vorauszahlung_betriebskosten_neu_cent', eingang.vorauszahlung_betriebskosten_neu_cent],
    ['vorauszahlung_heizkosten_neu_cent', eingang.vorauszahlung_heizkosten_neu_cent],
  ] as const;
  for (const [name, wert] of betraege) {
    if (wert === null) continue;
    // Regel 1: ganze Cent. Eine Fliesskommazahl hier waere eine Miete, die
    // sich nicht mehr verlustfrei rechnen laesst. → ADR 0004
    if (!Number.isSafeInteger(wert) || wert < 0) {
      gefunden.push(`${BETRAGSNAME[name]} ist kein Betrag in Euro ab 0,00 €.`);
    }
  }
  /* Dieselbe Aussage wie die Bedingung `ma_aendert_etwas` in Migration 0042,
     hier noch einmal: eine Anpassung, die nichts anpasst, ist keine. Die
     Datenbank faengt es auch, aber mit einer Meldung, die dem Vermieter
     nichts sagt. */
  if (betraege.every(([, wert]) => wert === null)) {
    gefunden.push('Mindestens einer der drei Beträge muss gesetzt sein.');
  }
  return gefunden;
}

/**
 * Eine Mietanpassung, die der Vermieter selbst eintraegt.
 *
 * Schreibt dieselbe Zeile wie `wendeAnpassungAn`, nur mit `beleg_id: null`
 * und ohne `schreiben_datum` — es gibt kein Schreiben, von dem ein Datum
 * kaeme.
 *
 * **Die alten Betraege kommen aus dem Bestand, nicht aus einer Eingabe.**
 * Beim Belegweg stehen sie auf dem Blatt und koennen davon abweichen, was
 * gespeichert ist; hier gibt es kein Blatt, also ist der Bestand die einzige
 * Quelle. Genommen wird, was **am Stichtag** gilt, nicht was heute gilt: wer
 * eine Anpassung nachtraegt, deren Stichtag zurueckliegt, meint den Betrag
 * von damals.
 *
 * Der Zustimmungsstand kommt aus dem Anlass und nicht aus einer Eingabe.
 * Genau einer von sechs verlangt eine Zustimmung, und das ist keine Frage,
 * die dem Vermieter gestellt werden muss. → `zustimmungsstand`, ADR 0119
 */
export async function legeAnpassungAn(
  angemeldet: Angemeldet,
  objektId: string,
  eingang: Anpassungseingabe,
): Promise<{ ok: true; mietanpassung_id: string } | Fehler> {
  const maengel = anpassungsmaengel(eingang);
  if (maengel.length > 0) {
    return fehler('rumpf_ungueltig', maengel.join(' '), 'mietanpassung');
  }

  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return baeume;
  const haus = baeume.objekte.find((o) => o.id === objektId);
  if (!haus) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const imHaus = haus.einheiten.flatMap((e) => e.mietverhaeltnisse);
  if (imHaus.length === 0) {
    return absage('zustand_unmoeglich', 'kein_mietverhaeltnis_im_objekt', {});
  }

  /* Dieselbe Sperre wie im Belegweg und aus demselben Grund: eine falsch
     zugeordnete Anpassung aendert die Miete eines **fremden** Mieters, und
     auffallen wuerde es erst bei seiner naechsten Abrechnung. Ohne diese
     Zeile genuegte eine fremde Kennung im Rumpf. */
  const mv = imHaus.find((m) => m.id === eingang.mietverhaeltnis_id);
  if (!mv) {
    return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis_id');
  }

  const gespeichert = bestandAm(mv, eingang.gilt_ab);
  return trageAnpassungEin(angemeldet, {
    mietverhaeltnisId: eingang.mietverhaeltnis_id,
    // Der Kern der Sache. → Migration 0042, ADR 0156
    belegId: null,
    anlass: eingang.anlass,
    giltAb: eingang.gilt_ab,
    schreibenDatum: null,
    neu: {
      kaltmiete_cent: eingang.kaltmiete_neu_cent,
      vorauszahlung_betriebskosten_cent: eingang.vorauszahlung_betriebskosten_neu_cent,
      vorauszahlung_heizkosten_cent: eingang.vorauszahlung_heizkosten_neu_cent,
    },
    alt: gespeichert,
    zustimmung: zustimmungsstand(eingang.anlass),
    bisher: gespeichert,
  });
}
