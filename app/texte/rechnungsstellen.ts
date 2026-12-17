// Wie die Rahmen auf dem Blatt einer Rechnung heissen (Issue #360).
//
// Die Schluessel kommen aus der Feldtabelle des Fragebogens `rechnung`
// (lib/beleg/verankerung.ts): die Kopffelder beim Namen, die Zeilen als
// `position.<n>.betrag`. Die Beschriftung ist die der Maske daneben, damit
// der Vermieter den Rahmen dem Feld zuordnen kann. Ein Schluessel, der hier
// fehlt, bekommt keinen Rahmen - lieber keiner als einer ohne Namen.

import { zustandAus, type Rahmen } from "@/components/blattpruefer";
import type { Fundstelle } from "@/app/anbindung";

const KOPF: Record<string, string> = {
  lieferant: "Von wem die Rechnung stammt",
  empfaenger: "Empfänger",
  rechnungsnummer: "Rechnungsnummer",
  rechnungsdatum: "Rechnungsdatum",
  nettobetrag: "Nettobetrag",
  bruttobetrag: "Gesamtbetrag",
  zahlbetrag: "Zahlbetrag",
};

/** Die Beschriftung eines Schluessels, oder null, wenn es keine gibt. */
export function rechnungsstelle(schluessel: string): string | null {
  if (KOPF[schluessel]) return KOPF[schluessel];
  const zeile = /^position\.(\d+)\.betrag$/.exec(schluessel);
  if (zeile) return `Position ${zeile[1]}`;
  /* Auch der Leistungszeitraum einer Zeile bekommt seinen Rahmen (#793). */
  const zeitraum = /^position\.(\d+)\.zeitraum$/.exec(schluessel);
  if (zeitraum) return `Position ${zeitraum[1]}, Zeitraum`;
  /* Die Abschnittsueberschrift ueber einer Zeile (#1530). */
  const abschnitt = /^position\.(\d+)\.abschnitt$/.exec(schluessel);
  if (abschnitt) return `Position ${abschnitt[1]}, Abschnitt`;
  /* Ein Betrag je Einheit einer Messdienstabrechnung (Feldtabelle
     `messdienstabrechnung`): das Feld daneben findet ihn ueber seine Quelle. */
  if (/^einheitsbetrag\.\d+$/.test(schluessel)) return "Betrag je Einheit";
  /* Die Zeile der Gesamtkosten einer Messdienstabrechnung (ADR 0447,
     #1407): die Position der Maske findet sie ueber `fundstelle_schluessel`. */
  if (/^gesamtkosten\.\d+$/.test(schluessel)) return "Kostenzeile";
  /* Die Summe eines Abschnitts („Summe (… umgelegt)“, ADR 0484): die
     Summenposition der Maske findet sie ueber ihre `fundstelle` (#1642). */
  return /^zwischensumme\.\d+$/.test(schluessel) ? "Summe" : null;
}

/** Die Rahmen fuer die Blattansicht, in der Reihenfolge der Maske.

    Unter einer Ueberschrift stehen oft viele Zeilen, und alle zeigen auf
    dieselbe Stelle (#1530). Sie bekommt einen Rahmen, nicht einen je Zeile
    uebereinander; seine Beschriftung nennt alle Positionen. */
export function rechnungsrahmen(fundstellen: Record<string, Fundstelle>): Rahmen[] {
  const ueberschriften = new Map<string, { rahmen: Rahmen; positionen: string[] }>();
  return Object.entries(fundstellen).flatMap(([schluessel, f]) => {
    const beschriftung = rechnungsstelle(schluessel);
    if (!beschriftung) return [];
    const rahmen = { schluessel, beschriftung, seite: f.seite, kasten: f.kasten, zustand: zustandAus(true, f) };
    const abschnitt = /^position\.(\d+)\.abschnitt$/.exec(schluessel);
    if (!abschnitt) return [rahmen];
    const ort = JSON.stringify([f.seite, f.kasten]);
    const da = ueberschriften.get(ort);
    if (!da) {
      ueberschriften.set(ort, { rahmen, positionen: [abschnitt[1]] });
      return [rahmen];
    }
    da.positionen.push(abschnitt[1]);
    da.rahmen.beschriftung = `Positionen ${da.positionen.slice(0, -1).join(", ")} und ${da.positionen[da.positionen.length - 1]}, Abschnitt`;
    return [];
  });
}
