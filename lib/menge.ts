// Wassermengen als Text, hin und zurueck. ADR 0289.
//
// Gespeichert und gerechnet wird in ganzen Litern: 42,5 m³ sind 42500. Eine
// Wasseruhr zeigt drei Nachkommastellen, und der Rechenkern verteilt nach
// ganzen Zahlen. Hier wird nur umgewandelt, nicht gerechnet -- wie in
// geld-text.ts ueber Zeichenketten und nicht ueber Fliesskommazahlen, damit
// aus 42,5 nie 42499,99 wird.
//
// Keine Importe, damit die Oberflaeche die Datei laden kann wie geld-text.ts.

/**
 * "42,5" oder "42.5" in Liter. Null, wenn es keine Menge ist.
 *
 * Komma und Punkt sind beide das Dezimalzeichen, hoechstens drei Stellen
 * dahinter. Tausenderpunkte gibt es nicht: eine Wohnung verbraucht im Jahr
 * zweistellig Kubikmeter, und "42.500" ist abgelesen 42,5 m³ und nicht
 * 42.500 m³. Negativ geht nicht; null geht.
 */
export function kubikmeterZuLiter(eingabe: string): number | null {
  const roh = eingabe.trim().replace(/\s/g, '').replace(/m³$|m3$/i, '');
  const treffer = /^(\d+)(?:[.,](\d{1,3}))?$/.exec(roh);
  if (!treffer) return null;
  const liter = Number(treffer[1]) * 1000 + Number((treffer[2] ?? '').padEnd(3, '0'));
  return Number.isSafeInteger(liter) && liter <= 2_147_483_647 ? liter : null;
}

/** 42500 als "42,5 m³", 42000 als "42 m³", 125 als "0,125 m³". */
export function kubikmeterText(liter: number): string {
  const ganz = Math.trunc(liter / 1000);
  const rest = String(liter % 1000).padStart(3, '0').replace(/0+$/, '');
  return `${ganz.toLocaleString('de-DE')}${rest ? `,${rest}` : ''} m³`;
}
