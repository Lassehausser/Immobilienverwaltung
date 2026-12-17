import { MIETSACHEN, type Mietsachengruppe } from "@/lib/katalog";

/* ===========================================================================
   Was neben der Wohnung mitvermietet ist, in der Auswahl der Mietermaske.

   Die Arten und ihre Bezeichnungen kommen aus dem Katalog des Kerns
   (`MIETSACHEN` in lib/katalog.ts, gespiegelt aus Migration 0056). Hier steht
   nur, was die Oberflaeche dazutut: die Ueberschriften der Gruppen, damit die
   Auswahl nicht vierzehn Woerter ohne Ordnung sind. → ADR 0181, Issue #287
   =========================================================================== */

export const GRUPPENTEXT: Record<Mietsachengruppe, string> = {
  fahrzeug: "Fahrzeug",
  raum: "Räume",
  aussen: "Außen",
  einrichtung: "Einrichtung",
  zuschlag: "Zuschläge",
  rest: "Weiteres",
};

/** Die Auswahl, in der Reihenfolge des Katalogs und nach Gruppen. */
export function mietsachenAuswahl(): { wert: string; text: string; gruppe?: string }[] {
  return [
    /* Leer und nicht die erste Art: eine vorbelegte Garage saehe aus wie eine
       Angabe, die niemand gemacht hat (ADR 0021). */
    { wert: "", text: "Art wählen" },
    ...[...MIETSACHEN]
      .sort((a, b) => a.sortierung - b.sortierung)
      .map((a) => ({ wert: a.code, text: a.bezeichnung, gruppe: GRUPPENTEXT[a.gruppe] })),
  ];
}

/** Die Bezeichnung einer Art, sonst der Code, damit nie ein leerer Text dasteht. */
export function mietsachenName(code: string): string {
  return MIETSACHEN.find((a) => a.code === code)?.bezeichnung ?? code;
}
