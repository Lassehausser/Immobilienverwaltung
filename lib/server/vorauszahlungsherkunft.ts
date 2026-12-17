// Welche Anpassungen aus einer eigenen Abrechnung stammen, aus der Datenbank.
// Die Regel steht rein in lib/vorauszahlungsherkunft.ts. Issue #919, #1150.

import { abrechnungsjahr } from '../abfluss.ts';
import { stufenAusAbrechnungen, type Anpassungmitdokument } from '../vorauszahlungsherkunft.ts';
import type { Personenherkunft } from '../vertrag.ts';
import type { Angemeldet } from './supabase.ts';

/**
 * Je Stufe (`mietverhaeltnis|stichtag`), die ueber eine Anpassung aus einer
 * eigenen Abrechnung entstanden ist, diese Abrechnung mit ihrem Jahr
 * (ADR 0325). Faellt eine Abfrage aus, steht die Stufe ohne diese Herkunft da
 * (dann als Schreiben); daran haengt nichts, was angehalten werden muesste.
 */
export async function stufenAusEigenenAbrechnungen(
  angemeldet: Angemeldet,
  anpassungen: readonly Anpassungmitdokument[],
): Promise<Map<string, Personenherkunft>> {
  const belege = [...new Set(anpassungen.map((a) => a.beleg_id).filter((b): b is string => typeof b === 'string'))];
  if (belege.length === 0) return new Map();
  const [koepfe, gespeichert] = await Promise.all([
    angemeldet.client.from('beleg').select('id').in('id', belege).eq('geltende_art', 'eigene_abrechnung'),
    angemeldet.client.from('eigene_abrechnung').select('beleg_id, zeitraum_von, zeitraum_bis').in('beleg_id', belege),
  ]);
  if (koepfe.error || gespeichert.error) {
    console.error(`Herkunft der Vorauszahlung lesen: ${(koepfe.error ?? gespeichert.error)!.message}`);
    return new Map();
  }
  const jahr = new Map(gespeichert.data.map((a) => [String(a.beleg_id), abrechnungsjahr(a.zeitraum_von, a.zeitraum_bis)]));
  const abrechnungen = new Map(koepfe.data.map((k) => [String(k.id), jahr.get(String(k.id)) ?? null]));
  return stufenAusAbrechnungen(anpassungen, abrechnungen);
}
