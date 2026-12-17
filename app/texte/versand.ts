/* ===========================================================================
   Die Ueberschrift der Mitteilung zum Versand (#1785, Notiz 41).

   Bis hierher stand dort „Für den Versand an die Mieter fehlt noch“, ein
   Satzanfang, den erst der Satz darunter fortsetzte. Lasse, 2026-11-16: das
   Problem gehoert in die Ueberschrift, und Ueberschrift und Satz sagen nicht
   zweimal dasselbe.

   Fehlt nur eine Art von Angabe, nennt die Ueberschrift sie. Fehlen
   verschiedene, nennt sie die Zahl. Den Satz darunter liefert der Server
   (`lib/ausgang/angaben.ts`), er ist hier nicht geregelt.
   =========================================================================== */

import { anzahl } from "@/app/anbindung/format";
import type { Ausgangsmangel } from "@/lib/vertrag";

/** Je Art die Ueberschrift fuer einen Fall und fuer mehrere. */
const JE_ART: Record<Ausgangsmangel["art"], { einer: string; mehrere: string }> = {
  profil_fehlt: { einer: "Profildaten fehlen", mehrere: "Profildaten fehlen" },
  kein_zahlungskonto: { einer: "Bankkonto fehlt", mehrere: "Bankkonto fehlt" },
  kein_mieter: { einer: "Name des Mieters fehlt", mehrere: "Namen der Mieter fehlen" },
  anschrift_nach_auszug: { einer: "Anschrift nach dem Auszug fehlt", mehrere: "Anschriften nach dem Auszug fehlen" },
  nicht_druckbar: { einer: "Zeichen lassen sich nicht drucken", mehrere: "Zeichen lassen sich nicht drucken" },
};

/** Ohne fehlende Angabe: nur der Hinweis zum Bankkonto. */
export const VERSAND_OHNE_MANGEL = "Zum Versand an die Mieter";

/** Die Ueberschrift: was fehlt, oder nur der Hinweis zum Bankkonto. */
export function versandUeberschrift(maengel: readonly Pick<Ausgangsmangel, "art">[]): string {
  if (maengel.length === 0) return VERSAND_OHNE_MANGEL;
  const arten = new Set(maengel.map((m) => m.art));
  if (arten.size === 1) {
    const t = JE_ART[maengel[0].art];
    return maengel.length === 1 ? t.einer : t.mehrere;
  }
  return `Für den Versand fehlen ${anzahl(maengel.length)} Angaben`;
}
