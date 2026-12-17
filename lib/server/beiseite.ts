// Eine entfernte Belegdatei wird beiseitegelegt, nicht geloescht. ADR 0265.
//
// Bis zum 2026-10-02 verschwand mit einem entfernten Beleg auch seine Datei.
// Seine Zeilen haelt seither der Verlauf (Migration 0084); ohne die Datei
// liesse sich aber gerade der Beleg nicht noch einmal lesen und nachmessen,
// den der Vermieter weggenommen hat -- und das sind meist die schlecht
// gelesenen.
//
// Beiseite heisst: im Ordner des Kontos unter `entfernt/`, mit dem Namen der
// Datei. Damit gilt dieselbe Zugriffsregel wie fuer alles im Konto, und beim
// Zuruecksetzen kommt sie mit ins Archiv des Laufs (Migration 0083). Geloescht
// wird sie mit dem Konto. Was der Vermieter sieht, aendert sich nicht: die
// Liste der Belege fragt die Zeilen, nicht den Ordner.

import type { Datenbankclient } from './supabase.ts';

export const BEISEITE = 'entfernt';

/** Wohin eine Datei beiseitegelegt wird. Rein. */
export function beiseitePfad(benutzerId: string, pfad: string): string {
  return `${benutzerId}/${BEISEITE}/${pfad.slice(pfad.lastIndexOf('/') + 1)}`;
}

/** So viele Eintraege gibt die Liste des Speichers je Abfrage hoechstens her. */
export const SEITE = 1000;

/**
 * Alle Dateien direkt unter `ordner` im Eimer `belege`, als volle Pfade.
 *
 * Seitenweise zu je {@link SEITE}, bis eine Seite kuerzer ist: eine einzelne
 * Abfrage endet bei tausend, und was darueber lag, blieb beim Loeschen eines
 * Objekts verwaist im Ordner. Unterordner (ohne `id`) zaehlen fuer die Seite
 * mit, kommen aber nicht in die Liste.
 *
 * Scheitert eine Seite, endet die Suche dort mit dem, was bis dahin gefunden
 * war; der Fehler geht auf die Serverkonsole. Das ist dieselbe Haltung wie
 * vorher bei der einen Abfrage: das Loeschen haengt nicht an der Liste, und
 * was nicht gefunden wurde, bleibt liegen, wo es ist.
 */
export async function dateienImOrdner(client: Datenbankclient, ordner: string): Promise<string[]> {
  const pfade: string[] = [];
  for (let offset = 0; ; offset += SEITE) {
    const seite = await client.storage.from('belege').list(ordner, { limit: SEITE, offset });
    if (seite.error) {
      console.error(`Dateien lesen: ${ordner} ab ${offset} — ${seite.error.message}`);
      return pfade;
    }
    const eintraege = seite.data ?? [];
    for (const d of eintraege) if (d.id !== null) pfade.push(`${ordner}/${d.name}`);
    if (eintraege.length < SEITE) return pfade;
  }
}

/**
 * Legt Dateien des Eimers `belege` beiseite. Gibt zurueck, welche verschoben
 * wurden; was nicht zu verschieben war, bleibt, wo es ist, und geht auf die
 * Serverkonsole. Eine Datei zu viel ist besser als eine zu wenig.
 */
export async function legeBeiseite(
  client: Datenbankclient,
  benutzerId: string,
  pfade: readonly string[],
): Promise<string[]> {
  const verschoben: string[] = [];
  for (const pfad of pfade) {
    const weg = await client.storage.from('belege').move(pfad, beiseitePfad(benutzerId, pfad));
    if (weg.error) console.error(`Beiseitelegen: ${pfad} bleibt liegen — ${weg.error.message}`);
    else verschoben.push(pfad);
  }
  return verschoben;
}

/**
 * Holt beiseitegelegte Dateien an ihren alten Ort zurueck, wenn die Handlung
 * danach scheitert und die Zeilen noch auf sie zeigen.
 */
export async function holeZurueck(
  client: Datenbankclient,
  benutzerId: string,
  pfade: readonly string[],
): Promise<void> {
  for (const pfad of pfade) {
    const zurueck = await client.storage.from('belege').move(beiseitePfad(benutzerId, pfad), pfad);
    if (zurueck.error) console.error(`Zuruecklegen: ${pfad} liegt weiter unter ${BEISEITE}/ — ${zurueck.error.message}`);
  }
}
