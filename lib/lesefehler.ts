// Wie viele Lesefehler zwei Zeichenketten trennen, und wie viele erlaubt sind.
//
// **Warum ein eigenes Modul.** Gezaehlt wird an drei Stellen dasselbe: in
// Anschriften (lib/anschrift.ts, ADR 0213 und 0228), in Namen
// (lib/beleg/personen.ts, ADR 0223) und ueber diese in der Zuordnung von
// Mieterhoehungen (lib/mietanpassung.ts, ADR 0226). Bis zum 2026-09-30 stand
// es in lib/beleg/wiedererkennung.ts, und wer einen Namen verglich, holte es
// sich aus der Wiedererkennung von Wohnungen.
//
// Rein: keine Datenbank, keine Uhr, kein Modell (Regel 3).

/**
 * Wie viele Lesefehler zwei Zeichenketten trennen.
 *
 * Je ein Fehler: ein Buchstabe zu viel, einer zu wenig, einer falsch, **zwei
 * benachbarte vertauscht**. Das letzte ist nicht beliebig: "brakoni" gegen
 * "barkomi" sind so zwei Fehler, ohne Vertauschung drei, und dann fiele das
 * Beispiel, das den Wunsch ausgeloest hat, nicht mehr darunter.
 *
 * Die eingeschraenkte Form (optimal string alignment): ein vertauschtes Paar
 * wird danach nicht noch einmal bearbeitet. Fuer Lesefehler reicht das.
 */
export function abstand(a: string, b: string): number {
  const n = a.length;
  const m = b.length;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => {
    const zeile = new Array<number>(m + 1).fill(0);
    zeile[0] = i;
    return zeile;
  });
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const kosten = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + kosten);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[n][m];
}

/**
 * Wie viele Lesefehler in einem Namen erlaubt sind, gemessen am kuerzeren der
 * beiden: bis drei Buchstaben keiner, vier bis sechs einer, ab sieben zwei.
 *
 * Eine feste Schwelle waere fuer kurze Namen zu grob: "ost" und "west" liegen
 * zwei Buchstaben auseinander. An 74 verbreiteten Namensteilen fallen mit
 * fester Schwelle zwei 37 Paare zusammen, mit dieser Staffel fuenf. ADR 0213.
 */
export function erlaubteFehler(laenge: number): number {
  if (laenge <= 3) return 0;
  if (laenge <= 6) return 1;
  return 2;
}

/** Kleinbuchstaben, Umlaute ausgeschrieben, ß zu ss, Akzente weg. */
export function grundform(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[éèê]/g, 'e').replace(/[áàâ]/g, 'a');
}
