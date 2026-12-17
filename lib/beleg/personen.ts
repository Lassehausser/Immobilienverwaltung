// Wer dieselbe Person ist, und wer der Vermieter ist. ADR 0223.
//
// **Warum es das gibt.** Am 2026-09-29 hat Lasse die Einrichtung mit den
// echten Vertraegen eines Hauses durchlaufen. Eine Mieterin, die im Haus
// umgezogen war, stand danach zweimal als Mieterin da, mit zwei laufenden
// Mietverhaeltnissen, und niemand sagte es (Issues #466, #467). Und ein
// Vertrag des Voreigentuemers ging durch wie jeder andere, obwohl er einen
// fremden Vermieter nennt (Issue #468). Beides sind Vergleiche von Namen, und
// bis dahin gab es keinen, der mehr konnte als Klein- und Grossschreibung.
//
// Drei Fragen, jede einmal beantwortet:
//
// 1. **Ist ein Mieter dieselbe Person wie einer im Bestand?** Gleicher Name
//    nach der Umformung **und** eine gleiche Kontaktangabe: E-Mail, IBAN oder
//    Telefon. Entschieden von Lasse am 2026-09-29. Der Name allein reicht
//    nicht: zwei Menschen koennen gleich heissen, und aus zweien einen zu
//    machen, verliert einen.
// 2. **Sind zwei Namen trotz Lesefehlern derselbe?** Umlaute ausgeglichen und
//    wenige Lesefehler erlaubt, mit der Staffel aus der Wiedererkennung der
//    Strasse. Fuer Stellen, an denen keine Kontaktangabe dasteht, etwa die
//    Zuordnung eines Erhoehungsschreibens zu seinem Mieter.
// 3. **Nennt ein Vertrag eine Partei, die das Profil kennt?** Die
//    Gesellschaft in ihren Schreibweisen ("A und B X GbR", "B & A X",
//    "A + B X", "X GbR"), oder die Person des Profils mit Vor- und
//    Familienname. Eigentuemer, Profilinhaber und Unterzeichner koennen drei
//    verschiedene sein; der Vergleich nimmt nicht an, dass der Nutzer der
//    Vermieter ist.
//
// Rein: keine Datenbank, keine Uhr. Kein Modell entscheidet (Regel 3).

import { abstand, erlaubteFehler } from '../lesefehler.ts';
import { zerlegeStrasse } from '../anschrift.ts';

/** Eine Person, so viel wie der Vergleich braucht. */
export type Person = {
  vorname?: string | null;
  nachname?: string | null;
  iban?: string | null;
  email?: string | null;
  telefon?: string | null;
};

// --- Namen --------------------------------------------------------------------

function ohneAkzente(text: string): string {
  return text
    .replace(/[éèêë]/g, 'e').replace(/[áàâ]/g, 'a').replace(/[óòô]/g, 'o')
    .replace(/[úùû]/g, 'u').replace(/[íìîï]/g, 'i').replace(/ç/g, 'c').replace(/ñ/g, 'n');
}

/** Umlaute ausgeschrieben, ß zu ss, nur Buchstaben: "Müller-Lüdenscheidt" wird "muellerluedenscheidt". */
function ausgeschrieben(text: string): string {
  return ohneAkzente(text.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss'))
    .replace(/[^a-z]/g, '');
}

/**
 * Umlaute ohne ihre Punkte: "Müller" wird "muller". So liest die
 * Texterkennung, wenn sie die Punkte verliert -- am 2026-09-29 wurde aus einem
 * "ä" ein "a".
 */
function ohnePunkte(text: string): string {
  return ohneAkzente(text.toLowerCase()
    .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss'))
    .replace(/[^a-z]/g, '');
}

/**
 * Vor- und Nachname in einem.
 *
 * Verglichen wird der ganze Name und nicht Teil fuer Teil: ein Doppelname, den
 * das Modell falsch in Vor- und Nachname zerlegt hat ("Anna Maria" und
 * "Meier-Schulz" gegen "Anna Maria Meier" und "Schulz"), hat dieselben
 * Buchstaben in derselben Reihenfolge.
 */
export function vollerName(p: Pick<Person, 'vorname' | 'nachname'>): string {
  return `${p.vorname ?? ''} ${p.nachname ?? ''}`.trim();
}

/**
 * Ob zwei Namen nach der Umformung gleich sind: Gross und Klein, Umlaute, ß,
 * Leerraum, Bindestrich und Punkt zaehlen nicht. "Müller", "Mueller" und
 * "MÜLLER" sind gleich, "Müller" und "Muller" auch. Ein Lesefehler ist hier
 * keiner erlaubt; dafuer gibt es `aehnlicherName`.
 */
export function gleicherName(a: string | null | undefined, b: string | null | undefined): boolean {
  const a1 = ausgeschrieben(a ?? '');
  const b1 = ausgeschrieben(b ?? '');
  if (a1 === '' || b1 === '') return false;
  return a1 === b1 || ohnePunkte(a ?? '') === ohnePunkte(b ?? '');
}

export type Namensvergleich = {
  gleich: boolean;
  /** Lesefehler zwischen den beiden, in der guenstigeren Umformung. Null: nichts zu vergleichen. */
  fehler: number | null;
};

/**
 * Ob zwei Namen trotz Lesefehlern derselbe sind.
 *
 * Gezaehlt wird mit dem Abstand aus der Wiedererkennung der Strasse, in beiden
 * Umformungen, und die kleinere Zahl gilt: "Köhler" gegen "Hohler" ist
 * ausgeschrieben zwei Fehler, ohne Punkte einer. Erlaubt sind so viele Fehler
 * wie im Namensteil einer Strasse, gemessen am kuerzeren: bis drei Buchstaben
 * keiner, vier bis sechs einer, ab sieben zwei (ADR 0213).
 *
 * Fuer Stellen ohne Kontaktangabe. Wer daraus eine Zuordnung macht, legt sie
 * dem Vermieter vor: zwei Menschen mit aehnlichem Namen gibt es.
 */
export function aehnlicherName(a: string | null | undefined, b: string | null | undefined): Namensvergleich {
  const a1 = ausgeschrieben(a ?? '');
  const b1 = ausgeschrieben(b ?? '');
  if (a1 === '' || b1 === '') return { gleich: false, fehler: null };
  const a2 = ohnePunkte(a ?? '');
  const b2 = ohnePunkte(b ?? '');
  const fehler = Math.min(abstand(a1, b1), abstand(a2, b2));
  return { gleich: fehler <= erlaubteFehler(Math.min(a2.length, b2.length)), fehler };
}

// --- Kontaktangaben -----------------------------------------------------------

/** E-Mail ohne Leerraum und klein. Ohne @ ist es keine. */
export function emailform(email: string | null | undefined): string {
  const e = (email ?? '').trim().toLowerCase().replace(/^mailto:/, '').replace(/\s+/g, '');
  return e.includes('@') ? e : '';
}

/** IBAN ohne Leerraum und gross. Unter fuenfzehn Zeichen ist es keine. */
export function ibanform(iban: string | null | undefined): string {
  const i = (iban ?? '').replace(/\s+/g, '').toUpperCase();
  return i.length >= 15 ? i : '';
}

/**
 * Telefon als Ziffernfolge, mit der deutschen Vorwahl statt der Laendervorwahl:
 * "0711 123456", "0711-123456", "+49 711 123456" und "+49 (0)711 123456" sind
 * dieselbe Nummer. Unter sechs Ziffern ist es keine. Am 2026-09-29 stand
 * dieselbe Nummer einmal mit Leerzeichen und einmal mit Bindestrich da.
 */
export function telefonform(telefon: string | null | undefined): string {
  let z = (telefon ?? '').replace(/[^\d+]/g, '');
  if (z.startsWith('+')) z = `00${z.slice(1)}`;
  if (z.startsWith('0049')) {
    const rest = z.slice(4);
    z = rest.startsWith('0') ? rest : `0${rest}`;
  }
  z = z.replace(/\D/g, '');
  return z.length >= 6 ? z : '';
}

export type Kontaktart = 'email' | 'iban' | 'telefon';

const KONTAKTE: readonly [Kontaktart, (w: string | null | undefined) => string][] = [
  ['email', emailform], ['iban', ibanform], ['telefon', telefonform],
];

/** Die Kontaktangaben, die beide tragen und in denen sie gleich sind. */
export function gleicheKontakte(a: Person, b: Person): Kontaktart[] {
  return KONTAKTE
    .filter(([art, form]) => form(a[art]) !== '' && form(a[art]) === form(b[art]))
    .map(([art]) => art);
}

/** Die Kontaktangaben, die beide tragen und in denen sie verschieden sind. */
export function widersprechendeKontakte(a: Person, b: Person): Kontaktart[] {
  return KONTAKTE
    .filter(([art, form]) => form(a[art]) !== '' && form(b[art]) !== '' && form(a[art]) !== form(b[art]))
    .map(([art]) => art);
}

/**
 * Der Personenabgleich: dieselbe Person, wenn der Name nach der Umformung
 * gleich ist **und** E-Mail, IBAN oder Telefon uebereinstimmen. Entschieden
 * von Lasse am 2026-09-29, ADR 0223.
 *
 * Ohne Kontaktangabe auf einer Seite ist es nie dieselbe Person. Das ist die
 * sichere Richtung: ein verpasster Abgleich laesst eine Person zweimal
 * dastehen, wie bis heute; ein falscher machte aus zwei Menschen einen.
 */
export function gleichePerson(a: Person, b: Person): boolean {
  return gleicherName(vollerName(a), vollerName(b)) && gleicheKontakte(a, b).length > 0;
}

/** Was an einer vorhandenen Person geschrieben werden kann. */
export type Personenangaben = {
  vorname?: string;
  nachname?: string;
  iban?: string | null;
  email?: string | null;
  telefon?: string | null;
};

/** Eine neue Person, oder eine vorhandene und was an ihr zu schreiben ist. */
export type Personenwahl =
  | { art: 'neu' }
  | {
    art: 'vorhanden';
    id: string;
    /** Was an ihr zu schreiben ist. Null: nichts. */
    setzen: Personenangaben | null;
  };

/** Beim Aendern: die Personen, die schon am Mietverhaeltnis hingen, und welche davon auch an einem anderen haengen. */
export type Aenderung = { bisher: readonly string[]; geteilt: readonly string[] };

const sauber = (w: string | null | undefined) => (w ?? '').trim() || null;

/** Ob Vor- und Nachname Zeichen fuer Zeichen gleich sind, bis auf Leerraum am Rand. */
function gleicheSchreibweise(a: Person, b: Person): boolean {
  return (a.vorname ?? '').trim() === (b.vorname ?? '').trim()
    && (a.nachname ?? '').trim() === (b.nachname ?? '').trim();
}

/**
 * Welche vorhandene Person eine Eingabe meint, und was an ihr zu schreiben
 * ist. Die Entscheidung hinter `planeMieter` in lib/server/stammdaten.ts,
 * rein und damit ohne Datenbank pruefbar.
 *
 * - Nur, wer nach `gleichePerson` dieselbe ist, kommt in Frage.
 * - **Aendert der Vermieter ein gespeichertes Mietverhaeltnis**, gilt seine
 *   Eingabe fuer die Person, die schon daran hing: Name und Kontaktangaben,
 *   auch geleerte -- aber nur, wenn sie an **keinem weiteren**
 *   Mietverhaeltnis haengt. Die Maske speichert alle Einheiten eines Objekts
 *   nacheinander, jede mit dem Stand vom Laden; eine gemeinsame Person
 *   bekaeme sonst die Aenderung der einen Einheit von der naechsten still
 *   zurueckgeschrieben (Durchsicht vom 2026-09-29).
 * - **Sonst wird nie etwas ueberschrieben.** Eine Person, deren gespeicherte
 *   Angabe der Eingabe widerspricht, wird nicht genommen -- ein aelterer
 *   Vertrag, der nach einem neueren kommt, soll die E-Mail von heute nicht
 *   durch die von damals ersetzen. Genommen wird die erste ohne Widerspruch,
 *   und ergaenzt werden nur ihre leeren Angaben. Beim Aendern einer
 *   gemeinsamen Person zaehlt auch ein anders geschriebener Name als
 *   Widerspruch: die Berichtigung gilt dann dem bearbeiteten
 *   Mietverhaeltnis, das eine eigene Person bekommt, statt verloren zu gehen.
 * - Passt keine, entsteht eine neue, wie bis heute.
 */
export function waehlePerson(
  eingabe: Person,
  bestand: readonly (Person & { id: string })[],
  aendern: Aenderung | null = null,
): Personenwahl {
  const kandidaten = bestand.filter((b) => gleichePerson(eingabe, b));
  if (kandidaten.length === 0) return { art: 'neu' };

  if (aendern) {
    const eigene = kandidaten.find((k) => aendern.bisher.includes(k.id) && !aendern.geteilt.includes(k.id));
    if (eigene) {
      const setzen: Personenangaben = {};
      for (const teil of ['vorname', 'nachname'] as const) {
        const neu = (eingabe[teil] ?? '').trim();
        if (neu !== '' && neu !== (eigene[teil] ?? '').trim()) setzen[teil] = neu;
      }
      for (const [art] of KONTAKTE) {
        if (sauber(eigene[art]) !== sauber(eingabe[art])) setzen[art] = sauber(eingabe[art]);
      }
      return { art: 'vorhanden', id: eigene.id, setzen: Object.keys(setzen).length ? setzen : null };
    }
  }

  const passend = kandidaten.find((k) => widersprechendeKontakte(eingabe, k).length === 0
    && (aendern === null || gleicheSchreibweise(eingabe, k)));
  if (!passend) return { art: 'neu' };
  const setzen: Personenangaben = {};
  for (const [art] of KONTAKTE) {
    if (sauber(passend[art]) === null && sauber(eingabe[art]) !== null) setzen[art] = sauber(eingabe[art]);
  }
  return { art: 'vorhanden', id: passend.id, setzen: Object.keys(setzen).length ? setzen : null };
}

// --- Vermieter ----------------------------------------------------------------

/**
 * Woerter in einem Vermieternamen, die keine Person nennen: Bindewoerter,
 * Rechtsformen, Anreden. Verglichen wird in der ausgeschriebenen Form. Titel
 * und Zusaetze ("Dipl.-Ing.", "jun.", "sen.", "(Eigentuemer)") seit der
 * Durchsicht vom 2026-09-29: jeder davon machte den eigenen Vermieter fremd.
 */
const OHNE_NAMEN = new Set([
  'und', 'sowie', 'gbr', 'egbr', 'gmbh', 'mbh', 'kg', 'ohg', 'ag', 'ug', 'ev', 'co', 'cokg',
  'haftungsbeschraenkt', 'gesellschaft', 'buergerlichen', 'rechts', 'des', 'der', 'die', 'das',
  'herr', 'herrn', 'frau', 'hr', 'fr', 'eheleute', 'ehepaar', 'familie', 'fam', 'dr', 'prof',
  'erben', 'erbengemeinschaft', 'vermieter', 'vermieterin', 'geb', 'geborene', 'geborener',
  'dipl', 'ing', 'jun', 'sen', 'eigentuemer', 'eigentuemerin', 'fuer',
]);

/**
 * Ab hier nennt ein Vermietername einen Vertreter und nicht mehr sich selbst:
 * "Y vertreten durch X", "Y c/o X", "Y z. Hd. X", "Y, i. A. X",
 * "Y im Auftrag X". Der Vermieter steht davor.
 *
 * Seit ADR 0389 (Durchsicht von C1) auch "gesetzlich vertreten durch" (ohne
 * dass "gesetzlich" am Vermieter haengen bleibt), "handelnd durch",
 * "bevollmaechtigt", "Bevollmaechtigte(r)", "Verwalter(in)" und
 * "Hausverwaltung" (nur nach Komma, Punkt oder Klammer). Das Wort
 * "Hausverwaltung" bleibt beim Vertreter: es ist Teil seines Namens. Ein solches Wort am Anfang des Feldes trennt nichts ab
 * (`zerlege`): "Hausverwaltung X fuer Y" nennt den Vertreter zuerst.
 */
const VERTRETER = new RegExp(
  '(?:^|[\\s,;(])(?:gesetzlich\\s+vertreten|vertreten|vertr\\.|c/o|z\\.\\s*hd\\.?|zu\\s+h(?:ä|ae)nden'
    + '|i\\.\\s*a\\.?(?=[\\s,;)]|$)'
    + '|handelnd\\s+durch'
    + '|bevollm(?:ä|ae)chtigt(?:e[rn]?)?(?![a-zäöüß])'
    + '|verwalter(?:in)?(?![a-zäöüß])'
    + '|im\\s+auftrag(?!\\s+(?:von|vom|des|der)(?![a-zäöüß])))'
    // Die Hausverwaltung nur als eigene Partei, nach Komma, Punkt oder
    // Klammer: „Muster Hausverwaltung GmbH fuer Y“ ist ein Name.
    + '|[,;.(]\\s*(?=hausverwaltung(?![a-zäöüß]))',
  'gi',
);

/**
 * Davor steht ein Vertreter, danach der Vermieter: "X fuer Y",
 * "X im Auftrag von Y". Genommen wird, was nach dem letzten steht.
 */
const FUER = /(?:^|[\s,;(])(?:f(?:ü|ue)r|im\s+auftrag\s+(?:von|vom|des|der))(?=[\s,;:)]|$)/gi;

/**
 * Der Teil eines Vermieternamens, der den Vermieter nennt: ohne Vertreter,
 * ohne den, der fuer ihn handelt, und ohne eine Anschrift dahinter. Seit der
 * Durchsicht vom 2026-09-29; vorher zaehlte nur "vertreten durch", und
 * "Hausverwaltung ... fuer ...", "... i. A. ..." oder eine Anschrift im Feld
 * machten den eigenen Vermieter fremd.
 */
function vermieterteil(text: string): string {
  return zerlege(text).vermieter;
}

/**
 * Vermieter und Vertreter eines Vermieternamens. Der Vermieter wie in
 * `vermieterteil`; der Vertreter ist, was nach "vertreten durch", "c/o",
 * "z. Hd.", "i. A." oder "im Auftrag" steht, sonst, was vor einem "fuer" oder
 * "im Auftrag von" steht. Beide ohne Anschrift. Seit ADR 0389 (Issue #945)
 * wird der Vertreter nicht mehr nur abgeschnitten, sondern genannt.
 */
function zerlege(text: string): { vermieter: string; vertreter: string } {
  // Der erste Vertreter, vor dem schon ein Name steht.
  const treffer = [...text.matchAll(VERTRETER)].find((t) => woerterIn(text.slice(0, t.index)).length > 0) ?? null;
  const vorne = treffer ? text.slice(0, treffer.index) : text;
  let hinten = treffer ? text.slice(treffer.index + treffer[0].length) : '';
  // "vertreten durch X": das Verbindungswort gehoert zu keinem Namen.
  hinten = hinten.replace(/^[\s,;:.)]*(?:durch|von|vom)(?![a-zäöüß])[\s:]*/i, '');
  let ab = 0;
  let davor = '';
  for (const t of vorne.matchAll(FUER)) {
    // Ein "fuer" mitten in einem Namen ("Gesellschaft fuer Wohnen GmbH") nennt
    // keinen, der fuer einen anderen handelt. Einer ist es nur, wenn davor eine
    // Verwaltung oder eine Gesellschaft mit Rechtsform steht. Zweite Durchsicht
    // vom 2026-09-29.
    if (/^f/i.test(t[0].trim()) && !HANDELNDER.test(vorne.slice(ab, t.index))) continue;
    davor = vorne.slice(0, t.index);
    ab = t.index + t[0].length;
  }
  return { vermieter: ohneAnschrift(vorne.slice(ab)), vertreter: ohneAnschrift(hinten.trim() !== '' ? hinten : davor) };
}

/** Wer vor einem "fuer" steht und fuer einen anderen handeln kann. */
const HANDELNDER = /verwalt|(?:^|[\s,.(])(?:gmbh|mbh|gbr|ag|kg|ohg|ug|e\.\s*v\.?)(?=[\s,.);:]|$)/i;

/**
 * Der Name ohne eine Anschrift dahinter: "X GbR, Musterweg 3, 70000 Stadt"
 * ist "X GbR". Die Anschrift beginnt mit dem ersten Teil (zwischen Kommas,
 * Semikolons oder Zeilen), in dem eine Ziffer steht: der Strasse vor der
 * Hausnummer oder der Postleitzahl. Steht sie ohne Trennzeichen hinter dem
 * Namen, faellt vor der ersten Ziffer auch eine Strasse weg, die als solche zu
 * erkennen ist (`zerlegeStrasse`: eine bekannte Endung, oder ein Vorwort wie
 * in "Am Markt"). Ein "96R" statt "GbR" schneidet so nur sich selbst ab.
 */
function ohneAnschrift(text: string): string {
  const name: string[] = [];
  for (const [i, teil] of text.split(/[,;\n]/).entries()) {
    const ziffer = teil.search(/\d/);
    if (ziffer === -1) {
      name.push(teil);
      continue;
    }
    if (i === 0) name.push(ohneStrasseAmEnde(teil.slice(0, ziffer)));
    break;
  }
  return name.join(',');
}

function ohneStrasseAmEnde(text: string): string {
  const woerter = text.trim().split(/\s+/).filter(Boolean);
  for (let k = 1; k <= Math.min(3, woerter.length); k++) {
    const form = zerlegeStrasse(woerter.slice(-k).join(' '));
    if (form && (form.art === 'zerlegt' || (k > 1 && form.art === 'ganz'))) {
      return woerter.slice(0, -k).join(' ');
    }
  }
  return text;
}

/**
 * Die Namenswoerter eines Vermieternamens, klein und in ihrer Schreibweise.
 * Einzelne Buchstaben (Initialen) und Ziffernreste fallen weg: sie bestaetigen
 * nichts und widersprechen nichts. "96R" statt "GbR" ist am 2026-09-29
 * vorgekommen.
 */
function namenswoerter(text: string | null | undefined): string[] {
  return woerterIn(vermieterteil(text ?? ''));
}

/** Die Namenswoerter eines Textes, ohne ihn vorher als Vermieternamen zu zerlegen. */
function woerterIn(text: string): string[] {
  return text.toLowerCase()
    .split(/[^a-zäöüßéèêëáàâóòôúùûíìîïçñ]+/)
    .filter((w) => ausgeschrieben(w).length >= 2 && !OHNE_NAMEN.has(ausgeschrieben(w)));
}

/** Ob jedes der Woerter unter den anderen vorkommt, bis auf Lesefehler. Leer ist es nie. */
function alleDa(woerter: readonly string[], unter: readonly string[]): boolean {
  return woerter.length > 0 && woerter.every((w) => unter.some((u) => aehnlicherName(w, u).gleich));
}

/** Die Namen im Profil, gegen die ein Vertrag gehalten wird. */
export type Vermieterprofil = {
  anzeigename?: string | null;
  gesellschaft_name?: string | null;
  vorname?: string | null;
  nachname?: string | null;
};

export type Vermietervergleich = {
  passt: boolean;
  /**
   * Die Namenswoerter des Vertrags, die im Profil nicht vorkommen. Auch bei
   * `passt`: neben einer bekannten Partei darf ein weiterer Name stehen.
   */
  fremd: string[];
};

/** Wie sicher das Vermieterfeld gelesen ist, und ab wann es als klar gilt. */
export type Vermieterlesung = {
  /** Die kleinste Wortsicherheit der Fundstelle. Null: keine Aussage. */
  sicherheit: number | null;
  /** `SCHWELLE_KLAR`, vom Server hereingereicht. */
  schwelle: number;
};

/**
 * Ob der Vertrag eine Partei nennt, die das Profil kennt. ADR 0223,
 * Issue #468.
 *
 * Verglichen werden Namenswoerter, bis auf Lesefehler wie bei
 * `aehnlicherName`; Reihenfolge, Bindewort, Rechtsform, Titel, ein Vertreter
 * und eine Anschrift im Feld zaehlen nicht. Der Vertrag passt, wenn
 *
 * - er eine **bekannte Partei** nennt: die Gesellschaft oder den Anzeigenamen
 *   des Profils mit allen seinen Namenswoertern (mindestens zwei; ein einzelnes
 *   ist nur ein Familienname), oder die Person des Profils
 *   mit Vor- und Familienname. Weitere Namen daneben -- ein Ehepartner, ein
 *   Miteigentuemer -- machen ihn nicht fremd. Entschieden von Lasse am
 *   2026-09-29: Eigentuemer, Profilinhaber und Unterzeichner koennen drei
 *   verschiedene sein, und die Gegenprobe darf nicht annehmen, dass der
 *   Nutzer der Vermieter ist.
 * - oder **jedes seiner Namenswoerter** im Profil vorkommt: "Beispiel GbR",
 *   "E. u. M. Beispiel".
 * - oder das Feld **unsicher gelesen** ist (Sicherheit unter der Schwelle) und
 *   der Familienname des Profils darin steht: ein abweichendes Wort macht den
 *   Vermieter nur fremd, wenn es sicher gelesen ist. Am 2026-09-29 stand der
 *   eigene Vermieter mit einem Vornamen da, der drei Lesefehler vom richtigen
 *   entfernt war, bei einer Sicherheit von 0,50. Null heisst keine Aussage und
 *   nicht unsicher.
 *
 * So sind "Anna und Bernd Beispiel GbR", "Bernd & Anna Beispiel", "Anna +
 * Bernd Beispiel" und "Beispiel GbR" dieselbe Gesellschaft, ein frueherer
 * Eigentuemer "Erich Vormann" ist es nicht, und eine geerbte Gesellschaft
 * gleichen Familiennamens, die im Profil nicht steht, bei klarer Lesung auch
 * nicht.
 *
 * Null heisst: nichts zu vergleichen -- kein Vermieter gelesen oder kein Name
 * im Profil.
 */
export function vergleicheVermieter(
  gelesen: string | null | undefined,
  profil: Vermieterprofil | null | undefined,
  lesung: Vermieterlesung | null = null,
): Vermietervergleich | null {
  const vertrag = namenswoerter(gelesen);
  const anzeige = namenswoerter(profil?.anzeigename);
  const gesellschaft = namenswoerter(profil?.gesellschaft_name);
  const vorname = namenswoerter(profil?.vorname);
  const nachname = namenswoerter(profil?.nachname);
  const eigene = [...anzeige, ...gesellschaft, ...vorname, ...nachname];
  if (vertrag.length === 0 || eigene.length === 0) return null;
  const fremd = vertrag.filter((w) => !eigene.some((e) => aehnlicherName(w, e).gleich));

  // Eine Gesellschaft oder ein Anzeigename aus nur einem Namenswort ("Beispiel
  // GbR", "Erbengemeinschaft Beispiel") ist nur ein Familienname und nennt
  // keine Partei: sonst blieben "Kurt Beispiel", ein Voreigentuemer desselben
  // Namens, und "Stadtbau Gesellschaft fuer Wohnen GmbH" neben "Gesellschaft
  // fuer Wohnen GmbH" auch bei klarer Lesung still. Sie passt dann ueber die
  // beiden anderen Wege. Zweite Durchsicht vom 2026-09-29.
  const partei = (woerter: string[]) => woerter.length >= 2 && alleDa(woerter, vertrag);
  const bekanntePartei = partei(gesellschaft) || partei(anzeige)
    || (vorname.length > 0 && nachname.length > 0 && alleDa([...vorname, ...nachname], vertrag));
  const unsicher = lesung !== null && lesung.sicherheit !== null && lesung.sicherheit < lesung.schwelle;
  const passt = bekanntePartei || fremd.length === 0 || (unsicher && alleDa(nachname, vertrag));
  return { passt, fremd };
}

// --- Vertreter, Mieter im Vermieterfeld, Vordruck (ADR 0389) -----------------

/** Ein Name ohne Satzzeichen und Leerraum am Rand. */
function aufgeraeumt(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/^[\s,;:.\-–(]+|[\s,;:\-–(]+$/g, '').trim();
}

/** Der Vermieter und, wo einer genannt ist, sein Vertreter. */
export type VermieterUndVertreter = {
  /** Der Vermieter: ohne Vertreter und ohne Anschrift. Leer, wenn nichts dasteht. */
  vermieter: string;
  /** Wer fuer ihn handelt, oder null. */
  vertreter: string | null;
};

/**
 * Zerlegt einen gelesenen Vermieternamen in den Vermieter und seinen
 * Vertreter. ADR 0389, Issue #945.
 *
 * "Erich Vormann, vertreten durch Beispiel Hausverwaltung GmbH" ist der
 * Vermieter "Erich Vormann", vertreten durch "Beispiel Hausverwaltung GmbH";
 * "Beispiel Hausverwaltung GmbH fuer Erich Vormann" ebenso. Bis zum
 * 2026-10-16 fiel der Vertreter still weg (`vermieterteil`), und die
 * Oberflaeche zeigte den ganzen Wortlaut als Vermieter. Rein.
 */
export function vermieterUndVertreter(text: string | null | undefined): VermieterUndVertreter {
  const { vermieter, vertreter } = zerlege((text ?? '').trim());
  const v = aufgeraeumt(vertreter);
  return { vermieter: aufgeraeumt(vermieter), vertreter: woerterIn(v).length > 0 ? v : null };
}

/**
 * Der Schluessel eines Namens fuer die Liste bekannter Namen (ADR 0389): die
 * Namenswoerter ausgeschrieben, sortiert, je einmal. "Anna und Bernd Beispiel
 * GbR" und "Bernd & Anna Beispiel" haben denselben. Ein Vertreter und eine
 * Anschrift zaehlen nicht. Leer, wenn der Name kein Namenswort traegt. Rein.
 */
export function namensschluessel(text: string | null | undefined): string {
  return [...new Set(namenswoerter(text).map(ausgeschrieben))].sort().join(' ');
}

/** Wo ein Vermieterfeld mehrere Parteien aufzaehlt. */
const PARTEIEN = /\s*(?:[,;&+]|\bund\b|\bsowie\b|\bu\.)\s*/i;

/**
 * Der Vermietername ohne eine Partei, die ein Mieter desselben Vertrags ist.
 * ADR 0389, Issue #945: am 2026-10-08 hat das Lesen die Mieterin in den
 * Vermieter gezogen ("[Vermieterin], vertreten durch [Bevollmaechtigter] und
 * [Mieterin]"). Den Vertreter schneidet schon `vermieterUndVertreter` ab; hier
 * faellt eine Partei weg, die einen Mieter mit Vor- und Familienname nennt
 * und nichts sonst. Ein Vermieter, der nur den Familiennamen mit einem
 * Mieter teilt, bleibt stehen. Ohne Treffer unveraendert. Rein.
 */
export function ohneMieter(
  vermieter: string,
  mieter: readonly Pick<Person, 'vorname' | 'nachname'>[],
): string {
  const namen = mieter.map((m) => woerterIn(vollerName(m))).filter((w) => w.length >= 2);
  if (namen.length === 0) return vermieter;
  const teile = vermieter.split(PARTEIEN).filter((t) => woerterIn(t).length > 0);
  const bleiben = teile.filter((t) => {
    const w = woerterIn(t);
    return !namen.some((m) => alleDa(m, w) && alleDa(w, m));
  });
  return bleiben.length === teile.length ? vermieter : aufgeraeumt(bleiben.join(' und '));
}

/**
 * Was eine Zeile als Aufdruck des Vordrucks kennzeichnet: der Verlag, ein
 * Recht am Text, eine Bestell- oder Seriennummer, eine Adresse im Netz. Nur
 * ganze Woerter; „Version“ und „Ausgabe“ allein kennzeichnen nichts, sie
 * stehen auch im Namen eines Vermieters oder neben ihm („Mueller Immobilien
 * GmbH · Ausgabe 2024“). Im Zweifel kein Vordruck (Durchsicht von C1, Befund
 * 9). Die Randaufdrucke kennt auch lib/beleg/gruppierung.ts (`RANDAUFDRUCK`).
 */
const VORDRUCKZEILE = new RegExp(
  '(?<![a-zäöüß])(?:verlag(?:s|es)?|copyright|nachdruck|vordruck(?:s|e)?|formular(?:e|s)?'
    + '|bestell-?(?:nummer|nr\\.?)|serien-?(?:nummer|nr\\.?))(?![a-zäöüß])|©|\\(c\\)|www\\.|https?:\\/\\/',
  'i',
);

/**
 * Ob ein gelesener Vermieter nur im Aufdruck des Vordrucks steht, etwa in der
 * Fusszeile "Mietvertrag des Verlags X GmbH, Version 07/2009". ADR 0389,
 * Issue #910, Notiz 6: zwei Seitenbilder ohne Vermieter im Text, und das
 * Lesen setzte den Verlag als Vermieter. Die Verankerung fand den Namen, weil
 * er wirklich dasteht; sie prueft das Vorkommen, nicht die Rolle.
 *
 * Wahr nur, wenn der Name in mindestens einer Zeile steht und jede dieser
 * Zeilen ein Aufdruck ist. Eine Zeile mit dem Wort "Vermieter" ist nie einer.
 * Ohne Seitentext: falsch, keine Aussage. Rein.
 */
export function stehtNurImVordruck(gelesen: string | null | undefined, seiten: readonly string[]): boolean {
  const woerter = namenswoerter(gelesen);
  if (woerter.length === 0) return false;
  const zeilen = seiten.flatMap((s) => s.split('\n'))
    .map((z) => z.replace(/[|*#_`~>]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((z) => z !== '');
  const mitName = zeilen.filter((z) => alleDa(woerter, woerterIn(z)));
  // Gesucht wird das Kennzeichen neben dem Namen, nicht in ihm: ein Verlag
  // heisst oft selbst „… Formulare“ oder „… Verlag“.
  const ohneNamen = (z: string) => z.split(/\s+/)
    .filter((t) => !woerterIn(t).some((w) => woerter.some((n) => aehnlicherName(w, n).gleich))).join(' ');
  return mitName.length > 0 && mitName.every((z) => VORDRUCKZEILE.test(ohneNamen(z)) && !/vermieter/i.test(z));
}
