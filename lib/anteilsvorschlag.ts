// Welche Miteigentumsanteile die eigenen Abrechnungen fuer Haus und Wohnung
// nennen. ADR 0300, Issue #735.
//
// Ein Vorschlag, kein Eintrag: an Haus und Wohnung steht er nur, wo der Anteil
// dort leer ist, und eingetragen wird er erst vom Vermieter. Welcher Anteil
// eingetragen ist, weiss diese Datei nicht; das entscheidet der Aufrufer
// (lib/server/stammdaten.ts).
//
// Rein: keine Datenbank, keine Uhr.

import type { Anteilsvorschlag } from './vertrag.ts';
import { waehleEinheit, type Einheitszeile } from './eigene-abrechnung-zusammenfassung.ts';

/** Eine gespeicherte eigene Abrechnung, soweit sie hier zaehlt. */
export type GeleseneAnteile = {
  objekt_id: string;
  einheit_id: string | null;
  beleg_id: string;
  zeitraum_von: string;
  zeitraum_bis: string;
  /** Wie die Spalte `numeric(12,4)` sie liefert: Zahl, Text oder leer. */
  miteigentumsanteile_gesamt: number | string | null;
  miteigentumsanteil_einheit: number | string | null;
};

function anteil(wert: number | string | null): number | null {
  if (wert === null) return null;
  const zahl = Number(wert);
  return Number.isFinite(zahl) && zahl > 0 ? zahl : null;
}

/** Die juengere zuerst: spaeteres Ende, dann spaeterer Beginn, dann der Beleg. */
function juenger(a: GeleseneAnteile, b: GeleseneAnteile): number {
  return b.zeitraum_bis.localeCompare(a.zeitraum_bis)
    || b.zeitraum_von.localeCompare(a.zeitraum_von)
    || a.beleg_id.localeCompare(b.beleg_id);
}

/**
 * Je Haus und je Wohnung der Anteil aus der juengsten Abrechnung, die einen
 * nennt. Aendern sich die Anteile, gilt die juengste Angabe; der Vorschlag
 * nennt seine Herkunft, damit der Vermieter sieht, woher er stammt.
 */
export function anteilsvorschlaege(zeilen: readonly GeleseneAnteile[]): {
  jeObjekt: Map<string, Anteilsvorschlag>;
  jeEinheit: Map<string, Anteilsvorschlag>;
} {
  const jeObjekt = new Map<string, Anteilsvorschlag>();
  const jeEinheit = new Map<string, Anteilsvorschlag>();
  for (const z of [...zeilen].sort(juenger)) {
    const herkunft = { beleg_id: z.beleg_id, zeitraum_von: z.zeitraum_von, zeitraum_bis: z.zeitraum_bis };
    const gesamt = anteil(z.miteigentumsanteile_gesamt);
    if (gesamt !== null && !jeObjekt.has(z.objekt_id)) jeObjekt.set(z.objekt_id, { anteil: gesamt, ...herkunft });
    const einheit = anteil(z.miteigentumsanteil_einheit);
    if (einheit !== null && z.einheit_id !== null && !jeEinheit.has(z.einheit_id)) {
      jeEinheit.set(z.einheit_id, { anteil: einheit, ...herkunft });
    }
  }
  return { jeObjekt, jeEinheit };
}

/**
 * Die Wohnung einer Abrechnung, die ohne Blick uebernommen wurde, aus der
 * Lage, die das Blatt nennt. Rein. Issue #784.
 *
 * Ohne Blick setzt der Server an der Abrechnung keine Wohnung (ADR 0206), und
 * ohne Wohnung gab es fuer die Wohnung keinen Vorschlag: im Lauf vom
 * 2026-10-06 stand "Ihre Miteigentumsanteile 207,00" auf dem Blatt, und am
 * Feld der Wohnung stand nichts. Hier wird die Wohnung nur fuer den Vorschlag
 * gesucht, nach derselben Regel wie fuer die Umlage (`waehleEinheit`), und
 * nirgends eingetragen. Eine gewaehlte Wohnung bleibt, wie sie ist.
 *
 * `gelesen` ist je `beleg_id` die Lage vom Blatt ("0. Dachgeschoss, rechts").
 */
export function mitWohnungDesBlattes(
  zeilen: readonly GeleseneAnteile[],
  einheiten: readonly (Einheitszeile & { objekt_id: string })[],
  gelesen: ReadonlyMap<string, string | null>,
): GeleseneAnteile[] {
  return zeilen.map((z) => {
    if (z.einheit_id !== null || anteil(z.miteigentumsanteil_einheit) === null) return z;
    const imHaus = einheiten.filter((e) => e.objekt_id === z.objekt_id);
    const wohnung = waehleEinheit(imHaus, null, gelesen.get(z.beleg_id) ?? null);
    return wohnung === null ? z : { ...z, einheit_id: wohnung.id };
  });
}
