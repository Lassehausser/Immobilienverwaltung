// Der Stapel ohne Station (ADR 0362, Punkt 3). Rein.
//
// Welche Blaetter ohne Station noch zusammengefuegt werden, steht an einer
// Stelle: das Zusammenfuegen nimmt genau sie, die Belegliste nennt genau ihre
// Dokumente "wird gelesen", und ob ein Dokument ohne Klick uebernommen werden
// darf, haengt daran, dass es nicht mehr darin steht. Urteilten diese drei
// verschieden, stuende ein Dokument fuer immer auf "wird gelesen" (Durchsicht
// vom 2026-10-14, Befund 2).

import { lesezustand, type Kurzlesung } from './lesezustand.ts';
import { traegtNutzerzustand, ZUSAMMENGEFUEGT, type Nutzerzustand } from './zusammenfuegen.ts';

/**
 * Wie weit der Stapel ohne Station zurueckgesucht wird, von den juengsten
 * her. Ohne Station liegt alles, was je ausserhalb des gefuehrten Uploads
 * hochgeladen wurde; was neu hochgeladen ist, steht immer in diesem Fenster.
 * Zusammenfuegen und Belegliste nehmen dasselbe.
 */
export const OHNE_STATION_ZURUECK = 1000;

/** Die juengsten `OHNE_STATION_ZURUECK` Zeilen, in der Reihenfolge des Hochladens. */
export function fensterOhneStation<Z extends { erstellt_am?: unknown }>(zeilen: readonly Z[]): Z[] {
  return [...zeilen]
    .sort((a, b) => String(a.erstellt_am ?? '').localeCompare(String(b.erstellt_am ?? '')))
    .slice(-OHNE_STATION_ZURUECK);
}

/** Was von einer Zeile `beleg` ohne Station fuer das Urteil reicht. */
export type Stapelzeile = Nutzerzustand & {
  id: string;
  teil_von: string | null;
  datei_pfad?: string | null;
  lesen_seit?: string | null;
  lesen_aufgegeben_am?: string | null;
  /** Statt des Entwurfs selbst genuegt, dass einer gespeichert wurde. */
  entwurf_geaendert_am?: string | null;
};

/**
 * Die Kennungen im Stapel ohne Station: Koepfe und ihre Folgeseiten.
 *
 * Ein Dokument steht darin, solange
 * - es nicht zusammengefuegt ist (sein Kopf traegt den Vermerk nicht),
 * - weder sein Kopf noch eine seiner Seiten etwas traegt, was der Vermieter
 *   getan oder die Software fuer ihn uebernommen hat (`traegtNutzerzustand`),
 * - sein Lesen nicht endgueltig gescheitert ist (aufgegeben) und
 * - es nicht als nicht in Frage kommend abgelehnt ist.
 *
 * Ein aufgegebenes oder abgelehntes Dokument bleibt fuer sich, ohne Vermerk,
 * und haelt nichts an. Sonst blieben solche Dokumente fuer immer im Stapel,
 * und ab der Hoechstzahl wuerde nichts mehr zusammengefuegt (Durchsicht vom
 * 2026-10-14, Befund 1). Gelingt ein spaeterer Versuch, steht es wieder darin.
 */
export function stapelOhneStation(
  zeilen: readonly Stapelzeile[],
  lesungenJeBlatt: ReadonlyMap<string, readonly Kurzlesung[]>,
  jetzt: number,
): Set<string> {
  const seitenJeKopf = new Map<string, Stapelzeile[]>();
  for (const z of zeilen) {
    if (z.teil_von === null) continue;
    seitenJeKopf.set(z.teil_von, [...(seitenJeKopf.get(z.teil_von) ?? []), z]);
  }
  const mitEntwurf = (z: Stapelzeile): Nutzerzustand => ({ ...z, entwurf: z.entwurf ?? z.entwurf_geaendert_am ?? null });

  const stapel = new Set<string>();
  for (const kopf of zeilen) {
    if (kopf.teil_von !== null || kopf.anschluss_grund === ZUSAMMENGEFUEGT) continue;
    // Eine Rechnung ohne Datei (ADR 0383) liegt in keiner Station und wird nie
    // gelesen: im Stapel hielte sie das Zusammenfuegen fuer immer an. Nur
    // ausdruecklich null; eine Abfrage ohne die Spalte meint keine.
    if (kopf.datei_pfad === null) continue;
    const seiten = seitenJeKopf.get(kopf.id) ?? [];
    if ([kopf, ...seiten].some((z) => traegtNutzerzustand(mitEntwurf(z)))) continue;
    const lesungen = [...(lesungenJeBlatt.get(kopf.id) ?? [])].sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am));
    if (lesungen.at(-1)?.herkunft === 'abgelehnt') continue;
    if (kopf.datei_pfad !== null && kopf.datei_pfad !== undefined
      && lesezustand(lesungen, kopf.lesen_seit ?? null, jetzt, kopf.lesen_aufgegeben_am ?? null).zustand === 'aufgegeben') continue;
    stapel.add(kopf.id);
    for (const s of seiten) stapel.add(s.id);
  }
  return stapel;
}
