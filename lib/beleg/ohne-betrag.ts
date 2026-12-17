// Eine Lesung ohne jeden Betrag, obwohl auf dem Blatt Geld steht. ADR 0497.
//
// Warum es das gibt. Seit dem 2026-11-10 liefert der Lesedienst dasselbe Foto
// einmal mit Betraegen und einmal ohne: am 2026-11-13 kam eine
// Elektrikerrechnung in 13 von 23 Lesungen ohne Betrag zurueck, obwohl der
// Dienst die Fundstelle "Gesamtsumme 414,12" selbst nannte. Datei, Modellname
// und Fragebogen waren dieselben; ein JPEG statt des HEIC half nicht
// verlaesslich.
// Eine solche Lesung wird noch einmal versucht (`modellaufruf`).
//
// Rein: kein Netz, keine Datenbank, kein Modell (Regel 3). Gerechnet wird
// nichts; es wird nur nachgesehen, ob ein Feld leer ist und ob im Text eine
// Zahl in der Form eines Geldbetrags steht.

/** Die Arten, die einen Betrag tragen und mit dem Fragebogen `rechnung` gelesen werden. */
const TRAEGT_BETRAG = new Set([
  'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag', 'mahnung',
]);

/**
 * Ein Betrag in deutscher Schreibweise mit zwei Nachkommastellen, etwa 414,12,
 * 1.234,56 oder 1234,56. Kein Datum, kein Prozentsatz wie 19,00 %.
 */
const GELDBETRAG = /(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?![\d,])(?!\s*%)/g;

/**
 * Woran eine Zeile als Geldzeile erkennbar ist. Eine Zahl allein reicht nicht:
 * "Menge 6,00 Std" auf einem Folgeblatt ist kein Betrag.
 */
const GELDWORT = /€|\bEUR\b|summe|betrag|gesamt|brutto|netto|zahl|preis|kosten/i;

/** Ob eine Zeile des Textes einen Geldbetrag nennt, der nicht null ist. */
function nenntGeld(text: string): boolean {
  return text.split('\n').some((zeile) => GELDWORT.test(zeile)
    && (zeile.match(GELDBETRAG) ?? []).some((z) => /[1-9]/.test(z)));
}

function leer(wert: unknown): boolean {
  return wert === null || wert === undefined || (typeof wert === 'string' && wert.trim() === '');
}

function alleLeer(zeilen: unknown): boolean {
  if (!Array.isArray(zeilen)) return true;
  return zeilen.every((z) => leer((z as { betrag?: unknown } | null)?.betrag));
}

/**
 * Ob diese Lesung noch einmal versucht werden soll: ein Blatt mit dem
 * Fragebogen `rechnung`, dessen Art einen Betrag traegt, ohne einen einzigen
 * Betrag, obwohl der erkannte Text des Blattes einen Geldbetrag enthaelt.
 *
 * Ein Folgeblatt ohne Geld wird nicht noch einmal gelesen: dort fehlt der
 * Betrag zu Recht, und ein zweiter Aufruf kostet.
 */
export function ohneBetragTrotzGeld(fragebogen: string, gelesen: unknown, text: string): boolean {
  if (fragebogen !== 'rechnung') return false;
  if (!gelesen || typeof gelesen !== 'object') return false;
  const g = gelesen as Record<string, unknown>;
  if (typeof g.dokumentart !== 'string' || !TRAEGT_BETRAG.has(g.dokumentart)) return false;
  const ohneBetrag = leer(g.bruttobetrag) && leer(g.nettobetrag) && leer(g.zahlbetrag)
    && alleLeer(g.positionen) && alleLeer(g.zwischensummen);
  return ohneBetrag && nenntGeld(text);
}
