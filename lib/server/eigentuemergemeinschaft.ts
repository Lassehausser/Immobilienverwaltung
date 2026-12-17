// Ob ein Haus zu einer Eigentuemergemeinschaft gehoert, als Antwort auf den
// Hinweis `eigentuemergemeinschaft_offen` der Abrechnung. ADR 0337, Issue #914.
//
// Ein eigener Weg und nicht das Speichern des ganzen Objekts: die Frage steht
// in der Abrechnung, und dort liegt das Objektformular nicht vor. Gesetzt wird
// genau diese eine Angabe; ja oder nein. Zurueck auf „noch offen“ geht es hier
// nicht, das waere keine Antwort.
//
// **Die Antwort ist die des Vermieters** (ADR 0369, Punkt 6, Migration 0128).
// Mit ihr wird festgehalten, wann er sie gegeben hat
// (`eigentuemergemeinschaft_beantwortet_am`), und nichts setzt sie still
// zurueck: die Abrechnung fragt nur, solange keine Antwort festgehalten ist,
// und das Objektformular aendert sie nur, wenn es sie wirklich aendert
// (`eigentuemergemeinschaftBeimSpeichern`). Bis zum 2026-10-15 liess sich
// ein bewusstes Nein von der Vorgabe nicht unterscheiden, und Migration 0109
// hat jedes Nein zurueckgesetzt.

import type { Fehler } from '../vertrag.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler } from './supabase.ts';
import type { Angemeldet } from './supabase.ts';

export type EigentuemergemeinschaftGesetzt = { ok: true; objekt_id: string; ist_weg: boolean };

export async function setzeEigentuemergemeinschaft(
  angemeldet: Angemeldet,
  objektId: string,
  eingabe: unknown,
): Promise<EigentuemergemeinschaftGesetzt | Fehler> {
  const wert = eingabe && typeof eingabe === 'object' ? (eingabe as Record<string, unknown>).ist_weg : undefined;
  if (typeof wert !== 'boolean') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'ist_weg');
  }
  const gesetzt = await angemeldet.client.from('objekt')
    .update({ ist_weg: wert, eigentuemergemeinschaft_beantwortet_am: new Date().toISOString() })
    .eq('id', objektId).select('id');
  if (gesetzt.error) return fehler('serverfehler', `Eigentümergemeinschaft speichern: ${gesetzt.error.message}`);
  if (gesetzt.data.length === 0) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  await vermerke(angemeldet, 'objekt.eigentuemergemeinschaft_gesetzt', { art: 'objekt', id: objektId }, { ist_weg: wert });
  return { ok: true, objekt_id: objektId, ist_weg: wert };
}

/** Was am Haus zur Eigentuemergemeinschaft steht. */
export type Wegstand = { ist_weg: boolean | null; eigentuemergemeinschaft_beantwortet_am: string | null };

/**
 * Was das Speichern des Objektformulars an der Eigentuemergemeinschaft
 * schreibt. Rein. ADR 0369, Punkt 6.
 *
 * `bisher` ist null beim Anlegen. Die Regeln:
 *
 * - Fehlt die Angabe (`undefined`), wird nichts geschrieben; ein neues Haus
 *   ist dann „noch offen“ (ADR 0337, Punkt 1).
 * - Beim Anlegen ist ja oder nein eine Antwort, mit Zeitpunkt; null ist
 *   „noch offen“.
 * - Beim Aendern schreibt nur eine wirkliche Aenderung, und dann mit
 *   Zeitpunkt. Dieselbe Angabe wie bisher laesst Antwort und Zeitpunkt
 *   stehen.
 * - **Null setzt keine gegebene Antwort zurueck.** Das Formular kennt nur
 *   das Kaestchen und schickt null, wenn es nicht angehakt ist
 *   (components/objektformular.tsx). Steht nein, ist das dieselbe Angabe, und
 *   es bleibt nein. Steht ja, wurde das Kaestchen abgewaehlt: das ist eine
 *   Antwort, und sie heisst nein. Steht nichts, bleibt es offen.
 */
export function eigentuemergemeinschaftBeimSpeichern(
  geschickt: boolean | null | undefined,
  bisher: Wegstand | null,
  jetzt: string,
): Partial<Wegstand> {
  if (geschickt === undefined) return {};
  if (bisher === null) {
    return geschickt === null
      ? { ist_weg: null }
      : { ist_weg: geschickt, eigentuemergemeinschaft_beantwortet_am: jetzt };
  }
  const vorher = bisher.ist_weg ?? null;
  if (geschickt === vorher) return {};
  if (geschickt === null) {
    return vorher === true ? { ist_weg: false, eigentuemergemeinschaft_beantwortet_am: jetzt } : {};
  }
  return { ist_weg: geschickt, eigentuemergemeinschaft_beantwortet_am: jetzt };
}

/**
 * Ob die Abrechnung nach der Eigentuemergemeinschaft fragt: nur, solange der
 * Vermieter nicht geantwortet hat. Rein. ADR 0369, Punkt 6.
 */
export function fragtNachEigentuemergemeinschaft(stand: {
  ist_weg?: boolean | null; eigentuemergemeinschaft_beantwortet_am?: string | null;
}): boolean {
  // Streng null und nicht `?? null`: eine Zeile, die die Spalte gar nicht
  // traegt, fragt nicht, wie vor ADR 0369.
  return stand.ist_weg === null && (stand.eigentuemergemeinschaft_beantwortet_am ?? null) === null;
}
