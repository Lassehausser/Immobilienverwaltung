// Die Lohnkosten nach § 35a EStG, die ein Messdienst je Wohnung druckt.
// ADR 0403 (aendert ADR 0381, Punkt 7), Issue #1172.
//
// Promess weist je Wohnung einen Block „Haushaltsnahe Dienstleistungen,
// Leistungsart 3 §35a Abs 3 EStG“ aus: je Kostenposition (Kaminreinigung,
// Wartung Heizung) Betrag, Kosten Nutzer, Anteil Nutzer in Prozent,
// Lohnanteil und Lohnanteil Nutzer. Diese Datei sagt, wie aus der Lesung
// dieses Blocks die Zeilen werden, die der Vermieter bestaetigt und die der
// Brief **unveraendert** auf die Lohnkostenseite setzt (Lasse, 2026-10-18,
// Entscheidung 30). Minol druckt keinen solchen Block; dann gibt es keine
// Zeile, und der Brief behaelt seinen Satz (Entscheidung 31).
//
// **Nichts gerechnet.** Weder verteilt noch nachgerechnet: was das Blatt als
// Lohnanteil des Nutzers druckt, ist der Betrag. Wo nichts gedruckt ist, wird
// nichts verteilt (ADR 0403), auch nicht aus den Lohnkosten des Hauses. Die
// Summe des Blocks liest das Modell nicht ab (Entscheidung 23): sie ist eine
// Summe und kein Einzelwert.
//
// Rein: keine Datenbank, kein Client, keine Uhr.

import { betragVomBlattZuCent, centZuEuro } from './geld-text.ts';
import { zustandAusFundstelle, type Lesezustand } from './lesezustand.ts';
import { mangel, type Mangel } from './meldungen.ts';
import type { Fundstelle } from './beleg/bloecke.ts';
import type { Lohnart } from './lohnkosten.ts';
import type { LohnkostenDesMessdienstes, LohnkostenDesMessdienstesEntwurf } from './vertrag.ts';

/** Eine Zeile des Blocks, roh, wie das Modell sie liefert (messdienst-schema.json, `lohnkosten_35a`). */
export type RohLohnzeile = {
  einheit_bezeichnung?: string | null;
  nutzer_name?: string | null;
  abschnitt_text?: string | null;
  kostenposition_text?: string | null;
  betrag?: string | null;
  kosten_nutzer?: string | null;
  anteil_nutzer_prozent?: string | null;
  lohnanteil?: string | null;
  lohnanteil_nutzer?: string | null;
  nutzungszeitraum_von?: string | null;
  nutzungszeitraum_bis?: string | null;
  fundstelle?: string | null;
};

/** Eine brauchbare Zeile des Blocks. */
export type Lohnzeile = {
  /** Die Nummer in der Lesung, ab 1: Schluessel `lohnkosten35a.<nummer>` bei Verankerung und Fundstellen. */
  nummer: number;
  /** Die Wohnung, wie das Blatt sie bezeichnet. */
  einheit: string;
  /** Der Name des Nutzers, wenn er dasteht; nur zum Finden der Wohnung (ADR 0324). */
  nutzer?: string;
  /** Die Kostenposition woertlich, etwa „Kaminreinigung“. */
  bezeichnung: string;
  /** Nach dem Paragraphen, den das Blatt nennt (`lohnartVomBlatt`); null, wenn er nicht eindeutig ist. */
  art: Lohnart | null;
  /** Der Betrag der Kostenposition fuer das Haus, wie gedruckt, sonst null. */
  gesamtCent: number | null;
  /** Der Lohnanteil des Hauses, wie gedruckt, sonst null. */
  lohnkostenCent: number | null;
  /** Der Lohnanteil des Nutzers, wie gedruckt. */
  anteilCent: number;
  nutzungVon: string | null;
  nutzungBis: string | null;
  fundstelle: string | null;
};

/** Der Schluessel einer Zeile bei Verankerung und Fundstellen (lib/beleg/verankerung.ts). */
export const LOHNZEILE = 'lohnkosten35a';

function leer(wert: unknown): boolean {
  return typeof wert !== 'string' || wert.trim() === '';
}

function istTag(wert: unknown): wert is string {
  return typeof wert === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(wert);
}

/** Ein gedruckter Betrag ab 0 in Cent, sonst null. */
function abNull(wert: string | null | undefined): number | null {
  const c = betragVomBlattZuCent(wert ?? null);
  return c === null || c < 0 ? null : c;
}

/**
 * Welcher Art die Lohnkosten einer Zeile sind, nach dem, was das Blatt dazu
 * schreibt. Rein, ohne Modell (Regel 3).
 *
 * **Der Paragraph entscheidet**, nicht die Ueberschrift: Promess schreibt
 * „Haushaltsnahe Dienstleistungen, Leistungsart 3 §35a Abs 3 EStG“, und
 * Abs. 3 sind Handwerkerleistungen (Vorschlag in #1172, Punkt 1). Abs. 2 ist
 * haushaltsnah; Abs. 1 (geringfuegige Beschaeftigung) kennt der Brief nicht.
 * Ohne Paragraph entscheidet das Wort „Handwerk“ oder „haushaltsnahe
 * Dienstleistung“, wenn nur eines dasteht. Sonst null: dann ist die Art
 * „prüfen“, und der Vermieter waehlt.
 *
 * Rechtlich ungeprueft (docs/fachwissen/lohnkosten-35a.md).
 */
export function lohnartVomBlatt(text: string | null | undefined): Lohnart | null {
  if (typeof text !== 'string') return null;
  const t = text.replace(/\s+/g, ' ');
  const absaetze = new Set([...t.matchAll(/35\s*a\s*,?\s*Abs(?:atz|\.)?\s*(\d)/gi)].map((m) => m[1]));
  if (absaetze.size === 1) {
    const abs = [...absaetze][0];
    return abs === '3' ? 'handwerk' : abs === '2' ? 'haushaltsnah' : null;
  }
  if (absaetze.size > 1) return null;
  const handwerk = /handwerk/i.test(t);
  const haushaltsnah = /haushaltsnah\w*\s+dienstleistung/i.test(t);
  if (handwerk === haushaltsnah) return null;
  return handwerk ? 'handwerk' : 'haushaltsnah';
}

/**
 * Die brauchbaren Zeilen des Blocks aus einer Lesung. Rein.
 *
 * Eine Zeile braucht die Wohnung, die Kostenposition und einen Lohnanteil
 * des Nutzers ab 0; was davon fehlt, laesst sie weg. Fehlt der Block ganz,
 * etwa bei Minol oder in einer Lesung von vor dem 2026-10-18, ist die Liste
 * leer. Betrag und Lohnanteil des Hauses sind freiwillig.
 */
export function lohnzeilenAus(roh: { lohnkosten_35a?: readonly RohLohnzeile[] | null } | null | undefined): Lohnzeile[] {
  const liste = roh?.lohnkosten_35a;
  if (!Array.isArray(liste)) return [];
  const raus: Lohnzeile[] = [];
  liste.forEach((z, i) => {
    if (z === null || typeof z !== 'object') return;
    const anteil = abNull(z.lohnanteil_nutzer);
    if (anteil === null || leer(z.einheit_bezeichnung) || leer(z.kostenposition_text)) return;
    const von = z.nutzungszeitraum_von ?? null;
    const bis = z.nutzungszeitraum_bis ?? null;
    const mitZeitraum = istTag(von) && istTag(bis) && von <= bis;
    raus.push({
      nummer: i + 1,
      einheit: (z.einheit_bezeichnung as string).trim(),
      ...(leer(z.nutzer_name) ? {} : { nutzer: (z.nutzer_name as string).trim() }),
      bezeichnung: (z.kostenposition_text as string).trim(),
      art: lohnartVomBlatt(z.abschnitt_text),
      gesamtCent: abNull(z.betrag),
      lohnkostenCent: abNull(z.lohnanteil),
      anteilCent: anteil,
      nutzungVon: mitZeitraum ? von : null,
      nutzungBis: mitZeitraum ? bis : null,
      fundstelle: leer(z.fundstelle) ? null : (z.fundstelle as string),
    });
  });
  return raus;
}

/**
 * Der Lesezustand eines Eintrags: `klar` nur, wenn er aus genau einer Zeile
 * dieser Lesung stammt, sein Lohnanteil der gelesene ist und die Fundstelle
 * klar ist, wie bei einem Betrag je Einheit (`zustandDesEinheitsbetrags`).
 * Null, wenn er nicht der gelesene ist; dann ist er nie klar. Rein.
 */
export function zustandDesLohnanteils(
  anteilCent: number | null,
  quellen: readonly string[] | undefined,
  gelesen: ReadonlyMap<string, number>,
  fundstellen: Readonly<Record<string, Fundstelle>>,
): Lesezustand | null {
  if (anteilCent === null || quellen === undefined || quellen.length !== 1) return null;
  const q = quellen[0];
  if (gelesen.get(q) !== anteilCent) return null;
  return zustandAusFundstelle(anteilCent, fundstellen[q] ?? null);
}

/** Was `mitLohnLesung` an einem Eintrag liest und setzt. */
type Mitlesbar = {
  anteil_cent: number | null;
  quellen?: { lesung: string; zeilen: string[] };
  fundstelle?: string | null;
  lesezustand?: Lesezustand;
};

/**
 * Setzt an jeden Eintrag mit `quellen` aus dieser Lesung Lesezustand und
 * Ausschnitt, wie `mitLesung` an den Betraegen je Einheit. Ein Eintrag aus
 * einer anderen Lesung verliert Ausschnitt und Lesezustand; einer ohne
 * Quellen bleibt bis auf den Lesezustand, wie er ist. Rein.
 */
export function mitLohnLesung<E extends Mitlesbar>(
  eintraege: readonly E[],
  lesung: string,
  zeilen: readonly Lohnzeile[],
  fundstellen: Readonly<Record<string, Fundstelle>>,
): E[] {
  const gelesen = new Map(zeilen.map((z) => [`${LOHNZEILE}.${z.nummer}`, z.anteilCent]));
  const ausschnitt = new Map(zeilen.map((z) => [`${LOHNZEILE}.${z.nummer}`, z.fundstelle]));
  return eintraege.map((e) => {
    const ohne = { ...e };
    delete ohne.lesezustand;
    if (e.quellen === undefined) return ohne;
    if (e.quellen.lesung !== lesung) {
      delete ohne.fundstelle;
      return ohne;
    }
    const zustand = zustandDesLohnanteils(e.anteil_cent, e.quellen.zeilen, gelesen, fundstellen);
    const stelle = e.quellen.zeilen.length === 1 ? ausschnitt.get(e.quellen.zeilen[0]) ?? null : null;
    return { ...ohne, fundstelle: stelle, ...(zustand !== null ? { lesezustand: zustand } : {}) };
  });
}

// --- Die Bestaetigung ---------------------------------------------------------

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ein Tag, den es gibt, als JJJJ-MM-TT. */
function istKalendertag(wert: unknown): wert is string {
  if (!istTag(wert)) return false;
  const [j, m, d] = wert.split('-').map(Number);
  const t = new Date(Date.UTC(j, m - 1, d));
  return t.getUTCFullYear() === j && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function ganzAbNull(wert: unknown): wert is number {
  return typeof wert === 'number' && Number.isSafeInteger(wert) && wert >= 0;
}

/**
 * Was an den Lohnkosten des Messdienstes einer Bestaetigung fehlt oder nicht
 * passt, je Mangel mit Kennung und Feld (ADR 0334). Rein. Fehlt das Feld,
 * gibt es nichts zu pruefen.
 *
 * Jeder Eintrag braucht die Wohnung, die Kostenposition, die Art und den
 * Anteil der Wohnung als ganze Cent ab 0. Betrag und Lohnkosten des Hauses
 * sind freiwillig, wenn sie dastehen, ebenso; dann liegen die Lohnkosten
 * nicht ueber dem Betrag und der Anteil nicht ueber den Lohnkosten. Dieselben
 * Grenzen haelt Migration 0141. Ein Nutzungszeitraum hat beide Enden oder
 * keines. Ob die Wohnung zum Objekt gehoert, prueft der Aufrufer.
 */
export function messdienstlohnMaengel(liste: unknown): Mangel[] {
  if (liste === undefined || liste === null) return [];
  if (!Array.isArray(liste)) return [mangel('messdienstlohn_ungeformt', {}, 'lohnkosten_messdienst')];
  const gefunden: Mangel[] = [];
  liste.forEach((e: unknown, i) => {
    const n = i + 1;
    const ort = `Lohnkosten des Messdienstes ${n}`;
    const an = (feld: string) => `lohnkosten_messdienst.${n}.${feld}`;
    if (e === null || typeof e !== 'object' || Array.isArray(e)) {
      gefunden.push(mangel('messdienstlohn_ungeformt', {}, `lohnkosten_messdienst.${n}`));
      return;
    }
    const z = e as Record<string, unknown>;
    if (z.einheit_id == null || z.einheit_id === '') {
      gefunden.push(mangel('angabe_fehlt', { angabe: 'einheit_id', ort }, an('einheit_id')));
    } else if (typeof z.einheit_id !== 'string' || !KENNUNG.test(z.einheit_id)) {
      gefunden.push(mangel('messdienstlohn_einheit_fremd', { ort }, an('einheit_id')));
    }
    if (typeof z.bezeichnung !== 'string' || z.bezeichnung.trim() === '') {
      gefunden.push(mangel('angabe_fehlt', { angabe: 'bezeichnung', ort }, an('bezeichnung')));
    }
    if (z.art !== 'haushaltsnah' && z.art !== 'handwerk') {
      gefunden.push(mangel('angabe_fehlt', { angabe: 'lohnart', ort }, an('art')));
    }
    if (z.anteil_cent == null) {
      gefunden.push(mangel('angabe_fehlt', { angabe: 'lohnkosten_cent', ort }, an('anteil_cent')));
    } else if (!ganzAbNull(z.anteil_cent)) {
      gefunden.push(mangel('kein_betrag', { angabe: 'lohnkosten_cent', ort }, an('anteil_cent')));
    }
    const gesamt = z.gesamt_cent ?? null;
    const lohn = z.lohnkosten_cent ?? null;
    if (gesamt !== null && !ganzAbNull(gesamt)) gefunden.push(mangel('kein_betrag', { angabe: 'betrag_cent', ort }, an('gesamt_cent')));
    if (lohn !== null && !ganzAbNull(lohn)) gefunden.push(mangel('kein_betrag', { angabe: 'lohnkosten_cent', ort }, an('lohnkosten_cent')));
    if (ganzAbNull(gesamt) && ganzAbNull(lohn) && lohn > gesamt) {
      gefunden.push(mangel('messdienstlohn_ueber_betrag', {
        ort, lohnkosten: `${centZuEuro(lohn)} €`, betrag: `${centZuEuro(gesamt)} €`,
      }, an('lohnkosten_cent')));
    }
    if (ganzAbNull(lohn) && ganzAbNull(z.anteil_cent) && z.anteil_cent > lohn) {
      gefunden.push(mangel('messdienstlohn_anteil_ueber_lohnkosten', {
        ort, anteil: `${centZuEuro(z.anteil_cent)} €`, lohnkosten: `${centZuEuro(lohn)} €`,
      }, an('anteil_cent')));
    }
    const von = z.nutzung_von ?? null;
    const bis = z.nutzung_bis ?? null;
    if ((von === null) !== (bis === null)) {
      gefunden.push(mangel('angabe_fehlt', { angabe: 'nutzungszeitraum', ort }, an('nutzung')));
    } else if (von !== null && (!istKalendertag(von) || !istKalendertag(bis))) {
      gefunden.push(mangel('kein_datum', { angabe: 'nutzungszeitraum', ort }, an('nutzung')));
    } else if (von !== null && (bis as string) < (von as string)) {
      gefunden.push(mangel('ende_vor_beginn', { angabe: 'nutzungszeitraum', ort }, an('nutzung')));
    }
  });
  return gefunden;
}

/** Ein Eintrag, wie er in `messdienst_lohnkosten` steht, ohne Beleg und Reihe. */
export type GespeicherterMessdienstlohn = Required<Omit<LohnkostenDesMessdienstes,
  'quellen' | 'fundstelle' | 'lesezustand' | 'einheit_bezeichnung'>>;

/**
 * Die Eintraege, wie sie gespeichert werden, nachdem `messdienstlohnMaengel`
 * nichts gefunden hat. Rein. Ohne Ausschnitt, Lesezustand und die Bezeichnung
 * vom Blatt: die gehoeren zur Lesung, nicht zur Zeile.
 */
export function messdienstlohnZumSpeichern(liste: readonly LohnkostenDesMessdienstesEntwurf[]): GespeicherterMessdienstlohn[] {
  return liste.map((e) => ({
    einheit_id: e.einheit_id as string,
    bezeichnung: typeof e.bezeichnung === 'string' ? e.bezeichnung.trim() : '',
    art: e.art as Lohnart,
    gesamt_cent: e.gesamt_cent ?? null,
    lohnkosten_cent: e.lohnkosten_cent ?? null,
    anteil_cent: e.anteil_cent as number,
    nutzung_von: e.nutzung_von ?? null,
    nutzung_bis: e.nutzung_bis ?? null,
  }));
}

/**
 * Wie ein Eintrag fuer den Vergleich aussieht (`wasGeaendert` beim
 * Neuuebernehmen): nur, was gespeichert wird, in fester Folge. Rein.
 */
export function messdienstlohnForm(liste: readonly LohnkostenDesMessdienstesEntwurf[] | undefined): string {
  return JSON.stringify(messdienstlohnZumSpeichern(liste ?? []).map((e) => [
    e.einheit_id, e.bezeichnung, e.art, e.gesamt_cent, e.lohnkosten_cent, e.anteil_cent, e.nutzung_von, e.nutzung_bis,
  ]));
}
