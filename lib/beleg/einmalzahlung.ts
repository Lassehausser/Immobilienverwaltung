// Einmalzahlungen im Mietvertrag erkennen. ADR 0257, Issue #590.
//
// Am 2026-10-02 trug das Modell eine "Elektrogeraete-Abloese 600,00 EUR" als
// mitvermietete Sache ein, obwohl die Frage nur monatliche Zeilen verlangte.
// Die Summenprobe rechnete sie als Miete, und uebernommen haette die Software
// jeden Monat 600 Euro zu viel erwartet (ADR 0126). Diese Datei ist der feste
// Riegel dahinter: eine Zeile mit einem der Woerter unten zaehlt nicht als
// Miete, gleich was das Modell meint.
//
// **Nur eindeutige Woerter.** Der Riegel wirkt ohne Rueckfrage, deshalb steht
// hier nichts, was auch in einer Monatszeile vorkommt: "einmalig", "jaehrlich",
// "Pauschale", "Gebuehr", "Anteil", "Kueche", "Kabel", "Abstand" allein. Die
// stehen nur in der Frage an das Modell (mietvertrag-schema.json). Was der
// Riegel nicht faengt, faengt die Summenprobe mit ihrer Frage (pruefung.ts,
// `summenprobe`).
//
// Rein, ohne Abhaengigkeiten. Kein Modell entscheidet hier.

/**
 * Die Woerter, als Stamm in der Schreibweise ohne Umlaute. Gefunden wird auch
 * ein Teil eines Wortes: "Kuechenabloese", "Garagenkaution". Die Liste ist mit
 * Lasse am 2026-10-02 abgestimmt; wer sie aendert, aendert ADR 0257.
 */
export const EINMALZAHLUNGSWOERTER: readonly string[] = [
  'abloes', // Abloese, Abloesung, Abloesesumme, Kuechenabloese
  'abstandszahl',
  'abstandssumme',
  'kaufpreis',
  'uebernahmepreis',
  'zeitwert',
  'kaution', // auch Schluesselkaution, Garagenkaution
  'mietsicherheit',
  'schluesselpfand',
  'courtage',
  'provision',
  'vermittlungsgebuehr',
  'bearbeitungsgebuehr',
  'geschaeftsanteil',
  'eintrittsgeld',
  'baukostenzuschuss',
  'mieterdarlehen',
  'mietvorauszahlung',
  'vorausmiete',
  'umzugskosten',
  'endreinigung',
  'nachzahlung',
  'rueckstand',
  'rueckstaend', // Rueckstaende: der Plural enthaelt den Stamm nicht
];

/** Woerter, die einen Stamm enthalten und das Gegenteil sagen: "provisionsfrei". */
const VERNEINT = /(provision|kaution|courtage)s?frei/g;

/** Kleinbuchstaben, Umlaute ausgeschrieben, damit "Abloese" und "Ablöse" dasselbe sind. */
function einheitlich(text: string): string {
  // NFC zuerst: eine PDF-Textebene liefert "ö" oft als "o" und Trema.
  return text.normalize('NFC').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
}

/**
 * Wie viele Betraege in einem Text stehen: Zahlen mit Nachkommastellen oder
 * Strich ("600,00", "1.500,-") und Zahlen mit Waehrung ("600 EUR"). Ein Datum
 * oder eine Hausnummer zaehlt nicht.
 */
function betraegeIn(text: string): number {
  const muster = /\d{1,3}(?:[.\s]\d{3})*(?:,(?:\d{1,2}|-{1,2}))(?:\s*(?:€|eur(?:o)?|dm))?|\d+\s*(?:€|eur(?:o)?\b|dm\b)/gi;
  return (text.match(muster) ?? []).length;
}

/** Das erste Wort der Liste in einem Text, oder null. */
function wortIn(text: string | null): string | null {
  if (text === null || text.trim() === '') return null;
  const t = einheitlich(text).replace(VERNEINT, '');
  return EINMALZAHLUNGSWOERTER.find((w) => t.includes(w)) ?? null;
}

/**
 * Ob eine gelesene Zeile eine Einmalzahlung ist.
 *
 * Gesucht wird **nur in dieser Zeile**: in ihrer Bezeichnung und in ihrer
 * Fundstelle, also der einen Zeile des Blattes, in der der Betrag steht. Nicht
 * in Nachbarzeilen und nicht im Absatz, sonst schloesse ein Wort von dort eine
 * echte Garagenmiete aus.
 *
 * Die Fundstelle zaehlt nur bei einer Zeile der Art `sonstiges`, also wo das
 * Modell keine vermietete Sache erkannt hat, und nur, wenn in ihr kein zweiter
 * Betrag steht. Hat es eine Garage erkannt, ist "Garage 50,00 EUR zzgl.
 * Kaution" eine Garagenmiete mit einem Nachsatz, und eine Tabellenzeile
 * "Garage 50,00 | Kaution 1.500,00" traegt zwei Posten (Durchsicht vom
 * 2026-10-02). Die Bezeichnung zaehlt immer: sie ist das Wort vom Blatt fuer
 * genau diese Zeile.
 */
export function istEinmalzahlung(zeile: {
  art_code?: string | null; bezeichnung: string | null; fundstelle: string | null;
}): boolean {
  if (wortIn(zeile.bezeichnung) !== null) return true;
  if ((zeile.art_code ?? 'sonstiges') !== 'sonstiges') return false;
  const stelle = zeile.fundstelle ?? '';
  return betraegeIn(stelle) <= 1 && wortIn(stelle) !== null;
}
