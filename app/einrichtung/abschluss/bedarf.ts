/* ===========================================================================
   Welche Angaben die Abrechnung eines Hauses braucht. → ADR 0222

   Bei mehr als zehn Einheiten zeigt der Abschluss je Haus nur, was seine
   bestätigte Umlagepraxis liest. Welche Stammdaten ein Schlüssel liest, steht
   im Rechenkern (`lib/abrechnung/umlage.ts`):

   - `wohnflaeche` liest die Wohnfläche,
   - `miteigentumsanteile` den Miteigentumsanteil,
   - `personen` die Personenzahl;
   - `einheiten`, `direktzuordnung`, `externe_abrechnung`, `verbrauch` und
     „nicht umlagefähig" keine Angabe an der Einheit oder am Mieter.

   Mietzeit und Vorauszahlung braucht jede Abrechnung; sie stehen hier nicht,
   weil sie immer dastehen.

   Ohne bestätigte Praxis ist nicht zu wissen, was gebraucht wird: dann ist
   alles nötig. Eine Zeile ohne Bestätigungsdatum zählt nicht - dieselbe Regel
   wie bei der Vorbelegung einer Rechnung (`geltendAus` in
   app/(anwendung)/belege/[id]/page.tsx).

   Rein und ohne Zustand. Es wird nichts gerechnet, nur nachgeschlagen.
   =========================================================================== */

import type { Praxisstand } from "@/app/anbindung";

/** Die Grenze aus ADR 0222: bis hierher eine Seite, darüber je Haus. */
export const EINHEITEN_JE_SEITE = 10;

export type Bedarf = {
  wohnflaeche: boolean;
  miteigentumsanteil: boolean;
  personen: boolean;
};

export const ALLES: Bedarf = { wohnflaeche: true, miteigentumsanteil: true, personen: true };

/**
 * Was die bestätigte Praxis eines Hauses braucht.
 *
 * `praxis` null heißt: nicht geladen oder keine vorhanden. Dann `ALLES`.
 */
export function bedarfAus(praxis: Pick<Praxisstand, "zeilen"> | null): Bedarf {
  const bestaetigt = (praxis?.zeilen ?? []).filter((z) => z.bestaetigtAm !== "");
  if (bestaetigt.length === 0) return ALLES;
  const schluessel = new Set<string>(bestaetigt.map((z) => z.schluessel));
  return {
    wohnflaeche: schluessel.has("wohnflaeche"),
    miteigentumsanteil: schluessel.has("miteigentumsanteile"),
    personen: schluessel.has("personen"),
  };
}
