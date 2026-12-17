// Aus dem bestaetigten Vorschlag wird ein Mietverhaeltnis.
//
// Warum es das gibt. Seit ADR 0089 macht der Server aus einem gelesenen
// Mietvertrag einen Vorschlag, und seit ADR 0091 sieht der Vermieter ihn.
// Danach war Schluss: er tippte dieselben Werte, die vor ihm auf dem Schirm
// standen, von Hand in "Haeuser" und "Mieter". Das ist der offene Punkt aus
// ADR 0089 und die Haelfte von Issue #40, die noch fehlte.
//
// **Das ist nicht die Route, die ADR 0089 verworfen hat.** Jene haette aus dem
// Beleg allein Haus, Wohnung und Mietverhaeltnis abgeleitet — sie haette raten
// muessen, und das verbietet Regel 8. Diese hier raet nichts: jeder Wert kommt
// aus dem Rumpf der Anfrage, also aus dem, was der Vermieter gesehen und
// bestaetigt hat. Der Vorschlag ist die Vorlage, die Bestaetigung ist die
// Handlung, und erst sie legt an. Siehe ADR 0092.
//
// Zwei Dinge nennt der Server deshalb ausdruecklich nicht:
//
//   Das Haus. Ob dieser Vertrag zu einem vorhandenen gehoert oder zu einem
//   neuen, entscheidet der Vermieter. Der Vorschlag nennt einen Kandidaten
//   (`objekt_vorschlag`), die Anfrage nennt die Wahl.
//
//   Die Wohnung. Seit ADR 0213 schlaegt der Vorschlag eine vor
//   (`einheit_vorschlag`), aber auch hier nennt die Anfrage die Wahl. Wer
//   nichts nennt, bekommt eine neue Wohnung.
//
// **Kommt der Vertrag an eine Wohnung mit Mietverhaeltnissen**, loest das
// neuere das aeltere ab, ohne nach dem Auszug zu fragen (ADR 0213, Punkt 4):
// der Vormieter endet am Tag vor dem Einzug, oder dieser Vertrag endet vor dem
// Einzug seines Nachfolgers. Aendert sich dabei ein Ende, legt der Server nur
// an, wenn `zusammenlegung_bestaetigt` mitkommt -- dieselbe Form wie das
// Haekchen fuer zwei Haeuser an einer Anschrift (ADR 0147). Ohne sie antwortet
// er mit dem Satz, der zu bestaetigen ist.
//
// **Ist der Mieter schon ausgezogen** (`auszug`, ADR 0223), gibt es einen Weg
// auch ohne erkannten Nachfolger. Der Auszug gilt wie der Einzug eines
// Nachfolgers am Tag danach: liegt dieser Tag vor dem Stichtag, wird der
// Vertrag als frueherer abgelegt; am Stichtag oder danach fragt die
// Oberflaeche, ob fuer diese Zeit noch etwas offen sein kann -- bei Ja
// entsteht das Mietverhaeltnis mit dem Auszug als Ende, bei Nein wird
// abgelegt. Ob die Frage noetig ist, sagt der Server (`auszug_frage`),
// gefragt wird dort.
//
// **Kommen Erhoehungen mit** (`mietanpassungen`, ADR 0226), entstehen sie nach
// dem Mietverhaeltnis als Anpassungen mit Stufen, und die Schreiben gehoeren
// danach zu dessen Objekt. Ganz oder gar nicht: scheitert eine, wird das
// Angelegte zurueckgebaut, und es entsteht nichts.
//
// **Nicht jede Uebernahme hat einen Menschen gesehen** (ADR 0206). Ist jedes
// Pflichtfeld klar gelesen, uebernimmt die Oberflaeche ohne Pruefbildschirm
// und sagt es mit `angesehen: false`. Der Server nimmt das nur an, wenn er an
// der gespeicherten Lesung selbst zum selben Schluss kommt. Seit ADR 0329 ist
// der Vertrag dann mit der Uebernahme geprueft; am Blatt steht dazu der
// Vermerk, dass kein Mensch die Werte gesehen hat. Ein Vertrag aus der Zeit
// davor kann noch ungeprueft sein: er wird spaeter bestaetigt, beim
// Wiedereinstieg auf dem Pruefbildschirm oder am Abschluss
// (`bestaetigeVertrag`), und bis dahin rechnet keine Abrechnung mit seinem
// Mietverhaeltnis.
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers.

import { hausOhnePruefseiteVertrag, type Hauserkennung, vereinheitlichteAnschrift } from '../anschrift.ts';
import { nameTrifft } from '../mietername.ts';
import { satzZu } from '../meldungen.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { unklarePflichtfelderVertrag, pflichtfelderVertrag } from '../lesezustand.ts';
import { auszugspruefung, grenzeDesHauses, planeZusammenlegung, type Zusammenlegung } from '../beleg/wiedererkennung.ts';
import { grenzeDesObjekts } from './abrechnungsjahr.ts';
import { auszugAusAbrechnung } from './vormieter.ts';
import {
  angesehenAngabe, halteFest, ungesehenerAbgleich, vergleicheVertrag, vertragseingangAusBestand, zweiterAbgleich,
} from './feldabgleich.ts';
import { bestaetigeAbrechnung } from './eigene-abrechnung.ts';
import {
  einheitsmaengel, ladeObjektbaeume, legeMietverhaeltnisAn, legeObjektAn, mietverhaeltnismaengel, raeumeMieterAuf,
  vermerkeAnDieWohnung,
} from './stammdaten.ts';
import { gemeinsamerBetrag } from '../vorauszahlung-gemeinsam.ts';
import { dateilageZu } from './dieselbe-datei.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import {
  einheitHaeltAn, felderNachAntworten, ladeVertragsfelder, vermerkeOhneSachen, vertragsrueckfragen,
  type Vertragsfeld, type Vertragsrueckfragen, type Vorschlagsmieter,
} from './vertragsvorschlag.ts';
import { mehrheitZu } from './vertragsordnung.ts';
import { istFremderVertrag } from './fremde-vertraege.ts';
import { merkeBriefe, vermerkeSchreiben, type Liegengeblieben } from './mietanpassung.ts';
import {
  beantworteteWerte, doppelBejaht, endeUnklar, GARAGE_MIT_BLICK, personUnklar, wohnungBejaht, wohnungsantwortDeckt,
} from '../rueckfragen.ts';
import {
  abwahlmaengel, anfangAusFeldern, anpassungenZumVertrag, bereiteAnpassungenVor, bestaetigungsmaengel,
  type AngewendeteErhoehung, type Anpassungsbestaetigung,
} from './vertragsanpassungen.ts';
import { betragsfragen, eingegebeneBetraege } from '../betragsherkunft.ts';
import { klaereBetraege, mitErsterHerkunft, vermerkeHerkunft, wendeMitHandAn } from './betragsherkunft.ts';
import { setzeUmlageAusVertrag } from './umlagevereinbarung.ts';
import {
  halteZuordnungFest, heute, klareWohnungsnummer, mieterName, mietzeitenAus, personenDesVertrags, zuordnungAusBestand,
  mehrheitszeile, zuordnungszeilen, type Zuordnungsvorschlag,
} from './wiedererkennung.ts';
import {
  dokumentartText,
  type Betragsangabe, type ErhoehungVonHand, type UeberschreibbarerBetrag,
  type Einheitseingabe, type Fehler, type MaengelGefunden,
  type Mietverhaeltniseingabe, type NichtKlarGelesen, type Objekt, type Objekteingabe,
  type UebernahmeBestaetigt, type Wohnungserkennung,
} from '../vertrag.ts';
import {
  alsGaragenmietverhaeltnis, bestandFuerVertrag, garagenmaengel, istGarage, istGaragenvertrag, type Garageneingabe,
} from '../garage.ts';
import { verbindungZumGaragenvertrag } from './garage.ts';
import { beendeMietverhaeltnis } from './mietende.ts';
import { heizungAnDerEinheit } from './zentralheizung.ts';

/**
 * Was der Vermieter bestaetigt hat.
 *
 * Bewusst **nicht** der Vorschlag selbst: der Server liest ihn nicht noch
 * einmal ein und nimmt auch nicht an, dass die Werte unveraendert geblieben
 * sind. Was hier ankommt, ist das Ergebnis der Pruefung — berichtigt, wo der
 * Vermieter berichtigt hat.
 */
export type Uebernahmeeingabe = {
  /**
   * Das Haus, an das die Wohnung kommt. Null heisst: ein neues anlegen, und
   * dann steht in `objekt`, womit.
   */
  objekt_id?: string | null;
  /** Die Angaben des neuen Hauses. Nur noetig, wenn `objekt_id` fehlt. */
  objekt?: Omit<Objekteingabe, 'einheiten'> | null;
  /**
   * Die Wohnung, an die das Mietverhaeltnis kommt. Null heisst: eine neue
   * anlegen, und dann steht in `einheit`, womit.
   */
  einheit_id?: string | null;
  /** Die Angaben der neuen Wohnung. Nur noetig, wenn `einheit_id` fehlt. */
  einheit?: Omit<Einheitseingabe, 'mietverhaeltnisse'> | null;
  /** Das Mietverhaeltnis. Immer noetig — es ist der Grund der ganzen Uebung. */
  mietverhaeltnis?: Mietverhaeltniseingabe | null;
  /**
   * Der Vermieter hat gesehen und bestaetigt, was beim Zusammenlegen mit den
   * Mietverhaeltnissen der Wohnung geschieht (`einheit_vorschlag.zusammenlegung`
   * im Vorschlag). Noetig, sobald sich dabei ein Ende aendert. ADR 0213.
   */
  zusammenlegung_bestaetigt?: boolean;
  /**
   * Der Mieter ist schon ausgezogen, an diesem Tag (JJJJ-MM-TT). Seit
   * ADR 0223, Issue #465: der Weg fuer einen Vertrag, der nicht mehr laeuft,
   * auch ohne erkannten Nachfolger. Das Datum kommt vom Vermieter und wird das
   * Ende des Mietverhaeltnisses, vor `mietverhaeltnis.ende`.
   *
   * Liegt der Tag danach vor dem Stichtag (ADR 0213, Punkt 4), wird nicht
   * uebernommen: die Antwort ist `frueherer_vertrag`, und der Vertrag geht
   * ueber `vertragFrueherAblegen`. Am Stichtag oder danach braucht es die
   * Antwort in `auszug_noch_offen`; ohne sie antwortet der Server mit
   * `auszug_frage` und dem Satz, den die Oberflaeche fragt. Leer gilt wie
   * nicht gesagt, ein Tag nach heute ist ein Mangel. Liegt der Auszug nach dem
   * Einzug eines Nachfolgers und wuerde angelegt (nach Ja), antwortet der
   * Server mit `ueberschneidung`, gleich wann der Nachfolger einzog.
   */
  auszug?: string | null;
  /**
   * Die Antwort auf die Frage, ob fuer die Zeit bis zum Auszug noch Rechnungen
   * kommen oder Zahlungen des Mieters offen sein koennen. Ja legt das
   * Mietverhaeltnis mit dem Auszug als Ende an; es gilt danach als nicht mehr
   * aktiv (`beendet`). Nein heisst: als frueheren Vertrag ablegen, und die
   * Uebernahme antwortet mit `frueherer_vertrag`. ADR 0223.
   */
  auszug_noch_offen?: boolean;
  /**
   * Der Mieter ist ausgezogen, der Tag ist unbekannt. Seit ADR 0336, Punkt 5,
   * Issue #913: das Auszugsdatum haelt die Einrichtung nicht mehr auf. Das
   * Mietverhaeltnis entsteht mit vorlaeufigem Ende: dem Tag vor dem Einzug
   * eines Nachfolgers, ohne Nachfolger dem Tag der Uebernahme, oder dem Ende
   * aus dem Vertrag, wenn es frueher liegt. Die Abrechnung fragt nach dem Tag,
   * wenn sie ihn braucht. Neben `auszug` ohne Wirkung: ein genannter Tag gilt.
   */
  auszug_unbekannt?: boolean;
  /**
   * Die Haeuser, die die Pruefseite kannte, als sie den Vorschlag geladen hat:
   * ihre Kennungen. Seit Issue #1395 (Weg 1, Lasse 2026-10-29). Waehlt der
   * Vermieter "neues Haus" und steht an derselben Anschrift schon eines, das
   * nicht in dieser Liste ist, hat er es nicht sehen koennen: der Vertrag
   * kommt in dieses Haus, als weitere Wohnung (ADR 0416). Ohne Liste gilt wie
   * bisher, was der Server zu Beginn der Anfrage las -- dann haengt das
   * Ergebnis davon ab, wie schnell die vorige Uebernahme fertig war.
   *
   * Eine Kennung und keine Uhrzeit: die Uhr des Browsers geht nicht mit der
   * der Datenbank, eine Liste hat keine Uhr.
   */
  bekannte_objekte?: string[] | null;
  /**
   * Betriebs- und Heizkosten stehen in einem Betrag (das Kaestchen auf der
   * Pruefseite, Issue #215). Dann waehlt der Server je Vorauszahlung nach
   * ADR 0344: das Betriebskostenfeld, wenn es einen Betrag traegt, sonst das
   * Heizkostenfeld; die Heizkosten tragen danach keinen eigenen Betrag, und
   * nichts wird zusammengezaehlt (`gemeinsamerBetrag`). Seit dem 2026-11-11
   * auch fuer jede Erhoehung aus `mietanpassungen` (Issue #1649,
   * `neueBetraegeDerErhoehung`): eine Erhoehung ohne Heizkostenbetrag ist
   * dann vollstaendig.
   */
  vorauszahlung_gemeinsam?: boolean;
  /**
   * Die Erhoehungen, die der Vermieter mit dem Vertrag bestaetigt: aus
   * `mietanpassungen` im Vertragsvorschlag, abgewaehlte fehlen, geaenderte
   * stehen geaendert da. Seit ADR 0226, Issue #470. Jede muss unter den
   * Schreiben stehen, die der Vorschlag zu diesem Vertrag nennt, und nach dem
   * Beginn gelten. Sie entstehen nach dem Mietverhaeltnis als Anpassungen mit
   * Stufen; ohne diese Liste entsteht aus keinem Schreiben eine Stufe.
   */
  mietanpassungen?: Anpassungsbestaetigung[] | null;
  /**
   * Die Briefe aus `mietanpassungen` im Vertragsvorschlag, die der Vermieter
   * ausdruecklich nicht mitnimmt, je `schreiben_id` (ADR 0392). Ein Brief,
   * der weder bestaetigt noch hier genannt ist, bleibt offen und erscheint
   * wieder; seine Datei gilt erst als geprueft, wenn jeder Brief eine
   * Mietanpassung hat oder abgewaehlt ist.
   */
  abgewaehlt?: string[] | null;
  /**
   * Je ersetztem Betrag (`kaltmiete_cent`, `vorauszahlung_betriebskosten_cent`,
   * `vorauszahlung_heizkosten_cent`) optional die Angabe, dass er sich seit
   * Vertragsbeginn geaendert hat: `{ geaendert_ab: JJJJ-MM-TT | null }`, null
   * fuer "weiss ich nicht". Seit ADR 0275, Issue #654. Ohne Angabe ist ein
   * Betrag, den der Vermieter anders eingetragen hat, als er gelesen wurde,
   * und den kein mitbestaetigtes Schreiben aendert, ein Lesefehler -- der
   * Server fragt nicht mehr. Die Antwortform aus ADR 0236 (`lesefehler`,
   * `erhoeht` mit `gilt_ab`) bleibt als Eingang erlaubt. Eine Angabe zu einem
   * Betrag, der nicht ersetzt ist, bleibt ungelesen.
   */
  ueberschrieben?: Partial<Record<UeberschreibbarerBetrag, Betragsangabe>> | null;
  /**
   * Ob ein Mensch die Werte gesehen hat. Falsch heisst: ohne Pruefbildschirm
   * uebernommen, weil jedes Pflichtfeld klar gelesen ist (ADR 0203). Der
   * Server prueft das selbst an der gespeicherten Lesung
   * (`ohneBlickVertrag`) und weist sonst mit `nicht_klar_gelesen` ab; das
   * Mietverhaeltnis entsteht dann ungeprueft (ADR 0206).
   *
   * Nach ADR 0206, Punkt 3 eine Pflichtangabe; seit dem 2026-10-10 weist der
   * Server eine fehlende ab (`ANGESEHEN_PFLICHT` in feldabgleich.ts). Im Typ
   * freiwillig, damit aeltere Nachbauten weiter uebersetzen.
   */
  angesehen?: boolean;
  /**
   * Nur bei einem Vertrag ueber eine Garage, also einer neuen Einheit mit der
   * Nutzung `garage` oder einer vorhandenen Garage (ADR 0346). `verbunden_mit`
   * nennt das Mietverhaeltnis der Wohnung desselben Mieters im selben Haus,
   * null heisst ausdruecklich keines (eine Garage an einen Nachbarn);
   * `betriebskostenpauschale_cent` ist die Pauschale im Monat, null oder 0
   * heisst: in der Miete enthalten. Fehlt `garage` oder eines seiner Felder,
   * gilt der Vorschlag (`garage` im Vertragsvorschlag): die Verbindung, wenn
   * genau ein Mietverhaeltnis passt, und die Pauschale aus dem Betrag, den der
   * Vertrag als Betriebskosten nennt. Angelegt wird ohne Vorauszahlung.
   */
  garage?: Garageneingabe | null;
};

export type Uebernommen = {
  ok: true;
  /** Der Kopf des Dokuments, das uebernommen wurde. */
  beleg_id: string;
  /** Das Haus, wie es danach dasteht — neu angelegt oder ergaenzt. */
  objekt: Objekt;
  einheit_id: string;
  mietverhaeltnis_id: string;
  /** Ob das Haus bei dieser Uebernahme entstanden ist. */
  objekt_neu: boolean;
  /** Ob die Wohnung bei dieser Uebernahme entstanden ist. */
  einheit_neu: boolean;
  /**
   * Das aeltere Mietverhaeltnis derselben Wohnung, dessen Ende dabei gesetzt
   * wurde. Null, wenn keines. ADR 0213.
   */
  vorgaenger_beendet: { mietverhaeltnis_id: string; ende: string } | null;
  /**
   * Der Auszug, der das Ende gesetzt hat, und die Antwort des Vermieters auf
   * die Frage, ob fuer die Zeit bis dahin noch etwas offen sein kann. Beide
   * null ohne Auszug. Sie stehen im Vermerk, damit ein Ende aus einem Auszug
   * von einem gelesenen zu unterscheiden bleibt. ADR 0223.
   */
  auszug: string | null;
  auszug_noch_offen: boolean | null;
  /**
   * Die mitbestaetigten Erhoehungen und die Anpassung, die aus jeder
   * entstanden ist -- null bei einer Bestaetigung, die nichts geaendert hat.
   * Leer ohne Erhoehungen. Seit ADR 0226.
   */
  mietanpassungen: AngewendeteErhoehung[];
  /**
   * Die Erhoehungen aus den Angaben "geaendert ab" in `ueberschrieben`, als
   * Mietanpassungen von Hand. Leer ohne. Seit ADR 0236, ausgeloest seit
   * ADR 0275 nur durch die Angabe.
   */
  von_hand: ErhoehungVonHand[];
  /**
   * Wie uebernommen wurde. Falsch: ohne Pruefbildschirm, der Vertrag ist
   * ungeprueft, bis ein Mensch ihn bestaetigt. ADR 0206.
   */
  angesehen: boolean;
};

export type Uebernahmeantwort =
  | Uebernommen | MaengelGefunden | Liegengeblieben | NichtKlarGelesen | Fehler;

/**
 * Warum ein Vertrag **nicht** ohne Pruefbildschirm uebernommen werden darf.
 * Leer heisst: er darf. Rein. ADR 0206, Punkt 4.
 *
 * Drei Gruende, in dieser Reihenfolge geprueft und alle auf einmal genannt:
 *
 * 1. **Die Anfrage traegt eine Antwort des Vermieters.** Eine bestaetigte
 *    Zusammenlegung, ein zweites Haus an einer belegten Anschrift, ein
 *    Auszug und die Antwort auf die Frage danach, und
 *    mitbestaetigte Erhoehungen sind Entscheidungen, die nur jemand treffen
 *    kann, der den Vertrag vor sich hat. Die Erhoehungen vor allem: sie
 *    vermerken ihre Schreiben als geprueft (`vermerkeSchreiben`).
 * 2. **Ein Pflichtfeld ist nicht klar gelesen**, an der gespeicherten Lesung
 *    und nach derselben Regel wie der Pruefbildschirm
 *    (`unklarePflichtfelderVertrag`). Ohne Lesung ist nichts klar.
 * 3. **Ein Pflichtfeld weicht von der Lesung ab.** Wer nichts angesehen hat,
 *    hat nichts berichtigt; ein anderer Wert als der gelesene heisst, dass
 *    doch jemand etwas geaendert hat, und dann gehoert die Uebernahme auf
 *    den Pruefbildschirm.
 *
 * Dazu, seit der Durchsicht von #509 am 2026-09-30: **Objekt und Einheit sind
 * die vorgeschlagenen.** `vorschlag` ist der Haus- und Wohnungsvorschlag, den
 * der Server selbst aus Lesung und Bestand bildet -- dieselbe Funktion wie im
 * Vertragsvorschlag (`zuordnungAusBestand`). Schlaegt er keines vor, muss die
 * Anfrage ein neues anlegen; schlaegt er eines vor, genau dieses. Sonst liesse
 * sich ein Vertrag ohne Blick an eine beliebige vorhandene Einheit haengen --
 * eine Wahl, die nur treffen kann, wer den Vertrag gesehen hat. Weicht schon
 * das Objekt ab, wird nach der Einheit nicht mehr gefragt: sie gehoert dann
 * zu einem anderen Objekt als der Vorschlag.
 *
 * Und seit Issue #729 (ADR 0294, Punkt 6): **dieselbe Grenze wie die
 * Abrechnung ohne Karte** (`hausOhnePruefseite`). Ein Objekt mit abweichender
 * Postleitzahl oder nur fast gleicher Strasse, ein nicht sicher erkanntes und
 * mehrere passende gehen ueber den Pruefbildschirm. Bis dahin nahm der Vertrag
 * jedes vorgeschlagene Objekt, und wo keines vorgeschlagen war, legte er ein
 * neues an, auch wenn eines mit derselben Strasse und Hausnummer im Bestand
 * stand. Neu angelegt wird ohne Blick nur noch, wenn es keinen Kandidaten
 * gibt (ADR 0206). `vorschlag.erkennung` fehlt nur in Faellen, die sie nicht
 * brauchen.
 *
 * Und seit Issue #740 (ADR 0294): **eine Einheit nur ohne Kandidaten neu.**
 * Erkennt die eine Regel fuer die Wohnung keine sicher, nennt aber eine
 * naechstliegende oder mehrere (`einheitHaeltAn`), haelt es an. Bis dahin
 * legte der Vertrag bei anderer Bezeichnung ("Wohnung 3" gegen "1. OG links")
 * ohne Blick still eine zweite Einheit an.
 *
 * Und seit Issue #744 (ADR 0297): **nach gezielten Rueckfragen**
 * (`rueckfragen`). Solange eine offen ist, haelt es an; braucht es die
 * Pruefseite, gilt keine Antwort, und es bleibt bei den Pruefungen wie
 * bisher. Sind alle beantwortet, gilt das beantwortete Objekt statt der
 * Grenze und statt des Vorschlags, die Einheit in diesem Objekt, nach "neu
 * anlegen" die Antwort zur Eigentuemergemeinschaft, und jedes beantwortete
 * Feld als klar gelesen mit dem Wert der Antwort. Die Anfrage muss genau diese
 * Werte tragen. Ohne Rueckfragen ist alles wie bisher.
 *
 * Und seit Issue #752: **Erhoehungsschreiben und fehlende Namen als Fragen.**
 * Ist zu einem Schreiben mit Ja geantwortet, muss die Anfrage genau die
 * bejahten Erhoehungen tragen, mit Stichtag und Betraegen wie gelesen
 * (`Vertragsrueckfragen.erhoehungen`), und keine andere; ohne Ja bleibt es
 * beim alten Satz. Fehlt einer weiteren Person ein Name und ist er
 * beantwortet, muss die Anfrage ihn genau so tragen. Ueber dieselbe Datei
 * entscheidet `uebernimmVertrag`, weil sie dort gelesen wird.
 */
export function ohneBlickVertrag(
  eingang: Uebernahmeeingabe,
  vorlage: { felder: Record<string, Vertragsfeld>; mieter: readonly Vorschlagsmieter[] } | null,
  vorschlag: {
    objekt: { objekt_id: string } | null;
    einheit: { einheit_id: string } | null;
    erkennung?: Hauserkennung;
    einheit_erkennung?: Wohnungserkennung | null;
  },
  rueckfragen: Vertragsrueckfragen | null = null,
): string[] {
  const gruende: string[] = [];
  // Braucht es die Pruefseite, gilt keine Antwort, und es bleibt bei den
  // Pruefungen unten wie ohne Rueckfragen: sie halten an, was unsicher ist.
  // So legt ein Vertrag ohne Kandidaten weiter ohne Blick neu an (ADR 0206),
  // auch wenn die Oberflaeche dafuer die Pruefseite zeigt (ADR 0149).
  const stand = rueckfragen !== null && rueckfragen.stand.weg !== 'pruefseite' ? rueckfragen.stand : null;
  if (stand !== null && stand.weg === 'fragen') {
    return stand.rueckfragen.filter((f) => f.antwort === null).map((f) => f.feld);
  }
  // Nach beantworteten Fragen zum Objekt: es gilt die Antwort.
  const objektfrage = stand !== null && rueckfragen!.klaerung.frage !== null ? rueckfragen!.klaerung : null;
  if (eingang.zusammenlegung_bestaetigt === true) {
    gruende.push('Eine Zusammenlegung bestätigt nur, wer den Vertrag gesehen hat.');
  }
  if (eingang.objekt?.anschrift_bestaetigt === true) {
    gruende.push('Ein zweites Objekt an derselben Anschrift bestätigt nur, wer den Vertrag gesehen hat.');
  }
  if (auszugAus(eingang.auszug) !== null || typeof eingang.auszug_noch_offen === 'boolean'
    || eingang.auszug_unbekannt === true) {
    gruende.push('Einen Auszug trägt nur ein, wer den Vertrag gesehen hat.');
  }
  // Bejahte Erhoehungen (Issue #752) gehen ohne Blick mit, aber nur genau
  // die, und nur so, wie sie gelesen sind. Sonst, wie bisher, nur mit Blick.
  const bejaht = stand !== null ? rueckfragen!.erhoehungen : [];
  if (bejaht.length > 0) {
    if (!gleicheErhoehungen(eingang.mietanpassungen ?? [], bejaht)) {
      gruende.push('Die Erhöhungen sind anders, als Sie sie auf die Rückfragen beantwortet haben.');
    }
  } else if ((eingang.mietanpassungen ?? []).length > 0) {
    gruende.push('Erhöhungen bestätigt nur, wer den Vertrag gesehen hat.');
  }
  if ((eingang.abgewaehlt ?? []).length > 0) {
    gruende.push('Schreiben wählt nur ab, wer den Vertrag gesehen hat.');
  }
  if (Object.keys(eingang.ueberschrieben ?? {}).length > 0) {
    gruende.push('Ob sich ein Betrag seit Vertragsbeginn geändert hat, sagt nur, wer den Vertrag gesehen hat.');
  }
  // Seit ADR 0390 (Punkt 5) die Grenze des Vertrags: eine nur fast gleiche
  // Strasse mit der Stufe `passt` haelt nicht mehr an.
  // Mit der beantworteten Anschrift neu gesucht (Durchsicht zu ADR 0390,
  // Befund 2): dann gilt diese Suche statt des Vorschlags aus der Lesung.
  const nachAnschrift = stand !== null ? rueckfragen!.nach_anschrift ?? null : null;
  const erkennung = nachAnschrift?.erkennung ?? vorschlag.erkennung;
  const grenze = erkennung && objektfrage === null ? hausOhnePruefseiteVertrag(erkennung) : null;
  if (grenze !== null && !grenze.darf) gruende.push(grenze.satz);
  const objektGewaehlt = eingang.objekt_id ?? null;
  const einheitGewaehlt = eingang.einheit_id ?? null;
  const objektSoll = objektfrage !== null ? objektfrage.objekt ?? null
    : nachAnschrift !== null ? nachAnschrift.haus?.objekt_id ?? null : vorschlag.objekt?.objekt_id ?? null;
  // Nach einer Antwort ist die Einheit die, die mit den Antworten gesucht ist.
  const einheitSoll = stand !== null && rueckfragen!.beantwortet
    ? rueckfragen!.einheit?.einheit_id ?? null : vorschlag.einheit?.einheit_id ?? null;
  if (objektGewaehlt !== objektSoll) {
    gruende.push(objektfrage !== null
      ? 'Das Objekt ist anders, als Sie es auf die Rückfrage beantwortet haben.'
      : 'Ein anderes Objekt als das vorgeschlagene wählt nur, wer den Vertrag gesehen hat.');
  } else if (einheitGewaehlt !== einheitSoll) {
    gruende.push('Eine andere Einheit als die vorgeschlagene wählt nur, wer den Vertrag gesehen hat.');
  } else if (einheitGewaehlt === null && einheitHaeltAn(
    rueckfragen !== null && rueckfragen.beantwortet ? rueckfragen.einheit_erkennung : vorschlag.einheit_erkennung,
  )) {
    // Neu angelegt wird ohne Blick nur ohne Kandidatin: das Objekt hat keine
    // Einheit, oder jede widerspricht eindeutig (ADR 0294, Punkt 6; #740). Gibt es eine naechstliegende oder
    // mehrere, sagt der Vermieter, ob es dieselbe ist.
    gruende.push('Welche Einheit der Vertrag meint, ist nicht sicher erkannt.');
  }
  // Bis zum 2026-10-10 stand hier die Probe auf die Folgefrage zur
  // Eigentuemergemeinschaft (ADR 0297). Seit ADR 0337 fragt die Vertragspruefung
  // nicht mehr danach; ein neues Objekt entsteht mit „noch offen“.
  if (vorlage === null) return [...gruende, 'lesung'];

  // Was die Oberflaeche nie ohne Blick schickt (`vertragOhneBlick`), haelt
  // auch der Server an, damit die Zusicherung nicht am Browser haengt
  // (ADR 0297, Durchsicht 1): Betraege in Mark, eine weitere Person ohne Namen.
  if (vorlage.felder.waehrung?.wert === 'DM') gruende.push('Die Beträge stehen in D-Mark.');
  // Ein fehlender Name gilt nach seiner Antwort (Issue #752), und die Anfrage
  // muss ihn genau so tragen. Ohne Antwort haelt er an wie bisher.
  gruende.push(...namensmaengel(eingang, vorlage.mieter, stand === null ? new Map() : beantworteteWerte(stand)));
  // Ende und weitere Personen nach ihrer Antwort (ADR 0345).
  gruende.push(...bestandsmaengel(
    eingang, vorlage.mieter, stand === null ? new Map() : beantworteteWerte(stand), vorlage.felder,
  ));

  // Die Felder, wie sie nach den Antworten gelten. Ohne Rueckfragen die Lesung.
  const felder = stand !== null && stand.rueckfragen.length > 0 ? felderNachAntworten(vorlage.felder, stand) : vorlage.felder;
  const wahl = {
    objektNeu: (eingang.objekt_id ?? null) === null,
    einheitNeu: (eingang.einheit_id ?? null) === null,
  };
  gruende.push(...unklarePflichtfelderVertrag(felder, wahl));
  const pflicht = new Set(pflichtfelderVertrag(wahl));
  const abweichend = vergleicheVertrag(felder, eingang, vorlage.mieter)
    .filter((z) => pflicht.has(z.feld) && z.ausgang !== 'bestaetigt')
    .map((z) => z.feld)
    .filter((f) => !gruende.includes(f));
  gruende.push(...abweichend);
  // Ein Betrag, der anders ist als gelesen, fragt nach seiner Herkunft
  // (ADR 0236) -- auch wenn er kein Pflichtfeld ist. Wer nichts angesehen
  // hat, hat nichts geaendert.
  if (eingang.mietverhaeltnis) {
    const geaendert = betragsfragen(
      anfangAusFeldern(vorlage.felder), eingegebeneBetraege(eingang.mietverhaeltnis), [],
      { fruehestens: eingang.mietverhaeltnis.beginn, spaetestens: eingang.mietverhaeltnis.beginn },
    ).map((f) => f.feld).filter((f) => !gruende.includes(f));
    gruende.push(...geaendert);
  }
  return gruende;
}

/**
 * Die Vorauszahlungen eines Mietverhaeltnisses nach der Regel fuer einen
 * gemeinsamen Betrag (ADR 0344). Rein. Ohne das Kaestchen unveraendert.
 */
export function mitGemeinsamemBetrag(mv: Mietverhaeltniseingabe, gemeinsam: boolean): Mietverhaeltniseingabe {
  if (!gemeinsam || !mv || !Array.isArray(mv.vorauszahlungen)) return mv;
  return {
    ...mv,
    vorauszahlungen: mv.vorauszahlungen.map((v) => ({
      ...v,
      betriebskosten_cent: gemeinsamerBetrag(v.betriebskosten_cent, v.heizkosten_cent).betriebskostenCent ?? 0,
      heizkosten_cent: 0,
    })),
  };
}

/**
 * Was an Ende und weiteren Personen ohne Blick nicht stimmt, nach den
 * Antworten auf die Fragen aus ADR 0345. Rein.
 *
 * - **Ende** (`ende`): die Anfrage traegt genau das beantwortete Ende; bei
 *   `keines` (leer) keines.
 * - **Weitere Person** (`mieter.N`, N wie im Feldabgleich): bei `stimmt` steht
 *   der gelesene Name unter den weiteren Personen der Anfrage, bei `anders`
 *   der genannte, bei `keines` der gelesene nicht. Verglichen wird der ganze
 *   Name, gross und klein gleich; die Reihenfolge der Anfrage zaehlt nicht,
 *   weil eine weggelassene Person die uebrigen verschiebt.
 *
 * Ohne Antwort haelt eine offene Frage schon vorher an (`stand.weg`). Kommt
 * statt der Fragen die Pruefseite, gilt keine Antwort; dann haelt hier an,
 * was gefragt worden waere (`felder`), wie bei `namensmaengel`.
 */
export function bestandsmaengel(
  eingang: Uebernahmeeingabe,
  mieter: readonly Vorschlagsmieter[],
  werte: ReadonlyMap<string, string>,
  felder: Readonly<Record<string, Vertragsfeld>> = {},
): string[] {
  const gruende: string[] = [];
  const mv = eingang.mietverhaeltnis;
  if (!werte.has('ende') && endeUnklar(felder)) gruende.push('ende');
  mieter.slice(1).forEach((m, i) => {
    if (!werte.has(`mieter.${i + 2}`) && personUnklar(m)) gruende.push(`mieter.${i + 2}`);
  });
  const ende = werte.get('ende');
  if (ende !== undefined && (mv?.ende ?? null) !== (ende === '' ? null : ende)) {
    gruende.push('Das Ende ist anders, als Sie es auf die Rückfrage beantwortet haben.');
  }
  // Die Kaltmiete, wo als Kaltmiete die Gesamtmiete gelesen war (Issue #1239):
  // ohne Antwort haelt sie an, und mit Antwort traegt die Anfrage genau sie.
  const kalt = werte.get('kaltmiete_cent');
  if (kalt === undefined && typeof felder.kaltmiete_cent?.statt_gesamtmiete === 'number') gruende.push('kaltmiete_cent');
  if (kalt !== undefined && (mv ? eingegebeneBetraege(mv).kaltmiete_cent : null) !== Number(kalt)) {
    gruende.push('Die Kaltmiete ist anders, als Sie sie auf die Rückfrage beantwortet haben.');
  }
  const haupt = mv?.mieter?.find((m) => m.rolle === 'hauptmieter') ?? mv?.hauptmieter;
  const name = (p: { vorname?: string | null; nachname?: string | null } | null | undefined) =>
    [p?.vorname, p?.nachname].map((s) => (s ?? '').trim()).filter(Boolean).join(' ').toLowerCase();
  const inAnfrage = new Set((mv?.mieter ?? []).filter((m) => m !== haupt).map(name));
  mieter.slice(1).forEach((m, i) => {
    const antwort = werte.get(`mieter.${i + 2}`);
    if (antwort === undefined) return;
    const gelesen = name(m);
    const stimmt = antwort === '' ? !inAnfrage.has(gelesen) : inAnfrage.has(antwort.trim().toLowerCase());
    if (!stimmt) gruende.push('Die Personen sind anders, als Sie sie auf die Rückfragen beantwortet haben.');
  });
  return [...new Set(gruende)];
}

/**
 * Ob die Anfrage genau die bejahten Erhoehungen traegt: dieselben Schreiben,
 * jedes mit Stichtag und Betraegen wie gelesen. Rein. Issue #752.
 */
export function gleicheErhoehungen(
  eingang: readonly Anpassungsbestaetigung[],
  soll: readonly Anpassungsbestaetigung[],
): boolean {
  if (eingang.length !== soll.length) return false;
  return soll.every((s) => eingang.some((e) => e.beleg_id === s.beleg_id
    && (e.schreiben_id ?? e.beleg_id) === (s.schreiben_id ?? s.beleg_id) && e.gilt_ab === s.gilt_ab
    && (e.kaltmiete_neu_cent ?? null) === s.kaltmiete_neu_cent
    && (e.vorauszahlung_betriebskosten_neu_cent ?? null) === s.vorauszahlung_betriebskosten_neu_cent
    && (e.vorauszahlung_heizkosten_neu_cent ?? null) === s.vorauszahlung_heizkosten_neu_cent));
}

/**
 * Was an den Namen weiterer Personen ohne Blick nicht stimmt. Rein.
 * Issue #752.
 *
 * Fehlt einer Person ab der zweiten der Vor- oder Nachname (`mieter` wie
 * gelesen), haelt es an, solange die Frage danach nicht beantwortet ist
 * (`werte`, Feld `mieter.2.vorname` wie im Feldabgleich). Ist sie beantwortet,
 * muss die Person an derselben Stelle der Anfrage den Namen genau so tragen:
 * die weiteren Personen der Anfrage sind die ausser dem Hauptmieter, in ihrer
 * Reihenfolge, wie in `vergleicheVertrag`.
 */
export function namensmaengel(
  eingang: Uebernahmeeingabe,
  mieter: readonly Vorschlagsmieter[],
  werte: ReadonlyMap<string, string>,
): string[] {
  const mv = eingang.mietverhaeltnis;
  const haupt = mv?.mieter?.find((m) => m.rolle === 'hauptmieter') ?? mv?.hauptmieter;
  const weitere = (mv?.mieter ?? []).filter((m) => m !== haupt);
  let offen = false;
  let anders = false;
  mieter.slice(1).forEach((m, i) => {
    for (const teil of ['vorname', 'nachname'] as const) {
      if ((m[teil] ?? '').trim() !== '') continue;
      const soll = werte.get(`mieter.${i + 2}.${teil}`);
      if (soll === undefined) offen = true;
      else if ((weitere[i]?.[teil] ?? '').trim() !== soll) anders = true;
    }
  });
  return [
    ...(offen ? ['Bei einer weiteren Person fehlt der Vor- oder Nachname.'] : []),
    ...(anders ? ['Der Name einer weiteren Person ist anders, als Sie ihn auf die Rückfrage beantwortet haben.'] : []),
  ];
}

function nichtKlar(unklar: string[]): NichtKlarGelesen {
  return {
    ...absage('nicht_klar_gelesen', 'nicht_klar_gelesen', { gegenstand: 'mietvertrag' }),
    code: 'nicht_klar_gelesen',
    unklar,
  };
}

/**
 * Die Absage an eine Uebernahme ohne Blick fuer einen Vertrag, den der
 * Vermieter aus dem Archiv zurueckgeholt hat. Dieselbe Form wie `nichtKlar`,
 * damit die Oberflaeche wie dort den Pruefbildschirm zeigt; kein Feld ist
 * unklar. ADR 0227, Punkt 10.
 */
function zurueckgeholtOhneBlick(): NichtKlarGelesen {
  return {
    ...absage('nicht_klar_gelesen', 'aus_archiv_zurueckgeholt', {}),
    code: 'nicht_klar_gelesen',
    unklar: [],
  };
}

/**
 * Was ein Schritt des Rueckwegs nicht zuruecknehmen konnte: das neue Objekt,
 * weil noch ein Beleg daran haengt, und Schreiben, die sich nicht
 * zuruecksetzen liessen. Leer heisst: alles zurueck. ADR 0226, zweite
 * Durchsicht vom 2026-09-30.
 */
type Rueckstand = { objekt_bleibt?: boolean; schreiben?: string[] };

/**
 * Die Absage, wenn eine Uebernahme gescheitert ist und sich nicht ganz
 * zuruecknehmen liess. Rein. ADR 0226, zweite Durchsicht vom 2026-09-30.
 *
 * Bis dahin kam in diesem Fall der Serverfehler des Schritts, der gescheitert
 * war, und nach aussen der Satz "versuchen Sie es noch einmal"; stehen
 * geblieben waren dann das neue Objekt ohne Einheit und die Schreiben darin,
 * als geprueft und ohne Stufe. Der zweite Versuch hoerte "schon zu einer
 * Mietstufe geworden oder als erledigt vermerkt", und loeschte der Vermieter
 * das Objekt, gingen die Schreiben samt Lesung mit (`loescheObjekt` fragt
 * nicht nach Belegen, Migration 0001). Jetzt sagt die Absage, was stehen
 * geblieben ist, warum das Objekt nicht geloescht werden soll und was der
 * Vermieter tun kann; die Route vermerkt es im Protokoll.
 */
export function rueckbauabsage(
  kopfId: string,
  objekt: Pick<Objekt, 'id' | 'bezeichnung'>,
  objektBleibt: boolean,
  schreiben: readonly string[],
): Liegengeblieben {
  const name = `„${objekt.bezeichnung}“`;
  const eines = schreiben.length === 1;
  const saetze = ['Die Übernahme ist gescheitert und ließ sich nicht ganz zurücknehmen.'];
  if (objektBleibt) saetze.push(`Das neue Objekt ${name} ist ohne Einheit und ohne Mietverhältnis stehen geblieben.`);
  if (schreiben.length > 0) {
    saetze.push(`${eines ? 'Ein Schreiben steht' : `${schreiben.length} Schreiben stehen`} `
      + `${objektBleibt ? 'darunter' : `unter dem Objekt ${name}`} als geprüft, `
      + 'ohne dass eine Mietstufe daraus geworden ist.');
  }
  if (objektBleibt) {
    saetze.push(schreiben.length > 0
      ? `Entfernen Sie das Objekt nicht: ${eines ? 'das Schreiben würde' : 'die Schreiben würden'} mit ihm entfernt.`
      : 'Entfernen Sie es erst, wenn kein Dokument mehr darunter steht: ein Dokument würde mit ihm entfernt.');
  }
  saetze.push(`Übernehmen Sie den Vertrag noch einmal${objektBleibt ? ' in dieses Objekt' : ''}${schreiben.length > 0
    ? ` und tragen Sie die neuen Beträge ${eines ? 'aus dem Schreiben' : 'aus den Schreiben'} danach am `
      + 'Mietverhältnis von Hand ein.'
    : '.'}`);
  return {
    ...fehler('zustand_unmoeglich', saetze.join(' ')),
    stehen_geblieben: { beleg_id: kopfId, objekt_id: objekt.id, objekt_neu: objektBleibt, schreiben: [...schreiben] },
  };
}

/**
 * Was an der Bestaetigung fehlt.
 *
 * Alle Maengel auf einmal, wie in `stammdaten.ts` und `bestaetigen.ts`. Rein
 * und ohne Datenbank, damit ein Test ihn ohne Bestand durchspielen kann — was
 * hier schiefgeht, geht an der Form schief und nicht an einer Abfrage.
 *
 * Die Saetze zu Wohnung und Mietverhaeltnis kommen aus `stammdaten.ts` und
 * werden nicht nachgebaut: eine zweite Fassung waere die, die veraltet.
 */
export function uebernahmemaengel(eingang: Uebernahmeeingabe): string[] {
  const gefunden: string[] = [];
  if (!eingang || typeof eingang !== 'object') return ['Es wurde nichts geschickt.'];

  const objektId = eingang.objekt_id ?? null;
  const einheitId = eingang.einheit_id ?? null;

  if (objektId === null && !eingang.objekt) {
    gefunden.push(
      'Es fehlt das Objekt: weder ist ein vorhandenes gewählt, noch sind die Angaben '
        + 'eines neuen da.',
    );
  }
  if (objektId !== null && eingang.objekt) {
    gefunden.push(
      'Es stehen zwei Objekte da, ein vorhandenes und ein neues. '
        + 'Nur eines von beiden.',
    );
  }
  // Eine Wohnung in einem Haus, das es noch nicht gibt, kann es nicht geben.
  // Das ist kein Randfall: es ist genau der Tippfehler, bei dem die Wohnung
  // eines anderen Hauses getroffen wuerde.
  if (objektId === null && einheitId !== null) {
    gefunden.push('Eine vorhandene Einheit kann nicht in einem neuen Objekt liegen.');
  }
  if (einheitId === null && !eingang.einheit) {
    gefunden.push(
      'Es fehlt die Einheit: weder ist eine vorhandene gewählt, noch sind die Angaben '
        + 'einer neuen da.',
    );
  }
  if (einheitId !== null && eingang.einheit) {
    gefunden.push(
      'Es stehen zwei Einheiten da, eine vorhandene und eine neue. '
        + 'Nur eine von beiden.',
    );
  }

  if (eingang.einheit) gefunden.push(...einheitsmaengel(eingang.einheit as Einheitseingabe, 'Die Einheit'));

  if (!eingang.mietverhaeltnis) gefunden.push('Es fehlt das Mietverhältnis.');
  else gefunden.push(...mietverhaeltnismaengel(eingang.mietverhaeltnis, 'Das Mietverhältnis'));

  gefunden.push(...auszugsmaengel(eingang.auszug, eingang.mietverhaeltnis?.beginn));

  // Die Erhoehungen gegen Beginn und Ende, wie sie hier dastehen. Ein Ende,
  // das erst die Zusammenlegung setzt, prueft die Uebernahme danach noch
  // einmal. ADR 0226.
  gefunden.push(...bestaetigungsmaengel(
    eingang.mietanpassungen,
    eingang.mietverhaeltnis?.beginn,
    auszugAus(eingang.auszug) ?? eingang.mietverhaeltnis?.ende ?? null,
  ));
  gefunden.push(...abwahlmaengel(eingang.abgewaehlt, eingang.mietanpassungen));

  return gefunden;
}

/**
 * Das Auszugsdatum aus der Eingabe. Leer ist dasselbe wie nicht gesagt: ein
 * leeres Datumsfeld der Oberflaeche heisst, der Mieter ist nicht ausgezogen
 * (Durchsicht vom 2026-09-29). Was keine Zeichenkette ist, geht als Text
 * weiter und scheitert an der Form.
 */
function auszugAus(wert: unknown): string | null {
  if (wert === null || wert === undefined) return null;
  if (typeof wert !== 'string') return String(wert);
  return wert.trim() === '' ? null : wert.trim();
}

/**
 * Was am Auszugsdatum nicht stimmt: keine Form JJJJ-MM-TT, oder vor dem
 * Beginn. Kein Datum ist kein Mangel -- dann ist der Mieter nicht ausgezogen.
 * Ob es nach heute liegt, sagt `auszugspruefung`, weil nur sie die Uhr hat.
 * ADR 0223.
 */
function auszugsmaengel(wert: unknown, beginn: string | null | undefined): string[] {
  const auszug = auszugAus(wert);
  if (auszug === null) return [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(auszug)) return ['Der Auszug ist kein Datum.'];
  if (typeof beginn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(beginn) && auszug < beginn) {
    return [satzZu('auszug_vor_mietbeginn', {})];
  }
  return [];
}

/**
 * Was ein Auszug fuer die Uebernahme heisst. ADR 0223.
 *
 * Null: anlegen, mit dem Auszug als Ende. Sonst die Absage: ein Auszug nach
 * heute als Mangel; ein Auszug, dessen Folgetag vor dem Stichtag liegt, und
 * die Antwort Nein als `frueherer_vertrag`; ohne Antwort `auszug_frage` mit
 * dem Satz, den die Oberflaeche fragt.
 */
function auszugsabsage(
  auszug: string,
  nochOffen: boolean | undefined,
  tag: string,
  /** Die Grenze des Hauses (ADR 0336). */
  grenze: string,
): Fehler | null {
  const pruefung = auszugspruefung(auszug, tag, grenze);
  if (pruefung.art === 'zukunft') return alsMaengel([pruefung.satz]);
  if (pruefung.art === 'ablegen') return fehler('frueherer_vertrag', pruefung.satz);
  if (nochOffen === true) return null;
  if (nochOffen === false) {
    return fehler(
      'frueherer_vertrag',
      'Für die Zeit bis zum Auszug ist nach Ihrer Angabe nichts mehr offen. '
        + 'Der Vertrag wird als früherer Mietvertrag abgelegt und nicht übernommen.',
    );
  }
  return fehler('auszug_frage', pruefung.satz, 'auszug_noch_offen');
}

function alsMaengel(gefunden: string[]): MaengelGefunden {
  return {
    ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
    code: 'angaben_unvollstaendig',
    maengel: gefunden,
  };
}

/**
 * Aus einem bestaetigten Vertragsvorschlag Haus, Wohnung und Mietverhaeltnis.
 *
 * Ist die Kennung die einer Folgeseite, wird der Kopf genommen — das Ergebnis
 * des Lesens steht dort (ADR 0088), und dort wird auch der Haken gesetzt.
 *
 * Drei Dinge passieren, in dieser Reihenfolge:
 *
 * 1. Das Angelegte entsteht. Bei einem neuen Haus ueber `legeObjektAn`, das
 *    seinen eigenen Rueckbau mitbringt: geht ein Schritt schief, faellt das
 *    ganze Haus, und niemand sieht ein halbes in der Liste.
 * 2. Das Mietverhaeltnis bekommt seinen Beleg. Erst danach, weil es die
 *    Kennung vorher nicht gibt.
 * 3. Der Beleg wird als geprueft vermerkt. Zuletzt, weil er die Aussage ist:
 *    "hier ist etwas daraus entstanden". Stuende er vorn und der Rest
 *    scheiterte, behauptete er etwas Falsches.
 */
export async function uebernimmVertrag(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: Uebernahmeeingabe,
): Promise<Uebernahmeantwort> {
  const { client } = angemeldet;

  // Die Haeuser zu Beginn der Anfrage, als erstes gelesen (ADR 0416, Punkt 5):
  // ein Haus, das danach entsteht, nimmt bei "neues Haus" den Vertrag auf.
  // Nicht aus `bestand` weiter unten: bis dahin laufen mehrere Abfragen, und
  // eine gleichzeitige Uebernahme konnte ihr Haus schon anlegen, bevor diese
  // es zu Beginn las. Dann galt es als vorher vorhanden, und TF11 stand als
  // Rueckfrage da statt mit beiden Wohnungen in einem Haus (Issue #1320).
  const [geholt, zuBeginn] = await Promise.all([
    ladeVertragskopf(angemeldet, belegId),
    (eingang.objekt_id ?? null) === null
      ? client.from('objekt').select('id').eq('benutzer_id', angemeldet.benutzerId)
      : null,
  ]);
  if (!geholt.ok) return geholt;
  if (zuBeginn?.error) return fehler('serverfehler', `Anschriften lesen: ${zuBeginn.error.message}`);
  const kopfId = geholt.kopfId;

  const gefunden = uebernahmemaengel(eingang);
  if (gefunden.length) return alsMaengel(gefunden);

  const angabe = angesehenAngabe(eingang.angesehen);
  if (!angabe.ok) return angabe;
  const angesehen = angabe.angesehen;

  // Ein Vertrag, den der Vermieter aus dem Archiv zurueckgeholt hat, geht nie
  // ohne Pruefbildschirm durch (ADR 0227, Punkt 10): auch die Uebernahme ohne
  // Blick ist ein Schluss der Software, den er nicht ansieht. Vor allem
  // anderen, was etwas anlegt; die Oberflaeche zeigt dann den Pruefbildschirm.
  if (!angesehen && geholt.zurueckgeholt) return zurueckgeholtOhneBlick();

  // Der Mieter ist schon ausgezogen (ADR 0223): liegt der Tag danach vor dem
  // Stichtag, wird abgelegt, sonst entscheidet die Antwort des Vermieters. Der
  // Auszug ist dann das Ende, und alles Weitere -- Zusammenlegung, Anlegen --
  // rechnet mit ihm.
  const tag = heute();
  // Die Grenze richtet sich nach dem Abrechnungsjahr des Hauses, bei einem
  // neuen Haus zwei Jahre vor heute (ADR 0336, Punkt 1).
  const grenze = await grenzeDesObjekts(angemeldet, eingang.objekt_id ?? null, tag);
  const auszug = auszugAus(eingang.auszug);
  if (auszug !== null) {
    const absage = auszugsabsage(auszug, eingang.auszug_noch_offen, tag, grenze);
    if (absage) return absage;
  }

  // Aus einem Vertrag entsteht keine Stufe der Personenzahl (ADR 0338,
  // Punkt 1): die Zahl bei Einzug ist fuer jede spaetere Abrechnung ihr
  // aeltester Stand, und gefragt wird sie bei der Abrechnung. Schickt die
  // Pruefseite noch eine, faellt sie hier weg; eine Zahl, die der Vertrag
  // nennt, bleibt an der Lesung.
  // Ein gemeinsamer Betrag nach der einen Regel (ADR 0344): nie gar keine
  // Vorauszahlung, wenn eines der Felder einen Betrag traegt.
  const gelesenesMv = {
    ...mitGemeinsamemBetrag(eingang.mietverhaeltnis as Mietverhaeltniseingabe, eingang.vorauszahlung_gemeinsam === true),
    personenzahlen: [],
  };
  // Ausgezogen, Tag unbekannt (ADR 0336, Punkt 5): ohne Nachfolger endet es
  // vorlaeufig mit dem Tag der Uebernahme, es sei denn, der Vertrag nennt ein
  // frueheres Ende. Mit Nachfolger setzt die Zusammenlegung unten den Tag vor
  // dessen Einzug.
  const unbekannt = auszug === null && eingang.auszug_unbekannt === true;
  const vertragsende = gelesenesMv.ende ?? null;
  const vorlaeufigBisHeute = unbekannt && (vertragsende === null || vertragsende >= tag);
  const mv = auszug !== null ? { ...gelesenesMv, ende: auszug } : gelesenesMv;
  // Die Etage geht nicht mehr in die Einheit (ADR 0390, Issue #911): sie ist
  // nur ein Hilfsmittel zur Lage, und gelesen stand dort "21. Obergeschoss",
  // das niemand sah und niemand berichtigte. Die Spalte bleibt leer; wo die
  // Erkennung das Geschoss braucht, nimmt sie es aus der Lage.
  const einheit = eingang.einheit
    ? { ...(eingang.einheit as Omit<Einheitseingabe, 'mietverhaeltnisse'>), etage: null }
    : null;
  const objektNeu = (eingang.objekt_id ?? null) === null;
  const einheitNeu = (eingang.einheit_id ?? null) === null;

  // Der Vorschlag, den der Vermieter gesehen hat -- **vor** dem Anlegen
  // geholt, damit der Feldabgleich (ADR 0173) gegen dieselbe Lesung laeuft,
  // die den Bildschirm gefuellt hat. Ohne Lesung gibt es nichts zu
  // vergleichen und keinen Grund abzubrechen: die Uebernahme nimmt, was der
  // Vermieter schickt, und liest den Vorschlag fuer sich selbst nicht.
  const vorlage = await ladeVertragsfelder(client, kopfId);

  // Der Bestand vor dem Anlegen. Aus ihm entsteht derselbe Haus- und
  // Wohnungsvorschlag, den der Bildschirm gezeigt hat -- fuer die Messung
  // (ADR 0213, Punkt 6) und fuer die Uebernahme ohne Blick, die nur an ihn
  // darf --, und aus ihm liest die Zusammenlegung die Mietverhaeltnisse der
  // gewaehlten Wohnung.
  const bestand = await ladeObjektbaeume(angemeldet);
  if (!bestand.ok) return bestand;
  // Wie im Vorschlag: ein Garagenvertrag sieht nur Garagen, ein
  // Wohnungsvertrag keine (ADR 0346).
  const sicht = bestandFuerVertrag(
    bestand.objekte, vorlage.ok && istGaragenvertrag(vorlage.felder), vorlage.ok ? vorlage.felder.nutzungsart?.wert : null,
  );
  const vorher: Zuordnungsvorschlag = vorlage.ok
    ? zuordnungAusBestand(
      sicht, vorlage.felder, tag, personenDesVertrags(vorlage.mieter, vorlage.felder), kopfId,
    )
    : { objekt: null, einheit: null };

  // Der Vorschlag der Mehrheit fuer die Strasse, wie der Bildschirm ihn gezeigt
  // hat (ADR 0235). Er steht nur, solange es fuer das Haus keines im Bestand
  // gibt, und danach nicht mehr -- also hier, vor dem Anlegen, und nur fuer die
  // Messung nach einer Wahl, die ein Mensch getroffen hat.
  const mehrheit = angesehen && vorher.objekt === null ? await mehrheitZu(angemeldet, kopfId) : null;

  // Ohne Blick eines Menschen nur, wenn der Server selbst zum selben Schluss
  // kommt -- an der Lesung, die hier eben geholt wurde, und an dem Haus- und
  // Wohnungsvorschlag daraus (ADR 0206, Punkt 4; Durchsicht von #509). Vor
  // allem anderen, was etwas anlegt.
  // Ob die Antwort auf die Frage nach derselben Wohnung die Zusammenlegung
  // traegt (ADR 0351, Frage 29): nur ohne Blick, nur fuer genau diese Wohnung.
  let perWohnungsantwort = false;
  if (!angesehen) {
    // Die gezielten Rueckfragen (ADR 0297), an denselben Antworten, die der
    // Vorschlag zeigt. Die Objekte nur mit ihrer Kennung: ob eine Antwort ein
    // Objekt zur Wahl nennt, haengt nicht am Namen.
    // Dieselbe Datei und die Erhoehungsschreiben, wie der Vorschlag sie
    // nennt: beides sind seit Issue #752 Fragen, und ihre Antworten gelten nur
    // fuer dieselben Dokumente.
    // Das zuerst hochgeladene Exemplar fragt nicht, solange kein anderes
    // zaehlt (ADR 0365, Punkt 4).
    const lage = await dateilageZu(client, kopfId);
    const doppel = lage.sperrt ? lage.hinweis : null;
    const anpassungen = vorlage.ok
      ? await anpassungenZumVertrag(
        angemeldet, kopfId, bestand.objekte, anfangAusFeldern(vorlage.felder), tag, vorher.objekt?.objekt_id ?? null,
      )
      : [];
    const rueckfragen = vorlage.ok ? vertragsrueckfragen({
      felder: vorlage.felder,
      mieter: vorlage.mieter,
      objekte: sicht,
      haeuser: bestand.objekte.map((o) => ({ objekt_id: o.id, name: o.bezeichnung })),
      zuordnung: vorher,
      tag,
      personen: personenDesVertrags(vorlage.mieter, vorlage.felder),
      kopfId,
      antworten: vorlage.antworten,
      // Was die Anfrage selbst traegt, prueft `ohneBlickVertrag` an ihr.
      zurueckgeholt: false,
      mietanpassungen: 0,
      // Laesst sich die Liste nicht lesen, gibt es keine Frage und kein Ja:
      // mitgeschickte Erhoehungen weist `ohneBlickVertrag` dann ab.
      anpassungen: Array.isArray(anpassungen) ? anpassungen : [],
      lesung: true,
      doppel,
    }) : null;
    const unklar = ohneBlickVertrag(eingang, vorlage.ok ? vorlage : null, vorher, rueckfragen);
    perWohnungsantwort = rueckfragen !== null && rueckfragen.stand.weg === 'ohne_pruefseite'
      && wohnungBejaht(rueckfragen.stand) && rueckfragen.einheit?.einheit_id === (eingang.einheit_id ?? null);
    // Ein Garagenvertrag geht nie ohne Blick durch (ADR 0346): seine
    // Verbindung zur Wohnung ist ein Vorschlag, den ein Mensch bestaetigt.
    // Wortlaut offen (Meldungsdurchsicht).
    if (((vorlage.ok && istGaragenvertrag(vorlage.felder)) || einheit?.nutzungsart === 'garage')
      && !unklar.includes(GARAGE_MIT_BLICK)) {
      unklar.push(GARAGE_MIT_BLICK);
    }
    // Ueber ein Doppel entscheidet der Vermieter (Issue #436), beim Vertrag
    // wie bei der Abrechnung (ADR 0297, Durchsicht 2): seit Issue #752 mit
    // einem Ja auf die Frage, sonst auf dem Pruefbildschirm.
    const doppelJa = rueckfragen !== null && rueckfragen.stand.weg === 'ohne_pruefseite' && doppelBejaht(rueckfragen.stand);
    if (doppel !== null && !doppelJa && !unklar.includes('dieselbe_datei')) {
      unklar.push('Dieselbe Datei ist schon als anderes Dokument hochgeladen.');
    }
    if (unklar.length) return nichtKlar(unklar);
  }

  // Nur im genannten Haus gesucht: eine Einheit eines anderen Hauses weist
  // `ergaenzeHaus` ab, und dorthin soll die Anfrage auch kommen.
  const zielEinheit = einheitNeu ? null : bestand.objekte
    .find((o) => o.id === eingang.objekt_id)?.einheiten.find((e) => e.id === eingang.einheit_id) ?? null;

  // Ein Vertrag ueber eine Garage (ADR 0346): Verbindung und Pauschale. Was
  // hier scheitert, hat nichts angelegt.
  const garagenvertrag = einheitNeu ? einheit?.nutzungsart === 'garage' : zielEinheit !== null && istGarage(zielEinheit);
  const garagenfehler = garagenmaengel(eingang.garage, garagenvertrag);
  if (garagenfehler.length) return alsMaengel(garagenfehler);
  let verbundenMit: string | null = null;
  let pauschaleCent: number | null = null;
  if (garagenvertrag) {
    const g = (eingang.garage ?? {}) as Garageneingabe;
    const haus = objektNeu ? null : bestand.objekte.find((o) => o.id === eingang.objekt_id) ?? null;
    const verbindung = await verbindungZumGaragenvertrag(angemeldet, {
      kopfId,
      // Die Namen, wie der Vermieter sie bestaetigt hat, nicht wie gelesen.
      mieter: mieterAusEingabe(mv),
      mietzeit: { beginn: mv.beginn, ende: mv.ende ?? null },
      objekt: haus,
      gelesen: objektNeu && eingang.objekt ? eingang.objekt : { strasse: null, hausnummer: null },
    });
    // Wortlaut offen (Meldungsdurchsicht): die Saetze sind Platzhalter.
    // Ohne Angabe gilt der Vorschlag; passen mehrere, waehlt der Vermieter.
    if (g.verbunden_mit === undefined && verbindung.art === 'mehrere') {
      return alsMaengel(['Mehrere Mietverhältnisse passen zur Garage. Wählen Sie eines oder keines.']);
    }
    verbundenMit = g.verbunden_mit === undefined
      ? verbindung.art === 'verbunden' ? verbindung.mietverhaeltnis_id : null
      : g.verbunden_mit;
    if (verbundenMit !== null) {
      const gehoert = haus?.einheiten.some((e) => !istGarage(e) && e.mietverhaeltnisse.some((m) => m.id === verbundenMit)) ?? false;
      if (!gehoert) return alsMaengel(['Die Garage kann nur mit einem Mietverhältnis einer Einheit im selben Objekt verbunden werden.']);
    } else if (g.verbunden_mit === undefined && verbindung.art === 'wartet') {
      // Gewartet wird nur ohne Angabe: ein ausdrueckliches null ist eine
      // Garage ohne Verbindung (Durchsicht vom 2026-10-12).
      return absage('zustand_unmoeglich', 'erst_vertrag_der_einheit', {}, 'garage');
    }
    // Ohne Angabe die Betriebskosten, wie der Vermieter sie eingetragen hat.
    const eingetragen = mv.vorauszahlungen?.[0]?.betriebskosten_cent ?? 0;
    pauschaleCent = g.betriebskostenpauschale_cent !== undefined
      ? g.betriebskostenpauschale_cent ?? null
      : eingetragen > 0 ? eingetragen : null;
    // Die Pauschale haengt an der Stufe der Kaltmiete; ohne sie ginge sie
    // still verloren.
    if ((pauschaleCent ?? 0) > 0 && !(mv.kaltmieten?.length) && (mv.kaltmiete_cent ?? 0) === 0) {
      return alsMaengel(['Ohne Miete der Garage lässt sich die Betriebskostenpauschale nicht anlegen.']);
    }
  }

  let plan: Zusammenlegung | null = null;
  if (zielEinheit && zielEinheit.mietverhaeltnisse.length) {
    // Mit dem Auszug als Ende. Liegt er nach dem Einzug eines Nachfolgers,
    // ist das eine Ueberschneidung -- kein frueherer Vertrag und kein
    // gekuerztes Ende (ADR 0223).
    plan = planeZusammenlegung(
      { beginn: mv.beginn, ende: mv.ende, mieter: mieterName(mv), auszug: auszug !== null },
      mietzeitenAus(zielEinheit),
      tag,
      grenze,
    );
    if (plan.art === 'ueberschneidung') return fehler('ueberschneidung', plan.satz, 'mietverhaeltnis.beginn');
    if (plan.art === 'frueherer_vertrag') return fehler('frueherer_vertrag', plan.satz);
    // Ein vorlaeufiges Ende braucht keine Bestaetigung, wenn ein Mensch den
    // Vertrag gesehen hat oder die Lage die Wohnung traegt (ADR 0336, Punkt 3).
    const ueberLage = vorher.einheit?.einheit_id === eingang.einheit_id && vorher.einheit?.grund === 'lage';
    const zuBestaetigen = plan.art === 'anhaengen'
      && (plan.aendert || (plan.ende_vorlaeufig && !angesehen && !ueberLage))
      && !(perWohnungsantwort && wohnungsantwortDeckt(plan));
    if (zuBestaetigen && eingang.zusammenlegung_bestaetigt !== true) {
      return absage('zusammenlegung_unbestaetigt', 'zusammenlegung_bestaetigen', { plan: plan.satz }, 'zusammenlegung_bestaetigt');
    }
  }
  let anhaengen = plan?.art === 'anhaengen' ? plan : null;
  // Ohne Nachfolger, der das Ende setzt: vorlaeufig bis heute.
  const ohneNachfolgerVorlaeufig = vorlaeufigBisHeute && mv.beginn <= tag
    && !(anhaengen?.ende_vorlaeufig ?? false)
    && (anhaengen === null || anhaengen.ende === null || anhaengen.ende >= tag);
  if (ohneNachfolgerVorlaeufig && anhaengen) anhaengen = { ...anhaengen, ende: tag, ende_vorlaeufig: true };
  let mvAngelegt = ohneNachfolgerVorlaeufig ? { ...mv, ende: tag } : mv;
  // Ob das Ende, mit dem angelegt wird, vorlaeufig ist.
  let endeVorlaeufig = anhaengen !== null ? anhaengen.ende_vorlaeufig : ohneNachfolgerVorlaeufig;
  // Ein vorlaeufiges Ende ersetzt der Auszug aus einer eigenen Abrechnung des
  // Vormieters, wenn sie schon da ist (ADR 0336, Punkt 4).
  // Ebenso das Ende eines vorhandenen aelteren Mietverhaeltnisses, das dieser
  // Vertrag beendet: der Tag vor dem Einzug ist nicht sein Auszug.
  const vorgaengerZeile = anhaengen?.vorgaenger ?? null;
  if (vorgaengerZeile !== null && zielEinheit) {
    const beginnVorgaenger = zielEinheit.mietverhaeltnisse.find((m) => m.id === vorgaengerZeile.id)?.beginn ?? null;
    const ausAbrechnung = beginnVorgaenger === null ? null
      : await auszugAusAbrechnung(angemeldet, zielEinheit.id, beginnVorgaenger, vorgaengerZeile.ende_neu);
    if (ausAbrechnung !== null && anhaengen !== null) {
      anhaengen = { ...anhaengen, vorgaenger: { ...vorgaengerZeile, ende_neu: ausAbrechnung, ende_vorlaeufig: false } };
    }
  }
  const spaetestens = anhaengen !== null ? anhaengen.ende : mvAngelegt.ende ?? null;
  if (endeVorlaeufig && spaetestens !== null && zielEinheit) {
    const ausAbrechnung = await auszugAusAbrechnung(angemeldet, zielEinheit.id, mv.beginn, spaetestens);
    if (ausAbrechnung !== null) {
      if (anhaengen !== null) anhaengen = { ...anhaengen, ende: ausAbrechnung, ende_vorlaeufig: false };
      else mvAngelegt = { ...mvAngelegt, ende: ausAbrechnung };
      endeVorlaeufig = false;
    }
  }

  // Die Erhoehungen, bevor etwas angelegt wird (ADR 0226): gegen das Ende,
  // das die Zusammenlegung setzt, und gegen die Schreiben, die der Vorschlag
  // zu diesem Vertrag nennt. Was hier scheitert, hat nichts angelegt.
  const bestaetigt = (eingang.mietanpassungen ?? []) as Anpassungsbestaetigung[];
  if (anhaengen) {
    const nachEnde = bestaetigungsmaengel(bestaetigt, mv.beginn, anhaengen.ende);
    if (nachEnde.length) return alsMaengel(nachEnde);
  }
  // Die ersetzten Betraege (ADR 0275): ohne Angabe ein Lesefehler, ohne
  // Rueckfrage. Aus den Angaben "geaendert ab" der Plan -- ab Beginn der
  // gelesene Betrag, und die Erhoehungen von Hand. Maengel an den Angaben
  // weisen ab, bevor etwas angelegt wird.
  const geklaert = klaereBetraege(
    vorlage.ok ? anfangAusFeldern(vorlage.felder) : null, mvAngelegt, anhaengen ? anhaengen.ende : mvAngelegt.ende,
    bestaetigt, eingang.ueberschrieben, tag,
  );
  if (!geklaert.ok) return geklaert;
  const herkunft = geklaert.plan;

  // Ein gemeinsamer Betrag gilt auch fuer jede Erhoehung zum Vertrag
  // (ADR 0344, Folgen vom 2026-11-11, Issue #1649).
  const vorbereitet = await bereiteAnpassungenVor(
    angemeldet, kopfId, bestand.objekte, vorlage.ok ? anfangAusFeldern(vorlage.felder) : null, bestaetigt, tag,
    eingang.objekt_id ?? null, eingang.abgewaehlt ?? [], eingang.vorauszahlung_gemeinsam === true,
  );
  if (!vorbereitet.ok) return vorbereitet;

  // Eine Garage ohne Vorauszahlung und Personenzahl, mit ihrer Pauschale
  // als Sache neben der Kaltmiete (ADR 0346, Punkte 2 und 3).
  const zumAnlegen = garagenvertrag ? alsGaragenmietverhaeltnis(herkunft.mv, pauschaleCent) : herkunft.mv;
  let angelegt = objektNeu
    // Ein angekreuztes „Eigentumswohnung“ macht das neue Haus zur
    // Eigentuemergemeinschaft (ADR 0479, Punkt 5); ein Haus im Bestand nicht.
    ? await legeNeuesHausAn(angemeldet, {
      ...eingang.objekt!,
      ...(vorlage.ok && vorlage.felder.eigentumswohnung?.wert === 'ja' ? { ist_weg: true } : {}),
    }, einheit!, zumAnlegen)
    : await ergaenzeHaus(
      angemeldet, eingang.objekt_id!, eingang.einheit_id ?? null, einheit,
      anhaengen ? { ...zumAnlegen, ende: anhaengen.ende } : zumAnlegen,
      anhaengen?.vorgaenger ?? null,
    );
  // Zwei Vertraege desselben neuen Hauses, kurz nacheinander uebernommen
  // (Issue #1320): das Haus ist entstanden, waehrend diese Anfrage lief, und
  // der Vermieter hat kein zweites Gebaeude gewaehlt. Dann gehoert der Vertrag
  // in dieses Haus, als weitere Wohnung (ADR 0416). Ein Haus, das schon vor der
  // Anfrage dastand, bleibt eine Rueckfrage nach ADR 0147: daneben hat der
  // Vermieter ausdruecklich "neues Haus" gewaehlt.
  if (!angelegt.ok && objektNeu && angelegt.code === 'anschrift_belegt' && eingang.objekt?.anschrift_bestaetigt !== true) {
    const eben = await ebenAngelegtesHaus(angemeldet, eingang.objekt!, vorherBekannt(eingang, zuBeginn?.data ?? []));
    if (!eben.ok) return eben;
    if (eben.objekt_id !== null) angelegt = await ergaenzeHaus(angemeldet, eben.objekt_id, null, einheit, zumAnlegen);
  }
  if (!angelegt.ok) return angelegt;

  // Ab hier wird zurueckgebaut, wenn etwas schiefgeht: angelegt wird ganz
  // oder gar nicht (ADR 0226). Die Anpassungen fallen vor dem
  // Mietverhaeltnis -- sie halten es fest (Migration 0058) --, die Schreiben
  // bekommen ihren alten Stand zurueck. Bleibt dabei etwas stehen -- ein
  // Schreiben, das sich nicht zuruecksetzen liess, und das neue Objekt, an
  // dem es haengt --, sagt die Absage das statt des Fehlers, der den Rueckweg
  // ausgeloest hat (`rueckbauabsage`, zweite Durchsicht vom 2026-09-30).
  const rueckweg: (() => Promise<Rueckstand>)[] = [angelegt.rueckbau];
  const zurueck = async (grund: Fehler): Promise<Fehler | Liegengeblieben> => {
    let objektBleibt = false;
    const schreibenGeblieben: string[] = [];
    for (const schritt of [...rueckweg].reverse()) {
      const rest = await schritt();
      if (rest.objekt_bleibt) objektBleibt = true;
      schreibenGeblieben.push(...(rest.schreiben ?? []));
    }
    if (!objektBleibt && schreibenGeblieben.length === 0) return grund;
    console.error(`Übernahme gescheitert und nicht ganz zurückgenommen: ${grund.meldung}`);
    return rueckbauabsage(kopfId, angelegt.objekt, objektBleibt, schreibenGeblieben);
  };

  // Woher dieses Mietverhaeltnis kommt. Erst jetzt zu setzen, weil es die
  // Kennung vorher nicht gab; die Zugriffsregel aus Migration 0038 prueft
  // dabei, dass der Beleg demselben Nutzer gehoert.
  // Ein vorlaeufiges Ende steht dabei (ADR 0336, Punkt 4): die Abrechnung
  // fragt nach dem Auszugstag, wenn sie ihn braucht.
  const verknuepft = await client.from('mietverhaeltnis')
    .update({
      beleg_id: kopfId,
      ...(endeVorlaeufig ? { ende_vorlaeufig: true } : {}),
      // Die Verbindung zur Wohnung desselben Mieters (ADR 0346, Punkt 4).
      ...(verbundenMit !== null ? { verbunden_mit: verbundenMit } : {}),
    })
    .eq('id', angelegt.mietverhaeltnis_id);
  if (verknuepft.error) {
    return zurueck(fehler('serverfehler', `Dokument am Mietverhältnis vermerken: ${verknuepft.error.message}`));
  }

  // Die Garage und die Wohnung desselben Mieters haengen an **einer** Person,
  // in der Schreibweise der Wohnung (Issue #1322, ADR 0223, Folgen vom
  // 2026-10-26). Im Testlauf vom 2026-10-22 stand der Mieter zweimal da, weil
  // er im Garagenvertrag Vor- und Nachname vertauscht eingetragen hatte.
  if (verbundenMit !== null) {
    const einePerson = await garageAnDiePersonDerWohnung(angemeldet, angelegt.mietverhaeltnis_id, verbundenMit);
    if (einePerson) return zurueck(einePerson);
  }

  // Die erste Stufe stammt aus dem Vertrag, oder der Vermieter hat einen
  // Lesefehler berichtigt (ADR 0236).
  const vermerkt = await vermerkeHerkunft(angemeldet, angelegt.mietverhaeltnis_id, mv.beginn, herkunft.erste);
  if (vermerkt) return zurueck(vermerkt);

  // Was ohne eigenen Betrag zur Wohnung gehoert, steht danach als Vermerk an
  // ihr (ADR 0339), aus dem Vorschlag, den der Vermieter gesehen hat. Die
  // Maske schickt es nicht: es soll nicht gepflegt werden. Dazu die
  // Wohnungsnummer aus dem Vertrag, wenn die Wohnung noch keine hat
  // (ADR 0340, Punkt 1).
  // Bei einer Garage nicht: was ihr Vertrag nennt, ist sie selbst (ADR 0346).
  if (vorlage.ok && !garagenvertrag) {
    // Ohne die, aus denen der Vermieter eine Sache mit Betrag gemacht hat
    // (#927, #1150): die steht schon als Sache am Mietverhaeltnis.
    const vermerke = await vermerkeAnDieWohnung(
      angemeldet, angelegt.einheit_id, vermerkeOhneSachen(vorlage.vermerke, mv.mietsachen ?? []), kopfId,
    );
    if (!vermerke.ok) return zurueck(vermerke);
    if (vermerke.neu.length > 0) {
      rueckweg.push(async () => {
        const weg = await client.from('einheit_vermerk').delete().in('id', vermerke.neu);
        if (weg.error) console.error(`Übernahme zurückgenommen, Vermerke geblieben: ${weg.error.message}`);
        return {};
      });
    }
    // Was der Vertrag zur Umlage vereinbart (ADR 0433, Punkt 2 und 3). Faellt
    // das Mietverhaeltnis beim Rueckweg, fallen seine Zeilen mit.
    const umlage = await setzeUmlageAusVertrag(angemeldet, angelegt.mietverhaeltnis_id, vorlage.umlage);
    if (umlage) return zurueck(umlage);
    // Ob die Einheit an der Zentralheizung haengt (ADR 0487, Punkt 3): nur,
    // was die Maske schickt. Den Vorschlag aus dem Vertrag setzt der Server
    // nie still. Ohne Angabe bleibt die Einheit, wie sie ist. Beim Rueckweg
    // bekommt sie ihren alten Stand.
    const heizung = heizungAnDerEinheit(eingang.einheit ?? null);
    if (heizung !== null) {
      const vorher = await client.from('einheit').select('an_zentralheizung, warmwasser_zentral')
        .eq('id', angelegt.einheit_id).maybeSingle();
      if (vorher.error) return zurueck(fehler('serverfehler', `Einheit lesen: ${vorher.error.message}`));
      const alt = { an_zentralheizung: vorher.data?.an_zentralheizung !== false, warmwasser_zentral: vorher.data?.warmwasser_zentral !== false };
      const neu = { ...alt, ...heizung };
      if (neu.an_zentralheizung !== alt.an_zentralheizung || neu.warmwasser_zentral !== alt.warmwasser_zentral) {
        const gesetzt = await client.from('einheit').update(neu).eq('id', angelegt.einheit_id);
        if (gesetzt.error) return zurueck(fehler('serverfehler', `Heizung an der Einheit: ${gesetzt.error.message}`));
        rueckweg.push(async () => {
          await client.from('einheit').update(alt).eq('id', angelegt.einheit_id);
          return {};
        });
      }
    }
    // Nur eine klar gelesene Nummer kommt an die Einheit (Durchsicht zu
    // ADR 0390, Befund 3): eine andere Nummer heisst danach sicher eine andere
    // Einheit, und eine verlesene legte den Nachmieter in eine zweite.
    const nummer = klareWohnungsnummer(vorlage.felder);
    if (nummer !== null && nummer.trim() !== '') {
      const gesetzt = await client.from('einheit')
        .update({ wohnungsnummer: nummer.trim().slice(0, 20) })
        .eq('id', angelegt.einheit_id)
        .is('wohnungsnummer', null)
        .select('id');
      if (gesetzt.error) return zurueck(fehler('serverfehler', `Wohnungsnummer: ${gesetzt.error.message}`));
      if ((gesetzt.data ?? []).length > 0) {
        rueckweg.push(async () => {
          await client.from('einheit').update({ wohnungsnummer: null }).eq('id', angelegt.einheit_id);
          return {};
        });
      }
    }
  }

  // Die bestaetigten Erhoehungen und die von Hand (ADR 0236), der Reihe ihrer
  // Stichtage nach, und die Schreiben danach unter dem Objekt dieses
  // Mietverhaeltnisses (ADR 0226, Serverhaelfte von #469).
  const erhoehungen = await wendeMitHandAn(
    angemeldet, angelegt.mietverhaeltnis_id, vorbereitet.plan, herkunft.erhoehungen,
  );
  if (!erhoehungen.ok) return zurueck(erhoehungen);
  rueckweg.push(async () => {
    await erhoehungen.zuruecknehmen();
    return {};
  });

  // Eine Garage traegt keine Vorauszahlung (ADR 0346, Punkt 2), auch keine,
  // die eine bestaetigte oder von Hand angegebene Erhoehung mitbringt
  // (Durchsicht vom 2026-10-12). Faellt das Mietverhaeltnis beim Rueckweg,
  // fallen ihre Stufen mit.
  if (garagenvertrag) {
    const ohne = await client.from('vorauszahlung_zeitraum').delete().eq('mietverhaeltnis_id', angelegt.mietverhaeltnis_id);
    if (ohne.error) return zurueck(fehler('serverfehler', `Vorauszahlung der Garage entfernen: ${ohne.error.message}`));
  }

  // Als geprueft vermerkt wird nur eine Datei, deren Briefe alle erledigt
  // sind: mit einer Mietanpassung oder ausdruecklich abgewaehlt. Ein offener
  // Brief laesst seine Datei offen (ADR 0392).
  const schreiben = await vermerkeSchreiben(angemeldet, vorbereitet.erledigt, angelegt.objekt.id);
  if (!schreiben.ok) return zurueck(schreiben);
  rueckweg.push(async () => ({ schreiben: await schreiben.zuruecknehmen() }));
  // Abgewaehlte Briefe, und Bestaetigungen, aus denen keine Stufe wurde, in
  // einer Datei, die noch offen bleibt: gemerkt, damit sie nicht wiederkommen.
  const fertig = new Set(vorbereitet.erledigt);
  const ohneStufe = erhoehungen.angelegt
    .filter((a) => a.mietanpassung_id === null && a.schreiben_id !== undefined && !fertig.has(a.beleg_id))
    .map((a) => ({ beleg_id: a.beleg_id, schreiben_id: a.schreiben_id as string, wie: 'ohne_stufe' as const }));
  const abwahlZurueck = await merkeBriefe(angemeldet, [...vorbereitet.abwahl.filter((a) => !fertig.has(a.beleg_id)), ...ohneStufe]);
  rueckweg.push(async () => {
    await abwahlZurueck();
    return {};
  });

  // Der Pflichtschritt aus ADR 0002 und Regel 8: der Vermieter hat geprueft,
  // und das steht jetzt am Blatt.
  //
  // **Das Haus steht im selben Schreibvorgang dabei, und das ist keine
  // Bequemlichkeit.** `beleg_geprueft_hat_objekt` (Migration 0019) verlangt
  // von einem gepruefften Beleg sein Haus. Bis zum 2026-09-20 setzte diese
  // Stelle allein den Haken -- und ein Vertrag, aus dem gerade erst ein neues
  // Haus entsteht, kann vorher keines tragen. Die Uebernahme lief damit in die
  // Bedingung, und der ganze Weg aus ADR 0094 und 0117 war gesperrt: Vertrag
  // hochladen, pruefen, uebernehmen.
  //
  // Gemessen und nicht abgeleitet: bis dahin lief `uebernimmVertrag` nirgends
  // gegen eine Datenbank. Der Fall, der es zeigt, steht in
  // tests/uebernahme.test.ts.
  //
  // Dasselbe Muster wie in `belegBestaetigen`, das Betrag und Haken ebenfalls
  // in einem Zug setzt.
  //
  // **Ohne Blick eines Menschen steht dort der Haken und dazu der Vermerk**
  // (ADR 0329). Bis zum 2026-10-09 stand nur der Vermerk, und der Vertrag
  // blieb ungeprueft, bis ihn der Abschluss oder ein Mensch bestaetigte
  // (ADR 0206, Punkt 1). Ein schon einmal abgeschlossenes Konto bestaetigte
  // nie, und die Abrechnung hielt Monate spaeter an einem Vertrag an, den die
  // Einrichtung mit gruenem Haken gezeigt hatte (#934, Notiz 26). Der Vermerk
  // sagt weiter, wie der Vertrag hereinkam, und der Feldabgleich unten bleibt
  // bei `angesehen` falsch: einen Blick behauptet nichts. Das Haus steht auch
  // hier dabei: ein uebernommenes Blatt gehoert zu seinem Haus.
  const abgehakt = await client.from('beleg')
    .update(angesehen
      ? { vom_nutzer_geprueft: true, objekt_id: angelegt.objekt.id }
      : { vom_nutzer_geprueft: true, automatisch_uebernommen_am: new Date().toISOString(), objekt_id: angelegt.objekt.id })
    .eq('id', kopfId);
  if (abgehakt.error) {
    return zurueck(fehler('serverfehler', `Dokument als übernommen vermerken: ${abgehakt.error.message}`));
  }

  // Zuletzt, und ohne dass ein Fehlschlag die Uebernahme kippen koennte: je
  // Feld, was gelesen wurde und was der Vermieter daraus gemacht hat, und je
  // Haus und Wohnung, was vorgeschlagen war und was er gewaehlt hat.
  if (vorlage.ok) {
    await halteFest(angemeldet, {
      belegId: kopfId,
      extraktionId: vorlage.extraktionId,
      bogen: 'mietvertrag',
      zeilen: vergleicheVertrag(vorlage.felder, eingang, vorlage.mieter),
      angesehen,
    });
    // Die Wahl von Haus und Wohnung nur, wenn ein Mensch gewaehlt hat. Der
    // Zuordnungsabgleich (Migration 0060) kennt keine Spalte `angesehen`; eine
    // Wahl, die niemand getroffen hat, stuende dort als `bestaetigt` und
    // hiesse, der Vorschlag habe gestimmt -- dieselbe Verzerrung, die
    // ADR 0206 am Feldabgleich verhindert.
    if (angesehen) {
      const wahl = {
        objekt: objektNeu ? null : bestand.objekte.find((o) => o.id === eingang.objekt_id) ?? null,
        objekt_neu: objektNeu ? eingang.objekt ?? null : null,
        einheit: zielEinheit,
        einheit_neu: einheitNeu ? einheit : null,
      };
      await halteZuordnungFest(angemeldet, kopfId, [
        ...zuordnungszeilen(bestand.objekte, vorlage.felder, vorher, wahl),
        ...mehrheitszeile(mehrheit, wahl),
      ]);
    }
  }

  // Sind Erhoehungen entstanden, hat das Mietverhaeltnis neue Stufen, die
  // das eben gelesene Haus noch nicht kennt. Laesst es sich nicht neu lesen,
  // geht die Antwort mit dem Stand vor den Erhoehungen: angelegt ist alles.
  // Ebenso nach dem Zusammenlegen der Person einer Garage (Issue #1322).
  const mitStufen = erhoehungen.angelegt.some((e) => e.mietanpassung_id !== null) || erhoehungen.von_hand.length > 0
    || verbundenMit !== null
    ? await einObjektMitBaum(angemeldet, angelegt.objekt.id)
    : null;
  const haus = mitStufen?.ok ? mitStufen.objekt : angelegt.objekt;

  // Das Haus wurde gelesen, bevor `beleg_id` oben gesetzt war. Ohne diese
  // Zeile kaeme das neue Mietverhaeltnis in der Antwort ohne sein Blatt an,
  // beim naechsten Laden dann mit. Issue #387.
  const objekt = {
    ...haus,
    einheiten: haus.einheiten.map((e) => ({
      ...e,
      mietverhaeltnisse: e.mietverhaeltnisse.map((m) => (
        // Die Herkunft der ersten Stufe ist nach dem Lesen gesetzt (ADR 0236).
        m.id === angelegt.mietverhaeltnis_id
          // Ebenso das vorlaeufige Ende (ADR 0336), gesetzt mit `beleg_id`.
          ? mitErsterHerkunft({ ...m, beleg_id: kopfId, ende_vorlaeufig: endeVorlaeufig }, herkunft.erste)
          : m
      )),
    })),
  };

  return {
    ok: true,
    beleg_id: kopfId,
    objekt,
    einheit_id: angelegt.einheit_id,
    mietverhaeltnis_id: angelegt.mietverhaeltnis_id,
    objekt_neu: objektNeu,
    einheit_neu: einheitNeu,
    vorgaenger_beendet: anhaengen?.vorgaenger
      ? { mietverhaeltnis_id: anhaengen.vorgaenger.id, ende: anhaengen.vorgaenger.ende_neu }
      : null,
    // Angelegt wird mit Auszug nur nach einem Ja (`auszugsabsage`).
    auszug,
    auszug_noch_offen: auszug !== null ? eingang.auszug_noch_offen === true : null,
    mietanpassungen: erhoehungen.angelegt,
    von_hand: erhoehungen.von_hand,
    angesehen,
  };
}

/**
 * Der Kopf eines Vertragsdokuments, geprueft darauf, dass aus ihm noch etwas
 * entstehen darf.
 *
 * Ist die Kennung die einer Folgeseite, wird der Kopf genommen -- das Ergebnis
 * des Lesens steht dort (ADR 0088), und dort wird auch der Haken gesetzt.
 */
async function ladeVertragskopf(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ ok: true; kopfId: string; zurueckgeholt: boolean } | Fehler> {
  const { client } = angemeldet;
  const spalten = 'id, teil_von, geltende_art, vom_nutzer_geprueft, frueherer_vertrag, automatisch_uebernommen_am, '
    + 'zurueckgeholt_am';

  const zeile = await client.from('beleg').select(spalten).eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const b = zeile.data as unknown as Record<string, unknown>;
  const kopfId = (b.teil_von as string | null) ?? belegId;

  const kopf = kopfId === belegId ? b : await (async () => {
    const k = await client.from('beleg').select(spalten).eq('id', kopfId).maybeSingle();
    return (k.data as unknown as Record<string, unknown> | null) ?? b;
  })();

  // Die geltende Art: bestaetigt vor gelesen (ADR 0234).
  const art = (kopf.geltende_art as string | null) ?? null;
  if (!istDokumentart(art) || art !== 'mietvertrag') {
    return fehler(
      'falsche_art',
      art === null
        ? 'Dieses Dokument ist noch nicht gelesen. Daraus entsteht noch kein '
          + 'Mietverhältnis.'
        // Die Beschriftung, nicht der Spaltenwert. → Issue #114
        : `Dieses Dokument ist als ${dokumentartText(art)} eingeordnet und nicht als Mietvertrag.`,
    );
  }

  // Zweimal uebernommen hiesse zwei Mietverhaeltnisse aus einem Vertrag, und
  // das zweite faende niemand mehr. Wer berichtigen will, nimmt die
  // Bestaetigung zurueck.
  if (kopf.vom_nutzer_geprueft) {
    return fehler(
      'bereits_bestaetigt',
      'Dieser Vertrag ist bereits übernommen. Nehmen Sie die Bestätigung zurück, '
        + 'bevor Sie ihn erneut übernehmen.',
    );
  }
  // Die Sperre gilt fuer beide uebernommenen Zustaende (ADR 0206, Punkt 5):
  // ein ungeprueft uebernommener Vertrag hat sein Mietverhaeltnis schon, und
  // ein zweites faende niemand mehr. Er wird bestaetigt, nicht neu uebernommen.
  // Seit ADR 0329 entsteht dieser Zustand nur noch, wenn jemand die
  // Bestaetigung eines ohne Blick uebernommenen Vertrags zuruecknimmt, oder er
  // stammt aus der Zeit davor.
  if (kopf.automatisch_uebernommen_am) {
    return fehler(
      'bereits_bestaetigt',
      'Dieser Vertrag ist bereits übernommen und wartet auf Ihre Bestätigung. '
        + 'Bestätigen oder berichtigen Sie das Mietverhältnis, statt ihn erneut zu übernehmen.',
    );
  }
  if (kopf.frueherer_vertrag) {
    return absage('frueherer_vertrag', 'frueherer_vertrag_abgelegt', {});
  }
  // Der Vermieter hat den Namen des Vermieters als „jemand anderes“
  // beantwortet: nicht sein Vertrag, er steht im Archiv, und es entsteht kein
  // Mietverhaeltnis (ADR 0389, Punkt 9).
  const fremd = await istFremderVertrag(angemeldet, kopfId);
  if (fremd !== false && fremd !== true) return fremd;
  if (fremd) return absage('zustand_unmoeglich', 'vermieter_ist_jemand_anderes', {});

  // Aus dem Archiv zurueckgeholt (ADR 0227, Punkt 10): der Vermieter hat
  // gesagt, dass er ihn ansehen will. `uebernimmVertrag` nimmt ihn dann nie
  // ohne Pruefbildschirm.
  return { ok: true, kopfId, zurueckgeholt: (kopf.zurueckgeholt_am ?? null) !== null };
}

/** Was der Vermieter beim Ablegen eines frueheren Vertrags bestaetigt. */
export type Ablageeingabe = {
  objekt_id?: string | null;
  einheit_id?: string | null;
  /** Der Beginn, wie er auf dem Bildschirm stand, berichtigt oder nicht. */
  beginn?: string | null;
  /**
   * Der Mieter ist schon ausgezogen, an diesem Tag. Seit ADR 0223 der zweite
   * Grund fuer das Ablegen, neben dem juengeren Mietverhaeltnis vor dem
   * Stichtag: der Tag nach dem Auszug liegt vor dem Stichtag, oder der
   * Vermieter hat auf die Frage mit Nein geantwortet
   * (`auszug_noch_offen: false`). Objekt und Einheit sind dann freiwillig.
   */
  auszug?: string | null;
  auszug_noch_offen?: boolean;
};

export type Abgelegt = {
  ok: true;
  beleg_id: string;
  /** Das Haus, unter dem das Blatt danach liegt. Null nur beim Auszug ohne gewaehltes Haus. */
  objekt_id: string | null;
  /** Die Einheit, zu der der Vertrag gehoerte. Null nur beim Auszug ohne gewaehlte Einheit. */
  einheit_id: string | null;
  /**
   * Das juengere Mietverhaeltnis, wegen dessen dieser Vertrag abgelegt ist.
   * Null, wenn er wegen des Auszugs abgelegt ist (ADR 0223).
   */
  nachfolger_id: string | null;
  /** Der Auszug, wegen dessen er abgelegt ist, sonst null. */
  auszug: string | null;
  /**
   * Die Antwort des Vermieters, wo die Frage gestellt war: false, wenn er
   * verneint hat, dass fuer die Zeit bis zum Auszug noch etwas offen sein
   * kann. Null, wenn nicht gefragt wurde -- ohne Auszug, oder weil der Tag
   * nach dem Auszug vor dem Stichtag liegt. Steht im Vermerk. ADR 0223.
   */
  auszug_noch_offen: boolean | null;
};

/**
 * Legt einen Mietvertrag als frueheren Vertrag ab, statt ihn zu uebernehmen.
 * ADR 0213, Punkt 4, und ADR 0223.
 *
 * Nur, wenn der Server selbst zum selben Schluss kommt, aus einem von zwei
 * Gruenden:
 *
 * - die gewaehlte Wohnung hat ein juengeres Mietverhaeltnis, und dessen
 *   Beginn liegt vor dem Stichtag (ADR 0213); oder
 * - der Mieter ist ausgezogen (`auszug`), und der Tag danach liegt vor dem
 *   Stichtag, oder der Vermieter hat verneint, dass fuer die Zeit bis dahin
 *   noch etwas offen sein kann (ADR 0223). Ohne seine Antwort wird sonst
 *   nicht abgelegt, sondern gefragt (`auszug_frage`).
 *
 * Sonst gehoert der Vertrag in den Bestand, und abgelegt wird nichts -- ein
 * Weg, der einen noch abzurechnenden Vormieter stillschweigend verschwinden
 * liesse, darf nicht offen sein.
 *
 * Es entsteht kein Mietverhaeltnis. Das Blatt traegt danach sein Haus und die
 * Kennzeichnung, bleibt ungeprueft und wirkt auf nichts.
 *
 * `selbst`: die Software legt ab und nicht der Vermieter (ADR 0336, Punkt 2;
 * `legeVormieterSelbstAb` in lib/server/vormieter-ablegen.ts). Geprueft wird
 * genauso.
 */
export async function legeAlsFruehererVertragAb(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: Ablageeingabe,
  wie: { selbst?: boolean } = {},
): Promise<Abgelegt | Fehler> {
  const geholt = await ladeVertragskopf(angemeldet, belegId);
  if (!geholt.ok) return geholt;
  const kopfId = geholt.kopfId;

  if (auszugAus(eingang?.auszug) !== null) return legeAusgezogenAb(angemeldet, kopfId, eingang);

  const { client } = angemeldet;
  const objektId = eingang?.objekt_id ?? null;
  const einheitId = eingang?.einheit_id ?? null;
  const beginn = eingang?.beginn ?? null;
  if (!objektId || !einheitId || !beginn || !/^\d{4}-\d{2}-\d{2}$/.test(beginn)) {
    return absage('angaben_unvollstaendig', 'vertrag_angaben_fehlen', {});
  }

  const bestand = await ladeObjektbaeume(angemeldet);
  if (!bestand.ok) return bestand;
  const haus = bestand.objekte.find((o) => o.id === objektId);
  if (!haus) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const wohnung = haus.einheiten.find((e) => e.id === einheitId);
  if (!wohnung) {
    return absage('zustand_unmoeglich', 'nicht_in_diesem_objekt', { gegenstand: 'einheit' }, 'einheit_id');
  }

  const plan = planeZusammenlegung({ beginn, ende: null, mieter: '' }, mietzeitenAus(wohnung), heute(), grenzeDesHauses(haus, heute()));
  if (plan.art !== 'frueherer_vertrag') {
    return fehler(
      'zustand_unmoeglich',
      'Dieser Vertrag wird nicht als früherer abgelegt: die Einheit hat kein jüngeres '
        + 'Mietverhältnis, das vor dem Stichtag beginnt. Er gehört in den Bestand.',
    );
  }

  const vorlage = await ladeVertragsfelder(client, kopfId);

  // Legt die Software ihn selbst ab (ADR 0336, Punkt 2), steht wann daneben:
  // das Archiv nennt dann sie und nicht den Vermieter.
  const abgelegt = await client.from('beleg')
    .update(wie.selbst
      ? { frueherer_vertrag: true, objekt_id: objektId, frueherer_vertrag_selbst_am: new Date().toISOString() }
      : { frueherer_vertrag: true, objekt_id: objektId })
    .eq('id', kopfId).eq('frueherer_vertrag', false);
  if (abgelegt.error) {
    return fehler('serverfehler', `Früheren Vertrag ablegen: ${abgelegt.error.message}`);
  }

  if (vorlage.ok) {
    const vorher = zuordnungAusBestand(
      bestand.objekte, vorlage.felder, heute(), personenDesVertrags(vorlage.mieter, vorlage.felder), kopfId,
    );
    await halteZuordnungFest(angemeldet, kopfId, zuordnungszeilen(bestand.objekte, vorlage.felder, vorher, {
      objekt: haus, objekt_neu: null, einheit: wohnung, einheit_neu: null,
    }));
  }

  return {
    ok: true, beleg_id: kopfId, objekt_id: objektId, einheit_id: einheitId,
    nachfolger_id: plan.nachfolger_id, auszug: null, auszug_noch_offen: null,
  };
}

/**
 * Der zweite Grund fuer das Ablegen: der Mieter ist ausgezogen. ADR 0223.
 *
 * Abgelegt wird, wenn der Tag nach dem Auszug vor dem Stichtag liegt --
 * dieselbe Grenze wie beim Einzug eines Nachfolgers --, oder wenn der
 * Vermieter verneint hat, dass fuer die Zeit bis dahin noch etwas offen sein
 * kann. Hat er bejaht, gehoert der Vertrag in den Bestand; hat er noch nicht
 * geantwortet, kommt die Frage zurueck. Objekt und Einheit sind freiwillig:
 * ein Vertrag, dessen Mieter lange ausgezogen ist, kann an einer Wohnung
 * haengen, die es im System nicht gibt. Nennt die Eingabe sie, muessen sie
 * stimmen, und das Blatt kommt unter das Haus.
 */
async function legeAusgezogenAb(
  angemeldet: Angemeldet,
  kopfId: string,
  eingang: Ablageeingabe,
): Promise<Abgelegt | Fehler> {
  const { client } = angemeldet;
  const auszug = auszugAus(eingang.auszug) as string;
  const beginn = eingang.beginn ?? null;
  const maengel = [
    ...auszugsmaengel(auszug, beginn),
    ...(beginn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(beginn) ? ['Der Beginn ist kein Datum.'] : []),
  ];
  if (maengel.length) return alsMaengel(maengel);

  const objektId = eingang.objekt_id ?? null;
  const einheitId = eingang.einheit_id ?? null;
  if (objektId === null && einheitId !== null) {
    return absage('zustand_unmoeglich', 'anfrage_ungeformt', {}, 'einheit_id');
  }

  const pruefung = auszugspruefung(auszug, heute(), await grenzeDesObjekts(angemeldet, objektId, heute()));
  if (pruefung.art === 'zukunft') return alsMaengel([pruefung.satz]);
  if (pruefung.art === 'frage') {
    if (eingang.auszug_noch_offen === true) {
      return fehler(
        'zustand_unmoeglich',
        'Nach Ihrer Angabe kann für die Zeit bis zum Auszug noch etwas offen sein. Dann wird der '
          + 'Vertrag übernommen, mit dem Auszug als Ende, und nicht abgelegt.',
      );
    }
    if (eingang.auszug_noch_offen !== false) return fehler('auszug_frage', pruefung.satz, 'auszug_noch_offen');
  }

  let haus: Objekt | null = null;
  let wohnung: Objekt['einheiten'][number] | null = null;
  let objekte: readonly Objekt[] = [];
  if (objektId !== null) {
    const bestand = await ladeObjektbaeume(angemeldet);
    if (!bestand.ok) return bestand;
    objekte = bestand.objekte;
    haus = bestand.objekte.find((o) => o.id === objektId) ?? null;
    if (!haus) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
    if (einheitId !== null) {
      wohnung = haus.einheiten.find((e) => e.id === einheitId) ?? null;
      if (!wohnung) {
        return absage('zustand_unmoeglich', 'nicht_in_diesem_objekt', { gegenstand: 'einheit' }, 'einheit_id');
      }
    }
  }

  const vorlage = await ladeVertragsfelder(client, kopfId);

  const abgelegt = await client.from('beleg')
    .update(objektId !== null ? { frueherer_vertrag: true, objekt_id: objektId } : { frueherer_vertrag: true })
    .eq('id', kopfId);
  if (abgelegt.error) {
    return fehler('serverfehler', `Früheren Vertrag ablegen: ${abgelegt.error.message}`);
  }

  // Festgehalten wird nur, was gewaehlt ist. Ohne Haus und Wohnung gibt es
  // keinen Ausgang, den eine Messzeile sagen koennte (ADR 0213, Punkt 6).
  if (vorlage.ok && haus && wohnung) {
    const vorher = zuordnungAusBestand(
      objekte, vorlage.felder, heute(), personenDesVertrags(vorlage.mieter, vorlage.felder), kopfId,
    );
    await halteZuordnungFest(angemeldet, kopfId, zuordnungszeilen(objekte, vorlage.felder, vorher, {
      objekt: haus, objekt_neu: null, einheit: wohnung, einheit_neu: null,
    }));
  }

  return {
    ok: true, beleg_id: kopfId, objekt_id: objektId, einheit_id: einheitId, nachfolger_id: null, auszug,
    // Gefragt war nur nach dem Stichtag; dort legt allein ein Nein ab.
    auszug_noch_offen: pruefung.art === 'frage' ? false : null,
  };
}

type Angelegt =
  | {
    ok: true;
    objekt: Objekt;
    einheit_id: string;
    mietverhaeltnis_id: string;
    /**
     * Nimmt das Angelegte wieder weg: das neue Haus, oder das neue
     * Mietverhaeltnis samt einer neuen Wohnung, und gibt dem Vormieter sein
     * Ende zurueck. Fuer den Fall, dass nach dem Anlegen etwas scheitert
     * (ADR 0226). Die Anpassungen daran muessen vorher fallen. Ein neues
     * Haus, an dem noch ein Beleg haengt, bleibt stehen (`baueZurueck`), und
     * die Antwort sagt es (`objekt_bleibt`).
     */
    rueckbau: () => Promise<Rueckstand>;
  }
  | MaengelGefunden
  | Fehler;

type Rueckbauschritt = { tabelle: 'objekt' | 'einheit' | 'mietverhaeltnis'; id: string };

/**
 * Entfernt ein eben angelegtes Mietverhaeltnis oder Haus, und die Personen,
 * an denen danach nichts mehr haengt. Wie in `legeObjektAn`: der Rueckbau
 * meldet nichts, er versucht es. Was stehen bleibt, geht auf die
 * Serverkonsole.
 *
 * **Der Rueckbau loescht nie ein Schreiben.** `beleg.objekt_id` loescht mit
 * (Migration 0001): faellt ein Haus, fallen die Belege daran samt ihren
 * Lesungen, und die Dateien bleiben ohne Zeile im Speicher. An einem eben
 * angelegten Haus haengt beim Rueckbau nur dann ein Beleg, wenn das
 * Zuruecksetzen der Schreiben gescheitert ist (`vermerkeSchreiben`). Dann
 * bleibt das Haus stehen, und statt seiner fallen Mietverhaeltnis und
 * Wohnung, die mit diesem Vertrag entstanden sind (`stattObjekt`). Laesst es
 * sich nicht nachsehen, gilt das Haus als belegt. Durchsicht vom 2026-09-30.
 *
 * Dass das Haus stehen bleibt, meldet der Rueckbau zurueck (`objekt_bleibt`):
 * leer ist es dann nicht, die Schreiben stehen darunter, und die Absage der
 * Uebernahme sagt es (`rueckbauabsage`, zweite Durchsicht vom 2026-09-30).
 */
async function baueZurueck(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  weg: Rueckbauschritt[],
  stattObjekt: Rueckbauschritt[] = [],
): Promise<Rueckstand> {
  const { client } = angemeldet;
  const personen = await client.from('mietverhaeltnis_mieter').select('mieter_id').eq('mietverhaeltnis_id', mietverhaeltnisId);
  const loesche = async (w: Rueckbauschritt) => {
    const geloescht = await client.from(w.tabelle).delete().eq('id', w.id);
    if (geloescht.error) {
      console.error(`Übernahme zurückbauen, Rückweg unvollständig: ${JSON.stringify({ ...w, fehler: geloescht.error.message })}`);
    }
  };
  let objektBleibt = false;
  for (const w of weg) {
    if (w.tabelle === 'objekt') {
      const belegt = await client.from('beleg').select('id').eq('objekt_id', w.id).limit(1);
      if (belegt.error || (belegt.data ?? []).length > 0) {
        console.error(`Übernahme zurückbauen: das neue Objekt bleibt stehen, weil noch ein Dokument daran hängt: ${
          JSON.stringify({ objekt: w.id, fehler: belegt.error?.message ?? null })}`);
        for (const s of stattObjekt) await loesche(s);
        objektBleibt = true;
        continue;
      }
    }
    await loesche(w);
  }
  if (!personen.error) {
    const aufgeraeumt = await raeumeMieterAuf(angemeldet, (personen.data ?? []).map((z) => String(z.mieter_id)));
    if (aufgeraeumt) console.error(`Übernahme zurückbauen, Mieter: ${aufgeraeumt.meldung}`);
  }
  return objektBleibt ? { objekt_bleibt: true } : {};
}

/**
 * Ein neues Haus mit einer Wohnung und einem Mietverhaeltnis darin.
 *
 * Geht ueber `legeObjektAn` und baut nichts nach: dort steht die
 * Vollstaendigkeitspruefung, dort steht der Rueckbau. Was ein Vertrag nicht
 * nennt — Heizungsart, Wirtschaftsjahr, Verbrauchsanteile — verlangt jene
 * Pruefung, und die Absage nennt es Satz fuer Satz.
 */
async function legeNeuesHausAn(
  angemeldet: Angemeldet,
  objekt: Omit<Objekteingabe, 'einheiten'>,
  einheit: Omit<Einheitseingabe, 'mietverhaeltnisse'>,
  mv: Mietverhaeltniseingabe,
): Promise<Angelegt> {
  // Nach der vereinheitlichten Anschrift gesperrt (ADR 0416): der
  // Pruefbildschirm zeigt die Absage als Rueckfrage mit Haekchen, und "Str."
  // neben "Straße" ist dasselbe Haus.
  const angelegteEinheit: string[] = [];
  const ergebnis = await legeObjektAn(angemeldet, {
    ...objekt,
    // Ein Haus aus einem Vertrag entsteht mit „noch offen“: die
    // Vertragspruefung fragt nicht mehr nach der Eigentuemergemeinschaft, und
    // ein Nein aus einem nicht angefassten Kaestchen waere still (ADR 0337,
    // Punkte 1 und 2). Ein ausdrueckliches Ja bleibt.
    ist_weg: objekt.ist_weg === true ? true : null,
    // Ebenso das Abrechnungsprinzip: die Vertragspruefung fragt nicht danach,
    // und was die Pruefseite schickt, hat niemand gewaehlt. Die erste
    // Abrechnung fragt (ADR 0353, Punkt 2).
    abrechnungsprinzip: null,
    einheiten: [{ ...einheit, mietverhaeltnisse: [mv] }],
  }, 'vereinheitlicht', angelegteEinheit);
  if (!ergebnis.ok) return ergebnis;

  // Die eigene Wohnung nach Kennung, nicht die erste: hat eine gleichzeitige
  // Uebernahme ihre Wohnung schon an dieses Haus gehaengt (ADR 0416), steht
  // sie in der nach Bezeichnung sortierten Liste womoeglich vorn. Dann bekam
  // dieser Vertrag deren Mietverhaeltnis, oder die Absage unten (TF11 in der
  // CI zeitweise rot, Issue #1320).
  const neueEinheit = ergebnis.objekt.einheiten.find((e) => e.id === angelegteEinheit[0]);
  const neuesMv = neueEinheit?.mietverhaeltnisse[0];
  if (!neueEinheit || !neuesMv) {
    return fehler('serverfehler', 'Das Objekt entstand, die Einheit darin nicht.');
  }
  return {
    ok: true,
    objekt: ergebnis.objekt,
    einheit_id: neueEinheit.id,
    mietverhaeltnis_id: neuesMv.id,
    // Das Haus ist mit diesem Vertrag entstanden; es faellt ganz, samt
    // Wohnung und Mietverhaeltnis -- ausser ein Beleg haengt noch daran, dann
    // nur Mietverhaeltnis und Wohnung (`baueZurueck`).
    rueckbau: () => baueZurueck(angemeldet, neuesMv.id, [{ tabelle: 'objekt', id: ergebnis.objekt.id }], [
      { tabelle: 'mietverhaeltnis', id: neuesMv.id },
      { tabelle: 'einheit', id: neueEinheit.id },
    ]),
  };
}

/**
 * Haengt die Personen eines Garagenmietverhaeltnisses an die Personen der
 * Wohnung, mit der die Garage verbunden ist, wenn der Name passt
 * (`nameTrifft`, in beiden Reihenfolgen, wie die Verbindung selbst,
 * lib/garage.ts). Je Person der Garage genau eine passende der Wohnung; sonst
 * bleibt sie, wie sie ist. Was danach an keinem Mietverhaeltnis mehr haengt,
 * faellt weg (`raeumeMieterAuf`). Issue #1322.
 *
 * Bewusst neben dem Personenabgleich aus ADR 0223, der ohne gleiche
 * Kontaktangabe nie zusammenlegt: hier hat der Vermieter die Verbindung der
 * Garage mit dieser Wohnung bestaetigt, und mit ihr, dass es derselbe Mieter
 * ist.
 */
async function garageAnDiePersonDerWohnung(
  angemeldet: Angemeldet,
  garageMv: string,
  wohnungMv: string,
): Promise<Fehler | null> {
  const { client } = angemeldet;
  const zuordnung = await client.from('mietverhaeltnis_mieter')
    .select('mietverhaeltnis_id, mieter_id').in('mietverhaeltnis_id', [garageMv, wohnungMv]);
  if (zuordnung.error) return fehler('serverfehler', `Mieter der Garage lesen: ${zuordnung.error.message}`);
  const zeilen = zuordnung.data.map((z) => ({ mv: String(z.mietverhaeltnis_id), mieter: String(z.mieter_id) }));
  const ids = [...new Set(zeilen.map((z) => z.mieter))];
  if (ids.length === 0) return null;
  const personen = await client.from('mieter').select('id, vorname, nachname').in('id', ids);
  if (personen.error) return fehler('serverfehler', `Mieter der Garage lesen: ${personen.error.message}`);
  const name = new Map(personen.data.map((p) => [String(p.id), { vorname: p.vorname ?? null, nachname: p.nachname ?? null }]));

  const derWohnung = zeilen.filter((z) => z.mv === wohnungMv).map((z) => z.mieter);
  const derGarage = zeilen.filter((z) => z.mv === garageMv).map((z) => z.mieter);
  const umgehaengt: string[] = [];
  for (const id of derGarage) {
    if (derWohnung.includes(id)) continue;
    const n = name.get(id);
    const blatt = `${n?.vorname ?? ''} ${n?.nachname ?? ''}`.trim();
    if (blatt === '') continue;
    const passend = derWohnung.filter((w) => nameTrifft(blatt, name.get(w) ?? { vorname: null, nachname: null }) !== null);
    if (passend.length !== 1 || derGarage.includes(passend[0])) continue;
    const gesetzt = await client.from('mietverhaeltnis_mieter')
      .update({ mieter_id: passend[0] }).eq('mietverhaeltnis_id', garageMv).eq('mieter_id', id);
    if (gesetzt.error) return fehler('serverfehler', `Mieter der Garage zusammenlegen: ${gesetzt.error.message}`);
    derGarage.push(passend[0]);
    umgehaengt.push(id);
  }
  return raeumeMieterAuf(angemeldet, umgehaengt);
}

/**
 * Welche Haeuser der Vermieter sehen konnte (ADR 0416, Issue #1395): die, die
 * die Pruefseite beim Laden kannte, wenn sie es sagt; sonst die, die diese
 * Anfrage zu Beginn las. Rein.
 */
export function vorherBekannt(
  eingang: Pick<Uebernahmeeingabe, 'bekannte_objekte'>,
  zuBeginn: readonly { id: unknown }[],
): string[] {
  const liste = eingang.bekannte_objekte;
  if (Array.isArray(liste) && liste.every((k) => typeof k === 'string')) return [...liste];
  return zuBeginn.map((o) => String(o.id));
}

/**
 * Das Haus an der Anschrift des neuen Hauses, das entstanden ist, waehrend die
 * Uebernahme lief: an derselben vereinheitlichten Anschrift (ADR 0416) und
 * nicht unter den Haeusern, die der Vermieter sehen konnte (`vorherBekannt`).
 * Null, wenn es keines oder mehrere sind; dann bleibt die Absage, wie sie ist.
 */
async function ebenAngelegtesHaus(
  angemeldet: Angemeldet,
  objekt: Pick<Objekteingabe, 'strasse' | 'hausnummer' | 'plz'>,
  vorher: readonly string[],
): Promise<{ ok: true; objekt_id: string | null } | Fehler> {
  const { client, benutzerId } = angemeldet;
  const alle = await client.from('objekt').select('id, strasse, hausnummer, plz').eq('benutzer_id', benutzerId);
  if (alle.error) return fehler('serverfehler', `Anschriften lesen: ${alle.error.message}`);
  const gesucht = vereinheitlichteAnschrift({
    strasse: objekt.strasse ?? '', hausnummer: objekt.hausnummer ?? '', plz: objekt.plz ?? '',
  });
  const bekannt = new Set(vorher);
  const neu = alle.data.filter((o) => !bekannt.has(String(o.id)) && vereinheitlichteAnschrift({
    strasse: String(o.strasse ?? ''), hausnummer: String(o.hausnummer ?? ''), plz: String(o.plz ?? ''),
  }) === gesucht);
  return { ok: true, objekt_id: neu.length === 1 ? String(neu[0].id) : null };
}

/**
 * Ein vorhandenes Haus bekommt eine Wohnung oder ein weiteres Mietverhaeltnis.
 *
 * **Angehaengt und nicht ersetzt.** `ersetzeMietverhaeltnisse` waere der
 * naechstliegende Weg und der falsche: es loescht die vorhandenen. Der zweite
 * Vertrag derselben Wohnung — der Vormieter — wuerde damit den ersten
 * wegnehmen, und das faellt erst bei der naechsten Abrechnung auf.
 */
async function ergaenzeHaus(
  angemeldet: Angemeldet,
  objektId: string,
  einheitId: string | null,
  einheit: Omit<Einheitseingabe, 'mietverhaeltnisse'> | null,
  mv: Mietverhaeltniseingabe,
  vorgaenger: { id: string; ende_bisher: string | null; ende_neu: string; ende_vorlaeufig: boolean } | null = null,
): Promise<Angelegt> {
  const { client, benutzerId } = angemeldet;

  // Laeuft unter den Zugriffsregeln: ein fremdes Haus liefert null Zeilen und
  // ist von einem nicht vorhandenen nicht zu unterscheiden.
  const objekt = await client.from('objekt').select('id').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  let zielEinheit = einheitId;

  if (zielEinheit === null) {
    const neu = await client.from('einheit').insert({
      benutzer_id: benutzerId,
      objekt_id: objektId,
      bezeichnung: einheit!.bezeichnung.trim(),
      etage: einheit!.etage,
      wohnflaeche_m2: einheit!.wohnflaeche_m2,
      // Woher die Flaeche stammt (ADR 0356, Punkt 2): aus diesem Vertrag.
      wohnflaeche_herkunft: einheit!.wohnflaeche_m2 == null ? null : 'vertrag',
      miteigentumsanteil: einheit!.miteigentumsanteil,
      zimmer: einheit!.zimmer,
      nutzungsart: einheit!.nutzungsart,
      wird_vermietet: einheit!.wird_vermietet,
      hat_feuerstaette: einheit!.hat_feuerstaette,
      // Nur wenn die Eingabe sie nennt (ADR 0487); sonst die Vorgabe.
      ...(typeof einheit!.an_zentralheizung === 'boolean' ? { an_zentralheizung: einheit!.an_zentralheizung } : {}),
      ...(typeof einheit!.warmwasser_zentral === 'boolean' ? { warmwasser_zentral: einheit!.warmwasser_zentral } : {}),
    }).select('id').single();
    if (neu.error) return fehler('serverfehler', `Einheit anlegen: ${neu.error.message}`);
    zielEinheit = String((neu.data as Record<string, unknown>).id);
  } else {
    // Gehoert die genannte Wohnung auch zu diesem Haus? Ohne die Probe liesse
    // sich ein Mietverhaeltnis an eine Wohnung im Nachbarhaus haengen — beide
    // gehoeren dem Nutzer, die Zugriffsregel hat also nichts dagegen.
    const vorhanden = await client.from('einheit')
      .select('id, objekt_id').eq('id', zielEinheit).maybeSingle();
    if (vorhanden.error) return fehler('serverfehler', `Einheit lesen: ${vorhanden.error.message}`);
    if (!vorhanden.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' });
    if (String((vorhanden.data as Record<string, unknown>).objekt_id) !== objektId) {
      return absage(
        'zustand_unmoeglich',
        'nicht_in_diesem_objekt',
        { gegenstand: 'einheit' },
        'einheit_id',
      );
    }
  }

  // Der Vormieter endet **vor** dem Anlegen: sonst weist die Datenbank das
  // neue Mietverhaeltnis als Ueberschneidung ab (`mv_keine_ueberlappung`).
  // Scheitert danach das Anlegen, bekommt er sein altes Ende zurueck.
  const beendet = vorgaenger
    ? await beendeMietverhaeltnis(angemeldet, vorgaenger.id, vorgaenger.ende_neu, vorgaenger.ende_vorlaeufig)
    : null;
  if (beendet && !beendet.ok) return beendet;

  const angelegt = await legeMietverhaeltnisAn(angemeldet, zielEinheit, mv);
  if (typeof angelegt !== 'string') {
    // Die neu angelegte Wohnung faellt wieder, wenn das Mietverhaeltnis nicht
    // entsteht. Sonst stuende eine leere Wohnung im Haus, die niemand bestellt
    // hat. Dasselbe Rueckbaumuster wie in `legeObjektAn`.
    if (einheitId === null) await client.from('einheit').delete().eq('id', zielEinheit);
    if (beendet?.ok) await beendet.zuruecknehmen();
    return angelegt;
  }

  const neueEinheit = einheitId === null ? zielEinheit : null;
  const rueckbau = async (): Promise<Rueckstand> => {
    const rest = await baueZurueck(angemeldet, angelegt, [
      { tabelle: 'mietverhaeltnis', id: angelegt },
      ...(neueEinheit ? [{ tabelle: 'einheit' as const, id: neueEinheit }] : []),
    ]);
    if (beendet?.ok) await beendet.zuruecknehmen();
    return rest;
  };

  const baum = await einObjektMitBaum(angemeldet, objektId);
  if (!baum.ok) {
    await rueckbau();
    return baum;
  }

  return {
    ok: true,
    objekt: baum.objekt,
    einheit_id: zielEinheit,
    mietverhaeltnis_id: angelegt,
    rueckbau,
  };
}

/** Das eine Haus, vollstaendig, so wie die Stammdatenroute es liefert. */
async function einObjektMitBaum(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<{ ok: true; objekt: Objekt } | Fehler> {
  const alle = await ladeObjektbaeume(angemeldet);
  if (!alle.ok) return alle;
  const gefunden = alle.objekte.find((o) => o.id === objektId);
  if (!gefunden) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  return { ok: true, objekt: gefunden };
}

// --- Die Bestaetigung einer ungeprueften Uebernahme, ADR 0206 ------------------

export type Bestaetigungsantwort = UebernahmeBestaetigt | Fehler;

/**
 * Ein ungeprueft uebernommenes Blatt bestaetigen. Die Handlung hinter
 * `uebernahmeBestaetigen`. ADR 0206, Punkt 6.
 *
 * Eine Nutzerhandlung nach Regel 8 und keine Bestaetigungsabfrage: ohne
 * `bestaetigt: true` geschieht nichts, wie beim Abschluss der Einrichtung.
 * Bestaetigt wird nur, was ungeprueft uebernommen ist; ein nie uebernommenes
 * Blatt wird auf dem Pruefbildschirm uebernommen, ein geprueftes ist es schon.
 *
 * Ein Mietvertrag geht an `bestaetigeVertrag`, eine eigene Abrechnung an
 * `bestaetigeAbrechnung` -- dort bestaetigt sie sonst die Umlage des Hauses
 * (ADR 0216), und dieser Weg ist der fuer ein einzelnes Blatt.
 */
export async function bestaetigeUebernahme(
  angemeldet: Angemeldet,
  belegId: string,
  bestaetigt: boolean,
): Promise<Bestaetigungsantwort> {
  if (!bestaetigt) {
    return absage('rumpf_ungueltig', 'angaben_erst_bestaetigen', {}, 'bestaetigt');
  }
  const { client } = angemeldet;
  const spalten = 'id, teil_von, geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am';

  const zeile = await client.from('beleg').select(spalten).eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const b = zeile.data as unknown as Record<string, unknown>;
  const kopfId = (b.teil_von as string | null) ?? belegId;
  const kopf = kopfId === belegId ? b : await (async () => {
    const k = await client.from('beleg').select(spalten).eq('id', kopfId).maybeSingle();
    return (k.data as unknown as Record<string, unknown> | null) ?? b;
  })();

  // Die geltende Art: bestaetigt vor gelesen (ADR 0234).
  const art = (kopf.geltende_art as string | null) ?? null;
  if (art !== 'mietvertrag' && art !== 'eigene_abrechnung') {
    return absage('falsche_art', 'nur_vertrag_oder_abrechnung', {});
  }
  if (kopf.vom_nutzer_geprueft) {
    return absage('bereits_bestaetigt', 'schon_uebernommen', { gegenstand: 'dokument' });
  }
  if (!kopf.automatisch_uebernommen_am) {
    return absage('zustand_unmoeglich', 'noch_nicht_uebernommen', { gegenstand: 'dokument' });
  }

  // Hat eine gleichzeitige Anfrage den Haken eben gesetzt, antwortet diese
  // wie auf ein schon bestaetigtes Dokument, und die Route vermerkt nichts.
  if (art === 'eigene_abrechnung') {
    const bestaetigtBlatt = await bestaetigeAbrechnung(angemeldet, kopfId);
    if (!bestaetigtBlatt.ok) return bestaetigtBlatt;
    if (!bestaetigtBlatt.umgestellt) return absage('bereits_bestaetigt', 'schon_uebernommen', { gegenstand: 'dokument' });
    return {
      ok: true, beleg_id: kopfId, dokumentart: art,
      mietverhaeltnis_id: null, eigene_abrechnung_id: bestaetigtBlatt.eigene_abrechnung_id,
    };
  }
  const bestaetigtVertrag = await bestaetigeVertrag(angemeldet, kopfId);
  if (!bestaetigtVertrag.ok) return bestaetigtVertrag;
  if (!bestaetigtVertrag.umgestellt) return absage('bereits_bestaetigt', 'schon_uebernommen', { gegenstand: 'dokument' });
  return {
    ok: true, beleg_id: kopfId, dokumentart: art,
    mietverhaeltnis_id: bestaetigtVertrag.mietverhaeltnis_id, eigene_abrechnung_id: null,
  };
}

/** Die Wohnungsfelder im Feldabgleich eines Vertrags. Stehen sie dort, entstand die Wohnung neu. */
const WOHNUNGSFELDER = new Set(['einheit_bezeichnung', 'zimmer', 'wohnflaeche_hundertstel', 'nutzungsart']);

/**
 * Einen ungeprueft uebernommenen Vertrag bestaetigen: das bestehende
 * Mietverhaeltnis gilt, wie es jetzt dasteht. ADR 0206, Punkt 6.
 *
 * **Es entsteht nichts.** Kein zweites Mietverhaeltnis, keine Wohnung, kein
 * Haus: berichtigt wird vorher ueber die Stammdaten, und bestaetigt wird der
 * Stand danach. Der Kopf muss ungeprueft uebernommen sein; das prueft, wer
 * aufruft (`bestaetigeUebernahme`, `schliesseAbUndBestaetige`).
 *
 * Zwei Dinge geschehen, in dieser Reihenfolge:
 *
 * 1. Der Haken am Blatt, mit dem Haus des Mietverhaeltnisses. Er ist die
 *    Aussage.
 * 2. Ein zweiter Feldabgleich mit `angesehen` wahr. Gelesen und vorgeschlagen
 *    wie beim ersten, eingegeben ist, was jetzt am Mietverhaeltnis steht
 *    (`zweiterAbgleich`). So bekommt gerade der klar gelesene Vertrag ein
 *    menschliches Urteil, an dem sich `SCHWELLE_KLAR` messen laesst.
 *
 * Der Haken nur, wo er noch fehlt, und der zweite Abgleich nur, wenn diese
 * Anfrage ihn gesetzt hat (Durchsicht von #509, 2026-09-30): zwei
 * gleichzeitige Bestaetigungen ergaeben sonst zwei zweite Abgleiche.
 * `umgestellt` falsch heisst, eine andere war schneller, und nichts ist
 * geschrieben.
 */
export async function bestaetigeVertrag(
  angemeldet: Angemeldet,
  kopfId: string,
): Promise<{ ok: true; mietverhaeltnis_id: string; umgestellt: boolean } | Fehler> {
  const { client } = angemeldet;

  const bestand = await ladeObjektbaeume(angemeldet);
  if (!bestand.ok) return bestand;
  let gefunden: { haus: Objekt; wohnung: Objekt['einheiten'][number]; mv: Objekt['einheiten'][number]['mietverhaeltnisse'][number] } | null = null;
  for (const haus of bestand.objekte) {
    for (const wohnung of haus.einheiten) {
      const mv = wohnung.mietverhaeltnisse.find((m) => m.beleg_id === kopfId);
      if (mv) gefunden = { haus, wohnung, mv };
    }
  }
  if (!gefunden) {
    return fehler(
      'zustand_unmoeglich',
      'Zu diesem Vertrag gibt es kein Mietverhältnis mehr. Übernehmen Sie ihn nicht erneut, '
        + 'sondern legen Sie das Mietverhältnis unter Mieter an.',
    );
  }

  const erster = await ungesehenerAbgleich(client, kopfId, 'mietvertrag');
  if (!erster.ok) return erster;
  const vorlage = await ladeVertragsfelder(client, kopfId);
  const wahl = {
    objektNeu: erster.zeilen.some((z) => z.feld.startsWith('objekt_')),
    einheitNeu: erster.zeilen.some((z) => WOHNUNGSFELDER.has(z.feld)),
  };
  const jetzt = vorlage.ok
    ? vergleicheVertrag(
      vorlage.felder, vertragseingangAusBestand(gefunden.haus, gefunden.wohnung, gefunden.mv, wahl), vorlage.mieter,
    )
    : [];

  const abgehakt = await client.from('beleg')
    .update({ vom_nutzer_geprueft: true, objekt_id: gefunden.haus.id })
    .eq('id', kopfId).eq('vom_nutzer_geprueft', false)
    .select('id');
  if (abgehakt.error) {
    return fehler('serverfehler', `Dokument als geprüft vermerken: ${abgehakt.error.message}`);
  }
  if ((abgehakt.data ?? []).length === 0) return { ok: true, mietverhaeltnis_id: gefunden.mv.id, umgestellt: false };

  await halteFest(angemeldet, {
    belegId: kopfId,
    extraktionId: erster.extraktionId ?? (vorlage.ok ? vorlage.extraktionId : null),
    bogen: 'mietvertrag',
    zeilen: erster.zeilen.length ? zweiterAbgleich(erster.zeilen, jetzt) : jetzt,
    angesehen: true,
  });

  return { ok: true, mietverhaeltnis_id: gefunden.mv.id, umgestellt: true };
}

/** Die Mieter einer Eingabe als Namen, wenn keine Lesung da ist. */
function mieterAusEingabe(mv: Mietverhaeltniseingabe): { vorname: string | null; nachname: string | null }[] {
  const liste = mv.mieter?.length ? mv.mieter : mv.hauptmieter ? [mv.hauptmieter] : [];
  return liste.map((m) => ({ vorname: m.vorname ?? null, nachname: m.nachname ?? null }));
}
