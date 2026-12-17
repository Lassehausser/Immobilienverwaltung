import type { BekannterName, BekannterNameGesetzt, Namensrolle } from "@/lib/vertrag";
import { anzahl } from "@/app/anbindung/format";

/* ===========================================================================
   Die Liste bekannter Namen (ADR 0389, 0394; #918, #945).

   Wer ein Name auf einem Vertrag oder einer Abrechnung ist, beantwortet der
   Vermieter einmal je Name, und die Antwort gilt fuer alle Dokumente. Die
   Seite Einstellungen > Bekannte Namen zeigt die Antworten, laesst die Rolle
   aendern und einen Eintrag entfernen.

   Hier stehen nur die Woerter und die Auswertung der Serverantwort; gerechnet
   und entschieden wird am Server. Die Rollennamen sind Platzhalter
   (Nico, 2026-10-19).
   =========================================================================== */

export const ROLLENTEXT: Record<Namensrolle, string> = {
  bin_ich: "Das bin ich",
  vertrete_ich: "Ein Vermieter, den ich vertrete",
  hausverwaltung: "Meine Hausverwaltung",
  frueherer_eigentuemer: "Ein früherer Eigentümer",
  fremd: "Jemand anderes",
};

/* In der Reihenfolge des Fensters beim Vertrag (components/abgleich-vermieter.tsx). */
export const ROLLENWAHL: { wert: Namensrolle; text: string }[] = (
  ["bin_ich", "vertrete_ich", "hausverwaltung", "frueherer_eigentuemer", "fremd"] as const
).map((wert) => ({ wert, text: ROLLENTEXT[wert] }));

/* Der Wert rechts in der Zeile der Einstellungsuebersicht. */
export function namenWert(namen: BekannterName[] | null): string | null {
  if (!namen) return null;
  if (namen.length === 0) return "Keine";
  return namen.length === 1 ? "Ein Name" : `${anzahl(namen.length)} Namen`;
}

type Gesetzt = Extract<BekannterNameGesetzt, { ok: true }>;

/* Was nach dem Aendern der Rolle zu sagen oder zu fragen ist.

   - Auf „jemand anderes“: seine Dokumente liegen jetzt im Archiv. Die Zahl
     der Abrechnungen nennt der Server (`abrechnungen_archiviert`); Vertraege
     zaehlt er nicht, deshalb heisst es „Dokumente“ und die Zahl nur dazu.
   - Weg von „jemand anderes“ mit Abrechnungen im Archiv: die Rueckfrage, ob
     sie zurueckkommen (`im_archiv_wegen_absender`). Still zurueckgeholt wird
     nichts (ADR 0394, Punkt 2). */
export function nachDemAendern(antwort: Gesetzt): { satz: string | null; zurueckholen: number } {
  const imArchiv = antwort.im_archiv_wegen_absender ?? 0;
  if (imArchiv > 0) return { satz: null, zurueckholen: imArchiv };
  if (antwort.name.rolle !== "fremd") return { satz: "Gespeichert.", zurueckholen: 0 };
  const n = antwort.abrechnungen_archiviert?.length ?? 0;
  if (n === 0) return { satz: "Dokumente mit diesem Namen liegen jetzt im Archiv.", zurueckholen: 0 };
  const abrechnungen = n === 1 ? "eine Abrechnung" : `${anzahl(n)} Abrechnungen`;
  return { satz: `Dokumente mit diesem Namen liegen jetzt im Archiv, darunter ${abrechnungen}.`, zurueckholen: 0 };
}

export function zurueckholenSatz(n: number): string {
  return n === 1
    ? "Im Archiv liegt eine Abrechnung dieses Absenders. Zurückholen, damit sie wieder berücksichtigt wird?"
    : `Im Archiv liegen ${anzahl(n)} Abrechnungen dieses Absenders. Zurückholen, damit sie wieder berücksichtigt werden?`;
}

export function zurueckgeholtSatz(n: number): string {
  if (n === 0) return "Es lag keine Abrechnung mehr im Archiv.";
  return n === 1 ? "Eine Abrechnung ist zurück." : `${anzahl(n)} Abrechnungen sind zurück.`;
}
