// Das Lesen startet von selbst, wenn keine Dokumente mehr kommen und das
// Hochladen fertig ist. ADR 0489, Punkt 5; Issue #1647, Notiz 2.
//
// Am 2026-11-10 lagen zwischen dem letzten Hochladen und dem Klick auf
// „Unterlagen lesen lassen“ gut eine Minute. Lasse: „wenn alle Dokumente
// hochgeladen sind geht es automatisch zum auslesen ohne dass man auslesen
// klicken muss“. Der Vermieter sagt dazu einmal, dass nichts mehr kommt (den
// Haken baut die Oberflaeche); der Server schickt die Station ab, sobald
// beides erfuellt ist: das gesagt, und kein Hochladen dieses Kontos mehr im
// Gang.
//
// **Das Abschicken bleibt** (ADR 0080): gelesen wird weiter nur, was
// abgeschickt ist, und abgeschickt wird mit `schliesseStufeAb` wie bisher.
// Neu ist nur, wer es ausloest. Ohne Vormerkung aendert sich nichts.
//
// **Im Speicher dieses Prozesses**, wie das Lesen je Station
// (lib/server/lesen.ts) und der Takt (lib/server/lesetakt.ts). Startet der
// Server neu, ist eine Vormerkung weg; die Station steht dann nicht als
// abgeschickt da, und die Oberflaeche kann sie noch einmal vormerken oder
// abschicken (ADR 0489, Offene Punkte).

import { istVorauswahl } from '../beleg/weiche.ts';
import { nimmLesenWiederAuf, stoesseStationAn, type Nacharbeit } from './lesen.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { ladeAbgeschlosseneStufen, schliesseStufeAb, type Abschlussantwort, type Stufenantwort } from './upload.ts';
import type { Fehler, Stufenabschluss, Stufenvormerkung, Uploadstufe } from '../vertrag.ts';

/**
 * Wie lange nach dem letzten Hochladen gewartet wird, ob noch eines beginnt.
 * Die Oberflaeche laedt drei Dateien zugleich und beginnt die naechste, sobald
 * eine fertig ist (`GLEICHZEITIG` in components/upload.tsx); dazwischen ist
 * fuer einen Augenblick keines im Gang, bei schlechtem Netz auch laenger.
 * Gesetzt, nicht gemessen; bis zur Durchsicht vom 2026-11-11 drei Sekunden.
 */
export const NACH_DEM_HOCHLADEN_MS = 20_000;

/**
 * Ein Hochladen, das so lange nicht zu Ende gemeldet ist, zaehlt nicht mehr:
 * eine abgebrochene Anfrage soll keine Vormerkung fuer immer anhalten. Laenger
 * als ein Upload von 25 MiB dauern sollte. Gesetzt, nicht gemessen.
 */
export const HOCHLADEN_HOECHSTENS_MS = 300_000;

/** Je Konto die laufenden Uploads mit ihrem Beginn. */
const laufend = new Map<string, Map<number, number>>();
let naechsterUpload = 0;
/** Wann das letzte Hochladen je Konto zu Ende ging, in Millisekunden. */
const letztesEnde = new Map<string, number>();
const vorgemerkt = new Map<string, Set<Uploadstufe>>();

const ECHT_SCHLAFEN = (ms: number) => new Promise<void>((fertig) => { setTimeout(fertig, ms); });

/** Zeit und Warten, fuer die Faelle austauschbar. */
let schlafe: (ms: number) => Promise<void> = ECHT_SCHLAFEN;
let uhrzeit: () => number = () => Date.now();

/**
 * Nur fuer die Faelle: ein eigenes Warten und eine eigene Uhr, und nichts
 * gemerkt. Ohne Angabe das echte.
 */
export function stelleVormerkung(neu?: (ms: number) => Promise<void>, jetzt?: () => number): void {
  schlafe = neu ?? ECHT_SCHLAFEN;
  uhrzeit = jetzt ?? (() => Date.now());
  laufend.clear();
  letztesEnde.clear();
  vorgemerkt.clear();
}

/** Ein Hochladen dieses Kontos beginnt. Zurueck kommt sein Ende; ein zweiter Aufruf davon tut nichts. */
export function hochladenBeginnt(konto: string): () => void {
  const nr = naechsterUpload++;
  const uploads = laufend.get(konto) ?? new Map<number, number>();
  uploads.set(nr, uhrzeit());
  laufend.set(konto, uploads);
  let beendet = false;
  return () => {
    if (beendet) return;
    beendet = true;
    const jetzt = laufend.get(konto);
    jetzt?.delete(nr);
    if (jetzt !== undefined && jetzt.size === 0) laufend.delete(konto);
    letztesEnde.set(konto, uhrzeit());
  };
}

/** Ob gerade ein Hochladen dieses Kontos im Gang ist, das juenger ist als `HOCHLADEN_HOECHSTENS_MS`. */
export function laedtHoch(konto: string): boolean {
  const jetzt = uhrzeit();
  return [...(laufend.get(konto)?.values() ?? [])].some((beginn) => jetzt - beginn < HOCHLADEN_HOECHSTENS_MS);
}

/** Ob das letzte Hochladen dieses Kontos weniger als `ms` her ist. */
export function kuerzlichHochgeladen(konto: string, ms: number = NACH_DEM_HOCHLADEN_MS, jetzt: number = uhrzeit()): boolean {
  const ende = letztesEnde.get(konto);
  return ende !== undefined && jetzt - ende < ms;
}

/**
 * Was die Abrufe des Lesestands und des Einrichtungsstands nach der Antwort
 * tun (ADR 0489, Punkt 5): solange dieses Konto hochlaedt oder eben
 * hochgeladen hat, nichts. Sonst zuerst eine Vormerkung, deren Abschicken
 * gescheitert war, noch einmal versuchen, dann die Wiederaufnahme (ADR 0311,
 * Punkt 5). Was die Wiederaufnahme liest, begrenzt sie selbst: nur Blaetter,
 * die vor dem letzten Abschicken ankamen oder schon einen Leseversuch hatten
 * (`nimmLesenWiederAuf`), sonst laese sie eine nachgeschickte Datei, bevor der
 * Vermieter sagt, dass nichts mehr kommt.
 */
export async function nimmLesenWiederAufNachDemHochladen(angemeldet: Angemeldet, nacharbeit: Nacharbeit): Promise<void> {
  if (laedtHoch(angemeldet.benutzerId) || kuerzlichHochgeladen(angemeldet.benutzerId)) return;
  await schickeVorgemerkteAb(angemeldet, nacharbeit);
  await nimmLesenWiederAuf(angemeldet, nacharbeit);
}

/** Die vorgemerkten Stationen dieses Kontos. */
export function vorgemerkteStationen(konto: string): Uploadstufe[] {
  return [...(vorgemerkt.get(konto) ?? [])];
}

/** Welche Stationen abgeschickt sind (ADR 0080), dazu die vorgemerkten. */
export async function ladeStationen(angemeldet: Angemeldet): Promise<Stufenantwort> {
  const ergebnis = await ladeAbgeschlosseneStufen(angemeldet);
  if (!ergebnis.ok) return ergebnis;
  return { ...ergebnis, vorgemerkt: vorgemerkteStationen(angemeldet.benutzerId) };
}

/**
 * Schickt eine Station ab und stoesst ihr Lesen an, wie die Route des
 * Abschickens es tut (ADR 0080, ADR 0311). `vonSelbst`: der Server tut es nach
 * einer Vormerkung, nicht auf einen Klick; das steht im Protokoll.
 */
export async function schickeAbUndLies(
  angemeldet: Angemeldet,
  roh: string | null,
  nacharbeit: Nacharbeit,
  vonSelbst = false,
): Promise<Abschlussantwort> {
  const ergebnis = await schliesseStufeAb(angemeldet, roh);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'upload.stufe_abgeschlossen', { art: 'upload_abschluss' }, {
      stufe: ergebnis.abschluss.stufe,
      ...(vonSelbst ? { von_selbst: true } : {}),
    });
    await stoesseStationAn(angemeldet, ergebnis.abschluss.stufe, nacharbeit, 'abgeschickt');
  }
  return ergebnis;
}

/**
 * Ob in dieser Station ein neues Blatt angekommen ist: eines mit Datei, das
 * noch nie gelesen wurde (`seite` setzt erst das Lesen). Ohne ein solches wird
 * nicht abgeschickt, nur vorgemerkt: die Blaetter von gestern sind keine
 * Ankunft.
 */
async function hatBlaetter(angemeldet: Angemeldet, stufe: Uploadstufe): Promise<boolean | Fehler> {
  const zeilen = await angemeldet.client.from('beleg').select('id').eq('erklaerte_art', stufe)
    .not('datei_pfad', 'is', null).is('teil_von', null).is('seite', null).limit(1);
  if (zeilen.error) return fehler('serverfehler', `Blaetter der Station suchen: ${zeilen.error.message}`);
  return (zeilen.data ?? []).length > 0;
}

/** Die Zeile, wenn die Station schon einmal abgeschickt ist, sonst null. */
async function abschlussVon(angemeldet: Angemeldet, stufe: Uploadstufe): Promise<Stufenabschluss | null | Fehler> {
  const zeile = await angemeldet.client.from('upload_abschluss').select('stufe, abgeschlossen_am').eq('stufe', stufe).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Station nachschlagen: ${zeile.error.message}`);
  const z = zeile.data as { stufe: Uploadstufe; abgeschlossen_am: string } | null;
  return z === null ? null : { stufe: z.stufe, abgeschlossen_am: String(z.abgeschlossen_am) };
}

/**
 * „Es kommen keine Dokumente mehr“ (ADR 0489, Punkt 5): mit `ja` wahr merkt
 * der Server die Station vor und schickt sie ab, sobald kein Hochladen dieses
 * Kontos mehr im Gang ist und sie ein Blatt hat. Ist das schon so, gleich.
 * Mit `ja` falsch nimmt er eine Vormerkung zurueck, die noch nicht
 * abgeschickt ist.
 *
 * `gestartet`: das Lesen ist mit dieser Anfrage angestossen. `vorgemerkt`: es
 * beginnt, sobald das Hochladen fertig ist. `abschluss`: die Zeile der
 * Station, wenn sie schon einmal abgeschickt war (ADR 0080 zaehlt das erste
 * Mal), sonst null.
 */
export async function merkeVor(
  angemeldet: Angemeldet,
  roh: string | null,
  ja: boolean,
  nacharbeit: Nacharbeit,
): Promise<Stufenvormerkung | Fehler> {
  if (!istVorauswahl(roh)) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'stufe');
  const stufe: Uploadstufe = roh;
  const konto = angemeldet.benutzerId;
  const merkliste = vorgemerkt.get(konto) ?? new Set<Uploadstufe>();

  if (!ja) {
    merkliste.delete(stufe);
    if (merkliste.size === 0) vorgemerkt.delete(konto);
    const abschluss = await abschlussVon(angemeldet, stufe);
    if (abschluss !== null && 'ok' in abschluss) return abschluss;
    return { ok: true, abschluss, vorgemerkt: false, gestartet: false };
  }

  const blaetter = await hatBlaetter(angemeldet, stufe);
  if (typeof blaetter !== 'boolean') return blaetter;
  if (!laedtHoch(konto) && blaetter) {
    merkliste.delete(stufe);
    if (merkliste.size === 0) vorgemerkt.delete(konto);
    const ergebnis = await schickeAbUndLies(angemeldet, stufe, nacharbeit);
    if (!ergebnis.ok) return ergebnis;
    return { ok: true, abschluss: ergebnis.abschluss, vorgemerkt: false, gestartet: true };
  }

  const neu = !merkliste.has(stufe);
  merkliste.add(stufe);
  vorgemerkt.set(konto, merkliste);
  if (neu) await vermerke(angemeldet, 'upload.stufe_vorgemerkt', { art: 'upload_abschluss' }, { stufe });
  const abschluss = await abschlussVon(angemeldet, stufe);
  if (abschluss !== null && 'ok' in abschluss) return abschluss;
  return { ok: true, abschluss, vorgemerkt: true, gestartet: false };
}

/**
 * Nach jedem Hochladen dieses Kontos: ist eine Station vorgemerkt, wartet
 * diese Arbeit `NACH_DEM_HOCHLADEN_MS`. Laedt das Konto dann noch hoch oder
 * hat es in der Zeit noch einmal hochgeladen, tut sie nichts: der Wecker des
 * letzten Hochladens schickt ab. Laeuft nach der Antwort des Hochladens
 * (`after`). Ohne Vormerkung kehrt sie sofort zurueck.
 */
export async function nachDemHochladen(angemeldet: Angemeldet, nacharbeit: Nacharbeit): Promise<void> {
  const konto = angemeldet.benutzerId;
  if (!vorgemerkt.has(konto) || laedtHoch(konto)) return;
  await schlafe(NACH_DEM_HOCHLADEN_MS);
  if (laedtHoch(konto) || kuerzlichHochgeladen(konto)) return;
  await schickeVorgemerkteAb(angemeldet, nacharbeit);
}

/**
 * Schickt jede vorgemerkte Station dieses Kontos ab, die ein neues Blatt hat.
 * Zuerst aus der Liste, dann abschicken: zwei Arbeiten zugleich schicken
 * nicht zweimal ab. Scheitert das Abschicken, steht die Vormerkung wieder da,
 * und der naechste Abruf des Lesestands oder das naechste Hochladen versucht
 * es noch einmal (Durchsicht vom 2026-11-11).
 */
async function schickeVorgemerkteAb(angemeldet: Angemeldet, nacharbeit: Nacharbeit): Promise<void> {
  const konto = angemeldet.benutzerId;
  const stationen = vorgemerkt.get(konto);
  if (stationen === undefined) return;
  for (const stufe of [...stationen]) {
    const blaetter = await hatBlaetter(angemeldet, stufe);
    if (blaetter !== true) continue;
    if (!stationen.delete(stufe)) continue;
    let ging = false;
    try {
      const ergebnis = await schickeAbUndLies(angemeldet, stufe, nacharbeit, true);
      ging = ergebnis.ok;
      if (!ergebnis.ok) console.error(`Vormerkung ${stufe}: abschicken gescheitert, ${ergebnis.code}: ${ergebnis.meldung}`);
    } catch (ausnahme) {
      console.error(`Vormerkung ${stufe}: abschicken gescheitert`, ausnahme);
    }
    if (!ging) {
      const liste = vorgemerkt.get(konto) ?? new Set<Uploadstufe>();
      liste.add(stufe);
      vorgemerkt.set(konto, liste);
    }
  }
  const rest = vorgemerkt.get(konto);
  if (rest !== undefined && rest.size === 0) vorgemerkt.delete(konto);
}
