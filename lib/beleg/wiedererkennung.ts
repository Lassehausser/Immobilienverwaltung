// Welche vorhandene Wohnung ein Mietvertrag meint, und was mit den
// Mietverhaeltnissen geschieht, wenn er dazukommt. ADR 0213.
//
// **Warum es das gibt.** Am 2026-09-25 wurden echte Vertraege eingerichtet,
// und zwei Dinge fielen auf: Vormieter und Nachmieter derselben Wohnung wurden
// zu zwei Wohnungen, und "Brakonistrasse" und "Barkomistrasse" zu zwei
// Haeusern. Bis dahin gab es fuer die Wohnung gar keinen Vorschlag (ADR 0092)
// und fuer das Haus nur bei gleicher Zeichenkette (ADR 0065). Issue #432.
//
// **Das Haus steht nicht mehr hier.** Das Lesen und Vergleichen von Strasse,
// Hausnummer, Postleitzahl und Ort ist seit ADR 0228 (2026-09-30) in
// lib/anschrift.ts, fuer die ganze Anwendung; der Vertrag findet sein Haus
// dort (`findeHaus`), ueber lib/server/wiedererkennung.ts. Den Abstand und die
// Staffel der Lesefehler fuehrt lib/lesefehler.ts.
//
// **Hier rechnet kein Modell** (Regel 3). Verglichen werden Zeichenketten
// gegen einen festen Katalog, der als Tabelle in
// docs/fachwissen/wohnung-wiedererkennen.md steht. Was der Katalog nicht
// kennt, fuehrt zu keinem Vorschlag: er muss nicht vollstaendig sein, weil
// eine Luecke einen verpassten Vorschlag kostet und eine falsche
// Gleichsetzung ein falsches Zusammenlegen.
//
// **Ein Vorschlag und keine Zuordnung.** Was hier herauskommt, sieht der
// Vermieter mit seinem Grund, und erst seine Bestaetigung legt zusammen.
//
// **Seit ADR 0223** (2026-09-29, Issues #465 bis #468): eine Wohnung wird auch
// ueber denselben Mieter oder anschliessende Zeitraeume erkannt, ein
// "n. Geschoss" neben dem gezaehlten OG ist kein Widerspruch mehr, und ein
// ausgezogener Mieter wird an derselben Grenze wie der Einzug eines
// Nachfolgers abgelegt oder nach offenen Rechnungen gefragt.
//
// Rein: keine Datenbank, keine Uhr. Wer "heute" braucht, bekommt es gereicht.

import { grundform } from '../lesefehler.ts';
import type { Wohnungserkennung } from '../vertrag.ts';
import { wohnungsnummerVorDerLage } from './wohnungsnummer.ts';

// --- Lage -------------------------------------------------------------------

/**
 * Eine Lage, in Achsen zerlegt. Verglichen wird Achse fuer Achse, nie der Text
 * als Ganzes. Null an einer Achse heisst: nicht genannt.
 */
export type Lage = {
  gebaeudeteil: string | null;
  /** Ein Schluessel wie `OG1`, bei mehreren Geschossen sortiert mit `+`. */
  geschoss: string | null;
  /** Sortiert mit `+`: "links vorne" ist "vorne links". */
  seite: string | null;
  /** Mit Art: `whg:3`, `we:3`, `nr:3`. */
  nummer: string | null;
  bauform: string | null;
};

const ACHSEN = ['gebaeudeteil', 'geschoss', 'seite', 'nummer', 'bauform'] as const;

/** Geschosswoerter, die eine Zahl brauchen oder tragen koennen. */
const MIT_ZAHL: Record<string, string> = {
  og: 'OG', obergeschoss: 'OG', oberg: 'OG', obergesch: 'OG', obergeschos: 'OG',
  ug: 'UG', untergeschoss: 'UG', untergeschos: 'UG',
  dg: 'DG', dachgeschoss: 'DG', dachg: 'DG', dachgeschos: 'DG',
  // Entschieden am 2026-09-28: Stock und Etage mit Zahl sind das Obergeschoss.
  stock: 'STOCK', stockwerk: 'STOCK', stck: 'STOCK', etage: 'STOCK', et: 'STOCK',
  // "1. Geschoss" bleibt ein eigener Schluessel: manche zaehlen das EG mit.
  geschoss: 'GESCHOSS', ebene: 'GESCHOSS', level: 'GESCHOSS',
};

/** Geschosswoerter, die fuer sich stehen. */
const OHNE_ZAHL: Record<string, string> = {
  eg: 'EG', erdgeschoss: 'EG', erdg: 'EG', erdgeschos: 'EG', parterre: 'EG', part: 'EG',
  dachwohnung: 'DG', dachgeschosswohnung: 'DG', dgwohnung: 'DG',
  souterrain: 'SOUTERRAIN', souterain: 'SOUTERRAIN', soutterrain: 'SOUTERRAIN', sout: 'SOUTERRAIN',
  souterrainwohnung: 'SOUTERRAIN',
  keller: 'KG', kg: 'KG', kellergeschoss: 'KG', kellerwohnung: 'KG',
  tiefparterre: 'TP', tiefpart: 'TP',
  hochparterre: 'HP', hochpart: 'HP', hochpaterre: 'HP', hp: 'HP',
  beletage: 'BEL',
  mezzanin: 'ZG', mezzanine: 'ZG', zwischengeschoss: 'ZG', halbgeschoss: 'ZG',
  sockelgeschoss: 'SOCKEL', gartengeschoss: 'SOCKEL', hanggeschoss: 'SOCKEL',
  mansarde: 'MANSARDE', mansardgeschoss: 'MANSARDE', mansardengeschoss: 'MANSARDE',
  mansardenwohnung: 'MANSARDE',
  spitzboden: 'SPITZBODEN', dachspitz: 'SPITZBODEN',
  dachboden: 'BODEN', speicher: 'BODEN',
  staffelgeschoss: 'STAFFEL',
  attika: 'ATTIKA', attikageschoss: 'ATTIKA',
  penthouse: 'PENTHOUSE', penthaus: 'PENTHOUSE',
};

const SEITE: Record<string, string> = {
  links: 'links', li: 'links', lks: 'links', lk: 'links',
  rechts: 'rechts', re: 'rechts', rts: 'rechts',
  mitte: 'mitte', mittig: 'mitte', mittl: 'mitte', mittlere: 'mitte', mi: 'mitte',
  vorne: 'vorne', vorn: 'vorne', vo: 'vorne',
  hinten: 'hinten', hint: 'hinten', hi: 'hinten',
  strassenseite: 'strassenseite', strassenseitig: 'strassenseite',
  hofseite: 'hofseite', hofseitig: 'hofseite',
  gartenseite: 'gartenseite', gartenseitig: 'gartenseite',
};

/** Einbuchstabige Kuerzel, nur direkt nach einem Geschoss. */
const SEITE_KURZ: Record<string, string> = {
  l: 'links', r: 'rechts', m: 'mitte', v: 'vorne', h: 'hinten',
};

const GEBAEUDETEIL: Record<string, string> = {
  vorderhaus: 'VH', vorderhs: 'VH', vh: 'VH', vordergebaeude: 'VH',
  hinterhaus: 'HH', hinterhs: 'HH', hh: 'HH', hintergebaeude: 'HH', rueckgebaeude: 'HH',
  seitenfluegel: 'SF', seitenfl: 'SF', sf: 'SF',
  quergebaeude: 'QG', qg: 'QG',
  gartenhaus: 'GH', gh: 'GH',
  anbau: 'ANBAU', nebengebaeude: 'ANBAU', remise: 'ANBAU',
};

const BAUFORM: Record<string, string> = {
  maisonette: 'MAISONETTE', maisonettewohnung: 'MAISONETTE', galerie: 'GALERIE',
};

/** Woerter vor einer Wohnungsnummer, mit ihrer Art. */
const NUMMERNART: Record<string, string> = {
  whg: 'whg', wohnung: 'whg', wohnungsnr: 'whg', w: 'whg', app: 'whg',
  appartement: 'whg', apartment: 'whg', apt: 'whg', top: 'whg', einheit: 'whg',
  we: 'we', wohneinheit: 'we',
  nr: 'nr',
};

const ZAHLWOERTER: Record<string, number> = {};
for (const [i, stamm] of ['erst', 'zweit', 'dritt', 'viert', 'fuenft', 'sechst', 'siebt', 'acht', 'neunt', 'zehnt'].entries()) {
  for (const endung of ['e', 'er', 'es', 'en', 'em']) ZAHLWOERTER[stamm + endung] = i + 1;
}

const ROEMISCH: Record<string, number> = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10,
};

const FUELLWOERTER = new Set([
  'im', 'in', 'der', 'die', 'das', 'dem', 'den', 'des', 'gelegen', 'gelegene',
  'gelegenen', 'belegen', 'belegene', 'befindlich', 'befindliche', 'lage',
  'seite', 'ausgebaut', 'ausgebautes', 'ausgebauten', 'ausgebaute',
]);

/** Woerter, die das Zusammenziehen getrennter Silben erlauben. */
const LEXIKON = new Set([
  ...Object.keys(MIT_ZAHL), ...Object.keys(OHNE_ZAHL), ...Object.keys(SEITE),
  ...Object.keys(GEBAEUDETEIL), ...Object.keys(BAUFORM), 'wohnung',
]);

type Wort = { t: string; zahl: number | null; buchstabe: string };

function woerter(text: string): Wort[] {
  const roh = grundform(text).match(/\d+[a-z](?![a-z])|\d+\.?|[a-z]+\.?/g) ?? [];
  const liste: Wort[] = roh.map((w) => {
    const t = w.replace(/\.$/, '');
    const m = /^(\d+)([a-z]?)$/.exec(t);
    return m ? { t, zahl: Number(m[1]), buchstabe: m[2] } : { t, zahl: null, buchstabe: '' };
  });

  // Getrennte Silben der Texterkennung wieder zusammen: "Erd- geschoss",
  // "U.G.", "Bel-Etage". Nur, wenn das zusammengezogene Wort bekannt ist und
  // das erste allein nicht.
  const aus: Wort[] = [];
  for (let i = 0; i < liste.length; i++) {
    const w = liste[i];
    const n = liste[i + 1];
    if (n && w.zahl === null && n.zahl === null && LEXIKON.has(w.t + n.t)
      && (!LEXIKON.has(w.t) || w.t.length === 1)) {
      aus.push({ t: w.t + n.t, zahl: null, buchstabe: '' });
      i++;
      continue;
    }
    aus.push(w);
  }
  return aus;
}

/**
 * Zerlegt eine gelesene Lage in Achsen. ADR 0213, Punkt 2; die Tabellen
 * stehen in docs/fachwissen/wohnung-wiedererkennen.md, Abschnitt 2.
 *
 * `etage` ist das zweite Feld der Lesung, das Geschoss allein. Beide werden
 * zerlegt und vereinigt; nennen beide ein Geschoss und widersprechen sich,
 * ist die Lage nicht lesbar. Kein Widerspruch ist ein "n. Geschoss" neben dem
 * n. oder (n-1). OG: das andere Feld sagt dann, wie gezaehlt ist
 * (`geschossAufgeloest`, ADR 0223).
 *
 * **Null heisst: nicht lesbar**, und dann gibt es keinen Vorschlag. Das ist
 * der Fall, sobald ein Wort uebrig bleibt, das der Katalog nicht kennt ("EG,
 * Laden"), eine Zahl ohne Bezug dasteht, oder gar nichts genannt ist.
 */
export function zerlegeLage(lage: string | null | undefined, etage?: string | null): Lage | null {
  // Eine vorangestellte Wohnungsnummer ist keine Etage (ADR 0390): "19 2.OG
  // links" ist das 2. OG links der Wohnung 19, nicht das 19. und das 2. OG.
  // Nur mehrstellig und vor einem gezaehlten Geschoss; die Nummer selbst
  // erkennt `erkenneWohnung` getrennt (`GeleseneLage.nummer`).
  if (lage) lage = lage.replace(/^\s*\d{2,4}\s+(?=\d{1,2}\s*\.)/, '');
  const a = lage ? zerlegeEine(lage) : null;
  const b = etage ? (etageAlsZahl(etage) ?? zerlegeEine(etage)) : null;
  if (lage && a === null) return null;
  if (etage && b === null) return null;
  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;

  const vereint: Lage = { ...a };
  for (const achse of ACHSEN) {
    if (b[achse] === null) continue;
    if (vereint[achse] !== null && vereint[achse] !== b[achse]) {
      const geloest = achse === 'geschoss' ? geschossAufgeloest(vereint[achse]!, b[achse]!) : null;
      if (geloest === null) return null;
      vereint[achse] = geloest;
      continue;
    }
    vereint[achse] = b[achse];
  }
  return vereint;
}

/**
 * Ein "n. Geschoss" neben einem gezaehlten Geschoss. Der Schluessel
 * `GESCHOSS` steht fuer sich, weil manche das EG als erstes Geschoss zaehlen
 * und manche nicht (docs/fachwissen/wohnung-wiedererkennen.md, 2.2): das
 * n. Geschoss ist das n. OG oder das (n-1). OG, beim ersten das EG. Nennt das
 * andere Feld derselben Beschreibung eines davon, sagt es, wie gezaehlt ist,
 * und das gezaehlte gilt. Sonst null.
 *
 * Anlass am 2026-09-29: eine Einheit "1 Geschoss mitte" mit der Etage "1. OG"
 * war nicht zu zerlegen und konnte keinem spaeteren Vertrag mehr vorgeschlagen
 * werden. ADR 0223.
 */
function geschossAufgeloest(x: string, y: string): string | null {
  const geschoss = /^GESCHOSS(\d+)$/;
  const [g, anderes] = geschoss.test(x) ? [x, y] : geschoss.test(y) ? [y, x] : [null, null];
  if (g === null || anderes === null) return null;
  const n = Number(geschoss.exec(g)![1]);
  const moeglich = [`OG${n}`, n === 1 ? 'EG' : `OG${n - 1}`];
  return moeglich.includes(anderes) ? anderes : null;
}

/**
 * Das Feld Etage der Stammdaten traegt oft nur eine Zahl. "2" ist dort die
 * zweite Etage, also das 2. OG (wie "2. Etage", entschieden am 2026-09-28),
 * "0" das Erdgeschoss und "-1" das Untergeschoss. Andere Zahlen sagen nichts.
 */
function etageAlsZahl(etage: string): Lage | null {
  const m = /^\s*(-?\d+)\.?\s*$/.exec(etage);
  if (!m) return null;
  const n = Number(m[1]);
  const geschoss = n > 0 ? `OG${n}` : n === 0 ? 'EG' : n === -1 ? 'UG' : null;
  if (!geschoss) return null;
  return { gebaeudeteil: null, geschoss, seite: null, nummer: null, bauform: null };
}

function zerlegeEine(text: string): Lage | null {
  const liste = woerter(text);
  const geschosse: string[] = [];
  const seiten = new Set<string>();
  let gebaeudeteil: string | null = null;
  let nummer: string | null = null;
  let bauform: string | null = null;

  let offen: number[] = [];
  /** Ein Geschosswort, das noch eine nachgestellte Zahl nehmen kann: "OG 1". */
  let ohneZahl: string | null = null;
  let nachGeschoss = false;
  let seitePendent: string | null = null;

  const setzeGebaeudeteil = (wert: string): boolean => {
    if (gebaeudeteil !== null && gebaeudeteil !== wert) return false;
    gebaeudeteil = wert;
    return true;
  };

  for (let i = 0; i < liste.length; i++) {
    const w = liste[i];
    const naechstes = liste[i + 1];
    const warNachGeschoss: boolean = nachGeschoss;
    nachGeschoss = false;

    if (w.zahl !== null) {
      if (ohneZahl !== null && w.buchstabe === '') {
        geschosse.push(geschossschluessel(ohneZahl, w.zahl));
        ohneZahl = null;
        nachGeschoss = true;
        continue;
      }
      if (w.buchstabe !== '') return null;
      offen.push(w.zahl);
      continue;
    }

    const t = w.t;

    // "OG II": eine mehrstellige roemische Ziffer darf nachstehen. Ein
    // einzelnes "v." hinter dem Geschoss ist dagegen "vorne".
    if (ohneZahl !== null && t.length > 1 && t in ROEMISCH) {
      geschosse.push(geschossschluessel(ohneZahl, ROEMISCH[t]));
      ohneZahl = null;
      nachGeschoss = true;
      continue;
    }
    // Ein Wort, das die nachgestellte Zahl nicht bekommen hat.
    if (ohneZahl !== null) {
      if (!schliesseOhneZahl()) return null;
    }

    if (t in ZAHLWOERTER && naechstes && naechstes.t in MIT_ZAHL) {
      offen.push(ZAHLWOERTER[t]);
      continue;
    }
    // Roemische Ziffern nur unmittelbar vor einem Geschosswort; mehrstellige
    // auch dahinter ("OG II"). Ein einzelnes "v." hinter dem Geschoss ist
    // "vorne".
    if (t in ROEMISCH && naechstes && naechstes.t in MIT_ZAHL) {
      offen.push(ROEMISCH[t]);
      continue;
    }

    if (t in MIT_ZAHL) {
      const schluessel = MIT_ZAHL[t];
      // "DG Geschoss", "DG Etage": das zweite Wort sagt nichts mehr. "Etage"
      // nur, wenn keine Zahl folgt: "EG Etage 1" ist EG und 1. OG (Durchsicht
      // 2 zu E2).
      const zahlFolgt = naechstes !== undefined
        && (naechstes.zahl !== null || (naechstes.t.length > 1 && naechstes.t in ROEMISCH));
      if ((schluessel === 'GESCHOSS' || (schluessel === 'STOCK' && !zahlFolgt))
        && offen.length === 0 && warNachGeschoss) {
        nachGeschoss = true;
        continue;
      }
      if (offen.length) {
        for (const z of offen) geschosse.push(geschossschluessel(schluessel, z));
        offen = [];
        nachGeschoss = true;
        continue;
      }
      ohneZahl = schluessel;
      nachGeschoss = true;
      continue;
    }

    // "0. Erdgeschoss" ist das Erdgeschoss, wie "0. Dachgeschoss" das
    // Dachgeschoss ist (`geschossschluessel`): eine Null zaehlt kein Geschoss.
    // Nur vor einem Wort fuer das Erdgeschoss; "2. Erdgeschoss" bleibt
    // unlesbar. Bis zum 2026-10-14 fand "0. Erdgeschoss" die Wohnung "EG"
    // nicht (ADR 0356, Issue #1029).
    if (offen.length === 1 && offen[0] === 0 && OHNE_ZAHL[t] === 'EG') {
      offen = [];
      geschosse.push('EG');
      nachGeschoss = true;
      continue;
    }

    if (offen.length && !(t === 'und' || t === 'u')) return null;

    if (t in OHNE_ZAHL) {
      geschosse.push(OHNE_ZAHL[t]);
      nachGeschoss = true;
      continue;
    }

    if ((t === 'linker' || t === 'linke' || t === 'rechter' || t === 'rechte')
      && naechstes && GEBAEUDETEIL[naechstes.t] === 'SF') {
      seitePendent = t.startsWith('l') ? 'links' : 'rechts';
      continue;
    }

    if (t in GEBAEUDETEIL) {
      let wert = GEBAEUDETEIL[t];
      if (wert === 'SF') {
        const seite = seitePendent
          ?? (naechstes && (SEITE[naechstes.t] === 'links' || SEITE[naechstes.t] === 'rechts')
            ? SEITE[naechstes.t] : null);
        if (seite) {
          wert = `SF-${seite}`;
          if (!seitePendent) i++;
        }
        seitePendent = null;
      }
      if (!setzeGebaeudeteil(wert)) return null;
      continue;
    }

    if (t in SEITE) {
      seiten.add(SEITE[t]);
      nachGeschoss = warNachGeschoss;
      continue;
    }
    if (t in SEITE_KURZ && warNachGeschoss) {
      seiten.add(SEITE_KURZ[t]);
      nachGeschoss = true;
      continue;
    }

    if (t in BAUFORM) {
      bauform = BAUFORM[t];
      continue;
    }

    if (t in NUMMERNART) {
      let j = i + 1;
      if (liste[j]?.t === 'nr') j++;
      const zahl = liste[j];
      if (zahl && zahl.zahl !== null) {
        if (nummer !== null) return null;
        nummer = `${NUMMERNART[t]}:${zahl.zahl}${zahl.buchstabe}`;
        i = j;
        continue;
      }
      // "Wohnung", "DG-Whg." ohne Nummer sagen nichts.
      if (t === 'wohnung' || t === 'whg') continue;
      return null;
    }

    if (t === 'und' || t === 'u') continue;
    if (FUELLWOERTER.has(t)) continue;

    // Ein Wort, das der Katalog nicht kennt.
    return null;
  }

  if (ohneZahl !== null && !schliesseOhneZahl()) return null;
  if (offen.length) return null;
  if (seitePendent) return null;

  if (!geschosse.length && !seiten.size && !gebaeudeteil && !nummer && !bauform) return null;

  const geschoss = geschosse.length ? [...new Set(geschosse)].sort().join('+') : null;
  return {
    gebaeudeteil,
    geschoss,
    seite: seiten.size ? [...seiten].sort().join('+') : null,
    nummer,
    bauform,
  };

  /** Ein Geschosswort ohne Zahl: "OG", "UG", "DG" stehen fuer sich, "Stock" nicht. */
  function schliesseOhneZahl(): boolean {
    const s = ohneZahl;
    ohneZahl = null;
    if (s === 'OG' || s === 'UG' || s === 'DG') {
      geschosse.push(s);
      return true;
    }
    return false;
  }
}

function geschossschluessel(wort: string, zahl: number): string {
  // Eine Null zaehlt kein Geschoss (2026-10-05, Durchsicht 1 zu E2): "0.
  // Dachgeschoss" ist das Dachgeschoss, "0. UG" das Untergeschoss, und "0.
  // OG", "0. Etage", "0. Geschoss" sind das Erdgeschoss, wie die Zahl 0 im
  // Feld Etage (`etageAlsZahl`). Am echten Blatt stand "0. Dachgeschoss,
  // rechts" fuer die Wohnung "DG Geschoss-rechts".
  if (zahl === 0) {
    if (wort === 'DG' || wort === 'UG') return wort;
    if (wort === 'OG' || wort === 'STOCK' || wort === 'GESCHOSS') return 'EG';
  }
  // "1. Stock" und "1. Etage" sind das 1. OG. Entschieden am 2026-09-28.
  if (wort === 'STOCK') return `OG${zahl}`;
  return `${wort}${zahl}`;
}

/**
 * Ob zwei Lagen dieselbe Wohnung meinen: jede Achse, die eine nennt, muss auch
 * die andere nennen, mit demselben Wert. "UG" ist nicht "UG links" -- die
 * fehlende Angabe ist genau die, die zwei Wohnungen unterscheiden wuerde.
 */
export function gleicheLage(a: Lage, b: Lage): boolean {
  return ACHSEN.every((achse) => a[achse] === b[achse]);
}

/** Ob `fein` dieselbe Lage genauer beschreibt: "UG links" gegenueber "UG". */
export function genauer(fein: Lage, grob: Lage): boolean {
  let mehr = false;
  for (const achse of ACHSEN) {
    if (grob[achse] !== null && grob[achse] !== fein[achse]) return false;
    if (grob[achse] === null && fein[achse] !== null) mehr = true;
  }
  return mehr;
}

/**
 * Ob zwei Lagen einander nicht widersprechen. Schwaecher als `gleicheLage`
 * und kein Grund fuer einen Vorschlag: jede Achse, die **beide** nennen, muss
 * zusammenpassen -- gleich, oder die eine Menge in der anderen ("links" in
 * "links vorne", "EG" in "EG + 1. OG"), oder ein "n. Geschoss" neben dem n.
 * oder (n-1). OG. Was nur eine Seite nennt, zaehlt nicht.
 *
 * "DG" und "DG mitte" widersprechen sich nicht, "DG" und "1. OG" schon.
 * Gebraucht, wo ein anderes Zeichen als die Lage eine Einheit nennt -- ein
 * Mieter, ein anschliessender Zeitraum -- und wo gewarnt wird, bevor eine
 * zweite Einheit derselben Lage entsteht. ADR 0223.
 */
export function vereinbareLage(a: Lage, b: Lage): boolean {
  return ACHSEN.every((achse) => achseVereinbar(achse, a[achse], b[achse]));
}

/** Eine Achse aus `vereinbareLage`: nicht genannt, gleich, oder die eine Menge in der anderen. */
function achseVereinbar(achse: (typeof ACHSEN)[number], x: string | null, y: string | null): boolean {
  if (x === null || y === null || x === y) return true;
  if (achse === 'geschoss' && geschossAufgeloest(x, y) !== null) return true;
  if (achse === 'seite') return seitenVereinbar(x.split('+'), y.split('+'));
  const xs = x.split('+');
  const ys = y.split('+');
  return xs.every((w) => ys.includes(w)) || ys.every((w) => xs.includes(w));
}

/**
 * Die Seiten im Geschoss in Gruppen, die je fuer sich verglichen werden: von
 * links nach rechts, von vorne nach hinten, und zu welcher Seite des Hauses.
 * "links vorne" nennt zwei Gruppen, "Mitte links" eine.
 */
const SEITENGRUPPEN: readonly (readonly string[])[] = [
  ['links', 'mitte', 'rechts'],
  ['vorne', 'hinten'],
  ['strassenseite', 'hofseite', 'gartenseite'],
];

/**
 * Ob zwei Seitenangaben einander nicht widersprechen, Gruppe fuer Gruppe.
 * Eine Gruppe, die nur eine Seite nennt, zaehlt nicht: "links" und "links
 * vorne" widersprechen sich nicht.
 *
 * **Von links nach rechts ist "Mitte links" eine eigene Stelle** (ADR 0390,
 * Issue #936): in einem Haus mit vier Wohnungen je Geschoss sind "links" und
 * "Mitte links" zwei Wohnungen, und bis zum 2026-10-16 lag "links" als Menge
 * in "links + Mitte" und widersprach nicht. Zwoelf von dreizehn Vertraegen
 * eines Hauses bekamen so die Nachbarwohnung als Kandidatin. Nur die Mitte
 * allein darf in der genaueren Angabe liegen: "Mitte" und "Mitte links"
 * widersprechen sich nicht, dort bleibt es eine Frage. In den anderen Gruppen
 * gilt die Menge wie bisher.
 */
function seitenVereinbar(xs: readonly string[], ys: readonly string[]): boolean {
  return SEITENGRUPPEN.every((gruppe) => {
    const a = xs.filter((w) => gruppe.includes(w));
    const b = ys.filter((w) => gruppe.includes(w));
    if (a.length === 0 || b.length === 0) return true;
    const [klein, gross] = a.length <= b.length ? [a, b] : [b, a];
    if (!klein.every((w) => gross.includes(w))) return false;
    if (klein.length === gross.length) return true;
    // Zwei der vier Stellen sind sicher verschieden; jede andere Menge ("Mitte"
    // allein, "links und rechts") ist unklar und bleibt eine Frage
    // (Durchsicht zu ADR 0390, Befund 7).
    return gruppe[0] !== 'links' || !(stelleVonLinks(klein) && stelleVonLinks(gross));
  });
}

/** Ob eine Seitenmenge eine der vier Stellen ist: links, Mitte links, Mitte rechts, rechts. */
function stelleVonLinks(seiten: readonly string[]): boolean {
  const s = [...seiten].sort().join('+');
  return s === 'links' || s === 'rechts' || s === 'links+mitte' || s === 'mitte+rechts';
}

/**
 * Ob zwei Lagen sich **eindeutig** widersprechen: ein anderes Geschoss, eine
 * andere Seite, ein anderer Gebaeudeteil, oder eine andere Wohnungsnummer
 * derselben Art ("Whg. 3" und "Whg. 4"). Schmaler als `!vereinbareLage`:
 * zwei Arten der Nummer ("WE 3" und "Whg. 3") oder eine Bauform sagen nicht
 * sicher, dass es zwei Wohnungen sind. Rein.
 *
 * Lasse, 2026-10-07 (#740): eine solche Einheit ist beim Anlegen keine
 * Kandidatin. "EG links" im Vertrag und im Objekt nur "DG" ist eine neue
 * Wohnung; eine Frage, deren Antwort immer "neu" ist, ist Laerm.
 */
export function widersprechenEindeutig(a: Lage, b: Lage): boolean {
  if ((['gebaeudeteil', 'geschoss', 'seite'] as const).some((achse) => !achseVereinbar(achse, a[achse], b[achse]))) return true;
  if (a.nummer === null || b.nummer === null || a.nummer === b.nummer) return false;
  return a.nummer.split(':')[0] === b.nummer.split(':')[0];
}

/** Ob beide Lagen mindestens eine Achse nennen. Ohne das sagt `vereinbareLage` nichts. */
export function nennenBeide(a: Lage, b: Lage): boolean {
  return ACHSEN.some((achse) => a[achse] !== null && b[achse] !== null);
}

// --- Wohnung ----------------------------------------------------------------

export type Wohnungskandidat = {
  id: string;
  bezeichnung: string;
  etage: string | null;
};

export type Wohnungsvorschlag = {
  einheit_id: string;
  satz: string;
};

/**
 * Welche vorhandene Wohnung eines Hauses die gelesene Lage meint.
 * ADR 0213, Punkt 2.
 *
 * Kein Vorschlag, wenn die Lage nicht lesbar ist, wenn keine oder mehr als
 * eine Wohnung passt, oder wenn im Haus neben dem Treffer eine genauere
 * Fassung derselben Lage steht ("UG" neben "UG links").
 *
 * **Seit Issue #740 ein Schritt der einen Regel** (`erkenneWohnung`, Fall 4)
 * und keine eigene: wer wissen will, welche Einheit gemeint ist, fragt
 * `erkenneWohnung`.
 */
export function schlageWohnungVor(
  lage: string | null | undefined,
  etage: string | null | undefined,
  einheiten: readonly Wohnungskandidat[],
): Wohnungsvorschlag | null {
  const gelesen = zerlegeLage(lage, etage);
  if (!gelesen) return null;

  const zerlegt = einheiten.map((e) => ({ e, l: zerlegeLage(e.bezeichnung, e.etage) }));
  const treffer = zerlegt.filter((z) => z.l !== null && gleicheLage(gelesen, z.l));
  if (treffer.length !== 1) return null;
  const eine = treffer[0];
  if (zerlegt.some((z) => z !== eine && z.l !== null && genauer(z.l, gelesen))) return null;

  const gelesenText = [lage, etage].filter(Boolean).join(', ');
  return {
    einheit_id: eine.e.id,
    satz: `Die Lage „${gelesenText}“ passt zur vorhandenen Einheit „${eine.e.bezeichnung}“.`,
  };
}

// --- Die eine Regel fuer die Wohnung, ADR 0294 --------------------------------

/** Eine Einheit des Objekts, so viel wie die Erkennung braucht. */
export type Wohnungszeile = {
  id: string;
  bezeichnung: string;
  etage?: string | null;
  /** Nur fuer ein Dokument ohne Lage, beim Zuordnen: die einzige vermietete. */
  wird_vermietet?: boolean;
  /** Die Wohnungsnummer des Vermieters (ADR 0340), wo eine bekannt ist. ADR 0390. */
  wohnungsnummer?: string | null;
};

/**
 * Wofuer erkannt wird, und wie das Dokument im Satz heisst.
 *
 * `zweck` wie beim Objekt (`Suchoptionen.zweck` in lib/anschrift.ts):
 * `anlegen`, wo aus dem Dokument eine Einheit entstehen kann (der
 * Mietvertrag), `zuordnen`, wo nie eine entsteht (Abrechnung, Messdienst).
 * Beim Zuordnen ist die Regel an zwei Stellen nachgiebiger, beim Anlegen
 * nicht, weil dort ein falscher Treffer zwei Mietverhaeltnisse in eine
 * Einheit legt: die einzige Einheit des Objekts, der die Lage nicht
 * widerspricht, und eine Nutzernummer vor der Lage sind beim Zuordnen sicher,
 * beim Anlegen nur der naechstliegende Kandidat.
 *
 * `wo` beginnt den Satz zur Abweichung: "Im Vertrag", "Auf der Abrechnung".
 */
export type Wohnungssuche = { zweck: 'anlegen' | 'zuordnen'; wer: string; wo: string };

/**
 * Die gelesene Lage eines Dokuments: Bezeichnung und, wo es sie gibt, das
 * Geschoss allein. Seit ADR 0390 dazu die Wohnungsnummer des Vermieters
 * (`nummer`), nur beim Mietvertrag.
 */
export type GeleseneLage = { bezeichnung: string | null | undefined; etage?: string | null; nummer?: string | null };

/**
 * Eine Wohnungsnummer zum Vergleichen: ohne Leerraum, klein, ohne fuehrende
 * Nullen ("09" ist "9", "3 a" ist "3a"). Leer, wo keine steht. Rein.
 */
export function nummernform(nummer: string | null | undefined): string {
  return (nummer ?? '').toLowerCase().replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
}

/**
 * Eine Bezeichnung zum Vergleichen der Zeichen: Grundform, jede Folge von
 * Leer- und Satzzeichen ein Leerzeichen. "DG-rechts" ist "DG rechts", aber
 * ein Trennzeichen zwischen Ziffern bleibt eine Grenze: "2.1" ist nicht
 * "21", "1-1" nicht "11" (Durchsicht zu #740; so trennt auch `vergleichsform`
 * in lib/beleg/zuordnung.ts).
 */
function textform(text: string | null | undefined): string {
  return grundform(text ?? '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Bezeichnung und Etage in einer Zeile, wie sie im Satz stehen. */
function lagetext(bezeichnung: string | null | undefined, etage: string | null | undefined): string {
  return [bezeichnung, etage].map((t) => (t ?? '').trim()).filter((t) => t !== '').join(', ');
}

/**
 * Die Nutzernummer eines Messdienstes vor der Lage: "5-DG rechts" ist die
 * Lage "DG rechts" hinter der Nummer 5 (Issue #685). Nur die Form Zahl,
 * Bindestrich, Wort: als Geschoss steht "1. OG", "1.OG", "1OG" oder "OG 1"
 * im Katalog (docs/fachwissen/wohnung-wiedererkennen.md, 2.2), "1-OG" nicht.
 * Nur auf der Seite des Dokuments. Null, wo die Form nicht vorliegt.
 */
function ohneNutzernummer(bezeichnung: string | null | undefined): { nummer: string; rest: string } | null {
  // Seit ADR 0340 dieselbe Regel wie beim Anlegen: auch "20 DG rechts".
  const getrennt = wohnungsnummerVorDerLage(bezeichnung);
  return getrennt ? { nummer: getrennt.nummer, rest: getrennt.lage } : null;
}

/**
 * Welche Einheit eines Objekts ein Dokument meint. **Die eine Regel fuer die
 * Wohnung** (ADR 0294, Issue #740): Mietvertrag, eigene Abrechnung,
 * Abloesung, Direktzuordnung und Messdienst fragen alle sie. Rein.
 *
 * Der Reihe nach, der erste Fall, der greift:
 *
 * 1. **Das Objekt hat keine Einheit:** nicht sicher ohne Kandidat, "neu
 *    anlegen" ist vorzuwaehlen (Lasse, 2026-10-05). Ebenso beim Anlegen, wenn
 *    jede Einheit eindeutig widerspricht (Fall 6).
 * 2. **Das Dokument nennt keine Lage:** beim Zuordnen die einzige vermietete
 *    Einheit sicher; sonst die einzige Einheit als Kandidat, oder mehrere.
 * 3. **Die Bezeichnung ist dieselbe** bis auf Gross- und Kleinschreibung,
 *    Leer- und Satzzeichen (ein Trennzeichen zwischen Ziffern bleibt eine
 *    Grenze), und die Etage widerspricht nicht: genau eine ist sicher,
 *    mehrere sind mehrere, ausser eine steht Zeichen fuer Zeichen da.
 * 4. **Die Lage ist dieselbe** (`schlageWohnungVor`, ADR 0213 Punkt 2): sicher.
 * 5. **Beim Zuordnen** die einzige Einheit des Objekts, wenn beide Lagen
 *    lesbar sind, eine Achse gemeinsam nennen und keine widerspricht: sicher,
 *    mit der Abweichung daneben. Ebenso die Lage hinter einer Nutzernummer
 *    (`ohneNutzernummer`), wenn sie genau einer Einheit gleicht.
 * 6. **Sonst die naechstliegende, nie keine.** Zuerst die Lage hinter einer
 *    Nutzernummer, dann Einheiten, deren Lage nicht widerspricht und eine
 *    Achse mit der gelesenen teilt ("DG" und "DG mitte"), dann solche, die
 *    sich nicht vergleichen lassen ("Wohnung 3" und "1. OG links", oder eine
 *    Lage, die der Katalog nicht kennt), zuletzt solche, deren Lage
 *    widerspricht. Ist es eine, ist sie der Kandidat (nicht sicher, mit beiden
 *    Werten); sind es mehrere gleich nahe, ist die Antwort `mehrere`.
 *    **Beim Anlegen** ist eine Einheit, deren Lage eindeutig widerspricht
 *    (`widersprechenEindeutig`), keine Kandidatin; bleibt keine, ist die
 *    Antwort nicht sicher ohne Kandidat, und "neu anlegen" ist der Vorschlag
 *    (Lasse, 2026-10-07).
 *
 * **Seit ADR 0390** zaehlt vor allem die Wohnungsnummer des Vermieters
 * (`GeleseneLage.nummer`, `Wohnungszeile.wohnungsnummer`): eine Einheit mit
 * anderer Nummer ist keine Kandidatin, auch bei gleicher Lage; bleibt keine,
 * ist "neu anlegen" der Vorschlag. Dieselbe Nummer macht nichts sicher, haelt
 * aber eine Einheit, deren Lage widerspricht, als naechstliegende offen.
 *
 * Was der Katalog nicht kennt, ist damit nicht sicher und nicht fremd
 * (ADR 0294, Punkt 1): lieber nachfragen als still neu anlegen. Mieter und
 * Zeitraum zaehlen hier nicht; beim Vertrag bestaetigen sie danach eine
 * Einheit, die die Lage zulaesst (`schlageWohnungUeberMieterVor`, ADR 0223).
 */
export function erkenneWohnung(
  gelesen: GeleseneLage,
  alle: readonly Wohnungszeile[],
  suche: Wohnungssuche,
): Wohnungserkennung {
  const sonst: Wohnungserkennung['sonst'] = suche.zweck === 'anlegen' ? 'neu_anlegen' : 'anderes_waehlen';
  const blatt = lagetext(gelesen.bezeichnung, gelesen.etage);
  const imBestand = (e: Wohnungszeile) => lagetext(e.bezeichnung, e.etage) || e.bezeichnung;
  const sicher = (e: Wohnungszeile, satz: string, abweichend = false): Wohnungserkennung => ({
    antwort: 'sicher', kandidat: e.id, kandidaten: [], satz,
    abweichungen: abweichend ? [{ feld: 'lage', gelesen: blatt, bestand: imBestand(e) }] : [],
    bestaetigt: abweichend ? [] : ['lage'], berichtigen: false, sonst,
  });
  const nichtSicher = (e: Wohnungszeile, satz: string): Wohnungserkennung => ({
    antwort: 'nicht_sicher', kandidat: e.id, kandidaten: [], satz,
    abweichungen: [{ feld: 'lage', gelesen: blatt, bestand: imBestand(e) }],
    bestaetigt: [], berichtigen: false, sonst,
  });
  const mehrere = (liste: readonly Wohnungszeile[], satz: string): Wohnungserkennung => ({
    antwort: 'mehrere', kandidat: null, kandidaten: liste.map((e) => e.id), satz,
    abweichungen: [], bestaetigt: [], berichtigen: false, sonst,
  });

  // 1. Keine Einheit im Objekt.
  if (alle.length === 0) {
    return {
      antwort: 'nicht_sicher', kandidat: null, kandidaten: [], satz: 'Im Objekt ist noch keine Einheit angelegt.',
      abweichungen: [], bestaetigt: [], berichtigen: false, sonst,
    };
  }

  // Die Wohnungsnummer des Vermieters (ADR 0390, Issue #936): eine andere
  // Nummer heisst sicher eine andere Einheit, und eine solche ist keine
  // Kandidatin, auch nicht bei gleicher Lage. Dieselbe Nummer heisst nie von
  // selbst dieselbe Einheit; sie haelt nur eine Kandidatin, der die Lage
  // widerspricht, als Frage offen (Fall 6). Verglichen wird nur, wo beide
  // Seiten eine Nummer tragen.
  const nr = nummernform(gelesen.nummer);
  const andereNummer = (e: Wohnungszeile) => nr !== '' && nummernform(e.wohnungsnummer) !== ''
    && nummernform(e.wohnungsnummer) !== nr;
  const gleicheNummer = (e: Wohnungszeile) => nr !== '' && nummernform(e.wohnungsnummer) === nr;
  const einheiten = alle.filter((e) => !andereNummer(e));
  const nachNummer = einheiten.length < alle.length;
  if (einheiten.length === 0) {
    return {
      antwort: 'nicht_sicher', kandidat: null, kandidaten: [],
      satz: `${suche.wo} steht die Nummer „${(gelesen.nummer ?? '').trim()}“. Jede Einheit im Objekt hat eine andere. `
        + 'Vorgeschlagen ist deshalb, sie neu anzulegen.',
      abweichungen: [], bestaetigt: [], berichtigen: false, sonst,
    };
  }

  // 2. Keine Lage auf dem Dokument.
  if (textform(blatt) === '') {
    const vermietet = einheiten.filter((e) => e.wird_vermietet === true);
    if (suche.zweck === 'zuordnen' && vermietet.length === 1) {
      return sicher(vermietet[0], `${suche.wer} nennt keine Einheit, und im Objekt wird nur „${vermietet[0].bezeichnung}“ vermietet.`);
    }
    if (einheiten.length === 1) {
      return nichtSicher(einheiten[0], `${suche.wer} nennt keine Einheit. Im Objekt gibt es nur „${imBestand(einheiten[0])}“. Ist es diese?`);
    }
    return mehrere(einheiten, `${suche.wer} nennt keine Einheit, und im Objekt gibt es mehrere. Vorbelegt ist deshalb keine.`);
  }

  // 3. Dieselbe Bezeichnung.
  const lageDerEtage = (etage: string | null | undefined) => (etage ? zerlegeLage(null, etage) : null);
  const etagePasst = (e: Wohnungszeile) => {
    const a = (gelesen.etage ?? '').trim();
    const b = (e.etage ?? '').trim();
    if (a === '' || b === '' || textform(a) === textform(b)) return true;
    const la = lageDerEtage(a);
    const lb = lageDerEtage(b);
    return la !== null && lb !== null && gleicheLage(la, lb);
  };
  const form = textform(gelesen.bezeichnung);
  if (form !== '') {
    const gleich = einheiten.filter((e) => textform(e.bezeichnung) === form && etagePasst(e));
    if (gleich.length === 1) {
      return sicher(gleich[0], `${suche.wer} nennt „${blatt}“, und so heißt die Einheit auch im Bestand.`);
    }
    // Steht die Bezeichnung Zeichen fuer Zeichen genau einmal da, geht sie vor.
    const genau = gleich.filter((e) => e.bezeichnung.trim() === (gelesen.bezeichnung ?? '').trim());
    if (genau.length === 1) {
      return sicher(genau[0], `${suche.wer} nennt „${blatt}“, und so heißt die Einheit auch im Bestand.`);
    }
    if (gleich.length > 1) {
      return mehrere(gleich, `Mehrere Einheiten heißen „${gelesen.bezeichnung}“. Vorbelegt ist deshalb keine.`);
    }
  }

  // 4. Dieselbe Lage.
  const kandidaten: Wohnungskandidat[] = einheiten.map((e) => ({ id: e.id, bezeichnung: e.bezeichnung, etage: e.etage ?? null }));
  const ueberLage = schlageWohnungVor(gelesen.bezeichnung, gelesen.etage, kandidaten);
  if (ueberLage !== null) return sicher(einheiten.find((e) => e.id === ueberLage.einheit_id)!, ueberLage.satz);

  // 5. Beim Zuordnen: die einzige Einheit, und die Lage hinter einer Nutzernummer.
  const lage = zerlegeLage(gelesen.bezeichnung, gelesen.etage);
  const zerlegt = einheiten.map((e) => ({ e, l: zerlegeLage(e.bezeichnung, e.etage ?? null) }));
  const nummer = ohneNutzernummer(gelesen.bezeichnung);
  const hinterNummer = nummer === null ? null : schlageWohnungVor(nummer.rest, gelesen.etage, kandidaten);
  if (suche.zweck === 'zuordnen') {
    if (einheiten.length === 1) {
      const l = zerlegt[0].l;
      if (lage !== null && l !== null && nennenBeide(lage, l) && vereinbareLage(lage, l)) {
        return sicher(
          einheiten[0],
          `Im Objekt gibt es nur die Einheit „${imBestand(einheiten[0])}“, und die Lage „${blatt}“ widerspricht ihr nicht.`,
          true,
        );
      }
    }
    if (hinterNummer !== null) {
      const e = einheiten.find((x) => x.id === hinterNummer.einheit_id)!;
      return sicher(
        e, `Die Lage „${nummer!.rest.trim()}“ hinter der Nummer „${nummer!.nummer}“ passt zur vorhandenen Einheit „${e.bezeichnung}“.`, true,
      );
    }
  }

  // 6. Die naechstliegende. Hoeher ist naeher. Beim Anlegen ist eine Einheit,
  // deren Lage eindeutig widerspricht, keine Kandidatin (Lasse, 2026-10-07):
  // bleibt keine, ist die Antwort wie im Objekt ohne Einheit "neu anlegen".
  if (suche.zweck === 'anlegen' && lage !== null) {
    const offen = zerlegt.filter((z) => z.l === null || !widersprechenEindeutig(lage, z.l)
      || (hinterNummer !== null && z.e.id === hinterNummer.einheit_id) || gleicheNummer(z.e));
    if (offen.length === 0) {
      return {
        antwort: 'nicht_sicher', kandidat: null, kandidaten: [],
        satz: nachNummer
          ? `${suche.wo} steht „${blatt}“. Jede Einheit im Objekt hat eine andere Lage oder eine andere Nummer. `
            + 'Vorgeschlagen ist deshalb, sie neu anzulegen.'
          : `${suche.wo} steht „${blatt}“. Keine Einheit im Objekt hat diese Lage, jede widerspricht ihr. Vorgeschlagen ist deshalb, sie neu anzulegen.`,
        abweichungen: [], bestaetigt: [], berichtigen: false, sonst,
      };
    }
    zerlegt.splice(0, zerlegt.length, ...offen);
  }
  const naehe = (z: { e: Wohnungszeile; l: Lage | null }): number => {
    if (gleicheNummer(z.e)) return 5;
    if (hinterNummer !== null && z.e.id === hinterNummer.einheit_id) return 4;
    if (lage === null || z.l === null) return 2;
    if (!vereinbareLage(lage, z.l)) return 1;
    return nennenBeide(lage, z.l) ? 3 : 2;
  };
  const gerankt = zerlegt.map((z) => ({ e: z.e, n: naehe(z) }));
  const beste = Math.max(...gerankt.map((g) => g.n));
  const naechste = gerankt.filter((g) => g.n === beste).map((g) => g.e);
  if (naechste.length > 1) {
    return mehrere(naechste, `Keine Einheit passt sicher zu „${blatt}“, und mehrere liegen gleich nah. Vorbelegt ist deshalb keine.`);
  }
  const e = naechste[0];
  const vorNummer = beste === 4 ? ` Die Nummer „${nummer!.nummer}“ davor ist vermutlich keine Lage.` : '';
  // Dieselbe Nummer bei anderer Lage (ADR 0390): das sagt der Satz, weil die
  // Lagen allein die Einheit ausgeschlossen haetten.
  const l = zerlegt.find((z) => z.e.id === naechste[0].id)?.l ?? null;
  const widerspricht = beste === 1 || (beste === 5 && lage !== null && l !== null && !vereinbareLage(lage, l))
    ? ' Die Lagen widersprechen sich.' : '';
  return nichtSicher(
    e,
    `${suche.wo} steht „${blatt}“, im Bestand „${imBestand(e)}“.${vorNummer}${widerspricht} Ist das dieselbe Einheit?`,
  );
}

/**
 * Das wievielte Geschoss ueber dem Erdgeschoss eine Lage nennt, oder null.
 * Das Erdgeschoss ist 0, das n. OG n. Ein "n. Geschoss" ist gezaehlt: vom
 * Erdgeschoss an (`vomErdgeschoss`, das EG ist das 1. Geschoss) das
 * (n-1). OG, sonst das n. OG. Alles andere, auch mehrere Geschosse und das
 * Dachgeschoss, hat keine Zahl.
 */
function geschossUeberErde(geschoss: string | null, vomErdgeschoss: boolean): number | null {
  if (geschoss === null) return null;
  if (geschoss === 'EG') return 0;
  const og = /^OG(\d+)$/.exec(geschoss);
  if (og) return Number(og[1]);
  const gezaehlt = /^GESCHOSS(\d+)$/.exec(geschoss);
  if (gezaehlt) return vomErdgeschoss ? Number(gezaehlt[1]) - 1 : Number(gezaehlt[1]);
  return null;
}

/**
 * Ob eine gelesene Etage zur Lage einer Antwort passt. Rein. Ein gezaehltes
 * "n. Geschoss" passt zum n. und zum (n-1). Obergeschoss, beim ersten zum
 * Erdgeschoss, weil manche das Erdgeschoss mitzaehlen (`geschossAufgeloest`).
 * Null, wenn eines der beiden kein Geschoss nennt. Durchsicht zu #1150,
 * Befund 3: ersetzt wird eine gelesene Etage nur, wenn sie mit keiner der
 * beiden Zaehlweisen vereinbar ist.
 */
export function etagePasstZurLage(lage: string | null | undefined, etage: string | null | undefined): boolean | null {
  const ausLage = zerlegeLage(lage, null)?.geschoss ?? null;
  const gelesen = etage ? zerlegeLage(null, etage)?.geschoss ?? null : null;
  if (ausLage === null || gelesen === null) return null;
  return ausLage === gelesen || geschossAufgeloest(ausLage, gelesen) !== null;
}

/**
 * Die Etage, die eine Lage nennt, in der Schreibweise der Stammdaten
 * ("1. Obergeschoss", "Erdgeschoss"), oder null. Rein. Fuer das Stockwerk einer
 * neuen Wohnung, das der Antwort zur Lage folgt (ADR 0351, Punkt 6; #912).
 *
 * Ein gezaehltes "n. Geschoss" ist das n. Obergeschoss: Lasse am 2026-10-09
 * zu #912 (Ablauf 20), „1 Geschoss“ heisst „1. Obergeschoss“, nie
 * „Erdgeschoss“. So wie "n. Stock" (entschieden am 2026-09-28). Mehrere
 * Geschosse (eine Maisonette) und Geschosse ohne feste Schreibweise ergeben
 * null; dann bleibt das Stockwerk leer.
 */
export function etageDerLage(lage: string | null | undefined): string | null {
  const geschoss = zerlegeLage(lage, null)?.geschoss ?? null;
  if (geschoss === null || geschoss.includes('+')) return null;
  const m = /^([A-Z]+)(\d*)$/.exec(geschoss);
  if (!m) return null;
  const n = m[2] === '' ? null : Number(m[2]);
  switch (m[1]) {
    case 'EG': return 'Erdgeschoss';
    case 'OG': return n === null ? 'Obergeschoss' : `${n}. Obergeschoss`;
    case 'GESCHOSS': return n === null ? null : `${n}. Obergeschoss`;
    case 'UG': return n === null || n === 1 ? 'Untergeschoss' : `${n}. Untergeschoss`;
    case 'DG': return n === null ? 'Dachgeschoss' : `${n}. Dachgeschoss`;
    case 'KG': return 'Kellergeschoss';
    case 'SOUTERRAIN': return 'Souterrain';
    case 'HP': return 'Hochparterre';
    case 'TP': return 'Tiefparterre';
    default: return null;
  }
}

/**
 * Das Geschoss einer gelesenen Etage in der kurzen Schreibweise einer Lage
 * ("2. OG", "EG", "DG"), oder null. Fuer eine Lage ohne Geschoss, wenn der
 * Vertrag das Geschoss getrennt nennt (Lage "links", Etage "2.
 * Obergeschoss"): es kommt in die Bezeichnung, statt verloren zu gehen, weil
 * die Etage nicht mehr in die Einheit geht (Durchsicht zu ADR 0390, Befund
 * 4). Mehrere Geschosse und Geschosse ohne feste Schreibweise ergeben null.
 * Rein.
 */
export function geschossAlsLage(etage: string | null | undefined): string | null {
  const geschoss = etage ? zerlegeLage(null, etage)?.geschoss ?? null : null;
  if (geschoss === null || geschoss.includes('+')) return null;
  const m = /^([A-Z]+)(\d*)$/.exec(geschoss);
  if (!m) return null;
  const n = m[2];
  switch (m[1]) {
    case 'EG': case 'KG': return m[1];
    case 'OG': case 'UG': case 'DG': return n === '' ? m[1] : `${n}. ${m[1]}`;
    case 'GESCHOSS': return n === '' ? null : `${n}. Geschoss`;
    default: return null;
  }
}

/**
 * Welche Wohnung eine gelesene Lage meint, wenn das Haus die Geschosse vom
 * Erdgeschoss an zaehlt: "1. Obergeschoss" ist dann das zweite Geschoss, die
 * Wohnung "2 Geschoss", und das Erdgeschoss die Wohnung "1. Geschoss". ADR
 * 0356, Punkt 1.3. Rein.
 *
 * Der schwaechste Weg und nur fuer die eigene Abrechnung, wo weder der Name
 * noch die eine Regel fuer die Wohnung (`erkenneWohnung`) sie finden. Er
 * greift nur, wo genau eine Seite gezaehlt nennt ("n. Geschoss") und die
 * andere Erdgeschoss oder Obergeschoss: sonst sagt schon die eine Regel, was
 * gleich ist. Die uebrigen Achsen (Seite, Gebaeudeteil, Nummer) duerfen sich
 * nicht eindeutig widersprechen.
 *
 * Null, wenn nicht **genau eine** Wohnung so passt, und auch dann, wenn bei
 * der anderen Zaehlung (ohne das Erdgeschoss) eine andere Wohnung passt:
 * "1. OG" neben "1 Geschoss" und "2 Geschoss" ist eine Frage, keine Antwort.
 *
 * Und null, sobald der Bestand selbst zeigt, dass das Haus nicht so zaehlt
 * oder die Zaehlung nicht noetig ist (Durchsicht vom 2026-10-14):
 *
 * - eine Wohnung traegt das Geschoss des Blattes schon in derselben
 *   Schreibweise ("1. OG links" neben "2 Geschoss", Blatt "1. Obergeschoss"):
 *   dann ist das 1. OG dort das 1. OG und nicht das zweite Geschoss;
 * - der Bestand hat eine Wohnung im Erdgeschoss und eine im "1 Geschoss":
 *   dann zaehlt das Haus erst ab dem Obergeschoss;
 * - der Bestand schreibt gemischt, Obergeschosse neben gezaehlten Geschossen
 *   ("1. OG" und "3 Geschoss"): dann ist keine Zaehlung sicher.
 */
export function wohnungUeberGeschosszaehlung(
  gelesen: string | null | undefined,
  einheiten: readonly Wohnungszeile[],
): string | null {
  const blatt = zerlegeLage(gelesen, null);
  if (blatt === null || blatt.geschoss === null || blatt.geschoss.includes('+')) return null;
  const zerlegt = einheiten.map((e) => ({ e, l: zerlegeLage(e.bezeichnung, e.etage ?? null) }));
  const geschosse = new Set(zerlegt.flatMap((z) => z.l?.geschoss?.split('+') ?? []));
  if (geschosse.has(blatt.geschoss)) return null;
  if (geschosse.has('EG') && geschosse.has('GESCHOSS1')) return null;
  const gezaehlteImBestand = [...geschosse].some((g) => g.startsWith('GESCHOSS'));
  if (gezaehlteImBestand && [...geschosse].some((g) => /^OG\d+$/.test(g))) return null;
  const ohneGeschoss = (l: Lage): Lage => ({ ...l, geschoss: null });
  const passt = (vomErdgeschoss: boolean): string[] => zerlegt.filter(({ l }) => {
    if (l === null || l.geschoss === null || l.geschoss.includes('+')) return false;
    const gezaehlt = [blatt.geschoss!, l.geschoss].filter((g) => g.startsWith('GESCHOSS')).length;
    if (gezaehlt !== 1) return false;
    const a = geschossUeberErde(blatt.geschoss, vomErdgeschoss);
    const b = geschossUeberErde(l.geschoss, vomErdgeschoss);
    return a !== null && a === b && !widersprechenEindeutig(ohneGeschoss(blatt), ohneGeschoss(l));
  }).map(({ e }) => e.id);
  const treffer = passt(true);
  if (treffer.length !== 1) return null;
  if (passt(false).some((id) => id !== treffer[0])) return null;
  return treffer[0];
}

/**
 * Ob zwei Bezeichnungen vom selben Blatt dieselbe Lage nennen, ohne Bestand.
 * Rein. Eine Nutzernummer davor zaehlt nicht ("5-DG rechts" und "7-DG rechts"
 * sind dieselbe Lage zweier Nutzer, etwa vor und nach einem Mieterwechsel).
 * Sonst dieselbe Bezeichnung (`textform`) oder dieselbe Lage (`gleicheLage`).
 * Gebraucht vom Messdienst, wenn zwei Zeilen bei derselben Einheit landen
 * (Durchsicht zu #740).
 */
export function dieselbeLageGelesen(a: string, b: string): boolean {
  const ohne = (t: string) => ohneNutzernummer(t)?.rest ?? t;
  const x = ohne(a);
  const y = ohne(b);
  if (textform(x) === textform(y)) return true;
  const lx = zerlegeLage(x);
  const ly = zerlegeLage(y);
  return lx !== null && ly !== null && gleicheLage(lx, ly);
}

/** Eine Wohnung mit ihren Mietverhaeltnissen. */
export type Wohnung = Wohnungskandidat & { mietzeiten: readonly Mietzeit[] };

/** Woran eine Wohnung ohne passende Lage erkannt wurde. */
export type Wohnungszeichen = 'mieter' | 'zeitraum';

/**
 * Welche vorhandene Wohnung ein Vertrag meint, wenn die Lage es nicht sagt.
 * ADR 0223.
 *
 * Am 2026-09-29 wurden aus dem alten und dem neuen Vertrag derselben
 * Dachgeschosswohnung zwei Wohnungen: gelesen war "DG", vorhanden "DG
 * mitte", und die Lage allein reicht nach ADR 0213 dafuer nicht. (Im Fall
 * selbst trug auch keines der beiden Zeichen unten: die Mieterin war in eine
 * andere Wohnung gezogen, und ihr Vertrag nannte kein Ende. Dort hilft der
 * Hinweis auf eine Einheit derselben Lage, lib/server/wiedererkennung.ts.)
 * Zwei weitere Zeichen koennen es:
 *
 * - **Dieselbe Person.** Ein Mietverhaeltnis der Wohnung hat einen Mieter,
 *   der nach dem Personenabgleich derselbe ist wie einer des Vertrags. Welche
 *   das sind, sagt der Aufrufer (`mitDerselbenPerson`: Kennung des
 *   Mietverhaeltnisses und Name der Person); verglichen wird in
 *   lib/beleg/personen.ts.
 * - **Aneinander anschliessende Zeitraeume.** Ein Mietverhaeltnis der Wohnung
 *   endet am Tag vor dem Beginn des Vertrags, oder der Vertrag endet am Tag vor
 *   seinem Beginn.
 *
 * **Das zweite Zeichen bestaetigt, es waehlt nie.** Die Lage bestimmt die
 * eine Einheit, um die es gehen kann: genau eine Einheit des Hauses nennt mit
 * der gelesenen Lage mindestens eine Achse (`nennenBeide`), und keine
 * widerspricht (`vereinbareLage`) -- derselbe Massstab wie beim Hinweis auf
 * eine Einheit derselben Lage. Das Zeichen muss auf genau diese zeigen und
 * auf keine andere, die die Lage nicht ausschliesst. Sonst gibt es keinen
 * Vorschlag: bei Zweifel keiner (ADR 0065, 0213).
 *
 * Bis zur Durchsicht vom 2026-09-29 waehlte das Zeichen selbst: unter
 * Einheiten, die nur eine Nummer tragen ("Wohnung 2"), oder unter zwei
 * Einheiten desselben Geschosses ("EG links", "EG rechts") fuehrte dieselbe
 * Person den alten Vertrag in die Wohnung, in die sie im Haus umgezogen war --
 * genau der Fall, den die Lage ausschliessen sollte. Deshalb muessen auch
 * **beide Lagen lesbar** sein: ohne sie laesst sich ein Widerspruch nicht
 * ausschliessen. Die Person zaehlt vor dem Zeitraum, wenn beide auf dieselbe
 * Einheit zeigen.
 *
 * Ein Vorschlag, keine Zuordnung: vorbelegt wird, entscheiden tut der
 * Vermieter, und was dabei mit den Mietverhaeltnissen geschieht, plant
 * `planeZusammenlegung` wie bei einem Vorschlag ueber die Lage.
 */
export function schlageWohnungUeberMieterVor(
  neu: {
    lage: string | null | undefined;
    etage: string | null | undefined;
    beginn: string | null;
    ende: string | null;
  },
  einheiten: readonly Wohnung[],
  mitDerselbenPerson: ReadonlyMap<string, string>,
): (Wohnungsvorschlag & { zeichen: Wohnungszeichen }) | null {
  const gelesen = zerlegeLage(neu.lage, neu.etage);
  if (gelesen === null) return null;

  // Was die Lage nicht ausschliesst: jede Einheit, deren Lage nicht lesbar ist
  // oder nicht widerspricht. Darunter die eine, um die es gehen kann.
  const zerlegt = einheiten.map((e) => ({ e, l: zerlegeLage(e.bezeichnung, e.etage) }));
  const offen = zerlegt.filter((z) => z.l === null || vereinbareLage(gelesen, z.l));
  const kandidaten = offen.filter((z) => z.l !== null && nennenBeide(gelesen, z.l));
  if (kandidaten.length !== 1) return null;
  const eine = kandidaten[0].e;

  const anschliessend = (m: Mietzeit) => (neu.beginn !== null && m.ende !== null && tagDanach(m.ende) === neu.beginn)
    || (neu.ende !== null && tagDanach(neu.ende) === m.beginn);
  const ueberPerson = offen.filter((z) => z.e.mietzeiten.some((m) => mitDerselbenPerson.has(m.id)));
  const ueberZeitraum = offen.filter((z) => z.e.mietzeiten.some(anschliessend));

  const lagesatz = neu.lage || neu.etage
    ? ` Im Vertrag steht die Lage „${[neu.lage, neu.etage].filter(Boolean).join(', ')}“.`
    : '';

  // Zeigt die Person, dann nur auf die eine. Zeigt sie woandershin, steht
  // Zeichen gegen Zeichen, und der Zeitraum entscheidet das nicht.
  if (ueberPerson.length > 0) {
    if (ueberPerson.length !== 1 || ueberPerson[0].e !== eine) return null;
    const m = eine.mietzeiten.find((x) => mitDerselbenPerson.has(x.id))!;
    const richtung = neu.beginn === null || neu.beginn === m.beginn ? 'Ein weiterer'
      : neu.beginn < m.beginn ? 'Ein früherer' : 'Ein späterer';
    return {
      einheit_id: eine.id,
      zeichen: 'mieter',
      satz: `${mitDerselbenPerson.get(m.id)} steht in diesem Vertrag und hat in der Einheit „${eine.bezeichnung}“ `
        + `schon ein Mietverhältnis ab dem ${datumText(m.beginn)}${m.ende ? ` bis zum ${datumText(m.ende)}` : ''}. `
        + `${richtung} Vertrag dieser Einheit?${lagesatz}`,
    };
  }
  if (ueberZeitraum.length !== 1 || ueberZeitraum[0].e !== eine) return null;

  const e = eine;
  const m = e.mietzeiten.find(anschliessend)!;
  const danach = m.ende !== null && neu.beginn !== null && tagDanach(m.ende) === neu.beginn;
  return {
    einheit_id: e.id,
    zeichen: 'zeitraum',
    satz: danach
      ? `Das Mietverhältnis von ${m.mieter} in der Einheit „${e.bezeichnung}“ endet am ${datumText(m.ende!)}, `
        + `dieser Vertrag beginnt am Tag danach. Ein späterer Vertrag dieser Einheit?${lagesatz}`
      : `Dieser Vertrag endet am ${datumText(neu.ende!)}, am Tag danach beginnt das Mietverhältnis von `
        + `${m.mieter} in der Einheit „${e.bezeichnung}“. Ein früherer Vertrag dieser Einheit?${lagesatz}`,
  };
}

// --- Mieterwechsel ----------------------------------------------------------

/** Ein Mietverhaeltnis, so viel wie die Folge braucht. */
export type Mietzeit = {
  id: string;
  beginn: string;
  ende: string | null;
  /** Fuer die Saetze an den Vermieter. */
  mieter: string;
};

/** Der 1. Januar des Vorjahres. ADR 0213, Punkt 4. */
export function stichtag(heute: string): string {
  return `${Number(heute.slice(0, 4)) - 1}-01-01`;
}

/**
 * Die Grenze fuer den Vormieter eines Hauses. ADR 0336, Punkt 1.
 *
 * Mit bekanntem Abrechnungsjahr der Beginn des letzten abgelaufenen: der
 * Beginn des Jahres, in dem heute liegt, ein Jahr zurueck. Fuer ein Haus, das
 * nach Kalenderjahr abrechnet, ist das der Stichtag von bisher, der 1. Januar
 * des Vorjahres. Ohne bekanntes Abrechnungsjahr (`null`, das Haus steht nur auf
 * der Vorgabe) zwei Jahre vor heute: frueher kann kein Abrechnungsjahr
 * beginnen, das noch abzurechnen ist.
 *
 * Ein Beginn am 29. Februar gilt in Jahren ohne diesen Tag am 1. Maerz.
 */
export function grenzeFuer(
  heute: string,
  abrechnungsjahr: { monat: number; tag: number } | null,
): string {
  const jahr = Number(heute.slice(0, 4));
  if (abrechnungsjahr === null) return `${jahr - 2}${heute.slice(4)}`.replace(/-02-29$/, '-03-01');
  const beginnIn = (j: number) => {
    const d = new Date(Date.UTC(j, abrechnungsjahr.monat - 1, abrechnungsjahr.tag));
    return d.toISOString().slice(0, 10);
  };
  const laufend = beginnIn(jahr) <= heute ? jahr : jahr - 1;
  return beginnIn(laufend - 1);
}

/**
 * Ob ein Wechsel vor dem Stichtag liegt. Der Wechsel ist der Tag, an dem ein
 * neues Mietverhaeltnis beginnt oder beginnen konnte: der Einzug eines
 * Nachfolgers beim Zusammenlegen (ADR 0213, Punkt 4), der Tag nach einem
 * Auszug beim ausgezogenen Mieter (ADR 0223). Liegt er davor, wird der
 * Vertrag als frueherer abgelegt; am Stichtag oder danach nicht.
 *
 * Eine Grenze fuer beide Wege, damit dieselbe Tatsache gleich ausgeht: ein
 * Vormieter bis zum Tag vor dem Stichtag und ein Nachfolger ab dem Stichtag.
 * Bis zur Durchsicht vom 2026-09-29 legte der Auszug am Tag vor dem Stichtag
 * ab, und der Einzug am Stichtag uebernahm.
 */
export function wechselVorStichtag(wechsel: string, heute: string, grenze: string = stichtag(heute)): boolean {
  return wechsel < grenze;
}

/** Der Tag vor einem Datum, JJJJ-MM-TT. */
export function tagDavor(datum: string): string {
  const d = new Date(`${datum}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Der Tag nach einem Datum, JJJJ-MM-TT. */
export function tagDanach(datum: string): string {
  const d = new Date(`${datum}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Ob ein Mietverhaeltnis beendet ist: sein Ende liegt vor heute. Am letzten
 * Tag laeuft es noch. Die Oberflaeche zeigt es als "nicht mehr aktiv"; eine
 * Spalte dafuer gibt es nicht, es folgt aus dem Ende. ADR 0223.
 */
export function istBeendet(ende: string | null | undefined, heute: string): boolean {
  return ende !== null && ende !== undefined && ende < heute;
}

/** Die Frage an den Vermieter, wenn ein Auszug nach dem Stichtag liegt. ADR 0223. */
export const AUSZUGSFRAGE = 'Können für diese Zeit noch Rechnungen kommen oder Zahlungen des Mieters offen sein?';

/**
 * Was mit einem Vertrag geschieht, dessen Mieter schon ausgezogen ist, am
 * Auszugsdatum, das der Vermieter nennt. ADR 0223.
 *
 * Dieselbe Grenze wie beim Zusammenlegen (ADR 0213, Punkt 4), mit derselben
 * Funktion: ein Auszug gilt wie der Einzug eines Nachfolgers am Tag danach
 * (`wechselVorStichtag`). Liegt dieser Tag vor dem Stichtag, wird der Vertrag
 * als frueherer abgelegt. Liegt er am Stichtag oder danach -- also auch beim
 * Auszug am Tag vor dem Stichtag --, wird gefragt, ob fuer diese Zeit noch
 * etwas offen sein kann; die Antwort gibt der Vermieter, und erst sie
 * entscheidet zwischen Anlegen und Ablegen.
 *
 * Ein Auszug nach heute ist keiner: der Mieter ist dann noch nicht
 * ausgezogen, und ein kuenftiges Ende gehoert ins Mietende. Sonst liesse ein
 * Nein einen laufenden Vertrag verschwinden (Durchsicht vom 2026-09-29).
 *
 * Kein Satz hier sagt, was rechtlich gilt. Worauf der Stichtag beruht, steht
 * ungeprueft in ADR 0213; die Begruendung der Frage sagt deshalb nur, dass das
 * Mietverhaeltnis noch in einem relevanten Zeitraum liegt.
 */
export function auszugspruefung(
  auszug: string,
  heute: string,
  /** Die Grenze des Hauses, `grenzeFuer` (ADR 0336). Ohne: der Stichtag von bisher. */
  grenze: string = stichtag(heute),
): { art: 'frage' | 'ablegen' | 'zukunft'; stichtag: string; satz: string } {
  const tag = grenze;
  if (auszug > heute) {
    return {
      art: 'zukunft',
      stichtag: tag,
      satz: `Der Auszug am ${datumText(auszug)} liegt nach heute. „Mieter ausgezogen“ gilt nur für einen `
        + 'Auszug bis heute; ein künftiges Ende gehört ins Mietende.',
    };
  }
  if (wechselVorStichtag(tagDanach(auszug), heute, tag)) {
    return {
      art: 'ablegen',
      stichtag: tag,
      satz: `Der Auszug am ${datumText(auszug)} liegt vor dem ${datumText(tag)}. `
        + 'Der Vertrag wird als früherer Mietvertrag abgelegt und nicht übernommen.',
    };
  }
  return {
    art: 'frage',
    stichtag: tag,
    satz: (auszug < tag
      ? `Der Auszug am ${datumText(auszug)} ist der Tag vor dem ${datumText(tag)}; der Wechsel fällt damit `
        + `auf den ${datumText(tag)}, und das Mietverhältnis liegt noch in einem relevanten Zeitraum. `
      : `Der Auszug am ${datumText(auszug)} fällt in die Zeit ab dem ${datumText(tag)}; `
        + 'das Mietverhältnis liegt damit noch in einem relevanten Zeitraum. ')
      + AUSZUGSFRAGE,
  };
}

/** TT.MM.JJJJ fuer die Saetze. */
function datumText(datum: string): string {
  const [j, m, t] = datum.split('-');
  return `${t}.${m}.${j}`;
}

/**
 * Das aktuelle Mietverhaeltnis einer Wohnung: das mit dem spaetesten Beginn,
 * der nicht nach heute liegt. ADR 0213, Punkt 3. Null, wenn keines begonnen
 * hat.
 */
export function aktuellesMietverhaeltnis(
  mvs: readonly { id: string; beginn: string }[],
  heute: string,
): string | null {
  let bestes: { id: string; beginn: string } | null = null;
  for (const m of mvs) {
    if (m.beginn > heute) continue;
    if (!bestes || m.beginn > bestes.beginn) bestes = m;
  }
  return bestes?.id ?? null;
}

/** Was mit den Mietverhaeltnissen geschieht, wenn ein Vertrag dazukommt. */
export type Zusammenlegung =
  | {
    art: 'anhaengen';
    /** Das Ende des neuen Mietverhaeltnisses, wie es angelegt wird. */
    ende: string | null;
    /** Ob dieses Ende vom Vertrag abweicht, weil ein Nachfolger beginnt. */
    ende_gekuerzt: boolean;
    /**
     * Ob dieses Ende nur der spaetestmoegliche Tag ist: der Vertrag nennt
     * keines, und ein Nachfolger beginnt. Der Auszugstag ist dann unbekannt;
     * zwischen beiden kann Leerstand liegen. ADR 0336, Punkt 4.
     */
    ende_vorlaeufig: boolean;
    /** Das vorhandene aeltere, dessen Ende gesetzt wird. */
    /**
     * `ende_vorlaeufig`: das neue Ende ist der Tag vor dem Einzug dieses
     * Vertrags, nicht der Auszugstag; zwischen beiden kann Leerstand liegen
     * (ADR 0336, Punkt 4). Ersetzt wird es, wie beim Vormieter selbst, aus
     * einer eigenen Abrechnung oder vom Vermieter.
     */
    vorgaenger: { id: string; mieter: string; ende_bisher: string | null; ende_neu: string; ende_vorlaeufig: boolean } | null;
    /**
     * Ob sich dabei ein Ende aendert: das des Vormieters, oder das eigene
     * gegenueber dem, was der Vertrag nennt. Dann braucht die Uebernahme die
     * Bestaetigung (ADR 0213, Punkt 5).
     */
    aendert: boolean;
    satz: string;
  }
  | { art: 'frueherer_vertrag'; nachfolger_id: string; satz: string }
  | { art: 'ueberschneidung'; satz: string };

/**
 * Was geschieht, wenn ein Vertrag an eine Wohnung mit Mietverhaeltnissen
 * kommt. ADR 0213, Punkt 4.
 *
 * Das neuere loest das aeltere ab, ohne Frage nach dem Auszug:
 *
 * - Hat die Wohnung ein **juengeres** Mietverhaeltnis, und beginnt es vor dem
 *   Stichtag (1. Januar des Vorjahres), wird dieser Vertrag nicht
 *   uebernommen, sondern als frueherer Vertrag abgelegt. Beginnt es danach,
 *   endet dieser Vertrag am Tag vor dessen Beginn -- oder frueher, wenn er
 *   selbst ein frueheres Ende nennt.
 * - Hat die Wohnung ein **aelteres** Mietverhaeltnis ohne Ende oder mit einem
 *   Ende ab dem Beginn dieses Vertrags, endet es am Tag davor.
 * - Beginnt schon eines am selben Tag, oder ueberschneidet sich ein weiteres,
 *   ist das ein Befund und wird nicht still gekuerzt.
 * - **Seit ADR 0223:** Nennt der Vermieter einen Auszug (`auszug`), der nicht
 *   vor dem Beginn eines juengeren Mietverhaeltnisses liegt, ist das ebenfalls
 *   ein Befund -- weder ein frueherer Vertrag noch ein gekuerztes Ende, vor wie
 *   nach dem Stichtag: eine falsche Einheit oder ein falsches Datum. Bis zur
 *   Durchsicht vom 2026-09-29 schickte ein solcher Auszug Uebernahme und
 *   Ablage im Kreis. Ein Ende, das nur der Vertrag nennt, geht weiter den Weg
 *   oben: befristete Vertraege enden oft frueher, als gedruckt.
 */
export function planeZusammenlegung(
  neu: {
    beginn: string;
    ende: string | null;
    mieter: string;
    /**
     * Das Ende ist ein Auszug, den der Vermieter genannt hat, und nicht das
     * Mietende aus dem Vertrag. Nach dem Einzug eines Nachfolgers ist es dann
     * eine Ueberschneidung. ADR 0223.
     */
    auszug?: boolean;
  },
  vorhandene: readonly Mietzeit[],
  heute: string,
  /** Die Grenze des Hauses, `grenzeFuer` (ADR 0336). Ohne: der Stichtag von bisher. */
  grenze: string = stichtag(heute),
): Zusammenlegung {
  const gleichzeitig = vorhandene.find((m) => m.beginn === neu.beginn);
  if (gleichzeitig) {
    return {
      art: 'ueberschneidung',
      satz: `Für diese Einheit gibt es schon ein Mietverhältnis ab dem ${datumText(neu.beginn)} `
        + `(${gleichzeitig.mieter}). Ist dieser Vertrag schon übernommen?`,
    };
  }

  const juengere = vorhandene.filter((m) => m.beginn > neu.beginn).sort((a, b) => a.beginn.localeCompare(b.beginn));
  const nachfolger = juengere[0] ?? null;
  const aeltere = vorhandene.filter((m) => m.beginn < neu.beginn).sort((a, b) => b.beginn.localeCompare(a.beginn));
  const vorgaengerZeile = aeltere[0] ?? null;

  if (nachfolger && neu.auszug && neu.ende !== null && neu.ende >= nachfolger.beginn) {
    return {
      art: 'ueberschneidung',
      satz: `Der Auszug am ${datumText(neu.ende)} liegt nach dem Einzug von ${nachfolger.mieter} `
        + `am ${datumText(nachfolger.beginn)}. Prüfen Sie Auszug und Einheit.`,
    };
  }

  if (nachfolger && wechselVorStichtag(nachfolger.beginn, heute, grenze)) {
    return {
      art: 'frueherer_vertrag',
      nachfolger_id: nachfolger.id,
      satz: `Dieser Vertrag ist älter als das Mietverhältnis von ${nachfolger.mieter} `
        + `ab dem ${datumText(nachfolger.beginn)}, und der Wechsel liegt vor dem `
        + `${datumText(grenze)}. Er wird als früherer Mietvertrag abgelegt und nicht übernommen.`,
    };
  }

  let ende = neu.ende;
  let gekuerzt = false;
  if (nachfolger) {
    const spaetestens = tagDavor(nachfolger.beginn);
    if (ende === null || ende > spaetestens) {
      gekuerzt = ende !== null;
      ende = spaetestens;
    }
  }

  let vorgaenger: Extract<Zusammenlegung, { art: 'anhaengen' }>['vorgaenger'] = null;
  if (vorgaengerZeile && (vorgaengerZeile.ende === null || vorgaengerZeile.ende >= neu.beginn)) {
    vorgaenger = {
      id: vorgaengerZeile.id,
      mieter: vorgaengerZeile.mieter,
      ende_bisher: vorgaengerZeile.ende,
      ende_neu: tagDavor(neu.beginn),
      ende_vorlaeufig: true,
    };
  }

  // Alles uebrige muss ohnehin schon passen. Tut es nicht, stimmt der Bestand
  // selbst nicht, und das wird gezeigt statt geglaettet.
  const bis = ende ?? '9999-12-31';
  const quer = vorhandene.find((m) => m !== vorgaengerZeile && m !== nachfolger
    && m.beginn <= bis && (m.ende === null || m.ende >= neu.beginn));
  if (quer) {
    return {
      art: 'ueberschneidung',
      satz: `Dieser Vertrag überschneidet sich mit dem Mietverhältnis von ${quer.mieter} `
        + `ab dem ${datumText(quer.beginn)}${quer.ende ? ` bis zum ${datumText(quer.ende)}` : ''}.`,
    };
  }

  const saetze: string[] = [];
  const aktuell = aktuellesMietverhaeltnis(
    [...vorhandene, { id: '', beginn: neu.beginn }],
    heute,
  );
  if (aktuell === '') saetze.push(`Aktuell: ${neu.mieter}, seit dem ${datumText(neu.beginn)}.`);
  if (vorgaenger) {
    saetze.push(`Vorher: ${vorgaenger.mieter}, bis zum ${datumText(vorgaenger.ende_neu)}${
      vorgaenger.ende_bisher ? ` (bisher ${datumText(vorgaenger.ende_bisher)})` : ''}.`);
  }
  if (nachfolger) {
    saetze.push(`${neu.mieter} bis zum ${datumText(ende as string)}${gekuerzt
      ? ` (der Vertrag nennt den ${datumText(neu.ende as string)})` : ''}, danach ${nachfolger.mieter}.`);
  }

  // Der Vertrag nennt kein Ende, und der Nachfolger setzt eines: das ist
  // nur der spaetestmoegliche Tag (ADR 0336, Punkt 4).
  const vorlaeufig = nachfolger !== null && neu.ende === null && ende !== null;
  return {
    art: 'anhaengen',
    ende,
    ende_gekuerzt: gekuerzt,
    ende_vorlaeufig: vorlaeufig,
    vorgaenger,
    // Vom 2026-09-29 bis zum 2026-10-10 zaehlte hier auch ein eigenes Ende,
    // das erst durch den Nachfolger entsteht, und ein nachgereichter
    // Vormietervertrag ging auf die Pruefseite (Issue #913, Notiz 28). Seit
    // ADR 0336 ist dieses Ende vorlaeufig gekennzeichnet, die Abrechnung fragt
    // nach dem Auszugstag, und zu bestaetigen ist nur, was ein schon
    // gelesenes oder gespeichertes Ende verschiebt.
    aendert: vorgaenger !== null || gekuerzt,
    satz: saetze.join(' '),
  };
}

/**
 * Die Grenze eines Hauses aus seinem Abrechnungsjahr (`grenzeFuer`). Bekannt
 * ist es, wenn es aus den Abrechnungen stammt oder von Hand gesetzt ist; die
 * Vorgabe Kalenderjahr sagt nichts (ADR 0335). Ohne Haus, etwa bei einem, das
 * erst entsteht: zwei Jahre vor heute. ADR 0336, Punkt 1.
 */
export function grenzeDesHauses(
  haus: {
    wirtschaftsjahr_beginn_monat: number;
    wirtschaftsjahr_beginn_tag: number;
    wirtschaftsjahr_herkunft?: string | null;
  } | null | undefined,
  heute: string,
): string {
  const bekannt = haus != null && (haus.wirtschaftsjahr_herkunft === 'abrechnung' || haus.wirtschaftsjahr_herkunft === 'hand');
  return grenzeFuer(heute, bekannt
    ? { monat: Number(haus!.wirtschaftsjahr_beginn_monat), tag: Number(haus!.wirtschaftsjahr_beginn_tag) }
    : null);
}
