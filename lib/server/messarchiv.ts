// Legt jede Zeile der Ladezeitmessung zusaetzlich in einer Datei ab.
//
// Anlass vom 2026-10-21: `next dev` beginnt sein Protokoll bei jedem Start
// neu, also blieb von der Messung (`lib/server/messung.ts`) immer nur die
// letzte Sitzung. Fuer einen Zielwert will Lasse mehr als eine.
//
// Je Start des Servers entsteht eine Datei, alle Arbeitsbaeume eines Rechners
// schreiben in denselben Ordner im Benutzerverzeichnis, nicht ins Repository.
// In der Datei steht nur, was auch auf der Konsole steht: Pfade ohne
// Kennungen und Zeiten. `scripts/ladezeiten.mjs` zaehlt alle zusammen.

import { appendFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

/** Wohin die Sitzungen gehen; `LADEZEIT_ORDNER` schlaegt die Vorgabe. */
export function archivordner(): string {
  return process.env.LADEZEIT_ORDNER || join(homedir(), '.hausverwaltung', 'ladezeiten');
}

/** "2026-10-21T09-30-05" — eine Zeit, die als Dateiname taugt und richtig sortiert. */
function stempel(zeit: Date): string {
  return zeit.toISOString().slice(0, 19).replace(/:/g, '-');
}

/**
 * Der Dateiname der laufenden Sitzung.
 *
 * Er haengt an `globalThis` und nicht am Modul: `next dev` laedt Dateien unter
 * `lib/server/` nach jeder Aenderung neu, und sonst zerfiele eine Sitzung in
 * so viele Dateien, wie gespeichert wurde.
 */
function sitzungsdatei(): string {
  const ablage = globalThis as typeof globalThis & { __ladezeitSitzung?: string };
  ablage.__ladezeitSitzung ??= `${stempel(new Date())}-${process.pid}.jsonl`;
  return ablage.__ladezeitSitzung;
}

/** Eine Zeile der Datei: wann, aus welchem Arbeitsbaum, und die Messzeile selbst. */
export function archivzeile(zeile: string, jetzt: Date, ordner: string): string {
  return `${JSON.stringify({ zeit: jetzt.toISOString(), ordner, zeile })}\n`;
}

/** Haengt die Zeile an die Datei der Sitzung. Scheitert das, bleibt es still. */
export async function archiviere(zeile: string, jetzt: Date = new Date()): Promise<void> {
  try {
    const ordner = archivordner();
    await mkdir(ordner, { recursive: true });
    await appendFile(join(ordner, sitzungsdatei()), archivzeile(zeile, jetzt, basename(process.cwd())));
  } catch {
    // Die Messung darf nie eine Antwort kosten, das Ablegen erst recht nicht.
  }
}
