"use client";

import type { Istlage } from "./diagramme";
import type { Finanzkennzahlen } from "@/app/anbindung";

/* ===========================================================================
   Die Erklärsätze und die Lesart der Zahlungen für den Bereich Finanzen
   (ADR 0109). Die zwölf Kacheln, die hier bis zum 2026-09-30 standen, sind
   entfallen; die Ansicht steht in components/finanzen-ansicht.tsx.

   Die Erklärsätze sagen, wie eine Zahl zustande kommt, in einem Satz, ohne
   Formelzeichen. Sie stehen im Moment an keiner Stelle der Oberfläche; wer
   sie wieder zeigt, nimmt sie von hier.
   =========================================================================== */

export const ERKLAERUNG = {
  kaltmiete:
    "Die Kaltmiete aller Mietverhältnisse im Zeitraum, anteilig nach Stichtagen: eine Erhöhung ab Juli zählt ab Juli, ein Einzug im März ab März.",
  vorauszahlung:
    "Die Vorauszahlungen der Mieter auf Betriebskosten und Heizkosten im Zeitraum. Sie sind durchlaufend: was hier hereinkommt, geht als Betriebskosten wieder hinaus.",
  eingegangen:
    "Was tatsächlich als Zahlung an den Mietverhältnissen steht. Ohne Bankanbindung ist das die Summe, die Sie im Abrechnungslauf unter Kosten bestätigt haben.",
  leerstand:
    "Der Anteil der Tage, an denen eine vermietete Einheit ohne Mietverhältnis war, an allen Einheitentagen des Zeitraums.",
  vermieterkosten:
    "Was von den Betriebskosten bei Ihnen bleibt: die nicht umlagefähigen Zeilen und der Anteil der umlagefähigen, der auf leere Tage entfällt.",
  nettomietertrag:
    "Kaltmiete abzüglich Vermieterkosten. Die Zahl, die übrig bleibt, bevor die Bank etwas bekommt.",
  kapitaldienst:
    "Was im Zeitraum an die Bank ging: Zins und Tilgung aller Darlehen, gerechnet aus der Restschuld zum Stichtag, der Rate und dem Sollzins.",
  cashflow:
    "Nettomietertrag abzüglich Kapitaldienst. Was das Objekt vor Steuern auf Ihr Konto bringt oder davon nimmt.",
  bruttomietrendite:
    "Jahreskaltmiete geteilt durch den Kaufpreis. Die grobe Kennzahl aus jedem Exposé; sie kennt weder Betriebskosten noch Leerstand.",
  nettomietrendite:
    "Nettomietertrag geteilt durch Kaufpreis samt Erwerbsnebenkosten. Die ehrlichere Zahl: sie zieht ab, was Sie selbst tragen.",
  eigenkapitalrendite:
    "Cashflow geteilt durch das eingesetzte Eigenkapital, also Kaufpreis samt Betriebskosten abzüglich der Darlehenssummen. Mit Tilgung: zusätzlich das, was Sie an Schulden abgebaut haben.",
  kaufpreisfaktor:
    "Kaufpreis geteilt durch die Jahreskaltmiete: wie viele Jahresmieten das Objekt gekostet hat. Unter 20 gilt als günstig, über 30 als teuer.",
  mieteJeQm:
    "Die heute geltende Kaltmiete je Quadratmeter Wohnfläche und Monat, über alle laufenden Mietverhältnisse.",
  beleihung:
    "Restschuld am Ende des Zeitraums geteilt durch den Kaufpreis. Je niedriger, desto mehr vom Objekt gehört Ihnen.",
  deckung:
    "Nettomietertrag geteilt durch Kapitaldienst. Über 100 Prozent trägt das Objekt seine Finanzierung selbst; Banken sehen gern 120 und mehr.",
} as const;

/* Wie das Ist vorliegt - fuer die Saeulen je Monat. Abgelesen, nicht
   gerechnet: beide Marken kommen von der Datenquelle. */
export function istlage(k: Finanzkennzahlen): Istlage {
  return k.zahlungenMonatlich ? "monatlich" : k.zahlungenErfasst ? "jahressumme" : "keine";
}

