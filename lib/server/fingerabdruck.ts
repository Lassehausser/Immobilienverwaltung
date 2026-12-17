// Der Fingerabdruck eines Rechenergebnisses. ADR 0231.
//
// Das Oeffnen der Schritte "Bestaetigen" und "Abschluss" rechnet und schreibt
// nichts. Festgehalten wird erst mit der ersten Handlung des Vermieters, und
// die Handlung nennt das Ergebnis, das er vor sich hatte: diesen Abdruck. Der
// Server rechnet beim Handeln neu, und stimmt der Abdruck nicht, setzt er
// keinen Haken an Zahlen, die niemand gesehen hat.
//
// Gleich heisst hier dasselbe wie in `gleicherInhalt` (ADR 0205): dasselbe
// Ergebnis und dieselbe Fassung des Rechenkerns, verglichen nach dem Inhalt
// und nicht nach der Schreibweise. Die Reihenfolge der Schluessel eines
// Objekts zaehlt nicht, die einer Liste schon.
//
// Hier und nicht in lib/abrechnung/: der Rechenkern hat keine Abhaengigkeiten
// (Regel 2), und `node:crypto` ist eine.

import { createHash } from 'node:crypto';

/**
 * Eine Schreibweise je Inhalt.
 *
 * Erst in die Form, in der das Ergebnis gespeichert wird und aus `jsonb`
 * zurueckkommt (was `undefined` ist, faellt weg), dann jedes Objekt mit
 * sortierten Schluesseln. Zwei Werte haben genau dann dieselbe Schreibweise,
 * wenn `gleicherInhalt` sie fuer gleich haelt.
 */
export function kanonisch(wert: unknown): string {
  const text = JSON.stringify(wert);
  if (text === undefined) return 'null';
  return schreibe(JSON.parse(text));
}

function schreibe(wert: unknown): string {
  if (wert === null || typeof wert !== 'object') return JSON.stringify(wert);
  if (Array.isArray(wert)) return `[${wert.map(schreibe).join(',')}]`;
  const objekt = wert as Record<string, unknown>;
  const schluessel = Object.keys(objekt).sort();
  return `{${schluessel.map((k) => `${JSON.stringify(k)}:${schreibe(objekt[k])}`).join(',')}}`;
}

/**
 * Der Abdruck aus Ergebnis und Fassung des Rechenkerns, als Hexadezimalzahl.
 *
 * Die Fassung gehoert hinein, weil ADR 0205 sie zum Ergebnis zaehlt: ein
 * gleich aussehendes Ergebnis aus einem anderen Rechenkern ist nicht das,
 * was der Vermieter geprueft hat.
 */
export function fingerabdruck(ergebnis: unknown, engineVersion: string): string {
  return createHash('sha256')
    .update(`${engineVersion}\n${kanonisch(ergebnis)}`)
    .digest('hex');
}
