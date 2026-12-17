// Anschriften lesen und vergleichen, an einer Stelle fuer die ganze
// Anwendung. ADR 0228.
//
// **Warum an einer Stelle.** Bis zum 2026-09-30 verglich jede Stelle, die eine
// Anschrift gegen die Objekte des Vermieters hielt, nach eigener Regel: der
// Vertrag nach ADR 0213 und 0223, das Mieterhoehungsschreiben nach ADR 0226,
// die Rechnung nach ADR 0065, die Warnung beim Anlegen nach ADR 0147. Die
// Durchsicht des Archivs (Einreichung 5, #495) hat gezeigt, wohin das fuehrt:
// eine um ein Zeichen verlesene Hausnummer haette eine Mieterhoehung, die die
// heutige Miete bestimmt, still ins Archiv gelegt, weil dort eine weitere
// Regel entstand. Festgelegt von Lasse am 2026-09-30: die Regel zum Lesen und
// zur Fehlertoleranz aus ADR 0213 und 0223 gilt ueberall.
//
// **Die Regel.**
// - Strasse und Hausnummer entscheiden. Die Strasse darf Lesefehler haben
//   (Staffel nach Laenge, lib/lesefehler.ts), die Hausnummer nicht.
// - Postleitzahl und Ort bestaetigen nur, und trennen nur zwei Haeuser mit
//   gleicher Strasse und Hausnummer, nie verschiedene Strassen. Weicht eines
//   ab, passt die Anschrift trotzdem, mit der Abweichung und einem Satz;
//   weichen beide ab, ist es ein anderer Ort.
// - Drei Stufen: `passt`, so streng wie beim Vertrag; `fremd`, nur bei klar
//   anderer Strasse; dazwischen `unklar`, eine Aufgabe fuer den Vermieter.
//
// **Die Punkte eines Umlauts zaehlen nicht** (ADR 0364). Neben der Grundform
// (ae, oe, ue fuer ä, ö, ü) gibt es eine zweite Vergleichsform, in der jeder
// Umlaut und seine ausgeschriebene Form zum Grundbuchstaben wird
// (`ohneUmlautpunkte`). Sind zwei Formen darin gleich, gelten sie als
// buchstabengleich, mit und ohne Endung, und die Staffel der Lesefehler misst
// erst danach. `buchstabengleich` am Ergebnis bleibt "Zeichen fuer Zeichen
// gleich": an ihm haengt `ungefaehr`, und das wird bei jeder Abweichung vom
// Buchstaben gesetzt wie bisher (ADR 0364, Punkt 4).
//
// **Die Sperre aus ADR 0147 und die Unterscheidungsnummer aus ADR 0177**
// folgen noch dem buchstabengleichen Schluessel (`anschriftsschluessel`, ganz
// unten), bis die Oberflaeche die Warnung vom Server holt. Die Stelle
// `anschrift_nr` zaehlt seit ADR 0416 nach `vereinheitlichteAnschrift`, und
// danach haelt die Datenbank sie eindeutig.
//
// Rein: keine Datenbank, keine Uhr, kein Modell (Regel 3). Die Tabellen der
// Endungen stehen in docs/fachwissen/anschrift.md.

import { abstand, erlaubteFehler, grundform } from './lesefehler.ts';
import type { Abweichung, Anschriftsmerkmal, Erkennung } from './vertrag.ts';

// --- Die zweite Vergleichsform, ADR 0364 ------------------------------------

/**
 * Die zweite Vergleichsform: aus einer Grundform (`grundform`, ä schon als ae)
 * wird jeder Umlaut zum Grundbuchstaben, ae zu a, oe zu o, ue zu u.
 * "loewenwiesen" und "lowenwiesen" sind darin beide "lowenwiesen".
 *
 * Gilt fuer beide Seiten gleich: ein Name, in dem "ue" kein Umlaut ist
 * ("Feuerweg"), wird auf beiden Seiten gleich verkuerzt und bleibt gleich.
 */
export function ohneUmlautpunkte(grundform: string): string {
  return grundform.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
}

// --- Strasse ----------------------------------------------------------------

/**
 * Die haeufigen Endungen. Nur auf sie wird eine unbekannte, also falsch
 * gelesene Endung zurueckgefuehrt. docs/fachwissen/anschrift.md, 1.2.
 */
export const HAEUFIGE_ENDUNGEN: readonly string[] = [
  'strasse', 'weg', 'gasse', 'platz', 'allee', 'ring', 'damm', 'ufer', 'chaussee',
  'pfad', 'steig', 'steg', 'stieg', 'markt', 'hof', 'berg', 'graben', 'kamp',
  'twiete', 'wall', 'promenade', 'bruecke', 'gang', 'winkel',
];

/**
 * Die weiteren bekannten Endungen. Sie gelten als richtig gelesen, sind aber
 * kein Ziel einer Rueckfuehrung: viele davon sind oft Namensteil.
 */
export const WEITERE_ENDUNGEN: readonly string[] = [
  'stiege', 'feld', 'garten', 'heide', 'hain', 'hang', 'hoehe', 'kai', 'quai',
  'koppel', 'leite', 'park', 'redder', 'reihe', 'siedlung', 'stich', 'strang',
  'terrasse', 'tor', 'trift', 'weide', 'wiese', 'zeile', 'anger', 'aue', 'bogen',
  'busch', 'eck', 'ecke', 'esplanade', 'grund', 'halde', 'horst', 'kehre', 'kreuz',
  'moor', 'rain', 'rampe', 'ried', 'schanze', 'schlag', 'tal', 'wende', 'blick',
  'deich', 'siel', 'fleet', 'loh', 'lohe', 'holz', 'boulevard', 'passage',
  'treppe', 'weiher',
];

const HAEUFIG = new Set(HAEUFIGE_ENDUNGEN);
const BEKANNT = [...HAEUFIGE_ENDUNGEN, ...WEITERE_ENDUNGEN]
  // Die laengste zuerst: "Huehnerstiege" endet auf "stiege", nicht auf "stieg".
  .sort((a, b) => b.length - a.length);
const BEKANNT_MENGE = new Set(BEKANNT);

/** Vorwoerter, hinter denen keine Endung abgetrennt wird: "Am Markt". */
const VORWOERTER = new Set([
  'am', 'an', 'auf', 'aufm', 'bei', 'beim', 'hinter', 'hinterm', 'im', 'in',
  'unter', 'ueber', 'vor', 'vorm', 'zu', 'zum', 'zur',
]);

/** Ein Strassenname, zerlegt. */
export type Strassenform =
  /** Namensteil und bekannte Endung: "brakoni" und "strasse". */
  | { art: 'zerlegt'; ganz: string; name: string; endung: string }
  /** Keine abtrennbare Endung: "Am Markt", "Strasse des 17. Juni", "P 7". */
  | { art: 'ganz'; ganz: string }
  /** Keine bekannte Endung am Ende: "Bruehl" -- oder eine falsch gelesene. */
  | { art: 'ohne'; ganz: string };

/**
 * Zerlegt einen Strassennamen in Namensteil und Endung.
 *
 * "Brakonistraße", "Brakoni Straße", "Brakoni-Straße" und "Brakonistr." sind
 * danach alle `brakoni` und `strasse`. Abgetrennt wird genau eine Endung, nur
 * am Ende, die laengste passende zuerst. Ein Name, der zufaellig auf eine
 * Endung ausgeht ("Scharnhorst"), wird auf beiden Seiten gleich zerlegt und
 * ist damit harmlos.
 *
 * Null heisst: nichts da.
 */
export function zerlegeStrasse(roh: string | null | undefined): Strassenform | null {
  if (!roh) return null;
  let s = grundform(roh.trim());
  // Die drei Abkuerzungen, die in Vertraegen vorkommen. "St." ist absichtlich
  // nicht dabei: das ist "Sankt". "Pl." nur mit Punkt, "Plz." nie.
  s = s.replace(/str\.?\s*$/, 'strasse').replace(/pl\.\s*$/, 'platz').replace(/prom\.\s*$/, 'promenade');
  // Vorn nur, wenn "des" oder "der" folgt: "Str. des 17. Juni", "Pl. der
  // Republik". Sonst waere "Str" am Anfang ein Namensteil.
  s = s.replace(/^str(?:\.\s*|\s+)(?=(?:des|der)\b)/, 'strasse ').replace(/^pl\.\s*(?=(?:des|der)\b)/, 'platz ');

  const woerter = s.split(/[^a-z0-9]+/).filter(Boolean);
  if (woerter.length === 0) return null;
  const ganz = woerter.join('');

  // Eine Zahl im Namen ist nie ein Lesefehlerkandidat: "Strasse 12", "P 7".
  if (/\d/.test(ganz)) return { art: 'ganz', ganz };
  // "Am Markt", "Unter den Linden": der Namensteil waere "am".
  if (woerter.length > 1 && VORWOERTER.has(woerter[0])) return { art: 'ganz', ganz };
  // "Platz der Republik": die Endung steht vorn.
  if (woerter.length > 1 && BEKANNT_MENGE.has(woerter[0])) return { art: 'ganz', ganz };

  for (const endung of BEKANNT) {
    if (ganz.length > endung.length && ganz.endsWith(endung)) {
      return { art: 'zerlegt', ganz, name: ganz.slice(0, -endung.length), endung };
    }
  }
  return { art: 'ohne', ganz };
}

/** Was der Vergleich zweier Strassennamen ergeben hat. */
export type Strassenvergleich = {
  gleich: boolean;
  /** Nach der Umformung Zeichen fuer Zeichen gleich. */
  buchstabengleich: boolean;
  /** Lesefehler im Namensteil. Null, wenn die beiden nicht vergleichbar sind. */
  fehler: number | null;
  /** Die Endung, wie sie in `gelesen` stand, wenn sie zurueckgefuehrt wurde. */
  endung_gelesen: string | null;
  /** Die bekannte Endung, auf die zurueckgefuehrt wurde. */
  endung_gesetzt: string | null;
  /**
   * Die beiden unterscheiden sich in den Punkten eines Umlauts, und das hat
   * keinen Lesefehler gekostet (ADR 0364). Nur gesetzt, wo es so ist.
   */
  umlautpunkte?: true;
};

const UNGLEICH: Strassenvergleich = {
  gleich: false, buchstabengleich: false, fehler: null, endung_gelesen: null, endung_gesetzt: null,
};

/**
 * Ob zwei Strassennamen dasselbe meinen. ADR 0213, Punkt 1.
 *
 * - Nach der Umformung Zeichen fuer Zeichen gleich: gleich.
 * - Eine Form ohne abtrennbare Endung ("Am Markt"): nur buchstabengleich.
 * - Zwei bekannte Endungen: sie muessen dieselbe sein. Eine bekannte Endung
 *   gilt als richtig gelesen, "Faehrweg" ist nicht "Faehrsteg".
 * - Eine bekannte und keine: die fehlende Seite wird auf die bekannte
 *   zurueckgefuehrt, wenn diese haeufig ist, hoechstens zwei Fehler entfernt
 *   liegt und keine andere haeufige genauso nah oder naeher liegt.
 * - Danach der Namensteil, mit der Staffel aus `erlaubteFehler`.
 * - Keine Endung auf beiden Seiten: nur buchstabengleich.
 *
 * Buchstabengleich heisst seit ADR 0364 auch: gleich in der zweiten
 * Vergleichsform (`ohneUmlautpunkte`). Dann ist `gleich` wahr, `fehler` null
 * Lesefehler und `umlautpunkte` gesetzt; `buchstabengleich` am Ergebnis bleibt
 * falsch, denn Zeichen fuer Zeichen gleich sind die beiden nicht. Der
 * Namensteil wird ebenso in der zweiten Form gemessen: ein fehlender
 * Umlautpunkt verbraucht keinen der erlaubten Fehler.
 */
export function vergleicheStrassen(
  gelesen: string | null | undefined,
  bestand: string | null | undefined,
): Strassenvergleich {
  const a = zerlegeStrasse(gelesen);
  const b = zerlegeStrasse(bestand);
  if (!a || !b) return UNGLEICH;

  if (a.ganz === b.ganz) {
    return { gleich: true, buchstabengleich: true, fehler: 0, endung_gelesen: null, endung_gesetzt: null };
  }
  if (ohneUmlautpunkte(a.ganz) === ohneUmlautpunkte(b.ganz)) {
    return {
      gleich: true, buchstabengleich: false, fehler: 0, endung_gelesen: null, endung_gesetzt: null, umlautpunkte: true,
    };
  }
  if (a.art === 'ganz' || b.art === 'ganz') return UNGLEICH;
  if (a.art === 'ohne' && b.art === 'ohne') return UNGLEICH;

  if (a.art === 'zerlegt' && b.art === 'zerlegt') {
    if (a.endung !== b.endung) return UNGLEICH;
    return namensteilvergleich(a.name, b.name, null, null);
  }

  // Genau eine Seite hat eine bekannte Endung.
  const bekannt = (a.art === 'zerlegt' ? a : b) as Extract<Strassenform, { art: 'zerlegt' }>;
  const ohne = a.art === 'ohne' ? a : b;
  const rueck = fuehreZurueck(ohne.ganz, bekannt.endung);
  if (!rueck) return UNGLEICH;
  return namensteilvergleich(rueck.name, bekannt.name, rueck.gelesen, bekannt.endung);
}

function namensteilvergleich(
  a: string,
  b: string,
  endungGelesen: string | null,
  endungGesetzt: string | null,
): Strassenvergleich {
  if (a === '' || b === '') return UNGLEICH;
  // Gemessen in der zweiten Vergleichsform (ADR 0364): der fehlende Punkt
  // eines Umlauts kostet keinen Lesefehler, die Staffel zaehlt, was bleibt.
  const x = ohneUmlautpunkte(a);
  const y = ohneUmlautpunkte(b);
  const fehler = abstand(x, y);
  return {
    gleich: fehler <= erlaubteFehler(Math.min(x.length, y.length)),
    buchstabengleich: false,
    fehler,
    endung_gelesen: endungGelesen,
    endung_gesetzt: endungGesetzt,
    ...(fehler < abstand(a, b) ? { umlautpunkte: true as const } : {}),
  };
}

/**
 * Sucht am Ende von `ganz` eine falsch gelesene Fassung von `endung`.
 *
 * Nur fuer haeufige Endungen, nur bis zwei Fehler, und nur, wenn keine andere
 * haeufige Endung genauso nah oder naeher liegt: "genau eine am naechsten".
 * Probiert werden Endstuecke, die hoechstens zwei Buchstaben kuerzer oder
 * laenger sind als die Endung.
 */
function fuehreZurueck(
  ganz: string,
  endung: string,
): { name: string; gelesen: string } | null {
  if (!HAEUFIG.has(endung)) return null;

  let bestes: { name: string; gelesen: string; fehler: number; umweg: number } | null = null;
  for (let k = Math.max(1, endung.length - 2); k <= endung.length + 2; k++) {
    if (k >= ganz.length) break;
    const stueck = ganz.slice(-k);
    const fehler = abstand(stueck, endung);
    if (fehler > 2) continue;
    const naeher = HAEUFIGE_ENDUNGEN.some((f) => f !== endung && abstand(stueck, f) <= fehler);
    if (naeher) continue;
    const umweg = Math.abs(k - endung.length);
    if (!bestes || fehler < bestes.fehler || (fehler === bestes.fehler && umweg < bestes.umweg)) {
      bestes = { name: ganz.slice(0, -k), gelesen: stueck, fehler, umweg };
    }
  }
  return bestes ? { name: bestes.name, gelesen: bestes.gelesen } : null;
}

// --- Hausnummer -------------------------------------------------------------

/** Die Striche, die in Hausnummern stehen: Bindestrich, Halbgeviert, Geviert, Minus. */
const STRICHE = /[‐‑‒–—−]/g;

/**
 * Hausnummer: ohne Leerzeichen, ohne Gross und Klein, jeder Strich als
 * Bindestrich. "14 a" ist "14a", "14–16" ist "14-16". 14 ist nicht 14a und
 * nicht 41, und ein Bereich "12-14" ist nicht "12" (ADR 0228, Offene Punkte).
 */
export function hausnummerform(nummer: string | null | undefined): string {
  return (nummer ?? '').toLowerCase().replace(STRICHE, '-').replace(/\s+/g, '');
}

// --- Ort ----------------------------------------------------------------------

/**
 * Was der Vergleich zweier Ortsnamen ergeben hat. `umlautpunkte` wie beim
 * Strassenvergleich: nur gesetzt, wo die Punkte eines Umlauts keinen
 * Lesefehler gekostet haben (ADR 0364).
 */
export type Ortsvergleich = { gleich: boolean; buchstabengleich: boolean; fehler: number | null; umlautpunkte?: true };

/**
 * Ob zwei Ortsnamen dasselbe meinen. Dieselbe Staffel wie beim Namensteil der
 * Strasse: bis drei Buchstaben kein Lesefehler, vier bis sechs einer, ab
 * sieben zwei, gemessen am kuerzeren. Verglichen wird nach der Umformung
 * (klein, Umlaute ausgeschrieben, ohne Leerzeichen und Bindestriche).
 * Entschieden von Lasse am 2026-09-28. Seit ADR 0364 in der zweiten
 * Vergleichsform: die Punkte eines Umlauts kosten keinen Lesefehler.
 */
export function vergleicheOrte(
  gelesen: string | null | undefined,
  bestand: string | null | undefined,
): Ortsvergleich {
  const a = grundform(gelesen ?? '').replace(/[^a-z0-9]+/g, '');
  const b = grundform(bestand ?? '').replace(/[^a-z0-9]+/g, '');
  if (a === '' || b === '') return { gleich: false, buchstabengleich: false, fehler: null };
  if (a === b) return { gleich: true, buchstabengleich: true, fehler: 0 };
  const x = ohneUmlautpunkte(a);
  const y = ohneUmlautpunkte(b);
  const fehler = abstand(x, y);
  return {
    gleich: fehler <= erlaubteFehler(Math.min(x.length, y.length)),
    buchstabengleich: false,
    fehler,
    ...(fehler < abstand(a, b) ? { umlautpunkte: true as const } : {}),
  };
}

// --- Postleitzahl und Ort -----------------------------------------------------

/** Ein Merkmal auf beiden Seiten: gleich, verschieden, oder auf einer Seite leer. */
export type Merkmal = 'passt' | 'abweichend' | 'fehlt';

/**
 * Wie Postleitzahl und Ort zusammen ausgehen. ADR 0228, Festlegung 3.
 *
 * - `bestaetigt`: mindestens eines verglichen und passend, keines abweichend.
 * - `abweichend`: genau eines weicht ab, das andere passt oder fehlt. Der Ort
 *   mit Stadtteil aus ADR 0223 ist ein Fall davon.
 * - `anderer_ort`: beide verglichen, beide abweichend.
 * - `nicht_gelesen`: keines zu vergleichen.
 */
export type PlzOrtstufe = 'bestaetigt' | 'abweichend' | 'anderer_ort' | 'nicht_gelesen';

export type PlzOrtvergleich = {
  stufe: PlzOrtstufe;
  /** Genau, nach dem Abschneiden von Leerraum am Rand. */
  plz: Merkmal;
  /** Nach der Staffel, `vergleicheOrte`. */
  ort: Merkmal;
  /** Der Ortsvergleich, wenn beide Seiten einen Ort tragen. */
  ortsvergleich: Ortsvergleich | null;
  /**
   * Der Ort passt nur als dieselbe Stadt mit oder ohne Stadtteil
   * (`dieselbeStadt`), bei gleicher oder fehlender Postleitzahl. ADR 0390.
   * Sonst fehlend.
   */
  stadtteil?: true;
};

/**
 * Postleitzahl und Ort einer gelesenen Anschrift gegen die eines Objekts.
 *
 * Verglichen wird nur, was beide Seiten tragen: eine Postleitzahl, die am
 * Objekt nicht eingetragen ist, bestaetigt nichts und widerspricht nichts.
 */
export function vergleichePlzOrt(
  gelesen: Pick<Hausanschrift, 'plz' | 'ort'>,
  haus: Pick<Hausanschrift, 'plz' | 'ort'>,
): PlzOrtvergleich {
  const plzG = (gelesen.plz ?? '').trim();
  const plzH = (haus.plz ?? '').trim();
  const plz: Merkmal = plzG === '' || plzH === '' ? 'fehlt' : plzG === plzH ? 'passt' : 'abweichend';

  const ov = (gelesen.ort ?? '').trim() === '' || (haus.ort ?? '').trim() === ''
    ? null : vergleicheOrte(gelesen.ort, haus.ort);
  const ortsvergleich = ov !== null && ov.fehler !== null ? ov : null;
  // Dieselbe Stadt mit oder ohne Stadtteil ist bei gleicher oder fehlender
  // Postleitzahl kein abweichender Ort, an jeder Stelle (ADR 0390, Issue #911,
  // Notiz 41): 16 von 20 Abrechnungen nannten nur die Stadt, das Objekt trug
  // Stadt und Stadtteil, und die Pruefseite zeigte jedes Mal einen Hinweis,
  // der keine Entscheidung verlangte. Bis zum 2026-10-16 galt das nur ohne
  // Pruefseite (`hausOhnePruefseite`, ADR 0294, Zusatz vom 2026-10-06).
  // Weicht die Postleitzahl ab, bleibt der Ort, wie er ist: dann ist es
  // vielleicht ein anderer Ort. Der Stadtteil zaehlt als "nicht abweichend",
  // nicht als "bestaetigt" (Lasse, 2026-10-16): er steht wie ein Ort, der
  // nicht zu vergleichen war, und `stadtteil` sagt, warum.
  const stadtteil = ortsvergleich !== null && !ortsvergleich.gleich && plz !== 'abweichend'
    && dieselbeStadt(gelesen.ort, haus.ort);
  const ort: Merkmal = ortsvergleich === null || stadtteil ? 'fehlt' : ortsvergleich.gleich ? 'passt' : 'abweichend';

  const abweichend = Number(plz === 'abweichend') + Number(ort === 'abweichend');
  const passend = Number(plz === 'passt') + Number(ort === 'passt');
  const stufe: PlzOrtstufe = abweichend === 2 ? 'anderer_ort'
    : abweichend === 1 ? 'abweichend'
      : passend > 0 ? 'bestaetigt' : 'nicht_gelesen';
  return stadtteil ? { stufe, plz, ort, ortsvergleich, stadtteil: true } : { stufe, plz, ort, ortsvergleich };
}

// --- Die drei Stufen ------------------------------------------------------------

/** Eine Anschrift, wie sie gelesen ist oder am Objekt steht. */
export type Hausanschrift = {
  strasse: string | null;
  hausnummer: string | null;
  plz?: string | null;
  ort?: string | null;
};

/** Die Anschrift, die ein Dokument nennt. */
export type GeleseneAnschrift = Hausanschrift;

/** Ein Objekt im Bestand, so viel wie der Vergleich braucht. */
export type Hauskandidat = Hausanschrift & { id: string };

/** passt, unklar oder fremd. ADR 0228, Festlegung 2. */
export type Anschriftsstufe = 'passt' | 'unklar' | 'fremd';

export type Anschriftsvergleich = {
  stufe: Anschriftsstufe;
  /**
   * **Nur innen: die Rangfolge und die Warnung beim Anlegen.** Nicht in allen
   * Merkmalen Zeichen fuer Zeichen gleich: die Strasse nur bis auf Lesefehler,
   * Postleitzahl oder Ort weichen ab, oder der Ort, der ohne Postleitzahl
   * bestaetigt, nur bis auf Lesefehler.
   *
   * Nicht zu verwechseln mit `Hausvorschlag.ungefaehr`, das an die Oberflaeche
   * geht und nur die Strasse meint (ADR 0228, Befund 4 der Durchsicht).
   */
  ungefaehr: boolean;
  strasse: Strassenvergleich;
  hausnummer_gleich: boolean;
  plz_ort: PlzOrtvergleich;
  /** Der Satz an den Vermieter: woran erkannt, oder was abweicht. */
  satz: string;
};

/** Fuer den Satz: wer die Anschrift nennt. */
export type Vergleichsoptionen = {
  /** "Der Vertrag", "Das Schreiben", "Die neue Anschrift". Ohne Angabe "Das Dokument". */
  wer?: string;
};

/**
 * Eine gelesene Anschrift gegen ein Objekt. ADR 0228.
 *
 * - **passt**: die Strasse ist gleich nach ADR 0213, die Hausnummer genau
 *   gleich, und Postleitzahl und Ort sind nicht beide abweichend. Ohne
 *   Postleitzahl und Ort passt es ebenso: Strasse und Hausnummer entscheiden
 *   (Folge aus Festlegung 3; bis zum 2026-09-30 gab es beim Vertrag dann
 *   keinen Vorschlag).
 * - **fremd**: der Strassenname liegt auch mit doppelt so vielen Lesefehlern
 *   bei keiner Gegenueberstellung nah (`strasseFremd`). Hausnummer, Endung,
 *   Postleitzahl und Ort zaehlen dafuer nicht. Im Zweifel nicht fremd.
 * - **unklar**: alles dazwischen, eine Aufgabe fuer den Vermieter.
 */
export function vergleicheAnschrift(
  gelesen: GeleseneAnschrift,
  haus: Hausanschrift,
  optionen: Vergleichsoptionen = {},
): Anschriftsvergleich {
  const strasse = vergleicheStrassen(gelesen.strasse, haus.strasse);
  const nummer = hausnummerform(gelesen.hausnummer);
  const hausnummerGleich = nummer !== '' && nummer === hausnummerform(haus.hausnummer);
  const plzOrt = vergleichePlzOrt(gelesen, haus);

  const passt = strasse.gleich && hausnummerGleich && plzOrt.stufe !== 'anderer_ort';
  const stufe: Anschriftsstufe = passt ? 'passt' : strasseFremd(gelesen.strasse, haus.strasse) ? 'fremd' : 'unklar';
  const ungefaehr = !strasse.buchstabengleich
    || plzOrt.stufe === 'abweichend' || plzOrt.stufe === 'anderer_ort'
    || (plzOrt.plz === 'fehlt' && plzOrt.ort === 'passt' && plzOrt.ortsvergleich?.buchstabengleich !== true)
    // Der Stadtteil ist nicht Zeichen fuer Zeichen derselbe Ort (ADR 0390).
    || plzOrt.stadtteil === true;

  const teile = { strasse, hausnummerGleich, plzOrt, stufe };
  return {
    stufe,
    ungefaehr,
    strasse,
    hausnummer_gleich: hausnummerGleich,
    plz_ort: plzOrt,
    satz: satzZu(teile, gelesen, haus, optionen.wer ?? 'Das Dokument'),
  };
}

/**
 * Ob ein Strassenname klar ein anderer ist. ADR 0228, Festlegung 2.
 *
 * Gegenuebergestellt werden die Formen beider Namen (`namensformen`): der
 * Namensteil ohne Endung, und wo keine Endung abtrennbar ist die ganze Form
 * und die Namensteile, die nach dem Abschneiden einer falsch gelesenen
 * haeufigen Endung bleiben. Fremd ist der Name erst, wenn keine Paarung
 * innerhalb der doppelten Staffel liegt.
 *
 * **Die doppelte Staffel ist mindestens zwei Lesefehler.** Die Staffel erlaubt
 * bis drei Buchstaben keinen, doppelt ist das noch immer keiner, und "ost" und
 * "west" liegen zwei auseinander: "Oststraße" neben "Weststraße" waere sonst
 * fremd. Gesetzt am 2026-09-30, nicht von Lasse entschieden (ADR 0228).
 *
 * Ohne lesbare Strasse auf einer Seite ist nichts fremd.
 */
function strasseFremd(gelesen: string | null | undefined, bestand: string | null | undefined): boolean {
  const a = namensformen(gelesen);
  const b = namensformen(bestand);
  if (a === null || b === null) return false;
  // In der zweiten Vergleichsform (ADR 0364): ein fehlender Umlautpunkt macht
  // keinen Namen fremder.
  const u = a.map(ohneUmlautpunkte);
  const v = b.map(ohneUmlautpunkte);
  return !u.some((x) => v.some((y) => abstand(x, y) <= Math.max(2, 2 * erlaubteFehler(Math.min(x.length, y.length)))));
}

/** Ziffern, die die Texterkennung fuer Buchstaben liest: "L1ndenstraße", "5chulstraße", "R0senweg". */
const ZIFFER_ALS_BUCHSTABE: Record<string, string> = { '0': 'o', '1': 'l', '2': 'z', '5': 's', '6': 'g', '8': 'b' };

/**
 * Die Formen eines Strassennamens fuer die Frage, ob er fremd ist. Null heisst:
 * keine lesbare Strasse.
 *
 * Im Zweifel nicht fremd: zaehlt ein Name auch nur in einer dieser Formen,
 * ist er nah. Beachtet werden
 * - eine Hausnummer im Feld, hinter dem Namen ("Lindenstraße 14", "Strasse des
 *   17. Juni") oder davor ("14 Lindenstraße"): der Teil ohne sie;
 * - eine Ziffer statt eines Buchstabens ("L1ndenstraße"): der Name mit den
 *   Buchstaben, die die Texterkennung so verwechselt;
 * - Zusaetze im Feld, auf beiden Seiten ("Lindenstraße (Vorderhaus)",
 *   "Lindenstraße Hinterhaus", "Lindenstraße, Musterstadt", "Lindenstraße/
 *   Gartenweg"): das erste Wort und die ersten beiden Woerter.
 *
 * **Unlesbar** ist ein Feld, aus dem nichts von einem Namen bleibt: eine blosse
 * Endung ("Str.", "Weg") oder weniger als fuenf Buchstaben insgesamt ("14",
 * "Li"). Dann ist nichts fremd -- ein Bruchstueck passt zu allem und zu nichts.
 * Fuenf ist gesetzt, nicht gemessen (ADR 0228, Offene Punkte).
 */
function namensformen(roh: string | null | undefined): string[] | null {
  const text = (roh ?? '').trim();
  const teile = [text];
  const ziffer = text.search(/\d/);
  if (ziffer > 0) teile.push(text.slice(0, ziffer));
  if (ziffer === 0) teile.push(text.replace(/^\d+[a-z]?[\s.,-]*/i, ''));
  teile.push(text.replace(/[012568]/g, (z) => ZIFFER_ALS_BUCHSTABE[z]));
  const woerter = text.split(/[\s,;/()]+/).filter(Boolean);
  if (woerter.length > 1) {
    teile.push(woerter[0]);
    teile.push(woerter.slice(0, 2).join(' '));
  }
  const formen = new Set<string>();
  let lesbar = false;
  for (const teil of teile) {
    const f = zerlegeStrasse(teil);
    if (!f) continue;
    if (f.art === 'ohne' && BEKANNT_MENGE.has(f.ganz)) continue;
    if (f.ganz.replace(/\d/g, '').length >= 5) lesbar = true;
    if (f.art === 'zerlegt') {
      formen.add(f.name);
      continue;
    }
    formen.add(f.ganz);
    if (f.art === 'ohne') for (const n of moeglicheNamensteile(f.ganz)) formen.add(n);
  }
  return lesbar && formen.size > 0 ? [...formen] : null;
}

/**
 * Was vor einer falsch gelesenen haeufigen Endung stehen kann: jedes Endstueck,
 * das hoechstens zwei Lesefehler von einer haeufigen Endung entfernt ist, ohne
 * die Bedingung "genau eine am naechsten" aus `fuehreZurueck` -- fuer "fremd"
 * zaehlt jede Deutung, im Zweifel nicht fremd. Mindestens drei Buchstaben
 * bleiben stehen, sonst passte ein Rest zu allem.
 */
function moeglicheNamensteile(ganz: string): string[] {
  const raus: string[] = [];
  for (const endung of HAEUFIGE_ENDUNGEN) {
    for (let k = Math.max(1, endung.length - 2); k <= endung.length + 2; k++) {
      if (ganz.length - k < 3) break;
      if (abstand(ganz.slice(-k), endung) <= 2) raus.push(ganz.slice(0, -k));
    }
  }
  return raus;
}

// --- Die Saetze -------------------------------------------------------------------

const ZAHLWORT = ['keinen', 'einen', 'zwei'];

/** Die Endungen, deren Grundform sich anders schreibt als im Satz. */
const ANZEIGE: Record<string, string> = { strasse: 'straße', bruecke: 'brücke' };

function buchstaben(fehler: number): string {
  return `bis auf ${ZAHLWORT[fehler] ?? fehler} Buchstaben gleich`;
}

function strassenteil(v: Strassenvergleich): string {
  const teile: string[] = [
    v.fehler ? `Straße ${buchstaben(v.fehler)}`
      : v.umlautpunkte ? 'Straße bis auf die Punkte eines Umlauts gleich' : 'Straße gleich',
  ];
  if (v.endung_gelesen && v.endung_gesetzt) {
    const gesetzt = ANZEIGE[v.endung_gesetzt] ?? v.endung_gesetzt;
    teile.push(`die Endung „${v.endung_gelesen}“ als „${gesetzt}“ gelesen`);
  }
  return teile.join(', ');
}

const leer = (w: string | null | undefined) => (w ?? '').trim() === '';
const wert = (w: string | null | undefined) => (w ?? '').trim();

type Satzteile = {
  strasse: Strassenvergleich;
  hausnummerGleich: boolean;
  plzOrt: PlzOrtvergleich;
  stufe: Anschriftsstufe;
};

/**
 * Der Satz an den Vermieter. Bei `passt`, woran erkannt und was abweicht; die
 * Saetze aus ADR 0213 und 0223 bleiben dabei wortgleich. Sonst, was nicht
 * passt.
 */
function satzZu(t: Satzteile, gelesen: GeleseneAnschrift, haus: Hausanschrift, wer: string): string {
  if (t.stufe !== 'passt') return abweichungssatz(t, gelesen, haus, wer);

  const sb = t.strasse.buchstabengleich;
  const st = strassenteil(t.strasse);
  const { plz, ort, ortsvergleich } = t.plzOrt;
  const plzFehlt = leer(gelesen.plz) ? 'eine Postleitzahl war nicht gelesen' : 'am Objekt ist keine Postleitzahl eingetragen';
  const ortFehlt = leer(gelesen.ort) ? 'ein Ort war nicht gelesen' : 'am Objekt ist kein Ort eingetragen';
  const ortAbweichung = `${wer} nennt den Ort „${wert(gelesen.ort)}“, das Objekt liegt in „${wert(haus.ort)}“.`;
  const plzAbweichung = `${wer} nennt die Postleitzahl „${wert(gelesen.plz)}“, am Objekt steht „${wert(haus.plz)}“.`;

  if (plz === 'passt') {
    const erster = sb ? 'Straße, Hausnummer und Postleitzahl stimmen überein.' : `${st}. Hausnummer und Postleitzahl stimmen überein.`;
    return ort === 'abweichend' ? `${erster} ${ortAbweichung}` : erster;
  }

  // Dieselbe Stadt mit oder ohne Stadtteil, ohne Postleitzahl (ADR 0390):
  // kein Hinweis, nur was gleich ist und was fehlt. Mit Postleitzahl sagt es
  // schon der Satz oben.
  if (t.plzOrt.stadtteil === true) {
    return sb
      ? `Straße und Hausnummer stimmen überein, ${plzFehlt}, der Ort ist dieselbe Stadt.`
      : `${st}. Hausnummer stimmt überein, ${plzFehlt}, der Ort ist dieselbe Stadt.`;
  }

  if (ort === 'passt') {
    const ob = ortsvergleich?.buchstabengleich === true;
    const ende = plz === 'abweichend' ? '.' : `, ${plzFehlt}.`;
    const zweiter = ob
      ? `Hausnummer und Ort stimmen überein${ende}`
      : `Hausnummer stimmt überein, der Ort ist ${ortsvergleich?.fehler === 0 && ortsvergleich.umlautpunkte
        ? 'bis auf die Punkte eines Umlauts gleich' : buchstaben(ortsvergleich?.fehler ?? 0)}${ende}`;
    const erster = sb
      ? (plz === 'abweichend' && ob ? 'Straße, Hausnummer und Ort stimmen überein.' : `Straße gleich. ${zweiter}`)
      : `${st}. ${zweiter}`;
    return plz === 'abweichend' ? `${erster} ${plzAbweichung}` : erster;
  }

  if (ort === 'abweichend') {
    // Der Ort mit Stadtteil aus ADR 0223, und jeder andere abweichende Ort
    // ohne Postleitzahl.
    const erster = sb
      ? `Straße und Hausnummer stimmen überein, ${plzFehlt}.`
      : `${st}. Hausnummer stimmt überein, ${plzFehlt}.`;
    return `${erster} ${ortAbweichung}`;
  }

  if (plz === 'abweichend') {
    const erster = sb
      ? `Straße und Hausnummer stimmen überein, ${ortFehlt}.`
      : `${st}. Hausnummer stimmt überein, ${ortFehlt}.`;
    return `${erster} ${plzAbweichung}`;
  }

  // Weder Postleitzahl noch Ort zu vergleichen: Strasse und Hausnummer
  // entscheiden allein.
  const fehlt = leer(gelesen.plz) && leer(gelesen.ort)
    ? 'Postleitzahl und Ort waren nicht gelesen'
    : `${plzFehlt}, ${ortFehlt}`;
  return sb
    ? `Straße und Hausnummer stimmen überein, ${fehlt}.`
    : `${st}. Hausnummer stimmt überein, ${fehlt}.`;
}

/** Was nicht passt, fuer `unklar` und `fremd`. */
function abweichungssatz(t: Satzteile, gelesen: GeleseneAnschrift, haus: Hausanschrift, wer: string): string {
  if (leer(gelesen.strasse)) return 'Eine Straße war nicht gelesen.';
  if (zerlegeStrasse(haus.strasse) === null) return 'Am Objekt ist keine Straße eingetragen.';
  if (!t.strasse.gleich) {
    return t.stufe === 'fremd'
      ? `Die Straße ist eine andere: ${wer} nennt „${wert(gelesen.strasse)}“, am Objekt steht „${wert(haus.strasse)}“.`
      : `Die Straße ist ähnlich, aber nicht sicher dieselbe: ${wer} nennt „${wert(gelesen.strasse)}“, `
        + `am Objekt steht „${wert(haus.strasse)}“.`;
  }
  if (!t.hausnummerGleich) {
    if (leer(gelesen.hausnummer)) return 'Die Straße stimmt überein, eine Hausnummer war nicht gelesen.';
    if (leer(haus.hausnummer)) return 'Die Straße stimmt überein, am Objekt ist keine Hausnummer eingetragen.';
    return `Die Straße stimmt überein, die Hausnummer nicht: ${wer} nennt „${wert(gelesen.hausnummer)}“, `
      + `am Objekt steht „${wert(haus.hausnummer)}“.`;
  }
  // Strasse und Hausnummer gleich: dann weichen Postleitzahl und Ort beide ab.
  return `Straße und Hausnummer stimmen überein, Postleitzahl und Ort nicht: ${wer} nennt `
    + `„${wert(gelesen.plz)} ${wert(gelesen.ort)}“, das Objekt liegt in „${wert(haus.plz)} ${wert(haus.ort)}“.`;
}

// --- Das Objekt zu einer Anschrift ------------------------------------------------

export type Hausvorschlag = {
  objekt_id: string;
  /**
   * **Das Feld, das an die Oberflaeche geht** (`Objektvorschlag.ungefaehr`), mit
   * der Bedeutung aus ADR 0213: die Strasse ist nicht buchstabengleich. Die
   * Oberflaeche begruendet es mit "Die Straße ist nur fast gleich", und das
   * muss stimmen. Abweichungen von Postleitzahl und Ort stehen allein in
   * `plz_abweichend`, `ort_abweichend` und im Satz -- auch der Ort mit
   * Stadtteil (ADR 0223) und ein Ort, der ohne Postleitzahl nur bis auf
   * Lesefehler bestaetigt. Nicht zu verwechseln mit
   * `Anschriftsvergleich.ungefaehr`, das nur innen die Rangfolge traegt.
   */
  ungefaehr: boolean;
  /** Der Satz an den Vermieter: woran es erkannt wurde, und was abweicht. */
  satz: string;
  vergleich: Strassenvergleich;
  /**
   * Der Ortsvergleich, wenn keine Postleitzahl zu vergleichen war und der Ort
   * gelesen ist: dann hat er bestaetigt oder weicht ab. Sonst null.
   */
  ort: Ortsvergleich | null;
  /**
   * Der Ort, wie er gelesen ist und wie am Objekt, wenn er abweicht (ADR 0228;
   * zuerst der Ort mit Stadtteil, ADR 0223). Sonst null.
   */
  ort_abweichend?: { gelesen: string; bestand: string } | null;
  /** Ebenso die Postleitzahl, wenn sie abweicht. ADR 0228. Sonst null. */
  plz_abweichend?: { gelesen: string; bestand: string } | null;
  /** Wie Postleitzahl und Ort ausgegangen sind. */
  plz_ort: PlzOrtvergleich;
  /** Nur fast passend gefunden (`sucheFastPassendesHaus`, ADR 0511). Sonst fehlend. */
  fast_passend?: true;
};

export type Suchoptionen = Vergleichsoptionen & {
  /**
   * Nur beim freien Text einer Rechnung (ADR 0065): bleiben nach Postleitzahl,
   * Ort und Schreibweise mehrere Objekte **derselben Anschrift**, entscheidet,
   * ob die Postleitzahl genau eines davon irgendwo im Text steht.
   */
  plzImText?: (plz: string) => boolean;
  /**
   * Wozu erkannt wird (Lasse, 2026-10-06, ADR 0294). `anlegen`: aus dem
   * Dokument kann ein Objekt entstehen (der Mietvertrag); eine andere
   * Hausnummer derselben Strasse ist dann ein anderes Haus und kein Kandidat,
   * und der zweite Weg der Seite ist "neu anlegen". `zuordnen` (ohne Angabe):
   * es entsteht nie eines (Abrechnung, Rechnung, Schreiben); eine andere
   * Hausnummer ist meist ein Lesefehler oder ein Eckhaus und wird als Hinweis
   * genannt, und der zweite Weg ist "ein anderes waehlen".
   */
  zweck?: 'anlegen' | 'zuordnen';
};

/**
 * Welches Objekt eine gelesene Anschrift meint. ADR 0228.
 *
 * Kandidaten sind die Objekte, zu denen die Anschrift **passt**. Ist es eines,
 * ist es dieses. Sind es mehrere:
 * - Tragen sie **dieselbe Strasse und Hausnummer** (zwei gleichnamige Haeuser
 *   in zwei Orten), entscheiden zuerst Postleitzahl und Ort: nur die
 *   bestaetigten bleiben, wenn es solche gibt. Nur zwischen ihnen trennen
 *   Postleitzahl und Ort (Festlegung 3), nie zwischen verschiedenen Strassen.
 * - Dann gilt ADR 0213: genau eines, das in allen Merkmalen Zeichen fuer
 *   Zeichen passt. Sonst keines -- zwei Objekte an derselben Anschrift
 *   (ADR 0147) bleiben ohne Vorschlag, und ebenso zwei verschiedene Anschriften,
 *   die beide passen.
 *
 * `gelesen` darf mehrere Lesungen desselben Dokuments sein -- die Fassungen
 * einer Anschrift im freien Text einer Rechnung. Je Objekt zaehlt die beste.
 * Dort stehen mehrere Anschriften (Empfaenger, Absender, Objektzeile), und
 * "bestaetigt" hiesse nur, dass hinter irgendeiner eine passende Postleitzahl
 * steht: der Empfaengerblock hat sie immer, die Objektzeile oft nicht.
 */
export function findeHaus(
  gelesen: GeleseneAnschrift | readonly GeleseneAnschrift[],
  haeuser: readonly Hauskandidat[],
  optionen: Suchoptionen = {},
): Hausvorschlag | null {
  return sucheHaus(gelesen, haeuser, optionen).haus;
}

/**
 * Was die Suche nach dem Objekt ergibt: das eine Objekt, oder die Objekte,
 * zwischen denen sie nicht entscheiden kann. Issue #86, Punkt 2.
 */
export type Haussuche = {
  /** Dasselbe wie `findeHaus`. */
  haus: Hausvorschlag | null;
  /**
   * Die Objekte, auf die die Anschrift passt, wenn es mehrere sind und keines
   * vorgeschlagen ist -- in der Reihenfolge des Bestands. Leer, wenn eines
   * vorgeschlagen ist oder keines passt.
   *
   * **Keine Auswahl.** Die Regel bleibt, wie sie ist: bei Zweifel kein
   * Vorschlag. Diese Liste sagt nur, warum keiner kam, damit der Vermieter
   * erfaehrt, dass es zwei gab, und zwischen genau diesen waehlt. Es sind die,
   * die nach Postleitzahl, Ort und Schreibweise uebrig blieben; ein Objekt,
   * das daran schon ausschied, steht nicht darin.
   */
  mehrere: string[];
  /**
   * Dasselbe in der Antwortform aus ADR 0294: sicher, nicht sicher oder
   * mehrere, mit Grund. `haus` und `mehrere` bleiben, wie sie sind; diese
   * Antwort sagt zusaetzlich, wenn keines passt, welches am naechsten liegt
   * und was abweicht. Issue #729.
   */
  erkennung: Hauserkennung;
};

/**
 * Wie `findeHaus`, und dazu die Objekte, zwischen denen es nicht entscheiden
 * kann, und die Erkennung nach ADR 0294. Die Regel ist dieselbe; `findeHaus`
 * ist diese Funktion ohne die Liste.
 */
export function sucheHaus(
  gelesen: GeleseneAnschrift | readonly GeleseneAnschrift[],
  haeuser: readonly Hauskandidat[],
  optionen: Suchoptionen = {},
): Haussuche {
  // Jede Lesung mit ihren Lesarten (eine Hausnummer im Strassenfeld, ein
  // Zusatz dahinter), jedes Objekt mit abgespaltener Nummer, wo sein
  // Hausnummernfeld leer ist. Verglichen wird danach nach derselben Regel.
  const lesungen = ((Array.isArray(gelesen) ? gelesen : [gelesen]) as readonly GeleseneAnschrift[])
    .flatMap(lesarten);
  const bestand = haeuser.map(mitAbgespaltenerNummer);
  const treffer: Treffer[] = [];
  for (const h of bestand) {
    let bester: Treffer | null = null;
    const nummer = hausnummerform(h.hausnummer);
    for (const { l, abgeleitet } of lesungen) {
      // Vorab, was `passt` ohnehin verlangt: im freien Text einer Rechnung sind
      // es viele Lesungen, und nur wenige tragen die Nummer dieses Objekts.
      if (nummer === '' || hausnummerform(l.hausnummer) !== nummer) continue;
      if (!vergleicheStrassen(l.strasse, h.strasse).gleich) continue;
      const v = vergleicheAnschrift(l, h, optionen);
      if (v.stufe !== 'passt') continue;
      const t = { h, l, v, abgeleitet };
      if (!bester || trefferrang(t) > trefferrang(bester)) bester = t;
    }
    if (bester) treffer.push(bester);
  }

  let { eines, kreis } = waehleEines(treffer);
  if (!eines && treffer.length > 1 && optionen.plzImText && dieselbeAnschrift(treffer)) {
    const mitPlz = treffer.filter((t) => !leer(t.h.plz) && optionen.plzImText!(wert(t.h.plz)));
    if (mitPlz.length === 1) eines = mitPlz[0];
    else if (mitPlz.length > 1) kreis = mitPlz;
  }
  const sonst: Hauserkennung['sonst'] = optionen.zweck === 'anlegen' ? 'neu_anlegen' : 'anderes_waehlen';
  if (eines) return { haus: hausvorschlagAus(eines), mehrere: [], erkennung: { ...sicherAus(eines), sonst } };
  if (kreis.length > 1) {
    const mehrere = kreis.map((t) => t.h.id);
    return { haus: null, mehrere, erkennung: { ...mehrereAus(mehrere), sonst } };
  }
  return { haus: null, mehrere: [], erkennung: { ...nichtSicher(lesungen, bestand, optionen), sonst } };
}

/**
 * Der Stamm einer Hausnummer: die Ziffern am Anfang. "18/1", "18 a" und
 * "18/18.1+18.2" haben den Stamm "18". Leer, wenn die Nummer nicht mit einer
 * Ziffer beginnt. ADR 0511.
 */
export function hausnummerstamm(nummer: string | null | undefined): string {
  return hausnummerform(nummer).match(/^\d+/)?.[0] ?? '';
}

/**
 * Ob eine gelesene Hausnummer fuer jedes Haus mit ihrem Stamm stehen kann: die
 * blosse Zahl ("18") oder eine Sammelangabe ("18/18.1+18.2", im Text "18/18").
 * Eine eigene Unternummer ("18/2"), ein Buchstabe ("14a") oder ein Bereich
 * ("14-16") nennt ein bestimmtes Haus und steht nicht fuer die anderen.
 * ADR 0511.
 */
function stehtFuerDenStamm(nummer: string | null | undefined): boolean {
  const n = hausnummerform(nummer);
  return /^\d+$/.test(n) || /^(\d+)\/\1(?!\d)/.test(n) || /^\d+\/.*\+/.test(n);
}

/**
 * Zu welchen Objekten eine Anschrift **fast** passt, wenn `sucheHaus` keines
 * gefunden hat. Nur fuer die Zuordnung eines Dokuments zu einem Haus
 * (ADR 0511; Lasse, 2026-11-16: „Wir nehmen B“, aber vorsichtig, sobald zwei
 * angelegte Haeuser in Frage kommen).
 *
 * Ein Objekt kommt in Frage, wenn eine Lesung
 *
 * - **dieselbe Strasse** traegt (bis auf Lesefehler, ADR 0213) und eine
 *   Hausnummer mit **demselben Stamm**, die fuer jedes Haus dieses Stamms
 *   stehen kann (`stehtFuerDenStamm`): "18" oder "18/18.1+18.2" fuer das
 *   Objekt "18/1", "12" fuer "12a"; "18/2" nicht fuer "18/1". Postleitzahl und
 *   Ort zaehlen dafuer nicht: auf der Police im Lauf vom 2026-11-15 standen eine
 *   falsche Postleitzahl und ein Tippfehler im Ort. Nachbarnummern wie 12 und 14
 *   haben verschiedene Staemme und zaehlen nicht.
 * - oder eine **verlesene Strasse** traegt (nicht buchstabengleich, hoechstens
 *   zwei Lesefehler) und **Postleitzahl und Ort** des Objekts, die Hausnummer
 *   gleich welche: "Orgastr. 1/1, 73760 Ostfildern" fuer "Olgastraße 17". Eine
 *   klar andere Strasse am selben Ort (das Nachbarhaus, das nicht angelegt
 *   ist) zaehlt nicht, und eine buchstabengleiche Strasse mit anderer Nummer
 *   ebenso wenig: das ist das Haus nebenan.
 *
 * Kommt genau ein Objekt in Frage, ist es **sicher** (ohne Rueckfrage);
 * kommen mehrere in Frage (die Reihenhaeuser "18/1" und "18/2" und ein
 * Dokument mit "18"), ist es **mehrere**, mit allen zur Wahl. Null, wenn
 * keines in Frage kommt: dann gilt die Antwort von `sucheHaus`.
 */
export function sucheFastPassendesHaus(
  gelesen: GeleseneAnschrift | readonly GeleseneAnschrift[],
  haeuser: readonly Hauskandidat[],
  optionen: Suchoptionen = {},
): Haussuche | null {
  const lesungen = ((Array.isArray(gelesen) ? gelesen : [gelesen]) as readonly GeleseneAnschrift[])
    .flatMap(lesarten);
  const treffer: Treffer[] = [];
  for (const h of haeuser.map(mitAbgespaltenerNummer)) {
    const nummer = hausnummerform(h.hausnummer);
    const stamm = hausnummerstamm(h.hausnummer);
    let bester: { t: Treffer; schluessel: number } | null = null;
    for (const { l, abgeleitet } of lesungen) {
      const s = vergleicheStrassen(l.strasse, h.strasse);
      const lNummer = hausnummerform(l.hausnummer);
      const gleicherStamm = stamm !== '' && lNummer !== nummer && hausnummerstamm(l.hausnummer) === stamm
        && stehtFuerDenStamm(l.hausnummer);
      const v = (s.gleich || (s.fehler !== null && s.fehler <= 2)) ? vergleicheAnschrift(l, h, optionen) : null;
      if (v === null) continue;
      const amOrt = !s.buchstabengleich && v.plz_ort.plz === 'passt' && v.plz_ort.ort !== 'abweichend';
      if (!(s.gleich && gleicherStamm) && !amOrt) continue;
      // Je Objekt die Lesung mit den wenigsten Lesefehlern, die mit Postleitzahl zuerst.
      const schluessel = (v.plz_ort.stufe === 'bestaetigt' ? 100 : 0) - (s.fehler ?? 99) * 2 + (abgeleitet ? 0 : 1);
      if (!bester || schluessel > bester.schluessel) bester = { t: { h, l, v, abgeleitet }, schluessel };
    }
    if (bester) treffer.push(bester.t);
  }
  if (treffer.length === 0) return null;
  const sonst: Hauserkennung['sonst'] = optionen.zweck === 'anlegen' ? 'neu_anlegen' : 'anderes_waehlen';
  if (treffer.length > 1) {
    const mehrere = treffer.map((t) => t.h.id);
    return {
      haus: null, mehrere,
      erkennung: {
        ...mehrereAus(mehrere), sonst,
        satz: 'Die Anschrift passt fast zu mehreren Objekten. Vorbelegt ist deshalb keines.',
      },
    };
  }
  const t = treffer[0];
  const satz = `Nur dieses Objekt kommt in Frage. ${t.v.satz}`;
  return {
    haus: { ...hausvorschlagAus(t), satz, fast_passend: true },
    mehrere: [],
    erkennung: { ...sicherAus(t), satz, sonst },
  };
}

/**
 * Ein passendes Objekt mit der Lesung, an der es passt. `abgeleitet`: die
 * Lesung ist eine Lesart (`lesarten`), nicht die Anschrift, wie sie dastand.
 */
type Treffer = { h: Hauskandidat; l: GeleseneAnschrift; v: Anschriftsvergleich; abgeleitet: boolean };

/** Je Objekt die beste Lesung: nach `rang`, und bei Gleichstand die, wie sie dastand. */
function trefferrang(t: Treffer): number {
  return rang(t.v) * 2 + (t.abgeleitet ? 0 : 1);
}

// --- Lesarten einer Anschrift -----------------------------------------------------
//
// Was in einem Feld steht, ist nicht immer nur das, wofuer das Feld da ist: die
// Hausnummer im Strassenfeld ("Musterstraße 12", das Hausnummernfeld leer), ein
// Zusatz dahinter ("Musterstraße (Vorderhaus)", "Musterstraße, Berlin",
// "Lindenstraße/Gartenweg"). Der freie Text einer Rechnung findet solche
// Anschriften, weil er jede Wortfolge vor der Nummer probiert; bis zum
// 2026-10-05 ging auch die Abrechnung diesen Weg. Damit Felder nicht schlechter
// gelesen werden als freier Text, probiert `sucheHaus` dieselben Lesarten, die
// `namensformen` fuer "fremd" schon kennt (Issue #729, Durchsicht). Die Regel des
// Vergleichs bleibt die aus ADR 0228; nur das Lesen nimmt mehr Formen.

/**
 * Eine Hausnummer am Ende eines Strassenfeldes: "12", "12a", "12 a", "12-14",
 * und zwei Nummern als eine: "12/14", "12, 14". Die bleiben beisammen und
 * sind wie "12-14" nicht "12" (ADR 0228, Offene Punkte): sonst waere ein Eckhaus
 * oder ein Doppelhaus sicher das Objekt mit der ersten Nummer (Durchsicht 2).
 * Vor der Nummer steht ein Buchstabe oder ein Punkt ("Musterstr. 5").
 */
const NUMMER_AM_ENDE = /^(.*?[\p{L}.])[\s,]+(\d{1,3}(?:\s?[a-z])?(?:\s*[-‐‑‒–—−/,]\s*\d{1,3}(?:\s?[a-z])?)?)\.?$/iu;

/** Was hinter einem Trenner steht und nur eine Hausnummer oder ein Bereich ist: "14", "14a", "14-16". */
const NUR_NUMMER = /^\s*\d{1,4}\s?[a-z]?(?:\s*[-‐‑‒–—−]\s*\d+[a-z]?)?\s*$/i;

/**
 * Das Strassenfeld bis zum ersten Komma, Semikolon oder Schraegstrich, wenn
 * dahinter ein Zusatz steht. Steht dahinter nur eine Nummer ("12/14",
 * "12, 14"), ist es keine Strasse mit Zusatz, sondern eine zweite Hausnummer,
 * und es wird nicht abgeschnitten (null).
 */
function vorDemTrenner(text: string): string | null {
  const m = text.match(/^([^,;/]*)[,;/]([^]*)$/);
  if (!m) return null;
  return NUR_NUMMER.test(m[2]) ? null : m[1].trim();
}

/**
 * Die Hausnummer aus dem Strassenfeld, wenn das Hausnummernfeld leer ist oder
 * dieselbe Nummer traegt. Sonst null. Vor der Nummer muessen mindestens drei
 * Buchstaben bleiben: "P 7" ist eine Strasse und keine Strasse "P" mit 7.
 */
function nummerAusStrasse(a: Hausanschrift): Hausanschrift | null {
  const m = wert(a.strasse).match(NUMMER_AM_ENDE);
  if (!m) return null;
  const rest = m[1].trim();
  if ((rest.match(/\p{L}/gu) ?? []).length < 3) return null;
  const im = hausnummerform(a.hausnummer);
  if (im !== '' && im !== hausnummerform(m[2])) return null;
  return { ...a, strasse: rest, hausnummer: m[2] };
}

/** Ein Objekt, dessen Strassenfeld die Hausnummer traegt, mit abgespaltener Nummer. */
function mitAbgespaltenerNummer(h: Hauskandidat): Hauskandidat {
  if (!leer(h.hausnummer)) return h;
  const a = nummerAusStrasse(h);
  return a ? { ...h, strasse: a.strasse, hausnummer: a.hausnummer } : h;
}

/**
 * Die Lesarten einer gelesenen Anschrift, die gelesene zuerst. Ohne Zusatz in
 * Klammern, nur bis zum ersten Komma, Semikolon oder Schraegstrich, und je mit
 * abgespaltener Hausnummer. Auf der Seite des Bestands nur die Nummer: ein
 * Zusatz am Objekt ("Vorderhaus") unterscheidet zwei Objekte an derselben
 * Anschrift (ADR 0147) und bleibt stehen.
 */
function lesarten(l: GeleseneAnschrift): { l: GeleseneAnschrift; abgeleitet: boolean }[] {
  const strasse = wert(l.strasse);
  const ohneKlammer = strasse.replace(/\s*\([^)]*\)?/g, ' ').replace(/\s+/g, ' ').trim();
  const staemme = [strasse, ohneKlammer, vorDemTrenner(strasse), vorDemTrenner(ohneKlammer)];
  const formen: GeleseneAnschrift[] = [];
  for (const st of staemme) {
    if (st === null || st === '') continue;
    const a = st === strasse ? l : { ...l, strasse: st };
    formen.push(a);
    const n = nummerAusStrasse(a);
    if (n) formen.push(n);
  }
  const gesehen = new Set<string>();
  const raus: { l: GeleseneAnschrift; abgeleitet: boolean }[] = [{ l, abgeleitet: false }];
  gesehen.add(`${strasse}|${hausnummerform(l.hausnummer)}`);
  for (const a of formen) {
    const schluessel = `${wert(a.strasse)}|${hausnummerform(a.hausnummer)}`;
    if (gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    raus.push({ l: a, abgeleitet: true });
  }
  return raus;
}

/**
 * Die Lesarten einer gelesenen Anschrift, wie `sucheHaus` sie vergleicht, die
 * gelesene zuerst: die Hausnummer aus dem Strassenfeld, ohne Zusatz in
 * Klammern oder hinter Komma, Semikolon oder Schraegstrich. Fuer Stellen, die
 * eine Anschrift nicht ueber `sucheHaus` lesen und dieselbe Lesart brauchen
 * (ADR 0294: eine Regel je Sache; Issue #741).
 */
export function lesartenDerAnschrift(gelesen: GeleseneAnschrift): GeleseneAnschrift[] {
  return lesarten(gelesen).map(({ l }) => l);
}

/**
 * Ob eine gelesene Anschrift in einer ihrer Lesarten (`lesartenDerAnschrift`)
 * zu einem Objekt passt, Stufe `passt` nach ADR 0228. Das Objekt bleibt, wie
 * es steht: anders als `sucheHaus` wird seine Hausnummer nicht aus dem
 * Strassenfeld gelesen. Ein Objekt ohne getrennte Hausnummer passt hier
 * nicht, wie es die Einstufung seit der Durchsicht vom 2026-09-30 verlangt
 * (tests/archiv.test.ts, "nie im Archiv").
 */
export function passtInEinerLesart(gelesen: GeleseneAnschrift, haus: Hausanschrift): boolean {
  return lesarten(gelesen).some(({ l }) => vergleicheAnschrift(l, haus).stufe === 'passt');
}

/**
 * Innerhalb einer Lesung eines Objekts: bestaetigt vor unbestaetigt, genau vor
 * ungefaehr (`Anschriftsvergleich.ungefaehr`, die innere Bedeutung).
 */
function rang(v: Anschriftsvergleich): number {
  return (v.plz_ort.stufe === 'bestaetigt' ? 2 : 0) + (v.ungefaehr ? 0 : 1);
}

/**
 * Ob alle Treffer dieselbe Anschrift tragen: die Hausnummer genau, die Strasse
 * gleich nach ADR 0213, und zwar je zwei, damit die Reihenfolge der Objekte
 * nichts entscheidet. Nur dann trennen Postleitzahl und Ort (ADR 0228,
 * Festlegung 3: "zwei gleichnamige Haeuser").
 */
function dieselbeAnschrift(treffer: readonly Treffer[]): boolean {
  return treffer.every((a, i) => treffer.every((b, j) => j <= i
    || (hausnummerform(a.h.hausnummer) === hausnummerform(b.h.hausnummer)
      && vergleicheStrassen(a.h.strasse, b.h.strasse).gleich)));
}

/**
 * Das eine Objekt, oder keines -- und dazu der Kreis, in dem zuletzt noch
 * gewaehlt wurde. Der Kreis ist, was bei keinem Vorschlag an den Vermieter
 * geht (`Haussuche.mehrere`): die genau passenden, wenn es davon mehrere gibt,
 * sonst alle, die nach Postleitzahl und Ort uebrig blieben.
 */
function waehleEines(treffer: readonly Treffer[]): { eines: Treffer | null; kreis: readonly Treffer[] } {
  if (treffer.length <= 1) return { eines: treffer[0] ?? null, kreis: treffer };
  const bestaetigt = dieselbeAnschrift(treffer)
    ? treffer.filter((t) => t.v.plz_ort.stufe === 'bestaetigt')
    : [];
  const kreis = bestaetigt.length > 0 ? bestaetigt : treffer;
  if (kreis.length === 1) return { eines: kreis[0], kreis };
  const genau = kreis.filter((t) => !t.v.ungefaehr);
  if (genau.length === 1) return { eines: genau[0], kreis: genau };
  return { eines: null, kreis: genau.length > 1 ? genau : kreis };
}

function hausvorschlagAus({ h, l, v }: Treffer): Hausvorschlag {
  const { plz, ort, ortsvergleich } = v.plz_ort;
  return {
    objekt_id: h.id,
    // Die Bedeutung fuer die Oberflaeche: nur die Strasse. Postleitzahl und Ort
    // stehen in den Abweichungen und im Satz.
    ungefaehr: !v.strasse.buchstabengleich,
    satz: v.satz,
    vergleich: v.strasse,
    ort: plz === 'fehlt' && !leer(l.ort) ? ortsvergleich ?? vergleicheOrte(l.ort, h.ort) : null,
    ort_abweichend: ort === 'abweichend' ? { gelesen: wert(l.ort), bestand: wert(h.ort) } : null,
    plz_abweichend: plz === 'abweichend' ? { gelesen: wert(l.plz), bestand: wert(h.plz) } : null,
    plz_ort: v.plz_ort,
  };
}

// --- Die Antwort nach ADR 0294 -----------------------------------------------------
//
// Die Stufen aus ADR 0228 in die drei Antworten uebersetzt (ADR 0294, Punkt 6):
//
// - `passt`, genau ein Objekt: **sicher**, auch mit genau einer Abweichung
//   (nur Postleitzahl, nur Ort, oder die Strasse nur fast gleich). Sie steht
//   in `abweichungen`, und bei Postleitzahl und Ort wird das Berichtigen am
//   Objekt angeboten (Lasse, 2026-10-05: "A wie bisher").
// - mehrere nach `waehleEines`: **mehrere**.
// - `anderer_ort` und `unklar`: **nicht sicher**, mit dem naechstliegenden
//   Objekt als Kandidat (`nichtSicher`). Das Feld bleibt leer.
// - `fremd` gegen alle, oder keines liegt nah: **nicht sicher** ohne Kandidat.
// - mehrere gleich nah, aber keines passend: **mehrere**.

/** Die Erkennung eines Objekts. Die Form steht in lib/vertrag.ts. */
export type Hauserkennung = Erkennung<Anschriftsmerkmal>;

/** Was zwischen Lesung und Objekt abweicht, mit beiden Werten. */
function abweichungenAus(h: Hausanschrift, l: GeleseneAnschrift, v: Anschriftsvergleich): Abweichung[] {
  const raus: Abweichung[] = [];
  const nimm = (feld: Anschriftsmerkmal, gelesen: string | null | undefined, bestand: string | null | undefined) => {
    raus.push({ feld, gelesen: wert(gelesen), bestand: wert(bestand) });
  };
  // Die Strasse auch, wenn sie gleich ist, aber nur bis auf Lesefehler: das
  // ist "nur fast gleich", und die Oberflaeche sagt es so (ADR 0228).
  if (!v.strasse.buchstabengleich) nimm('strasse', l.strasse, h.strasse);
  if (!v.hausnummer_gleich) nimm('hausnummer', l.hausnummer, h.hausnummer);
  if (v.plz_ort.plz === 'abweichend') nimm('plz', l.plz, h.plz);
  if (v.plz_ort.ort === 'abweichend') nimm('ort', l.ort, h.ort);
  return raus;
}

/**
 * Ob das Berichtigen am Objekt angeboten wird: nur bei einem Kandidaten, und
 * nur, wenn allein Postleitzahl oder Ort abweichen. Die koennen im Bestand
 * falsch stehen (im Testlauf vom 2026-10-05 war es die Postleitzahl am
 * Objekt); eine andere Strasse oder Hausnummer ist ein anderes Objekt.
 */
/** Was gleich ist, ohne Lesefehler und ohne Abweichung. Die Gegenstuecke zu `abweichungenAus`. */
function bestaetigteAus(v: Anschriftsvergleich): Anschriftsmerkmal[] {
  const raus: Anschriftsmerkmal[] = [];
  if (v.strasse.buchstabengleich) raus.push('strasse');
  if (v.hausnummer_gleich) raus.push('hausnummer');
  if (v.plz_ort.plz === 'passt') raus.push('plz');
  if (v.plz_ort.ort === 'passt') raus.push('ort');
  return raus;
}

function berichtigbar(abweichungen: readonly Abweichung[]): boolean {
  return abweichungen.length > 0 && abweichungen.every((a) => a.feld === 'plz' || a.feld === 'ort');
}

/** Die Erkennung ohne den zweiten Weg; den setzt `sucheHaus` nach dem Zweck. */
type OhneSonst = Omit<Hauserkennung, 'sonst'>;

function sicherAus({ h, l, v }: Treffer): OhneSonst {
  const abweichungen = abweichungenAus(h, l, v);
  return {
    antwort: 'sicher', kandidat: h.id, kandidaten: [], satz: v.satz, abweichungen, bestaetigt: bestaetigteAus(v),
    berichtigen: berichtigbar(abweichungen),
  };
}

function mehrereAus(ids: string[]): OhneSonst {
  return {
    antwort: 'mehrere', kandidat: null, kandidaten: ids,
    satz: 'Die Anschrift passt auf mehrere Objekte. Vorbelegt ist deshalb keines.',
    abweichungen: [], bestaetigt: [], berichtigen: false,
  };
}

function ohneKandidat(satz: string): OhneSonst {
  return {
    antwort: 'nicht_sicher', kandidat: null, kandidaten: [], satz, abweichungen: [], bestaetigt: [], berichtigen: false,
  };
}

/**
 * Wie nah ein Objekt einer Lesung liegt, zu der es nicht passt. Hoeher ist
 * naeher; 0 heisst: kein Kandidat.
 *
 * Strasse und Hausnummer entscheiden (ADR 0228), also zaehlen sie auch hier:
 * 3, wenn beide gleich sind und nur Postleitzahl und Ort beide abweichen
 * (`anderer_ort`, der Fall des Testlaufs); 2, wenn die Hausnummer gleich und
 * die Strasse nur aehnlich ist; 1, wenn die Strasse gleich und die
 * Hausnummer eine andere ist, **nur beim Zweck `zuordnen`**: wo ein Objekt
 * entstehen kann, ist eine andere Hausnummer ein anderes Haus, und es wird
 * ohne Rueckfrage neu angelegt (Lasse, 2026-10-06). Stimmt keines von beiden,
 * ist es kein Kandidat, auch wenn die Strasse nicht fremd ist: dann gibt es
 * nichts, woran das Objekt zu erkennen waere.
 */
function naehe(v: Anschriftsvergleich, zweck: Suchoptionen['zweck']): number {
  if (v.stufe !== 'unklar') return 0;
  if (v.strasse.gleich && v.hausnummer_gleich) return 3;
  if (v.hausnummer_gleich) return 2;
  if (v.strasse.gleich && zweck !== 'anlegen') return 1;
  return 0;
}

/**
 * Die Antwort, wenn kein Objekt passt: das naechstliegende als Kandidat, mit
 * dem, was abweicht. ADR 0294, Punkt 6.
 *
 * Gesucht wird ueber jede Lesung und jedes Objekt. Unter gleich nahen zaehlt
 * zuerst, ob Postleitzahl und Ort bestaetigen, dann die Zahl der Lesefehler in
 * der Strasse. Liegen danach zwei Objekte gleich nah, ist die Antwort
 * `mehrere` mit beiden: bei Zweifel keines vorbelegt (ADR 0065), aber auch
 * nicht "nicht sicher ohne Kandidat", das neu anlegen liesse (ADR 0294).
 *
 * Ohne lesbare Strasse (eine blosse Endung, eine Zahl, weniger als fuenf
 * Buchstaben, `namensformen`) gibt es keinen Kandidaten: eine Hausnummer
 * allein ist kein Grund, ein Objekt zu nennen.
 */
function nichtSicher(
  lesungen: readonly { l: GeleseneAnschrift; abgeleitet: boolean }[],
  haeuser: readonly Hauskandidat[],
  optionen: Suchoptionen,
): OhneSonst {
  if (haeuser.length === 0) return ohneKandidat('Es ist noch kein Objekt angelegt.');
  const lesbar = lesungen.filter(({ l }) => namensformen(l.strasse) !== null);
  if (lesbar.length === 0) {
    return ohneKandidat(lesungen.length === 0 || lesungen.every(({ l }) => leer(l.strasse))
      ? 'Eine Straße war nicht gelesen.'
      : 'Die Straße ist nicht lesbar.');
  }

  type Naechstes = { treffer: Treffer; schluessel: [number, number, number, number] };
  const jeObjekt: Naechstes[] = [];
  for (const h of haeuser) {
    if (namensformen(h.strasse) === null) continue;
    const nummer = hausnummerform(h.hausnummer);
    let bestes: Naechstes | null = null;
    for (const { l, abgeleitet } of lesbar) {
      // Vorab, was `naehe` ohnehin verlangt: im freien Text einer Rechnung sind
      // es viele Lesungen.
      const nummerGleich = nummer !== '' && hausnummerform(l.hausnummer) === nummer;
      if (!nummerGleich && !vergleicheStrassen(l.strasse, h.strasse).gleich) continue;
      const v = vergleicheAnschrift(l, h, optionen);
      const n = naehe(v, optionen.zweck);
      if (n === 0) continue;
      const schluessel: [number, number, number, number] = [
        n, v.plz_ort.stufe === 'bestaetigt' ? 1 : 0, -(v.strasse.fehler ?? 99), abgeleitet ? 0 : 1,
      ];
      if (!bestes || vergleicheSchluessel(schluessel, bestes.schluessel) > 0) {
        bestes = { treffer: { h, l, v, abgeleitet }, schluessel };
      }
    }
    if (bestes) jeObjekt.push(bestes);
  }
  if (jeObjekt.length === 0) return ohneKandidat('Die Anschrift passt zu keinem Ihrer Objekte.');

  // Die naechsten, in der Reihenfolge des Bestands. Die Lesart zaehlt dafuer
  // nicht: welches Objekt naeher liegt, sagt die Anschrift, nicht ihre Form.
  const nah = (n: Naechstes) => n.schluessel.slice(0, 3);
  const bestes = jeObjekt.reduce((a, b) => (vergleicheSchluessel(nah(b), nah(a)) > 0 ? b : a));
  const gleichNah = jeObjekt.filter((n) => vergleicheSchluessel(nah(n), nah(bestes)) === 0);
  if (gleichNah.length > 1) {
    // Zwei gleich nahe sind eine Wahl, keine Erlaubnis, neu anzulegen
    // (ADR 0294, Punkt 3: mehrere zur Wahl, nie still neu).
    return {
      antwort: 'mehrere', kandidat: null, kandidaten: gleichNah.map((n) => n.treffer.h.id),
      satz: 'Die Anschrift passt zu keinem Objekt sicher, und mehrere liegen gleich nah. Vorbelegt ist deshalb keines.',
      abweichungen: [], bestaetigt: [], berichtigen: false,
    };
  }
  const { h, l, v } = bestes.treffer;
  const abweichungen = abweichungenAus(h, l, v);
  // Eine andere Hausnummer derselben Strasse ist nur ein Hinweis (Zweck
  // `zuordnen`): der Satz fragt, ob dieses Objekt gemeint ist.
  const frage = bestes.schluessel[0] === 1
    ? ` Meinten Sie „${`${wert(h.strasse)} ${wert(h.hausnummer)}`.trim()}“?` : '';
  return {
    antwort: 'nicht_sicher', kandidat: h.id, kandidaten: [], satz: `${v.satz}${frage}`, abweichungen,
    bestaetigt: bestaetigteAus(v), berichtigen: berichtigbar(abweichungen),
  };
}

function vergleicheSchluessel(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/**
 * Was am Objekt zu berichtigen ist, wenn der Vermieter es fuer ein Dokument
 * verlangt. Rein. Lasse, 2026-10-06 (ADR 0294): nur, wenn die Erkennung fuer
 * dieses Dokument das Objekt als Kandidaten nennt und `berichtigen` sagt, und
 * nur Postleitzahl und Ort, mit den Werten vom Dokument. Sonst eine Absage mit
 * Satz.
 */
export function berichtigungAus(
  e: Hauserkennung | null,
  objektId: string,
): { ok: true; plz?: string; ort?: string } | { ok: false; satz: string } {
  if (e === null) return { ok: false, satz: 'Für dieses Dokument ist kein Objekt erkannt.' };
  if (e.kandidat !== objektId) {
    return { ok: false, satz: 'Das Dokument meint nach seiner Anschrift nicht dieses Objekt.' };
  }
  if (!e.berichtigen) return { ok: false, satz: 'Am Objekt ist für dieses Dokument nichts zu berichtigen.' };
  const raus: { ok: true; plz?: string; ort?: string } = { ok: true };
  for (const a of e.abweichungen) {
    if (a.feld === 'plz' && a.gelesen !== '') raus.plz = a.gelesen;
    if (a.feld === 'ort' && a.gelesen !== '') raus.ort = a.gelesen;
  }
  if (raus.plz === undefined && raus.ort === undefined) {
    return { ok: false, satz: 'Am Objekt ist für dieses Dokument nichts zu berichtigen.' };
  }
  return raus;
}

/**
 * Ob zwei Ortsangaben dieselbe Stadt meinen, mit oder ohne Stadtteil: "Berlin"
 * und "Berlin-Mitte", "Berlin-Mitte" und "Berlin-Pankow". Der Stadtteil haengt
 * mit Strich an (ADR 0223); verglichen wird der Teil davor, nach der
 * Grundform, und zwar Zeichen fuer Zeichen. Im Zweifel nicht dieselbe: ein
 * Lesefehler im Namen der Stadt haelt ohne Pruefseite an. Lasse, 2026-10-06.
 */
export function dieselbeStadt(a: string | null | undefined, b: string | null | undefined): boolean {
  // In der zweiten Vergleichsform (ADR 0364): die Punkte eines Umlauts sind
  // kein Lesefehler im Namen der Stadt.
  const stadt = (o: string | null | undefined) =>
    ohneUmlautpunkte(grundform(wert(o)).split(/[-‐‑‒–—−]/)[0].replace(/[^a-z0-9]+/g, ''));
  const x = stadt(a);
  return x !== '' && x === stadt(b);
}

/** Ein anderes Dokument, das fuer die Postleitzahl eines Objekts zeugen kann. */
export type Plzzeuge = {
  beleg_id: string;
  /** Die Anschrift, die es fuer sein Objekt nennt. */
  anschrift: GeleseneAnschrift;
  /** Ob seine Postleitzahl klar gelesen ist: mit Stuetze bei der Anschrift und sicher. */
  plz_klar: boolean;
  /** Die Zeile mit der Anschrift auf seinem Blatt, wie gelesen. */
  ausschnitt: string | null;
};

/**
 * Die Postleitzahl fuer eine Anschrift ohne Postleitzahl, aus anderen
 * Dokumenten desselben Objekts. ADR 0390, Issue #911 (Notiz 7). Rein.
 *
 * Lasse am 2026-10-09: uebernommen wird sie, "wenn die relevanten Felder mit
 * hoher Konfidenz ausgelesen wurden". Deshalb nur:
 *
 * - **wenn die Anschrift selbst keine traegt.** Eine gelesene Zahl wird nie
 *   ueberstimmt (ADR 0235, Punkt 7, bleibt dafuer stehen).
 * - **von demselben Objekt:** dieselbe Strasse nach der Regel aus ADR 0228,
 *   dieselbe Hausnummer Zeichen fuer Zeichen in ihrer Normalform ("12/14" ist
 *   nicht "12", Nico am 2026-10-09 zu #911), und, wo beide einen Ort nennen,
 *   derselbe Ort, auch mit Stadtteil (`dieselbeStadt`).
 * - **klar gelesen** (`plz_klar`), und fuenf Ziffern.
 * - **eindeutig:** nennen die Zeugen zwei verschiedene, keine.
 *
 * Ein Vorschlag und nie der Wert: der Aufrufer legt ihn neben das leere Feld.
 * Der erste passende Zeuge ist die Fundstelle.
 */
export function plzAusDemselbenHaus(
  gelesen: GeleseneAnschrift,
  zeugen: readonly Plzzeuge[],
): { plz: string; zeuge: Plzzeuge } | null {
  if (!leer(gelesen.plz) || leer(gelesen.strasse)) return null;
  const nummer = hausnummerform(gelesen.hausnummer);
  if (nummer === '') return null;
  const passend = zeugen.filter((z) => z.plz_klar && /^\d{5}$/.test(wert(z.anschrift.plz))
    && hausnummerform(z.anschrift.hausnummer) === nummer
    && vergleicheStrassen(gelesen.strasse, z.anschrift.strasse).gleich
    // Ein anderer Ort, wo beide einen nennen, ist ein anderes Haus.
    && (leer(gelesen.ort) || leer(z.anschrift.ort)
      || vergleicheOrte(gelesen.ort, z.anschrift.ort).gleich || dieselbeStadt(gelesen.ort, z.anschrift.ort)));
  const zahlen = new Set(passend.map((z) => wert(z.anschrift.plz)));
  if (zahlen.size !== 1) return null;
  return { plz: [...zahlen][0], zeuge: passend[0] };
}

/** Was ein Weg ohne Pruefseite mit einer Erkennung tun darf. */
export type OhnePruefseite =
  /** Nehmen: `objekt_id` ist das erkannte Objekt, oder null, wenn neu angelegt werden darf. */
  | { darf: true; objekt_id: string | null }
  /** Anhalten: es geht ueber die Pruefseite, und `satz` sagt warum. */
  | { darf: false; satz: string };

/**
 * Die Grenze fuer jeden Weg ohne Pruefseite, an einer Stelle. ADR 0294,
 * Punkt 3 und 6, mit ADR 0279 und ADR 0206.
 *
 * - **sicher**: das Objekt, ausser die Postleitzahl weicht ab oder die Strasse
 *   ist nur fast gleich. Ein abweichender Ort haelt nicht an, wenn er dieselbe
 *   Stadt ist, mit oder ohne Stadtteil (ADR 0279, der haeufigste Fall), oder
 *   die Postleitzahl bestaetigt; eine andere Stadt ohne bestaetigte
 *   Postleitzahl haelt an (Lasse, 2026-10-06, `dieselbeStadt`).
 * - **nicht sicher mit Kandidat** und **mehrere**: anhalten. Still neu anlegen
 *   hiesse, ein Objekt ein zweites Mal entstehen zu lassen.
 * - **nicht sicher ohne Kandidat**: neu anlegen darf, wer anlegen kann (der
 *   Mietvertrag, ADR 0206); die Abrechnung legt kein Objekt an und nimmt dann
 *   die Karte.
 */
export function hausOhnePruefseite(e: Hauserkennung): OhnePruefseite {
  if (e.antwort === 'sicher') {
    const haelt = e.abweichungen.find((a) => a.feld === 'plz' || a.feld === 'strasse');
    if (haelt) {
      return {
        darf: false,
        satz: haelt.feld === 'plz'
          ? `Das Objekt ist erkannt, aber die Postleitzahl weicht ab. ${e.satz}`
          : `Das Objekt ist erkannt, aber die Straße ist nur fast gleich. ${e.satz}`,
      };
    }
    // Ein abweichender Ort haelt nur an, wenn keine Postleitzahl bestaetigt und
    // es eine andere Stadt ist (Lasse, 2026-10-06). Mit oder ohne Stadtteil
    // dieselbe Stadt geht durch, wie bisher (ADR 0279).
    const ort = e.abweichungen.find((a) => a.feld === 'ort');
    if (ort && !e.bestaetigt.includes('plz') && !dieselbeStadt(ort.gelesen, ort.bestand)) {
      return { darf: false, satz: `Das Objekt ist erkannt, aber der Ort ist ein anderer. ${e.satz}` };
    }
    return { darf: true, objekt_id: e.kandidat };
  }
  if (e.antwort === 'mehrere') return { darf: false, satz: e.satz };
  if (e.kandidat === null) return { darf: true, objekt_id: null };
  return { darf: false, satz: `Das Objekt ist nicht sicher erkannt. ${e.satz}` };
}

/**
 * Die Grenze ohne Pruefseite fuer den Mietvertrag. ADR 0390, Punkt 5, mit
 * Lasses Antwort auf Frage 38 (2026-10-16, a): ohne Frage dasselbe Haus ist
 * es nur, wenn die Strasse buchstabengleich ist, nach Abkuerzung, Gross- und
 * Kleinschreibung und den Punkten eines Umlauts (`buchstabengleich`, ADR
 * 0364): "Hauptstr. 3" und "Hauptstrasse 3", "Kaehlerweg" und "Kahlerweg".
 * Liegt der Name nur innerhalb der Staffel der Lesefehler ("Bergstrasse" und
 * "Burgstrasse", "Kirchenweg" und "Lerchenweg"), haelt der Vertrag an, und
 * `hausklaerungVertrag` stellt die kurze Frage "dasselbe Objekt?". Weit
 * darueber ist es ein anderes Haus ohne Frage (kein Kandidat).
 *
 * Bis auf die Umlautpunkte gilt beim Vertrag damit dieselbe Grenze wie bei
 * der Abrechnung (`hausOhnePruefseite`), die dort weiter auch bei ihnen
 * anhaelt. Vom 2026-10-16 an galt kurz auch eine nur fast gleiche Strasse
 * als dasselbe Haus (Durchsicht zu ADR 0390, Befund 1).
 */
export function hausOhnePruefseiteVertrag(e: Hauserkennung): OhnePruefseite {
  if (e.antwort !== 'sicher') return hausOhnePruefseite(e);
  // Nur die Punkte eines Umlauts anders, kein Lesefehler: das ist in der
  // zweiten Vergleichsform aus ADR 0364 dieselbe Strasse.
  const ohneUmlaut = e.abweichungen.filter((a) => {
    if (a.feld !== 'strasse') return true;
    const v = vergleicheStrassen(a.gelesen, a.bestand);
    return !(v.gleich && v.fehler === 0 && v.umlautpunkte === true && v.endung_gelesen === v.endung_gesetzt);
  });
  return hausOhnePruefseite({ ...e, abweichungen: ohneUmlaut });
}

// --- Gehoert zu keinem Objekt -------------------------------------------------------

/**
 * Ob eine Anschrift zu keinem Objekt des Vermieters gehoert: jedes Objekt ist
 * `fremd`, die Strasse also auch mit doppelt so vielen Lesefehlern eine andere.
 * ADR 0228, Festlegung 2. Fuer das Archiv aus Einreichung 5.
 *
 * Nie wahr ohne lesbare Strasse, nie wahr, wenn ein Objekt keine vergleichbare
 * Strasse traegt, und nie wahr ohne Objekte: im Zweifel nicht fremd. Ein
 * falsches "fremd" legt eine Mieterhoehung still ab, ein falsches "unklar"
 * kostet einen Klick.
 */
export function gehoertZuKeinemHaus(gelesen: GeleseneAnschrift, haeuser: readonly Hausanschrift[]): boolean {
  if (haeuser.length === 0) return false;
  if (namensformen(gelesen.strasse) === null) return false;
  return haeuser.every((h) => namensformen(h.strasse) !== null && vergleicheAnschrift(gelesen, h).stufe === 'fremd');
}

// --- Die Warnung beim Anlegen -------------------------------------------------------

/** Ein Objekt des Bestands, zu dem eine neue Anschrift passt. */
export type AehnlicheAnschrift = {
  objekt_id: string;
  /** Die Bezeichnung des vorhandenen Objekts. */
  name: string;
  /** `gleich`: nach der Umformung Zeichen fuer Zeichen gleich. Sonst `ungefaehr`. */
  art: 'gleich' | 'ungefaehr';
  satz: string;
};

/**
 * Welche vorhandenen Objekte dieselbe Anschrift tragen wie eine neue, auch
 * anders geschrieben ("Musterstrasse" neben "Musterstraße", "Musterstr.") oder
 * bis auf Lesefehler ("Barkomistraße" neben "Brakonistraße"). ADR 0228, fuer
 * die Warnung aus ADR 0147.
 *
 * Jedes Objekt, zu dem die neue Anschrift passt. `ohne` ist das Objekt, das
 * gerade bearbeitet wird: es findet sich nie selbst.
 */
export function aehnlicheAnschriften(
  neu: Hausanschrift,
  bestand: readonly (Hauskandidat & { bezeichnung: string })[],
  ohne: string | null = null,
): AehnlicheAnschrift[] {
  const raus: AehnlicheAnschrift[] = [];
  for (const h of bestand) {
    if (ohne !== null && h.id === ohne) continue;
    const v = vergleicheAnschrift(neu, h, { wer: 'Die neue Anschrift' });
    if (v.stufe !== 'passt') continue;
    const gleich = !v.ungefaehr && (v.plz_ort.ortsvergleich?.buchstabengleich ?? true);
    raus.push({ objekt_id: h.id, name: h.bezeichnung, art: gleich ? 'gleich' : 'ungefaehr', satz: v.satz });
  }
  return raus;
}

// --- Sperre und Kennung, ADR 0147 und 0177 -------------------------------------------
//
// **Unveraendert buchstabengleich.** Die Oberflaeche warnt heute nach diesem
// Schluessel (components/objektformular.tsx, app/texte/objektwahl.ts), und ein
// Server, der mehr sperrt, als der Browser warnt, schickt dem Vermieter eine
// Absage, zu der er nie eine Warnung und nie ein Haekchen gesehen hat.
// Umgestellt wird, sobald das Formular die Warnung vom Server holt
// (`aehnlicheAnschriften` ueber POST /api/objekte/anschrift); das ist ein
// offener Punkt in ADR 0228. Bis dahin:
//
// Wann zwei Haeuser an derselben Anschrift stehen. Dieselbe Anschrift liess
// sich beliebig oft anlegen, und nichts im Kern sagte etwas dazu. Zwei Objekte
// mit derselben Anschrift sehen in jeder Liste gleich aus; der Vermieter
// traegt Wohnungen in das eine und Rechnungen zum anderen, und keine Pruefung
// schlaegt an. → Issue #276
//
// **Kein Verbot.** Vorderhaus und Hinterhaus gibt es wirklich. Hier steht nur,
// dass zwei Anschriften dieselbe sind; ob daraus eine Absage folgt, entscheidet
// der Server anhand der Bestaetigung des Vermieters. → ADR 0147

/** Die drei Felder, die eine Anschrift fuer die Sperre ausmachen. */
export type Anschrift = {
  strasse: string;
  hausnummer: string;
  plz: string;
};

/**
 * Die Vergleichsform einer Anschrift fuer die Sperre: getrimmt, ohne Ruecksicht
 * auf Gross- und Kleinschreibung.
 *
 * **Bewusst nicht die Regel oben.** Jene faengt mehr -- "Musterstrasse" und
 * "Musterstraße" sind dort dieselbe Anschrift, "Barkomistraße" ungefaehr die
 * von "Brakonistraße" --, und genau das waere hier noch falsch: die
 * Oberflaeche warnt nach diesem Schluessel (ADR 0147), und ein Server, der
 * mehr abweist, als der Browser warnt, schickt eine Absage ohne Haekchen.
 * Umgestellt wird mit dem Formular (ADR 0228, Offene Punkte).
 */
export function anschriftsschluessel(a: Anschrift): string {
  const teil = (s: string) => s.trim().toLowerCase();
  return `${teil(a.strasse)}|${teil(a.hausnummer)}|${teil(a.plz)}`;
}

/** Stehen zwei Haeuser an derselben Anschrift? Buchstabengleich, fuer die Sperre. */
export function gleicheAnschrift(a: Anschrift, b: Anschrift): boolean {
  return anschriftsschluessel(a) === anschriftsschluessel(b);
}

/**
 * Die Vergleichsform einer Anschrift fuer die Eindeutigkeit in der Datenbank
 * (Migration 0145, ADR 0416, Issue #1320): an einer Anschrift traegt jede
 * Stelle `anschrift_nr` genau ein Haus.
 *
 * Die Regel von oben, soweit sie ohne Lesefehler auskommt: die Strasse als
 * ganze Form aus `zerlegeStrasse` ("Musterstr. 5", "Muster-Straße 5" und
 * "Musterstrasse 5" sind eine), ohne die Punkte eines Umlauts
 * (`ohneUmlautpunkte`, ADR 0364), die Hausnummer nach `hausnummerform`, die
 * Postleitzahl getrimmt und klein. Lesefehler zaehlen nicht: eine Datenbank
 * kann nur gleich oder ungleich.
 *
 * **Dieselbe Rechnung steht als Ausdruck im Index** (Migration 0145), weil
 * nach ADR 0005 keine Datenbankfunktion dazukommt. Wer hier etwas aendert,
 * braucht eine neue Migration; `tests/anschrift.test.ts` haelt die Faelle fest,
 * die beide gleich behandeln muessen.
 */
export function vereinheitlichteAnschrift(a: Anschrift): string {
  const strasse = ohneUmlautpunkte(zerlegeStrasse(a.strasse)?.ganz ?? '');
  const plz = a.plz.trim().toLowerCase();
  return `${strasse}|${hausnummerform(a.hausnummer)}|${plz}`;
}

/** Ein Haus im Bestand, so viel wie die Sperre braucht. */
export type Bestandshaus = Anschrift & {
  bezeichnung: string;
  anschriftNr: number;
};

/**
 * Was an einer Anschrift schon steht — und welche Nummer das naechste Haus
 * dort bekaeme.
 *
 * `naechsteNr` ist die **groesste vergebene plus eins**, nicht die Anzahl plus
 * eins. Die Nummer ist die Stelle eines Hauses und aendert sich nie; wuerde
 * gezaehlt, bekaeme nach dem Entfernen des ersten Hauses das naechste die
 * Nummer des zweiten, das noch steht. → ADR 0147
 *
 * **Die Nummer zaehlt nach der vereinheitlichten Anschrift**, die Sperre nach
 * `regel` (ADR 0416). Sonst bekaeme "Musterstr. 5" neben "Musterstraße 5" die
 * 1, und die Eindeutigkeit der Datenbank (Migration 0145) wiese das Haus ab.
 * `buchstabengleich` ist die Sperre des Objektformulars (siehe oben);
 * `vereinheitlicht` nimmt die Uebernahme eines Vertrags, deren
 * Pruefbildschirm die Absage als Rueckfrage mit Haekchen zeigt.
 */
export function anschriftBelegt(
  neu: Anschrift,
  bestand: readonly Bestandshaus[],
  regel: 'buchstabengleich' | 'vereinheitlicht' = 'buchstabengleich',
): { belegt: Bestandshaus[]; naechsteNr: number } {
  const schluessel = vereinheitlichteAnschrift(neu);
  const gleich = bestand.filter((h) => vereinheitlichteAnschrift(h) === schluessel);
  const belegt = regel === 'vereinheitlicht' ? gleich : bestand.filter((h) => gleicheAnschrift(neu, h));
  const naechsteNr = gleich.reduce((groesste, h) => Math.max(groesste, h.anschriftNr), 0) + 1;
  return { belegt, naechsteNr };
}

/**
 * Welche Haeuser eine Kennung brauchen, um auseinandergehalten zu werden.
 *
 * Seit Migration 0053 duerfen zwei Haeuser an derselben Anschrift stehen
 * (ADR 0147). Die Benennung der Dokumente zieht bis heute nur Strasse und
 * Hausnummer — **beide Haeuser tragen damit denselben Dokumentnamen**, und
 * ADR 0113 wollte mit der Benennung gerade unterscheidbar machen.
 *
 * Zurueck kommen die Kennungen der Haeuser, deren Anschrift **mit mindestens
 * einem anderen geteilt** wird. Ein Haus, das allein an seiner Anschrift
 * steht, ist nicht dabei: eine Kennung, die nichts unterscheidet, ist
 * Rauschen. Dieselbe Ueberlegung wie bei `mehrere_einheiten` in der
 * Belegbenennung — die Einheitenkennung erscheint auch nur, wo es mehr als
 * eine Wohnung gibt.
 *
 * Geteilt heisst hier buchstabengleich, wie bei der Sperre: die Kennung steht
 * an den Namen der Dokumente, und zwei Objekte, die die Sperre fuer
 * verschieden haelt, sollen dort nicht als dasselbe erscheinen. Umgestellt
 * wird mit ihr (ADR 0228, Offene Punkte).
 *
 * **Wie die Kennung aussieht, steht nicht hier.** Diese Funktion sagt `ob`,
 * nicht `wie`. Die Form ist ein Wort im Produkt und gehoert der Oberflaeche.
 * → ADR 0049
 */
export function brauchtKennung<T extends Anschrift & { id: string }>(
  haeuser: readonly T[],
): Set<string> {
  const jeAnschrift = new Map<string, string[]>();
  for (const h of haeuser) {
    const schluessel = anschriftsschluessel(h);
    const liste = jeAnschrift.get(schluessel) ?? [];
    liste.push(h.id);
    jeAnschrift.set(schluessel, liste);
  }
  const brauchen = new Set<string>();
  for (const ids of jeAnschrift.values()) {
    if (ids.length > 1) for (const id of ids) brauchen.add(id);
  }
  return brauchen;
}

/**
 * Der Name je Objekt, wie ihn die Benennung der Dokumente fuehrt (ADR 0113):
 * Strasse und Hausnummer, und die Stelle aus `anschrift_nr` in Klammern
 * dahinter, wo zwei Objekte an derselben Anschrift stehen (`brauchtKennung`,
 * Issue #86). Die Form ist die Vorauswahl aus #292 und keine Festlegung; sie
 * gehoert zu #286 (ADR 0049). Hier steht sie einmal, damit die Liste der
 * Dokumente und der Hinweis auf mehrere passende Objekte dieselben Namen
 * nennen.
 */
export function hausnamen<T extends Anschrift & { id: string; anschrift_nr: number | null }>(
  haeuser: readonly T[],
): Map<string, string> {
  const mitKennung = brauchtKennung(haeuser);
  return new Map(haeuser.map((h) => {
    const gerade = `${h.strasse} ${h.hausnummer}`.trim();
    return [h.id, mitKennung.has(h.id) ? `${gerade} (${h.anschrift_nr})` : gerade];
  }));
}

// --- Die Anschrift, die ein Dokument fuer sein Objekt nennt -----------------------
//
// Issue #794 (Lasse, 2026-10-07): Passt ein Dokument zu keinem Objekt, soll der
// Vermieter in der Liste sehen, welches Haus es nennt, und daraus ein Haus
// anlegen koennen, mit der Anschrift als Ueberschrift. Steht eine solche
// Anschrift da, wird nur sie erkannt, nach derselben Regel wie jede andere
// (`objektfrageAus` in lib/server/belege.ts, Durchsicht #794): sonst waere ein
// Dokument eines fremden Hauses `sicher` das eigene, sobald es an den Vermieter
// in einem seiner Haeuser adressiert ist. In ein neues Haus wird aus ihr
// nichts uebernommen.
//
// Gelesen wird sie nur dort, wo das Dokument selbst sagt, dass hier das Objekt
// steht: in den Feldern der Lesung, die danach fragen, in der Anschrift, die das
// Textmodell fuer das Haus nennt (ADR 0322), oder im Text hinter einer
// Beschriftung wie „Verbrauchsstelle:“ oder „Liegenschaft:“. Eine
// Anschrift ohne Beschriftung kann der Absender oder der Empfaenger sein, und
// ein Haus „Stadtwerkestrasse 1 anlegen“ waere schlechter als keine
// Ueberschrift. Gesetzt beim Bau (ADR 0294, Folgen).

/**
 * Beschriftungen, hinter denen auf Rechnungen, Bescheiden und Abrechnungen die
 * Anschrift des Objekts steht. Gross- und Kleinschreibung egal, Umlaute auch
 * umschrieben. Die laengeren zuerst, damit „Objektanschrift“ nicht als
 * „Objekt“ endet und der Rest als Strasse gelesen wird.
 */
const OBJEKTBESCHRIFTUNG = new RegExp(
  '(?:^|[\\s|*(>#-])(?:'
  + [
    'anschrift des objekts', 'objektanschrift', 'objekt-anschrift', 'mietobjekt', 'verwaltungsobjekt',
    'lage des grundst(?:ü|ue)cks', 'grundst(?:ü|ue)ck', 'grundbesitz',
    'liegenschaft', 'verbrauchsstelle', 'lieferstelle', 'lieferanschrift', 'abnahmestelle',
    'entnahmestelle', 'versorgungsstelle', 'leistungsort', 'leistungsanschrift',
    'wohnungseigent(?:ü|ue)mergemeinschaft', 'eigent(?:ü|ue)mergemeinschaft', 'wohnanlage',
    'geb(?:ä|ae)ude', 'objekt',
  ].join('|')
  + ')(?![\\p{L}])',
  'iu',
);

/** „WEG“ nur in Grossbuchstaben: als Wort ist „Weg“ die Strasse selbst. */
const WEG_BESCHRIFTUNG = /(?:^|[\s|*(>#-])WEG(?![\p{L}])/u;

/** Wo in einer Zeile die erste Beschriftung des Objekts endet. -1: keine. */
function hinterDerBeschriftung(zeile: string): number {
  const enden = [OBJEKTBESCHRIFTUNG.exec(zeile), WEG_BESCHRIFTUNG.exec(zeile)]
    .filter((m): m is RegExpExecArray => m !== null)
    .sort((a, b) => a.index - b.index);
  return enden.length > 0 ? enden[0].index + enden[0][0].length : -1;
}

/** Woerter, die vor einer Zahl stehen und keine Strasse sind. */
const KEINE_STRASSE = new Set([
  'flur', 'flurstueck', 'gemarkung', 'blatt', 'nr', 'nummer', 'seite', 'haus', 'wohnung',
  'we', 'se', 'top', 'einheit', 'konto', 'kunde', 'kunden', 'kundennummer', 'vertrag',
  'vertragsnummer', 'zaehler', 'zaehlernummer', 'jahr', 'objekt', 'liegenschaft', 'stand',
]);

/** Artikel und Vorwoerter, die klein in einem Strassennamen stehen duerfen: „Unter den Linden“. */
const KLEIN_IM_NAMEN = new Set([...VORWOERTER, 'der', 'die', 'das', 'den', 'des', 'dem', 'von', 'vom']);

/**
 * Strasse und Hausnummer am Anfang eines Abschnitts, dahinter vielleicht
 * Postleitzahl und Ort, auch auf der naechsten Zeile. Die Strasse sind bis zu
 * fuenf Woerter vor der Nummer; welche davon es sind, entscheidet
 * `strasseVorDerNummer`.
 */
const STRASSE_NUMMER = /(\p{Lu}[\p{L}.'’-]*(?:[ \t]+[\p{L}.'’-]+){0,4}?)[ \t]+(\d{1,3}(?:[ \t]?[a-z](?![\p{L}]))?(?:[ \t]*[-–/][ \t]*\d{1,3}[a-z]?)?)(?![\d\p{L}]|[.,]\d)/u;
const PLZ_ORT = /^[ \t|]*,?[ \t|]*\n?[ \t|]*(?:D[ \t]*-[ \t]*)?(\d{5})[ \t]+(\p{Lu}[\p{L}.'’]*(?:-\p{Lu}?[\p{L}.'’]*)*(?:[ \t]+(?:a\.[ \t]?|am[ \t]|an[ \t]der[ \t]|im[ \t]|ob[ \t]der[ \t]|bei[ \t])?\p{Lu}[\p{L}.'’]*(?:-[\p{L}.'’]+)*){0,2})/u;
const NACH_DEM_ORT = /^(?:tel|telefon|fax|e-mail|email|www|internet|ust|steuer|iban|bic|konto|datum|seite)\b/i;

/**
 * Ob ein Name ohne bekannte Endung mit einem grossen Wort endet. „Unter den
 * Linden“ ja, „Höhe von“ nicht: ein Vorwort am Ende ist kein Strassenname,
 * sondern der Satz davor („mit einer geographischen Höhe von 464 m“, Issue
 * #1722, ADR 0512).
 */
function endetGross(woerter: readonly string[]): boolean {
  return /^\p{Lu}/u.test(woerter[woerter.length - 1] ?? '');
}

/**
 * Eine Zahl mit einer Einheit dahinter ist keine Hausnummer: „464 m“, „12 l“,
 * „3 t“, „5 g“. Ein Buchstabe direkt an der Zahl („12m“) bleibt eine. ADR 0512.
 */
const MIT_EINHEIT = /^\d{1,3}[ \t]+[mlgt]$/i;

/**
 * Die Woerter vor der Nummer, die die Strasse sind: das kuerzeste Ende mit
 * bekannter Endung („WEG Musterweg“ ist „Musterweg“), oder ein Name, der vorn
 * die Endung oder ein Vorwort traegt („Platz der Republik“, „Am Markt“), sonst
 * alle, wenn jedes Wort gross beginnt oder ein Artikel ist („Grünleswiesen“).
 * Null, wenn es keine Strasse ist („Flur 3“, „Rechnung vom 12“).
 */
function strasseVorDerNummer(woerter: readonly string[]): string | null {
  const keine = (w: string) => KEINE_STRASSE.has(grundform(w).replace(/\.$/, ''));
  // „Flurstück 120“ endet zufaellig auf eine Endung, ist aber keine Strasse.
  if (keine(woerter[woerter.length - 1])) return null;
  for (let i = woerter.length - 1; i >= 0; i--) {
    const teil = woerter.slice(i);
    if (teil.some(keine)) break;
    const form = zerlegeStrasse(teil.join(' '));
    if (!form || !/^\p{Lu}/u.test(teil[0])) continue;
    if (form.art === 'zerlegt' && teil.length === 1) return teil.join(' ');
    if (form.art === 'zerlegt' && teil.slice(1).every((w) => /^\p{Lu}/u.test(w) || KLEIN_IM_NAMEN.has(grundform(w)))) {
      return teil.join(' ');
    }
    if (form.art === 'ganz' && teil.length > 1 && endetGross(teil)) return teil.join(' ');
  }
  const ganz = woerter.every((w, i) => /^\p{Lu}/u.test(w) || (i > 0 && KLEIN_IM_NAMEN.has(grundform(w))))
    && endetGross(woerter) && !woerter.some(keine);
  return ganz && grundform(woerter.join('')).replace(/[^a-z]/g, '').length >= 4 ? woerter.join(' ') : null;
}

/**
 * Die Anschrift auf der ersten nicht leeren Zeile eines Abschnitts, lesbar;
 * Postleitzahl und Ort duerfen auf der Zeile danach stehen. Null, wenn auf der
 * ersten Zeile keine steht: eine Anschrift weiter unten gehoert nicht mehr zur
 * Beschriftung, sie kann der Absender sein.
 */
function anschriftAmAnfang(abschnitt: string, streng = false): string | null {
  const zeilen = abschnitt.split('\n');
  const erste = zeilen.findIndex((z) => z.trim() !== '');
  if (erste < 0) return null;
  // Die erste Stelle der Zeile, die eine Strasse ist: „Wohnung 3, Musterweg 12“.
  let m: RegExpExecArray | null = null;
  let strasse: string | null = null;
  const suche = new RegExp(STRASSE_NUMMER.source, 'gu');
  while (strasse === null && (m = suche.exec(zeilen[erste])) !== null) {
    strasse = MIT_EINHEIT.test(m[2]) ? null : strasseVorDerNummer(m[1].split(/[ \t]+/));
    // Streng: die Zeile beginnt mit der Strasse, nichts davor ausser „WEG“.
    // Sonst kann es „Stadtwerke Hauptstrasse 1“ sein, der Absender.
    if (streng) {
      const davor = zeilen[erste].slice(0, m.index).trim()
        + m[1].slice(0, m[1].length - (strasse?.length ?? 0)).trim();
      if (strasse === null || !(davor === '' || davor === 'WEG')) return null;
    }
  }
  if (m === null || strasse === null) return null;
  const nummer = m[2].replace(/[ \t]+/g, '').replace(/–/g, '-');
  const rest = [zeilen[erste].slice(m.index + m[0].length), ...zeilen.slice(erste + 1)].join('\n');
  const plzOrt = PLZ_ORT.exec(rest);
  let ort = plzOrt ? plzOrt[2].split(/[ \t]+/) : [];
  const stop = ort.findIndex((w) => NACH_DEM_ORT.test(w));
  if (stop >= 0) ort = ort.slice(0, stop);
  const hinten = plzOrt && ort.length > 0 ? `, ${plzOrt[1]} ${ort.join(' ')}` : '';
  return `${strasse} ${nummer}${hinten}`;
}

/** Ein Text ohne die Auszeichnung des Markdowns, die zwischen Beschriftung und Anschrift stehen kann. */
function ohneAuszeichnung(text: string): string {
  return text.replace(/[*_`#]+/g, ' ').replace(/<br\s*\/?>/gi, '\n');
}

/**
 * Die Anschrift des Hauses, wie das Textmodell sie liest (`Objektanschrift` in
 * lib/beleg/art.ts, ADR 0322), so weit die Regel sie braucht. Hier nur der
 * Form nach, damit diese Datei nichts aus lib/beleg/ einlesen muss.
 */
export type TextmodellAnschrift = {
  strasse: string | null;
  hausnummer: string | null;
  plz: string | null;
  ort: string | null;
};

/** „Musterweg 12, 12345 Musterstadt“, oder ohne den hinteren Teil, wenn keine Postleitzahl und kein Ort dabei stehen. */
function anschriftszeile(strasse: string, hausnummer: string, plz: string, ort: string): string {
  const vorn = `${strasse} ${hausnummer}`.trim();
  const hinten = `${plz} ${ort}`.trim();
  return hinten === '' ? vorn : `${vorn}, ${hinten}`;
}

/**
 * Die Anschrift des Objekts, wie ein Dokument sie nennt, lesbar:
 * „Musterweg 12, 12345 Musterstadt“, oder ohne Postleitzahl und Ort, wenn
 * keine dabei stehen. Issue #794.
 *
 * 1. Aus den Feldern der Lesung, wo der Fragebogen nach dem Objekt fragt:
 *    `objekt_strasse` mit Hausnummer, Postleitzahl und Ort (Mietvertrag,
 *    Mieterhoehung, eigene Abrechnung), `liegenschaft` (Messdienst). Liest der
 *    Fragebogen selbst eine, gilt er (ADR 0322).
 * 2. Sonst die Anschrift des Textmodells (`textmodell`, ADR 0322), wenn sie
 *    eine Strasse nennt.
 * 3. Sonst aus dem Text: die erste Anschrift hinter einer Beschriftung des
 *    Objekts, auf derselben Zeile, oder auf der naechsten, wenn diese mit
 *    Strasse und Hausnummer beginnt. Der Rueckfall, wo das Textmodell nichts
 *    hat oder ausgefallen ist.
 *
 * Null, wenn keine Stelle das Objekt nennt. Das heisst nicht, dass das
 * Dokument keine Anschrift traegt, sondern dass keine als die des Objekts
 * gekennzeichnet ist.
 */
export function genannteObjektanschrift(
  gelesen: Record<string, unknown> | null,
  text: string,
  textmodell: TextmodellAnschrift | null = null,
): string | null {
  const feld = (name: string) => (typeof gelesen?.[name] === 'string' ? (gelesen[name] as string).trim() : '');
  if (feld('objekt_strasse') !== '') {
    return anschriftszeile(feld('objekt_strasse'), feld('objekt_hausnummer'), feld('objekt_plz'), feld('objekt_ort'));
  }
  const liegenschaft = feld('liegenschaft');
  if (liegenschaft !== '') {
    const a = anschriftAmAnfang(ohneAuszeichnung(liegenschaft));
    if (a !== null) return a;
  }
  // Das Textmodell fuellt nur die Luecke, wo der Fragebogen keine Anschrift
  // liest (ADR 0322). Ohne Strasse ist es keine Anschrift, mit der ein Haus
  // wiederzuerkennen waere.
  const strasse = (textmodell?.strasse ?? '').trim();
  if (strasse !== '') {
    return anschriftszeile(strasse, textmodell?.hausnummer ?? '', textmodell?.plz ?? '', textmodell?.ort ?? '');
  }

  const zeilen = ohneAuszeichnung(text ?? '').split('\n');
  for (let i = 0; i < zeilen.length; i++) {
    const ende = hinterDerBeschriftung(zeilen[i]);
    if (ende < 0) continue;
    const hinter = zeilen[i].slice(ende).replace(/^[\s:|.\-–>]+/, '');
    // Die Anschrift kann auf der Zeile danach stehen, Postleitzahl und Ort auf
    // der uebernaechsten. Die Zeile danach zaehlt nur, wenn sie mit Strasse und
    // Hausnummer beginnt; sonst kann dort schon der Absender stehen.
    const danach = zeilen.slice(i + 1).filter((z) => z.trim() !== '').slice(0, 2)
      .map((z) => z.replace(/^[\s|>-]+/, ''));
    const a = anschriftAmAnfang([hinter, ...danach].join('\n'), hinter.trim() === '');
    if (a !== null) return a;
  }
  return null;
}
