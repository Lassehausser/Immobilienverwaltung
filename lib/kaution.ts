// Die Kautionsgrenze bei Wohnraum: hoechstens drei Kaltmieten. ADR 0167.
//
// Warum es das gibt. Bis zum 2026-10-16 stand die Regel zweimal: als Rechnung
// in der Maske der Mietverhaeltnisse (`plausibilitaet` und die Zusammenfassung
// in components/mietverhaeltnisse-erfassung.tsx) und als Pruefung des
// gelesenen Mietvertrags (`vertrag_kaution_hoch` in lib/beleg/pruefung.ts).
// Ein von Hand erfasstes Mietverhaeltnis bekam den Hinweis nur, solange es in
// der Maske getippt wurde. Jetzt steht die Regel hier, einmal, und alle drei
// Stellen lesen sie (#1178, Punkt 2).
//
// Gemessen wird an der Grundmiete, nicht an Grund- plus sonstiger Miete: an
// der Grundmiete haengen Kappungs- und Kautionsgrenze (ADR 0126, ADR 0167).
// Ob die Einheit Wohnraum ist, entscheidet der Aufrufer; bei Gewerbe ist eine
// hoehere Sicherheit ueblich, und der Hinweis waere dort falsch.
//
// Die Grundlage ist § 551 Abs. 1 BGB laut ADR 0167, dort mit `geprueft: nein`
// gefuehrt. Sie ist nicht anwaltlich geprueft, und diese Datei behauptet
// nichts darueber hinaus. Eine Kaution in Raten unterscheidet sie nicht
// (ADR 0167, Offene Punkte).
//
// Rein: keine Importe, keine Uhr, kein Satz. Der Satz steht im Katalog
// (`kaution_ueber_drei_kaltmieten` in lib/meldungen.ts). Die Oberflaeche
// erreicht die Funktionen ueber lib/rechnen.ts.

/** Wie viele Kaltmieten eine Kaution bei Wohnraum hoechstens betraegt. */
export const KAUTION_HOECHSTENS_KALTMIETEN = 3;

/** Eine Stufe der Grundmiete: ab welchem Tag sie gilt und wie hoch sie ist. */
export type Grundmietstufe = { ab: string; cent: number | null };

/**
 * Die Grundmiete am Mietbeginn: die Stufe mit dem fruehesten Stichtag.
 * Stufen ohne lesbaren Betrag zaehlen nicht. Null, wenn keine bleibt.
 *
 * Der Stichtag ist ein Tag in der Form JJJJ-MM-TT; die Reihenfolge der
 * Zeichenketten ist die der Tage.
 */
export function grundmieteAmBeginn(stufen: readonly Grundmietstufe[]): number | null {
  let frueheste: { ab: string; cent: number } | null = null;
  for (const s of stufen) {
    if (s.cent === null || !Number.isSafeInteger(s.cent)) continue;
    if (frueheste === null || s.ab < frueheste.ab) frueheste = { ab: s.ab, cent: s.cent };
  }
  return frueheste?.cent ?? null;
}

/**
 * Die hoechste Kaution, die zu dieser Grundmiete passt, in Cent. Null ohne
 * Grundmiete oder bei einer Grundmiete von null: dann gibt es keine Grenze,
 * an der sich etwas messen liesse.
 */
export function kautionsgrenzeCent(grundmieteCent: number | null): number | null {
  if (grundmieteCent === null || !Number.isSafeInteger(grundmieteCent) || grundmieteCent <= 0) return null;
  return grundmieteCent * KAUTION_HOECHSTENS_KALTMIETEN;
}

/**
 * Ob die Kaution ueber drei Grundmieten liegt. Genau drei sind erlaubt.
 * Falsch, wenn eine der beiden Zahlen fehlt.
 */
export function kautionUeberGrenze(kautionCent: number | null, grundmieteCent: number | null): boolean {
  const grenze = kautionsgrenzeCent(grundmieteCent);
  return grenze !== null && kautionCent !== null && kautionCent > grenze;
}
