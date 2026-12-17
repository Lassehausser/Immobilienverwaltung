// Wer in einem Mietverhaeltnis wohnt, und wie die Zeile dazu heisst.
//
// **Warum es diese Datei gibt.** Bis zum 2026-09-20 stand dieselbe Abfrage
// dreimal fast wortgleich im Baum: in `stammdaten.ts`, in `einnahmen.ts` und in
// `pruefung.ts`. Drei Fassungen sind nicht nur Mehrarbeit, sie waren schon
// auseinandergelaufen -- eine gab einen Datenbankfehler weiter, zwei
// verschluckten ihn und lieferten danach eine leere Namensliste. Auf dem
// Bildschirm ist das von "es gibt keinen Mieter" nicht zu unterscheiden, und
// genau so sieht auch eine fehlende Zugriffsregel aus. Wer die vierte Kopie
// angelegt haette, um den Namen auf die Freigabekarte zu bringen, haette den
// Fehler ein drittes Mal eingebaut. → ADR 0142, Issues #95, #97, #102, #163
//
// **Diese Fassung verschluckt nichts.** Geht die Abfrage schief, kommt eine
// Absage heraus und keine leere Karte. Unterschieden wird am Typ:
//
//     const mieter = await mieterJeMietverhaeltnis(angemeldet, ids);
//     if (!(mieter instanceof Map)) return mieter;

import { absage, fehler, type Angemeldet } from './supabase.ts';
import type { AnschriftNachAuszug, Fehler, Mieter, Mieterrolle, Mieterzeile } from '../vertrag.ts';

type Zeile = Record<string, unknown>;

/** Die Mieter je Mietverhaeltnis, Hauptmieter zuerst. */
export type MieterJeMietverhaeltnis = Map<string, Mieterzeile[]>;

/** Ein leerer Text wird zu null -- die Spalten sind nullable, nicht leer. */
function text(wert: unknown): string | null {
  if (wert === null || wert === undefined) return null;
  const gekuerzt = String(wert).trim();
  return gekuerzt === '' ? null : gekuerzt;
}

function alsMieter(zeile: Zeile): Mieter {
  return {
    vorname: String(zeile.vorname ?? ''),
    nachname: String(zeile.nachname ?? ''),
    iban: text(zeile.iban),
    email: text(zeile.email),
    telefon: text(zeile.telefon),
  };
}

/**
 * Die Mieter der genannten Mietverhaeltnisse.
 *
 * `mvIds` leer heisst **keine**, nicht alle: eine leere Liste kommt vor, wenn
 * ein Haus noch keine Mietverhaeltnisse hat, und `alle()` daraus zu machen
 * waere ein stiller Sprung von null auf den ganzen Bestand. Wer wirklich alle
 * will, nimmt `alleMieter`.
 *
 * Die Reihenfolge innerhalb eines Mietverhaeltnisses ist fest: erst die Rolle
 * `hauptmieter`, dann `mitmieter`, innerhalb einer Rolle nach Nachname und
 * Vorname. Ohne feste Reihenfolge wechselte der Name auf der Freigabekarte
 * zwischen zwei Aufrufen, und niemand wuesste, warum.
 */
export async function mieterJeMietverhaeltnis(
  angemeldet: Angemeldet,
  mvIds: string[],
): Promise<MieterJeMietverhaeltnis | Fehler> {
  if (mvIds.length === 0) return new Map();
  return lies(angemeldet, mvIds);
}

/** Dasselbe fuer den ganzen Bestand des Angemeldeten. Die Regel filtert. */
export async function alleMieter(
  angemeldet: Angemeldet,
): Promise<MieterJeMietverhaeltnis | Fehler> {
  return lies(angemeldet, null);
}

async function lies(
  angemeldet: Angemeldet,
  mvIds: string[] | null,
): Promise<MieterJeMietverhaeltnis | Fehler> {
  const { client } = angemeldet;

  const grund = client.from('mietverhaeltnis_mieter').select('mietverhaeltnis_id, mieter_id, rolle');
  const verknuepft = await (mvIds === null ? grund : grund.in('mietverhaeltnis_id', mvIds));
  if (verknuepft.error) {
    return fehler('serverfehler', `Mieterzuordnung lesen: ${verknuepft.error.message}`);
  }

  const rollen = (verknuepft.data ?? []) as Zeile[];
  if (rollen.length === 0) return new Map();

  const mieterIds = [...new Set(rollen.map((v) => String(v.mieter_id)))];
  const personen = await client.from('mieter')
    .select('id, vorname, nachname, iban, email, telefon').in('id', mieterIds);
  if (personen.error) return fehler('serverfehler', `Mieter lesen: ${personen.error.message}`);

  const nachId = new Map(
    ((personen.data ?? []) as Zeile[]).map((m) => [String(m.id), alsMieter(m)]),
  );

  const je: MieterJeMietverhaeltnis = new Map();
  for (const v of rollen) {
    const person = nachId.get(String(v.mieter_id));
    // Eine Zuordnung ohne Person ist kein Fehler dieser Abfrage: die
    // Zugriffsregel kann die Personenzeile ausblenden, waehrend die Zuordnung
    // sichtbar bleibt. Dann ist es richtig, sie wegzulassen.
    if (!person) continue;
    const rolle = (v.rolle === 'mitmieter' ? 'mitmieter' : 'hauptmieter') satisfies Mieterrolle;
    const mvId = String(v.mietverhaeltnis_id);
    je.set(mvId, [...(je.get(mvId) ?? []), { ...person, rolle }]);
  }

  for (const zeilen of je.values()) {
    zeilen.sort((a, b) =>
      (a.rolle === b.rolle ? 0 : a.rolle === 'hauptmieter' ? -1 : 1)
      || a.nachname.localeCompare(b.nachname, 'de')
      || a.vorname.localeCompare(b.vorname, 'de'));
  }
  return je;
}

/**
 * Der erste Hauptmieter, oder der erste ueberhaupt. Fuer `hauptmieter`.
 *
 * Die Form ist **immer dieselbe**, auch wenn niemand da ist: fuenf Felder, die
 * drei Kontaktfelder dann null. Ein Ergebnis, dem je nach Fall Felder fehlen,
 * zwingt jeden Aufrufer zu einer zweiten Fallunterscheidung.
 *
 * Die Rolle bleibt draussen -- `Mieter` kennt keine, und sie ginge sonst ueber
 * den Vertrag hinaus.
 */
export function ersterHauptmieter(zeilen: readonly Mieterzeile[] | undefined): Mieter {
  const gewaehlt = zeilen?.find((m) => m.rolle === 'hauptmieter') ?? zeilen?.[0];
  return {
    vorname: gewaehlt?.vorname ?? '',
    nachname: gewaehlt?.nachname ?? '',
    iban: gewaehlt?.iban ?? null,
    email: gewaehlt?.email ?? null,
    telefon: gewaehlt?.telefon ?? null,
  };
}

/** "Anna Schmidt", bei mehreren "Anna Schmidt und Bernd Schmidt". */
export function namen(zeilen: readonly Mieterzeile[] | undefined): string {
  const geschrieben = (zeilen ?? [])
    .map((m) => `${m.vorname} ${m.nachname}`.trim())
    .filter(Boolean);
  if (geschrieben.length === 0) return '';
  if (geschrieben.length === 1) return geschrieben[0];
  return `${geschrieben.slice(0, -1).join(', ')} und ${geschrieben[geschrieben.length - 1]}`;
}

/**
 * Was der Vermieter liest, wenn er die Zeile sieht.
 *
 * Mieter und Wohnung, **nie eine Kennung**. Steht keins von beidem da, ein
 * Wort statt einer leeren Zelle -- eine leere Beschriftung sieht auf dem
 * Bildschirm wie ein Fehler aus und ist keiner.
 *
 * Erst die Namen, dann die Lage, seit dem 2026-11-05 (Nico: „schreib erst
 * den Namen der Mieter und dann wo die Einheit liegt“). Bis dahin
 * „EG links · Anna Schmidt“.
 */
export function beschriftung(wohnung: string, zeilen: readonly Mieterzeile[] | undefined): string {
  return [namen(zeilen), wohnung.trim()].filter(Boolean).join(' · ') || 'Mietverhältnis';
}

/**
 * Setzt die Anschrift nach Auszug fuer alle Mieter eines Mietverhaeltnisses,
 * oder entfernt sie mit `null`. ADR 0246.
 *
 * Gebraucht wird sie erst, wenn der Vermieter den Auszug erklaert hat und das
 * Dokument an die Mieter erzeugt werden soll (`empfaenger` in
 * `lib/ausgang/angaben.ts`). Gespeichert wird sie an den Mietern, wo sie seit
 * Migration 0001 eine Spalte hat, und fuer alle des Mietverhaeltnisses
 * dieselbe: ein Dokument geht je Mietverhaeltnis hinaus. Ob bei verschiedenen
 * Anschriften je Anschrift eines hinausgeht, ist in ADR 0246 offen.
 *
 * Frei als Text, eine Zeile je Zeile; nicht gedeutet, weil ein Mieter auch ins
 * Ausland ziehen kann.
 *
 * Seit ADR 0316, Punkt 3, nimmt jede Antwort hier die Wahl „an die bisherige
 * Anschrift der Wohnung“ zurueck (`setzeNachAuszugAnWohnungsanschrift`):
 * eine Anschrift ist die genauere Antwort, und null heisst, die Frage ist
 * wieder offen. Erst die Anschrift, dann die Wahl: faellt das Zweite aus,
 * steht die Anschrift, und sie geht beim Erzeugen vor.
 */
export async function setzeAnschriftNachAuszug(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  eingabe: unknown,
): Promise<AnschriftNachAuszug | Fehler> {
  if (eingabe !== null && typeof eingabe !== 'string') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'anschrift');
  }
  const text = typeof eingabe === 'string' ? eingabe.trim() : '';
  const wert = text === '' ? null : text;
  if (wert !== null && wert.length > 500) {
    return absage('angaben_unvollstaendig', 'anschrift_zu_lang', {}, 'anschrift');
  }

  const ids = await mieterDesMietverhaeltnisses(angemeldet, mietverhaeltnisId);
  if (!Array.isArray(ids)) return ids;
  if (ids.length === 0) {
    return absage('position_nicht_gefunden', 'kein_mieter_erfasst', {}, 'mietverhaeltnis');
  }

  const gesetzt = await angemeldet.client.from('mieter').update({ adresse_nach_auszug: wert }).in('id', ids).select('id');
  if (gesetzt.error) return fehler('serverfehler', `Anschrift speichern: ${gesetzt.error.message}`);

  const zurueck = await angemeldet.client.from('mietverhaeltnis')
    .update({ nach_auszug_an_wohnungsanschrift: false }).eq('id', mietverhaeltnisId).select('id');
  if (zurueck.error) return fehler('serverfehler', `Wahl zurücknehmen: ${zurueck.error.message}`);
  const ohne = wert === null ? false : await ohneEnde(angemeldet, mietverhaeltnisId);
  if (typeof ohne !== 'boolean') return ohne;
  return { ok: true, anschrift: wert, an_wohnungsanschrift: false, ohne_ende: ohne };
}

/**
 * Waehlt fuer ein Mietverhaeltnis, dass die Abrechnung nach dem Auszug an die
 * bisherige Anschrift der Wohnung geht, oder nimmt die Wahl mit `false`
 * zurueck. ADR 0316, Punkt 3 (#797).
 *
 * Der Ausweg, wenn der Vermieter die neue Anschrift nicht kennt: der Mangel
 * `anschrift_nach_auszug` entfaellt, und Empfaenger ist die Anschrift der
 * Wohnung, wie das Objekt sie beim Erzeugen fuehrt. Gemerkt je
 * Mietverhaeltnis (Migration 0099).
 *
 * Mit `true` faellt eine gespeicherte Anschrift nach dem Auszug bei allen
 * Mietern weg: beide zugleich waeren zwei Antworten auf eine Frage. Erst die
 * Wahl, dann die Anschrift: faellt das Zweite aus, steht noch die Anschrift,
 * und sie geht beim Erzeugen vor. Mit `false` bleibt eine Anschrift, wie sie
 * ist.
 *
 * Ohne Ende wird nicht abgelehnt, wie bei der Anschrift selbst: ohne Ende
 * wirkt die Wahl nicht (`empfaenger`), und die Antwort sagt es mit
 * `ohne_ende`, damit die Oberflaeche warnt (Lasse, 2026-10-07, ADR 0316).
 */
export async function setzeNachAuszugAnWohnungsanschrift(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  eingabe: unknown,
): Promise<AnschriftNachAuszug | Fehler> {
  if (typeof eingabe !== 'boolean') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'an_wohnungsanschrift');
  }

  const gewaehlt = await angemeldet.client.from('mietverhaeltnis')
    .update({ nach_auszug_an_wohnungsanschrift: eingabe }).eq('id', mietverhaeltnisId).select('id');
  if (gewaehlt.error) return fehler('serverfehler', `Wahl speichern: ${gewaehlt.error.message}`);
  if ((gewaehlt.data ?? []).length === 0) {
    return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis');
  }

  const ids = await mieterDesMietverhaeltnisses(angemeldet, mietverhaeltnisId);
  if (!Array.isArray(ids)) return ids;

  if (!eingabe) {
    const gelesen = ids.length
      ? await angemeldet.client.from('mieter').select('adresse_nach_auszug').in('id', ids)
      : { data: [], error: null };
    if (gelesen.error) return fehler('serverfehler', `Anschrift lesen: ${gelesen.error.message}`);
    const anschrift = (gelesen.data ?? [])
      .map((m) => String(m.adresse_nach_auszug ?? '').trim()).find((t) => t !== '') ?? null;
    return { ok: true, anschrift, an_wohnungsanschrift: false, ohne_ende: false };
  }

  if (ids.length) {
    const geleert = await angemeldet.client.from('mieter').update({ adresse_nach_auszug: null }).in('id', ids).select('id');
    if (geleert.error) return fehler('serverfehler', `Anschrift entfernen: ${geleert.error.message}`);
  }
  const ohne = await ohneEnde(angemeldet, mietverhaeltnisId);
  if (typeof ohne !== 'boolean') return ohne;
  return { ok: true, anschrift: null, an_wohnungsanschrift: true, ohne_ende: ohne };
}

/**
 * Ob das Mietverhaeltnis kein Ende hat. Dann wirkt eine Antwort auf die Frage
 * nach dem Auszug erst, wenn eines eingetragen wird (`ohne_ende`, ADR 0316).
 */
async function ohneEnde(angemeldet: Angemeldet, mietverhaeltnisId: string): Promise<boolean | Fehler> {
  const gelesen = await angemeldet.client.from('mietverhaeltnis').select('ende').eq('id', mietverhaeltnisId);
  if (gelesen.error) return fehler('serverfehler', `Ende lesen: ${gelesen.error.message}`);
  const zeile = (gelesen.data ?? [])[0] as { ende?: string | null } | undefined;
  return zeile !== undefined && (zeile.ende ?? null) === null;
}

/** Die Kennungen der Mieter eines Mietverhaeltnisses. */
async function mieterDesMietverhaeltnisses(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
): Promise<string[] | Fehler> {
  const zuordnung = await angemeldet.client.from('mietverhaeltnis_mieter')
    .select('mieter_id').eq('mietverhaeltnis_id', mietverhaeltnisId);
  if (zuordnung.error) return fehler('serverfehler', `Mieter lesen: ${zuordnung.error.message}`);
  return (zuordnung.data ?? []).map((z) => String(z.mieter_id));
}
