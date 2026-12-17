// Das Lesen auf dem Server. ADR 0311, ADR 0310; Issue #311, Issue #686.
//
// Bis zum 2026-10-06 las nur, wer im Browser jedes Blatt einzeln anstiess.
// Ein geschlossener Reiter hielt das Lesen an, und ein gescheiterter Versuch
// wurde nie von selbst wiederholt. Jetzt:
//
// - **Je Blatt eine Reihe von Versuchen** (`liesReihe`): der erste und drei
//   Wiederholungen nach 30, 60 und 120 Sekunden. Waehrend der ganzen Reihe
//   haelt der Leser das Blatt ueber `lesen_seit` (Migration 0098); ein
//   zweiter Leser liest es nicht noch einmal.
// - **Je Station eine Arbeit im Hintergrund** (`stoesseStationAn`): sie liest
//   alles, was noch zu lesen ist, so viele Blaetter zugleich, wie der Takt
//   Plaetze gibt, und danach einmal Zusammenfuegen, Nachlesen und Uebernahme.
//   Bis zum 2026-11-11 hoechstens vier je Station und Konto; seither gilt eine
//   Grenze fuer alle Konten zusammen, und kein Konto bekommt mehr als die
//   Haelfte, solange ein anderes wartet (lib/server/lesetakt.ts, ADR 0489).
// - **Der Anstoss eines einzelnen Blattes** (`liesAufAnstoss`), so wie die
//   Oberflaeche ihn heute gibt: der erste Versuch in der Anfrage, die
//   Wiederholungen danach im Hintergrund.
//
// **Eine Arbeit je Station und Konto, gemerkt im Speicher dieses Prozesses.**
// Das traegt, solange die Anwendung als ein Prozess laeuft, wie heute unter
// `next dev`. Laeuft sie in mehreren Instanzen, braucht es dafuer einen
// Vermerk in der Datenbank; das haengt an ADR 0299 (ADR 0311, Offene Punkte).
// Kein Blatt wird trotzdem zweimal zugleich gelesen: das haelt `lesen_seit`.

import { istVorauswahl } from '../beleg/weiche.ts';
import {
  VERSUCHE, VERWAIST_NACH_MINUTEN, WIEDERHOLEN_NACH_S, lesezustand, zuLesen,
  type Kurzlesung,
} from '../beleg/lesezustand.ts';
import { lesetempo } from '../beleg/restzeit.ts';
import { lesetakt, stelleLesetakt, type Platz } from './lesetakt.ts';
import { lesefehlerAbsage, lieseBeleg, type Leseantwort } from './belege.ts';

/**
 * Gibt eine Arbeit nach der Antwort ab und sagt, ob sie angenommen wurde.
 * Die Routen geben sie an `after()` aus next/server. Ausserhalb einer Anfrage
 * (Faelle, Skripte) nehmen sie nichts an: dort laeuft keine Arbeit im
 * Hintergrund, statt die Anfrage um Minuten zu verlaengern. Wer abgibt und
 * `false` bekommt, raeumt selbst auf (etwa das genommene Blatt).
 */
export type Nacharbeit = (aufgabe: () => Promise<void>) => boolean | Promise<boolean>;
import { nachDemLesenVermerkt } from './eigene-abrechnung.ts';
import { rechnungenNachDemLesen } from './rechnung-ohne-karte.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler, type Angemeldet, type Datenbankclient } from './supabase.ts';
import { HOECHSTENS_SEITEN, istSeitengrenze } from './anzeige.ts';
import { ladeLesestand, stufeAbgeschlossen } from './upload.ts';
import { lesestandDerStation, ungeleseneBlaetter } from './ungelesen.ts';
import { ZUSAMMENGEFUEGT } from '../beleg/zusammenfuegen.ts';
import { fuegeZusammenNachDemLesen, leseNachDemZusammenfuegen, stapelstandOhneStation } from './zusammenfuegen.ts';
import { legeVormieterSelbstAb } from './vormieter-ablegen.ts';
import { wendeSchreibenSelbstAn } from './schreiben-selbst-anwenden.ts';
import type { EigeneAbrechnungNachLesen, Uploadstufe } from '../vertrag.ts';

// --- Die Uhr ---------------------------------------------------------------------

/** Zeit und Warten, fuer die Faelle austauschbar (`stelleUhr`). */
export type Uhr = { jetzt: () => number; schlafe: (ms: number) => Promise<void> };

const ECHTE_UHR: Uhr = {
  jetzt: () => Date.now(),
  schlafe: (ms) => new Promise((fertig) => { setTimeout(fertig, ms); }),
};
let uhr: Uhr = ECHTE_UHR;

/**
 * Nur fuer die Faelle: eine Uhr, die nicht wirklich wartet. Ohne Angabe die
 * echte. Vergisst dabei, was gemerkt war, auch den Takt (ADR 0489).
 */
export function stelleUhr(neu?: Uhr): void {
  uhr = neu ?? ECHTE_UHR;
  laeufe.clear();
  zuletztAbgeschickt.clear();
  leerAm.clear();
  nachgesehenAm.clear();
  stelleLesetakt();
}

/** Wie lange ein zweiter Anstoss auf ein Blatt wartet, das gerade gelesen wird. */
const WARTEN_AUF_DAS_BLATT_MS = 240_000;

/**
 * So lange nach einem Ausfall des Lesedienstes (ADR 0420) antwortet ein
 * neuer Anstoss sofort mit dem Ausfall, ohne den Lesedienst noch einmal zu
 * rufen. Danach versucht er es einmal. Gesetzt, nicht gemessen: ein Ausfall
 * aendert sich nicht in Minuten, und wer spaeter wiederkommt, soll lesen
 * koennen.
 */
export const AUSFALL_FRISCH_MS = 5 * 60_000;
const NACHSEHEN_ALLE_MS = 2_000;

/** Wie oft die Arbeit ein Dokument hoechstens nachliest; `leseNachDemZusammenfuegen` liest je Anstoss drei Blaetter. */
const NACHLESEN_HOECHSTENS = 20;

/** Eine Station, an der zuletzt nichts zu lesen war, wird so lange nicht neu befragt. */
const RUHE_NACH_LEER_MS = 30_000;

/** So oft hoechstens sieht die Wiederaufnahme je Konto nach; der Lesestand wird abgefragt, solange gewartet wird. */
const WIEDERAUFNAHME_HOECHSTENS_ALLE_MS = 15_000;

// --- Das Blatt nehmen und freigeben ------------------------------------------------

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * Nimmt das Blatt zum Lesen: setzt `lesen_seit`, wo es leer oder verwaist
 * ist, und leert `lesen_aufgegeben_am` -- eine neue Reihe beginnt. Je eine
 * Anweisung; von zwei gleichzeitigen gewinnt eine. Zurueck kommt der gesetzte
 * Zeitpunkt, mit dem `gibBlattFrei` nur das eigene Nehmen freigibt; false,
 * wenn jemand anderes liest; null, wenn die Datenbank nicht geantwortet hat.
 */
export async function nimmBlatt(client: Datenbankclient, belegId: string): Promise<string | false | null> {
  const jetzt = uhr.jetzt();
  const vermerk = { lesen_seit: iso(jetzt), lesen_aufgegeben_am: null };
  const frei = await client.from('beleg').update(vermerk).eq('id', belegId).is('lesen_seit', null).select('id');
  if (frei.error) return null;
  if ((frei.data ?? []).length > 0) return vermerk.lesen_seit;
  const verwaist = await client.from('beleg').update(vermerk)
    .eq('id', belegId).lt('lesen_seit', iso(jetzt - VERWAIST_NACH_MINUTEN * 60_000)).select('id');
  if (verwaist.error) return null;
  return (verwaist.data ?? []).length > 0 ? vermerk.lesen_seit : false;
}

/**
 * Gibt das Blatt frei, aber nur, wenn es noch das eigene Nehmen ist (`seit`):
 * hat ein anderer es nach dem Verwaisen genommen, bleibt seines stehen.
 * `aufgegeben`: die Reihe endete ohne Lesung (ADR 0310, Punkt 1). Scheitert
 * das Freigeben, verwaist der Vermerk nach `VERWAIST_NACH_MINUTEN`.
 */
export async function gibBlattFrei(
  client: Datenbankclient, belegId: string, seit: string, aufgegeben = false,
): Promise<void> {
  try {
    const frei = await client.from('beleg')
      .update({ lesen_seit: null, lesen_aufgegeben_am: aufgegeben ? iso(uhr.jetzt()) : null })
      .eq('id', belegId).eq('lesen_seit', seit);
    if (frei.error) console.error(`Lesen freigeben, Dokument ${belegId}: ${frei.error.message}`);
  } catch (ausnahme) {
    console.error(`Lesen freigeben, Dokument ${belegId}:`, ausnahme);
  }
}

/** Der Zustand eines Blattes aus der Datenbank, mit beiden Vermerken. Null: nicht zu lesen oder nicht da. */
async function zustandVon(client: Datenbankclient, belegId: string) {
  const zeile = await client.from('beleg').select('lesen_seit, lesen_aufgegeben_am').eq('id', belegId).maybeSingle();
  if (zeile.error || !zeile.data) return null;
  const lesungen = await client.from('beleg_extraktion').select('herkunft, fehler, erstellt_am').eq('beleg_id', belegId);
  if (lesungen.error) return null;
  const z = zeile.data as { lesen_seit?: string | null; lesen_aufgegeben_am?: string | null };
  const reihe = lesungen.data as Kurzlesung[];
  // Ob die juengste Lesung an der Seitengrenze scheiterte (ADR 0395): dann ist
  // "nach mehreren Versuchen" falsch, es gab einen, und ein weiterer scheitert
  // genauso.
  const juengste = [...reihe].sort((a, b) => b.erstellt_am.localeCompare(a.erstellt_am))[0];
  return {
    ...lesezustand(reihe, z.lesen_seit ?? null, uhr.jetzt(), z.lesen_aufgegeben_am ?? null),
    seitengrenze: istSeitengrenze(juengste?.fehler),
  };
}

// --- Eine Reihe von Versuchen ----------------------------------------------------

/** Absagen, nach denen ein weiterer Versuch nichts aendert. */
const ENDGUELTIG = new Set(['beleg_nicht_gefunden', 'stufe_nicht_abgeschlossen', 'zustand_unmoeglich', 'rumpf_ungueltig']);

/**
 * Wie viele Versuche einer Reihe an der Zeitgrenze scheitern duerfen, bevor
 * sie aufgibt: nach der ersten Zeitueberschreitung genau ein weiterer
 * Versuch (ADR 0361, Punkt 3). Bis zum 2026-10-14 zaehlte sie wie jeder
 * andere Fehler, und eine Messdienstabrechnung haette mit derselben Grenze
 * rund 13 Minuten gewartet (Issue #1035, B14-A).
 */
export const ZEITUEBERSCHREITUNGEN_HOECHSTENS = 2;

/** Ob ein Versuch an der Zeitgrenze gescheitert ist. */
function zuLange(antwort: Leseantwort | null): boolean {
  return antwort !== null && !antwort.ok && antwort.kennung === 'lesen_zu_lange';
}

/**
 * Ob nach dieser Antwort noch ein Versuch lohnt: das Lesen ist gescheitert,
 * gleich woran (Lesedienst, Ablage, Datenbank), das Blatt steht noch, hat
 * eine Datei und ist weder gelesen noch abgelehnt. Die Vermerke zaehlen hier
 * nicht: der Aufrufer haelt das Blatt selbst. Nach zwei Zeitueberschreitungen
 * lohnt keiner mehr (ADR 0361), und an der Seitengrenze keiner (ADR 0395).
 */
async function lohntNochEinVersuch(
  client: Datenbankclient, belegId: string, antwort: Leseantwort, zeitueberschreitungen = 0,
): Promise<boolean> {
  if (antwort.ok || ENDGUELTIG.has(antwort.code)) return false;
  // Dasselbe PDF hat beim naechsten Versuch dieselben Seiten (ADR 0395).
  if (antwort.kennung === 'zu_viele_seiten') return false;
  // Ein Ausfall des Lesedienstes aendert sich nicht in dreieinhalb Minuten
  // (ADR 0420, Issue #1321): im Testlauf vom 2026-10-22 kamen so 36 Absagen
  // an drei Dokumenten zusammen.
  if (antwort.kennung === 'lesedienst_ausgefallen') return false;
  if (zeitueberschreitungen >= ZEITUEBERSCHREITUNGEN_HOECHSTENS) return false;
  return nochOffen(client, belegId);
}

/** Absagen, nach denen das Blatt nicht aufgegeben ist: es ist weg, oder seine Station ist nicht abgeschickt. */
const KEIN_AUFGEBEN = new Set(['beleg_nicht_gefunden', 'stufe_nicht_abgeschlossen']);

/**
 * Ob das Blatt nach dieser Antwort aufgegeben ist: die Reihe ist zu Ende,
 * und es haelt seine Station weiter an. Auch nach einer Absage, die keinen
 * weiteren Versuch lohnt (etwa `zustand_unmoeglich`), sonst laese die
 * Wiederaufnahme es bei jedem Abruf neu (Nachpruefung vom 2026-10-06).
 */
async function istAufgegeben(client: Datenbankclient, belegId: string, antwort: Leseantwort): Promise<boolean> {
  if (antwort.ok || KEIN_AUFGEBEN.has(antwort.code)) return false;
  return nochOffen(client, belegId);
}

/** Ob das Blatt eine Datei hat und weder gelesen noch abgelehnt ist; die Vermerke zaehlen nicht. */
async function nochOffen(client: Datenbankclient, belegId: string): Promise<boolean> {
  const zeile = await client.from('beleg').select('id, datei_pfad').eq('id', belegId).maybeSingle();
  if (zeile.error || !zeile.data || (zeile.data as { datei_pfad?: string | null }).datei_pfad == null) return false;
  const lesungen = await client.from('beleg_extraktion').select('herkunft, fehler, erstellt_am').eq('beleg_id', belegId);
  if (lesungen.error) return false;
  return zuLesen(lesezustand(lesungen.data as Kurzlesung[], null, uhr.jetzt()));
}

async function vermerkeGelesen(angemeldet: Angemeldet, belegId: string, antwort: Leseantwort): Promise<void> {
  if (!antwort.ok) return;
  await vermerke(angemeldet, 'beleg.gelesen', { art: 'beleg', id: belegId }, {
    herkunft: antwort.herkunft,
    dokumentart: antwort.dokumentart,
    erklaerte_art: antwort.erklaerte_art,
    widerspruch: antwort.widerspruch,
  });
}

/**
 * Wie gross eine Datei fuer den Takt zaehlt, wenn ihre Groesse nicht bekannt
 * ist: etwas mehr als ein Foto vom 2026-11-10 (Mitte 2,8 MB). ADR 0489.
 */
const GROESSE_UNBEKANNT = 4 * 1024 * 1024;

/** Die Groesse der Datei eines Blattes, fuer seinen Platz beim Lesen. */
async function groesseVon(angemeldet: Angemeldet, belegId: string): Promise<number> {
  const zeile = await angemeldet.client.from('beleg').select('groesse_bytes').eq('id', belegId).maybeSingle();
  const bytes = Number((zeile.data as { groesse_bytes?: number | null } | null)?.groesse_bytes ?? 0);
  return Number.isFinite(bytes) && bytes > 0 ? bytes : GROESSE_UNBEKANNT;
}

/** Ein Platz zum Lesen fuer dieses Konto (ADR 0489). */
async function platzFuer(angemeldet: Angemeldet, belegId: string): Promise<Platz> {
  return lesetakt.nimmPlatz(angemeldet.benutzerId, await groesseVon(angemeldet, belegId));
}

/**
 * Ein Versuch. Eine Ausnahme ist ein gescheiterter Versuch, kein Ende der Reihe.
 *
 * Gelesen wird auf einem Platz des Takts (ADR 0489): mit `platz`, wenn der
 * Aufrufer schon einen hat, sonst wartet der Versuch auf einen. Danach geht
 * er zurueck, auch wenn etwas wirft; zwischen zwei Versuchen haelt das Blatt
 * keinen.
 */
async function einVersuch(angemeldet: Angemeldet, belegId: string, platz?: Platz): Promise<Leseantwort> {
  let gehalten: Platz | undefined = platz;
  try {
    gehalten ??= await platzFuer(angemeldet, belegId);
    const antwort = await lieseBeleg(angemeldet, belegId);
    gehalten.gib();
    await vermerkeGelesen(angemeldet, belegId, antwort);
    return antwort;
  } catch (ausnahme) {
    console.error(`Lesen, Beleg ${belegId}:`, ausnahme);
    return { ...fehler('serverfehler', 'Das Lesen ist abgebrochen.'), beleg_id: belegId } as Leseantwort;
  } finally {
    gehalten?.gib();
  }
}

/**
 * Die Versuche ab `ab` (0 ist der erste) an einem Blatt, das der Aufrufer mit
 * `seit` genommen hat. Gibt es danach frei, und vermerkt, ob die Reihe
 * aufgegeben ist. `bisher` ist die Antwort des Versuchs davor, wenn es einen
 * gab.
 */
async function versuche(
  angemeldet: Angemeldet,
  belegId: string,
  seit: string,
  ab: number,
  bisher: Leseantwort | null,
  /** Der Platz fuer den ersten dieser Versuche, wenn der Aufrufer ihn schon hat (ADR 0489). */
  platz?: Platz,
): Promise<Leseantwort> {
  let antwort = bisher;
  let aufgegeben = false;
  let zeitueberschreitungen = zuLange(bisher) ? 1 : 0;
  let ersterPlatz = platz;
  try {
    for (let versuch = ab; versuch < VERSUCHE; versuch += 1) {
      if (versuch > 0) {
        // Zwischen zwei Versuchen haelt das Blatt keinen Platz.
        ersterPlatz?.gib();
        ersterPlatz = undefined;
        if (antwort !== null && !(await lohntNochEinVersuch(angemeldet.client, belegId, antwort, zeitueberschreitungen))) break;
        await uhr.schlafe(WIEDERHOLEN_NACH_S[versuch - 1] * 1000);
      }
      antwort = await einVersuch(angemeldet, belegId, ersterPlatz);
      ersterPlatz = undefined;
      if (antwort.ok) break;
      if (zuLange(antwort)) zeitueberschreitungen += 1;
    }
    aufgegeben = antwort !== null && (await istAufgegeben(angemeldet.client, belegId, antwort));
  } finally {
    ersterPlatz?.gib();
    await gibBlattFrei(angemeldet.client, belegId, seit, aufgegeben);
  }
  return antwort as Leseantwort;
}

/**
 * Liest ein Blatt mit allen Versuchen, wenn es niemand sonst gerade liest.
 * Null: es liest schon jemand, oder die Datenbank hat nicht geantwortet.
 * `platz`: der Platz des Takts fuer den ersten Versuch (ADR 0489); er geht in
 * jedem Fall zurueck.
 */
export async function liesReihe(angemeldet: Angemeldet, belegId: string, platz?: Platz): Promise<Leseantwort | null> {
  const seit = await nimmBlatt(angemeldet.client, belegId).catch(() => null);
  if (!seit) {
    platz?.gib();
    return null;
  }
  return versuche(angemeldet, belegId, seit, 0, null, platz);
}

/** Die Antwort an ein Blatt, das jemand anderes gelesen hat oder liest, ohne selbst zu lesen. */
async function ohneZuLesen(angemeldet: Angemeldet, belegId: string): Promise<Leseantwort> {
  const stand = await zustandVon(angemeldet.client, belegId);
  if (stand === null) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  // Gelesen: die abgelegte Lesung, ohne neu zu lesen (ADR 0079).
  if (stand.zustand === 'gelesen') return lieseBeleg(angemeldet, belegId);
  if (stand.zustand === 'aufgegeben' && stand.seitengrenze) {
    return {
      ...absage('nicht_lesbar', 'zu_viele_seiten', { hoechstens: HOECHSTENS_SEITEN }),
      beleg_id: belegId,
      voruebergehend: false,
    } as Leseantwort;
  }
  return {
    ...absage('nicht_lesbar', kennungZumStand(stand.zustand, stand.naechster_versuch, stand.ausfall_am ?? null), {}),
    beleg_id: belegId,
    voruebergehend: true,
    ...(stand.naechster_versuch ? { naechster_versuch: stand.naechster_versuch } : {}),
  } as Leseantwort;
}

/**
 * Was an den Vermieter geht, wenn ein Blatt noch nicht gelesen ist, als
 * Kennung des Katalogs (ADR 0420, ADR 0334). Bis zum 2026-10-26 drei freie
 * Saetze, der laengste mit drei Saetzen und „Datei“ statt „Dokument“.
 */
function kennungZumStand(
  zustand: string, naechster: string | null, ausfallAm: string | null,
): 'lesedienst_ausgefallen' | 'lesen_aufgegeben' | 'lesen_naechster_versuch' | 'lesen_laeuft' {
  if (ausfallAm !== null && zustand !== 'wird_gelesen') return 'lesedienst_ausgefallen';
  if (zustand === 'aufgegeben') return 'lesen_aufgegeben';
  if (naechster !== null) return 'lesen_naechster_versuch';
  return 'lesen_laeuft';
}

/** Ob ein Ausfall des Lesedienstes jung genug ist, um nicht noch einmal zu fragen (`AUSFALL_FRISCH_MS`). */
function ausfallFrisch(ausfallAm: string | null | undefined, jetzt: number): boolean {
  if (ausfallAm === null || ausfallAm === undefined) return false;
  const am = Date.parse(ausfallAm);
  return Number.isFinite(am) && jetzt - am < AUSFALL_FRISCH_MS;
}

// --- Der Anstoss eines einzelnen Blattes ---------------------------------------------

export type Leseanstoss = {
  ergebnis: Leseantwort;
  /** Seit ADR 0362 immer null: uebernommen wird im Schluss des Stapels. Bleibt fuer die Form der Antwort. */
  eigene: { stand: EigeneAbrechnungNachLesen | null; alle: EigeneAbrechnungNachLesen[] } | null;
  /** Seit ADR 0362 immer leer: uebernommen wird im Schluss des Stapels. Bleibt fuer die Form der Antwort. */
  rechnungen: string[];
};

/**
 * Ein Blatt lesen, weil die Oberflaeche es anstoesst. ADR 0311.
 *
 * - Ist es gelesen, kommt die Lesung zurueck, ohne das Blatt zu nehmen.
 * - Liest der Server es gerade (eine Station im Hintergrund, eine Reihe von
 *   Versuchen), wartet die Anfrage darauf und gibt das Ergebnis zurueck, ohne
 *   selbst zu lesen.
 * - Sonst der erste Versuch in der Anfrage. Scheitert er, sagt die Antwort
 *   `naechster_versuch`, und die Wiederholungen laufen danach im Hintergrund.
 *   Ein endgueltig gescheitertes Blatt beginnt so eine neue Reihe ("Noch
 *   einmal lesen", ADR 0310, Punkt 5).
 * - Ein zusammengefuegtes Dokument, an dem nachzulesen ist, liest wie bisher
 *   nach (ADR 0278), solange seine Station nicht im Hintergrund gelesen wird.
 *
 * Zusammengefuegt und uebernommen wird nicht hier, sondern in der Arbeit im
 * Hintergrund, die dieser Anstoss anstoesst: fuer eine Station wie bisher, fuer
 * ein Blatt ohne Station seit ADR 0362 ebenso, im Schluss des Stapels.
 */
export async function liesAufAnstoss(
  angemeldet: Angemeldet,
  belegId: string,
  nacharbeit: Nacharbeit,
): Promise<Leseanstoss> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, erklaerte_art').eq('id', belegId).maybeSingle();
  const roh = (zeile.data as { erklaerte_art?: string | null } | null)?.erklaerte_art ?? null;
  const stufe: Uploadstufe | null = istVorauswahl(roh) ? roh : null;

  const nachgelesen = stationLaeuft(angemeldet, stufe)
    ? null : await leseNachDemZusammenfuegen(angemeldet, belegId);
  const ergebnis = nachgelesen ?? await liesEinmal(angemeldet, belegId, stufe, nacharbeit);

  // Mit wie ohne Station: zusammengefuegt, nachgelesen und uebernommen wird
  // erst, wenn der Stapel gelesen ist, im Hintergrund (ADR 0362, Punkt 4).
  // Bis zum 2026-10-14 uebernahm ein Blatt ohne Station hier selbst, und
  // beim Lesen hing es sich an das Blatt davor.
  await stoesseStationAn(angemeldet, stufe, nacharbeit);
  return { ergebnis, eigene: null, rechnungen: [] };
}

async function liesEinmal(
  angemeldet: Angemeldet,
  belegId: string,
  stufe: Uploadstufe | null,
  nacharbeit: Nacharbeit,
): Promise<Leseantwort> {
  const { client } = angemeldet;
  // Schon gelesen: zurueck, ohne das Blatt zu nehmen. Ein kurzes Nehmen
  // liesse die Station in dieser Zeit als "wird gelesen" erscheinen.
  // Nicht zu sehen (fremd, entfernt): die Absage des Lesens, ohne zu warten.
  const vorher = await zustandVon(client, belegId);
  if (vorher === null || vorher.zustand === 'gelesen') return lieseBeleg(angemeldet, belegId);
  // Eben am Ausfall des Lesedienstes gescheitert (ADR 0420): sofort die
  // Antwort, ohne ihn noch einmal zu rufen. Im Testlauf hing „Wiederholen“
  // dabei 24 Sekunden bis 4 Minuten.
  if (vorher.zustand !== 'wird_gelesen' && ausfallFrisch(vorher.ausfall_am, uhr.jetzt())) {
    return { ...lesefehlerAbsage(belegId, 0, false, false, true) } as Leseantwort;
  }

  let seit = await nimmBlatt(client, belegId);
  if (seit === null) return fehler('serverfehler', 'Das Dokument war nicht zum Lesen zu vermerken.');
  if (seit === false) {
    // Wartet der Server nur auf den naechsten Versuch einer Reihe, sagt die
    // Antwort das gleich, mit dem Zeitpunkt (ADR 0420, Punkt 4). Gewartet
    // wird nur auf einen Versuch, der gerade laeuft.
    for (let gewartet = 0; gewartet < WARTEN_AUF_DAS_BLATT_MS; gewartet += NACHSEHEN_ALLE_MS) {
      const z = await zustandVon(client, belegId);
      if (z === null || z.zustand !== 'wird_gelesen') break;
      if (z.naechster_versuch !== null && Date.parse(z.naechster_versuch) > uhr.jetzt()) return ohneZuLesen(angemeldet, belegId);
      await uhr.schlafe(NACHSEHEN_ALLE_MS);
    }
    // Wer las, hat aufgehoert. Nur wenn er nichts hinterlassen hat (die Arbeit
    // brach ab), liest diese Anfrage selbst; eine aufgegebene Reihe beginnt
    // nicht ein zweites Mal, nur weil zwei gefragt haben.
    const nach = await zustandVon(client, belegId);
    if (nach === null || (nach.zustand !== 'ungelesen' && nach.zustand !== 'gescheitert')) {
      return ohneZuLesen(angemeldet, belegId);
    }
    seit = await nimmBlatt(client, belegId);
    if (!seit) return ohneZuLesen(angemeldet, belegId);
  }
  const genommen = seit;

  let uebergeben = false;
  let aufgeben = false;
  let erster: Leseantwort = { ...fehler('serverfehler', 'Das Lesen ist abgebrochen.'), beleg_id: belegId } as Leseantwort;
  try {
    erster = await einVersuch(angemeldet, belegId);
    // Ein Ausfall beendet die Reihe gleich mit dem ersten Versuch (ADR 0420):
    // das Blatt ist aufgegeben und haelt seine Station nicht an (ADR 0310),
    // statt beim naechsten Abruf des Lesestands wieder aufgenommen zu werden.
    if (!erster.ok && erster.kennung === 'lesedienst_ausgefallen') {
      aufgeben = await istAufgegeben(client, belegId, erster);
      return erster;
    }
    if (await lohntNochEinVersuch(client, belegId, erster)) {
      // Die Wiederholungen nach der Antwort; das Blatt bleibt genommen. Danach
      // stoesst die Reihe ihre Station oder den Stapel ohne Station noch
      // einmal an, war es das letzte offene Blatt. Nimmt niemand die
      // Arbeit an, wird das Blatt unten freigegeben, und die Antwort sagt
      // keinen naechsten Versuch zu.
      const ersterVersuch = erster;
      uebergeben = await nacharbeit(async () => {
        await versuche(angemeldet, belegId, genommen, 1, ersterVersuch);
        await stoesseStationAn(angemeldet, stufe, nacharbeit);
      });
      if (!uebergeben) return erster;
      // Der Satz bleibt der des Versuchs, mit seiner Kennung: er nennt den
      // Grund, etwa „zu lange gedauert“. Bis zum 2026-10-14 stand hier fuer
      // jeden Grund „Der Lesedienst ist gerade nicht erreichbar“, auch nach
      // einer Zeitueberschreitung (Issue #1035, Notiz 9). Wann es weitergeht,
      // sagt `naechster_versuch`; den Satz dazu baut die Oberflaeche.
      return {
        ...erster,
        naechster_versuch: iso(uhr.jetzt() + WIEDERHOLEN_NACH_S[0] * 1000),
      } as Leseantwort;
    }
    return erster;
  } finally {
    if (!uebergeben) await gibBlattFrei(client, belegId, genommen, aufgeben);
  }
}

// --- Die Arbeit je Station ---------------------------------------------------------

/**
 * Ein Lauf der Arbeit einer Station. `beginn`: wann er angestossen wurde,
 * `gelesen` und `nicht_gelesen`: welche Blaetter er gelesen hat und welche
 * nicht, `ende`: wann sein letztes Blatt fertig war. Fuer die Messung je Lauf
 * (ADR 0489, Punkt 6).
 */
type Lauf = {
  nochmal: boolean;
  beginn: number;
  anlass: Anlass;
  gelesen: Set<string>;
  nicht_gelesen: Set<string>;
  ende: number | null;
};

/**
 * Was eine Arbeit angestossen hat: das Abschicken der Station (auch von
 * selbst, ADR 0489, Punkt 5), ein einzelnes Blatt, oder die Wiederaufnahme
 * beim Abruf. Steht an der Messung, damit ein Nachzuegler nicht als Lauf
 * gezaehlt wird.
 */
export type Anlass = 'abgeschickt' | 'blatt' | 'wiederaufnahme';
const laeufe = new Map<string, Lauf>();
/**
 * Wann die Station eines Kontos zuletzt abgeschickt wurde, im Speicher
 * (ADR 0489, Punkt 5). `upload_abschluss` haelt nur das erste Abschicken
 * (ADR 0080); fuer die Wiederaufnahme zaehlt das letzte.
 */
const zuletztAbgeschickt = new Map<string, number>();
const leerAm = new Map<string, number>();
const nachgesehenAm = new Map<string, number>();
/** Der Stapel ohne Station heisst hier wie eine Station, die es nicht gibt (ADR 0362). */
const OHNE_STATION = '(ohne)';
const schluessel = (angemeldet: Angemeldet, stufe: string | null) => `${angemeldet.benutzerId}:${stufe ?? OHNE_STATION}`;

/** Ob die Station dieses Kontos (null: der Stapel ohne Station) gerade im Hintergrund gelesen wird. */
export function stationLaeuft(angemeldet: Angemeldet, stufe: string | null): boolean {
  return laeufe.has(schluessel(angemeldet, stufe));
}

/**
 * Stoesst die Arbeit einer Station an. Laeuft sie schon, sieht sie danach
 * noch einmal nach, was zu lesen ist, statt ein zweites Mal zu laufen.
 * Kehrt zurueck, sobald die Arbeit uebergeben ist. Nimmt niemand sie an
 * (ausserhalb einer Anfrage), laeuft nichts.
 *
 * `stufe` null ist der Stapel ohne Station (ADR 0362): seine Blaetter liest
 * die Oberflaeche, die Arbeit liest nur, was liegengeblieben ist, und fuegt
 * zusammen, sobald nichts mehr offen ist.
 */
export async function stoesseStationAn(
  angemeldet: Angemeldet,
  stufe: Uploadstufe | null,
  nacharbeit: Nacharbeit,
  anlass: Anlass = 'blatt',
): Promise<void> {
  const k = schluessel(angemeldet, stufe);
  if (anlass === 'abgeschickt') zuletztAbgeschickt.set(k, uhr.jetzt());
  const laufend = laeufe.get(k);
  if (laufend) {
    laufend.nochmal = true;
    // Kommt waehrend einer Wiederaufnahme das Abschicken, liest der Lauf
    // danach alles, was angekommen ist.
    if (anlass === 'abgeschickt') laufend.anlass = 'abgeschickt';
    return;
  }
  const lauf: Lauf = {
    nochmal: false, beginn: uhr.jetzt(), anlass, gelesen: new Set(), nicht_gelesen: new Set(), ende: null,
  };
  laeufe.set(k, lauf);
  if (stufe !== null) lesetakt.merkeLaufbeginn(angemeldet.benutzerId, stufe, lauf.beginn);
  leerAm.delete(k);
  const angenommen = await nacharbeit(async () => {
    try {
      await arbeite(angemeldet, stufe, lauf);
    } catch (ausnahme) {
      console.error(`Lesen im Hintergrund, Station ${stufe}:`, ausnahme);
    } finally {
      laeufe.delete(k);
    }
  });
  if (!angenommen) laeufe.delete(k);
}

/**
 * Wiederaufnahme (ADR 0311, Punkt 5): fuer jede abgeschickte Station, an der
 * etwas zu lesen ist oder die noch nicht fertig ist, die Arbeit anstossen.
 * Fuer die Abrufe des Lesestands. Eine Station, an der eben nichts zu tun war,
 * wird eine halbe Minute lang nicht neu befragt.
 */
export async function nimmLesenWiederAuf(angemeldet: Angemeldet, nacharbeit: Nacharbeit): Promise<void> {
  if (uhr.jetzt() - (nachgesehenAm.get(angemeldet.benutzerId) ?? -Infinity) < WIEDERAUFNAHME_HOECHSTENS_ALLE_MS) return;
  nachgesehenAm.set(angemeldet.benutzerId, uhr.jetzt());
  const abgeschlossen = await angemeldet.client.from('upload_abschluss').select('stufe');
  if (abgeschlossen.error) return;
  const stand = await ladeLesestand(angemeldet);
  const fertig = new Set(stand.ok ? stand.stationen.filter((s) => s.fertig).map((s) => s.stufe) : []);
  for (const { stufe } of abgeschlossen.data as { stufe: string }[]) {
    if (!istVorauswahl(stufe) || fertig.has(stufe) || stationLaeuft(angemeldet, stufe)) continue;
    const k = schluessel(angemeldet, stufe);
    if (uhr.jetzt() - (leerAm.get(k) ?? -Infinity) < RUHE_NACH_LEER_MS) continue;
    await stoesseStationAn(angemeldet, stufe, nacharbeit, 'wiederaufnahme');
  }
}

/**
 * Wiederaufnahme des Stapels ohne Station (ADR 0362, Punkt 8): fuer die
 * Abrufe der Belegliste. Liest, was liegengeblieben ist, und fuegt zusammen,
 * wenn nichts mehr offen ist. Dieselben Abstaende wie bei den Stationen.
 */
export async function nimmStapelWiederAuf(angemeldet: Angemeldet, nacharbeit: Nacharbeit): Promise<void> {
  const k = schluessel(angemeldet, null);
  if (uhr.jetzt() - (nachgesehenAm.get(k) ?? -Infinity) < WIEDERAUFNAHME_HOECHSTENS_ALLE_MS) return;
  nachgesehenAm.set(k, uhr.jetzt());
  if (stationLaeuft(angemeldet, null)) return;
  if (uhr.jetzt() - (leerAm.get(k) ?? -Infinity) < RUHE_NACH_LEER_MS) return;
  await stoesseStationAn(angemeldet, null, nacharbeit, 'wiederaufnahme');
}

/**
 * Liest jedes Blatt mit allen Versuchen, so viele zugleich, wie der Takt
 * Plaetze gibt (ADR 0489). Erst wenn ein Platz frei ist, wird ein Blatt
 * genommen (`lesen_seit`): ein Blatt, das nur in der Schlange steht, gilt
 * nicht als „wird gelesen“ und verwaist nicht. Ein Blatt, an dem etwas wirft,
 * haelt die anderen nicht an. Bis zum 2026-11-11 hoechstens vier je Station
 * und Konto (`jeZugleich` mit `GLEICHZEITIG`, ADR 0311, Punkt 2).
 */
async function liesAlle(
  angemeldet: Angemeldet,
  blaetter: readonly { id: string; bytes: number | null }[],
  lauf: Lauf | null,
): Promise<void> {
  const laufend: Promise<void>[] = [];
  for (const blatt of blaetter) {
    const platz = await lesetakt.nimmPlatz(angemeldet.benutzerId, blatt.bytes ?? await groesseVon(angemeldet, blatt.id));
    laufend.push(liesReihe(angemeldet, blatt.id, platz).then(async (antwort) => {
      if (lauf === null || antwort === null) return;
      lauf.ende = uhr.jetzt();
      // Nicht gelesen ist, was aufgegeben ist; ein abgelehntes Blatt („kommt
      // nicht in Frage“) ist gelesen, wie im Lesestand.
      const aufgegeben = !antwort.ok && (await zustandVon(angemeldet.client, blatt.id))?.zustand === 'aufgegeben';
      (aufgegeben ? lauf.nicht_gelesen : lauf.gelesen).add(blatt.id);
    }).catch((ausnahme: unknown) => { console.error(`Lesen im Hintergrund, Dokument ${blatt.id}:`, ausnahme); }));
  }
  await Promise.all(laufend);
}

/**
 * Wie gross eine Datei beim Nachlesen fuer den Takt zaehlt: das Nachlesen
 * holt je Anstoss bis zu drei Blaetter, eines nach dem anderen
 * (`leseNachDemZusammenfuegen`), also eine Datei zur Zeit.
 */
const GROESSE_NACHLESEN = GROESSE_UNBEKANNT;

/**
 * Liest die zusammengefuegten Dokumente nach, alle zugleich, je Anstoss
 * (`nachlesen`, also `leseNachDemZusammenfuegen`) auf einem Platz des Takts
 * (ADR 0489). Bis zum 2026-11-11 hoechstens vier.
 */
async function liesNach(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
  nachlesen: (kopf: string) => Promise<Leseantwort | null>,
): Promise<void> {
  await Promise.all(koepfe.map(async (kopf) => {
    for (let i = 0; i < NACHLESEN_HOECHSTENS; i += 1) {
      const platz = await lesetakt.nimmPlatz(angemeldet.benutzerId, GROESSE_NACHLESEN);
      let antwort: Leseantwort | null;
      try {
        antwort = await nachlesen(kopf);
      } catch (ausnahme) {
        console.error(`Nachlesen im Hintergrund, Dokument ${kopf}:`, ausnahme);
        antwort = null;
      } finally {
        platz.gib();
      }
      if (antwort === null || !antwort.ok || !antwort.noch_nachzulesen) break;
    }
  }));
}

const STUECK = 80;

/** Die Blaetter der Station, die (noch einmal) zu lesen sind und die niemand gerade liest, mit der Groesse ihrer Datei. */
async function blaetterZuLesen(
  angemeldet: Angemeldet,
  stufe: Uploadstufe,
  /**
   * Nur fuer die Wiederaufnahme (ADR 0489, Punkt 5): Blaetter, die nach
   * diesem Zeitpunkt ankamen und noch keinen Leseversuch hatten, bleiben
   * liegen, bis der Vermieter sagt, dass nichts mehr kommt. Null: alle.
   */
  angekommenBis: number | null = null,
): Promise<{ id: string; bytes: number | null }[] | null> {
  const { client } = angemeldet;
  // Hoeher als die Grenze des Zusammenfuegens: auch eine zu grosse Station
  // wird gelesen, nur nicht zusammengefuegt.
  const zeilen = await client.from('beleg').select('id, lesen_seit, lesen_aufgegeben_am, datei_pfad, groesse_bytes, erstellt_am')
    .eq('erklaerte_art', stufe).order('erstellt_am', { ascending: true }).limit(1000);
  if (zeilen.error) return null;
  type Blatt = {
    id: string; lesen_seit: string | null; lesen_aufgegeben_am: string | null; datei_pfad: string | null;
    groesse_bytes?: number | null; erstellt_am?: string | null;
  };
  const blaetter = (zeilen.data as Blatt[]).filter((z) => z.datei_pfad !== null);
  const jeBlatt = new Map<string, Kurzlesung[]>();
  for (let i = 0; i < blaetter.length; i += STUECK) {
    const lesungen = await client.from('beleg_extraktion').select('beleg_id, herkunft, fehler, erstellt_am')
      .in('beleg_id', blaetter.slice(i, i + STUECK).map((b) => b.id));
    if (lesungen.error) return null;
    for (const l of lesungen.data as (Kurzlesung & { beleg_id: string })[]) {
      jeBlatt.set(l.beleg_id, [...(jeBlatt.get(l.beleg_id) ?? []), l]);
    }
  }
  const jetzt = uhr.jetzt();
  return blaetter
    .filter((b) => zuLesen(lesezustand(jeBlatt.get(b.id) ?? [], b.lesen_seit, jetzt, b.lesen_aufgegeben_am)))
    .filter((b) => angekommenBis === null || (jeBlatt.get(b.id) ?? []).length > 0
      || Date.parse(String(b.erstellt_am)) <= angekommenBis)
    .map((b) => ({ id: b.id, bytes: typeof b.groesse_bytes === 'number' && b.groesse_bytes > 0 ? b.groesse_bytes : null }));
}

async function arbeite(angemeldet: Angemeldet, stufe: Uploadstufe | null, lauf: Lauf): Promise<void> {
  // Gelesen wird erst, wenn die Station abgeschickt ist (ADR 0080). Der
  // Stapel ohne Station wird nicht abgeschickt.
  if (stufe !== null) {
    const abgeschickt = await stufeAbgeschlossen(angemeldet, stufe);
    if (!abgeschickt.ok || !abgeschickt.ja) return;
  }
  // Die Wiederaufnahme liest nur, was vor dem letzten Abschicken ankam oder
  // schon versucht wurde (ADR 0489, Punkt 5): `upload_abschluss` fuer das
  // erste Abschicken, der Speicher fuer jedes weitere.
  const angekommenBis = async (): Promise<number | null> => {
    if (stufe === null || lauf.anlass !== 'wiederaufnahme') return null;
    const zeile = await angemeldet.client.from('upload_abschluss').select('abgeschlossen_am').eq('stufe', stufe).maybeSingle();
    const erstes = Date.parse(String((zeile.data as { abgeschlossen_am?: string } | null)?.abgeschlossen_am ?? ''));
    const letztes = zuletztAbgeschickt.get(schluessel(angemeldet, stufe)) ?? -Infinity;
    const bis = Math.max(Number.isFinite(erstes) ? erstes : -Infinity, letztes);
    return Number.isFinite(bis) ? bis : -Infinity;
  };
  let gelesen = 0;
  // Der Schluss steht in der Schleife: ein Anstoss, der waehrenddessen kommt
  // (ein Blatt mehr, eine Reihe zu Ende), wird danach noch einmal bedacht.
  do {
    lauf.nochmal = false;
    // Ohne Station haelt ein Fehler beim Nachsehen den Schluss nicht an:
    // sonst ginge ein Anstoss verloren (Durchsicht vom 2026-10-14).
    const offen = stufe === null
      ? ((await liegengebliebenOhneStation(angemeldet)) ?? []).map((id) => ({ id, bytes: null }))
      : await blaetterZuLesen(angemeldet, stufe, await angekommenBis());
    if (offen === null) return;
    gelesen += offen.length;
    await liesAlle(angemeldet, offen, lauf);
    // Gemessen wird, bevor zusammengefuegt wird: vom Anstoss bis gelesen.
    if (stufe !== null && offen.length > 0) await vermerkeTempo(angemeldet, stufe, lauf);
    if (stufe === null) await schlussOhneStation(angemeldet);
    else await schluss(angemeldet, stufe);
  } while (lauf.nochmal);
  if (gelesen === 0) leerAm.set(schluessel(angemeldet, stufe), uhr.jetzt());
}

/**
 * Die Messung je Lauf (ADR 0489, Punkt 6; #659): wie viele Blaetter der Lauf
 * gelesen hat, wie viele nicht, und wie viele Minuten je zehn Blaetter vom
 * Anstoss bis zum letzten fertigen Blatt vergingen. Soll: hoechstens 1,7.
 * Einmal je Lauf, wenn er Blaetter gelesen hat; liest er nach einem Anstoss
 * waehrenddessen weiter, zaehlt das Weitere mit, und der Vermerk kommt danach
 * noch einmal mit dem ganzen Lauf.
 */
async function vermerkeTempo(angemeldet: Angemeldet, stufe: Uploadstufe, lauf: Lauf): Promise<void> {
  const blaetter = lauf.gelesen.size + lauf.nicht_gelesen.size;
  if (blaetter === 0 || lauf.ende === null) return;
  const tempo = lesetempo({ beginn: lauf.beginn, ende: lauf.ende, blaetter });
  if (tempo === null) return;
  await vermerke(angemeldet, 'stapel.gelesen', { art: 'upload_abschluss' }, {
    stufe,
    anlass: lauf.anlass,
    blaetter,
    gelesen: lauf.gelesen.size,
    nicht_gelesen: [...lauf.nicht_gelesen],
    beginn: iso(lauf.beginn),
    ende: iso(lauf.ende),
    minuten: tempo.minuten,
    minuten_je_10: tempo.minuten_je_10,
  });
}

/**
 * Die Blaetter ohne Station, die liegengeblieben sind: ungelesen und aelter
 * als die Frist, in der die Oberflaeche sie selbst anstoesst, oder deren
 * Reihe abgebrochen ist (ADR 0362, Punkt 8). Ohne sie bliebe der Stapel
 * offen und wuerde nie zusammengefuegt.
 */
async function liegengebliebenOhneStation(angemeldet: Angemeldet): Promise<string[] | null> {
  const stand = await lesestandDerStation(angemeldet, null, uhr.jetzt());
  return 'liegengeblieben' in stand ? stand.liegengeblieben : null;
}

/**
 * Der Schluss des Stapels ohne Station (ADR 0362, Punkt 4): ist nichts mehr
 * offen, einmal zusammenfuegen, nachlesen, dann die eigenen Abrechnungen und
 * die Rechnungen ohne Karte. Ist noch etwas offen, tut keiner der Schritte
 * etwas; der naechste Anstoss sieht wieder nach.
 */
async function schlussOhneStation(angemeldet: Angemeldet): Promise<void> {
  const { client } = angemeldet;
  // Das juengste hochgeladene Blatt; eine Rechnung ohne Datei ist keines (ADR 0383).
  const juengstes = await client.from('beleg').select('id').is('erklaerte_art', null).not('datei_pfad', 'is', null)
    .order('erstellt_am', { ascending: false }).limit(1);
  const id = (juengstes.data as { id: string }[] | null)?.[0]?.id;
  if (juengstes.error || id === undefined) return;

  // Wartet noch ein Blatt darauf, gelesen zu werden, ist der Stapel offen.
  const wartend = await ungeleseneBlaetter(angemeldet, null);
  if (!Array.isArray(wartend) || wartend.length > 0) return;

  const ergebnis = await fuegeZusammenNachDemLesen(angemeldet, id, (einzelheiten) => vermerke(
    angemeldet, 'stapel.zusammengefuegt', { art: 'beleg', id }, einzelheiten,
  ), { ohneTor: true });

  // Nachgelesen wird, was der Stand der Datenbank nennt, nicht nur die Antwort
  // eben: so setzt ein spaeterer Anstoss fort, wenn ein frueherer abbrach.
  const vorher = await stapelstandOhneStation(client, { frisch: true });
  if (vorher === null) return;
  const nachzulesen = [...new Set([...(ergebnis?.nachzulesen ?? []), ...vorher.nachzulesen])];
  await liesNach(angemeldet, nachzulesen, async (kopf) => await leseNachDemZusammenfuegen(angemeldet, kopf));

  // Ein Vormieter vor der Grenze legt die Software selbst ab (ADR 0336, Punkt 2).
  await legeVormieterSelbstAb(angemeldet);
  // Klar gelesene Mieterhoehungsschreiben wendet sie selbst an (ADR 0407).
  await wendeSchreibenSelbstAn(angemeldet);

  // Uebernommen wird nur, wenn der Stapel jetzt leer ist, und jedes
  // zusammengefuegte Dokument einmal je Prozess: sonst wuerde jeder Abruf der
  // Belegliste dieselben Dokumente neu bewerten (Durchsicht vom 2026-10-14,
  // Befund 4), und ein Dokument, dessen Schluss ausblieb, kaeme nie dran
  // (zweite Runde, Befund 1). Jedes prueft dazu selbst, ob es fertig ist
  // (`stationsstand`); der frische Stand hier gilt dafuer gleich mit.
  const danach = await stapelstandOhneStation(client, { frisch: true });
  if (danach === null || danach.stapel.size > 0) return;
  const offen = await client.from('beleg').select('id, geltende_art').is('erklaerte_art', null).is('teil_von', null)
    .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null).eq('anschluss_grund', ZUSAMMENGEFUEGT)
    .order('erstellt_am', { ascending: false }).limit(NACH_DEM_STAPEL_HOECHSTENS);
  if (offen.error) return;
  const schonBewertet = bewertetOhneStation.get(angemeldet.benutzerId) ?? new Set<string>();
  const neu = (offen.data as { id: string; geltende_art: string | null }[])
    .filter((k) => !schonBewertet.has(k.id) && !danach.nachzulesen.includes(k.id));
  if (neu.length === 0) return;

  // Die eigenen Abrechnungen ohne Station (ADR 0279), dann die Rechnungen
  // (ADR 0315): erst jetzt, da sie zusammengefuegt sind.
  for (const k of neu.filter((k) => k.geltende_art === 'eigene_abrechnung')) await nachDemLesenVermerkt(angemeldet, k.id);
  await rechnungenNachDemLesen(angemeldet, id, neu.map((k) => k.id));
  for (const k of neu) schonBewertet.add(k.id);
  bewertetOhneStation.set(angemeldet.benutzerId, schonBewertet);
}

/**
 * Je Konto die zusammengefuegten Dokumente ohne Station, die der Schluss schon
 * zur Uebernahme bewertet hat. Im Speicher: nach einem Neustart wird jedes
 * noch einmal bewertet, und das ist richtig. Wer ein Dokument danach selbst
 * aendert, uebernimmt es ohnehin mit einem Klick.
 */
const bewertetOhneStation = new Map<string, Set<string>>();

/** Wie viele eigene Abrechnungen der Schluss ohne Station hoechstens anfasst, die juengsten zuerst. */
const NACH_DEM_STAPEL_HOECHSTENS = 50;

/**
 * Nach dem letzten Blatt: einmal zusammenfuegen, nachlesen, uebernehmen.
 * Jeder Schritt prueft selbst, ob die Station so weit ist; ist sie es nicht,
 * tut er nichts.
 */
async function schluss(angemeldet: Angemeldet, stufe: Uploadstufe): Promise<void> {
  const { client } = angemeldet;
  const erstes = await client.from('beleg').select('id').eq('erklaerte_art', stufe)
    .order('erstellt_am', { ascending: true }).limit(1);
  const id = (erstes.data as { id: string }[] | null)?.[0]?.id;
  if (erstes.error || id === undefined) return;

  await fuegeZusammenNachDemLesen(angemeldet, id, (einzelheiten) => vermerke(
    angemeldet, 'stapel.zusammengefuegt', { art: 'beleg', id }, einzelheiten,
  ), { ohneTor: true });

  const stand = await ladeLesestand(angemeldet);
  const nachzulesen = stand.ok ? stand.stationen.find((s) => s.stufe === stufe)?.nachzulesen ?? [] : [];
  await liesNach(angemeldet, nachzulesen, async (kopf) => await leseNachDemZusammenfuegen(angemeldet, kopf));

  await nachDemLesenVermerkt(angemeldet, id);
  // Die Rechnungen der Station erst jetzt, da sie zusammengefuegt ist
  // (ADR 0315, Folgen vom 2026-10-07).
  await rechnungenNachDemLesen(angemeldet, id);

  // Ein Vormieter vor der Grenze legt die Software selbst ab (ADR 0336,
  // Punkt 2): nach den eigenen Abrechnungen, die die Grenze verschieben
  // koennen (ADR 0335).
  await legeVormieterSelbstAb(angemeldet);
  // Klar gelesene Mieterhoehungsschreiben wendet sie selbst an (ADR 0407),
  // nach den Vertraegen, deren Mietverhaeltnis ein Schreiben erst trifft.
  await wendeSchreibenSelbstAn(angemeldet);
}
