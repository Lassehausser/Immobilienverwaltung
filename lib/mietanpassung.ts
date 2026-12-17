// Was eine Mietanpassung am Mietverhaeltnis aendert.
//
// Zwei Dinge stehen hier: wann sie die Zustimmung des Mieters braucht, und wie
// sie sich in eine bestehende Stufenreihe einfuegt. Beides ist reine Regel
// ohne Datenbank — der Server traegt die Zeilen, entscheidet aber nichts.
//
// Die Zustimmungsregel steht hier und nicht in lib/beleg/, weil sie keine
// Aussage ueber das Blatt ist, sondern ueber das Mietrecht — das Blatt sagt
// nur, aus welchem Anlass angepasst wird.
//
// **Rechtlich ungeprueft.** Die Zuordnung ist am 2026-09-19 recherchiert und
// nicht anwaltlich bestaetigt. Die Fundstellen stehen an jedem Fall und in
// docs/fachwissen/mietanpassung.md; was ungeprueft ist, fuehrt
// docs/entscheidungen/KARTE.md. → ADR 0119

import type { Anlass } from './beleg/pruefung.ts';
import { vergleicheAnschrift } from './anschrift.ts';
import { aehnlicherName, gleicherName, vollerName } from './beleg/personen.ts';
import type { Abweichung, Erkennung, Schreibenmerkmal } from './vertrag.ts';

/** Was aus der Frage nach der Zustimmung geworden ist. */
export type Zustimmungsstand = 'nicht_noetig' | 'offen' | 'erteilt' | 'verweigert';

export const ZUSTIMMUNGSSTAENDE: readonly Zustimmungsstand[] = [
  'nicht_noetig', 'offen', 'erteilt', 'verweigert',
];

/**
 * Ob dieser Anlass die Zustimmung des Mieters verlangt.
 *
 * Genau **einer** von sechs tut es: die Erhoehung auf die ortsuebliche
 * Vergleichsmiete. § 558 BGB gibt dem Vermieter einen Anspruch **auf
 * Zustimmung**, nicht das Recht zur Erhoehung. Die uebrigen fuenf wirken durch
 * einseitige Erklaerung oder stehen schon im Vertrag.
 *
 * Das ist der ueberraschende Teil und der Grund, warum diese Funktion
 * ueberhaupt existiert: die naheliegende Annahme ist, eine Erhoehung brauche
 * immer ein Ja, und sie ist falsch. Die Fundstellen je Anlass stehen in
 * `docs/fachwissen/mietanpassung.md`.
 */
export function brauchtZustimmung(anlass: Anlass): boolean {
  return anlass === 'mieterhoehung';
}

/**
 * Der Stand, mit dem eine frisch eingetragene Anpassung beginnt.
 *
 * `null` heisst: das Blatt liess keinen Anlass erkennen. Dann wird **gefragt**
 * und nicht angenommen — weder "braucht keine" (das verschluckte den Fall
 * still) noch "braucht eine" (das haengte jedem Vermieter eine Frage an, die
 * meist keine ist). Ein offener Punkt, den er mit einem Klick erledigt, ist
 * billiger als beide Fehler.
 *
 * Die Anpassung **gilt in jedem Fall sofort**, auch als `offen`. Entscheidung
 * des Projektinhabers vom 2026-09-19: bis der Mieter widerspricht, ist die neue
 * Zahl die wahrscheinlichere. Eine Sperre haengt nicht daran — die Kaltmiete
 * geht in keine Betriebskostenabrechnung ein, und die Vorauszahlung, die es
 * tut, braucht ohnehin keine Zustimmung.
 *
 * **Seit ADR 0407 (Lasse, 2026-10-20) wird nicht mehr gefragt**, bei keinem
 * Anlass: die Zustimmung gilt als erteilt, und der Absatz oben ueber `null`
 * ist ueberholt. Gespeichert wird `nicht_noetig`, wie bei einer Erhoehung, die
 * mit ihrem Vertrag bestaetigt ist und schon galt (`zustimmungMitVertrag`):
 * es steht keine Frage offen. Ein Nein des Mieters laesst sich bei einer
 * Mieterhoehung weiter eintragen (`antwortMoeglich`). Ueber das Mietrecht sagt
 * der Stand nichts; `brauchtZustimmung` bleibt, was es ist.
 */
export function zustimmungsstand(anlass: Anlass | null): Zustimmungsstand {
  void anlass;
  return 'nicht_noetig';
}

/**
 * Der Stand einer Erhoehung, die der Vermieter mit ihrem Vertrag bestaetigt.
 * ADR 0226.
 *
 * Gilt sie vor heute, wird nicht gefragt: die Bestaetigung beim Einrichten ist
 * die Angabe des Vermieters, dass die Miete seitdem so gilt -- wie eine Stufe
 * von Hand in der Mietermaske, die ebenfalls nicht fragt (ADR 0209). Gilt sie
 * ab heute oder spaeter, wird gefragt wie bei jeder anderen Anpassung
 * (`zustimmungsstand`, ADR 0119). Festgelegt von Lasse.
 *
 * Gespeichert wird das als `nicht_noetig`, der einzige Stand, der nicht fragt
 * und kein Datum einer Antwort verlangt (`ma_datum_nur_mit_antwort`,
 * Migration 0042). Er heisst hier: es steht keine Frage offen. Ueber das
 * Mietrecht sagt er nichts; der Anlass bleibt, wie er gelesen ist.
 */
export function zustimmungMitVertrag(anlass: Anlass | null, giltAb: string | null, heute: string): Zustimmungsstand {
  if (giltAb !== null && giltAb < heute) return 'nicht_noetig';
  return zustimmungsstand(anlass);
}

/**
 * Ob diese Anpassung im Dashboard als offener Punkt erscheint.
 *
 * Genau dann, wenn noch eine Antwort aussteht. `nicht_noetig` erscheint nicht —
 * die Frage "Hat der Mieter zugestimmt?" waere dort schlicht die falsche Frage.
 */
export function istOffenerPunkt(stand: Zustimmungsstand): boolean {
  return stand === 'offen';
}

/**
 * Ob sich zu dieser Anpassung eine Antwort des Mieters eintragen laesst.
 *
 * Bei einer offenen Frage immer. Dazu bei einer Mieterhoehung mit
 * `nicht_noetig`: die gibt es nur, wenn sie mit ihrem Vertrag bestaetigt ist
 * und schon galt (`zustimmungMitVertrag`, ADR 0226). Gefragt wird dort nicht
 * -- sie erscheint nicht als offener Punkt --, aber eine Antwort kann bei
 * einer kurz zurueckliegenden Erhoehung noch ausstehen, und ein Nein muss sich
 * eintragen lassen, mit dem Zuruecknehmen der Kaltmiete (ADR 0119). Bei jedem
 * anderen Anlass heisst `nicht_noetig`: es gibt nichts zu beantworten.
 * Zweite Durchsicht vom 2026-09-30.
 */
export function antwortMoeglich(anlass: string | null, stand: Zustimmungsstand): boolean {
  return stand === 'offen' || (stand === 'nicht_noetig' && anlass === 'mieterhoehung');
}


// --- Die Stufenreihe ---------------------------------------------------------
//
// Miete und Vorauszahlung stehen nicht als eine Zahl am Mietverhaeltnis,
// sondern als Reihe von Stufen mit Stichtag (ADR 0077). Eine Anpassung ist
// damit keine Aenderung eines Betrags, sondern eine neue Stufe — und die
// Geschichte davor bleibt stehen. Das ist der Grund, aus dem eine Abrechnung
// fuer ein vergangenes Jahr noch mit der damaligen Miete rechnet.

/** Was jede Stufe mindestens hat. Der Betrag haengt von der Tabelle ab. */
export type Stufe = { gueltig_ab: string; gueltig_bis: string | null };

/** Der Tag davor, als ISO-Datum. */
function tagDavor(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Schliesst jede Stufe am Tag vor der naechsten; die letzte bleibt offen.
 *
 * Bis zum 2026-09-19 stand dieselbe Rechnung in `lib/server/stammdaten.ts` und
 * war dort nur ueber die Datenbank zu pruefen. Sie ist reine Datumsarithmetik
 * und gehoert hierher.
 */
export function mitEnde<T extends { gueltig_ab: string }>(
  stufen: readonly T[],
): (T & { gueltig_bis: string | null })[] {
  const sortiert = [...stufen].sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab));
  return sortiert.map((s, i) => {
    const naechste = sortiert[i + 1];
    return { ...s, gueltig_bis: naechste ? tagDavor(naechste.gueltig_ab) : null };
  });
}

/**
 * Die letzte offene Stufe endet mit dem Mietverhaeltnis. Bis zum 2026-10-10
 * blieb sie offen, auch wenn das Mietverhaeltnis ein Ende trug, und ein
 * ausgezogener Mieter zahlte in den Daten weiter Miete und Vorauszahlung
 * (Issue #913, B15). Auf jedem Weg, ueber den ein Ende hereinkommt: Vertrag,
 * Auszug, Zusammenlegung, Maske. ADR 0336, Punkt 6. Eine Stufe, die erst nach
 * dem Ende beginnt, bleibt, wie sie ist; sie zu loeschen waere still.
 */
export function bisZumEnde<T extends { gueltig_ab: string; gueltig_bis: string | null }>(
  stufen: readonly T[],
  ende: string | null | undefined,
): T[] {
  if (!ende) return [...stufen];
  return stufen.map((s) => (s.gueltig_bis === null && s.gueltig_ab <= ende ? { ...s, gueltig_bis: ende } : s));
}

/**
 * Setzt eine neue Stufe in eine bestehende Reihe ein.
 *
 * Drei Faelle, und alle drei kommen vor:
 *
 * - **Die neue Stufe liegt hinten.** Der Normalfall. Die bisher offene Stufe
 *   wird am Tag davor geschlossen, die neue bleibt offen.
 * - **Es gibt schon eine Stufe zu diesem Stichtag.** Dann ersetzt die neue sie.
 *   Dasselbe Schreiben zweimal erfasst soll nicht zwei Stufen ergeben, und die
 *   Datenbank verhindert das ohnehin (`ma_je_stichtag_einmal`).
 * - **Die neue Stufe liegt mittendrin.** Ein nachgereichtes Schreiben von
 *   vorletztem Jahr. Die spaeteren Stufen bleiben **stehen** und werden nicht
 *   ueberschrieben: sie gelten weiter, und die neue endet am Tag vor der
 *   naechsten. Wer sie loeschte, raeumte eine Mieterhoehung weg, von der das
 *   Schreiben gar nichts weiss.
 */
export function reiheMitStufe<T extends Stufe>(
  bestehend: readonly T[],
  neu: T,
): (T & { gueltig_bis: string | null })[] {
  const ohneGleichen = bestehend.filter((s) => s.gueltig_ab !== neu.gueltig_ab);
  return mitEnde([...ohneGleichen, neu]);
}

/**
 * Wie weit der auf dem Blatt genannte bisherige Betrag vom gespeicherten
 * abweicht, in Cent. `null`, wenn einer von beiden fehlt.
 *
 * Die beste Gegenprobe, die ein Anpassungsschreiben hergibt: es nennt den alten
 * Betrag, und den kennen wir auch. Weichen sie ab, ist entweder verlesen
 * worden, oder der Bestand ist veraltet, oder es ist das falsche
 * Mietverhaeltnis. Welches davon, sagt die Zahl nicht — deshalb wird sie
 * gezeigt und nie stillschweigend uebernommen.
 */
export function abweichungCent(
  laut_blatt: number | null,
  gespeichert: number | null,
): number | null {
  if (laut_blatt === null || gespeichert === null) return null;
  return laut_blatt - gespeichert;
}


// --- Die Zuordnung, ADR 0226 --------------------------------------------------
//
// Ein Anpassungsschreiben nennt Anschrift und Empfaenger, aber keine Kennung.
// Welches Mietverhaeltnis gemeint ist, muss aus dem Blatt erschlossen werden --
// und das ist die gefaehrlichste Stelle des ganzen Weges: eine falsche
// Zuordnung aendert die Miete eines **fremden** Mieters, und auffallen wuerde
// es erst bei seiner naechsten Abrechnung.
//
// Bis zum 2026-09-29 verglich die Regel den Nachnamen des ersten Empfaengers
// genau mit dem des Hauptmieters und die Lage "enthaltend" mit der Wohnung
// (ADR 0119). Am echten Bestand traf sie kaum: die Lage steht auf Schreiben
// meist nicht, ein Nachname war verlesen, und Anschrift und Datum wurden gar
// nicht verglichen. Seit ADR 0226 zaehlen drei Zeichen:
//
//   Anschrift   Strasse und Hausnummer des Empfaengers gegen das Haus: die
//               Strasse bis auf Lesefehler wie beim Vertrag (ADR 0213), die
//               Hausnummer genau. Postleitzahl und Ort bestaetigen nur
//               (ADR 0228): weicht eines ab -- auf einem der Schreiben vom
//               2026-09-29 waren zwei Ziffern der Postleitzahl vertauscht --,
//               passt die Anschrift trotzdem; weichen beide ab, nicht.
//   Empfaenger  ein Empfaenger ist ein Mieter dieses Vertrags, alle Mieter
//               beider Seiten -- in zwei Staerken (`namensvergleich`):
//               genau, wenn Vor- und Familienname dastehen und hoechstens
//               einer der beiden um Lesefehler abweicht; ungefaehr, wenn nur
//               der Familienname derselbe ist oder der Name nur aehnlich.
//   Datum       das Schreiben liegt nach dem Einzug.
//
// Passen alle drei bei genau einem Ziel, und der Empfaenger genau, ist das
// Schreiben dort vorbelegt. Ein moeglicher Treffer ist der genaue Empfaenger
// mit Anschrift oder Datum, der ungefaehre nur mit der Anschrift.
// **Anschrift und Datum allein sind keiner**: sie passen auf jedes
// Mietverhaeltnis im Haus, das vor dem Schreiben begann -- am 2026-09-29
// hingen so die Schreiben einer Vormieterin ohne Vertrag unter drei fremden
// Vertraegen, und auf der Belegseite stand die Erhoehung eines Mieters als
// waehlbarer Kandidat am Mietverhaeltnis eines anderen. Entschieden von Lasse
// am 2026-09-29. **Derselbe Familienname und das Datum sind auch keiner**:
// sie passen auf einen fremden Mieter gleichen Namens in einem anderen Haus
// (zweite Durchsicht vom 2026-09-30).
//
// **Ein nur aehnlicher Name belegt nie vor.** In einem Haus unterscheidet
// allein der Empfaenger die Wohnungen: Anschrift und Datum sind fuer alle
// gleich. Ein Schreiben an eine fruehere Mieterin, deren Name einem heutigen
// Mieter aehnelt ("Hanna Moeller" gegen "Anna Mueller"), aenderte sonst die
// Miete eines Fremden. Gefunden in der Durchsicht vom 2026-09-30, festgelegt
// von Lasse. **Und er nimmt dem genauen die Vorbelegung**, wenn sein Vorname
// nicht widerspricht: "K. Beispiel" am Garagenvertrag kann derselbe Mensch
// sein wie "Karl Beispiel" an der Wohnung (zweite Durchsicht).
//
// **Wer das Schreiben unterschrieben hat, zaehlt nie**: Eigentuemer,
// Profilinhaber und Unterzeichner koennen drei verschiedene sein. Vorbelegt
// heisst nicht angewendet -- eine Stufe entsteht erst, wenn der Vermieter
// bestaetigt.
//
// Ein Ziel ist ein Mietverhaeltnis im Bestand oder ein gelesener Vertrag, der
// noch nicht uebernommen ist: beim Einrichten liegen die Vertraege und ihre
// Erhoehungen nebeneinander, und das Mietverhaeltnis entsteht erst mit der
// Uebernahme.

/** Ein Name, so viel wie der Vergleich braucht. */
export type Namensteile = { vorname?: string | null; nachname?: string | null };

/** Was ein Schreiben ueber seinen Empfaenger und sich selbst sagt. */
export type Schreibenzeichen = {
  strasse: string | null;
  hausnummer: string | null;
  /** Postleitzahl und Ort des Empfaengers, wo gelesen. Sie bestaetigen nur (ADR 0228). */
  plz?: string | null;
  ort?: string | null;
  /** Alle Personen, an die es sich richtet. Der Absender gehoert nicht dazu. */
  empfaenger: readonly Namensteile[];
  /** Das Datum des Schreibens; steht keines da, sein Stichtag. */
  datum: string | null;
  /** Ab wann es gilt. Fuer die Grenzen des Mietverhaeltnisses, nicht als Zeichen. */
  stichtag: string | null;
};

/** Wohin ein Schreiben gehoeren kann: ein Mietverhaeltnis oder ein gelesener Vertrag. */
export type Anpassungsziel = {
  id: string;
  /** Die Anschrift des Objekts: beim Mietverhaeltnis die des Hauses, beim Vertrag die gelesene. */
  strasse: string | null;
  hausnummer: string | null;
  /** Ebenso Postleitzahl und Ort, wo bekannt. Sie bestaetigen nur (ADR 0228). */
  plz?: string | null;
  ort?: string | null;
  mieter: readonly Namensteile[];
  beginn: string | null;
  /** Das Ende, wenn es feststeht. Ein Stichtag danach kann hier nicht gelten. */
  ende: string | null;
};

/**
 * Welche der drei Zeichen passen. `empfaenger` heisst: genau oder ungefaehr;
 * `empfaenger_genau` nur genau -- allein dann zaehlt der Empfaenger fuer die
 * Vorbelegung (ADR 0226, Durchsicht vom 2026-09-30).
 */
export type Zeichen = { anschrift: boolean; empfaenger: boolean; empfaenger_genau: boolean; datum: boolean };

export type Zieltreffer = {
  id: string;
  zeichen: Zeichen;
  /** Wieviele der drei passen: zwei oder drei. */
  anzahl: number;
};

export type Schreibenzuordnung = {
  /** Die Treffer (`istTreffer`), die mit mehr Zeichen und genauem Empfaenger zuerst. */
  treffer: Zieltreffer[];
  /** Das eine Ziel, bei dem das Schreiben vorbelegt ist, oder null. */
  vorbelegt: string | null;
};

/**
 * Ob die Anschrift des Schreibens die des Ziels ist: die Stufe `passt` der
 * einen Regel fuer Anschriften (lib/anschrift.ts, ADR 0228). Strasse bis auf
 * Lesefehler, Hausnummer genau; ohne Hausnummer auf einer Seite passt nichts.
 * Postleitzahl und Ort, wo beide Seiten sie tragen, bestaetigen nur: weichen
 * beide ab, ist es ein anderer Ort. Bis zum 2026-09-30 zaehlten sie gar nicht
 * (ADR 0226).
 */
export function anschriftPasst(
  schreiben: Pick<Schreibenzeichen, 'strasse' | 'hausnummer' | 'plz' | 'ort'>,
  ziel: Pick<Anpassungsziel, 'strasse' | 'hausnummer' | 'plz' | 'ort'>,
): boolean {
  return vergleicheAnschrift(schreiben, ziel).stufe === 'passt';
}

/**
 * Woerter im Namensfeld, die keinen Namen nennen: Anreden, Bindewoerter und
 * ihre Kuerzel. Sie zaehlen nie als Vorname und nie als Anfangsbuchstabe --
 * bis zur Durchsicht vom 2026-09-30 galt das "u." in "Hans u. Erna Schulz"
 * als Anfangsbuchstabe und passte zu jedem Vornamen mit U. "&" und "+"
 * trennen schon beim Zerlegen.
 */
export const KEIN_NAME: ReadonlySet<string> = new Set([
  'u', 'und', 'sowie', 'herr', 'herrn', 'hr', 'frau', 'fr', 'familie', 'fam', 'eheleute', 'ehepaar',
  'dr', 'prof', 'dipl', 'ing',
]);

/** Die Woerter eines Namensfelds ohne Anrede und Bindewort: "Hans u. Erna" sind zwei. */
function namenswoerter(text: string | null | undefined): string[] {
  return (text ?? '').split(/[\s\-.,;&+/]+/).filter((w) => w !== '' && !KEIN_NAME.has(w.toLowerCase()));
}

/**
 * Ein Name ohne Anrede und Bindewort: die Vornamen Wort fuer Wort, der
 * Familienname im Ganzen. Bleibt vom Familiennamen nichts uebrig -- es gibt
 * Menschen, die Herr heissen --, gilt er, wie er dasteht.
 */
function bereinigt(p: Namensteile): { vornamen: string[]; nachname: string } {
  const nachname = namenswoerter(p.nachname).join(' ');
  return { vornamen: namenswoerter(p.vorname), nachname: nachname !== '' ? nachname : (p.nachname ?? '').trim() };
}

/** Der ganze Name in einem, fuer den Doppelnamen, den das Modell anders zerlegt hat. */
function ganzerName(n: { vornamen: string[]; nachname: string }): string {
  return vollerName({ vorname: n.vornamen.join(' '), nachname: n.nachname });
}

/** Zwei Vornamen passen: bis auf Lesefehler gleich, oder einer ist nur der Anfangsbuchstabe des anderen. */
function vornamePasst(a: string, b: string): boolean {
  if (a.length === 1 || b.length === 1) return a[0].toLowerCase() === b[0].toLowerCase();
  return aehnlicherName(a, b).gleich;
}

/** Ein ausgeschriebener Vorname, kein Anfangsbuchstabe. */
const ausgeschrieben = (w: string) => w.length > 1;

/** Wie gut ein Empfaenger zu einem Mieter passt. ADR 0226. */
export type Namenstreffer = 'genau' | 'ungefaehr';

/**
 * Wie gut eine Person des Schreibens zu einem Mieter des Ziels passt, nur am
 * Namen. Ohne Kontaktangabe, weil ein Schreiben keine traegt. ADR 0226.
 *
 * **Genau** -- und nur das zaehlt fuer die Vorbelegung --: Vor- und
 * Familienname stehen auf beiden Seiten, ausgeschrieben, und hoechstens
 * einer der beiden weicht um Lesefehler ab, der andere ist nach der Umformung
 * gleich ("Köhler" gegen "Hohler" bei gleichem Vornamen: am 2026-09-29 war ein
 * Nachname im Vertrag so verlesen). Ein Anfangsbuchstabe zaehlt als Vorname,
 * wenn er passt und der Familienname gleich ist ("K. Beispiel" gegen "Karl
 * Beispiel"; entschieden von Lasse am 2026-09-30); ein fehlender Vorname nie.
 * Ebenso genau ist ein Doppelname, den das Modell anders in Vor- und
 * Familienname zerlegt hat: dieselben Buchstaben.
 *
 * **Ungefaehr** -- genug fuer einen moeglichen Treffer, nie fuer die
 * Vorbelegung --:
 * - der Familienname ist derselbe, ohne Lesefehler, gleich welcher Vorname:
 *   das Schreiben an die Ehefrau, wenn der Vertrag nur den Ehemann nennt
 *   (festgelegt von Lasse nach der Durchsicht vom 2026-09-30; auf main war es
 *   ueber den Nachnamen ein Kandidat);
 * - oder der Familienname ist bis auf Lesefehler derselbe, und kein Vorname
 *   widerspricht: einer fehlt ("Frau Maier", "Herrn Beispiel"), oder einer
 *   passt bis auf Lesefehler oder als Anfangsbuchstabe.
 *
 * Sonst `null`: eine andere Person. Anreden und Bindewoerter zaehlen auf
 * keiner Stufe als Vorname (`KEIN_NAME`).
 */
export function namensvergleich(a: Namensteile, b: Namensteile): Namenstreffer | null {
  const x = bereinigt(a);
  const y = bereinigt(b);
  if (x.nachname === '' || y.nachname === '') return null;
  const ganzGleich = gleicherName(ganzerName(x), ganzerName(y));

  const vx = x.vornamen.filter(ausgeschrieben);
  const vy = y.vornamen.filter(ausgeschrieben);
  const nachGleich = gleicherName(x.nachname, y.nachname);
  if (vx.length > 0 && vy.length > 0) {
    if (ganzGleich) return 'genau';
    const nachAehnlich = nachGleich || aehnlicherName(x.nachname, y.nachname).gleich;
    const vorGleich = vx.some((v) => vy.some((w) => gleicherName(v, w)));
    const vorAehnlich = vorGleich || vx.some((v) => vy.some((w) => aehnlicherName(v, w).gleich));
    if ((nachGleich && vorAehnlich) || (nachAehnlich && vorGleich)) return 'genau';
  }
  // Ein passender Anfangsbuchstabe bei gleichem Familiennamen: "K. Beispiel"
  // ist Karl Beispiel. Bei einem nur aehnlichen Familiennamen waeren es zwei
  // Abweichungen, dann bleibt es ungefaehr.
  const mitAnfang = (a: string[], b: string[]) => a.some((v) => !ausgeschrieben(v) && b.some((w) => vornamePasst(v, w)));
  if (nachGleich && (mitAnfang(x.vornamen, y.vornamen) || mitAnfang(y.vornamen, x.vornamen))) return 'genau';

  if (ganzGleich || gleicherName(x.nachname, y.nachname)) return 'ungefaehr';
  if (!aehnlicherName(x.nachname, y.nachname).gleich) return null;
  if (x.vornamen.length === 0 || y.vornamen.length === 0) return 'ungefaehr';
  return x.vornamen.some((v) => y.vornamen.some((w) => vornamePasst(v, w))) ? 'ungefaehr' : null;
}

/** Ob eine Person des Schreibens ueberhaupt zu einem Mieter passt, genau oder ungefaehr. */
export function personPasst(a: Namensteile, b: Namensteile): boolean {
  return namensvergleich(a, b) !== null;
}

/**
 * Ob ein Empfaenger des Schreibens derselbe Mensch ist wie ein Mieter, so
 * streng, wie es ein Archiv ohne Rueckfrage verlangt. ADR 0227, Durchsicht vom
 * 2026-09-30.
 *
 * Vor- und Familienname stehen auf beiden Seiten, der Vorname ausgeschrieben,
 * und beide sind nach der Umformung gleich (`gleicherName`: Gross und Klein,
 * Umlaute, ß, Bindestrich zaehlen nicht) -- ohne Lesefehler. Ein Doppelname,
 * den das Modell anders in Vor- und Familienname zerlegt hat, ist derselbe.
 *
 * Strenger als `namensvergleich` mit 'genau', das in einem der beiden Namen
 * einen Lesefehler zulaesst: "Petra Maier" und "Petra Meier" sind dort genau
 * und hier zwei Menschen. Fuer die Vorbelegung genuegt 'genau', weil der
 * Vermieter sie sieht; ein Schreiben, das von selbst ins Archiv kommt, sieht er
 * nicht.
 */
export function gleicherEmpfaenger(
  empfaenger: readonly Namensteile[],
  mieter: readonly Namensteile[],
): boolean {
  for (const e of empfaenger) {
    for (const m of mieter) {
      const x = bereinigt(e);
      const y = bereinigt(m);
      if (x.nachname === '' || y.nachname === '') continue;
      const vx = x.vornamen.filter(ausgeschrieben);
      const vy = y.vornamen.filter(ausgeschrieben);
      if (vx.length === 0 || vy.length === 0) continue;
      if (gleicherName(ganzerName(x), ganzerName(y))) return true;
      if (gleicherName(x.nachname, y.nachname) && vx.some((v) => vy.some((w) => gleicherName(v, w)))) return true;
    }
  }
  return false;
}

/** Wie gut der beste Empfaenger des Schreibens zu einem Mieter des Ziels passt. */
export function empfaengerVergleich(
  empfaenger: readonly Namensteile[],
  mieter: readonly Namensteile[],
): Namenstreffer | null {
  const mitNamen = (p: Namensteile) => (p.nachname ?? '').trim() !== '';
  let bester: Namenstreffer | null = null;
  for (const e of empfaenger.filter(mitNamen)) {
    for (const m of mieter.filter(mitNamen)) {
      const v = namensvergleich(e, m);
      if (v === 'genau') return v;
      if (v !== null) bester = v;
    }
  }
  return bester;
}

/** Ob ein Empfaenger des Schreibens ein Mieter des Ziels ist, genau oder ungefaehr. */
export function empfaengerPasst(empfaenger: readonly Namensteile[], mieter: readonly Namensteile[]): boolean {
  return empfaengerVergleich(empfaenger, mieter) !== null;
}

/** Ob das Schreiben nach dem Einzug liegt. Ohne Datum oder ohne Beginn passt es nicht. */
export function datumPasst(datum: string | null, beginn: string | null): boolean {
  return datum !== null && beginn !== null && datum > beginn;
}

export function zeichenZu(schreiben: Schreibenzeichen, ziel: Anpassungsziel): Zeichen {
  const name = empfaengerVergleich(schreiben.empfaenger, ziel.mieter);
  return {
    anschrift: anschriftPasst(schreiben, ziel),
    empfaenger: name !== null,
    empfaenger_genau: name === 'genau',
    datum: datumPasst(schreiben.datum, ziel.beginn),
  };
}

export function anzahlZeichen(z: Zeichen): number {
  return Number(z.anschrift) + Number(z.empfaenger) + Number(z.datum);
}

/** Alle drei Zeichen, und der Empfaenger genau: nur so wird vorbelegt. ADR 0226. */
export function alleDrei(z: Zeichen): boolean {
  return z.anschrift && z.empfaenger_genau && z.datum;
}

/**
 * Ob ein Ziel ueberhaupt in Frage kommt. ADR 0226:
 *
 *   Treffer = (Empfaenger genau und (Anschrift oder Datum))
 *             oder (Empfaenger ungefaehr und Anschrift)
 *
 * Anschrift und Datum allein reichen nicht: sie passen auf jedes
 * Mietverhaeltnis im Haus, das vor dem Schreiben begann, und machten die
 * Erhoehung eines Mieters zum Kandidaten am Vertrag eines anderen.
 * Entschieden von Lasse am 2026-09-29. Der Preis: ein Schreiben, auf dem
 * nicht einmal der Familienname eines Mieters steht -- weil er bis zur
 * Unkenntlichkeit verlesen ist oder weil es an jemanden ohne Vertrag geht --,
 * ist nirgends ein Treffer. Auf main blieb es ueber die Lage oder als einziges
 * Mietverhaeltnis im Haus anwendbar (ADR 0119); jetzt bleibt es im Eingang.
 *
 * Der ungefaehre Empfaenger zaehlt nur zusammen mit der Anschrift: derselbe
 * Familienname und das Datum passen auch auf einen fremden Mieter in einem
 * anderen Haus -- "Erna Beispiel" in Gruenleswiesen 21 und "Egon Beispiel"
 * im Lindenweg 4 --, und dessen Miete aenderte ein Klick. Das Schreiben an die
 * Ehefrau, wenn der Vertrag nur den Ehemann nennt, bleibt ein Treffer: es
 * geht an dieselbe Anschrift. Zweite Durchsicht vom 2026-09-30.
 */
export function istTreffer(z: Zeichen): boolean {
  return z.empfaenger && (z.anschrift || (z.empfaenger_genau && z.datum));
}

/**
 * Ob der Stichtag in das Mietverhaeltnis faellt: nach dem Beginn und nicht
 * nach einem feststehenden Ende. Eine Stufe am Beginn ersetzte die Miete des
 * Vertrags selbst, eine nach dem Ende gaelte fuer niemanden.
 */
export function stichtagImMietverhaeltnis(stichtag: string | null, ziel: Pick<Anpassungsziel, 'beginn' | 'ende'>): boolean {
  if (stichtag === null) return false;
  if (ziel.beginn !== null && stichtag <= ziel.beginn) return false;
  return ziel.ende === null || stichtag <= ziel.ende;
}

/**
 * Ordnet ein Schreiben den Zielen zu. ADR 0226.
 *
 * Genannt werden die Treffer (`istTreffer`), die mit mehr Zeichen zuerst, bei
 * gleich vielen die mit genauem Empfaenger. Ein Ziel, dessen Ende vor dem
 * Stichtag liegt, kommt nicht vor: dort kann das Schreiben nicht gelten.
 *
 * **Vorbelegt ist allein das einzige Ziel mit allen drei Zeichen und genauem
 * Empfaenger** (`alleDrei`), und nur, wenn der Stichtag in sein
 * Mietverhaeltnis faellt. Passen alle drei bei zweien, bleibt es bei keinem:
 * eine Regel, die hier eine Muenze wirft, waere schlimmer als eine, die
 * fragt.
 *
 * **Mitgezaehlt werden dabei nur Ziele mit genauem Empfaenger.** Steht
 * derselbe Mensch an einem zweiten Vertrag nur ungefaehr -- ohne Vornamen,
 * etwa "Herrn Beispiel" am Garagenvertrag neben "Karl Beispiel" an der
 * Wohnung, oder Eltern ohne Vornamen neben dem Sohn mit dem Vornamen des
 * Vaters --, belegt der genaue trotzdem vor. Entschieden von Lasse am
 * 2026-09-30 nach der zweiten Durchsicht, die vorgeschlagen hatte, dass der
 * ungefaehre sperrt; der Preis: im zweiten Fall ist das Schreiben an den Vater
 * beim Sohn vorbelegt, und der Vermieter waehlt es ab. Zwei genaue Treffer --
 * auch "K. Beispiel" neben "Karl Beispiel" -- belegen nicht vor.
 */
export function ordneSchreibenZu(
  schreiben: Schreibenzeichen,
  ziele: readonly Anpassungsziel[],
): Schreibenzuordnung {
  const treffer = ziele
    .filter((z) => !(schreiben.stichtag !== null && z.ende !== null && schreiben.stichtag > z.ende))
    .map((z) => {
      const zeichen = zeichenZu(schreiben, z);
      return { id: z.id, zeichen, anzahl: anzahlZeichen(zeichen), ziel: z };
    })
    .filter((t) => istTreffer(t.zeichen))
    .sort((a, b) => b.anzahl - a.anzahl
      || Number(b.zeichen.empfaenger_genau) - Number(a.zeichen.empfaenger_genau));

  const inFrage = treffer.filter((t) => t.zeichen.anschrift && t.zeichen.datum && t.zeichen.empfaenger_genau);
  const vorbelegt = inFrage.length === 1 && alleDrei(inFrage[0].zeichen)
    && stichtagImMietverhaeltnis(schreiben.stichtag, inFrage[0].ziel)
    ? inFrage[0].id : null;
  return { treffer: treffer.map(({ id, zeichen, anzahl }) => ({ id, zeichen, anzahl })), vorbelegt };
}

/**
 * Woran ein Kandidat erkannt wurde, in der Sprache der Belegseite bis
 * ADR 0226. Die Werte bleiben, damit die Oberflaeche nicht bricht; genauer
 * sagt es `zeichen` daneben. `wohnung` und `einziges_im_haus` erzeugt der
 * Server seit ADR 0226 nicht mehr: ein Mietverhaeltnis ohne passenden
 * Empfaenger ist kein Kandidat.
 */
export type Zuordnungsgrund =
  | 'mieter_und_wohnung'
  | 'mieter'
  | 'wohnung'
  | 'einziges_im_haus';

/** Ein Mietverhaeltnis, so viel davon, wie die Belegseite zeigt. */
export type Zuordnungskandidat = {
  mietverhaeltnis_id: string;
  /** Bezeichnung der Einheit, etwa "1. OG links". */
  einheit: string;
  /** Nachname des Hauptmieters. */
  nachname: string;
};

export type Zuordnungsvorschlag = Zuordnungskandidat & { grund: Zuordnungsgrund };

/**
 * Die drei Zeichen in den Worten von bisher: alle drei mit genauem Empfaenger
 * heissen "Mieter und Einheit", sonst mit dem Empfaenger "Mieter". Zwei ohne
 * ihn ("Einheit") sind seit ADR 0226 kein Treffer mehr und kommen nur vor, wo
 * jemand die Zeichen selbst uebergibt.
 */
export function grundAus(z: Zeichen): Zuordnungsgrund {
  if (alleDrei(z)) return 'mieter_und_wohnung';
  return z.empfaenger ? 'mieter' : 'wohnung';
}

/**
 * Der Satz zu den Zeichen, fuer den Vermieter. Passt der Empfaenger nur
 * ungefaehr, sagt er das -- das ist der Grund, aus dem nichts vorbelegt ist.
 */
export function zeichensatz(z: Zeichen): string {
  const passt: string[] = [];
  const nicht: string[] = [];
  if (z.anschrift) passt.push('Anschrift'); else nicht.push('die Anschrift ist eine andere');
  if (z.empfaenger_genau) passt.push('Empfänger');
  else nicht.push(z.empfaenger
    ? 'der Name des Empfängers stimmt nur teilweise mit einem Mieter dieses Vertrags überein'
    : 'der Empfänger ist kein Mieter dieses Vertrags');
  if (z.datum) passt.push('Datum'); else nicht.push('das Schreiben liegt nicht nach dem Einzug');
  const liste = (w: string[]) => (w.length > 1 ? `${w.slice(0, -1).join(', ')} und ${w[w.length - 1]}` : w[0]);
  if (nicht.length === 0) return 'Anschrift, Empfänger und Datum passen.';
  if (passt.length === 0) {
    return z.empfaenger
      ? `Weder Anschrift noch Datum passen; ${nicht[1]}.`
      : 'Weder Anschrift noch Empfänger noch Datum passen.';
  }
  return `${liste(passt)} ${passt.length > 1 ? 'passen' : 'passt'}; ${nicht.join(', ')}.`;
}


// --- Woran es scheitert, Issue #741 und ADR 0294 -------------------------------
//
// Passt ein Schreiben zu keinem Mietverhaeltnis, sagte bis hierher nur die
// Belegseite einen Satz ohne Werte. Jetzt nennt der Server das
// naechstliegende Mietverhaeltnis und je Merkmal beide Werte, in der Form aus
// ADR 0294 (`Erkennung` in lib/vertrag.ts). Die Regel, wann ein Schreiben
// passt, bleibt `istTreffer`; hier wird nur erklaert, warum es nicht passt.
// Lasse, 2026-10-05: lieber nachfragen als still uebergehen.

/** Die Erkennung des Mietverhaeltnisses zu einem Schreiben. Die Form steht in lib/vertrag.ts. */
export type Mietverhaeltniserkennung = Erkennung<Schreibenmerkmal>;

/** Ein Datum in der Form, in der es der Vermieter liest. */
export function datumText(iso: string): string {
  const [j, m, t] = iso.split('-');
  return `${t}.${m}.${j}`;
}

/** Die Namen in einer Zeile, je „Vorname Nachname“, mit Komma getrennt. */
export function namenszeile(personen: readonly Namensteile[]): string {
  return personen.map((p) => vollerName(p)).filter((n) => n !== '').join(', ');
}

/** Eine Anschrift in einer Zeile: „Grünleswiesen 21, 70619 Stuttgart“. Leer, wenn nichts dasteht. */
export function anschriftszeile(a: {
  strasse?: string | null; hausnummer?: string | null; plz?: string | null; ort?: string | null;
}): string {
  const t = (w: string | null | undefined) => (w ?? '').trim();
  return [`${t(a.strasse)} ${t(a.hausnummer)}`.trim(), `${t(a.plz)} ${t(a.ort)}`.trim()]
    .filter((x) => x !== '').join(', ');
}

/** Ein Ziel, wie nah es dem Schreiben liegt. */
type Naehe = { ziel: Anpassungsziel; zeichen: Zeichen; vorbei: boolean; schluessel: [number, number, number] };

/**
 * Wie nah ein Ziel einem Schreiben liegt, oder null, wenn es kein Kandidat
 * ist. Gezaehlt werden Empfaenger (genau oder ungefaehr) und Anschrift, bei
 * gleich vielen zuerst der genaue Empfaenger, dann -- nur mit einem
 * Namenstreffer -- ein Mietverhaeltnis, das am Stichtag nicht schon beendet
 * ist.
 *
 * **Das Datum zaehlt fuer den Rang nicht** und macht allein keinen
 * Kandidaten: es passt auf fast jedes Mietverhaeltnis, das vor dem Schreiben
 * begann, und waehlte sonst unter den Mietverhaeltnissen derselben Anschrift
 * das aelteste -- beim Schreiben an eine Vormieterin den Nachbarn, der schon
 * laenger dort wohnt, statt der Wohnung, deren heutiger Mieter erst spaeter
 * einzog (Durchsicht zu #741). Aus demselben Grund entscheidet ohne
 * Namenstreffer auch "laeuft am Stichtag" nicht: mehrere Mietverhaeltnisse
 * derselben Anschrift ohne Namen bleiben `mehrere`. Ob das Datum passt, steht
 * weiter in den Abweichungen.
 */
function naeheZu(s: Schreibenzeichen, z: Anpassungsziel): Naehe | null {
  const zeichen = zeichenZu(s, z);
  if (!zeichen.empfaenger && !zeichen.anschrift) return null;
  const vorbei = s.stichtag !== null && z.ende !== null && s.stichtag > z.ende;
  return {
    ziel: z, zeichen, vorbei,
    schluessel: [
      Number(zeichen.empfaenger) + Number(zeichen.anschrift),
      Number(zeichen.empfaenger_genau),
      zeichen.empfaenger ? Number(!vorbei) : 0,
    ],
  };
}

function vergleicheSchluessel(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Was zwischen Schreiben und Mietverhaeltnis abweicht, mit beiden Werten, in der Reihenfolge von `zeichensatz`. */
function abweichungenZu(s: Schreibenzeichen, n: Naehe): Abweichung<Schreibenmerkmal>[] {
  const raus: Abweichung<Schreibenmerkmal>[] = [];
  const z = n.ziel;
  if (!n.zeichen.anschrift) raus.push({ feld: 'anschrift', gelesen: anschriftszeile(s), bestand: anschriftszeile(z) });
  if (!n.zeichen.empfaenger_genau) raus.push({ feld: 'empfaenger', gelesen: namenszeile(s.empfaenger), bestand: namenszeile(z.mieter) });
  if (!n.zeichen.datum) raus.push({ feld: 'datum', gelesen: s.datum ?? '', bestand: z.beginn ?? '' });
  if (n.vorbei) raus.push({ feld: 'ende', gelesen: s.stichtag ?? '', bestand: z.ende ?? '' });
  return raus;
}

function bestaetigteZu(z: Zeichen): Schreibenmerkmal[] {
  const raus: Schreibenmerkmal[] = [];
  if (z.anschrift) raus.push('anschrift');
  if (z.empfaenger_genau) raus.push('empfaenger');
  if (z.datum) raus.push('datum');
  return raus;
}

const MERKMALSNAME: Record<Exclude<Schreibenmerkmal, 'ende'>, string> = {
  empfaenger: 'Empfänger', anschrift: 'Anschrift', datum: 'Datum',
};

function aufzaehlung(w: readonly string[]): string {
  return w.length > 1 ? `${w.slice(0, -1).join(', ')} und ${w[w.length - 1]}` : (w[0] ?? '');
}

/**
 * Was passt, als Satzteil: „Anschrift und Datum passen“, mit `wo` davor
 * „bei jedem passen Anschrift und Datum“. Leer, wenn nichts.
 */
function passtTeil(bestaetigt: readonly Schreibenmerkmal[], wo = ''): string {
  const namen = bestaetigt.filter((f): f is Exclude<Schreibenmerkmal, 'ende'> => f !== 'ende').map((f) => MERKMALSNAME[f]);
  if (namen.length === 0) return '';
  const verb = namen.length > 1 ? 'passen' : 'passt';
  return wo === '' ? `${aufzaehlung(namen)} ${verb}` : `${wo} ${verb} ${aufzaehlung(namen)}`;
}

/** Eine Abweichung als Satzteil, mit beiden Werten. */
function abweichungsteil(a: Abweichung<Schreibenmerkmal>, ungefaehr: boolean): string {
  switch (a.feld) {
    case 'empfaenger':
      if (a.gelesen === '') return 'auf dem Schreiben ist kein Empfänger gelesen';
      return ungefaehr
        ? `der Empfänger „${a.gelesen}“ stimmt nur teilweise mit dem Mieter überein (eingetragen: ${a.bestand})`
        : `der Empfänger „${a.gelesen}“ ist dort nicht Mieter (eingetragen: ${a.bestand || 'kein Mieter'})`;
    case 'anschrift':
      if (a.gelesen === '') return 'auf dem Schreiben ist keine Anschrift gelesen';
      return `die Anschrift auf dem Schreiben ist „${a.gelesen}“, die des Mietverhältnisses „${a.bestand}“`;
    case 'datum':
      if (a.gelesen === '') return 'auf dem Schreiben ist kein Datum gelesen';
      if (a.bestand === '') return 'am Mietverhältnis ist kein Beginn eingetragen';
      return `das Schreiben ist vom ${datumText(a.gelesen)}, das Mietverhältnis beginnt am ${datumText(a.bestand)}`;
    case 'ende':
      return `das Schreiben gilt ab dem ${datumText(a.gelesen)}, das Mietverhältnis endet am ${datumText(a.bestand)}`;
  }
}

/** Dieselbe Abweichung bei mehreren gleich nahen, nur mit dem Wert vom Schreiben. */
function gemeinsamerTeil(a: Abweichung<Schreibenmerkmal>, ungefaehr: boolean): string {
  switch (a.feld) {
    case 'empfaenger':
      if (a.gelesen === '') return 'auf dem Schreiben ist kein Empfänger gelesen';
      return ungefaehr
        ? `der Empfänger „${a.gelesen}“ stimmt bei jedem nur teilweise mit dem Mieter überein`
        : `der Empfänger „${a.gelesen}“ ist bei keinem davon Mieter`;
    case 'anschrift':
      if (a.gelesen === '') return 'auf dem Schreiben ist keine Anschrift gelesen';
      return `die Anschrift auf dem Schreiben, „${a.gelesen}“, ist bei keinem davon die des Mietverhältnisses`;
    case 'datum':
      // Wie `datumPasst`: nach dem Beginn, nicht am selben Tag; ohne Beginn passt es nicht.
      return a.gelesen === '' ? 'auf dem Schreiben ist kein Datum gelesen'
        : `bei keinem davon ist ein Beginn vor dem ${datumText(a.gelesen)}, dem Datum des Schreibens, eingetragen`;
    case 'ende':
      return `das Schreiben gilt ab dem ${datumText(a.gelesen)}, bei jedem davon nach dem Ende`;
  }
}

function satzMit(vorne: string, passt: string, teile: readonly string[]): string {
  const rest = [passt, ...teile].filter((t) => t !== '');
  return rest.length === 0 ? `${vorne}.` : `${vorne}: ${rest.join('; ')}.`;
}

/**
 * Warum ein Schreiben zu keinem Mietverhaeltnis passt, in der Form aus
 * ADR 0294: das naechstliegende Mietverhaeltnis mit dem, was abweicht, und je
 * Merkmal beide Werte -- der vom Schreiben und der im Bestand. Rein.
 * Issue #741.
 *
 * Gedacht fuer ein Schreiben, zu dem die Belegseite kein Mietverhaeltnis
 * vorschlaegt; die Antwort ist deshalb nie `sicher`, und es wird nichts
 * vorbelegt. Ob es passt, entscheidet weiter `istTreffer` (ADR 0226).
 *
 * - **nicht sicher mit Kandidat:** das eine Mietverhaeltnis, bei dem die
 *   meisten Merkmale passen (`naeheZu`; das Datum zaehlt dafuer nicht), mit
 *   den Abweichungen. Auch eines,
 *   bei dem alle drei passen und das vor dem Stichtag endete: dann weicht
 *   `ende` ab.
 * - **mehrere:** mehrere liegen gleich nah, alle in `kandidaten`. Abweichungen
 *   stehen dann keine da, weil der Wert im Bestand je Mietverhaeltnis ein
 *   anderer ist; der Satz nennt, was bei allen passt, und den Wert vom
 *   Schreiben fuer das, was bei allen abweicht.
 * - **nicht sicher ohne Kandidat:** keines liegt nah, und der Satz sagt das
 *   ausdruecklich, mit Empfaenger und Anschrift vom Schreiben. Ebenso, wenn
 *   das Schreiben zu einem Vertrag passt, der noch nicht uebernommen ist
 *   (`vertraege`): dann gehoert es zu dessen kuenftigem Mietverhaeltnis.
 *
 * `sonst` ist `anderes_waehlen`: aus einem Schreiben entsteht nie ein
 * Mietverhaeltnis, der zweite Weg ist die Wahl von Hand. `berichtigen` ist
 * nie gesetzt.
 */
export function naechstesMietverhaeltnis(
  schreiben: Schreibenzeichen,
  ziele: readonly Anpassungsziel[],
  vertraege: readonly Anpassungsziel[] = [],
  optionen: { imObjekt?: boolean } = {},
): Mietverhaeltniserkennung {
  // `imObjekt`: gesucht wurde nur in einem Objekt, weil der Vermieter das
  // Schreiben ihm schon zugeordnet hat. Dann sagt der Satz nur, was gesucht
  // wurde, und nicht "keines Ihrer Mietverhaeltnisse".
  const wo = optionen.imObjekt === true ? 'bei keinem Mietverhältnis in diesem Objekt' : 'bei keinem Ihrer Mietverhältnisse';
  const grund = { berichtigen: false, sonst: 'anderes_waehlen' as const };
  const ohneKandidat = (satz: string): Mietverhaeltniserkennung => ({
    ...grund, antwort: 'nicht_sicher', kandidat: null, kandidaten: [], satz, abweichungen: [], bestaetigt: [],
  });
  if (vertraege.some((v) => istTreffer(zeichenZu(schreiben, v)))) {
    return ohneKandidat('Das Schreiben passt zu einem Mietvertrag, der noch nicht übernommen ist. '
      + 'Übernehmen Sie zuerst den Vertrag; das Schreiben gehört dann zu seinem Mietverhältnis.');
  }
  if (ziele.length === 0) {
    return ohneKandidat(optionen.imObjekt === true
      ? 'In diesem Objekt ist noch kein Mietverhältnis angelegt.' : 'Es ist noch kein Mietverhältnis angelegt.');
  }

  const nah = ziele.map((z) => naeheZu(schreiben, z)).filter((n): n is Naehe => n !== null);
  if (nah.length === 0) {
    const name = namenszeile(schreiben.empfaenger);
    const anschrift = anschriftszeile(schreiben);
    return ohneKandidat('Kein Mietverhältnis liegt nah. '
      + `${name === '' ? 'Ein Empfänger ist nicht gelesen' : `Der Empfänger „${name}“ ist ${wo} Mieter`}, `
      + `und ${anschrift === '' ? 'eine Anschrift ist nicht gelesen' : `die Anschrift „${anschrift}“ ist bei keinem die des Mietverhältnisses`}.`);
  }

  const bestes = nah.reduce((a, b) => (vergleicheSchluessel(b.schluessel, a.schluessel) > 0 ? b : a));
  const gleichNah = nah.filter((n) => vergleicheSchluessel(n.schluessel, bestes.schluessel) === 0);
  if (gleichNah.length > 1) {
    // Zwei gleich nahe sind eine Wahl, keine Antwort (ADR 0294, Punkt 3).
    // Der Satz nennt, was bei allen passt und was bei allen abweicht.
    const beiAllen = <T>(listen: T[][]): T[] => listen[0].filter((x) => listen.every((l) => l.includes(x)));
    const passtUeberall = beiAllen(gleichNah.map((n) => bestaetigteZu(n.zeichen)));
    const weichtUeberallAb = beiAllen(gleichNah.map((n) => abweichungenZu(schreiben, n).map((a) => a.feld)));
    // Der Empfaenger nur, wenn er bei allen gleich abweicht: bei allen nur
    // teilweise, oder bei keinem.
    const teilweise = gleichNah.map((n) => n.zeichen.empfaenger);
    const einheitlich = teilweise.every((u) => u === teilweise[0]);
    const teile = abweichungenZu(schreiben, bestes)
      .filter((a) => weichtUeberallAb.includes(a.feld) && (a.feld !== 'empfaenger' || einheitlich))
      .map((a) => gemeinsamerTeil(a, teilweise[0]));
    const vorne = `Kein Mietverhältnis passt sicher, und ${gleichNah.length} liegen gleich nah`;
    const passt = passtTeil(passtUeberall, 'bei jedem');
    return {
      ...grund, antwort: 'mehrere', kandidat: null, kandidaten: gleichNah.map((n) => n.ziel.id),
      satz: passt === '' && teile.length === 0 ? `${vorne}. Vorbelegt ist deshalb keines.` : satzMit(vorne, passt, teile),
      abweichungen: [], bestaetigt: [],
    };
  }

  const abweichungen = abweichungenZu(schreiben, bestes);
  const ungefaehr = bestes.zeichen.empfaenger && !bestes.zeichen.empfaenger_genau;
  const bestaetigt = bestaetigteZu(bestes.zeichen);
  const mieter = namenszeile(bestes.ziel.mieter);
  return {
    ...grund, antwort: 'nicht_sicher', kandidat: bestes.ziel.id, kandidaten: [],
    satz: satzMit(
      `Kein Mietverhältnis passt sicher. Am nächsten liegt ${mieter === '' ? 'eines ohne eingetragenen Mieter' : `das von ${mieter}`}`,
      passtTeil(bestaetigt), abweichungen.map((a) => abweichungsteil(a, ungefaehr)),
    ),
    abweichungen, bestaetigt,
  };
}


// --- Beträge, Stichtag und Bestätigung, ADR 0226 ------------------------------

/** Die drei Betraege, die eine Anpassung anfassen kann. Null heisst: nicht genannt, bleibt. */
export type Betraege = {
  kaltmiete_cent: number | null;
  vorauszahlung_betriebskosten_cent: number | null;
  vorauszahlung_heizkosten_cent: number | null;
};

const BETRAGSFELDER = [
  'kaltmiete_cent', 'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent',
] as const;

/** Keiner der drei ist genannt. */
export function ohneBetrag(b: Betraege): boolean {
  return BETRAGSFELDER.every((f) => b[f] === null);
}

/** Satz zum Stichtag einer reinen Bestaetigung, woertlich aus der Festlegung vom 2026-09-29. */
export const STICHTAG_AUS_SCHREIBEN = 'Seit wann genau, sagt das Schreiben nicht.';

/**
 * Ab wann ein Schreiben gilt. ADR 0226.
 *
 * Der Stichtag vom Blatt, wo einer dasteht. Bestaetigt das Schreiben nur die
 * geltende Miete und nennt keinen, ist es sein Datum: es belegt, was an diesem
 * Tag galt, nicht seit wann. Ein frueheres Datum waere geraten -- **kein
 * Betrag wird auf ein frueheres Datum gelegt, als ein Blatt belegt**.
 */
export function stichtagDes(g: {
  giltAb: string | null;
  schreibenDatum: string | null;
  nurBestaetigung?: boolean;
}): { stichtag: string | null; aus_schreiben: boolean } {
  if (g.giltAb !== null) return { stichtag: g.giltAb, aus_schreiben: false };
  if (g.nurBestaetigung === true && g.schreibenDatum !== null) {
    return { stichtag: g.schreibenDatum, aus_schreiben: true };
  }
  return { stichtag: null, aus_schreiben: false };
}

/** Welche Frage ein Schreiben ohne lesbaren Stichtag stellt. ADR 0392. */
export type Stichtagsfrage = 'ab_wann' | 'seit_wann';

/**
 * Der Stichtag eines Schreibens gegen die Grenze des Hauses, und die Frage,
 * wo keiner feststeht. Rein. ADR 0392 (Lasse, 2026-10-16).
 *
 * - Ein gelesener Stichtag gilt.
 * - **Eine Erhoehung ohne lesbaren Stichtag fragt immer „Ab wann?“**, gleich
 *   wie alt sie ist: sie gilt nach ihrem Datum, und wann genau, waere
 *   geraten.
 * - Eine reine Bestaetigung ohne Stichtag gilt **spaetestens ab ihrem
 *   Datum**, ohne Frage, wenn dieses vor der Grenze liegt
 *   (`grenzeDerSchreiben`, der Beginn des aeltesten noch nicht abgerechneten
 *   Zeitraums): dort zaehlt der genaue Tag fuer keine Abrechnung mehr. Am
 *   Tag der Grenze oder danach fragt sie „Seit wann?“; ohne Datum ebenso.
 *
 * `g` ist, was `stichtagDes` daraus gemacht hat: `aus_schreiben` heisst, der
 * Stichtag ist das Datum einer Bestaetigung.
 */
export function stichtagNachGrenze(
  g: { stichtag: string | null; aus_schreiben: boolean; nurBestaetigung: boolean },
  grenze: string,
): { stichtag: string | null; spaetestens: boolean; frage: Stichtagsfrage | null } {
  if (g.stichtag !== null && !g.aus_schreiben) return { stichtag: g.stichtag, spaetestens: false, frage: null };
  if (g.stichtag !== null && g.stichtag < grenze) return { stichtag: g.stichtag, spaetestens: true, frage: null };
  return { stichtag: null, spaetestens: false, frage: g.nurBestaetigung ? 'seit_wann' : 'ab_wann' };
}

/**
 * Der frueheste moegliche Beginn je Reihe, wenn ein Betrag nur „spaetestens
 * seit“ einem Tag belegt ist. Rein. ADR 0392 (Frage 37), in der Form von
 * ADR 0236 (`gueltig_ab_fruehestens`, Migration 0068): die Stufe steht am
 * spaetesten Tag, `tag`, mit dem gerechnet wird, und hier der frueheste.
 *
 * Eine Bestaetigung belegt nur, dass der Betrag an ihrem Datum galt. Geaendert
 * haben kann er sich fruehestens am Tag nach dem Beginn der Stufe, die davor
 * galt; davor steht ein anderer Betrag fest. Nur fuer die Reihen, die `neu`
 * aendert; null, wo davor keine Stufe steht oder keine Spanne bleibt (die
 * Spalte verlangt einen Tag vor `gueltig_ab`).
 */
export function fruehestensVor(
  mv: { kaltmieten?: readonly Stufe[] | null; vorauszahlungen?: readonly Stufe[] | null },
  tag: string,
  neu: Betraege,
): { kaltmiete: string | null; vorauszahlung: string | null } {
  const davor = tagDavor(tag);
  const ab = (reihe: readonly Stufe[] | null | undefined): string | null => {
    const vorige = giltAm(reihe ?? [], davor);
    if (vorige === null) return null;
    const d = new Date(`${vorige.gueltig_ab}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    const frueh = d.toISOString().slice(0, 10);
    return frueh < tag ? frueh : null;
  };
  return {
    kaltmiete: neu.kaltmiete_cent !== null ? ab(mv.kaltmieten) : null,
    vorauszahlung: neu.vorauszahlung_betriebskosten_cent !== null || neu.vorauszahlung_heizkosten_cent !== null
      ? ab(mv.vorauszahlungen) : null,
  };
}

/**
 * Was an einem Tag gilt, ausgehend vom Anfang und nach den Anpassungen, deren
 * Stichtag nicht nach ihm liegt. Was keine Anpassung nennt, bleibt, wie es
 * war; unbekannt bleibt unbekannt.
 */
export function geltendAm(
  anfang: Betraege,
  anpassungen: readonly { stichtag: string; neu: Betraege }[],
  tag: string,
): Betraege {
  const stand: Betraege = { ...anfang };
  const davor = anpassungen.filter((a) => a.stichtag <= tag)
    .sort((a, b) => a.stichtag.localeCompare(b.stichtag));
  for (const a of davor) {
    for (const f of BETRAGSFELDER) if (a.neu[f] !== null) stand[f] = a.neu[f];
  }
  return stand;
}

/**
 * Die Betraege einer Bestaetigung, die von dem abweichen, was vorher gilt;
 * die uebrigen null. Ein vorher unbekannter Betrag weicht ab: das Schreiben
 * ist dann die erste Stelle, an der er steht.
 */
export function abweichendeBetraege(bestaetigt: Betraege, vorher: Betraege): Betraege {
  const raus: Betraege = { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
  for (const f of BETRAGSFELDER) {
    if (bestaetigt[f] !== null && bestaetigt[f] !== vorher[f]) raus[f] = bestaetigt[f];
  }
  return raus;
}


/**
 * Welche Stufe an einem Tag gilt — oder keine.
 *
 * `lte` auf den Anfang allein genuegt nicht: eine Stufe kann vor dem Stichtag
 * geendet haben, und dann gilt an diesem Tag nichts. Genau dieser Fall tritt
 * ein, wenn ein Anpassungsschreiben fuer ein laengst beendetes
 * Mietverhaeltnis hereinkommt.
 */
export function giltAm<T extends Stufe>(reihe: readonly T[], tag: string): T | null {
  const passend = reihe.filter(
    (s) => s.gueltig_ab <= tag && (s.gueltig_bis === null || s.gueltig_bis >= tag),
  );
  /* Zwei Stufen fuer denselben Tag verhindert die Datenbank
     (km_keine_ueberlappung). Kaeme trotzdem eine zweite daher, gilt die
     spaetere — sie ist die juengere Aussage. */
  return passend.sort((a, b) => b.gueltig_ab.localeCompare(a.gueltig_ab))[0] ?? null;
}

/**
 * Fuellt die Spalten, die eine neue Stufe nicht nennt, aus der Stufe, die am
 * Stichtag gilt.
 *
 * Eine Mietstufe traegt seit Migration 0044 zwei Betraege: die Grundmiete und
 * die sonstige Miete — Garage, Stellplatz, zusaetzlicher Keller. Ein
 * Anpassungsschreiben nennt fast immer nur einen davon. Ohne diese Regel
 * bekaeme der andere den Vorgabewert der Spalte, also null, und der Vermieter
 * saehe ab dem Stichtag eine zu niedrige Sollmiete — im Abgleich der
 * Zahlungseingaenge als Abweichung, die es nicht gibt.
 *
 * "Was das Schreiben nicht nennt, bleibt wie es war." Dieselbe Regel hat die
 * Vorauszahlung seit ADR 0119, dort von Hand fuer ihre zwei Betraege
 * hingeschrieben. Hier steht sie allgemein, damit die naechste Spalte nicht
 * dieselbe Falle aufstellt.
 *
 * Gilt am Stichtag keine Stufe — das beendete Mietverhaeltnis aus `giltAm` —,
 * bleibt die neue Stufe, wie sie ist. Zu erben gibt es dann nichts.
 */
export function ergaenzeAusGeltender<T extends Stufe & Record<string, unknown>>(
  bestehend: readonly T[],
  neu: T,
  spalten: readonly string[],
): T {
  const vorher = giltAm(bestehend, neu.gueltig_ab);
  if (!vorher) return neu;
  const voll = { ...neu };
  for (const spalte of spalten) {
    if (spalte in voll) continue;
    if (spalte in vorher) (voll as Record<string, unknown>)[spalte] = vorher[spalte];
  }
  return voll;
}


// --- Die Antwort auf die Zustimmungsfrage ------------------------------------

/**
 * Nimmt die Stufe zu einem Stichtag wieder heraus.
 *
 * Der Fall "der Mieter hat nicht zugestimmt, es bleibt beim alten Preis". Die
 * vorige Stufe laeuft danach wieder bis zum naechsten Stichtag oder offen —
 * `mitEnde` rechnet das aus, und deshalb genuegt das Weglassen.
 */
export function reiheOhneStufe<T extends Stufe>(
  bestehend: readonly T[],
  giltAb: string,
): (T & { gueltig_bis: string | null })[] {
  return mitEnde(bestehend.filter((s) => s.gueltig_ab !== giltAb));
}

/**
 * Ob eine Zahlung die Anpassung bestaetigt.
 *
 * Der Gedanke des Projektinhabers vom 2026-09-19: zahlt der Mieter ab dem
 * Stichtag den neuen Betrag, hat er der Erhoehung der Sache nach zugestimmt —
 * auch ohne Brief. Das erspart eine Rueckfrage, die er ohnehin mit "ja"
 * beantworten wuerde.
 *
 * Zwei Bedingungen, und die zweite ist die wichtigere:
 *
 * 1. Das Gezahlte trifft die **neue** Gesamtmiete.
 * 2. Es trifft nicht **auch** die alte. Sind beide gleich — weil die Anpassung
 *    nur zwischen Kaltmiete und Vorauszahlung umschichtet —, beweist die
 *    Zahlung nichts, und eine Zustimmung daraus abzuleiten waere geraten.
 *
 * Verglichen wird die Summe und nicht der einzelne Posten: auf dem Kontoauszug
 * steht ein Betrag, keine Aufteilung.
 */
export function zahlungBestaetigt(
  neuGesamtCent: number | null,
  altGesamtCent: number | null,
  gezahltCent: number,
): boolean {
  if (neuGesamtCent === null) return false;
  if (gezahltCent !== neuGesamtCent) return false;
  return altGesamtCent !== neuGesamtCent;
}

/** Die Summe der drei Betraege. `null` zaehlt als nicht vorhanden, nicht als 0. */
export function gesamtCent(betraege: {
  kaltmiete_cent: number | null;
  vorauszahlung_betriebskosten_cent: number | null;
  vorauszahlung_heizkosten_cent: number | null;
}): number | null {
  const teile = [
    betraege.kaltmiete_cent,
    betraege.vorauszahlung_betriebskosten_cent,
    betraege.vorauszahlung_heizkosten_cent,
  ];
  /* Fehlt die Kaltmiete, ist keine Gesamtmiete zu bilden — die beiden
     Vorauszahlungen allein ergeben nicht, was der Mieter ueberweist. */
  if (betraege.kaltmiete_cent === null) return null;
  return teile.reduce<number>((n, t) => n + (t ?? 0), 0);
}


// --- Eine Reihe abgleichen statt ersetzen ------------------------------------
//
// Bis zum 2026-09-23 schrieb jeder Weg, der eine Reihe aenderte, sie neu:
// alles loeschen, dann die gewuenschte Reihe einfuegen. Das war kurz und
// verlor, was an den Stufen haengt. Seit Migration 0056 haengen die Betraege
// fuer Garage und Keller an der Kaltmietenstufe (`mietsache_betrag.stufe_id`),
// und jede Mietanpassung nahm sie still mit. → ADR 0191
//
// Jetzt wird abgeglichen. Eine Stufe ist durch ihren Stichtag bestimmt — so
// hielt es der Merkzettel fuer `erstellt_am` schon vorher: derselbe Stichtag
// heisst dieselbe Stufe und damit dieselbe Zeile, ein neuer Stichtag heisst
// eine neue Zeile, und ein fehlender eine geloeschte.

/** Eine Stufe, wie sie gespeichert ist: mit ihrer Kennung. */
export type GespeicherteStufe = Stufe & { id: string } & Record<string, unknown>;

/**
 * Was zu schreiben ist, damit aus der gespeicherten Reihe die gewuenschte wird.
 *
 * Die Reihenfolge ist Teil des Plans und nicht Beiwerk: die Datenbank laesst
 * keine zwei Stufen zu, die sich ueberschneiden (`km_keine_ueberlappung`,
 * `vz_keine_ueberlappung`), und prueft das nach jeder einzelnen Anweisung.
 * Also zuerst loeschen, dann verkuerzen, dann verlaengern, zuletzt anlegen.
 * Jeder Zwischenstand ist damit ueberschneidungsfrei, sofern die gewuenschte
 * Reihe es ist — und die kommt aus `mitEnde`.
 */
export type Reihenplan = {
  /** Stufen, deren Stichtag in der gewuenschten Reihe fehlt. */
  loeschen: string[];
  /** Stufen, die bleiben und sich aendern — in der Reihenfolge, in der sie zu schreiben sind. */
  aendern: Array<{ id: string; felder: Record<string, unknown> }>;
  /** Stufen mit neuem Stichtag, so wie sie gewuenscht sind. */
  anlegen: Array<Stufe & Record<string, unknown>>;
};

/** Zwei Werte aus der Datenbank und aus der Eingabe gleich? Zahlen kommen als Zahl oder als Text. */
function gleich(a: unknown, b: unknown): boolean {
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (typeof a === 'number' || typeof b === 'number') return Number(a) === Number(b);
  return String(a) === String(b);
}

/** Ob eine Stufe mit dem neuen Ende laenger gilt als vorher. */
function waechst(altBis: string | null, neuBis: string | null): boolean {
  if (neuBis === null) return altBis !== null;
  if (altBis === null) return false;
  return neuBis > altBis;
}

/**
 * Gleicht eine gespeicherte Reihe an die gewuenschte an.
 *
 * Verglichen werden `gueltig_bis` und die genannten `spalten`, und von denen
 * nur, was die gewuenschte Stufe **nennt**. Eine Spalte, die sie nicht nennt,
 * bleibt stehen, wie sie ist: nimmt der Vermieter eine Erhoehung zurueck und
 * nennt dabei nur die Grundmiete, bleibt die stillgelegte Spalte der sonstigen
 * Miete unangetastet, statt auf den Vorgabewert zu fallen.
 */
export function gleicheReiheAb(
  bestehend: readonly GespeicherteStufe[],
  gewuenscht: readonly (Stufe & Record<string, unknown>)[],
  spalten: readonly string[],
  /**
   * Was eine Stufe zusaetzlich bekommt, deren Betrag sich aendert: aendert
   * sich eine der `spalten` hier, wird `setze` mitgeschrieben. Fuer die
   * Mietermaske (ADR 0236): wer dort den Betrag einer Stufe aendert, hat ihn
   * von Hand eingetragen, auch wenn die Zeile dieselbe bleibt (ADR 0191).
   * Neue Stufen bekommen das ohnehin, ueber die Vorgabe der Spalte.
   */
  beiBetragsaenderung: { spalten: readonly string[]; setze: Record<string, unknown> } | null = null,
): Reihenplan {
  const jeStichtag = new Map(bestehend.map((s) => [s.gueltig_ab, s]));
  const bleibt = new Set<string>();
  const kuerzer: Reihenplan['aendern'] = [];
  const laenger: Reihenplan['aendern'] = [];
  const anlegen: Reihenplan['anlegen'] = [];

  for (const neu of gewuenscht) {
    const alt = jeStichtag.get(neu.gueltig_ab);
    if (!alt) {
      anlegen.push(neu);
      continue;
    }
    bleibt.add(alt.id);

    const felder: Record<string, unknown> = {};
    if (!gleich(alt.gueltig_bis, neu.gueltig_bis)) felder.gueltig_bis = neu.gueltig_bis;
    for (const spalte of spalten) {
      if (!(spalte in neu)) continue;
      if (!gleich(alt[spalte], neu[spalte])) felder[spalte] = neu[spalte];
    }
    if (beiBetragsaenderung && beiBetragsaenderung.spalten.some((sp) => sp in felder)) {
      Object.assign(felder, beiBetragsaenderung.setze);
    }
    if (Object.keys(felder).length === 0) continue;

    (waechst(alt.gueltig_bis, neu.gueltig_bis) ? laenger : kuerzer).push({ id: alt.id, felder });
  }

  return {
    loeschen: bestehend.filter((s) => !bleibt.has(s.id)).map((s) => s.id),
    aendern: [...kuerzer, ...laenger],
    anlegen,
  };
}

/** Was eine mitvermietete Sache in einer Stufe kostet. → Migration 0056 */
export type Sachenbetrag = { mietsache_id: string; stufe_id: string; betrag_cent: number };

/**
 * Die Betraege, die eine neu angelegte Stufe von der erbt, die an ihrem
 * Stichtag galt.
 *
 * ADR 0181, vierte Festlegung: "eine neue Stufe erbt jeden Betrag, den sie
 * nicht selbst nennt". Fuer die beiden Spalten der Stufe selbst tut das
 * `ergaenzeAusGeltender`; fuer die Betraege der mitvermieteten Sachen, die in
 * einer eigenen Tabelle an der Stufe haengen, tut es diese Funktion. Bis zum
 * 2026-09-23 tat es niemand, und eine Mieterhoehung setzte die Garage ab dem
 * Stichtag auf nichts.
 *
 * `alteReihe` ist die Reihe **vor** der Aenderung. Gilt am Stichtag einer
 * neuen Stufe dort keine — die neue liegt vor der ersten, oder das
 * Mietverhaeltnis war schon beendet —, erbt sie nichts.
 */
export function geerbteBetraege(
  alteReihe: readonly (Stufe & { id: string })[],
  neueStufen: readonly { id: string; gueltig_ab: string }[],
  betraege: readonly Sachenbetrag[],
): Sachenbetrag[] {
  const raus: Sachenbetrag[] = [];
  for (const neu of neueStufen) {
    const vorher = giltAm(alteReihe, neu.gueltig_ab);
    if (!vorher) continue;
    for (const b of betraege) {
      if (b.stufe_id !== vorher.id) continue;
      raus.push({ mietsache_id: b.mietsache_id, stufe_id: neu.id, betrag_cent: b.betrag_cent });
    }
  }
  return raus;
}

/**
 * Die sonstige Miete je Stichtag aus den alten Feldern der Eingabe, oder
 * `null`, wenn die Eingabe dazu nichts sagt.
 *
 * Der Notbehelf aus ADR 0181 hatte nur `sonstige_miete_cent` am
 * Mietverhaeltnis im Blick. Die Erfassungsmaske schickt den Betrag aber je
 * Stufe in `kaltmieten` — und dort sah ihn niemand. Jedes Speichern der Maske
 * nahm die Sache deshalb mit und legte sie nicht wieder an.
 *
 * Nennt eine Stufe ihren Betrag, gilt er; sonst der am Mietverhaeltnis; sonst
 * 0. `stichtage` sind die Stichtage der Reihe, die tatsaechlich geschrieben
 * wird — beim Notbehelf ohne `kaltmieten` ist das der Vertragsbeginn.
 */
export function sonstigeMieteJeStichtag(
  eingabe: {
    sonstige_miete_cent?: number;
    kaltmieten?: readonly { gueltig_ab: string; sonstige_miete_cent?: number }[];
  },
  stichtage: readonly string[],
): Map<string, number> | null {
  const jeStufe = new Map(
    (eingabe.kaltmieten ?? [])
      .filter((s) => s.sonstige_miete_cent !== undefined)
      .map((s) => [s.gueltig_ab, s.sonstige_miete_cent as number]),
  );
  if (eingabe.sonstige_miete_cent === undefined && jeStufe.size === 0) return null;
  return new Map(stichtage.map((tag) => [
    tag, jeStufe.get(tag) ?? eingabe.sonstige_miete_cent ?? 0,
  ]));
}

/**
 * Welche Sache des Mietverhaeltnisses den neuen Betrag einer gelesenen Sache
 * bekommt: die mit derselben Art, wenn es genau eine gibt. Zwei Garagen und
 * ein Betrag fuer „Garage“ sind nicht zu verteilen; dann bleibt der geerbte
 * Betrag. Rein. ADR 0479, Punkt 7.
 */
export function sachbetraegeDerStufe(
  gelesen: readonly { art_code: string; neu_cent: number }[],
  vorhanden: readonly { id: string; art_code: string }[],
): { mietsache_id: string; betrag_cent: number }[] {
  const raus: { mietsache_id: string; betrag_cent: number }[] = [];
  for (const g of gelesen) {
    if (gelesen.filter((x) => x.art_code === g.art_code).length !== 1) continue;
    const passend = vorhanden.filter((v) => v.art_code === g.art_code);
    if (passend.length !== 1) continue;
    raus.push({ mietsache_id: passend[0].id, betrag_cent: g.neu_cent });
  }
  return raus;
}
