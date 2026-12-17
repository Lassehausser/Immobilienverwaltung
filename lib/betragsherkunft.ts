// Woher ein Betrag stammt, und was aus einem Stichtag wird, den niemand kennt.
// ADR 0236, Issue #523; seit ADR 0275 (Issue #654) ohne Rueckfrage.
//
// **Der Anlass.** Beim Einrichten ueberschrieb der Vermieter die gelesene Miete
// oder Vorauszahlung mit der heutigen, und das System nahm sie als gueltig
// seit dem Einzug. Bei der Vorauszahlung macht das die Abrechnung still
// falsch: der Rechenkern zieht die vereinbarte Vorauszahlung je Stichtag ab.
//
// Hier stehen die Regeln, rein und ohne Datenbank:
//
//   1. Welche Betraege ersetzt sind (`betragsfragen`): ein gelesener Betrag
//      ist durch einen anderen ersetzt, und kein mitbestaetigtes Schreiben
//      aendert diesen Betrag. Gefragt wird danach seit ADR 0275 nicht mehr.
//   2. Was die Angaben bedeuten (`pruefeBetragsantworten`,
//      `planeHerkunft`): ohne Angabe ist ein ersetzter Betrag ein Lesefehler
//      und aendert nichts an den Stufen. Nur die Angabe "geaendert ab" laesst
//      den gelesenen Betrag ab Beginn stehen und legt den eingetragenen als
//      Mietanpassung von Hand auf ihren Stichtag -- bei "weiss ich nicht" auf
//      den spaetesten moeglichen Tag, mit dem fruehesten daneben.
//   3. Wann die Abrechnung fragt (`stichtagsfrage`): nur bei der
//      Vorauszahlung, und nur, wenn die Spanne des Stichtags so in den
//      Zeitraum faellt, dass sie das Ergebnis aendern koennte. Und was eine
//      Antwort aus der Spanne macht (`beantworteStichtagsfrage`).
//
// **Kein Modell** (Regel 3): verglichen werden ganze Cent und Daten. **Der
// Rechenkern bleibt rein** (Regel 2): eine Spanne erreicht ihn nie, die
// Abrechnung haelt vorher an.

import { zustimmungMitVertrag, type Betraege, type Zustimmungsstand } from './mietanpassung.ts';
import type { Anlass } from './beleg/pruefung.ts';
import {
  UEBERSCHREIBBARE_BETRAEGE,
  type Betragsantwort, type Betragsfrage, type Betragsherkunft, type Mietverhaeltniseingabe, type Serverhindernis,
  type Stichtagsantwort, type Stufenherkunft, type UeberschreibbarerBetrag,
} from './vertrag.ts';

// --- Tage --------------------------------------------------------------------

const DATUMSFORM = /^\d{4}-\d{2}-\d{2}$/;

/** Ein Tag in der Form JJJJ-MM-TT, den es im Kalender gibt. */
export function istTag(wert: unknown): wert is string {
  if (typeof wert !== 'string' || !DATUMSFORM.test(wert)) return false;
  const d = new Date(`${wert}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === wert;
}

function verschiebe(tag: string, um: number): string {
  const d = new Date(`${tag}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + um);
  return d.toISOString().slice(0, 10);
}

export function tagDanach(tag: string): string {
  return verschiebe(tag, 1);
}

export function tagDavor(tag: string): string {
  return verschiebe(tag, -1);
}

const frueher = (a: string, b: string) => (a <= b ? a : b);
const spaeter = (a: string, b: string) => (a >= b ? a : b);

// --- 1. Welche Betraege ersetzt sind -------------------------------------------

/** Welcher Betrag einer bestaetigten Erhoehung zu welchem Feld gehoert. */
const NEU_ZU: Record<UeberschreibbarerBetrag, 'kaltmiete_neu_cent' | 'vorauszahlung_betriebskosten_neu_cent' | 'vorauszahlung_heizkosten_neu_cent'> = {
  kaltmiete_cent: 'kaltmiete_neu_cent',
  vorauszahlung_betriebskosten_cent: 'vorauszahlung_betriebskosten_neu_cent',
  vorauszahlung_heizkosten_cent: 'vorauszahlung_heizkosten_neu_cent',
};

type Bestaetigte = Partial<Record<(typeof NEU_ZU)[UeberschreibbarerBetrag], number | null>>;

const zahl = (w: unknown): number | null => (typeof w === 'number' && Number.isSafeInteger(w) ? w : null);

/**
 * Die Betraege der ersten Stufe, wie der Vermieter sie schickt: die Stufe am
 * Beginn. Dieselbe Stelle, die der Feldabgleich liest (`vergleicheVertrag`),
 * mit einem Unterschied: eine Liste ohne Stufe am Beginn hat keinen ersten
 * Betrag, und dann gibt es nichts zu fragen.
 *
 * Der Notbehelf `kaltmiete_cent` zaehlt nur, wenn keine Liste dasteht, und
 * null Euro ist dort kein Betrag -- aus ihm entsteht keine Stufe
 * (`kaltmietenAus`, lib/server/stammdaten.ts).
 */
export function eingegebeneBetraege(
  mv: Pick<Mietverhaeltniseingabe, 'beginn' | 'kaltmiete_cent' | 'kaltmieten' | 'vorauszahlungen'>,
): Betraege {
  const km = mv.kaltmieten?.length
    ? zahl(mv.kaltmieten.find((k) => k.gueltig_ab === mv.beginn)?.betrag_cent)
    : (zahl(mv.kaltmiete_cent) === 0 ? null : zahl(mv.kaltmiete_cent));
  const vz = (mv.vorauszahlungen ?? []).find((v) => v.gueltig_ab === mv.beginn) ?? null;
  return {
    kaltmiete_cent: km,
    vorauszahlung_betriebskosten_cent: vz ? zahl(vz.betriebskosten_cent) : null,
    vorauszahlung_heizkosten_cent: vz ? zahl(vz.heizkosten_cent) : null,
  };
}

/**
 * Die Spanne, in der ein Stichtag nach dem Beginn liegen kann: vom Tag danach
 * bis heute, oder bis zum Ende, wenn das Mietverhaeltnis schon vorher endet.
 * `fruehestens` nach `spaetestens` heisst: seitdem kann nichts erhoeht worden
 * sein -- der Vertrag beginnt heute oder spaeter.
 */
export function betragsspanne(beginn: string, ende: string | null, heute: string): { fruehestens: string; spaetestens: string } {
  return { fruehestens: tagDanach(beginn), spaetestens: ende !== null ? frueher(ende, heute) : heute };
}

/**
 * Welche Betraege der Vermieter ersetzt hat. ADR 0236, Punkt 1; seit ADR 0275
 * wird danach nicht mehr gefragt -- ohne Angabe ist jeder davon ein
 * Lesefehler, und nur zu ihnen wirkt die Angabe "geaendert ab".
 *
 * Ein Betrag zaehlt, wenn
 * - er gelesen ist (ein leer gelesenes Feld, das der Vermieter fuellt, ist
 *   keine Berichtigung),
 * - der Vermieter einen **anderen** eingetragen hat (ein geleertes Feld ist
 *   kein anderer Betrag; ein Feld auf 0 schon), und
 * - keine der Erhoehungen, die er mit dem Vertrag bestaetigt, diesen Betrag
 *   aendert (ADR 0226). Dann erklaert das Schreiben den Unterschied, und
 *   gefragt wird nicht -- auch nicht, wenn der Betrag danach anders heisst.
 */
export function betragsfragen(
  gelesen: Betraege,
  eingegeben: Betraege,
  bestaetigt: readonly Bestaetigte[],
  spanne: { fruehestens: string; spaetestens: string },
): Betragsfrage[] {
  const fragen: Betragsfrage[] = [];
  for (const feld of UEBERSCHREIBBARE_BETRAEGE) {
    const g = gelesen[feld];
    const e = eingegeben[feld];
    if (g === null || e === null || g === e) continue;
    if (bestaetigt.some((b) => zahl(b[NEU_ZU[feld]]) !== null)) continue;
    fragen.push({ feld, gelesen_cent: g, eingegeben_cent: e, ...spanne });
  }
  return fragen;
}

// --- 2. Was die Angaben bedeuten ------------------------------------------------

export type Antwortpruefung = {
  maengel: string[];
  /**
   * Je ersetztem Betrag, was gilt: ohne Angabe `lesefehler` (ADR 0275,
   * Punkt 1), mit "geaendert ab" `erhoeht` (Punkt 2). Ohne Maengel steht hier
   * jeder ersetzte Betrag.
   */
  antworten: Partial<Record<UeberschreibbarerBetrag, Betragsantwort>>;
};

const NAME: Record<UeberschreibbarerBetrag, string> = {
  kaltmiete_cent: 'Die Kaltmiete',
  vorauszahlung_betriebskosten_cent: 'Die Betriebskostenvorauszahlung',
  vorauszahlung_heizkosten_cent: 'Die Heizkostenvorauszahlung',
};

function datumText(tag: string): string {
  return `${tag.slice(8, 10)}.${tag.slice(5, 7)}.${tag.slice(0, 4)}`;
}

/**
 * Die Angaben in `ueberschrieben`, gegen die ersetzten Betraege gehalten. Alle
 * Maengel auf einmal. ADR 0275.
 *
 * Je ersetztem Betrag:
 * - **keine Angabe**: ein Lesefehler, ohne Rueckfrage (Punkt 1);
 * - `{ geaendert_ab: JJJJ-MM-TT | null }`: der Betrag hat sich seit
 *   Vertragsbeginn geaendert, ab diesem Tag oder "weiss ich nicht" (Punkt 2);
 * - die Antwortform aus ADR 0236, `{ art: 'lesefehler' }` oder
 *   `{ art: 'erhoeht', gilt_ab }`, bleibt als Eingang erlaubt, bis die
 *   Oberflaeche auf die Angabe umgestellt ist, und bedeutet dasselbe.
 *
 * Eine Angabe zu einem Betrag, der nicht ersetzt ist, wird nicht gelesen
 * (ADR 0275, Punkt 3): sie aendert nichts, und die Oberflaeche darf sie
 * stehen lassen, wenn der Vermieter den Betrag zurueckgesetzt hat. Ein Name,
 * den es nicht gibt, ist dagegen ein Mangel -- er ist ein Tippfehler, und die
 * Angabe, die gemeint war, fehlt dann.
 *
 * `belegt` sind die Stichtage der Erhoehungen, die mit dem Vertrag bestaetigt
 * werden: zwei Anpassungen zum selben Tag gibt es nicht
 * (`ma_je_stichtag_eine_geltende`, Migration 0054).
 */
export function pruefeBetragsantworten(
  roh: unknown,
  fragen: readonly Betragsfrage[],
  belegt: readonly string[] = [],
): Antwortpruefung {
  const maengel: string[] = [];
  const antworten: Antwortpruefung['antworten'] = {};
  if (roh !== undefined && roh !== null && (typeof roh !== 'object' || Array.isArray(roh))) {
    return { maengel: ['ueberschrieben ist kein Objekt mit einer Angabe je Betrag.'], antworten };
  }
  const eingang = (roh ?? {}) as Record<string, unknown>;
  for (const name of Object.keys(eingang)) {
    if (!(UEBERSCHREIBBARE_BETRAEGE as readonly string[]).includes(name)) {
      maengel.push(`ueberschrieben nennt einen Betrag, den es nicht gibt: ${name}.`);
    }
  }

  for (const frage of fragen) {
    const a = eingang[frage.feld];
    if (a === undefined || a === null) {
      antworten[frage.feld] = { art: 'lesefehler' };
      continue;
    }
    const wer = NAME[frage.feld];
    if (typeof a !== 'object' || Array.isArray(a)) {
      maengel.push(`${wer}: die Angabe ist kein Objekt mit geaendert_ab.`);
      continue;
    }
    const neu = 'geaendert_ab' in a;
    const art = (a as { art?: unknown }).art;
    if (neu && art !== undefined) {
      maengel.push(`${wer}: entweder geaendert_ab oder art, nicht beides.`);
      continue;
    }
    if (!neu && art !== 'lesefehler' && art !== 'erhoeht') {
      maengel.push(`${wer}: die Angabe ist weder geaendert_ab noch „lesefehler“ oder „erhoeht“.`);
      continue;
    }
    if (art === 'lesefehler') {
      antworten[frage.feld] = { art: 'lesefehler' };
      continue;
    }
    const schluessel = neu ? 'geaendert_ab' : 'gilt_ab';
    if (!(schluessel in a)) {
      maengel.push(`${wer}: zu „erhoeht“ gehört gilt_ab, ein Datum oder null für „weiß ich nicht“.`);
      continue;
    }
    if (frage.fruehestens > frage.spaetestens) {
      maengel.push(`${wer}: das Mietverhältnis beginnt erst am ${datumText(tagDavor(frage.fruehestens))}, `
        + 'seitdem kann sich der Betrag nicht geändert haben. Ohne geaendert_ab gilt er als Lesefehler.');
      continue;
    }
    const tag = (a as Record<string, unknown>)[schluessel];
    if (tag === null) {
      antworten[frage.feld] = { art: 'erhoeht', gilt_ab: null };
      continue;
    }
    if (!istTag(tag)) {
      maengel.push(`${wer}: ${schluessel} ist kein Datum in der Form JJJJ-MM-TT.`);
      continue;
    }
    if (tag < frage.fruehestens || tag > frage.spaetestens) {
      maengel.push(`${wer}: eine Änderung seit Vertragsbeginn gilt frühestens ab dem ${datumText(frage.fruehestens)} `
        + `und spätestens ab dem ${datumText(frage.spaetestens)}.`);
      continue;
    }
    if (belegt.includes(tag)) {
      maengel.push(`${wer}: ab dem ${datumText(tag)} gilt schon eine Erhöhung aus einem Schreiben. `
        + 'Zwei Erhöhungen ab demselben Tag gibt es nicht.');
      continue;
    }
    antworten[frage.feld] = { art: 'erhoeht', gilt_ab: tag };
  }

  return { maengel, antworten };
}

/** Eine Erhoehung, wie sie aus einer oder mehreren Angaben "geaendert ab" entsteht. */
export type GeplanteErhoehung = {
  /** Der Stichtag, mit dem gerechnet wird; bei unbekanntem der spaeteste. */
  gilt_ab: string;
  /** Die Spanne einer Stufe mit unbekanntem Stichtag, je Reihe; sonst null. */
  fruehestens: { kaltmiete: string | null; vorauszahlung: string | null };
  neu: Betraege;
  felder: UeberschreibbarerBetrag[];
  anlass: Anlass;
  zustimmung: Zustimmungsstand;
};

export type Herkunftsplan = {
  /** Das Mietverhaeltnis zum Anlegen: ab Beginn der gelesene Betrag, wo seitdem erhoeht wurde. */
  mv: Mietverhaeltniseingabe;
  /** Die Herkunft der ersten Stufe je Reihe. */
  erste: { kaltmiete: 'vertrag' | 'lesefehler'; vorauszahlung: 'vertrag' | 'lesefehler' };
  erhoehungen: GeplanteErhoehung[];
};

const VZ: readonly UeberschreibbarerBetrag[] = ['vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent'];

/**
 * Was aus den Angaben wird. ADR 0275, Punkte 1 und 2, mit den Festlegungen,
 * die aus ADR 0236 weiter gelten.
 *
 * - **Lesefehler** (ohne Angabe): der eingetragene Betrag bleibt ab Beginn,
 *   wie er kam; die erste Stufe heisst danach "als Lesefehler korrigiert".
 * - **Erhoeht** ("geaendert ab"): ab Beginn steht wieder der gelesene Betrag ("laut Vertrag"),
 *   und der eingetragene wird eine Mietanpassung von Hand. Ein unbekannter
 *   Stichtag steht am spaetesten Tag der Spanne, der frueheste an der Stufe.
 *   Zwei Betraege mit demselben Stichtag ergeben eine Anpassung, mit
 *   verschiedenen zwei; zwei unbekannte stehen am selben spaetesten Tag und
 *   damit in einer (je Reihe mit eigener Spanne).
 * - **Anlass** ohne Frage: mit der Kaltmiete Mieterhoehung, sonst
 *   Vorauszahlungsanpassung. **Zustimmung** nach der Regel fuer Erhoehungen
 *   mit dem Vertrag (`zustimmungMitVertrag`); bei unbekanntem Stichtag nie
 *   gefragt.
 *
 * Die Betriebs- und die Heizkostenvorauszahlung stehen in einer Stufe. Ist
 * eine von beiden berichtigt, heisst die erste Stufe "als Lesefehler
 * korrigiert".
 */
export function planeHerkunft(
  mv: Mietverhaeltniseingabe,
  fragen: readonly Betragsfrage[],
  antworten: Partial<Record<UeberschreibbarerBetrag, Betragsantwort>>,
  heute: string,
): Herkunftsplan {
  const erhoeht = fragen.filter((f) => antworten[f.feld]?.art === 'erhoeht');
  const gelesen = (feld: UeberschreibbarerBetrag) => erhoeht.find((f) => f.feld === feld)?.gelesen_cent;

  const km = gelesen('kaltmiete_cent');
  const bk = gelesen('vorauszahlung_betriebskosten_cent');
  const hk = gelesen('vorauszahlung_heizkosten_cent');
  const neuMv: Mietverhaeltniseingabe = {
    ...mv,
    ...(km !== undefined && !mv.kaltmieten?.length ? { kaltmiete_cent: km } : {}),
    ...(mv.kaltmieten ? {
      kaltmieten: mv.kaltmieten.map((k) => (km !== undefined && k.gueltig_ab === mv.beginn ? { ...k, betrag_cent: km } : k)),
    } : {}),
    vorauszahlungen: (mv.vorauszahlungen ?? []).map((v) => (v.gueltig_ab !== mv.beginn ? v : {
      ...v,
      ...(bk !== undefined ? { betriebskosten_cent: bk } : {}),
      ...(hk !== undefined ? { heizkosten_cent: hk } : {}),
    })),
  };

  const lesefehler = (feld: UeberschreibbarerBetrag) => antworten[feld]?.art === 'lesefehler'
    && fragen.some((f) => f.feld === feld);

  const gruppen = new Map<string, GeplanteErhoehung & { unbekannt: boolean }>();
  for (const f of erhoeht) {
    const a = antworten[f.feld] as { art: 'erhoeht'; gilt_ab: string | null };
    const tag = a.gilt_ab ?? f.spaetestens;
    const g = gruppen.get(tag) ?? {
      gilt_ab: tag,
      fruehestens: { kaltmiete: null, vorauszahlung: null },
      neu: { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
      felder: [],
      anlass: 'vorauszahlungsanpassung' as Anlass,
      zustimmung: 'nicht_noetig' as Zustimmungsstand,
      unbekannt: false,
    };
    g.neu[f.feld] = f.eingegeben_cent;
    g.felder.push(f.feld);
    if (a.gilt_ab === null) {
      g.unbekannt = true;
      // Eine Spanne nur, wo es eine gibt: faellt der frueheste Tag auf den
      // spaetesten, steht der Stichtag fest.
      const spanne = f.fruehestens < tag ? f.fruehestens : null;
      if (f.feld === 'kaltmiete_cent') g.fruehestens.kaltmiete = spanne;
      else g.fruehestens.vorauszahlung = spanne;
    }
    gruppen.set(tag, g);
  }

  const erhoehungen = [...gruppen.values()]
    .sort((a, b) => a.gilt_ab.localeCompare(b.gilt_ab))
    .map(({ unbekannt, ...g }) => {
      const anlass: Anlass = g.felder.includes('kaltmiete_cent') ? 'mieterhoehung' : 'vorauszahlungsanpassung';
      return { ...g, anlass, zustimmung: unbekannt ? 'nicht_noetig' : zustimmungMitVertrag(anlass, g.gilt_ab, heute) };
    });

  return {
    mv: neuMv,
    erste: {
      kaltmiete: lesefehler('kaltmiete_cent') ? 'lesefehler' : 'vertrag',
      vorauszahlung: VZ.some(lesefehler) ? 'lesefehler' : 'vertrag',
    },
    erhoehungen,
  };
}

// --- 3. Wann die Abrechnung fragt ----------------------------------------------

/** Eine Stufe der Vorauszahlung, wie die Abrechnung sie liest. */
export type Vorauszahlungsstufe = {
  id: string;
  gueltig_ab: string;
  gueltig_ab_fruehestens: string | null;
  betriebskosten_cent: number;
  heizkosten_cent: number;
};

type Stichtagshindernis = Extract<Serverhindernis, { art: 'vorauszahlung_stichtag_offen' }>;

/**
 * Die Frage der Abrechnung zu einer Stufe mit unbekanntem Stichtag, oder null.
 * ADR 0236, zweite Festlegung.
 *
 * Gefragt wird, wenn der Stichtag irgendwo zwischen `fruehestens` und
 * `spaetestens` liegen kann und davon abhaengt, wie viele Tage des Zeitraums
 * -- genauer: der Zeit, in der das Mietverhaeltnis im Zeitraum lief, `von`
 * bis `bis` -- mit welcher Vorauszahlung rechnen. Das ist genau dann so, wenn
 * die Spanne nicht ganz vor `von` endet und nicht ganz nach `bis` beginnt.
 * Sonst rechnet jeder moegliche Stichtag gleich, und es gibt nichts zu fragen.
 *
 * Der frueheste Tag ist nie frueher als der Tag nach der vorigen Stufe: eine
 * Stufe, die der Vermieter inzwischen dazwischen eingetragen hat, grenzt die
 * Spanne ein.
 *
 * Welche Antworten moeglich sind, rechnet der Server und nicht die Oberflaeche
 * (ADR 0045): "die ganze Zeit" nur, wenn der Stichtag am Anfang liegen kann;
 * "noch die fruehere" nur, wenn er nach dem Ende liegen kann; "ab" fuer jeden
 * Tag dazwischen.
 */
export function stichtagsfrage(
  stufe: Vorauszahlungsstufe,
  reihe: readonly Vorauszahlungsstufe[],
  mv: { id: string; beginn: string; ende: string | null },
  zeitraum: { von: string; bis: string },
): Stichtagshindernis | null {
  if (!stufe.gueltig_ab_fruehestens) return null;
  const vorige = reihe.filter((s) => s.gueltig_ab < stufe.gueltig_ab)
    .sort((a, b) => b.gueltig_ab.localeCompare(a.gueltig_ab))[0] ?? null;
  const fruehestens = vorige ? spaeter(stufe.gueltig_ab_fruehestens, tagDanach(vorige.gueltig_ab)) : stufe.gueltig_ab_fruehestens;
  const spaetestens = stufe.gueltig_ab;
  const von = spaeter(zeitraum.von, mv.beginn);
  const bis = mv.ende !== null ? frueher(zeitraum.bis, mv.ende) : zeitraum.bis;
  if (von > bis) return null;
  if (!(fruehestens <= bis && spaetestens > von)) return null;

  const abVon = spaeter(fruehestens, tagDanach(von));
  const abBis = frueher(spaetestens, bis);
  const antworten: Stichtagsantwort['antwort'][] = [];
  if (fruehestens <= von) antworten.push('ganzer_zeitraum');
  if (abVon <= abBis) antworten.push('ab');
  if (spaetestens > bis) antworten.push('frueher');

  return {
    art: 'vorauszahlung_stichtag_offen',
    mietverhaeltnis: mv.id,
    stufe: stufe.id,
    betriebskosten_cent: stufe.betriebskosten_cent,
    heizkosten_cent: stufe.heizkosten_cent,
    frueher_betriebskosten_cent: vorige?.betriebskosten_cent ?? null,
    frueher_heizkosten_cent: vorige?.heizkosten_cent ?? null,
    fruehestens,
    spaetestens,
    von,
    bis,
    antworten,
    ab_von: abVon,
    ab_bis: abBis,
  };
}

/**
 * Was eine Antwort aus der Spanne macht. ADR 0236: "Jede Antwort engt die
 * Spanne ein."
 *
 * - `ganzer_zeitraum`: der Stichtag liegt spaetestens am Anfang (`von`); die
 *   Stufe rueckt dorthin, der frueheste Tag bleibt.
 * - `ab`: der Stichtag ist dieser Tag.
 * - `frueher`: der Stichtag liegt nach dem Ende (`bis`); der frueheste Tag
 *   rueckt auf den Tag danach, die Stufe bleibt.
 *
 * Fallen danach fruehester und spaetester Tag zusammen, steht der Stichtag
 * fest (`gueltig_ab_fruehestens` null). Null zurueck heisst: zu dieser Stufe
 * ist in diesem Zeitraum nichts zu fragen.
 */
export function beantworteStichtagsfrage(
  frage: Stichtagshindernis,
  antwort: Stichtagsantwort,
): { gueltig_ab: string; gueltig_ab_fruehestens: string | null } | { mangel: string } {
  if (!frage.antworten.includes(antwort.antwort)) {
    return { mangel: `Die Antwort „${antwort.antwort}“ ist hier nicht möglich. Möglich: ${frage.antworten.join(', ')}.` };
  }
  let ab = frage.spaetestens;
  let fruehestens: string | null = frage.fruehestens;
  if (antwort.antwort === 'ganzer_zeitraum') {
    ab = frage.von;
  } else if (antwort.antwort === 'frueher') {
    fruehestens = tagDanach(frage.bis);
  } else {
    if (!istTag(antwort.ab)) return { mangel: 'Tragen Sie ein, ab welchem Tag der Betrag gilt.' };
    if (antwort.ab < frage.ab_von || antwort.ab > frage.ab_bis) {
      return { mangel: `Der Tag liegt nicht zwischen dem ${datumText(frage.ab_von)} und dem ${datumText(frage.ab_bis)}.` };
    }
    ab = antwort.ab;
    fruehestens = null;
  }
  if (fruehestens !== null && fruehestens >= ab) fruehestens = null;
  return { gueltig_ab: ab, gueltig_ab_fruehestens: fruehestens };
}

export function alsStufe(z: Record<string, unknown>): Vorauszahlungsstufe {
  return {
    id: String(z.id),
    gueltig_ab: String(z.gueltig_ab),
    gueltig_ab_fruehestens: (z.gueltig_ab_fruehestens as string | null | undefined) ?? null,
    betriebskosten_cent: Number(z.betriebskosten_cent ?? 0),
    heizkosten_cent: Number(z.heizkosten_cent ?? 0),
  };
}

/**
 * Die Fragen der Abrechnung zu Vorauszahlungen mit unbekanntem Stichtag, aus
 * den Zeilen, die `ladeUndRechne` ohnehin liest (lib/server/abrechnung.ts).
 */
export function offeneStichtage(
  mvs: readonly { id: string; beginn: string; ende: string | null }[],
  vorauszahlungen: readonly Record<string, unknown>[],
  zeitraum: { von: string; bis: string },
): Serverhindernis[] {
  const gruende: Serverhindernis[] = [];
  for (const mv of mvs) {
    const reihe = vorauszahlungen.filter((v) => String(v.mietverhaeltnis_id) === mv.id).map(alsStufe);
    for (const stufe of reihe) {
      const frage = stichtagsfrage(stufe, reihe, mv, zeitraum);
      if (frage) gruende.push(frage);
    }
  }
  return gruende;
}

// --- 4. Was an jeder Stufe steht -------------------------------------------------

const HERKUNFTSARTEN: readonly Betragsherkunft['art'][] = ['vertrag', 'lesefehler', 'schreiben', 'hand'];

/**
 * Herkunft und Spanne einer gespeicherten Stufe, wie die Stammdaten sie
 * schicken. ADR 0236, Punkt 4.
 *
 * `schreibenDatum` ist das Datum des Schreibens der geltenden Mietanpassung
 * zum selben Stichtag; es steht dort und nicht an der Stufe. Eine Zeile ohne
 * die Spalten aus Migration 0068 sagt nichts ueber ihre Herkunft, und dann
 * steht hier nichts -- geraten wird keine.
 */
export function herkunftDerStufe(
  zeile: Record<string, unknown>,
  schreibenDatum: string | null,
): Stufenherkunft {
  const art = zeile.herkunft as Betragsherkunft['art'] | undefined;
  if (art === undefined || !HERKUNFTSARTEN.includes(art)) return {};
  return {
    herkunft: {
      art,
      datum: art === 'hand' ? ((zeile.herkunft_am as string | null) ?? null)
        : art === 'schreiben' ? schreibenDatum : null,
    },
    gueltig_ab_fruehestens: (zeile.gueltig_ab_fruehestens as string | null | undefined) ?? null,
  };
}
