// Woher die Vorauszahlung im Abrechnungszeitraum stammt, als Wort hinter
// „Vorauszahlung“ (#919, #1150). Der Server sagt es mit
// `vorauszahlung_herkunft`; bis zum 2026-10-23 stand ueberall „laut Vertrag“,
// auch bei einer Zahl aus der eigenen Abrechnung oder von Hand. Platzhalter,
// Wortlaut Nico.

import type { Zahlungsmietverhaeltnis } from "@/app/anbindung";

/** „laut Vertrag“, „aus Ihrer Abrechnung“ …; leer, wenn der Server nichts sagt. */
export function vorauszahlungHerkunftText(h: Zahlungsmietverhaeltnis["vorauszahlung_herkunft"]): string {
  switch (h) {
    case "vertrag": return "laut Vertrag";
    case "abrechnung": return "aus Ihrer Abrechnung";
    case "schreiben": return "laut Schreiben";
    case "eingabe": return "von Ihnen eingetragen";
    case "gemischt": return "aus mehreren Angaben";
    default: return "";
  }
}

/** „Vorauszahlung laut Vertrag“, ohne Herkunft nur „Vorauszahlung“. */
export function vorauszahlungMitHerkunft(h: Zahlungsmietverhaeltnis["vorauszahlung_herkunft"], mehrzahl = false): string {
  const wort = mehrzahl ? "Vorauszahlungen" : "Vorauszahlung";
  const herkunft = vorauszahlungHerkunftText(h);
  return herkunft ? `${wort} ${herkunft}` : wort;
}
