/**
 * Zwei Betraege an einer Stelle (ADR 0427, Issues #1317 und #1239).
 *
 * Eine Streichung kommt in keiner Lesung an (gemessen am 2026-10-27): aus
 * „Mietsicherheit in Höhe von ~~2000 €~~ 1260,- €“ wird „2000 € 1260,- €“, und
 * aus einer gedruckten Gesamtmiete mit handschriftlicher Berichtigung darunter
 * werden zwei Zeilen „zusammen | 480,00“ und „| 470.- |“. Welcher Betrag gilt,
 * hing bis hierher am Modell: am 2026-10-16 nahm es die 2.000 €, am 2026-10-22
 * die 1.260 €.
 *
 * Hier wird nur festgestellt, **ob** an der Stelle zwei Betraege stehen und
 * welche. Was daraus folgt — kein Wert vorbelegt, beide zur Wahl —, steht in
 * `baueVorschlag`.
 */

import { zahlDesBetrags } from './pruefung.ts';

const BETRAG = String.raw`\d{1,3}(?:\.\d{3})+(?:,\d{1,2}|,-+|\.-+)?|\d+(?:,\d{1,2}|,-+|\.-+)?`;
const WAEHRUNG = String.raw`(?:€|EUR(?:O)?|Euro)`;
/* Zwei Betraege unmittelbar hintereinander, hoechstens ein Waehrungszeichen dazwischen. */
const NEBENEINANDER = new RegExp(String.raw`(?<![\d.,])(${BETRAG})\s*${WAEHRUNG}?\s+(${BETRAG})(?![\d.,]*\d)\s*${WAEHRUNG}?`, 'gi');
/* Eine Tabellenzeile, deren einziger Inhalt ein Betrag ist: keine Beschriftung, keine zweite Zahl. */
const NUR_EIN_BETRAG = new RegExp(String.raw`^\s*\|(?:\s*\|)*\s*(${BETRAG})\s*(?:\|\s*(?:${WAEHRUNG})?\s*)*\|?\s*$`, 'i');

function zeile(s: string): string {
  return s.replace(/[|\s]+/g, ' ').trim();
}

function cent(token: string): number | null {
  const c = zahlDesBetrags(token);
  return c === null || c <= 0 ? null : c;
}

/** Die verschiedenen Betraege in Cent, in der Reihenfolge auf dem Blatt; leer, wenn es weniger als zwei sind. */
function verschieden(werte: readonly (number | null)[]): number[] {
  const raus: number[] = [];
  for (const w of werte) if (w !== null && !raus.includes(w)) raus.push(w);
  return raus.length >= 2 ? raus : [];
}

/**
 * Die Betraege an der Stelle eines gelesenen Betrags, wenn es zwei sind.
 *
 * Zwei Faelle, beide gemessen:
 *
 * 1. **Im Ausschnitt selbst** stehen zwei Betraege unmittelbar hintereinander
 *    („2000 € 1260,- €“). Eine Aufzaehlung mit Wort dazwischen („1.500 € =
 *    drei Monatsmieten zu 500 €“) zaehlt nicht.
 * 2. **In der Tabellenzeile direkt darunter** steht nur ein Betrag, ohne
 *    Beschriftung („| zusammen | 480,00 | EURO |“, darunter „|   | 470.- |   |“).
 *
 * Leer heisst: an dieser Stelle steht ein Betrag, oder sie ist nicht zu finden.
 */
export function betraegeAnDerStelle(ausschnitt: unknown, seitentexte: readonly string[]): number[] {
  if (typeof ausschnitt !== 'string' || ausschnitt.trim() === '') return [];

  for (const m of ausschnitt.matchAll(NEBENEINANDER)) {
    // „1 260,00“ ist ein Betrag mit Leerzeichen als Tausendertrenner, nicht zwei.
    if (/^\d{1,3}$/.test(m[1]) && /^\d{3}(?:[,.]|$)/.test(m[2])) continue;
    const beide = verschieden([cent(m[1]), cent(m[2])]);
    if (beide.length > 0) return beide;
  }

  const gesucht = zeile(ausschnitt);
  if (gesucht.length < 4) return [];
  for (const text of seitentexte) {
    const zeilen = text.split('\n');
    for (let i = 0; i < zeilen.length - 1; i++) {
      if (!zeilen[i].includes('|') || !zeile(zeilen[i]).includes(gesucht)) continue;
      const darunter = zeilen[i + 1].match(NUR_EIN_BETRAG);
      if (darunter === null) continue;
      const hier = [...zeilen[i].matchAll(new RegExp(BETRAG, 'g'))].map((t) => cent(t[0]));
      const beide = verschieden([hier.at(-1) ?? null, cent(darunter[1])]);
      if (beide.length > 0) return beide;
    }
  }
  return [];
}

/**
 * Ob von zwei Betraegen an einer Stelle der andere die gedruckte Gesamtmiete
 * ist und keine Berichtigung (ADR 0479, Punkt 6): er ist genau die Summe aller
 * gelesenen Mietbetraege, den eigenen eingeschlossen. Dann gilt der gelesene.
 *
 * Gemessen am 2026-11-09: in der Zeile der Vorauszahlung „190,00“, darunter
 * die Gesamtmiete „1.165,00“ in einer Spalte ohne Beschriftung, und
 * 900 + 75 + 190 sind 1.165. Die Vorauszahlung blieb leer.
 */
export function andererIstDieSumme(zurWahl: readonly number[], gelesen: number, summe: number | null): boolean {
  if (zurWahl.length !== 2 || summe === null || !zurWahl.includes(gelesen)) return false;
  const anderer = zurWahl.find((b) => b !== gelesen);
  return anderer !== undefined && anderer === summe;
}
