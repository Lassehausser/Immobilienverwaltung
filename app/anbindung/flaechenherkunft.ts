import type { Einheit } from "./typen";

/* Woher die Flaeche einer Einheit nach dem Speichern stammt, wie
   `flaechenherkunftBeimAendern` in lib/server/stammdaten.ts: bleibt die Zahl
   gleich, bleibt die Herkunft, auch eine aus einer Abrechnung; wer sie
   aendert, setzt sie von Hand, und der Verweis auf die Abrechnung faellt
   weg. Eine neue Einheit mit Flaeche ist von Hand, ohne ist sie offen.

   Fuer den Nachbau und fuer die Vorschau der Objektseite, die bis zur
   Nachpruefung (Runde 3) beim Speichern beides verloren. Rein, fuer den
   Test. */
export type Flaechenherkunft = Pick<Einheit, "wohnflaeche_herkunft" | "wohnflaeche_aus">;

export function flaechenherkunftNachAendern(
  neu: number | null,
  bisher: (Pick<Einheit, "wohnflaeche_m2"> & Flaechenherkunft) | undefined,
): { wohnflaeche_herkunft: NonNullable<Einheit["wohnflaeche_herkunft"]> | null; wohnflaeche_aus: NonNullable<Einheit["wohnflaeche_aus"]> | null } {
  if (bisher === undefined) return { wohnflaeche_herkunft: neu === null ? null : "hand", wohnflaeche_aus: null };
  const alt = bisher.wohnflaeche_m2 ?? null;
  if (alt === neu) return { wohnflaeche_herkunft: bisher.wohnflaeche_herkunft ?? null, wohnflaeche_aus: bisher.wohnflaeche_aus ?? null };
  return { wohnflaeche_herkunft: "hand", wohnflaeche_aus: null };
}
