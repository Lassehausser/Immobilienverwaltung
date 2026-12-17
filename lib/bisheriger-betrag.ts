// Ein Schreiben nennt einen anderen bisherigen Betrag, als das System kennt.
// ADR 0519, Issue #1718.
//
// **Der Anlass.** Ein Schreiben vom 27.01.2025 erhoeht zum 01.04.2025 die
// Miete und nennt die Vorauszahlung „bisher 235 €“. Das System kennt bis zum
// 31.03.2025 nur die 190 € aus dem Vertrag. Seit wann die 235 € galten, sagen
// die Unterlagen nicht; die Abrechnung 2025 rechnete Januar bis Maerz still mit
// 190 €.
//
// Hier stehen die Regeln, rein und ohne Datenbank:
//
//   1. Beim Uebernehmen (`abweichungBeimUebernehmen`): weicht der bisherige
//      Betrag laut Schreiben von der Stufe ab, die am Tag vor dem Stichtag
//      gilt? Bei der Vorauszahlung wird das gemerkt und nichts eingetragen;
//      bei der Kaltmiete und bei jeder mitvermieteten Sache (Garage,
//      Stellplatz) gilt der Betrag laut Schreiben ab dem Monat des Schreibens.
//   2. In der Abrechnung (`bisherigerBetragFrage`): betrifft die gemerkte
//      Abweichung diesen Zeitraum so, dass mindestens zwei Antworten
//      verschieden rechnen, fragt
//      die Abrechnung „Galt die Vorauszahlung von 235,00 € schon vor dem
//      01.01.2025?“. Und was eine Antwort daraus macht
//      (`beantworteBisherigenBetrag`).
//   3. Ohne Frage (`belegterBetrag`): beginnt der Zeitraum erst am oder nach
//      dem Datum des Schreibens, oder ergaeben alle Antworten fuer ihn dasselbe
//      (das Schreiben liegt im ersten Monat, nach dem gefragt wuerde), rechnet
//      er ab dem Monat des Schreibens mit dem Betrag laut Schreiben, und ein
//      Hinweis sagt es.
//
// **Kein Modell** (Regel 3): verglichen werden ganze Cent und Daten. **Der
// Rechenkern bleibt rein** (Regel 2): er bekommt eine Stufe, nie eine Frage.

import { centZuEuro } from './geld-text.ts';
import { satzZu } from './meldungen.ts';
import type { Betraege } from './mietanpassung.ts';
import type { BisherigerBetragAntwort, Serverhindernis } from './vertrag.ts';

// --- Tage und Monate ----------------------------------------------------------

function verschiebe(tag: string, um: number): string {
  const d = new Date(`${tag}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + um);
  return d.toISOString().slice(0, 10);
}

/** Der Tag davor, JJJJ-MM-TT. */
export function tagDavor(tag: string): string {
  return verschiebe(tag, -1);
}

/** Der Erste des Monats, in dem `tag` liegt. */
export function monatsanfang(tag: string): string {
  return `${tag.slice(0, 7)}-01`;
}

/** Der Erste des Folgemonats. */
export function naechsterMonat(tag: string): string {
  const jahr = Number(tag.slice(0, 4));
  const monat = Number(tag.slice(5, 7));
  return monat === 12 ? `${jahr + 1}-01-01` : `${jahr}-${String(monat + 1).padStart(2, '0')}-01`;
}

/** Der erste Monatserste am oder nach `tag`. */
function monatsanfangAb(tag: string): string {
  return tag.endsWith('-01') ? tag : naechsterMonat(tag);
}

const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September',
  'Oktober', 'November', 'Dezember'] as const;

/** „Januar 2025“. */
export function monatsname(monat: string): string {
  return `${MONATSNAMEN[Number(monat.slice(5, 7)) - 1]} ${monat.slice(0, 4)}`;
}

/** „27.01.2025“. */
export function datumText(tag: string): string {
  return `${tag.slice(8, 10)}.${tag.slice(5, 7)}.${tag.slice(0, 4)}`;
}

const frueher = (a: string, b: string) => (a <= b ? a : b);
const spaeter = (a: string, b: string) => (a >= b ? a : b);

// --- Was gespeichert ist ---------------------------------------------------------

/** Eine Stufe der Vorauszahlung, wie sie gespeichert ist. */
export type Vorauszahlungsstand = { gueltig_ab: string; betriebskosten_cent: number; heizkosten_cent: number };

/** Eine Stufe der Kaltmiete, wie sie gespeichert ist. `id` braucht nur, wer Sachen vergleicht. */
export type Kaltmietstand = { id?: string; gueltig_ab: string; betrag_cent: number };

/**
 * Was zum Vergleich der mitvermieteten Sachen gebraucht wird: die Sachen laut
 * Schreiben mit ihrem bisherigen Betrag, die Sachen des Mietverhaeltnisses und
 * ihre Betraege je Stufe der Kaltmiete (`mietsache_betrag`, Migration 0056).
 */
export type Sachenstand = {
  gelesen: readonly { art_code: string; alt_cent: number | null }[];
  vorhanden: readonly { id: string; art_code: string }[];
  betraege: readonly { mietsache_id: string; stufe_id: string; betrag_cent: number }[];
};

/** Eine mitvermietete Sache, deren bisheriger Betrag laut Schreiben ab dem Monat des Schreibens gilt. */
export type SacheAbSchreiben = { mietsache_id: string; art_code: string; ab: string; betrag_cent: number; vorher_cent: number };

/** Die Stufe, die an `tag` gilt: die letzte, die an oder vor ihm beginnt. */
export function amTag<T extends { gueltig_ab: string }>(reihe: readonly T[], tag: string): T | null {
  return [...reihe].filter((s) => s.gueltig_ab <= tag)
    .sort((a, b) => b.gueltig_ab.localeCompare(a.gueltig_ab))[0] ?? null;
}

/**
 * Eine gemerkte Abweichung: die Mietanpassung aus dem Schreiben, mit den
 * Spalten aus Migration 0162. `laut_schreiben` sind die bisherigen Betraege
 * laut Blatt (`vorauszahlung_*_alt_cent`, null, wo das Schreiben keinen nennt),
 * `laut_system` die Stufe, die beim Uebernehmen am Tag vor dem Stichtag galt.
 */
export type BisherigerBetrag = {
  mietanpassung_id: string;
  mietverhaeltnis_id: string;
  beleg_id: string | null;
  schreiben_datum: string;
  gilt_ab: string;
  laut_schreiben: { betriebskosten_cent: number | null; heizkosten_cent: number | null };
  laut_system: { betriebskosten_cent: number; heizkosten_cent: number };
};

/**
 * Der Tag, bis zu dem das Schreiben den bisherigen Betrag belegt: das Datum
 * des Schreibens, oder der Tag vor dem Stichtag, wenn das Schreiben erst
 * danach kam. Der Monat dieses Tages ist der erste, den das Schreiben belegt.
 */
function belegtBis(schreibenDatum: string, giltAb: string): string {
  return frueher(schreibenDatum, tagDavor(giltAb));
}

/** Der Betrag laut Schreiben; was es nicht nennt, bleibt wie gespeichert. */
function lautSchreiben(d: Pick<BisherigerBetrag, 'laut_schreiben'>, s: Vorauszahlungsstand): Vorauszahlungsstand {
  return {
    gueltig_ab: s.gueltig_ab,
    betriebskosten_cent: d.laut_schreiben.betriebskosten_cent ?? s.betriebskosten_cent,
    heizkosten_cent: d.laut_schreiben.heizkosten_cent ?? s.heizkosten_cent,
  };
}

function gleich(a: Omit<Vorauszahlungsstand, 'gueltig_ab'>, b: Omit<Vorauszahlungsstand, 'gueltig_ab'>): boolean {
  return a.betriebskosten_cent === b.betriebskosten_cent && a.heizkosten_cent === b.heizkosten_cent;
}

/**
 * Die Vorauszahlung im Satz: ein Betrag, oder beide mit ihrem Namen.
 * Zusammengezaehlt wird nicht: zwei getrennte Betraege bleiben zwei.
 */
export function vorauszahlungText(b: Omit<Vorauszahlungsstand, 'gueltig_ab'>): string {
  if (b.heizkosten_cent === 0) return `${centZuEuro(b.betriebskosten_cent)} €`;
  if (b.betriebskosten_cent === 0) return `${centZuEuro(b.heizkosten_cent)} € für Heizkosten`;
  return `${centZuEuro(b.betriebskosten_cent)} € für Betriebskosten und ${centZuEuro(b.heizkosten_cent)} € für Heizkosten`;
}

// --- 1. Beim Uebernehmen ----------------------------------------------------------

export type AbweichungBeimUebernehmen = {
  /** Die Vorauszahlung laut System am Tag vor dem Stichtag, wenn das Schreiben eine andere nennt. */
  vorauszahlung: { betriebskosten_cent: number; heizkosten_cent: number } | null;
  /** Die Kaltmiete laut Schreiben ab dem Monat des Schreibens, wenn sie von der laut System abweicht. */
  kaltmiete: { ab: string; betrag_cent: number; vorher_cent: number } | null;
  /**
   * Die mitvermieteten Sachen, deren bisheriger Betrag laut Schreiben von dem
   * laut System abweicht, ab dem Monat des Schreibens. Leer, wenn keine.
   * Neben `kaltmiete`: alle haengen an derselben Stufe der Kaltmiete, die dann
   * am Monat des Schreibens beginnt; die Kaltmiete darin ist die laut
   * Schreiben oder, ohne Abweichung, die bisherige (`kaltmiete_der_stufe`).
   */
  sachen: SacheAbSchreiben[];
  /** Die Kaltmiete der Stufe ab dem Monat des Schreibens, wenn eine entstehen muss. */
  kaltmiete_der_stufe: { ab: string; betrag_cent: number } | null;
};

/**
 * Weicht der bisherige Betrag laut Schreiben von der Stufe ab, die am Tag vor
 * dem Stichtag gilt? ADR 0519, Punkte 1 und 5, und fuer die mitvermieteten
 * Sachen Entscheidung 2 vom 2026-11-17.
 *
 * Gezaehlt wird nur eine Stufe, die **vor dem Monat des Schreibens** beginnt.
 * Beginnt sie spaeter, sagt das Schreiben ueber sie nichts: es ist aelter als
 * die Stufe. Verglichen wird nur, was das Schreiben nennt.
 *
 * `vorauszahlungen` und `kaltmieten` sind die Reihen nach dem Eintragen der
 * neuen Stufe zum Stichtag; am Tag davor gilt noch die alte.
 *
 * Eine Sache wird nur verglichen, wenn ihre Art im Schreiben einmal steht und
 * am Mietverhaeltnis genau eine Sache dieser Art hat (dieselbe Zuordnung wie
 * `sachbetraegeDerStufe`), und nur, wenn fuer sie an der Stufe am Tag vor dem
 * Stichtag ein Betrag steht. Fehlt er, ist fuer diese Stufe nichts vereinbart,
 * und das Schreiben ersetzt keine Vereinbarung.
 */
export function abweichungBeimUebernehmen(
  alt: Betraege,
  schreibenDatum: string,
  giltAb: string,
  vorauszahlungen: readonly Vorauszahlungsstand[],
  kaltmieten: readonly Kaltmietstand[],
  sachen: Sachenstand | null = null,
): AbweichungBeimUebernehmen {
  const vortag = tagDavor(giltAb);
  const ab = monatsanfang(belegtBis(schreibenDatum, giltAb));
  let vorauszahlung: AbweichungBeimUebernehmen['vorauszahlung'] = null;
  let kaltmiete: AbweichungBeimUebernehmen['kaltmiete'] = null;

  const sv = amTag(vorauszahlungen, vortag);
  const vzGenannt = alt.vorauszahlung_betriebskosten_cent !== null || alt.vorauszahlung_heizkosten_cent !== null;
  if (vzGenannt && sv && sv.gueltig_ab < ab) {
    const laut = lautSchreiben({
      laut_schreiben: {
        betriebskosten_cent: alt.vorauszahlung_betriebskosten_cent, heizkosten_cent: alt.vorauszahlung_heizkosten_cent,
      },
    }, sv);
    if (!gleich(laut, sv)) {
      vorauszahlung = { betriebskosten_cent: sv.betriebskosten_cent, heizkosten_cent: sv.heizkosten_cent };
    }
  }

  const sk = amTag(kaltmieten, vortag);
  if (alt.kaltmiete_cent !== null && sk && sk.gueltig_ab < ab && sk.betrag_cent !== alt.kaltmiete_cent) {
    kaltmiete = { ab, betrag_cent: alt.kaltmiete_cent, vorher_cent: sk.betrag_cent };
  }

  const abweichendeSachen: SacheAbSchreiben[] = [];
  if (sachen && sk && sk.gueltig_ab < ab && sk.id !== undefined) {
    for (const g of sachen.gelesen) {
      if (g.alt_cent === null) continue;
      if (sachen.gelesen.filter((x) => x.art_code === g.art_code).length !== 1) continue;
      const passend = sachen.vorhanden.filter((v) => v.art_code === g.art_code);
      if (passend.length !== 1) continue;
      const bekannt = sachen.betraege.find((b) => b.mietsache_id === passend[0].id && b.stufe_id === sk.id);
      if (!bekannt || bekannt.betrag_cent === g.alt_cent) continue;
      abweichendeSachen.push({
        mietsache_id: passend[0].id, art_code: g.art_code, ab, betrag_cent: g.alt_cent, vorher_cent: bekannt.betrag_cent,
      });
    }
  }
  const kaltmieteDerStufe = kaltmiete
    ? { ab, betrag_cent: kaltmiete.betrag_cent }
    : abweichendeSachen.length > 0 && sk ? { ab, betrag_cent: sk.betrag_cent } : null;
  return { vorauszahlung, kaltmiete, sachen: abweichendeSachen, kaltmiete_der_stufe: kaltmieteDerStufe };
}

// --- 2. Die Frage der Abrechnung ---------------------------------------------------

export type BisherigerBetragFrage = Extract<Serverhindernis, { art: 'bisheriger_betrag_offen' }>;

type Mietzeit = { id: string; beginn: string; ende: string | null };
type Zeitraum = { von: string; bis: string };

/**
 * Was fuer eine gemerkte Abweichung heute gilt, gegen die gespeicherte Reihe.
 * Null, wenn es nichts mehr gibt: die Stufe am Tag vor dem Stichtag traegt den
 * Betrag laut Schreiben schon (der Vermieter hat ihn eingetragen), oder sie
 * beginnt erst im Monat des Schreibens oder danach.
 */
function lage(d: BisherigerBetrag, reihe: readonly Vorauszahlungsstand[]) {
  const vortag = tagDavor(d.gilt_ab);
  const bis = belegtBis(d.schreiben_datum, d.gilt_ab);
  const belegtAb = monatsanfang(bis);
  const sv = amTag(reihe, vortag);
  if (!sv || sv.gueltig_ab >= belegtAb) return null;
  const laut = lautSchreiben(d, sv);
  if (gleich(laut, sv)) return null;
  return {
    vortag,
    /** Der erste Monat, den das Schreiben belegt. */
    belegtAb,
    /** Der frueheste Monat, ab dem der Betrag laut Schreiben gegolten haben kann. */
    fruehestens: naechsterMonat(sv.gueltig_ab),
    laut: { betriebskosten_cent: laut.betriebskosten_cent, heizkosten_cent: laut.heizkosten_cent },
    system: { betriebskosten_cent: sv.betriebskosten_cent, heizkosten_cent: sv.heizkosten_cent },
  };
}

function mietzeitImZeitraum(mv: Mietzeit, zeitraum: Zeitraum): { von: string; bis: string } | null {
  const von = spaeter(zeitraum.von, mv.beginn);
  const bis = mv.ende !== null ? frueher(zeitraum.bis, mv.ende) : zeitraum.bis;
  return von > bis ? null : { von, bis };
}

/**
 * Die Frage der Abrechnung zu einer gemerkten Abweichung, oder null. ADR 0519,
 * Punkte 2 und 3.
 *
 * Gefragt wird, wenn
 * - die Mietzeit im Zeitraum **vor dem Datum des Schreibens** beginnt und vor
 *   dem Stichtag (sonst belegt das Schreiben den Betrag, siehe
 *   `belegterBetrag`),
 * - der erste fragliche Monat `vor_dem` in den Zeitraum faellt: der erste
 *   Monatserste der Mietzeit im Zeitraum, aber nie vor dem Monat nach dem
 *   Beginn der Stufe, die das System kennt -- davor galt nachweislich sie --,
 *   und nie nach dem Monat des Schreibens,
 * - an `vor_dem` noch nicht der Betrag laut Schreiben eingetragen ist,
 * - und mindestens zwei Antworten fuer diesen Zeitraum verschieden rechnen
 *   (Lasse, 2026-11-17: „nicht fragen, wenn beide Antworten dasselbe
 *   ergeben“). „Davor“ rechnet hier wie der Monat `vor_dem`, und alle Monate
 *   nach dem Ende des Zeitraums rechnen gleich. Bleibt nur ein Ergebnis -- das
 *   Schreiben liegt im Monat `vor_dem` --, rechnet `belegterBetrag` es ohne
 *   Frage.
 *
 * Die Antworten: „davor“ (nur, wenn der Betrag vor `vor_dem` gegolten haben
 * kann), oder ein Monat aus `monate`: von `vor_dem` bis zum Monat des
 * Schreibens, nie vor dem Beginn des Zeitraums. Vorgewaehlt ist der Monat des
 * Schreibens.
 */
export function bisherigerBetragFrage(
  d: BisherigerBetrag,
  reihe: readonly Vorauszahlungsstand[],
  mv: Mietzeit,
  zeitraum: Zeitraum,
): BisherigerBetragFrage | null {
  const l = lage(d, reihe);
  if (!l) return null;
  const zeit = mietzeitImZeitraum(mv, zeitraum);
  if (!zeit) return null;
  if (!(zeit.von < d.schreiben_datum && zeit.von < d.gilt_ab)) return null;
  const vorDem = spaeter(monatsanfangAb(zeit.von), l.fruehestens);
  if (vorDem > l.belegtAb || vorDem > zeit.bis) return null;
  const an = amTag(reihe, vorDem);
  if (an && gleich(l.laut, an)) return null;

  const monate: { monat: string; name: string }[] = [];
  for (let m = vorDem; m <= l.belegtAb; m = naechsterMonat(m)) monate.push({ monat: m, name: monatsname(m) });
  if (verschiedeneErgebnisse(monate.map((m) => m.monat), zeit.bis) < 2) return null;
  const davorMoeglich = l.fruehestens < vorDem;
  const betrag = vorauszahlungText(l.laut);

  return {
    art: 'bisheriger_betrag_offen',
    mietverhaeltnis: mv.id,
    mietanpassung: d.mietanpassung_id,
    beleg_id: d.beleg_id,
    frage: satzZu('bisheriger_betrag_frage', {
      datum: datumText(d.schreiben_datum), betrag, eingetragen: vorauszahlungText(l.system),
      vor_dem: datumText(vorDem), davor_moeglich: davorMoeglich ? 'ja' : 'nein',
    }),
    laut_schreiben: l.laut,
    laut_system: l.system,
    schreiben_datum: d.schreiben_datum,
    stichtag: d.gilt_ab,
    vor_dem: vorDem,
    davor_moeglich: davorMoeglich,
    fruehestens: l.fruehestens,
    monate,
    vorausgewaehlt: l.belegtAb,
  };
}

/**
 * Wieviele verschiedene Ergebnisse die Monate der Liste fuer einen Zeitraum
 * bis `bis` haben: jeder Monat im Zeitraum eines, alle danach zusammen eines.
 * „Davor“ rechnet wie der erste Monat und zaehlt nicht extra.
 */
function verschiedeneErgebnisse(monate: readonly string[], bis: string): number {
  const darin = monate.filter((m) => m <= bis).length;
  return darin + (monate.length > darin ? 1 : 0);
}

/**
 * Was eine Antwort aus der Frage macht: die Stufe mit dem Betrag laut
 * Schreiben, und ihr fruehester Tag. ADR 0519, Punkt 2.
 *
 * - `davor`: die Stufe beginnt an `vor_dem`, und seit wann genau, bleibt
 *   offen -- frueher als `fruehestens` kann es nicht sein. Das ist eine
 *   Stufe mit unbekanntem Stichtag nach ADR 0236: eine Abrechnung fuer einen
 *   frueheren Zeitraum fragt danach von selbst (`vorauszahlung_stichtag_offen`).
 * - `ab`: die Stufe beginnt an diesem Monat, und der Tag steht fest.
 */
export function beantworteBisherigenBetrag(
  frage: BisherigerBetragFrage,
  antwort: Pick<BisherigerBetragAntwort, 'antwort' | 'ab'>,
): { gueltig_ab: string; gueltig_ab_fruehestens: string | null } | { mangel: 'davor' | 'monat' } {
  if (antwort.antwort === 'davor') {
    if (!frage.davor_moeglich) return { mangel: 'davor' };
    return { gueltig_ab: frage.vor_dem, gueltig_ab_fruehestens: frage.fruehestens };
  }
  if (typeof antwort.ab !== 'string' || !frage.monate.some((m) => m.monat === antwort.ab)) return { mangel: 'monat' };
  return { gueltig_ab: antwort.ab, gueltig_ab_fruehestens: null };
}

// --- 3. Ohne Frage --------------------------------------------------------------------

/** Eine Stufe, die nur in der Abrechnung steht: der Betrag laut Schreiben ab dem Monat des Schreibens. */
export type BelegteStufe = {
  mietverhaeltnis_id: string;
  gueltig_ab: string;
  betriebskosten_cent: number;
  heizkosten_cent: number;
  hinweis: {
    art: 'bisheriger_betrag_belegt';
    meldung: string;
    beleg_id: string | null;
    mietverhaeltnis: string;
    ab: string;
    betriebskosten_cent: number;
    heizkosten_cent: number;
  };
};

/**
 * Der Betrag laut Schreiben ab dem Monat des Schreibens, ohne Frage. ADR 0519,
 * Punkt 4.
 *
 * Gilt, wenn die Mietzeit im Zeitraum Tage zwischen dem Monat des Schreibens
 * und dem Stichtag hat und nicht gefragt wird (`bisherigerBetragFrage` null):
 * der Zeitraum beginnt erst am oder nach dem Datum des Schreibens, oder das
 * Schreiben liegt im ersten Monat, nach dem gefragt wuerde, und jede Antwort
 * ergaebe dasselbe (Lasse, 2026-11-17). Fuer diese Tage belegt das Schreiben
 * den Betrag. Die Stufe steht nur in der Rechnung
 * und nicht in der Datenbank: eine Abrechnung, die rechnet, schreibt nichts
 * (ADR 0231). Der Hinweis sagt, dass so gerechnet ist.
 */
export function belegterBetrag(
  d: BisherigerBetrag,
  reihe: readonly Vorauszahlungsstand[],
  mv: Mietzeit,
  zeitraum: Zeitraum,
): BelegteStufe | null {
  const l = lage(d, reihe);
  if (!l) return null;
  const zeit = mietzeitImZeitraum(mv, zeitraum);
  if (!zeit || zeit.bis < l.belegtAb || zeit.von > l.vortag) return null;
  if (bisherigerBetragFrage(d, reihe, mv, zeitraum) !== null) return null;
  const an = amTag(reihe, l.belegtAb);
  if (an && gleich(l.laut, an)) return null;
  return {
    mietverhaeltnis_id: mv.id,
    gueltig_ab: l.belegtAb,
    ...l.laut,
    hinweis: {
      art: 'bisheriger_betrag_belegt',
      meldung: satzZu('bisheriger_betrag_belegt', {
        datum: datumText(d.schreiben_datum),
        betrag: vorauszahlungText(l.laut),
        eingetragen: vorauszahlungText(l.system),
        monat: monatsname(l.belegtAb),
      }),
      beleg_id: d.beleg_id,
      mietverhaeltnis: mv.id,
      ab: l.belegtAb,
      ...l.laut,
    },
  };
}

/**
 * Die Fragen, die Stufen ohne Frage und ihre Hinweise fuer einen Zeitraum, aus
 * den Zeilen, die die Abrechnung ohnehin liest. Die Stufen ohne Frage kommen
 * mit `id` `belegt:<Mietanpassung>` in die Reihe der Rechnung.
 */
export function bisherigeBetraegeImZeitraum<Z extends { mietverhaeltnis_id: string; gueltig_ab: string; betriebskosten_cent: number | null; heizkosten_cent: number | null }>(
  abweichungen: readonly BisherigerBetrag[],
  mvs: readonly Mietzeit[],
  vorauszahlungen: readonly Z[],
  zeitraum: Zeitraum,
): { fragen: BisherigerBetragFrage[]; stufen: BelegteStufe[] } {
  const fragen: BisherigerBetragFrage[] = [];
  const stufen: BelegteStufe[] = [];
  for (const d of abweichungen) {
    const mv = mvs.find((m) => m.id === d.mietverhaeltnis_id);
    if (!mv) continue;
    const reihe = vorauszahlungen.filter((v) => v.mietverhaeltnis_id === mv.id).map((v) => ({
      gueltig_ab: v.gueltig_ab, betriebskosten_cent: Number(v.betriebskosten_cent ?? 0), heizkosten_cent: Number(v.heizkosten_cent ?? 0),
    }));
    const frage = bisherigerBetragFrage(d, reihe, mv, zeitraum);
    if (frage) {
      fragen.push(frage);
      continue;
    }
    const stufe = belegterBetrag(d, reihe, mv, zeitraum);
    if (stufe) stufen.push(stufe);
  }
  return { fragen, stufen };
}
