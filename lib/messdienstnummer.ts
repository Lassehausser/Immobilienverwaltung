// Die Nummer, unter der ein Messdienst eine Wohnung fuehrt. ADR 0340, Punkt 2.
//
// Sie steht in der Bezeichnung der Zeile einer Messdienstabrechnung: "5-DG
// rechts", "Nutzer 04", "Nutzer-Nr. 0012/5". Gespeichert wird sie an der
// Wohnung, der die Zeile beim Bestaetigen zugeordnet ist, mit der Firma des
// Messdienstes. Rein: kein Netz, kein Modell.

import { wohnungsnummerVorDerLage } from './beleg/wohnungsnummer.ts';

/** "Nutzer 04", "Nutzer-Nr. 0012/5", "Nutzernummer: 17". */
const NUTZER = /\bNutzer(?:\s*-?\s*(?:Nr\.?|Nummer)|nummer)?\s*:?\s*(\d+(?:[/-]\d+)*)(?![.\d])/i;

/** Das Wort des Vermieters vor einer Nummer: "Wohnung 3", "Whg. 3", "WE 004". */
const WOHNUNGSWORT = /^(?:Wohnung|Whg\.?|WE)(?!\p{L})/iu;

/**
 * Die Nummer des Messdienstes in der Bezeichnung einer Zeile, oder null.
 *
 * - "Nutzer 04", "Nutzer-Nr. 0012/5": die Zahl hinter dem Wort.
 * - "5-DG rechts", "09 EG rechts": die Nummer vor der Lage, nach derselben
 *   Regel wie beim Vertrag (`wohnungsnummerVorDerLage`). "1 OG links" traegt
 *   keine: eine einzelne Ziffer vor dem Geschoss ist das Geschoss.
 *
 * Eine Bezeichnung ohne beides ("EG links") traegt keine, ebenso eine mit
 * dem Wort des Vermieters davor ("Whg. 3", "Whg. 3 DG", "WE 004 EG"): ob das
 * die Nummer des Messdienstes oder die des Vermieters ist, sagt das Blatt
 * nicht, und geraten wird nicht.
 */
export function messdienstnummerAus(bezeichnung: string | null | undefined): string | null {
  // Die Bezeichnung kommt mit der Anfrage; was keine Zeichenkette ist, traegt
  // keine Nummer, statt die Bestaetigung abstuerzen zu lassen.
  const text = typeof bezeichnung === 'string' ? bezeichnung.trim().slice(0, 120) : '';
  if (text === '') return null;
  const nutzer = NUTZER.exec(text);
  // Mit dem Wort des Vermieters davor ("Whg. 3 DG") ist nicht zu sagen, wessen
  // Nummer es ist; dann keine (Durchsicht vom 2026-10-12).
  const vorDerLage = WOHNUNGSWORT.test(text) ? null : wohnungsnummerVorDerLage(text)?.nummer ?? null;
  const nummer = nutzer !== null ? nutzer[1] : vorDerLage;
  return nummer !== null && nummer.length <= 20 ? nummer : null;
}

/** Ein bestaetigter Betrag je Wohnung, so weit es fuer die Nummer zaehlt. */
export type ZeileMitBezeichnung = {
  einheit_id: string;
  /** Die Bezeichnung der Zeile auf dem Blatt; fehlt sie, gibt es keine Nummer. */
  bezeichnung?: string | null;
  nutzung_bis?: string | null;
};

/**
 * Je Wohnung die eine Nummer, die beim Bestaetigen gespeichert wird. Rein.
 *
 * Steht eine Wohnung mit mehreren Nummern da, ist das ein Mieterwechsel: der
 * Messdienst fuehrt jeden Nutzer unter eigener Nummer ("5-DG rechts", "7-DG
 * rechts"). Es gilt die des juengsten Nutzungszeitraums. Eine Zeile ohne
 * Zeitraum zaehlt nur, wenn die Wohnung keine Zeile mit Zeitraum hat. Haben zwei verschiedene
 * Nummern denselben juengsten Zeitraum, ist keine sicher, und die Wohnung
 * bekommt keine.
 */
export function messdienstnummernJeEinheit(zeilen: readonly ZeileMitBezeichnung[]): Map<string, string> {
  const ende = (z: ZeileMitBezeichnung) => z.nutzung_bis ?? '9999-12-31';
  // Hat eine Wohnung Zeilen mit Zeitraum, zaehlen nur diese: eine Zeile ohne
  // Zeitraum bei einer anderen Kostenart sagt nicht, wer zuletzt kam
  // (Durchsicht vom 2026-10-12).
  const mitZeitraum = new Set(zeilen.filter((z) => z.nutzung_bis != null && messdienstnummerAus(z.bezeichnung) !== null).map((z) => z.einheit_id));
  const jeEinheit = new Map<string, { nummern: Set<string>; bis: string }>();
  for (const z of zeilen) {
    if (z.nutzung_bis == null && mitZeitraum.has(z.einheit_id)) continue;
    const nummer = messdienstnummerAus(z.bezeichnung);
    if (nummer === null) continue;
    const bisher = jeEinheit.get(z.einheit_id);
    if (bisher === undefined || ende(z) > bisher.bis) jeEinheit.set(z.einheit_id, { nummern: new Set([nummer]), bis: ende(z) });
    else if (ende(z) === bisher.bis) bisher.nummern.add(nummer);
  }
  const ergebnis = new Map<string, string>();
  for (const [einheitId, { nummern }] of jeEinheit) {
    if (nummern.size === 1) ergebnis.set(einheitId, [...nummern][0]);
  }
  return ergebnis;
}

/** Woran zwei Schreibweisen derselben Firma als eine gelten, wie in Migration 0112. */
export function firmaSchluessel(firma: string): string {
  return firma.trim().toLowerCase();
}

/**
 * Ob eine Nummer aus einer Abrechnung mit dem Ende `neu` die gespeicherte
 * mit dem Ende `alt` ersetzt. Eine aeltere Abrechnung ersetzt keine
 * juengere; ist eines der Enden unbekannt, ersetzt die neue. Rein.
 */
export function ersetztGespeicherte(neu: string | null, alt: string | null): boolean {
  return neu === null || alt === null || neu >= alt;
}
