// Die Abschnitte eines Blattes, und was daraus fuer den Vorschlag folgt.
// ADR 0319, Issue #789.
//
// Eine Hausgeldabrechnung teilt ihre Ausgaben oft selbst ein: „1) Betriebskosten
// (auf Mieter umlegbar nach II. BV)“, „2) Sonstige Kosten“. Der Fragebogen
// liest je Zeile die Ueberschrift, unter der sie steht, und ob diese den
// Abschnitt ausdruecklich als umlegbar bezeichnet. **Das Modell liest nur ab.**
// Was daraus folgt -- welche Zeilen als nicht umlagefaehig vorgeschlagen werden
// und welche Zwischensumme die der umlegbaren Kosten ist --, entscheidet diese
// Datei (Regel 3).
//
// **Die Aussage des Modells wird am Wortlaut nachgelesen.** Die Ueberschrift
// steht woertlich in der Lesung; ob sie „umlegbar“ oder „umlagefaehig“ sagt,
// mit oder ohne „nicht“, laesst sich ohne Modell feststellen. Sagen Modell und
// Wortlaut verschiedenes, ist der Abschnitt unklar, und unklar heisst: kein
// Vorschlag. Ein falscher Vorschlag ist schlechter als keiner (ADR 0214).
//
// **Ob die Ueberschrift rechtlich traegt, ist hier keine Frage.** „Umlegbar
// nach II. BV“ ist eine Aussage der Verwaltung, nicht geprueft. Sie fuehrt nur
// zu einem Vorschlag, den der Vermieter aendern kann; der Katalog und die
// Abrechnung entscheiden weiter (ADR 0319, Punkt 5).
//
// Rein: keine Datenbank, keine Uhr, kein Modell. Nur Addition ganzer Cent,
// keine Division (Regel 1).

import { kostenart } from './katalog.ts';

/** Was die Lesung je Zeile ueber ihren Abschnitt sagt. */
export type Abschnittsangabe = {
  /** Die Ueberschrift, woertlich vom Blatt. */
  wortlaut: string;
  /** Der woertliche Ausschnitt, in dem sie steht, oder null. */
  fundstelle: string | null;
  /** Was das Modell an der Ueberschrift abgelesen hat: ja, nein, keine Aussage. */
  umlegbar: boolean | null;
};

/**
 * Wie das Blatt einen Abschnitt fuehrt.
 *
 * - `umlegbar`: die Ueberschrift nennt ihn ausdruecklich umlegbar oder
 *   umlagefaehig.
 * - `nicht_umlegbar`: sie nennt ihn ausdruecklich nicht umlegbar.
 * - `ohne_angabe`: sie sagt nichts dazu („Sonstige Kosten“).
 * - `unklar`: Modell und Wortlaut, oder die Zeilen untereinander,
 *   widersprechen sich.
 */
export type Abschnittsstand = 'umlegbar' | 'nicht_umlegbar' | 'ohne_angabe' | 'unklar';

type Wortaussage = 'ja' | 'nein' | 'keine' | 'beides';

/** Die Ueberschrift, wie sie verglichen wird: klein, ein Leerzeichen, ohne Rand. */
export function normiereUeberschrift(wortlaut: string): string {
  return wortlaut.toLowerCase().replace(/\s+/g, ' ').trim();
}

// Eine Nummer am Anfang: „1)“, „2.“, „1.1“, „A)“, „II.“. Ziffern auch vor
// einem Leerzeichen, Buchstaben nur vor Punkt oder Klammer: „A Kosten“ ist
// kein Abschnitt A.
const NUMMER = /^\s*(?:(\d+(?:\.\d+)*)(?:[.)]|\s)|([a-z]|[ivxlc]+)[.)])(?!\d)/i;
const FORTSETZUNG = /\b(fortsetzung|forts|uebertrag|übertrag)\b\.?/gi;

/**
 * Woran ein Abschnitt erkannt wird. ADR 0319, Folgen vom 2026-10-07.
 *
 * Fortsetzungen und Wiederholungen derselben Ueberschrift sind derselbe
 * Abschnitt: dieselbe Nummer am Anfang, sonst derselbe Wortlaut ohne
 * Klammerzusatz und ohne „Fortsetzung“, „Forts.“, „Übertrag“. Bis zur
 * Durchsicht war „1) Betriebskosten (Fortsetzung)“ ein eigener Abschnitt ohne
 * Aussage, und seine Zeilen galten als nicht umlegbar.
 *
 * Fasst das zwei Abschnitte zusammen, die Verschiedenes sagen, ist der eine
 * Abschnitt unklar, und unklar heisst kein Vorschlag.
 */
export function abschnittsschluessel(wortlaut: string): string | null {
  const nummer = NUMMER.exec(wortlaut);
  if (nummer) return `#${(nummer[1] ?? nummer[2]).toLowerCase()}`;
  const text = normiereUeberschrift(
    wortlaut.replace(/\([^)]*\)/g, ' ').replace(FORTSETZUNG, ' ').replace(/[^\p{L}\p{N}]+/gu, ' '),
  );
  return text === '' ? null : text;
}

// Ein Wort, das die Umlegbarkeit nennt: umlegbar, umlegen, umlagefähig,
// umzulegen, auch am Ende eines zusammengesetzten Wortes.
const ERWAEHNT = /\p{L}*(?:umleg|umlagef|umzuleg)\p{L}*/gu;
const VERNEINUNG = /^(nicht|kein|keine|keinen|keiner|keines)$/;
// Davor wird ueber hoechstens vier Woerter zurueckgesucht, aber nicht ueber
// ein Komma, ein „und“ oder ein anderes Wort der Umlegbarkeit hinweg.
const GRENZWORT = /^(und|oder|sowie|bzw)$/;
const WORTE_ZURUECK = 4;

/** Ist diese eine Nennung verneint? */
function verneint(t: string, wort: string, von: number): boolean {
  // „Nichtumlagefähige Kosten“: die Verneinung steckt im Wort.
  if (/^nicht-?/.test(wort)) return true;
  // „umlegbar: nein“, „umlagefähig nein“.
  if (/^\s*[:=]?\s*(nein|nicht)\b/.test(t.slice(von + wort.length))) return true;
  // „nicht umlagefähig“, „nicht (voll) umlagefähig“, „nicht nach BetrKV
  // umlagefähig“, „nicht an Mieter umlegbar“, „keine umlagefähigen“.
  const davor = t.slice(0, von).split(/[,;]/).pop() ?? '';
  const woerter = davor.replace(/[()[\]]/g, ' ').split(/[\s-]+/).filter((w) => w !== '');
  for (let i = woerter.length - 1, n = 0; i >= 0 && n < WORTE_ZURUECK; i -= 1, n += 1) {
    const w = woerter[i];
    if (GRENZWORT.test(w) || new RegExp(ERWAEHNT.source, 'u').test(w)) return false;
    if (VERNEINUNG.test(w)) return true;
  }
  return false;
}

/**
 * Was die Ueberschrift selbst sagt, am Wortlaut gelesen und ohne Modell.
 * Nennt sie beides, „umlagefähige und nicht umlagefähige Kosten“, ist das
 * keine Aussage ueber einen Abschnitt.
 */
export function umlegbarLautWortlaut(wortlaut: string): Wortaussage {
  const t = normiereUeberschrift(wortlaut);
  let ja = false;
  let nein = false;
  for (const m of t.matchAll(ERWAEHNT)) {
    if (verneint(t, m[0], m.index)) nein = true;
    else ja = true;
  }
  if (ja && nein) return 'beides';
  if (ja) return 'ja';
  if (nein) return 'nein';
  return 'keine';
}

/** Null heisst: kein Abschnitt. */
function schluesselDer(a: Abschnittsangabe | null | undefined): string | null {
  return a ? abschnittsschluessel(a.wortlaut) : null;
}

/**
 * Je Abschnitt, nach `abschnittsschluessel`, wie das Blatt ihn fuehrt. Alle
 * Zeilen eines Abschnitts muessen dasselbe sagen, sonst ist er unklar.
 */
export function abschnittsstaende(
  angaben: readonly (Abschnittsangabe | null | undefined)[],
): Map<string, Abschnittsstand> {
  const urteile = new Map<string, Set<Abschnittsstand>>();
  for (const a of angaben) {
    const k = schluesselDer(a);
    if (k === null) continue;
    const wort = umlegbarLautWortlaut(a!.wortlaut);
    const modell: Wortaussage = a!.umlegbar === true ? 'ja' : a!.umlegbar === false ? 'nein' : 'keine';
    const urteil: Abschnittsstand = wort !== modell ? 'unklar'
      : wort === 'ja' ? 'umlegbar' : wort === 'nein' ? 'nicht_umlegbar' : 'ohne_angabe';
    urteile.set(k, (urteile.get(k) ?? new Set<Abschnittsstand>()).add(urteil));
  }
  // Eine Fortsetzung ohne Aussage neben ihrem Anfang mit Aussage sagt nichts
  // anderes: „1) Betriebskosten (umlegbar)“ und „1) Betriebskosten
  // (Fortsetzung)“ sind beide umlegbar.
  const staende = new Map<string, Abschnittsstand>();
  for (const [k, u] of urteile) {
    const ohneLeere = u.size > 1 ? new Set([...u].filter((x) => x !== 'ohne_angabe')) : u;
    staende.set(k, ohneLeere.size === 1 ? [...ohneLeere][0] : 'unklar');
  }
  return staende;
}

/**
 * Je Zeile: schlaegt das Blatt fuer sie `nicht_umlagefaehig` vor? ADR 0319,
 * Punkt 3, mit den Folgen vom 2026-10-07.
 *
 * Nur auf einem Blatt, das einen Abschnitt ausdruecklich umlegbar nennt. Dort
 *
 * - jede Zeile eines ausdruecklich nicht umlegbaren Abschnitts;
 * - in einem Abschnitt ohne eigene Aussage nur die Zeilen, deren Kostenart
 *   der Katalog nicht auf „ja“ fuehrt -- nein, Rueckfrage oder keine
 *   Kostenart. „Heizkosten“ oder „Wasser“ als eigener Abschnitt neben den
 *   umlegbaren Betriebskosten bekommen keinen Vorschlag.
 *
 * Nie fuer eine Zeile ohne Ueberschrift, eine Zeile eines unklaren oder
 * umlegbaren Abschnitts, und fuer keine Zeile eines Blattes ohne umlegbaren
 * Abschnitt. `kostenarten` steht parallel zu `angaben`.
 */
export function lautBlattNichtUmlegbar(
  angaben: readonly (Abschnittsangabe | null | undefined)[],
  kostenarten: readonly (string | null)[],
): boolean[] {
  const staende = abschnittsstaende(angaben);
  if (![...staende.values()].includes('umlegbar')) return angaben.map(() => false);
  return angaben.map((a, i) => {
    const k = schluesselDer(a);
    const stand = k === null ? undefined : staende.get(k);
    if (stand === 'nicht_umlegbar') return true;
    if (stand !== 'ohne_angabe') return false;
    const code = kostenarten[i] ?? null;
    return code === null || kostenart(code)?.umlagefaehigkeit !== 'ja';
  });
}

/** Je Zeile: steht sie in einem Abschnitt, den das Blatt umlegbar nennt? */
export function imUmlegbarenAbschnitt(angaben: readonly (Abschnittsangabe | null | undefined)[]): boolean[] {
  const staende = abschnittsstaende(angaben);
  return angaben.map((a) => {
    const k = schluesselDer(a);
    return k !== null && staende.get(k) === 'umlegbar';
  });
}

/**
 * Die Zwischensumme der umlegbaren Kosten laut Blatt, in Cent, oder null.
 * ADR 0319, Punkt 6.
 *
 * Die eines umlegbaren Abschnitts; sind es mehrere, die Summe ihrer
 * Zwischensummen. Null, wenn
 *
 * - kein Abschnitt ausdruecklich umlegbar heisst,
 * - einem umlegbaren Abschnitt seine Zwischensumme fehlt oder er mehrere hat,
 * - eine Zeile ohne Ueberschrift dasteht oder ein Abschnitt unklar ist: dann
 *   ist nicht sicher, welche Zeilen in die Zwischensumme gehoeren, und ein
 *   Vergleich meldete eine Luecke, die keine ist. Genau das war der Anlass.
 */
export function zwischensummeDerUmlegbaren(
  angaben: readonly (Abschnittsangabe | null | undefined)[],
  zwischensummen: readonly { betragCent: number; abschnitt: string | null }[],
): number | null {
  if (angaben.length === 0 || angaben.some((a) => schluesselDer(a) === null)) return null;
  const staende = abschnittsstaende(angaben);
  if ([...staende.values()].includes('unklar')) return null;
  const umlegbar = [...staende].filter(([, s]) => s === 'umlegbar').map(([k]) => k);
  if (umlegbar.length === 0) return null;

  let summe = 0;
  for (const k of umlegbar) {
    const passend = zwischensummen.filter((z) => z.abschnitt !== null && abschnittsschluessel(z.abschnitt) === k);
    if (passend.length !== 1 || !Number.isSafeInteger(passend[0].betragCent)) return null;
    summe += passend[0].betragCent;
  }
  return summe;
}

/**
 * Welche gelesene Zeile zu welcher bestaetigten gehoert, ueber den Betrag.
 * ADR 0319, Folgen vom 2026-10-07 zu Punkt 6. Rein.
 *
 * Beim Bestaetigen traegt eine Position keinen Abschnitt; der Vermieter kann
 * Zeilen entfernen, dazugeben oder umstellen. Zugeordnet wird deshalb der
 * Reihe nach: jede bestaetigte Zeile bekommt die naechste noch freie gelesene
 * mit genau demselben Betrag, gesucht ab der zuletzt vergebenen, dann von
 * vorn. Jeder gelesene Betrag zaehlt einmal. Null heisst: keine gefunden --
 * ein geaenderter Betrag oder eine neue Zeile.
 */
export function ordneNachBetrag(
  gelesen: readonly (number | null)[],
  bestaetigt: readonly (number | null)[],
): (number | null)[] {
  const frei = gelesen.map((b) => b !== null);
  let ab = 0;
  return bestaetigt.map((betrag) => {
    if (betrag === null) return null;
    for (let n = 0; n < gelesen.length; n += 1) {
      const i = (ab + n) % gelesen.length;
      if (frei[i] && gelesen[i] === betrag) {
        frei[i] = false;
        ab = i + 1;
        return i;
      }
    }
    return null;
  });
}
