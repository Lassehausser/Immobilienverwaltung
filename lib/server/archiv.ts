// Das Archiv: Dokumente ohne Wirkung. ADR 0227, Issue #495.
//
// **Warum es das gibt.** Seit ADR 0226 gehoert ein Anpassungsschreiben zu dem
// Vertrag, dessen Miete es aendert, und wird mit ihm als Mietstufe bestaetigt.
// Uebrig bleiben Schreiben, die fuer den Betrieb keine Wirkung haben, oder zu
// denen kein Mietverhaeltnis gefunden wird. Sie standen als offene Aufgabe im
// Eingang, und der einzige Weg hinaus war das Erledigen ohne Stufe -- als Knopf
// irrefuehrend (ADR 0226, Festlegung 16). Lasse hat am 2026-09-30 festgelegt:
// was sicher keine Wirkung hat, ordnet die Software ins Archiv ein, mit Grund;
// was eine haben koennte, bleibt Aufgabe. **Im Zweifel nicht einordnen.**
//
// **Was zum Archiv gehoert, steht hier und nur hier** (ADR 0227, Punkt 8):
//
//   von der Software eingeordnet   ein ungeprueftes Mieterhoehungsschreiben,
//                                  das die Einstufung ohne Wirkung sieht
//   von Ihnen archiviert           ein Schreiben, das der Vermieter ohne Stufe
//                                  geprueft hat, und aus dem keine Anpassung
//                                  wurde
//   frueherer Vertrag              ein Mietvertrag, den der Vermieter als
//                                  frueheren markiert hat (ADR 0213); die
//                                  Quelle bleibt `beleg.frueherer_vertrag`
//   zu keinem Objekt               eine eigene Abrechnung, die nach dem
//                                  Vermieter zu keinem seiner Objekte gehoert
//                                  (ADR 0391, #942); die Quelle ist der
//                                  Vermerk `abrechnung_archiv` am Kopf. Nie
//                                  von der Software eingeordnet.
//
// **Berechnet, nicht gespeichert** (Lasse, 2026-09-30). Die Einstufung laeuft
// bei jedem Aufruf gegen den heutigen Stand: kommt ein Vertrag dazu, zu dem ein
// Schreiben passt, oder legt der Vermieter ein Objekt an, ist es beim naechsten
// Aufruf anders eingestuft, und ein neuer Grund ist nur Code. Gespeichert ist
// allein, was der Vermieter selbst tut: anwenden, archivieren, zurueckholen.
// Zurueckgeholt heisst `beleg.zurueckgeholt_am` (Migration 0069): danach ordnet
// die Software das Dokument nie wieder von selbst ein.
//
// Fuenf Gruende, aus denen die Software ein Schreiben einordnet
// (`Einordnungsgrund`, lib/vertrag.ts):
//
//   vor_beginn         es geht an den Mieter eines frueheren Mietverhaeltnisses
//                      im selben Objekt -- auf das in dessen Einheit schon ein
//                      anderes folgte --, ist geschrieben und gilt vor dessen
//                      Beginn, und der lag vor dem Abrechnungszeitraum
//   frueherer_vertrag  es geht an den Mieter eines Vertrags, der als frueherer
//                      markiert ist (ADR 0213), im selben Objekt, und ist in
//                      dessen Zeit geschrieben
//   schon_erfasst      die Miete ist an diesem Tag schon genau so erfasst
//   in_mark            die Betraege stehen in DM, und es stammt aus der Zeit
//                      der DM
//   fremde_anschrift   die Anschrift gehoert nach ADR 0228 zu keinem Objekt,
//                      und keine der drei Gegenproben schlaegt an
//
// Der Mieter heisst bei den ersten beiden in Vor- und Familienname gleich,
// ohne Lesefehler (`gleicherEmpfaenger`), und eine gelesene Lage widerspricht
// nicht. Beides ist strenger als die Vorbelegung, weil der Vermieter ein
// Schreiben im Archiv nicht ansieht (Durchsicht vom 2026-09-30).
//
// **Ein Schreiben, zu dem kein Mietverhaeltnis gefunden wird, ist eine
// Aufgabe**, gleich wie alt (Lasse, nach der Probe vom 2026-09-30): "Zu diesem
// Schreiben wurde kein Mietverhaeltnis gefunden." Es kann an eine Vormieterin
// gehen -- oder an einen heutigen Mieter, dessen Vertrag fehlt, und dann
// bestimmt eine alte Erhoehung seine heutige Miete. Der Vermieter waehlt dann
// das Mietverhaeltnis selbst (`von_hand`, lib/server/mietanpassung.ts), laedt
// den Vertrag nach, archiviert das Schreiben oder entfernt die Datei.
//
// **Die Anschrift ist der Anker**, und die Zuordnung dient nur der Pruefung
// (Punkt 6). An einer Aufgabe steht sie, berechnet; an einem Dokument im
// Archiv steht keine -- nur, was gelesen ist, und ein Objekt, das schon am
// Beleg stand (Punkt 7).
//
// Kein Modell entscheidet (Regel 3): verglichen werden Zeichenketten, Daten und
// Betraege, ueber dieselbe Zuordnung wie beim Vertrag (lib/mietanpassung.ts,
// lib/anschrift.ts). Keine Stufe entsteht und keine Miete aendert sich
// (Regel 8).

import { nennenBeide, stichtag as stichtagAus0213, vereinbareLage, zerlegeLage, type Lage } from '../beleg/wiedererkennung.ts';
import { zweitesSchreiben } from '../beleg/schreiben.ts';
import { vollerName } from '../beleg/personen.ts';
import { vergleicheAnschrift, type Hausanschrift } from '../anschrift.ts';
import { gleicherEmpfaenger, istTreffer, ohneBetrag, zeichenZu, type Betraege, type Namensteile, type Zeichen } from '../mietanpassung.ts';
import {
  aendertNichts, angewendeteSchreiben, bestandAm, betragFehlt, datumText, fruehereVertraege, ladeSchreiben, neueBetraege,
  objektDesSchreibens, offeneVertraege, schreibenMitAnpassung, zieleAusBestand, zurAnschrift,
  type Bestandsziel, type FruehererVertrag, type GelesenesSchreiben, type Objektanschrift, type Vertragsziel,
} from './mietanpassung.ts';
import { dokumentaufbau } from './blatt.ts';
import { fremdeVertraege, istFremderVertrag } from './fremde-vertraege.ts';
import { ladeProfil } from './profil.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { heute } from './wiedererkennung.ts';
import type { GepruefteEigeneAbrechnung, GepruefteMietanpassung } from '../beleg/pruefung.ts';
import { archivantwort, imArchiv, ohneArchivvermerk, type Archivantwort } from '../fremde-abrechnung.ts';
import {
  dokumentgruppe,
  type Archiveinstufung, type Archiveintrag, type Archivgrund, type Aufgabengrund, type Einordnungsgrund,
  type Einstufungsliste, type Fehler, type Mietverhaeltnis, type Schreibaufgabe, type SchreibenEingeordnet,
  type Zurueckgeholt,
} from '../vertrag.ts';

export type { Archivgrund, Aufgabengrund, Einordnungsgrund };

/** Eine Einstufung: offene Aufgabe oder Dokument im Archiv. */
export type Einstufung = Archiveinstufung;

/**
 * Die Gruende im Archiv in kurzen Worten: die fuenf der Software (ADR 0227,
 * Punkt 2, im Wortlaut dort) und die beiden des Vermieters. Nach der
 * Wortliste (ADR 0145) mit „Objekt“ statt „Haus“. Nicht „abgelegt“: das liest
 * sich wie eine Durchsicht und heisst im Produkt schon „hochgeladen, noch nicht
 * gelesen“ (Punkt 9).
 */
export const ARCHIVGRUENDE: Record<Archivgrund, string> = {
  vor_beginn: 'gilt vor Beginn des heutigen Mietverhältnisses',
  frueherer_vertrag: 'gehört zu einem früheren Vertrag',
  schon_erfasst: 'Miete ist schon so erfasst',
  // PLATZHALTER: Wortlaut offen, Meldungsdurchsicht (ADR 0334). Lasse, 2026-10-19.
  ueberholt: 'eine spätere Miete gilt schon vor dem letzten Abrechnungsjahr',
  in_mark: 'Beträge in DM',
  fremde_anschrift: 'die Anschrift gehört zu keinem Ihrer Objekte',
  von_ihnen_archiviert: 'von Ihnen archiviert',
  von_ihnen_als_frueherer_vertrag: 'von Ihnen als früherer Vertrag markiert',
  // PLATZHALTER: Wortlaut offen, Meldungsdurchsicht (ADR 0334). ADR 0336, Punkt 2.
  vormieter_vor_grenze: 'früherer Vertrag, der Nachmieter zog vor dem letzten Abrechnungsjahr ein',
  // PLATZHALTER wie darueber. ADR 0391.
  von_ihnen_keinem_objekt: 'gehört zu keinem Ihrer Objekte',
  // PLATZHALTER: Wortlaut offen, Meldungsdurchsicht (ADR 0334). ADR 0389, Punkt 9.
  vermieter_ist_jemand_anderes: 'der Vermieter ist laut Ihren Angaben jemand anderes',
};

/** Die Gruende, die der Vermieter selbst gesetzt hat; alle anderen setzt die Software. */
const VOM_VERMIETER: ReadonlySet<Archivgrund> = new Set([
  'von_ihnen_archiviert', 'von_ihnen_als_frueherer_vertrag', 'von_ihnen_keinem_objekt', 'vermieter_ist_jemand_anderes',
]);

/** Die Gruende einer Aufgabe in kurzen Worten, wie `ARCHIVGRUENDE` fuer das Archiv. */
export const AUFGABENGRUENDE: Record<Aufgabengrund, string> = {
  kein_mietverhaeltnis: 'kein Mietverhältnis gefunden',
  aendert_miete: 'ändert die Miete',
  vertrag_offen: 'Vertrag noch nicht übernommen',
  mehrdeutig: 'nicht eindeutig zuzuordnen',
  betrag_fehlt: 'Betrag in Euro fehlt',
  ohne_stichtag: 'ohne Stichtag',
  zweites_schreiben: 'zweites Schreiben in derselben Datei',
  keine_anpassung: 'nicht als Mietanpassung gelesen',
  nicht_zuzuordnen: 'keinem Objekt zuzuordnen',
  frueherer_vertrag_im_zeitraum: 'früherer Vertrag im Abrechnungszeitraum',
  vor_beginn_offen: 'vor dem Beginn des Mietverhältnisses',
  nach_ende: 'nach dem Ende des Mietverhältnisses',
  zurueckgeholt: 'von Ihnen zurückgeholt',
};

/** Der Satz zu einem Schreiben, zu dem kein Mietverhaeltnis gefunden wird. Wortlaut von Lasse, 2026-09-30. */
export const KEIN_MIETVERHAELTNIS = 'Zu diesem Schreiben wurde kein Mietverhältnis gefunden.';

/** Der Satz an einem Schreiben, das der Vermieter zurueckgeholt hat und das sonst im Archiv stuende. */
export const ZURUECKGEHOLT = 'Sie haben dieses Schreiben aus dem Archiv zurückgeholt; die Software ordnet es nicht wieder ein.';

/**
 * Der Satz, der ueberall stehen muss, wo ein Dokument aus dem Archiv erscheint:
 * wer es eingeordnet hat und warum. ADR 0227, Punkt 9. Rein.
 */
export function archivsatz(grund: Archivgrund): string {
  if (grund === 'von_ihnen_archiviert') return 'Von Ihnen archiviert.';
  if (grund === 'von_ihnen_als_frueherer_vertrag') return 'Von Ihnen als früherer Vertrag markiert und nicht übernommen.';
  if (grund === 'von_ihnen_keinem_objekt') return 'Von Ihnen archiviert: gehört zu keinem Ihrer Objekte.';
  // PLATZHALTER: Wortlaut offen (ADR 0334). ADR 0389, Punkt 9.
  if (grund === 'vermieter_ist_jemand_anderes') return 'Von Ihnen als Mietvertrag eines anderen Vermieters angegeben und nicht übernommen.';
  return `Von der Software eingeordnet, nicht von Ihnen geprüft: ${ARCHIVGRUENDE[grund]}.`;
}

/** Der Satz in der Antwort des Zurueckholens, wenn es ein frueherer Vertrag war. ADR 0227, Punkt 10. */
export const AUSZUG_WIEDER_ANGEBEN = 'Haben Sie beim Markieren als früherer Vertrag einen Auszug angegeben, geben Sie ihn '
  + 'bei der Übernahme wieder an: er steht nicht am Dokument.';

/** Wohin ein Schreiben gehoert -- so gut es geht, mit der Anschrift als Anker. Berechnet, nie geschrieben. */
export type Zuordnung = Pick<Schreibaufgabe, 'objekt_id' | 'mietverhaeltnis_id' | 'vertrag_id'>;

/** Was die Einstufung ueber den Bestand wissen muss. Einmal je Anfrage geladen. */
export type Einstufungslage = {
  /** Die Mietverhaeltnisse im Bestand, mit ihren Stufen (`zieleAusBestand`). */
  bestand: readonly Bestandsziel[];
  /** Die gelesenen, noch nicht uebernommenen Vertraege (`offeneVertraege`). */
  vertraege: readonly Vertragsziel[];
  /** Die Objekte, fuer die Zuordnung ueber die Anschrift. */
  objekte: readonly Objektanschrift[];
  /** Heute, JJJJ-MM-TT: fuer den Stichtag aus ADR 0213 und die Zustimmung. */
  heute: string;
  /**
   * Die als frueher markierten Vertraege (`fruehereVertraege`, ADR 0213). Ohne
   * sie kommt kein Schreiben als `frueherer_vertrag` ins Archiv.
   */
  fruehere?: readonly FruehererVertrag[];
  /**
   * Die Anschrift des Vermieters im Profil, fuer die Gegenprobe bei
   * `fremde_anschrift`: die gelesene Anschrift kann die des Absenders sein.
   * Null, wenn im Profil keine lesbare steht. **Fehlt das Feld, ist das Profil
   * nicht gelesen, und `fremde_anschrift` wird nicht vergeben.**
   */
  vermieteranschrift?: Hausanschrift | null;
};

/**
 * Bis wann Betraege in DM zu erwarten sind: die Mark war bis zum 31.12.2001
 * Zahlungsmittel. Ein Schreiben in DM mit einem spaeteren Datum ist keines aus
 * der Zeit der DM, sondern wahrscheinlicher eines, an dem die Waehrung falsch
 * erkannt ist. Es bleibt Aufgabe.
 */
export const ENDE_DER_MARK = '2002-01-01';

type Treffer = { ziel: Bestandsziel | Vertragsziel; zeichen: Zeichen };
type Bestandstreffer = { ziel: Bestandsziel; zeichen: Zeichen };

/**
 * Ob die Miete an diesem Tag schon genau so erfasst ist. Rein.
 *
 * - Eine **reine Bestaetigung** nennt keinen Tag der Aenderung, nur, was an
 *   ihrem Datum gilt: sie ist erfasst, wenn jeder gelesene Betrag dem
 *   gleicht, was dort an diesem Tag gilt (`aendertNichts`, ADR 0226).
 * - Eine **Erhoehung** nennt den Tag, ab dem sie gilt: sie ist erfasst, wenn
 *   eine Stufe genau an diesem Tag mit genau ihren Betraegen beginnt -- von
 *   Hand eingetragen, oder aus demselben Schreiben, das ein zweites Mal
 *   hochgeladen ist. Gilt derselbe Betrag schon seit einem anderen Tag,
 *   widersprechen Schreiben und Bestand einander, und das ist ein Zweifel.
 *   Und nur, wenn sie vor heute gilt: eine kuenftige Erhoehung fragt beim
 *   Anwenden noch nach der Zustimmung (ADR 0119), das waere eine Wirkung.
 *
 * Nie, wenn ein Betrag in Euro fehlt (`betragFehlt`).
 */
export function schonErfasst(
  g: GepruefteMietanpassung,
  tag: string,
  mv: Pick<Mietverhaeltnis, 'kaltmieten' | 'vorauszahlungen'>,
  heute: string,
): boolean {
  if (betragFehlt(g)) return false;
  if (g.nurBestaetigung === true) return aendertNichts(g, bestandAm(mv, tag));
  if (tag >= heute) return false;
  const neu = neueBetraege(g);
  const km = (mv.kaltmieten ?? []).find((k) => k.gueltig_ab === tag) ?? null;
  const vz = (mv.vorauszahlungen ?? []).find((v) => v.gueltig_ab === tag) ?? null;
  if (neu.kaltmiete_cent !== null && (km === null || Number(km.betrag_cent) !== neu.kaltmiete_cent)) return false;
  if (neu.vorauszahlung_betriebskosten_cent !== null
    && (vz === null || Number(vz.betriebskosten_cent) !== neu.vorauszahlung_betriebskosten_cent)) return false;
  if (neu.vorauszahlung_heizkosten_cent !== null
    && (vz === null || Number(vz.heizkosten_cent) !== neu.vorauszahlung_heizkosten_cent)) return false;
  return true;
}

/**
 * Ob eine spaetere Stufe das Schreiben ueberholt hat, bevor die Zeit beginnt,
 * die noch zaehlt (Lasse, 2026-10-19). Jeder Betrag, den das Schreiben aendert,
 * hat im Mietverhaeltnis eine spaetere Stufe derselben Art, und die beginnt
 * spaetestens am Stichtag aus ADR 0213. Ab dort haengt keine Miete und keine
 * Vorauszahlung mehr an dem Schreiben: Es aendert nur Vergangenes, das in
 * keine offene Abrechnung reicht. Etwa eine Erhoehung von 2010, wenn 2019
 * schon die naechste kam.
 */
export function ueberholt(
  g: GepruefteMietanpassung,
  tag: string,
  mv: Pick<Mietverhaeltnis, 'kaltmieten' | 'vorauszahlungen'>,
  grenze: string,
): boolean {
  if (betragFehlt(g)) return false;
  return ueberholtDurch(neueBetraege(g), tag, mv, grenze);
}

/**
 * Dasselbe an den neuen Betraegen, ohne die Lesung: fuer das Anwenden ohne
 * Blick (`wendeSchreibenSelbstAn`), das vom Vorschlag ausgeht.
 */
export function ueberholtDurch(
  neu: Betraege,
  tag: string,
  mv: Pick<Mietverhaeltnis, 'kaltmieten' | 'vorauszahlungen'>,
  grenze: string,
): boolean {
  if (tag >= grenze) return false;
  const spaeter = (stufen: readonly { gueltig_ab: string }[] | undefined) =>
    (stufen ?? []).some((x) => x.gueltig_ab > tag && x.gueltig_ab <= grenze);
  const vorauszahlung = neu.vorauszahlung_betriebskosten_cent !== null || neu.vorauszahlung_heizkosten_cent !== null;
  if (neu.kaltmiete_cent === null && !vorauszahlung) return false;
  if (neu.kaltmiete_cent !== null && !spaeter(mv.kaltmieten)) return false;
  if (vorauszahlung && !spaeter(mv.vorauszahlungen)) return false;
  return true;
}

/** Ob der Tag in die Zeit des Ziels faellt: ab dem Beginn und nicht nach dem Ende. */
function faelltHinein(tag: string, ziel: { beginn: string | null; ende: string | null }): boolean {
  return (ziel.beginn === null || tag >= ziel.beginn) && (ziel.ende === null || tag <= ziel.ende);
}

/** Das eine Element, oder null. */
function einziges<T>(liste: readonly T[]): T | null {
  return liste.length === 1 ? liste[0] : null;
}

/** Die Lage der Einheit, die das Schreiben nennt, oder null. */
function gelesenLage(s: GelesenesSchreiben): string | null {
  const w = s.roh.einheit_lage;
  return typeof w === 'string' && w.trim() !== '' ? w.trim() : null;
}

/**
 * Ob die Lage, die das Schreiben nennt, zu einer Einheit passt -- fuer das
 * Archiv, also streng. Nennt es keine, widerspricht nichts. Nennt es eine, muss
 * sie lesbar sein, die der Einheit auch, beide muessen etwas Gemeinsames nennen
 * und einander nicht widersprechen (`vereinbareLage`, ADR 0223). Eine Lage, die
 * der Katalog nicht kennt ("Garage 3"), ist ein Zweifel. Rein.
 */
export function lageVertraeglich(gelesen: string | null, einheit: Lage | null): boolean {
  if (gelesen === null) return true;
  const l = zerlegeLage(gelesen);
  return l !== null && einheit !== null && nennenBeide(l, einheit) && vereinbareLage(l, einheit);
}

/**
 * Ob ein Mietverhaeltnis ein frueheres ist: in seiner Einheit hat danach ein
 * anderes begonnen, spaetestens heute. Rein.
 */
function fruehes(mv: Bestandsziel, bestand: readonly Bestandsziel[], heute: string): boolean {
  const beginn = mv.beginn;
  if (beginn === null) return false;
  return bestand.some((z) => z.id !== mv.id && z.einheit_id === mv.einheit_id
    && z.beginn !== null && z.beginn > beginn && z.beginn <= heute);
}

/**
 * Wann nach dem Beginn eines frueheren Vertrags im selben Objekt zuerst wieder
 * ein Mietverhaeltnis begann -- im Bestand, in einem gelesenen, noch nicht
 * uebernommenen Vertrag oder in einem anderen frueheren. Rein.
 *
 * Die Einheit eines frueheren Vertrags ist nicht gespeichert (ADR 0213 legt
 * ihn nur unter sein Objekt), und damit auch sein Nachfolger nicht. Genommen
 * wird deshalb der frueheste Beginn im ganzen Objekt: er liegt nie nach dem des
 * Nachfolgers. So endet die Zeit, in der ein Schreiben zu ihm gehoeren kann,
 * eher zu frueh als zu spaet.
 */
function naechsterBeginn(v: FruehererVertrag, lage: Einstufungslage): string | null {
  const nach = v.beginn;
  if (nach === null || v.objekt_id === null) return null;
  const imObjekt = (id: string | null) => id === v.objekt_id;
  const beginne = [
    ...lage.bestand.filter((z) => imObjekt(z.objekt_id)).map((z) => z.beginn),
    ...lage.vertraege.filter((z) => zurAnschrift(z, lage.objekte).passend.some((o) => imObjekt(o.id))).map((z) => z.beginn),
    ...(lage.fruehere ?? []).filter((z) => z.id !== v.id && imObjekt(z.objekt_id)).map((z) => z.beginn),
  ].filter((b): b is string => b !== null && b > nach).sort();
  return beginne[0] ?? null;
}

/**
 * Die als frueher abgelegten Vertraege (ADR 0213), zu denen ein Schreiben
 * gehoert. Rein. ADR 0227, Durchsicht vom 2026-09-30.
 *
 * Alles muss zutreffen:
 *
 * - Der Vertrag liegt unter dem Objekt, das die Einstufung dem Schreiben
 *   zuordnet.
 * - Der Empfaenger heisst wie sein Mieter, in Vor- und Familienname, ohne
 *   Lesefehler (`gleicherEmpfaenger`).
 * - Das Datum des Schreibens -- und, wo gelesen, sein Stichtag -- liegt in
 *   seiner Zeit: nach seinem Beginn, vor dem naechsten Beginn im Objekt
 *   (`naechsterBeginn`) und nicht nach einem gelesenen Mietende. Ist keine der
 *   beiden Grenzen bekannt, ist die Zeit nicht zu sagen.
 * - Eine Lage, die das Schreiben nennt, passt zu der des Vertrags
 *   (`lageVertraeglich`).
 */
export function fruehereVertraegeDesSchreibens(
  s: GelesenesSchreiben,
  lage: Einstufungslage,
  objektId: string,
): FruehererVertrag[] {
  const brief = s.geprueft.schreibenDatum;
  if (brief === null) return [];
  const st = s.stichtag;
  return (lage.fruehere ?? []).filter((v) => {
    const beginn = v.beginn;
    if (v.objekt_id !== objektId || beginn === null) return false;
    if (!gleicherEmpfaenger(s.zeichen.empfaenger, v.mieter)) return false;
    const bis = naechsterBeginn(v, lage);
    if (bis === null && v.ende === null) return false;
    const inSeinerZeit = (tag: string) => tag > beginn && (bis === null || tag < bis) && (v.ende === null || tag <= v.ende);
    if (!inSeinerZeit(brief) || (st !== null && !inSeinerZeit(st))) return false;
    return lageVertraeglich(gelesenLage(s), zerlegeLage(v.lage, v.etage));
  });
}

/** Was die Einstufung eines Schreibens innen ergibt, bevor es zur Antwort wird. */
type Befund =
  | { archiv: true; grund: Einordnungsgrund; satz: string; zuordnung: Zuordnung }
  | { archiv: false; grund: Aufgabengrund; satz: string; zuordnung: Zuordnung };

/** Anschrift, Empfaenger und Datum eines Schreibens, wie gelesen. ADR 0227, Punkt 7. Rein. */
export function gelesenesAmSchreiben(s: GelesenesSchreiben): Pick<Archiveintrag, 'anschrift' | 'empfaenger' | 'datum'> {
  return {
    anschrift: {
      strasse: s.zeichen.strasse, hausnummer: s.zeichen.hausnummer, plz: s.zeichen.plz ?? null, ort: s.zeichen.ort ?? null,
    },
    empfaenger: namen(s.zeichen.empfaenger),
    datum: s.zeichen.datum,
  };
}

function namen(personen: readonly Namensteile[]): string[] {
  return personen.map((p) => vollerName(p)).filter((n) => n !== '');
}

/**
 * Ein Dokument im Archiv, mit dem, was gelesen ist, und dem Satz, wer es
 * eingeordnet hat. Das Objekt nur vom Beleg: das Einordnen setzt keines, und
 * eine berechnete Zuordnung geht nicht mit (ADR 0227, Punkte 6 und 7).
 */
function archiveintrag(
  beleg: { id: string; objekt_id: string | null; art: string | null },
  grund: Archivgrund,
  satz: string,
  gelesen: Pick<Archiveintrag, 'anschrift' | 'empfaenger' | 'datum'>,
): Archiveintrag {
  const vonDerSoftware = !VOM_VERMIETER.has(grund);
  return {
    beleg_id: beleg.id,
    archiv: true,
    grund,
    eingeordnet_von: vonDerSoftware ? 'software' : 'vermieter',
    grund_text: ARCHIVGRUENDE[grund],
    satz,
    archivsatz: archivsatz(grund),
    dokumentgruppe: dokumentgruppe(beleg.art),
    objekt_id: beleg.objekt_id,
    ...gelesen,
  };
}

/**
 * Die Gegenproben fuer `fremde_anschrift` (ADR 0227, Punkt 2; ADR 0228). Null,
 * wenn keine anschlaegt; sonst der Satz, warum es Aufgabe bleibt. Rein.
 *
 * - Die Anschrift ist nicht die des Vermieters im Profil: das Modell kann den
 *   Absender gelesen haben, bei einem Mieterhoehungsschreiben der Vermieter
 *   selbst. Ist das Profil nicht gelesen, schlaegt die Probe an.
 * - Sie passt zu keinem gelesenen, noch nicht uebernommenen Vertrag, und ist
 *   keinem ungefaehr (Stufe `unklar`).
 * - Der Empfaenger heisst nicht genau wie ein Mieter im Bestand oder in einem
 *   offenen Vertrag -- und auch nicht nur so aehnlich: ein solcher Name ist
 *   nach Punkt 5 nie ein Grund fuer das Archiv.
 */
export function gegenprobeFremd(s: GelesenesSchreiben, lage: Einstufungslage): string | null {
  const v = lage.vermieteranschrift;
  if (v === undefined) return 'Ob die Anschrift auf dem Schreiben Ihre eigene ist, ließ sich nicht prüfen.';
  if (v !== null && vergleicheAnschrift(s.zeichen, v).stufe !== 'fremd') {
    return 'Die Anschrift auf dem Schreiben gleicht Ihrer eigenen; vermutlich ist der Absender gelesen.';
  }
  if (lage.vertraege.some((z) => (z.strasse ?? '').trim() !== '' && vergleicheAnschrift(s.zeichen, z).stufe !== 'fremd')) {
    return 'Die Anschrift gehört zu keinem Ihrer Objekte, ähnelt aber der eines Vertrags, der noch nicht übernommen ist.';
  }
  const namen = [...lage.bestand, ...lage.vertraege].map((z) => zeichenZu(s.zeichen, z));
  if (namen.some((z) => z.empfaenger_genau)) {
    return 'Die Anschrift gehört zu keinem Ihrer Objekte, der Empfänger heißt aber wie ein Mieter.';
  }
  // Auch ein nur aehnlicher Name haelt es aus dem Archiv (Punkt 5): ein
  // Schreiben, dessen Empfaenger so aehnlich heisst wie ein Mieter, kommt nie
  // von selbst dorthin.
  if (namen.some((z) => z.empfaenger)) {
    return 'Die Anschrift gehört zu keinem Ihrer Objekte, der Empfänger heißt aber ähnlich wie ein Mieter.';
  }
  return null;
}

/**
 * Stuft ein Schreiben ein: ob es ins Archiv gehoert, warum, und wohin. Rein.
 * ADR 0227.
 *
 * Der Reihe nach, und die erste Regel, die greift, entscheidet:
 *
 * 1. **Keine Mietanpassung** laut Lesung: Aufgabe.
 * 2. **Kein Treffer** (`istTreffer`, ADR 0226) unter den Mietverhaeltnissen --
 *    im Objekt des Schreibens, wenn es eines hat -- und den offenen
 *    Vertraegen. Gehoert die lesbare Anschrift zu keinem Objekt: zu einem
 *    offenen Vertrag, Aufgabe (`vertrag_offen`); nach ADR 0228 `fremd` und ohne
 *    anschlagende Gegenprobe, ins Archiv (`fremde_anschrift`); sonst nicht
 *    zuzuordnen. Steht das Objekt fest -- am Schreiben, ueber die Anschrift
 *    oder ohne sie ueber den Mieter --, und gehoert es zu einem frueheren
 *    Vertrag dort, ins Archiv (`frueherer_vertrag`); sonst Aufgabe mit dem Satz
 *    „Zu diesem Schreiben wurde kein Mietverhältnis gefunden.“, und der
 *    Vermieter kann eines von Hand waehlen (`handwahlObjekt`).
 * 3. **Die Mark**: stehen die Betraege in DM, keiner in Euro, und stammt das
 *    Schreiben aus der Zeit der DM, ins Archiv (`in_mark`): eine Mark wird nie
 *    als Euro genommen (ADR 0219). Fehlt sonst ein Betrag in Euro oder der
 *    Stichtag, Aufgabe.
 * 4. **Faellt es in ein Mietverhaeltnis**, zu dem es passt: passt der
 *    Empfaenger genau, nennt die Anschrift -- oder der Vermieter -- dessen
 *    Objekt, und ist die Miete dort schon so erfasst, ins Archiv
 *    (`schon_erfasst`); sonst Aufgabe -- ebenso bei einem offenen Vertrag oder
 *    mehr als einem Mietverhaeltnis.
 * 5. **Faellt es in keines**: gehoert es zu einem offenen Vertrag, Aufgabe;
 *    zu einem frueheren Vertrag, ins Archiv (`frueherer_vertrag`). Passt der
 *    Empfaenger genau und gilt es vor dem Beginn jedes seiner
 *    Mietverhaeltnisse: ins Archiv (`vor_beginn`) nur, wenn das naechste davon
 *    ein frueheres ist, im Objekt des Schreibens, derselbe Name ohne
 *    Lesefehler, das Schreiben vor dessen Beginn geschrieben, eine gelesene
 *    Lage passend, und dieser Beginn vor dem Abrechnungszeitraum; sonst
 *    Aufgabe. Nach dem Ende oder dazwischen Aufgabe.
 * 6. **Sonst heisst der Empfaenger nur so aehnlich** wie ein Mieter: Aufgabe.
 *
 * Danach, fuer alles, was ins Archiv kaeme: hat der Vermieter es
 * zurueckgeholt, bleibt es Aufgabe (`zurueckgeholt`, Punkt 10). `zweites` sagt,
 * ob in der Datei ein zweites Schreiben beginnt; null heisst, das ist nicht zu
 * sagen, weil die Seiten keinen Text tragen. Beides haelt ein Schreiben aus
 * dem Archiv (`zweites_schreiben`) -- fuer eine Aufgabe aendert es nichts.
 */
export function stufeSchreibenEin(
  s: GelesenesSchreiben,
  lage: Einstufungslage,
  zweites: boolean | null,
): Einstufung {
  const b = befundZu(s, lage);
  const aufgabe = (grund: Aufgabengrund, satz: string): Schreibaufgabe => ({
    beleg_id: s.beleg_id, archiv: false, grund, grund_text: AUFGABENGRUENDE[grund], satz, ...b.zuordnung,
  });
  if (!b.archiv) return aufgabe(b.grund, b.satz);
  if (s.zurueckgeholt) return aufgabe('zurueckgeholt', ZURUECKGEHOLT);
  if (zweites !== false) {
    return aufgabe('zweites_schreiben', zweites === true
      ? 'In derselben Datei beginnt ein zweites Schreiben; die Beträge können aus beiden stammen.'
      : 'Ob in derselben Datei ein zweites Schreiben beginnt, ließ sich nicht erkennen.');
  }
  return archiveintrag(
    { id: s.beleg_id, objekt_id: s.objekt_id, art: 'mietanpassung' }, b.grund, b.satz, gelesenesAmSchreiben(s),
  );
}

function befundZu(s: GelesenesSchreiben, lage: Einstufungslage): Befund {
  const g = s.geprueft;
  const grenze = stichtagAus0213(lage.heute);
  const bestand = s.objekt_id === null ? lage.bestand : lage.bestand.filter((z) => z.objekt_id === s.objekt_id);
  const treffer: Treffer[] = [...bestand, ...lage.vertraege]
    .map((ziel) => ({ ziel, zeichen: zeichenZu(s.zeichen, ziel) }))
    .filter((t) => istTreffer(t.zeichen));
  const imBestand = (t: Treffer): t is Bestandstreffer => t.ziel.art === 'mietverhaeltnis';
  const genau = treffer.filter((t) => t.zeichen.empfaenger_genau);
  const genauImBestand = genau.filter(imBestand);

  // Das Objekt, mit der Anschrift als Anker (`objektDesSchreibens`). Berechnet
  // und nie geschrieben; dasselbe nimmt die Belegseite fuer die Wahl von Hand.
  const haus = objektDesSchreibens(s, lage.objekte, bestand);
  /** Ein Mietverhaeltnis im Objekt der Anschrift -- oder ohne lesbare Anschrift. */
  const imHaus = (t: Bestandstreffer) => !haus.lesbar || haus.objekte_der_anschrift.includes(t.ziel.objekt_id);
  /** Das Objekt des Mietverhaeltnisses nennt die Anschrift, oder der Vermieter hat es dem Schreiben zugeordnet. */
  const genannt = (mv: Bestandsziel) => s.objekt_id === mv.objekt_id
    || (haus.lesbar && haus.objekte_der_anschrift.includes(mv.objekt_id));

  const zuordnung = (mv: Bestandsziel | null, vertrag: string | null): Zuordnung => ({
    objekt_id: mv?.objekt_id ?? haus.objekt_id,
    mietverhaeltnis_id: mv?.id ?? null,
    vertrag_id: vertrag,
  });
  const aufgabe = (grund: Aufgabengrund, satz: string, mv: Bestandsziel | null = null, vertrag: string | null = null): Befund => (
    { archiv: false, grund, satz, zuordnung: zuordnung(mv, vertrag) }
  );
  const nichtZuzuordnen = (satz?: string) => aufgabe('nicht_zuzuordnen', satz ?? (!haus.lesbar
    ? 'Weder Anschrift noch Empfänger passen zu einem Ihrer Objekte.'
    : haus.passend > 1
      ? 'Die Anschrift passt zu mehr als einem Ihrer Objekte.'
      : haus.anderswo
        ? 'Die Anschrift gehört zu einem Ihrer Objekte, der Empfänger ist aber Mieter in einem anderen.'
        : [...lage.bestand, ...lage.vertraege].some((z) => zeichenZu(s.zeichen, z).empfaenger_genau)
          ? 'Die Anschrift passt zu keinem Ihrer Objekte, der Empfänger heißt aber wie ein Mieter.'
          : 'Die Anschrift auf dem Schreiben passt zu keinem Ihrer Objekte genau.'));
  /**
   * Ins Archiv nur mit Objekt: passen weder Anschrift noch Name, koennte es die
   * heutige Miete bestimmen. Das Objekt dient nur der Pruefung und geht nicht
   * mit (Punkt 6).
   */
  const einordnen = (grund: Einordnungsgrund, satz: string, mv: Bestandsziel | null, vertrag: string | null = null): Befund => {
    const z = zuordnung(mv, vertrag);
    if (z.objekt_id === null) return nichtZuzuordnen();
    return { archiv: true, grund, satz, zuordnung: z };
  };
  /** Gehoert es zu einem frueheren Vertrag im Objekt, das feststeht, ins Archiv; sonst null. */
  const zuEinemFrueheren = (): Befund | null => {
    if (haus.objekt_id === null) return null;
    const vertraege = fruehereVertraegeDesSchreibens(s, lage, haus.objekt_id);
    if (vertraege.length === 0) return null;
    const v = einziges(vertraege);
    const brief = datumText(g.schreibenDatum as string);
    return einordnen('frueherer_vertrag', v?.beginn
      ? `Das Schreiben vom ${brief} gehört zu einem früheren Vertrag, der am ${datumText(v.beginn)} begann und als früherer markiert ist.`
      : `Das Schreiben vom ${brief} gehört zu einem früheren Vertrag, der als früherer markiert ist.`, null, v?.id ?? null);
  };

  // 1. Keine Mietanpassung laut Lesung.
  if (!g.istMietanpassung) {
    return aufgabe('keine_anpassung', 'Nach der Lesung ist das Schreiben keine Mietanpassung.');
  }

  // 2. Kein Treffer: kein Mietverhaeltnis und kein offener Vertrag passt.
  if (treffer.length === 0) {
    if (s.objekt_id === null && haus.lesbar && haus.passend === 0) {
      const vertraege = zurAnschrift(s.zeichen, lage.vertraege).passend;
      if (vertraege.length > 0) {
        return aufgabe('vertrag_offen', 'Die Anschrift gehört zu einem Vertrag, der noch nicht übernommen ist.',
          null, einziges(vertraege)?.id ?? null);
      }
      // Die Anschrift gehoert nach ADR 0228 zu keinem Objekt (`fremd`): klar
      // eine andere Strasse. Dazwischen (`unklar`) bleibt es Aufgabe -- vor
      // ADR 0228 legte eine Hausnummer, die um ein Zeichen abwich, so
      // Erhoehungen ab, die die heutige Miete bestimmen.
      if (!haus.fremd) return nichtZuzuordnen();
      const gegenprobe = gegenprobeFremd(s, lage);
      if (gegenprobe !== null) return nichtZuzuordnen(gegenprobe);
      const wo = [s.zeichen.strasse, s.zeichen.hausnummer].filter((w) => w !== null).join(' ');
      return {
        archiv: true, grund: 'fremde_anschrift',
        satz: `Das Schreiben ist an die Anschrift ${wo} gerichtet, und die gehört zu keinem Ihrer Objekte.`,
        zuordnung: { objekt_id: null, mietverhaeltnis_id: null, vertrag_id: null },
      };
    }
    if (haus.objekt_id !== null) {
      return zuEinemFrueheren() ?? aufgabe('kein_mietverhaeltnis', KEIN_MIETVERHAELTNIS);
    }
    return nichtZuzuordnen();
  }

  // 3. Die Mark, dann Betrag und Stichtag.
  if (g.inMark === true) {
    const tag = s.stichtag ?? g.schreibenDatum;
    const ausDerZeitDerMark = tag !== null && tag < ENDE_DER_MARK;
    if (ohneBetrag(neueBetraege(g)) && ausDerZeitDerMark) {
      return einordnen('in_mark', 'Die Beträge stehen in DM.', einziges(genauImBestand.filter(imHaus))?.ziel ?? null);
    }
    return aufgabe('betrag_fehlt', ausDerZeitDerMark
      ? 'Ein Betrag steht in DM, ein anderer in Euro; die Miete in Euro tragen Sie selbst ein.'
      : 'Die Beträge stehen in DM, das Schreiben stammt aber nicht aus der Zeit der DM.');
  }
  if (ohneBetrag(neueBetraege(g))) {
    return aufgabe('betrag_fehlt', 'Aus dem Schreiben ist kein neuer Betrag in Euro gelesen.');
  }
  const st = s.stichtag;
  if (st === null) {
    return aufgabe('ohne_stichtag', 'Ab wann das Schreiben gilt, ist nicht gelesen.');
  }

  // 4. Faellt es in ein Mietverhaeltnis oder einen offenen Vertrag, zu dem es passt?
  const betroffen = treffer.filter((t) => faelltHinein(st, t.ziel));
  const offenerVertrag = betroffen.find((t) => t.ziel.art === 'vertrag') ?? null;
  if (offenerVertrag) {
    return aufgabe('vertrag_offen', 'Gehört zu einem Vertrag, der noch nicht übernommen ist.', null, offenerVertrag.ziel.id);
  }
  if (betroffen.length > 1) {
    return aufgabe('mehrdeutig', `Gilt ab dem ${datumText(st)} und passt zu mehr als einem Mietverhältnis.`);
  }
  const hier = einziges(betroffen.filter(imBestand));
  if (hier) {
    if (!hier.zeichen.empfaenger_genau) {
      return aufgabe('aendert_miete', `Kann ab dem ${datumText(st)} die Miete in der Einheit „${hier.ziel.einheit}“ ändern; `
        + 'der Name des Empfängers stimmt nur teilweise mit einem Mieter dort überein.');
    }
    // Der Empfaenger ist genau dieser Mieter, die Anschrift aber die eines
    // anderen Objekts: eines von beiden ist verlesen, und welches, ist nicht
    // zu sagen -- dann steht auch kein Objekt fest.
    if (!imHaus(hier)) {
      return {
        ...aufgabe('mehrdeutig', `Gilt ab dem ${datumText(st)}; der Empfänger ist Mieter in der Einheit „${hier.ziel.einheit}“, `
          + 'die Anschrift auf dem Schreiben gehört aber nicht zu deren Objekt.'),
        zuordnung: { objekt_id: s.objekt_id, mietverhaeltnis_id: null, vertrag_id: null },
      };
    }
    // Ins Archiv nur, wenn die Anschrift das Objekt nennt (Punkt 2) -- oder
    // der Vermieter das Schreiben diesem Objekt zugeordnet hat. Ohne lesbare
    // Anschrift bleibt es Aufgabe, auch wenn nichts sich aenderte: dann fuehrt
    // allein der Name zum Mietverhaeltnis.
    if (schonErfasst(g, st, hier.ziel.mv, lage.heute)) {
      const wann = `${g.nurBestaetigung === true ? 'am' : 'ab dem'} ${datumText(st)}`;
      if (genannt(hier.ziel)) return einordnen('schon_erfasst', `Die Miete ist ${wann} schon so erfasst.`, hier.ziel);
      return aufgabe('mehrdeutig', `Die Miete in der Einheit „${hier.ziel.einheit}“ ist ${wann} schon so erfasst; `
        + 'die Anschrift auf dem Schreiben ist aber nicht zu lesen und bestätigt das Objekt nicht.', hier.ziel);
    }
    // Ueberholt: eine spaetere Stufe gilt schon vor dem letzten
    // Abrechnungsjahr. Wie bei `schon_erfasst` nur, wenn die Anschrift das
    // Objekt nennt; das Zurueckholen bleibt (Punkt 10).
    if (genannt(hier.ziel) && ueberholt(g, st, hier.ziel.mv, grenze)) {
      return einordnen('ueberholt', `Ändert ab dem ${datumText(st)} die Miete; seitdem gilt schon eine spätere.`, hier.ziel);
    }
    return aufgabe('aendert_miete', `Ändert ab dem ${datumText(st)} die Miete in der Einheit „${hier.ziel.einheit}“.`, hier.ziel);
  }

  // 5. Es faellt in keines. Zuerst ein Vertrag desselben Mieters, der noch
  // nicht uebernommen ist, dann einer, der als frueherer markiert ist.
  const offenGenau = genau.find((t) => t.ziel.art === 'vertrag') ?? null;
  if (offenGenau) {
    return aufgabe('vertrag_offen', 'Gehört zu einem Vertrag, der noch nicht übernommen ist.', null, offenGenau.ziel.id);
  }
  const frueher = zuEinemFrueheren();
  if (frueher) return frueher;

  if (genauImBestand.length > 0) {
    // Vor dem Beginn jedes seiner Mietverhaeltnisse. Ins Archiv nur, wenn es
    // sicher aus einem frueheren Vertrag stammt (Durchsicht vom 2026-09-30):
    // bis dahin genuegte der genaue Name, und ein verlesenes "gilt ab", die
    // Garage desselben Mieters oder ein aehnlicher Name legten Erhoehungen ab,
    // die eine heutige Miete bestimmen.
    if (genauImBestand.every((t) => t.ziel.beginn !== null && st < t.ziel.beginn)) {
      const beginn = genauImBestand.map((t) => t.ziel.beginn as string).sort()[0];
      const mv = einziges(genauImBestand.filter((t) => t.ziel.beginn === beginn && imHaus(t)))?.ziel ?? null;
      const brief = g.schreibenDatum;
      const wo = mv ? ` in der Einheit „${mv.einheit}“` : '';
      if (brief !== null && brief >= beginn) {
        return aufgabe('vor_beginn_offen', `Gilt ab dem ${datumText(st)}, vor Beginn des Mietverhältnisses${wo} am ${datumText(beginn)}, `
          + `ist aber vom ${datumText(brief)}: eines der beiden Daten ist verlesen.`, mv);
      }
      const sicher = mv !== null && mv.objekt_id === haus.objekt_id && brief !== null
        && fruehes(mv, lage.bestand, lage.heute)
        && gleicherEmpfaenger(s.zeichen.empfaenger, mv.mieter)
        && lageVertraeglich(gelesenLage(s), zerlegeLage(mv.einheit, mv.einheit_etage));
      if (!sicher) {
        return aufgabe('vor_beginn_offen', `Gilt ab dem ${datumText(st)}, vor Beginn des Mietverhältnisses${wo} am `
          + `${datumText(beginn)}. Zu welchem Vertrag es gehört, ist offen.`, mv);
      }
      if (beginn <= grenze) {
        return einordnen('vor_beginn', `Gilt ab dem ${datumText(st)} und ist vom ${datumText(brief as string)}, vor Beginn des `
          + `früheren Mietverhältnisses${wo} am ${datumText(beginn)}.`, mv);
      }
      return aufgabe('frueherer_vertrag_im_zeitraum',
        `Gilt ab dem ${datumText(st)}, vor Beginn des Mietverhältnisses${wo} am ${datumText(beginn)}. `
          + 'Der Vertrag davor reicht in den Abrechnungszeitraum und ist noch nicht angelegt.', mv);
    }
    if (genauImBestand.every((t) => t.ziel.ende !== null && st > t.ziel.ende)) {
      const ende = genauImBestand.map((t) => t.ziel.ende as string).sort().reverse()[0];
      return aufgabe('nach_ende', `Gilt ab dem ${datumText(st)}, nach dem Ende des Mietverhältnisses am ${datumText(ende)}.`,
        einziges(genauImBestand.filter(imHaus))?.ziel ?? null);
    }
    return aufgabe('mehrdeutig', `Gilt ab dem ${datumText(st)}, zwischen zwei Mietverhältnissen desselben Mieters.`);
  }

  // 6. Nur ein aehnlicher Name, und das Schreiben faellt in keine Zeit.
  return aufgabe('mehrdeutig', 'Der Empfänger heißt so ähnlich wie ein Mieter in diesem Objekt.');
}

/**
 * Stuft alle Schreiben ein, die noch zu entscheiden sind: nicht vom Vermieter
 * geprueft und nicht schon zu einer Stufe geworden. Rein.
 *
 * `zweite` nennt die Koepfe, in deren Datei ein zweites Schreiben beginnt,
 * `unklar` die, deren Seiten keinen Text tragen; `angewendet` die Schreiben,
 * aus denen eine geltende Anpassung wurde (`angewendeteSchreiben`).
 */
export function stufeAlleEin(
  schreiben: readonly GelesenesSchreiben[],
  lage: Einstufungslage,
  zweite: ReadonlySet<string>,
  angewendet: ReadonlyMap<string, string>,
  unklar: ReadonlySet<string> = new Set(),
): Einstufung[] {
  return schreiben
    .filter((s) => !s.vom_nutzer_geprueft && !angewendet.has(s.beleg_id))
    .map((s) => stufeSchreibenEin(s, lage, unklar.has(s.beleg_id) ? null : zweite.has(s.beleg_id)));
}

/** Ein Schreiben, das der Vermieter ohne Stufe archiviert hat, als Dokument im Archiv. Rein. */
export function vonIhnenArchiviert(
  kopf: { id: string; objekt_id: string | null },
  schreiben: GelesenesSchreiben | null,
): Archiveintrag {
  return archiveintrag(
    { id: kopf.id, objekt_id: kopf.objekt_id, art: 'mietanpassung' }, 'von_ihnen_archiviert',
    'Als erledigt vermerkt, ohne dass eine Mietanpassung daraus entstanden ist.',
    schreiben ? gelesenesAmSchreiben(schreiben) : ohneLesung(),
  );
}

/**
 * Ein Vertrag, der als frueherer abgelegt ist, als Dokument im Archiv. Rein.
 * ADR 0227, Punkt 8. Vom Vermieter markiert, oder seit ADR 0336, Punkt 2, von
 * der Software abgelegt (`selbst`).
 */
export function alsFruehererVertrag(v: FruehererVertrag): Archiveintrag {
  return archiveintrag(
    { id: v.id, objekt_id: v.objekt_id, art: v.art ?? 'mietvertrag' },
    v.selbst ? 'vormieter_vor_grenze' : 'von_ihnen_als_frueherer_vertrag',
    v.beginn ? `Der Vertrag begann am ${datumText(v.beginn)} und ist nicht übernommen.` : 'Der Vertrag ist nicht übernommen.',
    {
      anschrift: { strasse: v.strasse, hausnummer: v.hausnummer, plz: v.plz, ort: v.ort },
      empfaenger: namen(v.mieter),
      datum: v.beginn,
    },
  );
}

/**
 * Eine eigene Abrechnung, die der Vermieter ins Archiv gelegt hat, weil sie zu
 * keinem seiner Objekte gehoert. Rein. ADR 0391, Issue #942.
 *
 * Am Eintrag stehen die gelesene Anschrift des Objekts, die gelesenen Mieter
 * als Empfaenger und das Erstellungsdatum der Abrechnung; ein Objekt steht
 * nie daran.
 */
export function alsArchivierteAbrechnung(
  belegId: string,
  g: GepruefteEigeneAbrechnung | null,
  /** Seit ADR 0389, Punkt 7, auch, weil der Absender als jemand anderes gemerkt ist. */
  antwort: Archivantwort = 'kein_objekt',
): Archiveintrag {
  return archiveintrag(
    { id: belegId, objekt_id: null, art: 'eigene_abrechnung' }, 'von_ihnen_keinem_objekt',
    // PLATZHALTER: Wortlaut offen, Meldungsdurchsicht (ADR 0334).
    antwort === 'absender_fremd'
      ? 'Den Absender dieser Abrechnung haben Sie als jemand anderen angegeben.'
      : 'Nach Ihrer Angabe gehört diese Abrechnung zu keinem Ihrer Objekte.',
    g === null ? ohneLesung() : {
      anschrift: { strasse: g.objektStrasse, hausnummer: g.objektHausnummer, plz: g.objektPlz, ort: g.objektOrt },
      empfaenger: (g.mieter ?? []).map((p) => vollerName(p)).filter((n) => n !== ''),
      datum: g.erstelltAm ?? g.bis ?? null,
    },
  );
}

/**
 * Ein Vertrag eines anderen Vermieters als Dokument im Archiv. Rein.
 * ADR 0389, Punkt 9: der Vermieter hat dessen Namen als „jemand anderes“
 * beantwortet, und daraus entsteht kein Mietverhaeltnis.
 */
export function alsFremderVertrag(v: FruehererVertrag): Archiveintrag {
  return archiveintrag(
    { id: v.id, objekt_id: v.objekt_id, art: v.art ?? 'mietvertrag' },
    'vermieter_ist_jemand_anderes',
    'Der Vertrag ist nicht übernommen.',
    {
      anschrift: { strasse: v.strasse, hausnummer: v.hausnummer, plz: v.plz, ort: v.ort },
      empfaenger: namen(v.mieter),
      datum: v.beginn,
    },
  );
}

/**
 * Die eigenen Abrechnungen im Archiv, als Eintraege. ADR 0391. Die Lesung
 * nur fuer diese, die juengste je Kopf.
 */
async function archivierteAbrechnungen(angemeldet: Angemeldet): Promise<Archiveintrag[] | Fehler> {
  const { client } = angemeldet;
  const koepfe = await client.from('beleg').select('id, hinweis_antworten')
    .eq('geltende_art', 'eigene_abrechnung').is('teil_von', null);
  if (koepfe.error) return fehler('serverfehler', `Abrechnungen nachschlagen: ${koepfe.error.message}`);
  const imArchivJe = new Map((koepfe.data as { id: string; hinweis_antworten: unknown }[])
    .filter((k) => imArchiv(k.hinweis_antworten))
    .map((k) => [String(k.id), archivantwort(k.hinweis_antworten) ?? 'kein_objekt'] as const));
  const ids = [...imArchivJe.keys()];
  if (ids.length === 0) return [];
  const lesungen = await client.from('beleg_extraktion').select('beleg_id, vorschlag, erstellt_am')
    .in('beleg_id', ids).order('erstellt_am');
  if (lesungen.error) return fehler('serverfehler', `Lesungen lesen: ${lesungen.error.message}`);
  // Aufsteigend, also gewinnt die juengste.
  const lesung = new Map<string, GepruefteEigeneAbrechnung>();
  for (const e of lesungen.data as { beleg_id: string; vorschlag: unknown }[]) {
    const v = e.vorschlag as GepruefteEigeneAbrechnung | null;
    if (v && v.form === 'eigene_abrechnung') lesung.set(String(e.beleg_id), v);
  }
  return ids.map((id) => alsArchivierteAbrechnung(id, lesung.get(id) ?? null, imArchivJe.get(id)));
}

function ohneLesung(): Pick<Archiveintrag, 'anschrift' | 'empfaenger' | 'datum'> {
  return { anschrift: { strasse: null, hausnummer: null, plz: null, ort: null }, empfaenger: [], datum: null };
}

/** Die Aufgabe zu einem Kopf, der nicht als Mietanpassung gelesen ist. */
function ungelesen(belegId: string, objektId: string | null): Schreibaufgabe {
  return {
    beleg_id: belegId, archiv: false, grund: 'keine_anpassung', grund_text: AUFGABENGRUENDE.keine_anpassung,
    satz: 'Das Schreiben ist nicht als Mietanpassung gelesen; lesen Sie es neu.',
    objekt_id: objektId, mietverhaeltnis_id: null, vertrag_id: null,
  };
}


// --- Gegen den heutigen Stand, einmal je Anfrage -------------------------------
//
// Berechnet und nicht gespeichert (Lasse, 2026-09-30). Die Liste der Belege
// bleibt davon frei, weil sie beim Hochladen oft abgefragt wird: die
// Einstufung hat einen eigenen Aufruf, und der laedt den Bestand **einmal je
// Anfrage**, nicht je Schreiben.

/**
 * Was die Einstufung ueber den Bestand braucht, in einem Zug: die Objekte mit
 * Einheiten, Mietverhaeltnissen und Stufen, die gelesenen, noch nicht
 * uebernommenen Vertraege, die als frueher markierten und die Anschrift im
 * Profil.
 */
export async function ladeEinstufungslage(angemeldet: Angemeldet, tag: string = heute()): Promise<Einstufungslage | Fehler> {
  const [baeume, offen, fruehere, profil] = await Promise.all([
    ladeObjektbaeume(angemeldet), offeneVertraege(angemeldet), fruehereVertraege(angemeldet), ladeProfil(angemeldet),
  ]);
  if (!baeume.ok) return baeume;
  if (!Array.isArray(offen)) return offen;
  if (!Array.isArray(fruehere)) return fruehere;
  const lage: Einstufungslage = { bestand: zieleAusBestand(baeume.objekte), vertraege: offen, objekte: baeume.objekte, heute: tag, fruehere };
  // Laesst sich das Profil nicht lesen, bleibt das Feld weg, und
  // `fremde_anschrift` wird nicht vergeben: im Zweifel nicht einordnen.
  if (profil.ok) {
    const a = profil.profil?.rechnungsadresse ?? null;
    lage.vermieteranschrift = a !== null && a.strasse.trim() !== '' ? a : null;
  }
  return lage;
}

/**
 * Ob in der Datei des Schreibens ein zweites beginnt -- oder null, wenn das
 * nicht zu sagen ist, weil kein Text der Seiten da ist. Beides haelt ein
 * Schreiben aus dem Archiv: im Zweifel nicht einordnen. Anders als
 * `messeSchreiben` in lib/server/mietanpassung.ts, dem ein fehlender Hinweis
 * genuegt, weil er dort nur eine Hilfe ist.
 */
async function zweitesOderUnklar(angemeldet: Angemeldet, kopfId: string): Promise<boolean | null> {
  const aufbau = await dokumentaufbau(angemeldet.client, kopfId);
  const seiten = (aufbau?.seiten ?? []).map((s) => ({ nummer: s.nummer, datei: s.beleg_id, text: s.inhalt.markdown ?? '' }));
  if (!seiten.some((s) => s.text.trim() !== '')) return null;
  return zweitesSchreiben(seiten) !== null;
}

/**
 * Stuft ungepruefte Schreiben gegen die Lage ein. Die Seiten -- fuer das
 * zweite Schreiben in einer Datei -- werden nur fuer die geholt, die sonst ins
 * Archiv kaemen: fuer eine Aufgabe aendern sie nichts.
 */
async function stufeMitSeitenEin(
  angemeldet: Angemeldet,
  schreiben: readonly GelesenesSchreiben[],
  lage: Einstufungslage,
): Promise<Einstufung[] | Fehler> {
  const angewendet = await angewendeteSchreiben(angemeldet, schreiben.map((s) => s.beleg_id));
  if (!(angewendet instanceof Map)) return angewendet;

  // Erst mit "kein zweites Schreiben", um die Kandidaten zu finden.
  const erste = stufeAlleEin(schreiben, lage, new Set(), angewendet);
  const kandidaten = erste.filter((x) => x.archiv).map((x) => x.beleg_id);
  if (kandidaten.length === 0) return erste;
  const seiten = await Promise.all(kandidaten.map((id) => zweitesOderUnklar(angemeldet, id)));
  const zweite = new Set(kandidaten.filter((_, i) => seiten[i] === true));
  const unklar = new Set(kandidaten.filter((_, i) => seiten[i] === null));
  return zweite.size + unklar.size === 0 ? erste : stufeAlleEin(schreiben, lage, zweite, angewendet, unklar);
}

type Schreibkopf = { id: string; objekt_id: string | null; vom_nutzer_geprueft: boolean };

/** Die Koepfe der Mieterhoehungsschreiben, nach der geltenden Art (ADR 0234). */
async function schreibkoepfe(angemeldet: Angemeldet, nurUngeprueft: boolean): Promise<Schreibkopf[] | Fehler> {
  let abfrage = angemeldet.client.from('beleg')
    .select('id, objekt_id, vom_nutzer_geprueft')
    .eq('geltende_art', 'mietanpassung').is('teil_von', null);
  if (nurUngeprueft) abfrage = abfrage.eq('vom_nutzer_geprueft', false);
  const koepfe = await abfrage;
  if (koepfe.error) return fehler('serverfehler', `Schreiben nachschlagen: ${koepfe.error.message}`);
  return koepfe.data as unknown as Schreibkopf[];
}

/**
 * Die ungeprueften Schreiben, eingestuft: je Kopf mit Lesung die Einstufung,
 * ohne Lesung als Mietanpassung eine Aufgabe (`keine_anpassung`).
 */
async function ungepruefteEingestuft(
  angemeldet: Angemeldet,
  koepfe: readonly Schreibkopf[],
  alle: readonly GelesenesSchreiben[],
  lage: Einstufungslage,
): Promise<Einstufung[] | Fehler> {
  const offen = koepfe.filter((k) => !k.vom_nutzer_geprueft);
  const gelesen = alle.filter((s) => !s.vom_nutzer_geprueft);
  const eingestuft = await stufeMitSeitenEin(angemeldet, gelesen, lage);
  if (!Array.isArray(eingestuft)) return eingestuft;
  const mitLesung = new Set(gelesen.map((s) => s.beleg_id));
  return [...eingestuft, ...offen.filter((k) => !mitLesung.has(k.id)).map((k) => ungelesen(k.id, k.objekt_id))];
}

/**
 * Die Einstufung fuer Archiv, Aufgaben und Zaehler der Oberflaeche:
 * `GET /api/mietanpassungen/einstufung`. ADR 0227, Punkte 8 und 11.
 *
 * **Die eine Regel, was zum Archiv gehoert**, an dieser einen Stelle:
 * - je ungeprueftem Mieterhoehungsschreiben, das zu keiner Stufe geworden
 *   ist, die berechnete Einstufung -- im Archiv, was die Software einordnet;
 * - je geprueftem Schreiben, aus dem keine Anpassung wurde, „von Ihnen
 *   archiviert“;
 * - je Vertrag, den der Vermieter als frueheren markiert hat, ein Eintrag
 *   unter Mietvertrag (`von_ihnen_als_frueherer_vertrag`);
 * - je eigener Abrechnung, die der Vermieter ins Archiv gelegt hat, weil sie
 *   zu keinem seiner Objekte gehoert, ein Eintrag (`von_ihnen_keinem_objekt`,
 *   ADR 0391).
 * - je offenem Vertrag, dessen Vermieter laut Liste bekannter Namen jemand
 *   anderes ist, ein Eintrag unter Mietvertrag (`vermieter_ist_jemand_anderes`,
 *   ADR 0389, Punkt 9).
 * Ein Schreiben, aus dem eine Stufe wurde, fehlt: es ist erledigt und weder
 * Archiv noch Aufgabe. Aendert nichts.
 */
export async function ladeEinstufungen(angemeldet: Angemeldet): Promise<Einstufungsliste | Fehler> {
  const koepfe = await schreibkoepfe(angemeldet, false);
  if (!Array.isArray(koepfe)) return koepfe;
  const ids = koepfe.map((k) => k.id);
  const [schreiben, lage, mitAnpassung, fremde] = await Promise.all([
    ladeSchreiben(angemeldet, ids), ladeEinstufungslage(angemeldet), schreibenMitAnpassung(angemeldet, ids),
    fremdeVertraege(angemeldet),
  ]);
  if (!Array.isArray(schreiben)) return schreiben;
  if ('ok' in lage) return lage;
  if (!(mitAnpassung instanceof Set)) return mitAnpassung;
  if (!Array.isArray(fremde)) return fremde;

  const eingestuft = await ungepruefteEingestuft(angemeldet, koepfe, schreiben, lage);
  if (!Array.isArray(eingestuft)) return eingestuft;

  const gelesen = new Map(schreiben.map((s) => [s.beleg_id, s]));
  const archiviert = koepfe
    .filter((k) => k.vom_nutzer_geprueft && !mitAnpassung.has(k.id))
    .map((k) => vonIhnenArchiviert(k, gelesen.get(k.id) ?? null));
  const fruehere = (lage.fruehere ?? []).map(alsFruehererVertrag);
  // Die eigenen Abrechnungen, die zu keinem Objekt gehoeren (ADR 0391).
  const abrechnungen = await archivierteAbrechnungen(angemeldet);
  if (!Array.isArray(abrechnungen)) return abrechnungen;

  return { ok: true, einstufungen: [...eingestuft, ...archiviert, ...fruehere, ...fremde.map(alsFremderVertrag), ...abrechnungen] };
}


// --- "Fertig": die Vertragspruefung ist abgeschlossen ----------------------------

/**
 * Was beim "Fertig" der Vertragspruefung geschieht. ADR 0227, Punkt 11.
 *
 * Die ungeprueften Schreiben werden gegen den heutigen Stand eingestuft, und
 * die Antwort nennt, was die Software ins Archiv einordnet (`eingeordnet`) und
 * was offen bleibt (`offen`), je Schreiben mit Grund und Satz, an einer Aufgabe
 * mit der berechneten Zuordnung. Was der Vermieter selbst archiviert oder als
 * frueheren Vertrag markiert hat, nennt `GET /api/mietanpassungen/einstufung`.
 *
 * **Geschrieben wird nichts** (Durchsicht vom 2026-09-30): weder Objekt noch
 * Haken noch Stufe. Bis dahin setzte das "Fertig" `beleg.objekt_id` an jedes
 * Schreiben ohne Objekt; ein unsicheres Objekt hielt das Schreiben fest, und
 * das Loeschen des Objekts nahm es mit (`on delete cascade`, Migration 0001).
 */
export async function ordneSchreibenEin(angemeldet: Angemeldet): Promise<SchreibenEingeordnet | Fehler> {
  const koepfe = await schreibkoepfe(angemeldet, true);
  if (!Array.isArray(koepfe)) return koepfe;
  if (koepfe.length === 0) return { ok: true, eingeordnet: [], offen: [] };
  const [schreiben, lage] = await Promise.all([ladeSchreiben(angemeldet, koepfe.map((k) => k.id)), ladeEinstufungslage(angemeldet)]);
  if (!Array.isArray(schreiben)) return schreiben;
  if ('ok' in lage) return lage;

  const alle = await ungepruefteEingestuft(angemeldet, koepfe, schreiben, lage);
  if (!Array.isArray(alle)) return alle;
  return {
    ok: true,
    eingeordnet: alle.filter((e): e is Archiveintrag => e.archiv),
    offen: alle.filter((e): e is Schreibaufgabe => !e.archiv),
  };
}


// --- Zurueckholen, ADR 0227, Punkt 10 -------------------------------------------

/**
 * Holt ein Dokument aus dem Archiv zurueck. ADR 0227, Punkt 10, Festlegung 26:
 * „alles sollte zurückholbar sein“.
 *
 * Gemeinsam ist allen drei Faellen: gesetzt wird `beleg.zurueckgeholt_am`, das
 * Dokument ist danach wieder offen, die Software ordnet es nie wieder von
 * selbst ein, und keine Miete und keine Stufe aendert sich. Das Objekt bleibt
 * am Beleg (Festlegung 21).
 *
 * - **Frueherer Vertrag** (`frueherer_vertrag`): die Markierung geht zurueck,
 *   und er ist wieder ein offener Vertrag auf dem Pruefbildschirm. Messzeilen
 *   und Vermerk vom Markieren bleiben stehen; ein Ende ist damals nie gesetzt
 *   worden. Der Auszug geht nicht mit -- er steht nirgends am Beleg --, und die
 *   Antwort sagt es (`hinweis`). Uebernommen wird er danach nie ohne
 *   Pruefbildschirm (lib/server/uebernahme.ts).
 * - **Von Ihnen archiviert** (`archiviert`): der Haken geht zurueck, und das
 *   Schreiben ist wieder eine Aufgabe. Nur, wenn aus ihm keine Anpassung
 *   geworden ist, gleich mit welchem Ausgang. Ein eigener Weg und nicht das
 *   Zuruecknehmen der Bestaetigung: das ist fuer Kostenbelege gebaut (bis zum
 *   2026-10-05 mit der Wache `bereits_freigegeben`, seit ADR 0287 mit einem
 *   Hinweis auf freigegebene Fassungen), und ein Schreiben ohne Stufe ist in
 *   keine Abrechnung eingegangen.
 * - **Von der Software eingeordnet** (`eingeordnet`): nur die Spalte. Geht nur,
 *   solange die Einstufung es im Augenblick des Aufrufs ins Archiv stellt.
 *
 * Jede Aenderung ist an den Zustand gebunden, den sie voraussetzt: kam eine
 * gleichzeitige Anfrage dazwischen, aendert sich nichts, und die Absage sagt es.
 */
export async function holeZurueck(angemeldet: Angemeldet, belegId: string): Promise<Zurueckgeholt | Fehler> {
  const { client } = angemeldet;
  const spalten = 'id, teil_von, objekt_id, geltende_art, vom_nutzer_geprueft, frueherer_vertrag, hinweis_antworten';
  const zeile = await client.from('beleg').select(spalten).eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  type Kopf = { id: string; teil_von: string | null; objekt_id: string | null; geltende_art: string | null;
    vom_nutzer_geprueft: boolean; frueherer_vertrag: boolean; hinweis_antworten: unknown };
  let kopf = zeile.data as unknown as Kopf;
  // Die Folgeseite eines Dokuments: zurueckgeholt wird sein Kopf (ADR 0088).
  if (kopf.teil_von !== null) {
    const k = await client.from('beleg').select(spalten).eq('id', kopf.teil_von).maybeSingle();
    if (k.error) return fehler('serverfehler', `Beleg nachschlagen: ${k.error.message}`);
    if (!k.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
    kopf = k.data as unknown as Kopf;
  }
  const jetzt = new Date().toISOString();
  const nichtImArchiv = (satz: string) => fehler('zustand_unmoeglich', satz);
  const gleichzeitig = () => nichtImArchiv('Dieses Dokument hat sich eben geändert. Laden Sie die Ansicht neu.');

  if (kopf.frueherer_vertrag) {
    const gesetzt = await client.from('beleg')
      .update({ frueherer_vertrag: false, frueherer_vertrag_selbst_am: null, zurueckgeholt_am: jetzt })
      .eq('id', kopf.id).eq('frueherer_vertrag', true).select('id');
    if (gesetzt.error) return fehler('serverfehler', `Vertrag zurueckholen: ${gesetzt.error.message}`);
    if ((gesetzt.data ?? []).length === 0) return gleichzeitig();
    return { ok: true, beleg_id: kopf.id, fall: 'frueherer_vertrag', zurueckgeholt_am: jetzt, hinweis: AUSZUG_WIEDER_ANGEBEN };
  }

  // Eine eigene Abrechnung, die zu keinem Objekt gehoert (ADR 0391): der
  // Vermerk geht, und sie ist wieder eine offene Abrechnung ohne Objekt, auf
  // der Pruefseite. Uebernommen war sie seit dem Archiv nie; was dabei
  // weggefallen ist, kommt mit einer neuen Uebernahme wieder.
  if (kopf.geltende_art === 'eigene_abrechnung' && imArchiv(kopf.hinweis_antworten)) {
    // Bedingt geschrieben (ADR 0419). Liegt sie inzwischen nicht mehr im
    // Archiv, hat ein anderer Weg sie schon zurueckgeholt.
    const gesetzt = await schreibeAntworten(angemeldet, kopf.id, (spalte) => (imArchiv(spalte)
      ? { spalte: ohneArchivvermerk(spalte), dazu: { zurueckgeholt_am: jetzt } } : null));
    if (!gesetzt.ok) return gesetzt;
    if (!gesetzt.gefunden || !gesetzt.geschrieben) return gleichzeitig();
    return { ok: true, beleg_id: kopf.id, fall: 'archiviert', zurueckgeholt_am: jetzt, hinweis: null };
  }

  if (kopf.geltende_art !== 'mietanpassung') {
    // Ein Vertrag eines anderen Vermieters (ADR 0389, Punkt 9) kommt ueber
    // die Liste bekannter Namen zurueck, nicht hier.
    if (kopf.geltende_art === 'mietvertrag' && !kopf.vom_nutzer_geprueft) {
      const fremd = await istFremderVertrag(angemeldet, kopf.id);
      if (fremd !== true && fremd !== false) return fremd;
      if (fremd) return absage('zustand_unmoeglich', 'im_archiv_ueber_die_liste', {});
    }
    return nichtImArchiv('Dieses Dokument steht nicht im Archiv.');
  }

  if (kopf.vom_nutzer_geprueft) {
    const mit = await schreibenMitAnpassung(angemeldet, [kopf.id]);
    if (!(mit instanceof Set)) return mit;
    if (mit.has(kopf.id)) {
      return nichtImArchiv('Aus diesem Schreiben ist eine Mietanpassung geworden. '
        + 'Zurücknehmen können Sie sie beim Mietverhältnis.');
    }
    const gesetzt = await client.from('beleg')
      .update({ vom_nutzer_geprueft: false, zurueckgeholt_am: jetzt })
      .eq('id', kopf.id).eq('vom_nutzer_geprueft', true).select('id');
    if (gesetzt.error) return fehler('serverfehler', `Schreiben zurueckholen: ${gesetzt.error.message}`);
    if ((gesetzt.data ?? []).length === 0) return gleichzeitig();
    return { ok: true, beleg_id: kopf.id, fall: 'archiviert', zurueckgeholt_am: jetzt, hinweis: null };
  }

  // Von der Software eingeordnet: nur, wenn die Einstufung es jetzt ins Archiv stellt.
  const [schreiben, lage] = await Promise.all([ladeSchreiben(angemeldet, [kopf.id]), ladeEinstufungslage(angemeldet)]);
  if (!Array.isArray(schreiben)) return schreiben;
  if ('ok' in lage) return lage;
  const eingestuft = await stufeMitSeitenEin(angemeldet, schreiben, lage);
  if (!Array.isArray(eingestuft)) return eingestuft;
  if (!eingestuft.some((e) => e.beleg_id === kopf.id && e.archiv)) {
    return nichtImArchiv('Dieses Schreiben steht nicht im Archiv; es ist schon eine offene Aufgabe.');
  }
  const gesetzt = await client.from('beleg')
    .update({ zurueckgeholt_am: jetzt })
    .eq('id', kopf.id).eq('vom_nutzer_geprueft', false).select('id');
  if (gesetzt.error) return fehler('serverfehler', `Schreiben zurueckholen: ${gesetzt.error.message}`);
  if ((gesetzt.data ?? []).length === 0) return gleichzeitig();
  return { ok: true, beleg_id: kopf.id, fall: 'eingeordnet', zurueckgeholt_am: jetzt, hinweis: null };
}
