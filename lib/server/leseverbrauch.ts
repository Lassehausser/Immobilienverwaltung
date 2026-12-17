// Was ein Konto lesen laesst, gezaehlt. ADR 0397, Issue #1175 Punkt 3.
//
// Jeder Aufruf beim Lesedienst kostet, und gezaehlt wird je Konto und Tag in
// `leseverbrauch` (Migration 0138). Schreiben kann die Tabelle nur die
// Datenbankfunktion; hier wird sie aufgerufen, mit dem Token des Nutzers und
// ohne Dienstschluessel (ADR 0045).
//
// **Gezaehlt wird, sobald die Aufrufe bezahlt sind**, nicht in
// lib/server/modell.ts selbst: dort gibt es keinen Client, nur den Rueckruf
// `beiAufruf`. Die Stellen sind die, an denen eine Lesung mit dem Modell
// fertig ist, vor jedem Rueckweg: in lib/server/belege.ts nach dem Lesen eines
// Blattes (beide Wege), in lib/server/zusammenfuegen.ts die Frage des
// Zusammenfuegens und das Nachlesen (`liesNeu`). Jeder Aufruf zaehlt einmal.
//
// **Keine Sperre.** Lasse, 2026-10-18 (Entscheidung 15): jetzt nur zaehlen.
// Ueberschreitet ein Konto im Monat die Schwelle unten, steht es einmal im
// Protokoll, und das ist alles. Das Zaehlen haelt nie etwas auf: scheitert es,
// geht es auf die Konsole, und die Lesung laeuft weiter wie vorher.

import type { Aufruf } from './modell.ts';
import { vermerke } from './protokoll.ts';
import type { Angemeldet } from './supabase.ts';

/**
 * Ab wie vielen Seiten im Monat ein Konto im Protokoll erscheint.
 *
 * Eine Beobachtung, keine Grenze. Die Hoehe ist geschaetzt, nicht gemessen:
 * eine Einrichtung mit allen Mietvertraegen und drei Jahren Belegen eines
 * Hauses mit einem Dutzend Wohnungen liegt bei einigen hundert Seiten, auch
 * mit Wiederholungen. 2000 Seiten im Monat sind damit ein mehrfacher Bestand
 * und das Signal, dass ein Konto mehr liest, als ein Kleinvermieter hat --
 * oder dass etwas im Kreis liest. Beim Lesedienst kostet das einige Euro, und
 * dort hoert es noch nicht auf. Die Grenze, die spaeter greift, wird an den
 * gezaehlten Monaten abgeleitet, nicht an dieser Zahl.
 */
export const SCHWELLE_SEITEN_JE_MONAT = 2_000;

/**
 * Ab wie vielen Aufrufen im Monat, aus demselben Grund. Je Blatt fallen rund
 * zwei bis drei an (Einordnung, Art, Fragebogen; dazu das Zusammenfuegen je
 * Stapel), und die Aufrufe des Textmodells tragen keine Seiten. Daher hier
 * das Zweieinhalbfache der Seiten.
 */
export const SCHWELLE_AUFRUFE_JE_MONAT = 5_000;

/**
 * Wie lange das Zaehlen die Lesung hoechstens aufhaelt. Danach laeuft die
 * Lesung weiter, und das Zaehlen endet im Hintergrund oder gar nicht.
 */
export const ZAEHLEN_HOECHSTENS_MS = 3_000;

/** Was die Datenbank nach dem Zaehlen ueber den Monat sagt. */
export type Monatsverbrauch = { monat: string; aufrufe: number; seiten: number };

/** Was eine Reihe von Aufrufen verbraucht hat. Seiten nur, wo der Dienst sie nennt. Rein. */
export function verbrauchDer(aufrufe: readonly Pick<Aufruf, 'seiten'>[]): { aufrufe: number; seiten: number } {
  return {
    aufrufe: aufrufe.length,
    seiten: aufrufe.reduce((summe, a) => summe + (typeof a.seiten === 'number' && a.seiten > 0 ? Math.round(a.seiten) : 0), 0),
  };
}

/**
 * Welche Schwellen dieser Zaehlschritt ueberschritten hat: die, die vorher
 * noch nicht erreicht war und jetzt erreicht ist. So erscheint ein Konto je
 * Monat und Schwelle einmal im Protokoll und nicht bei jedem weiteren Aufruf.
 * Rein.
 */
export function ueberschritten(
  danach: Monatsverbrauch,
  dazu: { aufrufe: number; seiten: number },
): ('seiten' | 'aufrufe')[] {
  const raus: ('seiten' | 'aufrufe')[] = [];
  if (danach.seiten >= SCHWELLE_SEITEN_JE_MONAT && danach.seiten - dazu.seiten < SCHWELLE_SEITEN_JE_MONAT) raus.push('seiten');
  if (danach.aufrufe >= SCHWELLE_AUFRUFE_JE_MONAT && danach.aufrufe - dazu.aufrufe < SCHWELLE_AUFRUFE_JE_MONAT) raus.push('aufrufe');
  return raus;
}

/** Liest die Antwort der Datenbank. Null, wenn sie nicht die erwartete Form hat. Rein. */
export function alsMonatsverbrauch(daten: unknown): Monatsverbrauch | null {
  const d = daten as { monat?: unknown; aufrufe?: unknown; seiten?: unknown } | null;
  if (!d || typeof d.monat !== 'string') return null;
  const aufrufe = Number(d.aufrufe);
  const seiten = Number(d.seiten);
  if (!Number.isFinite(aufrufe) || !Number.isFinite(seiten)) return null;
  return { monat: d.monat, aufrufe, seiten };
}

/**
 * Zaehlt die Aufrufe einer Lesung fuer das angemeldete Konto. Schlaegt nie
 * fehl und gibt nichts zurueck, woran sich der Aufrufer anders verhalten
 * koennte -- dasselbe wie `vermerke()` (ADR 0068).
 */
export async function zaehleLesen(
  angemeldet: Pick<Angemeldet, 'client' | 'benutzerId'>,
  aufrufe: readonly Pick<Aufruf, 'seiten'>[],
  hoechstensMs = ZAEHLEN_HOECHSTENS_MS,
): Promise<void> {
  if (aufrufe.length === 0) return;
  let uhr: ReturnType<typeof setTimeout> | undefined;
  const abgelaufen = new Promise<void>((fertig) => {
    uhr = setTimeout(() => {
      console.error('Leseverbrauch: Zählen nach der Zeitgrenze nicht abgewartet.');
      fertig();
    }, hoechstensMs);
  });
  try {
    await Promise.race([zaehle(angemeldet, aufrufe), abgelaufen]);
  } finally {
    clearTimeout(uhr);
  }
}

async function zaehle(
  angemeldet: Pick<Angemeldet, 'client' | 'benutzerId'>,
  aufrufe: readonly Pick<Aufruf, 'seiten'>[],
): Promise<void> {
  const dazu = verbrauchDer(aufrufe);
  try {
    const { data, error } = await angemeldet.client.rpc('zaehle_lesen', dazu);
    if (error) {
      console.error(`Leseverbrauch nicht gezählt — ${error.message}`);
      return;
    }
    const danach = alsMonatsverbrauch(data);
    if (danach === null) return;
    for (const was of ueberschritten(danach, dazu)) {
      await vermerke(angemeldet, 'lesen.schwelle_erreicht', undefined, {
        monat: danach.monat,
        was,
        schwelle: was === 'seiten' ? SCHWELLE_SEITEN_JE_MONAT : SCHWELLE_AUFRUFE_JE_MONAT,
        seiten: danach.seiten,
        aufrufe: danach.aufrufe,
      });
    }
  } catch (f) {
    console.error(`Leseverbrauch nicht gezählt — ${f instanceof Error ? f.message : String(f)}`);
  }
}
