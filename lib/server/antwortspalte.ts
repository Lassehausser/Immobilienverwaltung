// Die Antworten am Dokument schreiben, ohne eine andere zu verlieren.
// ADR 0419, Issue #1318, Migration 0146.
//
// Alle Antworten eines Dokuments stehen in einer Spalte,
// `beleg.hinweis_antworten`: Rueckfragen (ADR 0297), Hinweise (ADR 0256),
// erledigte Briefe (ADR 0392), der Vermerk des Archivs (ADR 0391). Bis zum
// 2026-10-26 schrieb jeder Weg die ganze Spalte nach eigenem Lesen. Zwei
// Antworten kurz nacheinander lasen beide den Stand davor, und die spaetere
// schrieb die fruehere weg (Testlauf vom 2026-10-22, Wohnung 15).
//
// **Bedingt geschrieben.** Gelesen wird die Spalte mit ihrer Fassung
// (`hinweis_antworten_fassung`); geschrieben wird nur, wenn die Fassung noch
// dieselbe ist, und sie zaehlt dabei eins hoch. Hat ein anderer Weg
// dazwischen geschrieben, trifft das Schreiben keine Zeile; dann wird neu
// gelesen und dieselbe Aenderung auf den neuen Stand angewendet. Die zweite
// von zwei gleichzeitigen Antworten wartet so hinter der ersten, und beide
// stehen danach da. Ohne Datenbankfunktion (ADR 0005): die Bedingung steht im
// Filter des Schreibens.
//
// Jeder Weg, der die Spalte schreibt, geht hier durch. Ein Weg daneben zaehlte
// die Fassung nicht hoch, und eine Aenderung von ihm koennte wieder verloren
// gehen.

import { absage, fehler, type Angemeldet } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';

/**
 * Wie oft hoechstens neu gelesen wird, wenn ein anderer Weg dazwischen
 * geschrieben hat. Jede Runde ist ein Lesen und ein Schreiben; mehr als eine
 * Handvoll Antworten zugleich auf dasselbe Dokument gibt es nicht. Gesetzt,
 * nicht gemessen (ADR 0419).
 */
export const ANTWORT_VERSUCHE = 8;

/** Was eine Aenderung aus der Spalte macht: die neue Spalte und, wenn noetig, weitere Felder der Zeile. */
export type Antwortaenderung = { spalte: unknown; dazu?: Record<string, unknown> };

/** Was beim Schreiben herauskam. */
export type Antwortgeschrieben = {
  ok: true;
  /** Ob es das Dokument fuer den Angemeldeten gibt. Falsch: nichts gelesen, nichts geschrieben. */
  gefunden: boolean;
  /** Ob geschrieben wurde. Falsch, wenn die Aenderung nichts zu tun fand (`aendern` gab null). */
  geschrieben: boolean;
  /** Die Fassung danach; ohne Schreiben die gelesene. */
  fassung: number;
  /** Die Spalte danach; ohne Schreiben die gelesene. */
  spalte: unknown;
  /** Ob ein anderer Weg dazwischen geschrieben hat und neu gelesen wurde. */
  neu_gelesen: boolean;
};

/**
 * Schreibt die Spalte der Antworten von `kopfId` bedingt. `aendern` bekommt die
 * Spalte, wie sie gerade steht, und gibt die neue zurueck, oder null, wenn es
 * nichts zu tun gibt. Es wird bei jedem neuen Lesen wieder gerufen und muss
 * deshalb rein sein: kein Schreiben, keine Zeit, die sich zwischen zwei Rufen
 * aendern darf.
 */
export async function schreibeAntworten(
  angemeldet: Angemeldet,
  kopfId: string,
  aendern: (spalte: unknown) => Antwortaenderung | null,
): Promise<Antwortgeschrieben | Fehler> {
  const { client } = angemeldet;
  let neuGelesen = false;
  for (let versuch = 1; versuch <= ANTWORT_VERSUCHE; versuch++) {
    const zeile = await client.from('beleg')
      .select('hinweis_antworten, hinweis_antworten_fassung').eq('id', kopfId).maybeSingle();
    if (zeile.error) return fehler('serverfehler', `Antworten lesen: ${zeile.error.message}`);
    if (!zeile.data) return { ok: true, gefunden: false, geschrieben: false, fassung: 0, spalte: null, neu_gelesen: neuGelesen };
    const d = zeile.data as { hinweis_antworten?: unknown; hinweis_antworten_fassung?: number | string | null };
    const spalte = d.hinweis_antworten ?? {};
    const fassung = Number(d.hinweis_antworten_fassung ?? 0);

    const r = aendern(spalte);
    if (r === null) return { ok: true, gefunden: true, geschrieben: false, fassung, spalte, neu_gelesen: neuGelesen };

    const gesetzt = await client.from('beleg')
      .update({ ...r.dazu, hinweis_antworten: r.spalte as never, hinweis_antworten_fassung: fassung + 1 })
      .eq('id', kopfId).eq('hinweis_antworten_fassung', fassung)
      .select('id');
    if (gesetzt.error) return fehler('serverfehler', `Antworten speichern: ${gesetzt.error.message}`);
    if ((gesetzt.data ?? []).length > 0) {
      return { ok: true, gefunden: true, geschrieben: true, fassung: fassung + 1, spalte: r.spalte, neu_gelesen: neuGelesen };
    }
    // Keine Zeile getroffen: ein anderer Weg hat dazwischen geschrieben, oder
    // das Dokument ist eben verschwunden. Das naechste Lesen sagt, welches.
    neuGelesen = true;
  }
  // Wortlaut offen (Meldungsdurchsicht): der Satz ist der des Katalogs fuer
  // einen Stand, der sich waehrenddessen geaendert hat.
  return absage('zustand_unmoeglich', 'stand_geaendert', { gegenstand: 'dokument' });
}
