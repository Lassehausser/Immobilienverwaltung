// Die Wohnflaeche, die die eigene Abrechnung nennt, wenn sie von der an der
// Wohnung abweicht (ADR 0342, Punkt 3; Issue #938). Der Server vergleicht und
// schickt `wohnflaeche_abweichung`; hier steht nur der Satz. Ueberschrieben
// wird nichts: der Vermieter uebernimmt die Zahl selbst, oder nicht.

import type { Flaechenabweichung } from "@/app/anbindung";
import { datum } from "@/app/anbindung/format";

/** Hundertstel Quadratmeter als „72,50“. Nur Schreibweise, ohne zu teilen. */
export function flaecheText(hundertstel: number): string {
  const s = String(Math.abs(Math.trunc(hundertstel))).padStart(3, "0");
  return `${s.slice(0, -2)},${s.slice(-2)}`;
}

/** Der Satz zur abweichenden Flaeche. Platzhalter, Wortlaut Nico. */
export function flaechenabweichungSatz(a: Flaechenabweichung): string {
  return `Ihre Abrechnung ${datum(a.zeitraum_von)} – ${datum(a.zeitraum_bis)} nennt ${flaecheText(a.abrechnung_hundertstel)} m².`;
}

/**
 * Woher die Flaeche an der Einheit stammt, wenn sie aus einer eigenen
 * Abrechnung kommt (ADR 0356, Punkt 2): „aus Ihrer Abrechnung 01.08.2024 –
 * 31.07.2025“. Sonst null; von Hand oder aus dem Vertrag steht nichts dabei.
 * Eine Einzelbestaetigung gibt es nicht (ADR 0306). Platzhalter, Wortlaut Nico.
 */
export function flaechenherkunftText(e: {
  wohnflaeche_herkunft?: "hand" | "vertrag" | "abrechnung" | null;
  wohnflaeche_aus?: { zeitraum_von: string; zeitraum_bis: string } | null;
}): string | null {
  if (e.wohnflaeche_herkunft !== "abrechnung") return null;
  return e.wohnflaeche_aus
    ? `aus Ihrer Abrechnung ${datum(e.wohnflaeche_aus.zeitraum_von)} – ${datum(e.wohnflaeche_aus.zeitraum_bis)}`
    : "aus Ihrer Abrechnung";
}

/**
 * Der Vorschlag am Hindernis `keine_wohnflaeche`: Einheit, Flaeche und die
 * Abrechnung, aus der sie stammt. Die Zahl schickt der Server in
 * Hundertsteln; hier nur geschrieben. Platzhalter, Wortlaut Nico.
 */
export function flaechenvorschlagText(name: string, v: { hundertstel: number; zeitraum_von: string; zeitraum_bis: string }): string {
  return `${name}: ${flaecheText(v.hundertstel)} m², aus Ihrer Abrechnung ${datum(v.zeitraum_von)} – ${datum(v.zeitraum_bis)}`;
}

/**
 * Die Zeile je Einheit an der Frage `wohnflaeche_weicht_ab` in Schritt 1 der
 * Abrechnung (ADR 0385, #1163): beide Zahlen, die eingetragene mit ihrer
 * Herkunft, wenn sie nicht von Hand kommt. Die Zahlen schickt der Server in
 * Hundertsteln; hier nur geschrieben. Platzhalter, Wortlaut Nico.
 */
export function flaechenabweichungZeile(e: {
  eingetragen_hundertstel: number;
  wohnflaeche_herkunft: "hand" | "vertrag" | "abrechnung" | null;
  abrechnung_hundertstel: number;
  zeitraum_von: string;
  zeitraum_bis: string;
}): string {
  const herkunft = e.wohnflaeche_herkunft === "vertrag" ? " (aus dem Vertrag)"
    : e.wohnflaeche_herkunft === "abrechnung" ? " (aus einer Abrechnung)" : "";
  return `Eingetragen ${flaecheText(e.eingetragen_hundertstel)} m²${herkunft} · `
    + `Abrechnung ${datum(e.zeitraum_von)} – ${datum(e.zeitraum_bis)}: ${flaecheText(e.abrechnung_hundertstel)} m²`;
}
