// Ob eine Betriebskostenabrechnung erstellt werden kann. ADR 0406, Punkt 2.
//
// Kann sie, wenn zu jeder Kostenart der letzten Abrechnung des Objekts eine
// Rechnung fuer das neue Jahr da ist. Die letzte Abrechnung ist die des
// Vorjahres in der Anwendung, sonst die juengste hochgeladene eigene
// Abrechnung, die vor diesem Zeitraum endet. Spaetestens gilt sie drei Monate
// nach dem Ende des Abrechnungsjahres als erstellbar (`nachfrist_ende`); das
// entscheidet die Oberflaeche am Datum.
//
// Rein: Mengen von Kostenart-Codes hinein, ein Urteil heraus.

/**
 * Ob jede Kostenart der letzten Abrechnung belegt ist. Null, wenn es keine
 * letzte Abrechnung gibt oder sie keine Kostenart nennt: dann gilt nur die
 * Nachfrist.
 */
export function vorjahresartenBelegt(vorher: ReadonlySet<string> | null, jetzt: ReadonlySet<string>): boolean | null {
  if (vorher === null || vorher.size === 0) return null;
  for (const code of vorher) if (!jetzt.has(code)) return false;
  return true;
}

/**
 * Die Kostenarten der juengsten eigenen Abrechnung, die vor `von` endet, ueber
 * alle ihre Blaetter mit diesem Ende (je Wohnung ein Blatt). Null ohne eine.
 */
export function artenDerLetztenEigenen(
  blaetter: readonly { zeitraumBis?: string; zeilen: readonly { kostenartCodes: readonly string[] }[] }[],
  von: string,
): Set<string> | null {
  const davor = blaetter.filter((b) => b.zeitraumBis !== undefined && b.zeitraumBis < von);
  if (davor.length === 0) return null;
  const ende = davor.map((b) => b.zeitraumBis!).sort().at(-1)!;
  return new Set(davor.filter((b) => b.zeitraumBis === ende).flatMap((b) => b.zeilen.flatMap((z) => z.kostenartCodes)));
}
