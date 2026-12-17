// Der Satz zum zweiten Pruefwert einer Rechnung: die umlagefaehigen Zeilen
// gegen die Zwischensumme vom Blatt (ADR 0319, Issue #789).
//
// Den Wortlaut, ob und wo er steht, legt die Oberflaeche fest (Lasses
// Entscheidung m in #789); formuliert am 2026-10-08. Der Kern liefert die
// Zahlen (`Summenpruefung`), hier steht nur, was daraus ein Satz werden kann.
//
// Wie bei der Zeilenluecke: **keine Deutung** und **keine Sperre**. Die
// Rechnung ist bestaetigt, wenn der Wert ankommt. Geht er auf, gibt es nichts
// zu sagen.

import { betragEur } from "@/app/anbindung/format";
import type { Summenpruefung } from "@/app/anbindung";

/**
 * Titel und Satz, oder null, wenn die Zwischensumme aufgeht. Hoechstens zwei
 * Saetze (ADR 0307); keine Deutung, warum es nicht aufgeht. Formuliert am
 * 2026-10-08 (#789).
 */
export function zwischensummeText(p: Summenpruefung): { titel: string; satz: string } | null {
  if (p.differenzCent === 0 && p.ohneBetrag === 0) return null;
  const ohne = p.ohneBetrag === 0 ? "" : p.ohneBetrag === 1 ? " Eine Zeile hat keinen Betrag." : ` ${p.ohneBetrag} Zeilen haben keinen Betrag.`;
  return {
    titel: "Die umlagefähigen Zeilen ergeben nicht die Zwischensumme",
    satz: `Zusammen ${betragEur(p.summeCent)}, die Abrechnung nennt ${betragEur(p.sollCent)}.${ohne}`,
  };
}
