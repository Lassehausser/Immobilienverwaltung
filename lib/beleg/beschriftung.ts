// Die Beschriftung neben einem Wert, je Fragebogen. ADR 0445, Issue #1240.
//
// Steht derselbe Wert mehrmals in einem Dokument, zeigt der Rahmen auf das
// erste Vorkommen, in dessen Zeile seine Beschriftung steht, sonst auf das
// erste im Dokument (`Ortswahl` in bloecke.ts). Bis zum 2026-10-30 galt das
// nur fuer den Mietvertrag; Rechnung, Messdienstabrechnung, Mietanpassung und
// eigene Abrechnung nahmen das schwaechste Vorkommen der ersten Seite, und der
// Rahmen lag dort, wo am unsichersten gelesen war (Lasse, 2026-10-29).
//
// Ein Feld, das hier fehlt, hat keine feste Beschriftung: der Lieferant, eine
// Position. Es nimmt das erste Vorkommen. Die Sicherheit aendert sich durch
// nichts hier; sie bleibt die des schwaechsten Vorkommens.

import { BESCHRIFTUNG_IM_VERTRAG } from './vertragsangaben.ts';
import type { Lesebogen } from './weiche.ts';

const KALT = /kalt|grundmiete|nettomiete|basismiete/i;
const BETRIEB = /betriebskosten|nebenkosten|betriebs-/i;
const HEIZ = /heiz|warmwasser/i;
const GESAMT = /gesamt|zusammen|insgesamt|\bsumme\b/i;

export const BESCHRIFTUNG_JE_BOGEN: Readonly<Record<Lesebogen, Readonly<Record<string, RegExp>>>> = {
  mietvertrag: BESCHRIFTUNG_IM_VERTRAG,
  rechnung: {
    rechnungsnummer: /rechnungs?-?\s?n(?:r|ummer)|beleg-?\s?n(?:r|ummer)|\bnummer\b|\bnr\b/i,
    kassenzeichen: /kassenzeichen|aktenzeichen/i,
    rechnungsdatum: /datum|\bvom\b/i,
    nettobetrag: /netto/i,
    bruttobetrag: /brutto|rechnungsbetrag|endbetrag|gesamt|\bsumme\b/i,
    zahlbetrag: /zahlbetrag|zu\s+zahlen|zahlbar|(?:ü|ue)berweis|f(?:ä|ae)llig|offen/i,
    lohnkosten: /lohn|arbeits/i,
  },
  // Seit ADR 0447. Die Nummer eng: der Messdienst druckt viele Nummern.
  messdienstabrechnung: {
    rechnungsnummer: /rechnungs?-?\s?n(?:r|ummer)/i,
    rechnungsdatum: /erstellt|datum|\bvom\b/i,
  },
  mietanpassung: {
    schreiben_datum: /datum|\bden\b/i,
    gilt_ab: /\bab\b|wirksam|g(?:ü|ue)ltig|beginn/i,
    kaltmiete_alt: KALT,
    kaltmiete_neu: KALT,
    vorauszahlung_betriebskosten_alt: BETRIEB,
    vorauszahlung_betriebskosten_neu: BETRIEB,
    vorauszahlung_heizkosten_alt: HEIZ,
    vorauszahlung_heizkosten_neu: HEIZ,
    gesamtmiete_alt: GESAMT,
    gesamtmiete_neu: GESAMT,
    erhoehung_betrag: /erh(?:ö|oe)h|mehr\b|steiger/i,
    zustimmung_datum: /zustimm|einverstanden/i,
  },
  eigene_abrechnung: {
    // Eine Abrechnung nennt den Zeitraum regelmaessig zweimal, als
    // Abrechnungs- und als Nutzungszeitraum, oft mit demselben Wortlaut
    // (Nico, 2026-10-27). Die Beschriftung entscheidet.
    abrechnungszeitraum: /abrechnungs(?:zeitraum|jahr|periode)/i,
    nutzungszeitraum: /nutzungs(?:zeitraum|dauer)|ihr\s+zeitraum/i,
    // Seit ADR 0456. Das Datum sucht sich auch ohne Ausschnitt in der
    // Schreibweise des Blattes, und das Ende des Zeitraums kann derselbe Tag sein.
    erstellt_am: /erstellt|datum|\bden\b|\bvom\b/i,
    gesamtflaeche: /gesamt|fl(?:ä|ae)che/i,
    einheit_bezeichnung: /wohnung|lage|einheit|nutzeinheit|objekt/i,
    gesamtkosten: /gesamtkosten|kosten\s+gesamt|summe\s+(?:der\s+)?kosten/i,
    vorauszahlung: /vorauszahlung|abschl(?:ä|ae)ge|geleistet/i,
    saldo: /saldo|guthaben|nachzahlung|ergebnis/i,
  },
};
