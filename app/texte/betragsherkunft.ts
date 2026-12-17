// Woher ein vorbelegter Betrag kommt, als Satz unter dem Feld (Schritt 5
// des Plans vom 2026-11-10, „Umgerechnet“). Was die Maschine an einem Betrag
// getan hat, steht dort, wo er steht; ein „prüfen“ ohne Grund verstand im
// Lauf niemand.
//
// Jede Herkunft, die der Server kennt (`VorbelegteZeile["betrag_aus"]`),
// steht hier: mit Satz, oder mit `null` und dem Grund, warum keiner noetig
// ist oder er woanders steht. Kommt eine dazu, ist der Typ rot, bis sie hier
// steht. Der Satz gilt nur, solange der Betrag der vorbelegte ist.

import type { VorbelegteZeile } from "@/app/anbindung";

export const BETRAGSHERKUNFT_SATZ: Record<VorbelegteZeile["betrag_aus"], string | null> = {
  /* Der Betrag steht so auf dem Blatt; nichts umgerechnet. */
  zeile: null,
  /* Der ganze Rechnungsbetrag bei hoechstens einer gelesenen Zeile. Stuende
     unter fast jeder einfachen Rechnung (Nico, 2026-11-10: weniger Text). */
  rechnungsbetrag: null,
  messdienst: "Summe der Zeilen dieser Kostenart auf der Messdienstabrechnung.",
  /* Der Satz mit beiden Betraegen kommt aus lib/meldungen.ts
     (`betrag_netto_auf_brutto`), weil der Server die Zahlen liefert. */
  netto_auf_rechnungsbetrag: null,
  /* Ebenso `betrag_gezahlt` aus lib/meldungen.ts, einmal je Rechnung. */
  gezahlt: null,
};

/** Unter einem Rabatt, den die Vorbelegung aus dem Prozentsatz gerechnet hat
    (ADR 0402, Punkt 4). Der Prozentsatz selbst kommt nicht mit. */
export const NACHLASS_GERECHNET_SATZ = "Aus dem Prozentsatz auf dem Dokument gerechnet.";
