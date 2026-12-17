// Die gemerkten Abweichungen eines Schreibens vom bisherigen Betrag, gelesen
// fuer die Abrechnung und die Pruefung. ADR 0519, Issue #1718.
//
// Eine eigene Datei, damit lib/server/abrechnung.ts und lib/server/pruefung.ts
// sie lesen koennen, ohne lib/server/bisheriger-betrag.ts zu laden, das selbst
// aus abrechnung.ts liest.

import { bisherigeBetraegeImZeitraum, type BelegteStufe, type BisherigerBetrag } from '../bisheriger-betrag.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';

type Zeile = Record<string, unknown>;

const zahl = (w: unknown): number | null => (w === null || w === undefined ? null : Number(w));

/** Eine Zeile der Anpassung als gemerkte Abweichung, oder null, wenn keine gemerkt ist oder sie beantwortet ist. */
export function alsAbweichung(z: Zeile): BisherigerBetrag | null {
  const bk = zahl(z.vorauszahlung_betriebskosten_bisher_cent);
  const hk = zahl(z.vorauszahlung_heizkosten_bisher_cent);
  if (bk === null || hk === null) return null;
  if ((z.bisheriger_betrag_geklaert_am ?? null) !== null) return null;
  if (typeof z.schreiben_datum !== 'string' || (z.ausgang ?? 'gilt') !== 'gilt') return null;
  return {
    mietanpassung_id: String(z.id),
    mietverhaeltnis_id: String(z.mietverhaeltnis_id),
    beleg_id: (z.beleg_id as string | null | undefined) ?? null,
    schreiben_datum: z.schreiben_datum,
    gilt_ab: String(z.gilt_ab),
    laut_schreiben: {
      betriebskosten_cent: zahl(z.vorauszahlung_betriebskosten_alt_cent),
      heizkosten_cent: zahl(z.vorauszahlung_heizkosten_alt_cent),
    },
    laut_system: { betriebskosten_cent: bk, heizkosten_cent: hk },
  };
}

/**
 * Die gemerkten Abweichungen dieser Mietverhaeltnisse, die noch niemand
 * beantwortet hat. Gefiltert wird hier und nicht in der Abfrage: die
 * Nachbauten der Datenbank in den Tests kennen nicht jeden Filter.
 */
export async function ladeBisherigeBetraege(
  angemeldet: Angemeldet,
  mvIds: readonly string[],
): Promise<BisherigerBetrag[] | Fehler> {
  if (mvIds.length === 0) return [];
  const zeilen = await angemeldet.client.from('mietanpassung')
    .select('id, mietverhaeltnis_id, beleg_id, ausgang, gilt_ab, schreiben_datum, vorauszahlung_betriebskosten_alt_cent, vorauszahlung_heizkosten_alt_cent, vorauszahlung_betriebskosten_bisher_cent, vorauszahlung_heizkosten_bisher_cent, bisheriger_betrag_geklaert_am')
    .in('mietverhaeltnis_id', [...mvIds]).eq('ausgang', 'gilt')
    .order('mietverhaeltnis_id').order('gilt_ab').order('id');
  if (zeilen.error) return fehler('serverfehler', `Bisherige Beträge lesen: ${zeilen.error.message}`);
  return ((zeilen.data ?? []) as unknown as Zeile[]).map(alsAbweichung).filter((d): d is BisherigerBetrag => d !== null);
}

/**
 * Die Stufen ohne Frage (ADR 0519, Punkt 4) fuer die Anzeige der Pruefung,
 * damit dort dasselbe Soll steht wie in der Rechnung: der Betrag laut
 * Schreiben ab dem Monat des Schreibens, wo der Zeitraum erst am oder nach
 * seinem Datum beginnt. `vorauszahlungen` sind die gespeicherten Stufen.
 */
export async function belegteStufen(
  angemeldet: Angemeldet,
  mvs: readonly { id: string; beginn: string; ende: string | null }[],
  vorauszahlungen: readonly { mietverhaeltnis_id: string; gueltig_ab: string; betriebskosten_cent: number | null; heizkosten_cent: number | null }[],
  zeitraum: { von: string; bis: string },
): Promise<BelegteStufe[] | Fehler> {
  const bisherige = await ladeBisherigeBetraege(angemeldet, mvs.map((m) => m.id));
  if (!Array.isArray(bisherige)) return bisherige;
  return bisherigeBetraegeImZeitraum(bisherige, mvs, vorauszahlungen, zeitraum).stufen;
}
