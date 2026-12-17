// Ein Entfernen festhalten, damit es sich zurueckholen laesst. ADR 0330.
//
// Zwei Schreibzugriffe je Entfernen: einer davor, der das Fenster oeffnet,
// einer danach, der es schliesst. Die Uhr ist die der Datenbank (Migration
// 0107), dieselbe wie die des Verlaufs; die des Servers liefe daneben.

import type { Fehler, Wiederherstellbar } from '../vertrag.ts';
import { fehler, type Angemeldet } from './supabase.ts';

/** Wie lange sich ein Entfernen zurueckholen laesst. ADR 0330, Punkt 1. */
export const FRIST_MS = 15 * 60 * 1000;

/** Ein offenes Fenster: seine Kennung ist die zum Zurueckholen. */
export type OffeneEntfernung = { id: string };

/**
 * Oeffnet das Fenster. Aufzurufen, wenn alles Pruefen vorbei ist und bevor
 * das erste geschrieben wird. `kopf` ist der Kopf des Dokuments, aus dem
 * entfernt wird, oder null fuer eine Datei, an der nichts haengt.
 */
export async function beginneEntfernung(
  angemeldet: Pick<Angemeldet, 'client' | 'benutzerId'>,
  kopf: string | null,
): Promise<OffeneEntfernung | Fehler> {
  const angelegt = await angemeldet.client.from('entfernung')
    .insert({ benutzer_id: angemeldet.benutzerId, kopf })
    .select('id').single();
  if (angelegt.error) return fehler('serverfehler', `Entfernen festhalten: ${angelegt.error.message}`);
  return { id: angelegt.data.id };
}

/**
 * Schliesst das Fenster und nennt, was geschehen ist. Auch nach einem
 * Abbruch: was bis dahin entfernt war, laesst sich zurueckholen.
 *
 * Scheitert das Schliessen, ist entfernt, aber nicht zurueckzuholen. Die
 * Antwort sagt das mit `null`, und das Entfernen gilt trotzdem: der Vermieter
 * wollte es, und es ist geschehen.
 */
export async function schliesseEntfernung(
  angemeldet: Pick<Angemeldet, 'client'>,
  offen: OffeneEntfernung,
  was: { entfernt: readonly string[]; geloest: readonly string[]; abgespalten: readonly string[] },
): Promise<Wiederherstellbar | null> {
  const geschlossen = await angemeldet.client.from('entfernung')
    .update({
      entfernt: was.entfernt.length ? [...was.entfernt] : null,
      geloest: was.geloest.length ? [...was.geloest] : null,
      abgespalten: was.abgespalten.length ? [...was.abgespalten] : null,
    })
    .eq('id', offen.id)
    .select('fertig_am').single();
  if (geschlossen.error || !geschlossen.data.fertig_am) {
    console.error(`Entfernen nicht geschlossen: ${offen.id} — ${geschlossen.error?.message ?? 'ohne Ende'}`);
    return null;
  }
  if (was.entfernt.length === 0) return null;
  return {
    kennung: offen.id,
    bis: new Date(new Date(geschlossen.data.fertig_am).getTime() + FRIST_MS).toISOString(),
  };
}
