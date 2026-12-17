// Was fuer das Abrechnungsjahr zaehlt, als Antwort auf das Hindernis
// `abrechnungsprinzip_offen` der Abrechnung. ADR 0353, Issue #1044.
//
// Ein eigener Weg und nicht das Speichern des ganzen Objekts, wie bei der
// Eigentuemergemeinschaft (ADR 0337): die Frage steht in der Abrechnung, und
// dort liegt das Objektformular nicht vor. Gesetzt wird genau diese eine
// Angabe. Zurueck auf „noch offen“ geht es hier nicht, das waere keine Antwort.

import type { Abrechnungsprinzip, Fehler } from '../vertrag.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler } from './supabase.ts';
import type { Angemeldet } from './supabase.ts';

export type AbrechnungsprinzipGesetzt = { ok: true; objekt_id: string; abrechnungsprinzip: Abrechnungsprinzip };

export async function setzeAbrechnungsprinzip(
  angemeldet: Angemeldet,
  objektId: string,
  eingabe: unknown,
): Promise<AbrechnungsprinzipGesetzt | Fehler> {
  const wert = eingabe && typeof eingabe === 'object'
    ? (eingabe as Record<string, unknown>).abrechnungsprinzip : undefined;
  if (wert !== 'abfluss' && wert !== 'leistung') {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'abrechnungsprinzip' }, 'abrechnungsprinzip');
  }
  const gesetzt = await angemeldet.client.from('objekt')
    .update({ abrechnungsprinzip: wert }).eq('id', objektId).select('id');
  if (gesetzt.error) return fehler('serverfehler', `Abrechnungsprinzip speichern: ${gesetzt.error.message}`);
  if (gesetzt.data.length === 0) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  await vermerke(angemeldet, 'objekt.abrechnungsprinzip_gesetzt', { art: 'objekt', id: objektId }, { abrechnungsprinzip: wert });
  return { ok: true, objekt_id: objektId, abrechnungsprinzip: wert };
}
