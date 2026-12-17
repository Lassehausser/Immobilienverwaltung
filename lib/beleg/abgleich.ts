// Was aus einem gelesenen Feld geworden ist, nachdem der Vermieter es gesehen
// hat.
//
// Warum es das gibt. Das Modell liest ein Blatt, der Vermieter prueft die
// Werte und uebernimmt sie -- berichtigt, wo er berichtigt. Bis heute ging
// bei diesem Schritt die eine Auskunft verloren, die etwas ueber das Lesen
// sagt: **ob** er berichtigt hat, und was aus was geworden ist. Uebrig blieb
// das Ergebnis, und dem sieht niemand mehr an, was vorher dastand.
//
// Diese Datei legt beides nebeneinander und faellt ein Urteil, das keine
// Deutung braucht: gleich oder verschieden, leer oder gefuellt. Vier Faelle,
// und der erste ist so wichtig wie die drei anderen -- ein stehengelassener
// Wert sagt, dass das Modell mit dieser Sicherheit recht hatte. Wer nur die
// Berichtigungen aufschreibt, wirft die halbe Verteilung weg.
//
// Was hier **nicht** steht: ob eine Berichtigung dem Modell oder dem
// Vermieter anzulasten ist. Der Vermieter kann einen richtig gelesenen Wert
// aendern, weil der Vertrag veraltet ist. Das ist eine Frage der Auswertung,
// und die findet spaeter an den gesammelten Zeilen statt, nicht hier.
//
// Reine Funktionen, kein Netz, keine Uhr. Siehe ADR 0173.

import type { Fundstelle } from './bloecke.ts';

/**
 * Was aus einem Feld geworden ist, gemessen an dem, was der Vermieter sah.
 *
 *   bestaetigt   stehen gelassen -- gefuellt blieb gefuellt und gleich, oder
 *                leer blieb leer
 *   korrigiert   durch einen anderen Wert ersetzt
 *   ergaenzt     war leer und wurde ausgefuellt
 *   geleert      war gefuellt und wurde geloescht
 *
 * Dieselben vier Worte stehen als Bedingung in Migration 0055.
 */
export type Ausgang = 'bestaetigt' | 'korrigiert' | 'ergaenzt' | 'geleert';

export const AUSGAENGE: readonly Ausgang[] = ['bestaetigt', 'korrigiert', 'ergaenzt', 'geleert'];

/** Ein Feld, wie es zum Vergleich hereinkommt. */
export type Feldeingang = {
  /** Der Name, unter dem der Vermieter das Feld gesehen hat. */
  feld: string;
  /** Was das Modell gelesen hat, in der Form des Vorschlags. */
  gelesen: unknown;
  /**
   * Was dem Vermieter vorgelegt wurde. Fehlt es, gilt `gelesen`: heute wird
   * nichts zurueckgehalten. Die Unterscheidung steht hier fuer den Tag, an
   * dem ein schwach gelesener Wert nicht mehr vorgelegt wird -- dann sagt
   * `gelesen` weiter, was das Modell gesagt hat.
   */
  vorgeschlagen?: unknown;
  /** Was der Vermieter uebernommen hat. */
  eingegeben: unknown;
  /** Die kleinste Wortsicherheit des Feldes, oder null fuer keine Aussage. */
  sicherheit?: number | null;
  /** Ob der woertliche Ausschnitt auf dem Blatt wiedergefunden wurde. */
  verankert?: boolean;
  /** Wo der Wert auf dem Blatt steht, oder null. */
  fundstelle?: Fundstelle | null;
};

/** Eine Zeile des Abgleichs: die drei Werte als Text und das Urteil. */
export type Feldvergleich = {
  feld: string;
  gelesen: string | null;
  vorgeschlagen: string | null;
  eingegeben: string | null;
  ausgang: Ausgang;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
};

/**
 * Bringt einen Wert in die Form, in der er verglichen und abgelegt wird.
 *
 * Text wird getrimmt und Leerraum zusammengefasst, leer wird null: ein Feld,
 * in dem nur ein Leerzeichen steht, ist ein leeres Feld. Zahlen werden zu
 * ihrer Dezimalschreibweise -- Betraege kommen in Cent, Flaechen in
 * Hundertstel, beides ganzzahlig, und `String(90000)` ist eindeutig. Was
 * keine Zahl ist (NaN, Unendlich), ist kein Wert.
 *
 * Alles andere -- Objekte, Listen -- ist hier kein Feldwert und wird null.
 * Ein Listenfeld wird vor dem Vergleich in Einzelwerte zerlegt, nicht hier
 * serialisiert.
 */
export function alsText(wert: unknown): string | null {
  if (wert === null || wert === undefined) return null;
  if (typeof wert === 'string') {
    const sauber = wert.replace(/\s+/g, ' ').trim();
    return sauber === '' ? null : sauber;
  }
  if (typeof wert === 'number') return Number.isFinite(wert) ? String(wert) : null;
  if (typeof wert === 'boolean') return wert ? 'ja' : 'nein';
  return null;
}

/** Das Urteil ueber ein Feld, aus dem, was vorgelegt und was uebernommen wurde. */
export function ausgangVon(vorgeschlagen: string | null, eingegeben: string | null): Ausgang {
  if (vorgeschlagen === null && eingegeben === null) return 'bestaetigt';
  if (vorgeschlagen === null) return 'ergaenzt';
  if (eingegeben === null) return 'geleert';
  return vorgeschlagen === eingegeben ? 'bestaetigt' : 'korrigiert';
}

/**
 * Vergleicht eine Liste von Feldern und gibt je Feld eine Zeile zurueck.
 *
 * Die Reihenfolge bleibt die der Eingabe. Ein Feld ohne Namen faellt heraus:
 * eine Zeile, die nicht sagt, wovon sie spricht, ist als Messwert nichts
 * wert.
 */
export function vergleiche(eingaenge: readonly Feldeingang[]): Feldvergleich[] {
  const zeilen: Feldvergleich[] = [];
  for (const e of eingaenge) {
    if (typeof e.feld !== 'string' || e.feld.trim() === '') continue;
    const gelesen = alsText(e.gelesen);
    const vorgeschlagen = 'vorgeschlagen' in e ? alsText(e.vorgeschlagen) : gelesen;
    const eingegeben = alsText(e.eingegeben);
    zeilen.push({
      feld: e.feld,
      gelesen,
      vorgeschlagen,
      eingegeben,
      ausgang: ausgangVon(vorgeschlagen, eingegeben),
      sicherheit: typeof e.sicherheit === 'number' && Number.isFinite(e.sicherheit)
        ? e.sicherheit : null,
      verankert: e.verankert === true,
      fundstelle: e.fundstelle ?? null,
    });
  }
  return zeilen;
}

/**
 * Fasst einen Abgleich zusammen: wie viele Felder je Ausgang, und wo die
 * Sicherheit der berichtigten Felder lag.
 *
 * Fuer die Auswertung gedacht, nicht fuer die Oberflaeche. `schwaechsteBestaetigt`
 * ist die kleinste Sicherheit, mit der ein Wert stehen blieb, und
 * `staerksteKorrigiert` die groesste, mit der einer ersetzt wurde. Liegt die
 * zweite ueber der ersten, trennt keine Schwelle die beiden sauber.
 */
export function zusammenfassung(zeilen: readonly Feldvergleich[]): {
  je: Record<Ausgang, number>;
  schwaechsteBestaetigt: number | null;
  staerksteKorrigiert: number | null;
} {
  const je: Record<Ausgang, number> = { bestaetigt: 0, korrigiert: 0, ergaenzt: 0, geleert: 0 };
  let schwaechsteBestaetigt: number | null = null;
  let staerksteKorrigiert: number | null = null;
  for (const z of zeilen) {
    je[z.ausgang] += 1;
    if (z.sicherheit === null) continue;
    if (z.ausgang === 'bestaetigt' && z.vorgeschlagen !== null) {
      if (schwaechsteBestaetigt === null || z.sicherheit < schwaechsteBestaetigt) {
        schwaechsteBestaetigt = z.sicherheit;
      }
    }
    if (z.ausgang === 'korrigiert') {
      if (staerksteKorrigiert === null || z.sicherheit > staerksteKorrigiert) {
        staerksteKorrigiert = z.sicherheit;
      }
    }
  }
  return { je, schwaechsteBestaetigt, staerksteKorrigiert };
}
