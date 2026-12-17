// Die Klickspur annehmen und ablegen. ADR 0441, Issue #1428, Migration 0148.
//
// Die Seite haelt fest, was ein Konto im System tut, und schickt es alle paar
// Sekunden als Paket. Hier wird das Paket geprueft und mit dem Token des
// Nutzers in `klickspur` abgelegt, eine Zeile je Paket. Lesen kann das Konto
// seine Spur nicht; das geht nur mit dem Dienstschluessel.
//
// **Passwortfelder.** Was dort getippt wurde, darf nie in der Tabelle stehen
// (ADR 0441, Punkt 3). Die Datenbank kann ein Passwort nicht erkennen, die
// Seite soll es gar nicht erst schicken -- und dieser Server nimmt jedem
// Ereignis an einem Passwortfeld trotzdem ab, was ein Zeichen tragen koennte.
// Zwei Riegel, weil der erste in einem anderen Eigentumsbereich liegt.
//
// **Die Ladezeiten.** Was lib/server/messung.ts je Anfrage misst, kommt
// ausserhalb von `next dev` als Paket der Art `ladezeit` in dieselbe Tabelle
// (`legeLadezeitAb`). Unter `next dev` bleibt es bei der Zeile auf der Konsole
// und dem Archiv am Rechner.

import { KLICKSPUR_GRENZEN, klickereignisOhnePasswort, type Klickereignis, type Klickpaket } from '../vertrag.ts';
import type { Auswertung } from './messung.ts';
import { absage, fehler, type Angemeldet, type Datenbankclient } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';
import type { Json } from '../database.types.ts';

const KLICKSPUR_PFAD = '/api/klickspur';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GeprueftesPaket = {
  sitzung: string;
  folge: number;
  ereignisse: Klickereignis[];
  geraetBeginn: string | null;
  geraetEnde: string | null;
};

function istEreignis(e: unknown): e is Klickereignis {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
  const { t, art } = e as Record<string, unknown>;
  return typeof t === 'number' && Number.isFinite(t) && typeof art === 'string' && art.length > 0;
}

/**
 * Ein Ereignis an einem Passwortfeld ohne das, was ein Zeichen tragen koennte.
 * Erkannt am Typ oder an der Beschriftung des Felds (#1548), dieselbe Regel
 * wie im Browser.
 */
export function ohnePasswort(e: Klickereignis): Klickereignis {
  return klickereignisOhnePasswort(e);
}

function alsZeitpunkt(ms: number): string | null {
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Prueft ein Paket, wie es aus dem Rumpf kommt. Rein, ohne Datenbank.
 *
 * `bytes` ist die Laenge des Rumpfs, wie er ankam; fehlt sie, wird sie hier
 * aus dem Paket geschaetzt.
 */
export function pruefePaket(roh: unknown, bytes?: number): GeprueftesPaket | Fehler {
  const ungueltig = absage('rumpf_ungueltig', 'angaben_unvollstaendig', {});
  if (!roh || typeof roh !== 'object' || Array.isArray(roh)) return ungueltig;
  const { sitzung, folge, ereignisse } = roh as Partial<Record<keyof Klickpaket, unknown>>;
  if (typeof sitzung !== 'string' || !UUID.test(sitzung)) return ungueltig;
  if (typeof folge !== 'number' || !Number.isInteger(folge) || folge < 0) return ungueltig;
  if (!Array.isArray(ereignisse) || ereignisse.length === 0) return ungueltig;
  if (ereignisse.length > KLICKSPUR_GRENZEN.ereignisseJePaket) return ungueltig;
  if ((bytes ?? JSON.stringify(roh).length) > KLICKSPUR_GRENZEN.bytesJePaket) return ungueltig;
  if (!ereignisse.every(istEreignis)) return ungueltig;

  const bereinigt = ereignisse.map(ohnePasswort);
  const zeiten = bereinigt.map((e) => e.t);
  return {
    sitzung: sitzung.toLowerCase(),
    folge,
    ereignisse: bereinigt,
    geraetBeginn: alsZeitpunkt(Math.min(...zeiten)),
    geraetEnde: alsZeitpunkt(Math.max(...zeiten)),
  };
}

/** Prueft den Rumpf einer Anfrage, wie er als Text ankam. */
export function pruefeRumpf(text: string): GeprueftesPaket | Fehler {
  let roh: unknown = null;
  try { roh = JSON.parse(text); } catch { roh = null; }
  return pruefePaket(roh, new TextEncoder().encode(text).length);
}

/** Legt ein geprueftes Paket der Art `browser` ab. */
export async function legePaketAb(
  angemeldet: Angemeldet,
  paket: GeprueftesPaket,
): Promise<{ ok: true; angenommen: number } | Fehler> {
  const { error } = await angemeldet.client.from('klickspur').insert({
    benutzer_id: angemeldet.benutzerId,
    sitzung: paket.sitzung,
    folge: paket.folge,
    art: 'browser',
    ereignisse: paket.ereignisse as unknown as Json,
    geraet_beginn: paket.geraetBeginn,
    geraet_ende: paket.geraetEnde,
  });
  if (error) return fehler('serverfehler', `Klickspur ablegen: ${error.message}`);
  return { ok: true, angenommen: paket.ereignisse.length };
}

/** Die Sitzung, die der Browser mitschickt (Kopfzeile `x-klickspur-sitzung`). */
export function sitzungDer(anfrage: Request): string | null {
  const wert = anfrage.headers.get('x-klickspur-sitzung');
  return wert && UUID.test(wert) ? wert.toLowerCase() : null;
}

/**
 * Legt die Ladezeit einer Anfrage als Paket der Art `ladezeit` ab, ausserhalb
 * von `next dev`. Haelt nie etwas auf: scheitert es, geht es auf die Konsole.
 *
 * Ohne Kopfzeile der Sitzung bekommt die Messung eine eigene Kennung; sie
 * laesst sich dann nur ueber Konto und Zeit einer Sitzung zuordnen.
 *
 * Das Senden der Klickspur selbst wird nicht abgelegt: sonst zoege jedes
 * Paket eine zweite Zeile nach sich.
 */
export async function legeLadezeitAb(
  client: Datenbankclient,
  benutzerId: string,
  anfrage: Request,
  pfad: string,
  seite: string | null,
  a: Auswertung,
): Promise<void> {
  if (process.env.NODE_ENV === 'development' || pfad === KLICKSPUR_PFAD) return;
  const jetzt = Date.now();
  const ereignis: Klickereignis = {
    t: jetzt,
    art: 'ladezeit',
    methode: anfrage.method,
    pfad,
    seite,
    gesamt_ms: Math.round(a.gesamtMs),
    anmeldung_ms: Math.round(a.anmeldungMs),
    datenbank_ms: Math.round(a.datenbankMs),
    runden: a.runden,
    fahrten: a.fahrten,
    rest_ms: Math.round(a.restMs),
  };
  try {
    const { error } = await client.from('klickspur').insert({
      benutzer_id: benutzerId,
      sitzung: sitzungDer(anfrage) ?? crypto.randomUUID(),
      folge: 0,
      art: 'ladezeit',
      ereignisse: [ereignis] as unknown as Json,
      geraet_beginn: null,
      geraet_ende: null,
    });
    if (error) console.error(`Ladezeit ablegen: ${error.message}`);
  } catch (e) {
    console.error(`Ladezeit ablegen: ${e instanceof Error ? e.message : String(e)}`);
  }
}
