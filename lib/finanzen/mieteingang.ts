// Der Mieteingang je Mietverhaeltnis und Monat. ADR 0458, ADR 0466, Issue #1539.
//
// Das Fenster „Mieteingaenge“ zeigt je Mietverhaeltnis und Monat, ob die Miete
// bezahlt ist; die Kachel der Zentrale zaehlt den letzten faelligen Monat.
// Diese Datei rechnet beides, und die Finanzen und die Abrechnung lesen von
// hier, welche Monate bezahlt sind.
//
// Woher ein Monat als bezahlt gilt, in dieser Rangfolge (ADR 0466):
//
//   1. eine Einzelzahlung vom Bankkonto in diesem Monat (ADR 0157, Punkt 3);
//   2. ein Klick im Fenster, „bezahlt“ oder zurueckgenommen;
//   3. eine Jahresbestaetigung aus den Finanzen (ADR 0399), als Monate
//      gelesen: „vollständig“ bis zu ihrem Tag, ein Betrag nur, wenn er vom
//      aeltesten Monat an genau in vollen Monaten aufgeht.
//
// Rein: keine Datenbank, keine Uhr. `heute` kommt herein, die Zeitraeume der
// Objekte auch (sie haengen am Wirtschaftsjahr, und das rechnet der Server).
// Geld ist ganze Cent und wird hier nur addiert und verglichen; das Soll
// eines Monats rechnet der Finanzkern (`sollGesamtIm`), geteilt wird dort
// ueber geld.ts.

import type { Tag, Zeitraum } from '../abrechnung/zeit';
import { sollGesamtIm, type Mietverhaeltnisfinanz } from './kennzahlen';

/** Ein Monat, JJJJ-MM. */
export type Monat = string;

// --- Kalender ---------------------------------------------------------------

function zwei(n: number): string {
  return String(n).padStart(2, '0');
}

function zerlege(t: Tag): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (!m) throw new Error(`Kein Kalendertag: "${t}"`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function alsTag(d: Date): Tag {
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`;
}

/** Ein Monat als fortlaufende Zahl. */
function index(m: Monat | Tag): number {
  return Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
}

function monatAus(i: number): Monat {
  return `${String(Math.floor(i / 12)).padStart(4, '0')}-${zwei((i % 12) + 1)}`;
}

/** Der Monat, in dem ein Tag liegt. */
export function monatVon(t: Tag): Monat {
  return t.slice(0, 7);
}

export function ersterTagVon(m: Monat): Tag {
  return `${m}-01`;
}

export function letzterTagVon(m: Monat): Tag {
  const [j, mo] = zerlege(`${m}-01`);
  return alsTag(new Date(Date.UTC(j, mo, 0)));
}

function spaeter(a: Tag, b: Tag): Tag {
  return a > b ? a : b;
}

function frueher(a: Tag, b: Tag): Tag {
  return a < b ? a : b;
}

/** Die Monate von `von` bis `bis`, beide eingeschlossen. */
function monateZwischen(von: Tag, bis: Tag): Monat[] {
  const liste: Monat[] = [];
  for (let i = index(von); i <= index(bis); i++) liste.push(monatAus(i));
  return liste;
}

/** Der Teil eines Monats, der in Zeitraum und Mietverhaeltnis faellt, oder null. */
function spanne(m: Monat, z: Zeitraum, mv: { von: Tag; bis: Tag }): Zeitraum | null {
  const von = spaeter(spaeter(ersterTagVon(m), z.von), mv.von);
  const bis = frueher(frueher(letzterTagVon(m), z.bis), mv.bis);
  return von <= bis ? { von, bis } : null;
}

/**
 * Ostersonntag nach der Gaussschen Osterformel in der Fassung fuer den
 * gregorianischen Kalender (Meeus, Jones, Butcher). Ganze Zahlen; kein Geld,
 * deshalb nicht ueber geld.ts.
 */
function ostersonntag(jahr: number): Tag {
  const a = jahr % 19;
  const b = Math.floor(jahr / 100);
  const c = jahr % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const monat = Math.floor((h + l - 7 * m + 114) / 31);
  const tag = ((h + l - 7 * m + 114) % 31) + 1;
  return `${jahr}-${zwei(monat)}-${zwei(tag)}`;
}

function tageSpaeter(t: Tag, n: number): Tag {
  const [j, m, d] = zerlege(t);
  return alsTag(new Date(Date.UTC(j, m - 1, d + n)));
}

/**
 * Die bundesweiten gesetzlichen Feiertage eines Jahres (ADR 0466, Punkt 1):
 * Neujahr, Karfreitag, Ostermontag, 1. Mai, Christi Himmelfahrt,
 * Pfingstmontag, Tag der Deutschen Einheit, beide Weihnachtstage.
 * Landesfeiertage zaehlen nicht mit, weil das Objekt sein Land nicht kennt.
 */
export function feiertageBundesweit(jahr: number): Set<Tag> {
  const ostern = ostersonntag(jahr);
  return new Set([
    `${jahr}-01-01`,
    tageSpaeter(ostern, -2),
    tageSpaeter(ostern, 1),
    `${jahr}-05-01`,
    tageSpaeter(ostern, 39),
    tageSpaeter(ostern, 50),
    `${jahr}-10-03`,
    `${jahr}-12-25`,
    `${jahr}-12-26`,
  ]);
}

/** Montag bis Freitag und kein bundesweiter Feiertag. */
export function istWerktag(t: Tag): boolean {
  const [j, m, d] = zerlege(t);
  const wochentag = new Date(Date.UTC(j, m - 1, d)).getUTCDay();
  if (wochentag === 0 || wochentag === 6) return false;
  return !feiertageBundesweit(j).has(t);
}

/**
 * Der erste Tag, an dem die Miete eines Monats faellig ist: der Tag nach
 * seinem dritten Werktag (ADR 0466, Punkt 1; § 556b Abs. 1 BGB, ungeprueft).
 * Im November 2026 ist der dritte Werktag Mittwoch, der 4.; faellig ab dem 5.
 */
export function faelligAb(m: Monat): Tag {
  let t = ersterTagVon(m);
  let werktage = 0;
  for (;;) {
    if (istWerktag(t)) werktage += 1;
    if (werktage === 3) return tageSpaeter(t, 1);
    t = tageSpaeter(t, 1);
  }
}

export function istFaellig(m: Monat, heute: Tag): boolean {
  return heute >= faelligAb(m);
}

/** Der letzte Monat, dessen Miete heute schon faellig ist. Die Kachel gilt ihm. */
export function letzterFaelligerMonat(heute: Tag): Monat {
  const dieser = monatVon(heute);
  return istFaellig(dieser, heute) ? dieser : monatAus(index(dieser) - 1);
}

// --- Was als bezahlt gilt ---------------------------------------------------

/** Ein Klick im Fenster. `geaendertAm` ist der Tag des Klicks in deutscher Zeit. */
export type Monatsklick = {
  mietverhaeltnisId: string;
  monat: Monat;
  bezahlt: boolean;
  geaendertAm: Tag;
};

/**
 * Eine Jahresbestaetigung aus den Finanzen (ADR 0399, Migration 0140), mit
 * dem Zeitraum, fuer den sie steht.
 */
export type Jahresbestaetigung = {
  mietverhaeltnisId: string;
  zeitraum: Zeitraum;
  /** `miete_bestaetigt_bis`. */
  bestaetigtBis: Tag;
  vollstaendig: boolean;
  /** Nur ohne `vollstaendig` von Bedeutung. */
  betragCent: number;
};

/** Eine Einzelzahlung der Art `miete` an einem Mietverhaeltnis, etwa vom Bankkonto. */
export type Bankeingang = {
  mietverhaeltnisId: string;
  tag: Tag;
};

/** Das Soll eines Monats, Kaltmiete und Vorauszahlung, oder null ohne bekannte Kaltmiete. */
function sollImMonat(mv: Mietverhaeltnisfinanz, m: Monat, z: Zeitraum): number | null {
  const s = spanne(m, z, mv);
  if (s === null) return 0;
  if (mv.kaltmieten.length === 0) return null;
  return sollGesamtIm(mv, s);
}

/**
 * Die Monate, die eine Jahresbestaetigung als bezahlt ausweist (ADR 0466,
 * Punkt 5).
 *
 * „vollständig“: jeder Monat des Zeitraums, der bis `bestaetigtBis` endet.
 *
 * Ein Betrag: vom aeltesten Monat des Zeitraums an, Monat fuer Monat mit der
 * in ihm geltenden Gesamtmiete. Nur wenn der Betrag genau nach einem vollen
 * Monat aufgeht, sind diese Monate bezahlt; sonst keiner. 7.200 € bei 800 € im
 * Monat sind Januar bis September; 7.500 € sind nichts. Ein Monat ohne
 * bekannte Kaltmiete beendet das Auffuellen ohne Ergebnis.
 */
export function monateAusJahresbestaetigung(mv: Mietverhaeltnisfinanz, j: Jahresbestaetigung): Monat[] {
  const monate = monateZwischen(j.zeitraum.von, j.zeitraum.bis).filter((m) => spanne(m, j.zeitraum, mv) !== null);
  if (j.vollstaendig) {
    return monate.filter((m) => frueher(letzterTagVon(m), j.zeitraum.bis) <= j.bestaetigtBis);
  }
  let rest = j.betragCent;
  const bezahlt: Monat[] = [];
  for (const m of monate) {
    if (rest === 0) break;
    const soll = sollImMonat(mv, m, j.zeitraum);
    if (soll === null || soll > rest) return [];
    if (soll === 0) continue;
    rest -= soll;
    bezahlt.push(m);
  }
  return rest === 0 ? bezahlt : [];
}

/** Woher ein Monat als bezahlt gilt. */
export type Quelle = 'bank' | 'hand' | 'jahr';

export type Monatsstand = {
  bezahlt: boolean;
  /** Null: nichts bekannt fuer diesen Monat. */
  quelle: Quelle | null;
  /** Der frueheste Tag einer Einzelzahlung im Monat. */
  bankAm: Tag | null;
  /** Der Tag des Klicks, wenn ein Klick gilt. */
  geaendertAm: Tag | null;
};

/**
 * Der Stand jedes Monats eines Mietverhaeltnisses, in der Rangfolge von oben.
 * Nur Monate mit einer Angabe stehen in der Karte; ein fehlender Monat ist
 * nicht bezahlt.
 */
export function monatsstaende(
  mv: Mietverhaeltnisfinanz,
  klicks: readonly Monatsklick[],
  jahre: readonly Jahresbestaetigung[],
  bank: readonly Bankeingang[],
): Map<Monat, Monatsstand> {
  const stand = new Map<Monat, Monatsstand>();
  for (const j of jahre) {
    if (j.mietverhaeltnisId !== mv.id) continue;
    for (const m of monateAusJahresbestaetigung(mv, j)) {
      stand.set(m, { bezahlt: true, quelle: 'jahr', bankAm: null, geaendertAm: null });
    }
  }
  for (const k of klicks) {
    if (k.mietverhaeltnisId !== mv.id) continue;
    stand.set(k.monat, { bezahlt: k.bezahlt, quelle: 'hand', bankAm: null, geaendertAm: k.geaendertAm });
  }
  for (const b of bank) {
    if (b.mietverhaeltnisId !== mv.id) continue;
    const m = monatVon(b.tag);
    const bisher = stand.get(m);
    const frueh = bisher?.bankAm && bisher.bankAm < b.tag ? bisher.bankAm : b.tag;
    stand.set(m, { bezahlt: true, quelle: 'bank', bankAm: frueh, geaendertAm: null });
  }
  return stand;
}

/** Die bezahlten Monate eines Mietverhaeltnisses, aufsteigend. Fuer Finanzen und Abrechnung. */
export function bezahlteMonate(stand: ReadonlyMap<Monat, Monatsstand>): Monat[] {
  return [...stand.entries()].filter(([, s]) => s.bezahlt).map(([m]) => m).sort();
}

/**
 * Ob jeder Monat, in dem das Mietverhaeltnis im Zeitraum besteht, bezahlt ist.
 * Nur dann gilt die Vorauszahlung im Schritt Kosten als vollstaendig gezahlt
 * (ADR 0466, Punkt 8). Ohne einen Tag im Zeitraum: nein.
 */
export function ganzerZeitraumBezahlt(mv: { von: Tag; bis: Tag }, z: Zeitraum, bezahlt: ReadonlySet<Monat>): boolean {
  const monate = monateZwischen(z.von, z.bis).filter((m) => spanne(m, z, mv) !== null);
  return monate.length > 0 && monate.every((m) => bezahlt.has(m));
}

// --- Fenster und Kachel -----------------------------------------------------

export type Fenstermietverhaeltnis = {
  mv: Mietverhaeltnisfinanz;
  /** Der Abrechnungszeitraum des Objekts, in dem der letzte faellige Monat beginnt. */
  laufend: Zeitraum;
  /** Der Zeitraum davor. */
  vorig: Zeitraum;
};

/**
 * Der Tag, an dem das Fenster eingefuehrt wurde (ADR 0466, Punkt 3). Ein
 * voriger Zeitraum, der davor endete, war nie im Fenster und kommt nicht
 * dazu: sonst stuende beim Start jedes unbestaetigte Vorjahr darin.
 */
export const EINFUEHRUNG: Tag = '2026-11-04';

export type Fenstereingabe = {
  heute: Tag;
  /** Freiwillig, fuer Tests; sonst `EINFUEHRUNG`. */
  einfuehrung?: Tag;
  mietverhaeltnisse: Fenstermietverhaeltnis[];
  klicks: Monatsklick[];
  jahre: Jahresbestaetigung[];
  bank: Bankeingang[];
};

export type Mieteingangsmonat = {
  mietverhaeltnisId: string;
  monat: Monat;
  /** Kaltmiete und Vorauszahlung des Monats, anteilig im Monat des Ein- oder Auszugs. Null ohne bekannte Kaltmiete. */
  sollCent: number | null;
  /** Ob die Miete des Monats heute schon faellig ist. */
  faellig: boolean;
  bezahlt: boolean;
  quelle: Quelle | null;
  bankAm: Tag | null;
  /** Der Tag des Klicks, wenn ein Klick gilt. */
  geaendertAm: Tag | null;
};

/**
 * Die Zeilen des Fensters (ADR 0466, Punkt 3), je Mietverhaeltnis die Monate
 * des laufenden Zeitraums bis zu seinem Ende, und die des vorigen, solange
 * dort ein faelliger Monat nicht bezahlt ist und er nicht vor der Einfuehrung
 * des Fensters endete. Beschnitten auf die Dauer des
 * Mietverhaeltnisses. Neueste Monate zuerst, darin die Reihenfolge der Eingabe.
 */
export function mieteingangsmonate(e: Fenstereingabe): Mieteingangsmonat[] {
  const zeilen: Mieteingangsmonat[] = [];
  for (const { mv, laufend, vorig } of e.mietverhaeltnisse) {
    const stand = monatsstaende(mv, e.klicks, e.jahre, e.bank);
    const zeile = (m: Monat, z: Zeitraum): Mieteingangsmonat => {
      const s = stand.get(m);
      return {
        mietverhaeltnisId: mv.id,
        monat: m,
        sollCent: sollImMonat(mv, m, z),
        faellig: istFaellig(m, e.heute),
        bezahlt: s?.bezahlt ?? false,
        quelle: s?.quelle ?? null,
        bankAm: s?.bankAm ?? null,
        geaendertAm: s?.quelle === 'hand' ? s.geaendertAm : null,
      };
    };
    const imZeitraum = (z: Zeitraum) => monateZwischen(z.von, z.bis)
      .filter((m) => spanne(m, z, mv) !== null)
      .map((m) => zeile(m, z));
    const jetzt = imZeitraum(laufend);
    const vorher = imZeitraum(vorig).filter((z) => !jetzt.some((x) => x.monat === z.monat));
    const vorherOffen = vorig.bis >= (e.einfuehrung ?? EINFUEHRUNG) && vorher.some((z) => z.faellig && !z.bezahlt);
    zeilen.push(...jetzt, ...(vorherOffen ? vorher : []));
  }
  // Stabil sortiert: neuester Monat zuerst, sonst die Reihenfolge der Eingabe.
  return zeilen
    .map((z, i) => ({ z, i }))
    .sort((a, b) => (a.z.monat === b.z.monat ? a.i - b.i : a.z.monat < b.z.monat ? 1 : -1))
    .map(({ z }) => z);
}

export type Kachelwert = {
  monat: Monat;
  /** Mietverhaeltnisse, die fuer den Monat Miete schulden. */
  erwartet: number;
  /** Davon bezahlt; null, wenn fuer den Monat nichts bekannt ist. */
  eingegangen: number | null;
  /** Der spaeteste Klick auf „bezahlt“ im Monat, der noch gilt (ADR 0466, Punkt 6). */
  bestaetigtAm: Tag | null;
};

/**
 * Der Wert der Kachel (ADR 0457, Punkt 2): der letzte faellige Monat, wie
 * viele Mietverhaeltnisse fuer ihn Miete schulden und wie viele davon
 * bezahlt sind. Null, wenn keines Miete schuldet; dann steht keine Kachel da.
 * Ein Mietverhaeltnis mit einem Soll von null schuldet nichts.
 */
export function kachelwert(zeilen: readonly Mieteingangsmonat[], heute: Tag): Kachelwert | null {
  const monat = letzterFaelligerMonat(heute);
  const imMonat = zeilen.filter((z) => z.monat === monat && z.sollCent !== 0);
  if (imMonat.length === 0) return null;
  const bezahlt = imMonat.filter((z) => z.bezahlt);
  const klicks = bezahlt.map((z) => z.geaendertAm).filter((t): t is Tag => t !== null).sort();
  return {
    monat,
    erwartet: imMonat.length,
    eingegangen: bezahlt.length === 0 ? null : bezahlt.length,
    bestaetigtAm: klicks.length === 0 ? null : klicks[klicks.length - 1],
  };
}
