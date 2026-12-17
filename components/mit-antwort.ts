import { kostenart } from "@/lib/katalog";

/* ===========================================================================
   "Nicht umlagefaehig, traegt der Vermieter" beantwortet die Rueckfrage mit,
   wie der Server es beim Aendern einer Zeile tut. Sonst stuende
   "umlagefaehig" neben diesem Schluessel, und das Bestaetigen wuerde
   abgewiesen (Migration 0101, #790). Nur bei einer Kostenart mit Rueckfrage:
   an jeder anderen weist der Server eine Antwort ab.

   Bis zum 2026-10-14 in components/rechnungsmaske.tsx; herausgezogen, damit
   auch der Knopf „Nicht umlegen“ (ADR 0360) sie nimmt und sie sich am
   Verhalten pruefen laesst (Pruefung von rechnungsmaske-server, Befund 6).
   =========================================================================== */

export function mitAntwort<S extends string>(
  p: { kostenart_code: string },
  umlageschluessel: S,
): { umlageschluessel: S; klaerung_antwort?: "nicht_umlagefaehig" } {
  const rueckfrage = kostenart(p.kostenart_code)?.umlagefaehigkeit === "klaerung_erforderlich";
  return rueckfrage && umlageschluessel === "nicht_umlagefaehig"
    ? { umlageschluessel, klaerung_antwort: "nicht_umlagefaehig" }
    : { umlageschluessel };
}
