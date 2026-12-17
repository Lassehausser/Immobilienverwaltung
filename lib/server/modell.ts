// Der Aufruf an das Modell.
//
// Liegt im Schluesselraum, weil er MISTRAL_API_KEY liest — ADR 0045,
// Pruefung 1. lib/beleg/verarbeitung.ts bekommt ihn uebergeben und kennt
// deshalb kein Geheimnis.
//
// Herausgeloest aus scripts/messe-extraktion.mjs, wo derselbe Aufruf seit dem
// 2026-09-01 steht. Zwei Unterschiede: hier kommen Bytes statt eines Pfades
// (die Route hat die Datei ohnehin schon im Speicher), und es wird nichts
// angezeigt und nichts abgelegt — das entscheidet der Aufrufer.
//
// Kein Beleg geht hier vorbei, ohne dass lib/beleg/verarbeitung.ts vorher
// entschieden hat, dass es noetig ist. Siehe ADR 0038 und ADR 0050.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { Mistral } from '@mistralai/mistralai';
import type { Modellaufruf } from '../beleg/verarbeitung.ts';
import { SCHEMATA } from '../beleg/schemata.ts';
import { ohneBetragTrotzGeld } from '../beleg/ohne-betrag.ts';
import { ART_ANTWORTFORM, ART_ANWEISUNG, artNachricht, type Artaufruf } from '../beleg/art.ts';
import { HOECHSTENS_SEITEN, SEITENGRENZE, seitenzahl } from './anzeige.ts';
import { tokenschaetzung, type Aufrufart } from '../beleg/lesetakt.ts';
import { lesetakt } from './lesetakt.ts';

export const MODELL = 'mistral-ocr-4-1';

/**
 * Der Endpunkt, an den die Belege gehen: `eu`, also `api.eu.mistral.ai`.
 *
 * Das SDK kennt drei Server — `global` (`api.mistral.ai`), `eu` und `us` — und
 * nimmt **ohne Angabe `global`**
 * (`node_modules/@mistralai/mistralai/esm/lib/config.js`, `serverURLFromOptions`).
 * Bis zum 2026-09-19 stand hier nur der Schluessel, also lief jeder Beleg
 * ueber `global`.
 *
 * Der Unterschied ist nicht theoretisch. Mistrals oeffentliche Liste der
 * Unterauftragnehmer (`https://trust.mistral.ai/subprocessors`) fuehrt
 * Google LLC mit "United States (US API endpoint)" und ausdruecklich fuer
 * "Studio/API (US API)"; die uebrigen — Microsoft in Schweden und Norwegen,
 * Mistral Compute in Frankreich, CoreWeave im EWR — liegen im EWR. Wer `eu`
 * waehlt, waehlt damit den Weg, auf dem die Frage nach dem Drittland gar nicht
 * erst entsteht.
 *
 * ADR 0036 hat die Aussage "Verarbeitung in der EU" bis dahin ausdruecklich
 * verboten, weil sie aus der Herkunft des Anbieters abgeleitet war und nicht
 * aus einer Einstellung. Mit dieser Zeile ist sie eine Einstellung. Geprueft
 * ist sie damit nicht: ADR 0036 traegt weiter `geprueft: nein`, und die
 * datenschutzrechtliche Wuerdigung steht aus.
 *
 * Derselbe Wert steht in scripts/messe-extraktion.mjs und
 * scripts/messe-einordnung.mjs. Die beiden koennen diese Datei nicht laden —
 * sie sind .mjs und wuerden ueber die Importkette in TypeScript landen. Dass
 * alle drei uebereinstimmen, haelt lib/server/__tests__/modell.test.ts fest.
 */
export const SERVER = 'eu';

/** Wartet zwischen zwei Versuchen. */
function warte(ms: number): Promise<void> {
  return new Promise((f) => setTimeout(f, ms));
}

/** Der HTTP-Zustand einer Absage des Anbieters, 0 wenn keiner dabei ist. */
export function zustandAus(fehler: unknown): number {
  const f = fehler as { statusCode?: number; status?: number } | null;
  return f?.statusCode ?? f?.status ?? 0;
}

/**
 * Die laengste Wartezeit, die ein einzelner Aufruf auf ein `Retry-After` hin
 * abwartet. Keine Zahl aus dem Tarif, sondern eine Grenze fuer die Anfrage:
 * der Vermieter sitzt vor dem Ring, und eine Wartezeit darueber hinaus gibt
 * die Anfrage besser gleich zurueck und laesst ihn spaeter wiederholen.
 * Issue #318.
 */
export const LAENGSTE_WARTEZEIT_MS = 30_000;

/**
 * Codes von Node und undici fuer eine Verbindung, die nicht zustande kam oder
 * abbrach, bevor eine Antwort begann: Namensaufloesung, Verbindungsaufbau,
 * Netz nicht erreichbar (etwa beim Wechsel des WLAN). Dann hat der Anbieter in
 * aller Regel nichts gelesen und nichts berechnet. `ECONNRESET` und
 * `UND_ERR_SOCKET` koennen auch nach dem Senden fallen, im schlechtesten Fall
 * mitten in der Antwort; dann wird doppelt gelesen und doppelt berechnet. Sie
 * bleiben dabei, weil die Laeufe vom 2026-10-04 und 2026-10-08 genau so
 * aussahen und ein doppeltes Lesen billiger ist als ein ungelesenes Blatt.
 *
 * Bewusst **nicht** dabei: `UND_ERR_HEADERS_TIMEOUT` und
 * `UND_ERR_BODY_TIMEOUT` (der Anbieter hat die Anfrage, vielleicht schon
 * gelesen und berechnet), `UND_ERR_REQ_CONTENT_LENGTH_MISMATCH` (die Anfrage
 * selbst ist kaputt). Durchsicht vom 2026-10-05.
 */
const VOR_DER_ANTWORT = new Set([
  'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'UND_ERR_CONNECT_TIMEOUT',
  // Seit der zweiten Durchsicht vom 2026-10-05: der Verbindungsaufbau.
  'ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH',
  // Seit dem 2026-10-09 (Issue #923): "other side closed". Vergessen, nicht
  // ausgelassen: oben stand er nie unter den Ausnahmen. Drei Laeufe in Folge,
  // im Lauf vom 2026-10-08 drei von 104 Aufrufen, jeder nach 0,3 bis 2 s, wo
  // ein Lesen im Mittel 6 s dauert. Gerechnet hatte der Anbieter da nicht;
  // vermutet ist eine ruhende Verbindung, die er schon geschlossen hatte.
  // Dieselbe Abwaegung wie bei `ECONNRESET`.
  'UND_ERR_SOCKET',
]);

/** Der tiefste Fehlercode in der Kette der Ursachen, oder null. */
function codeDerUrsache(fehler: unknown): string | null {
  let code: string | null = null;
  let f = fehler as { code?: unknown; cause?: unknown } | null | undefined;
  for (let tiefe = 0; f && typeof f === 'object' && tiefe < 5; tiefe += 1) {
    if (typeof f.code === 'string') code = f.code;
    f = f.cause as typeof f;
  }
  return code;
}

/**
 * Woran ein geworfener Fehler technisch lag, zum Festhalten am Aufruf: der
 * tiefste Code der Ursachenkette (`UND_ERR_SOCKET`, `EPIPE`, ...), sonst der
 * Name des Fehlers, wenn er mehr sagt als `Error`. Issue #782: im Lauf vom
 * 2026-10-06 wurde ein Netzabbruch nicht wiederholt, und welcher Code in der
 * Kette stand, war danach nirgends mehr zu finden; der Text des SDK ist fuer
 * alle Codes derselbe.
 */
export function ursacheAus(fehler: unknown): string | null {
  const code = codeDerUrsache(fehler);
  if (code !== null) return code;
  const name = (fehler as { name?: unknown } | null)?.name;
  return typeof name === 'string' && name !== '' && name !== 'Error' ? name : null;
}

/**
 * Ob der Aufruf an der Verbindung gescheitert ist, bevor eine Antwort begann.
 * Issue #658, B1: im Lauf vom 2026-10-04 brach das erste Lesen nach 1,7 s mit
 * "Unable to make request: TypeError: fetch failed" ab, ohne Wiederholung.
 *
 * - Ein HTTP-Zustand heisst: der Anbieter hat geantwortet. Dann nicht.
 * - Steht in der Kette der Ursachen ein Code, entscheidet er
 *   (`VOR_DER_ANTWORT`).
 * - Ohne Code nur `ConnectionError` des SDK ("Unable to make request") und
 *   der nackte `TypeError: fetch failed` von undici. Ein
 *   `UnexpectedClientError` ohne Netzcode ist kein Netzabbruch, auch wenn in
 *   seinem Text "fetch failed" steht.
 * - `RequestAbortedError` und `RequestTimeoutError` loest unsere eigene Seite
 *   aus; eine Wiederholung hebelte sie aus.
 */
export function istNetzabbruch(fehler: unknown): boolean {
  if (zustandAus(fehler) !== 0) return false;
  if (fehler === null || typeof fehler !== 'object') return false;
  const name = (fehler as { name?: unknown }).name;
  if (name === 'RequestAbortedError' || name === 'RequestTimeoutError' || name === 'Zeitueberschreitung') return false;
  const code = codeDerUrsache(fehler);
  if (code !== null) return VOR_DER_ANTWORT.has(code);
  const f = fehler as { name?: unknown; message?: unknown };
  if (f.name === 'ConnectionError') return true;
  return f.name === 'TypeError' && typeof f.message === 'string' && /^fetch failed$/i.test(f.message.trim());
}

/**
 * Wie lange vor dem naechsten Versuch zu warten ist, oder `null`, wenn nicht
 * noch einmal versucht wird.
 *
 * Wiederholt nur bei Ueberlastung und bei einem Netzabbruch ohne Zustand
 * (`istNetzabbruch`, seit Issue #658 wie ein 5xx), nicht bei einem
 * abgelehnten Aufruf. Ein
 * falscher Schluessel oder eine zu grosse Datei wird beim vierten Versuch
 * genauso abgelehnt wie beim ersten; es zu wiederholen kostet nur Zeit.
 *
 * Nennt die Absage ein `Retry-After`, gilt dieser Wert statt des geratenen
 * Abstands: der Anbieter weiss, wann sein Kontingent wieder offen ist. Liegt
 * er ueber `LAENGSTE_WARTEZEIT_MS`, wird nicht gewartet. Issue #318.
 */
export function wartezeit(fehler: unknown, versuch: number, versuche = 4): number | null {
  const zustand = zustandAus(fehler);
  const ueberlastet = zustand === 429 || (zustand >= 500 && zustand < 600) || istNetzabbruch(fehler);
  if (!ueberlastet || versuch >= versuche - 1) return null;

  const kopf = (fehler as { headers?: { get?: (name: string) => string | null } })
    ?.headers?.get?.('retry-after') ?? null;
  const vorgabe = retryAfterMs(kopf);
  if (vorgabe === null) return 2000 * 2 ** versuch;
  return vorgabe <= LAENGSTE_WARTEZEIT_MS ? vorgabe : null;
}

/**
 * `Retry-After` in Millisekunden. Der Kopf kommt nach RFC 9110 als Sekunden
 * oder als Datum; alles andere gilt als nicht angegeben.
 */
export function retryAfterMs(kopf: string | null, jetzt = Date.now()): number | null {
  if (kopf === null) return null;
  const text = kopf.trim();
  if (/^\d+$/.test(text)) return Number(text) * 1000;
  const zeitpunkt = Date.parse(text);
  if (Number.isNaN(zeitpunkt)) return null;
  return Math.max(0, zeitpunkt - jetzt);
}

/** Der `Retry-After` einer Absage in Millisekunden, oder null. */
function retryAfterAus(fehler: unknown): number | null {
  const kopf = (fehler as { headers?: { get?: (name: string) => string | null } })
    ?.headers?.get?.('retry-after') ?? null;
  return retryAfterMs(kopf);
}

/**
 * Was ein Aufruf beim Takt belegt (ADR 0489): die Art, die Menge vorab (Seiten
 * oder geschaetzte Tokens) und wie aus der Antwort der wahre Verbrauch wird.
 */
type Taktangabe<T> = { art: Aufrufart; menge: number; verbraucht: (antwort: T) => number | null };

/** Wie oft ein Aufruf versucht wurde und wie lange er vor dem Takt gewartet hat. */
type Zaehler = { versuche: number; gewartet_ms: number; erstes_warten_ms: number };

/**
 * Die Versuche eines Aufrufs. Jeder Versuch geht erst durch den Takt
 * (`lesetakt.vorDemAufruf`, ADR 0489): er wartet, bis er in die Grenzen des
 * Anbieters passt. Sagt der Anbieter 429, erfaehrt es der Takt; er halbiert
 * die Plaetze und laesst neue Aufrufe dieser Art warten, und der naechste
 * Versuch geht wieder durch ihn. Die eigene Uhr (`mitEigenerUhr`) misst nur
 * den Aufruf, nicht das Warten davor.
 */
async function mitWiederholung<T>(
  aufruf: () => Promise<T>,
  versuche: number,
  zaehler: Zaehler,
  takt: Taktangabe<T>,
): Promise<T> {
  for (let i = 0; ; i += 1) {
    zaehler.versuche = i + 1;
    const vorher = Date.now();
    const vormerkung = await lesetakt.vorDemAufruf(takt.art, takt.menge);
    const gewartet = Date.now() - vorher;
    zaehler.gewartet_ms += gewartet;
    if (i === 0) zaehler.erstes_warten_ms = gewartet;
    try {
      const antwort = await aufruf();
      lesetakt.nachDemAufruf(vormerkung, takt.verbraucht(antwort));
      lesetakt.gelungen();
      return antwort;
    } catch (fehler) {
      if (zustandAus(fehler) === 429) lesetakt.grenzeErreicht(takt.art, retryAfterAus(fehler));
      const ms = wartezeit(fehler, i, versuche);
      if (ms === null) throw fehler;
      await warte(ms);
    }
  }
}

// --- Was ein Aufruf festhaelt. ADR 0265 ----------------------------------------

/**
 * Ein Aufruf beim Anbieter, wie er an der Lesung abgelegt wird.
 *
 * Bis zum 2026-10-02 blieb davon nichts: wie lange er dauerte, wie oft er
 * wiederholt wurde, mit welchem Zustand er scheiterte und wie viele Seiten
 * der Anbieter berechnet hat. Ein Lauf liess sich damit weder nach Kosten
 * noch nach Wartezeit auswerten.
 */
export type Aufruf = {
  fragebogen: string;
  /** Beginn, ISO 8601. */
  am: string;
  dauer_ms: number;
  /** 1 ohne Wiederholung. */
  versuche: number;
  /** HTTP-Zustand einer Absage, 0 ohne. */
  zustand: number;
  fehler: string | null;
  /** Woran ein geworfener Fehler technisch lag (`ursacheAus`); fehlt bei Aufrufen vor dem 2026-10-07. #782. */
  ursache?: string | null;
  /** Seiten, die der Anbieter berechnet hat, wenn er es sagt. */
  seiten: number | null;
  bytes: number | null;
  /** Nur am vorgezogenen Fragebogen (ADR 0444): ob das Lesen ihn genommen hat. */
  vorgezogen?: 'genommen' | 'verworfen';
  /**
   * Wie lange der Aufruf vor dem Takt gewartet hat, bis er in die Grenzen des
   * Anbieters passte (ADR 0489). `am` ist der Beginn nach dem ersten Warten,
   * `dauer_ms` zaehlt das Warten nicht mit. Fehlt, wo nicht gewartet wurde.
   */
  gewartet_ms?: number;
};

/** Was der Anbieter ueber den Verbrauch sagt, sofern er es sagt. */
export function verbrauchAus(antwort: unknown): Pick<Aufruf, 'seiten' | 'bytes'> {
  const u = (antwort as { usageInfo?: { pagesProcessed?: unknown; docSizeBytes?: unknown } } | null)?.usageInfo;
  const zahl = (w: unknown) => (typeof w === 'number' && Number.isFinite(w) ? w : null);
  return { seiten: zahl(u?.pagesProcessed), bytes: zahl(u?.docSizeBytes) };
}

/**
 * Womit gelesen wurde. ADR 0265.
 *
 * Ohne diese Angabe sind zwei Laeufe ueber eine Aenderung hinweg nicht zu
 * vergleichen: ein anderes Ergebnis kann am Blatt liegen, am Fragebogen oder
 * am Code. Die Fragebogen stehen als Pruefsumme da, nicht als Text: welche
 * Fassung es war, sagt die Geschichte des Repositorys, und die Pruefsumme
 * sagt, ob es dieselbe war.
 */
export type Fassung = {
  modell: string;
  server: string;
  koernung: 'word';
  fragebogen: Record<string, string>;
  /** Der Commit, aus dem der Server lief. Null, wenn er nicht zu ermitteln ist. */
  code: string | null;
};

/** Die ersten zwoelf Zeichen der SHA-256-Pruefsumme eines Werts als JSON. */
export function pruefsumme(wert: unknown): string {
  return createHash('sha256').update(JSON.stringify(wert)).digest('hex').slice(0, 12);
}

let code: string | null | undefined;

/**
 * Der Commit, aus dem dieser Server laeuft: auf Fly aus `CODESTAND`, den der
 * Bau setzt (Dockerfile), sonst aus dem Arbeitsbaum, in dem `next dev`
 * gestartet wurde. `VERCEL_GIT_COMMIT_SHA` bleibt als Rueckfall aus der Zeit
 * vor ADR 0439. Einmal je Prozess
 * gefragt; ein Wechsel des Zweigs unter einem laufenden Server bleibt damit
 * unbemerkt, und das steht hier, damit es niemand fuer genauer haelt.
 */
function codestand(): string | null {
  if (code !== undefined) return code;
  const aus = process.env.CODESTAND || process.env.VERCEL_GIT_COMMIT_SHA;
  if (aus) return (code = aus.slice(0, 12));
  try {
    code = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000,
    }).trim() || null;
  } catch {
    code = null;
  }
  return code;
}

let fragebogen: Record<string, string> | null = null;

export function fassung(): Fassung {
  fragebogen ??= Object.fromEntries(
    Object.entries(SCHEMATA).map(([name, schema]) => [name, pruefsumme(schema)]),
  );
  return { modell: MODELL, server: SERVER, koernung: 'word', fragebogen, code: codestand() };
}

/**
 * Wie lange **ein Versuch** der Texterkennung hoechstens dauern darf, fuer
 * die Einordnung und jeden Fragebogen ausser dem der Messdienstabrechnung.
 * ADR 0361, Punkt 3 (bis zum 2026-10-14 ADR 0298 fuer alle).
 *
 * Bis zum 2026-10-06 galt die Voreinstellung des SDK, 300 Sekunden je Versuch
 * - so lang wie die ganze Leseroute, also brach der Hoster ab und nicht der
 * Server (Issue #704; der Wunsch nannte es "ohne Zeitlimit"). Ein Blatt dauert
 * heute rund 20 Sekunden; 120 lassen langen PDFs Luft. Gesetzt, nicht
 * gemessen: die Dauer je Aufruf steht seit ADR 0265 an jeder Lesung.
 *
 * Ein abgelaufener Versuch wird nicht wiederholt. Das SDK wirft dann
 * `RequestTimeoutError`, und `istNetzabbruch` nimmt den ausdruecklich aus.
 */
export const LESEN_HOECHSTENS_MS = 120_000;

/**
 * Wie lange ein Versuch mit dem Fragebogen der Messdienstabrechnung dauern
 * darf. ADR 0361, Punkt 3.
 *
 * Gemessen am Lauf vom 2026-10-12 (Issue #1035): eine Heizkostenabrechnung
 * von 18 Seiten brauchte 148 und 155 Sekunden, und 120 brachen sie ab. Ihr
 * Fragebogen verlangt rund acht Sekunden je Seite, die uebrigen 2,4. Mit 240
 * und Einordnung und Art davor bleibt die Leseroute unter ihren 300 Sekunden.
 */
export const MESSDIENST_HOECHSTENS_MS = 240_000;

/** Die Grenze eines Versuchs mit diesem Fragebogen. ADR 0361, Punkt 3. */
export function hoechstensFuer(fragebogen: string): number {
  return fragebogen === 'messdienstabrechnung' ? MESSDIENST_HOECHSTENS_MS : LESEN_HOECHSTENS_MS;
}

/**
 * Der Abbruch durch die eigene Uhr (`mitEigenerUhr`). Der Name sagt es der
 * Reihe: eine Zeitueberschreitung wird nur einmal wiederholt (ADR 0361).
 */
export class Zeitueberschreitung extends Error {
  constructor(public readonly ms: number) {
    super(`Request timed out: nach ${Math.round(ms / 1000)} Sekunden abgebrochen.`);
    this.name = 'Zeitueberschreitung';
  }
}

/**
 * Ob ein Aufruf an der Zeitgrenze gescheitert ist: an der eigenen Uhr oder an
 * der des SDK (`RequestTimeoutError`). Beide wiederholt der Aufruf selbst
 * nicht.
 */
export function istZeitueberschreitung(fehler: unknown): boolean {
  const name = (fehler as { name?: unknown } | null)?.name;
  return name === 'Zeitueberschreitung' || name === 'RequestTimeoutError';
}

/**
 * Ein Aufruf mit einer Grenze, die der Server selbst haelt. ADR 0361.
 *
 * Bis zum 2026-10-14 hielt die Grenze allein das SDK, ueber
 * `AbortSignal.timeout`. Am 2026-10-12 lief ein Versuch derselben Datei im
 * Hintergrund nach der Antwort 148 Sekunden, bei einer Grenze von 120; warum,
 * ist nicht geklaert (Issue #1035, Befund B10-A). Hier stehen deshalb ein
 * eigener Zeitgeber und ein eigenes Signal: laeuft die Zeit ab, wird die
 * Anfrage abgebrochen und ihre Antwort nicht mehr abgewartet. Bekommt das SDK
 * ein Signal, setzt es seine eigene Grenze nicht mehr.
 */
export async function mitEigenerUhr<T>(ms: number, aufruf: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const steuerung = new AbortController();
  let zeitgeber: ReturnType<typeof setTimeout> | undefined;
  const ablauf = new Promise<never>((_, nein) => {
    zeitgeber = setTimeout(() => {
      nein(new Zeitueberschreitung(ms));
      steuerung.abort();
    }, ms);
  });
  try {
    return await Promise.race([aufruf(steuerung.signal), ablauf]);
  } finally {
    clearTimeout(zeitgeber);
  }
}

/**
 * Wie oft eine Rechnung ohne jeden Betrag hoechstens neu gelesen wird
 * (ADR 0497). Am 2026-11-13 kam etwa jede zweite Lesung desselben Fotos ohne
 * Betrag; zwei weitere Versuche holen den Betrag dann in rund drei von vier
 * Faellen. Gesetzt, nicht gemessen.
 */
export const NOCHMAL_OHNE_BETRAG = 2;

/**
 * Eine neue Lesung beginnt nur, solange die bisherigen zusammen kuerzer waren.
 * Die Routen haben 300 Sekunden, und das Nachlesen liest drei Blaetter
 * nacheinander; ohne Grenze ginge mit dem Abbruch auch die erste Lesung
 * verloren. Gesetzt, nicht gemessen.
 */
export const NOCHMAL_NUR_BIS_MS = 60_000;

/**
 * Der erkannte Text aller Seiten einer Antwort, fuer `ohneBetragTrotzGeld`.
 * Mit den Tabellen: der Anbieter kann sie aus `markdown` herausnehmen.
 */
export function seitentext(antwort: unknown): string {
  const seiten = (antwort as { pages?: { markdown?: unknown; tables?: { content?: unknown }[] }[] } | null)?.pages;
  if (!Array.isArray(seiten)) return '';
  const text = (w: unknown) => (typeof w === 'string' ? w : '');
  return seiten.flatMap((s) => [
    text(s?.markdown),
    ...(Array.isArray(s?.tables) ? s.tables.map((t) => text(t?.content)) : []),
  ]).join('\n');
}

/**
 * Der Modellaufruf in der Form, die lib/beleg/verarbeitung.ts erwartet.
 *
 * `beiFehler` bekommt den Grund, damit der Aufrufer ihn festhalten kann. Ohne
 * ihn waere ein gescheiterter Aufruf von einem Beleg ohne Zahlen nicht zu
 * unterscheiden.
 *
 * Welcher Fragebogen gelesen wird, entscheidet der Aufrufer je Aufruf und
 * nicht diese Datei. Bis zum 2026-09-09 stand hier rechnung-schema.json fest
 * importiert; seit ADR 0073 laeuft die Einordnung als eigener Durchgang, und
 * danach steht erst fest, was zu lesen ist. Was zurueckkommt, ist deshalb
 * `unknown`: die Form haengt am Schema, und die Zuordnung von beidem macht
 * verarbeitung.ts.
 */
export function modellaufruf(
  /** `zeit`: der Aufruf ist an der Zeitgrenze gescheitert (ADR 0361). */
  beiFehler?: (grund: string, zustand: number, zeit: boolean) => void,
  /** Bekommt jeden Aufruf, gelungen oder nicht. ADR 0265. */
  beiAufruf?: (aufruf: Aufruf) => void,
): Modellaufruf {
  return async (daten, medientyp, fragebogen) => {
    const SCHEMA = SCHEMATA[fragebogen];
    const schluessel = process.env.MISTRAL_API_KEY;
    if (!schluessel) {
      beiFehler?.('MISTRAL_API_KEY ist nicht gesetzt.', 0, false);
      return null;
    }

    // Hoechstens so viele Seiten, wie die Anzeige zeichnet (ADR 0395; Issue
    // #1175, Punkt 3). Bis zum 2026-10-18 ging jedes PDF ganz hinaus, auch
    // eines mit Hunderten Seiten an der Uploadgrenze, und jede Seite kostet.
    // Gezaehlt vor dem Aufruf und ohne ihn: es ist keiner, also auch kein
    // Eintrag in `aufrufe`.
    // Ein Foto ist eine Seite; ein PDF so viele, wie es hat, fuer den Takt
    // (ADR 0489) hoechstens so viele, wie gelesen werden.
    let seitenVorab = 1;
    if (medientyp === 'application/pdf') {
      const seiten = await seitenzahl(daten);
      if (seiten !== null && seiten > HOECHSTENS_SEITEN) {
        beiFehler?.(`${SEITENGRENZE} ${seiten} Seiten, gelesen werden höchstens ${HOECHSTENS_SEITEN}.`, 0, false);
        return null;
      }
      seitenVorab = Math.max(1, seiten ?? 1);
    }

    // `let`: jede neue Lesung nach einer ohne Betrag (ADR 0497) ist ein eigener
    // Aufruf mit eigener Uhr und eigenem Eintrag in `aufrufe`.
    let beginn = Date.now();
    let zaehler: Zaehler = { versuche: 0, gewartet_ms: 0, erstes_warten_ms: 0 };
    const hoechstens = hoechstensFuer(fragebogen);
    const melde = (rest: Pick<Aufruf, 'zustand' | 'fehler' | 'ursache' | 'seiten' | 'bytes'>) => beiAufruf?.({
      fragebogen,
      am: new Date(beginn + zaehler.erstes_warten_ms).toISOString(),
      dauer_ms: Date.now() - beginn - zaehler.gewartet_ms,
      versuche: zaehler.versuche, ...rest,
      ...(zaehler.gewartet_ms > 0 ? { gewartet_ms: zaehler.gewartet_ms } : {}),
    });

    const client = new Mistral({ apiKey: schluessel, server: SERVER, timeoutMs: hoechstens });
    const alsText = Buffer.from(daten).toString('base64');
    const url = `data:${medientyp};base64,${alsText}`;

    // Die letzte Lesung mit Antwort, falls eine neue Lesung nach einer ohne
    // Betrag scheitert: dann gilt die vorige, wie vor ADR 0497.
    let bisher: { rohantwort: unknown; gelesen: unknown } | null = null;
    const erster = Date.now();
    try {
      for (let durchgang = 0; ; durchgang += 1) {
        if (durchgang > 0) {
          beginn = Date.now();
          zaehler = { versuche: 0, gewartet_ms: 0, erstes_warten_ms: 0 };
        }
        const antwort = await mitWiederholung(() => mitEigenerUhr(hoechstens, (signal) => client.ocr.process({
          model: MODELL,
          document: medientyp === 'application/pdf'
            ? { type: 'document_url', documentUrl: url }
            : { type: 'image_url', imageUrl: url },
          documentAnnotationFormat: {
            type: 'json_schema',
            // Das SDK nennt das Feld schemaDefinition und macht daraus beim
            // Senden schema. Die Schemadateien stehen in der Drahtform, weil
            // dieselben Dateien auch das Messskript benutzt.
            jsonSchema: {
              name: SCHEMA.name,
              strict: SCHEMA.strict,
              schemaDefinition: SCHEMA.schema,
            },
          },
          // Koernung `word` und nicht `block`: ADR 0042 hat das am 2026-09-02
          // entschieden, und das Messskript laeuft seither so. Diese Datei stand
          // bis zum 2026-09-09 auf `block` — die Anwendung las damit anders als
          // die Messstrecke misst, genau der Fall, den ADR 0037 vermeiden will.
          //
          // Bei `block` traegt ein Block seine Konfidenz selbst und die Woerter
          // tragen keine. Damit ist kein Feld einer Sicherheit zuzuordnen, und
          // verankere() kann nicht arbeiten. Das Minimum je Block, auf dem die
          // Oberflaeche ihre Entscheidung trifft, entsteht erst aus den
          // Wortwerten.
          confidenceScoresGranularity: 'word',
        }, { signal })), 4, zaehler, { art: 'ocr', menge: seitenVorab, verbraucht: (a) => verbrauchAus(a).seiten });

        const roh = (antwort as { documentAnnotation?: unknown }).documentAnnotation;
        const gelesen = typeof roh === 'string' ? JSON.parse(roh) : roh;
        if (!gelesen) {
          const grund = `Das Modell hat geantwortet, aber nichts zum Fragebogen "${fragebogen}" geliefert.`;
          melde({ zustand: 0, fehler: grund, ...verbrauchAus(antwort) });
          if (bisher) return bisher;
          beiFehler?.(grund, 0, false);
          return null;
        }
        melde({ zustand: 0, fehler: null, ...verbrauchAus(antwort) });
        bisher = { rohantwort: antwort, gelesen };
        // Eine Rechnung ohne jeden Betrag, obwohl der Text Geld nennt, wird bis
        // zu NOCHMAL_OHNE_BETRAG-mal neu gelesen (ADR 0497). Die erste Lesung
        // mit Betrag gilt; bleibt jede leer, die letzte.
        if (durchgang >= NOCHMAL_OHNE_BETRAG || Date.now() - erster >= NOCHMAL_NUR_BIS_MS
          || !ohneBetragTrotzGeld(fragebogen, gelesen, seitentext(antwort))) {
          return bisher;
        }
      }
    } catch (fehler) {
      const grund = fehler instanceof Error ? fehler.message : String(fehler);
      melde({ zustand: zustandAus(fehler), fehler: grund, ursache: ursacheAus(fehler), seiten: null, bytes: null });
      if (bisher) return bisher;
      beiFehler?.(grund, zustandAus(fehler), istZeitueberschreitung(fehler));
      return null;
    }
  };
}

// --- Das Textmodell fuers Zusammenfuegen. ADR 0278 ------------------------------

/**
 * Das Textmodell, das einen gelesenen Stapel zusammenfuegt.
 *
 * Ein Textmodell und kein zweiter Aufruf der Texterkennung: der Text ist
 * gelesen, und die Bilder gehen nicht noch einmal hinaus (ADR 0278). Ueber
 * dasselbe SDK und denselben Endpunkt wie das Lesen (ADR 0036). Welche Fassung
 * hinter dem Namen antwortet, steht in jeder Antwort und wird festgehalten
 * (`modell_geantwortet`), weil `latest` sich unter der Hand aendert.
 */
export const TEXTMODELL = 'mistral-medium-latest';

/**
 * Wie lange **ein Versuch** hoechstens dauern darf; versucht wird hoechstens
 * zweimal, bei Ueberlastung mit Wartezeit dazwischen. Der Aufruf laeuft am
 * Ende des Anstosses, der das letzte Blatt einer Station liest; der Vermieter
 * wartet darauf. Gesetzt, nicht gemessen.
 */
export const TEXTMODELL_HOECHSTENS_MS = 60_000;

/** Ein Aufruf des Textmodells, wie er festgehalten wird. ADR 0265, ADR 0278. */
export type Textaufruf = Aufruf & {
  /** Welche Fassung geantwortet hat, laut Antwort. */
  modell_geantwortet: string | null;
  tokens_ein: number | null;
  tokens_aus: number | null;
};

/** Womit zusammengefuegt wurde. Die Anweisung als Pruefsumme, wie die Fragebogen. */
export type Textfassung = {
  modell: string;
  server: string;
  anweisung: string;
  antwortform: string;
  code: string | null;
};

export type Textantwort =
  | { ok: true; inhalt: string; aufruf: Textaufruf; fassung: Textfassung }
  | { ok: false; grund: string; aufruf: Textaufruf | null; fassung: Textfassung };

/**
 * Fragt das Textmodell, mit fester Antwortform. ADR 0278.
 *
 * Gibt nie einen Fehler weiter: ohne Schluessel, bei einer Absage, einer
 * Zeitueberschreitung oder einer leeren Antwort kommt `ok: false` mit dem
 * Grund zurueck, und der Aufrufer nimmt den Vorschlag der Regeln. Wiederholt
 * wird wie beim Lesen nur bei Ueberlastung (`wartezeit`).
 *
 * `wozu` steht als `fragebogen` am festgehaltenen Aufruf: `zusammenfuegen`
 * (ADR 0278) oder `art` (ADR 0321). Ohne ihn waeren die beiden Aufrufe an
 * der Lesung nicht zu unterscheiden.
 */
export async function frageTextmodell(
  anweisung: string,
  nachricht: string,
  antwortform: { name: string; strict: boolean; schema: Record<string, unknown> },
  wozu = 'zusammenfuegen',
  /** Wie lange ein Versuch hoechstens dauern darf. */
  hoechstensMs = TEXTMODELL_HOECHSTENS_MS,
): Promise<Textantwort> {
  const fassungJetzt: Textfassung = {
    modell: TEXTMODELL, server: SERVER, anweisung: pruefsumme(anweisung),
    antwortform: pruefsumme(antwortform), code: codestand(),
  };
  const schluessel = process.env.MISTRAL_API_KEY;
  if (!schluessel) return { ok: false, grund: 'MISTRAL_API_KEY ist nicht gesetzt.', aufruf: null, fassung: fassungJetzt };

  const beginn = Date.now();
  const zaehler: Zaehler = { versuche: 0, gewartet_ms: 0, erstes_warten_ms: 0 };
  const aufruf = (rest: Pick<Textaufruf, 'zustand' | 'fehler' | 'ursache' | 'modell_geantwortet' | 'tokens_ein' | 'tokens_aus'>): Textaufruf => ({
    fragebogen: wozu,
    am: new Date(beginn + zaehler.erstes_warten_ms).toISOString(),
    dauer_ms: Date.now() - beginn - zaehler.gewartet_ms,
    versuche: zaehler.versuche, seiten: null, bytes: null, ...rest,
    ...(zaehler.gewartet_ms > 0 ? { gewartet_ms: zaehler.gewartet_ms } : {}),
  });
  // Fuer den Takt (ADR 0489): Tokens vorab geschaetzt, danach gezaehlt.
  const vorab = tokenschaetzung(anweisung.length + nachricht.length + JSON.stringify(antwortform.schema).length);

  try {
    const client = new Mistral({ apiKey: schluessel, server: SERVER, timeoutMs: hoechstensMs });
    // Dieselbe eigene Uhr wie beim Lesen (ADR 0361).
    const antwort = await mitWiederholung(() => mitEigenerUhr(hoechstensMs, (signal) => client.chat.complete({
      model: TEXTMODELL,
      temperature: 0,
      messages: [
        { role: 'system', content: anweisung },
        { role: 'user', content: nachricht },
      ],
      responseFormat: {
        type: 'json_schema',
        jsonSchema: { name: antwortform.name, strict: antwortform.strict, schemaDefinition: antwortform.schema },
      },
    }, { signal })), 2, zaehler, {
      art: 'text',
      menge: vorab,
      verbraucht: (a) => (a.usage ? (a.usage.promptTokens ?? 0) + (a.usage.completionTokens ?? 0) : null),
    });

    const roh = antwort.choices?.[0]?.message?.content ?? null;
    const inhalt = typeof roh === 'string'
      ? roh
      : Array.isArray(roh)
        ? roh.map((teil) => ((teil as { type?: string; text?: string }).type === 'text' ? (teil as { text?: string }).text ?? '' : '')).join('')
        : '';
    const verbrauch = {
      modell_geantwortet: antwort.model ?? null,
      tokens_ein: antwort.usage?.promptTokens ?? null,
      tokens_aus: antwort.usage?.completionTokens ?? null,
    };
    if (inhalt.trim() === '') {
      const grund = 'Das Modell hat geantwortet, aber ohne Inhalt.';
      return { ok: false, grund, aufruf: aufruf({ zustand: 0, fehler: grund, ...verbrauch }), fassung: fassungJetzt };
    }
    return { ok: true, inhalt, aufruf: aufruf({ zustand: 0, fehler: null, ...verbrauch }), fassung: fassungJetzt };
  } catch (fehler) {
    const grund = fehler instanceof Error ? fehler.message : String(fehler);
    return {
      ok: false, grund,
      aufruf: aufruf({
        zustand: zustandAus(fehler), fehler: grund, ursache: ursacheAus(fehler),
        modell_geantwortet: null, tokens_ein: null, tokens_aus: null,
      }),
      fassung: fassungJetzt,
    };
  }
}

// --- Das Textmodell fuer die Art. ADR 0321 --------------------------------------

/**
 * Wie lange ein Versuch der Frage nach der Art hoechstens dauern darf. Kuerzer
 * als beim Zusammenfuegen: die Frage steht vor jedem Fragebogen, der Vermieter
 * wartet auf das Blatt, und faellt sie aus, gilt die Einordnung (ADR 0321,
 * Punkt 4). Gemessen am 2026-10-07: rund vier Sekunden je Dokument.
 */
export const ART_HOECHSTENS_MS = 30_000;

/**
 * Der Aufruf, mit dem das Textmodell die Art eines Blattes bestimmt, in der
 * Form, die lib/beleg/verarbeitung.ts erwartet (`ordneEin`).
 *
 * Dasselbe Modell wie beim Zusammenfuegen (ADR 0278), in einem eigenen Aufruf
 * je Blatt, nur mit Text und ohne Bilder. Anweisung und Antwortform stehen in
 * lib/beleg/art.ts; gedeutet wird die Antwort dort (`liesArtantwort`), hier
 * wird nur gefragt. `beiAufruf` bekommt den Aufruf, gelungen oder nicht, mit
 * `fragebogen: 'art'`, und der Aufrufer legt ihn mit den anderen in `aufrufe`
 * ab (ADR 0265). Ohne Schluessel gibt es keinen Aufruf und nichts
 * festzuhalten; dann gilt die Einordnung.
 */
export function artaufruf(beiAufruf?: (aufruf: Aufruf) => void): Artaufruf {
  return async (seitentexte) => {
    const antwort = await frageTextmodell(ART_ANWEISUNG, artNachricht(seitentexte), ART_ANTWORTFORM, 'art', ART_HOECHSTENS_MS);
    if (antwort.aufruf !== null) beiAufruf?.(antwort.aufruf);
    return antwort.ok ? antwort.inhalt : null;
  };
}
