// Die rohen Felder einer Lesung.
//
// Seit dem 2026-09-29 eine eigene Datei: der Vertragsvorschlag und die
// Mietanpassung brauchen sie beide, und seit ADR 0226 braucht der
// Vertragsvorschlag auch die Mietanpassung. Stuende sie weiter im
// Vertragsvorschlag, hingen die beiden Dateien im Kreis.

/**
 * Die Rohfassung, aus der der Vorschlag seine ungeprueften Felder nimmt.
 *
 * Seit ADR 0089 hat sie eine eigene Spalte. Vorher stand sie nur in
 * `rohantwort.documentAnnotation`, und bei einem mehrseitigen Dokument war
 * genau dort nichts: dessen vereinigte Lesung kommt von keinem Aufruf. Die
 * Rohantwort bleibt als Rueckfall fuer Zeilen, die vor der Migration
 * entstanden sind.
 */
/**
 * Die rohen Felder der Extraktion.
 *
 * Die **geprueften** Fassungen (`GepruefterMietvertrag`, `GepruefteMietanpassung`)
 * tragen absichtlich nur Zahlen und Urteil — Namen und Anschrift stehen dort
 * nicht, `mieter` ist eine Anzahl. Wer sie braucht, nimmt sie von hier.
 * Exportiert seit dem 2026-09-19, weil die Mietanpassung denselben Weg geht.
 */
export function rohfassung(gelesen: unknown, rohantwort: unknown): Record<string, unknown> {
  if (gelesen !== null && typeof gelesen === 'object') return gelesen as Record<string, unknown>;
  const roh = (rohantwort as { documentAnnotation?: unknown } | null)?.documentAnnotation;
  if (typeof roh === 'object' && roh !== null) return roh as Record<string, unknown>;
  if (typeof roh !== 'string') return {};
  try {
    const geparst: unknown = JSON.parse(roh);
    return geparst !== null && typeof geparst === 'object' ? (geparst as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
