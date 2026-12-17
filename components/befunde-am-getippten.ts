import type { Vertragsvorschlag } from "@/app/anbindung";
import { gesamtmieteGehtAuf, kautionUeberGrenze, type Eingetippte } from "@/lib/rechnen";

/* ===========================================================================
   Die Hinweise zu Gesamtmiete und Kaution am eingetippten Wert (#1649,
   Punkt 1; Lasse, 2026-11-10: „900 € statt gelesener 500 € eingetippt →
   Hinweise zu Gesamtmiete und Kaution verschwinden“).

   Beide sind Befunde der Lesung und wurden einmal beim Lesen gerechnet. Ein
   berichtigter Betrag liess sie stehen, und die Zeile blieb „prüfen“. Hier
   fragt die Maske dieselben Regeln des Kerns noch einmal, ueber
   lib/rechnen.ts, mit dem, was im Formular steht. Gerechnet wird hier
   nichts: Summenprobe und Kautionsgrenze stehen in lib/.

   Nur weggenommen, nie dazugetan. Ein Befund, den der Server nicht geliefert
   hat, entsteht hier nicht; dafuer gaebe es keinen Satz aus dem Kern.

   Gefragt wird erst, wenn der Vermieter einen der Betraege geaendert hat.
   Bis dahin gilt, was der Server sagt: er rechnet die Probe mit Werten, die
   die Maske nicht kennt (etwa vor der Bereinigung, ADR 0281).
   =========================================================================== */

/* Was die Probe der Gesamtmiete verwerfen darf, wenn sie aufgeht
   (`gesamtmieteGehtAuf`, lib/beleg/summenprobe.ts). Jeder andere Befund
   bleibt, auch die Frage an eine einzelne Zeile. */
const ARTEN_DER_SUMMENPROBE = new Set(["vertrag_gesamtmiete", "vertrag_kaltmiete_gerechnet"]);

export type Getipptes = Eingetippte & {
  kautionCent: number | null;
  /* Welche Angaben der Vermieter gegenueber dem Gelesenen geaendert hat. */
  geaendert: {
    /* Kaltmiete, Vorauszahlungen, der Haken „in einem Betrag“, die Sachen. */
    betraege: boolean;
    kaltmiete: boolean;
    kaution: boolean;
  };
};

export function befundeAmGetippten<B extends { art?: string | null }>(
  befunde: readonly B[],
  pruefwerte: Vertragsvorschlag["pruefwerte"],
  e: Getipptes,
): B[] {
  const summeGehtAuf = e.geaendert.betraege && pruefwerte !== undefined && gesamtmieteGehtAuf({
    gesamtmiete: { cent: pruefwerte.gesamtmiete.cent ?? null, betraege_zur_wahl: pruefwerte.gesamtmiete.betraege_zur_wahl ?? [] },
    mehrwertsteuer: pruefwerte.mehrwertsteuer === true,
    weitere_sachen: pruefwerte.weitere_sachen ?? [],
  }, e) === true;
  /* Dieselbe Grenze wie beim Lesen (lib/beleg/pruefung.ts, Punkt 3): die
     Kaution gegen die Kaltmiete. Ohne eine der beiden gibt es dort keinen
     Befund, hier also auch keinen. */
  const kautionPasst = (e.geaendert.kaltmiete || e.geaendert.kaution) && !kautionUeberGrenze(e.kautionCent, e.kaltmieteCent);
  return befunde.filter((b) => {
    if (summeGehtAuf && ARTEN_DER_SUMMENPROBE.has(b.art ?? "")) return false;
    if (kautionPasst && b.art === "vertrag_kaution_hoch") return false;
    return true;
  });
}
