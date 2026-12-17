// Ein Dokument ohne Wirkung beim Mietverhaeltnis ablegen. ADR 0480, Punkt 6,
// Issue #1609.
//
// Ein Mietantrag, eine Selbstauskunft, ein Schreiben an den Mieter: aus ihnen
// wird nichts uebernommen, aber der Vermieter will sie bei seinem Mieter
// wiederfinden. Das Dokument bekommt das Mietverhaeltnis und dessen Objekt.
// Null nimmt die Ablage zurueck; das Objekt bleibt dann, wie es ist.
//
// Nur fuer ein Dokument, dessen geltende Art nichts uebernimmt: kein Vertrag,
// keine Anpassung, keine eigene Abrechnung, nichts mit Kosten. Ein solches
// wird erst umeingeordnet (ADR 0234, „Nur ablegen“ auf der Vertragspruefung).

import { istDokumentart, VERZEICHNIS } from '../beleg/feldverzeichnis.ts';
import type { Dokumentabgelegt, Dokumentart, Fehler } from '../vertrag.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

/** Die Arten, aus denen etwas uebernommen wird, ohne dass sie Kosten tragen. */
const MIT_WIRKUNG: readonly Dokumentart[] = ['mietvertrag', 'mietanpassung', 'eigene_abrechnung'];

/** Ob ein Dokument dieser Art beim Mietverhaeltnis liegen darf. Rein. */
export function ohneWirkung(art: string | null): boolean {
  if (art === null || !istDokumentart(art)) return false;
  return VERZEICHNIS[art].kategorie !== 'traegt_kosten' && !MIT_WIRKUNG.includes(art);
}

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function legeBeimMietverhaeltnisAb(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: unknown,
): Promise<Dokumentabgelegt | Fehler> {
  const wert = rumpf && typeof rumpf === 'object' ? (rumpf as Record<string, unknown>).mietverhaeltnis_id : undefined;
  if (!(wert === null || (typeof wert === 'string' && KENNUNG.test(wert)))) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'mietverhaeltnis_id');
  }
  const { client } = angemeldet;

  const zeile = await client.from('beleg').select('id, teil_von, geltende_art').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const b = zeile.data as unknown as { teil_von: string | null; geltende_art: string | null };
  if (b.teil_von !== null) return absage('zustand_unmoeglich', 'angehaengte_seite', {});
  if (wert !== null && !ohneWirkung(b.geltende_art)) {
    return absage('zustand_unmoeglich', 'ablage_nur_ohne_wirkung', {}, 'mietverhaeltnis_id');
  }

  let objektId: string | null = null;
  if (wert !== null) {
    const mv = await client.from('mietverhaeltnis').select('id, einheit:einheit_id (objekt_id)').eq('id', wert).maybeSingle();
    if (mv.error) return fehler('serverfehler', `Mietverhältnis nachschlagen: ${mv.error.message}`);
    if (!mv.data) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis_id');
    const einheit = (mv.data as unknown as { einheit: { objekt_id: string } | { objekt_id: string }[] | null }).einheit;
    objektId = (Array.isArray(einheit) ? einheit[0]?.objekt_id : einheit?.objekt_id) ?? null;
  }

  const gesetzt = await client.from('beleg')
    .update(wert === null ? { mietverhaeltnis_id: null } : { mietverhaeltnis_id: wert, ...(objektId ? { objekt_id: objektId } : {}) })
    .eq('id', belegId)
    .select('id, mietverhaeltnis_id, objekt_id')
    .single();
  if (gesetzt.error) return fehler('serverfehler', `Ablage speichern: ${gesetzt.error.message}`);
  const g = gesetzt.data as unknown as { mietverhaeltnis_id: string | null; objekt_id: string | null };
  return { ok: true, beleg_id: belegId, mietverhaeltnis_id: g.mietverhaeltnis_id, objekt_id: g.objekt_id };
}
