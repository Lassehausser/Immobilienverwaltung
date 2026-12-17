// Bausteine der Saetze in den Befunden: ein Betrag in Euro, eine Aufzaehlung,
// der Bezug einer Antwort auf eine Zeile.
//
// Eigene Datei seit dem 2026-11-11 (#1649): die Summenprobe braucht sie und
// ist seitdem auch im Browser zu fragen (lib/beleg/summenprobe.ts), ohne die
// ganze Gegenrechnung aus lib/beleg/pruefung.ts mitzunehmen. Dort stehen sie
// weiter zur Verfuegung. Rein, ohne Importe.

/** Nur fuer Befundtexte. Die Anzeige in der Oberflaeche macht centZuEuro. */
export function inEuro(cent: number): string {
  const negativ = cent < 0;
  const abs = Math.abs(cent);
  return `${negativ ? '-' : ''}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')} Euro`;
}

/** "A", "A und B", "A, B und C". */
export function aufzaehlung(teile: string[]): string {
  if (teile.length <= 1) return teile.join('');
  return `${teile.slice(0, -1).join(', ')} und ${teile[teile.length - 1]}`;
}

/** Der Bezug eines Hinweises an einer Zeile: ihr Schluessel und ihr Betrag. ADR 0256. */
export function zeilenbezug(schluessel: string, cent: number | null): string {
  return `${schluessel}:${cent ?? ''}`;
}
