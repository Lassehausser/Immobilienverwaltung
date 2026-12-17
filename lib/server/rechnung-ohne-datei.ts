// Eine Rechnung ohne Datei erfassen. ADR 0383, Issue #1153.
//
// Lesen ist ein Angebot und keine Voraussetzung: wer eine Rechnung nur auf
// Papier hat, tippt sie in die Rechnungsmaske, und sie entsteht mit diesen
// Angaben als Beleg ohne Datei. Sie zaehlt danach wie jede andere bestaetigte
// Rechnung.
//
// **So nah wie moeglich am Bestaetigen.** Der Rumpf ist derselbe wie bei
// `POST /api/belege/[id]/bestaetigen`, dazu die Kennung des neuen Belegs, und
// geschrieben wird ueber denselben Weg (`bestaetigeBeleg`): Pflichtangaben,
// Summenprobe, Kostenarten, Anteile, Zahlungsjahr, Doppelverdacht nach
// ADR 0130. Neu ist nur der Schritt davor, die Zeile ohne Datei. Was am Lesen
// haengt, entfaellt von selbst: es gibt keine Lesung, also keinen Feldabgleich
// (`halteAbgleichFest` kehrt ohne Lesung zurueck), keine Fundstelle, keine
// Lesemarke und keinen Fingerabdruck der Datei.
//
// **Woran man sie erkennt.** `datei_pfad` ist leer. Es gibt keinen anderen
// Weg, auf dem ein Beleg ohne Datei entsteht: `nimmBelegAn` legt immer eine
// ab, und keine Stelle leert die Spalte. Die Liste sagt es als `ohne_datei`.
//
// **In keiner Station** (Folgen vom 2026-10-16). Eine Station ist ein Schritt
// des Hochladens, und hochgeladen ist hier nichts. Ohne `erklaerte_art` steht
// die Rechnung auch nicht im Lesestand, nicht in der Grenze einer Station und
// nicht im Stapel ohne Station: jede dieser Abfragen nimmt nur Zeilen mit
// Datei. Als Rechnung erscheint sie ueber die bestaetigte Art
// (`geltende_art`, `kostenbeleg`).
//
// **Dieselbe Kennung bucht nicht zweimal** (Folgen vom 2026-10-16). Die Maske
// schickt die Kennung des neuen Belegs mit, einmal beim Oeffnen erzeugt. Ein
// Doppelklick oder eine wiederholte Anfrage findet die Rechnung schon vor und
// antwortet mit ihr (`schon_erfasst`).
//
// **Erst pruefen, dann anlegen.** Was ohne Datenbank zu pruefen ist, steht
// vor dem Anlegen, damit eine unvollstaendige Eingabe keine Zeile hinterlaesst.
// Was danach scheitert (eine unbekannte Kostenart, eine fremde Einheit, ein
// Zahlungsjahr ausserhalb der Spanne, eine Ausnahme), nimmt die eben angelegte
// Zeile wieder weg. Eine Transaktion kann supabase-js nicht; scheitert auch das
// Wegnehmen, steht es im Protokoll, und eine ungepruefte Rechnung ohne Datei
// bleibt stehen, die der Vermieter in der Liste sieht. Eine Wiederholung mit
// derselben Kennung fuehrt sie zu Ende.

import { mangel, type Mangel } from '../meldungen.ts';
import { zeilenluecke } from '../zeilensumme.ts';
import { pruefeObjekt } from './belege.ts';
import {
  bestaetigeBeleg, maengelMitKennung, sucheDoppel, unterlagenmaengelMitKennung, type Bestaetigung,
} from './bestaetigen.ts';
import { laufendesJahrJetzt } from './belegzahlung.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler, istTagesgrenze, type Angemeldet } from './supabase.ts';
import type { BelegBestaetigt, BestaetigungEingang, Fehler, MaengelGefunden } from '../vertrag.ts';
import type { TablesInsert } from '../database.types.ts';

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Was zur Kennung schon dasteht. */
export type Vorhanden = {
  id: string;
  datei_pfad: string | null;
  vom_nutzer_geprueft: boolean;
  entwurf_geaendert_am: string | null;
  objekt_id: string | null;
  lieferant: string | null;
  rechnungsnummer: string | null;
  rechnungsdatum: string | null;
  bruttobetrag_cent: number | null;
  geltende_art: string | null;
};

const VORHANDEN = 'id, datei_pfad, vom_nutzer_geprueft, entwurf_geaendert_am, objekt_id, lieferant, '
  + 'rechnungsnummer, rechnungsdatum, bruttobetrag_cent, geltende_art';

/**
 * Was vor dem Anlegen feststeht, ohne Datenbank.
 *
 * Zuerst die Kennung des neuen Belegs: Pflicht und eine uuid. Fehlt sie, ist
 * das ein Fehler der Seite, kein Mangel der Rechnung, und kommt allein.
 *
 * Dann dieselben Maengel wie beim Bestaetigen (`maengelMitKennung`), dazu das
 * Objekt: ohne Objekt entsteht keine Rechnung ohne Datei. Ein Beleg mit Datei
 * darf im Eingang liegen, weil das Lesen ein Objekt vorschlagen kann; hier
 * liest niemand, und eine Rechnung ohne Objekt und ohne Datei waere eine Zeile,
 * die nirgends hingehoert.
 *
 * Ueber 0,00 Euro ist die Rechnung eine Unterlage ohne Positionen (ADR 0260),
 * nach derselben Regel wie `bestaetigeBeleg` mit der Art Rechnung.
 */
export function pruefeOhneDatei(
  rumpf: unknown,
): { ok: true; eingang: BestaetigungEingang; objektId: string; belegId: string } | MaengelGefunden | Fehler {
  const roh = (rumpf !== null && typeof rumpf === 'object' && !Array.isArray(rumpf) ? rumpf : {}) as
    BestaetigungEingang & { beleg_id?: unknown };
  const { beleg_id: kennung, ...eingang } = roh;
  if (typeof kennung !== 'string' || !KENNUNG.test(kennung)) {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'beleg_id' }, 'beleg_id');
  }

  const gefunden: Mangel[] = [];
  const objektRoh: unknown = eingang.objekt_id;
  const objektId = typeof objektRoh === 'string' && objektRoh.trim() !== '' ? objektRoh.trim() : null;
  if (objektId === null) gefunden.push(mangel('angabe_fehlt', { angabe: 'objekt_id' }, 'objekt_id'));
  gefunden.push(...(istUnterlage(eingang) ? unterlagenmaengelMitKennung(eingang) : maengelMitKennung(eingang)));
  if (gefunden.length > 0 || objektId === null) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden.map((m) => m.satz),
      maengel_mit_kennung: gefunden,
    };
  }
  return { ok: true, eingang, objektId, belegId: kennung.toLowerCase() };
}

/** Eine Rechnung ueber genau 0,00 Euro (ADR 0260). Wie `istNullbetragsunterlage` an einer bestaetigten Rechnung. */
function istUnterlage(eingang: BestaetigungEingang): boolean {
  return eingang.bruttobetrag_cent === 0;
}

/**
 * Was mit einem Beleg geschieht, der unter der Kennung schon steht.
 *
 * - `erfasst`: die Rechnung ohne Datei ist schon uebernommen. Die Anfrage ist
 *   eine Wiederholung, und die Antwort beschreibt den Stand.
 * - `vergeben`: unter der Kennung liegt ein Dokument mit Datei.
 * - `zurueckgenommen`: die Rechnung ist ungeprueft und traegt einen Entwurf;
 *   der Vermieter hat die Uebernahme zurueckgenommen und arbeitet an ihr.
 *   Gespeichert wird sie dann ueber ihre Kennung wie jede Rechnung, nicht hier.
 * - `fortsetzen`: ungeprueft und ohne Entwurf. Eine andere Anfrage mit
 *   derselben Kennung legt sie gerade an, oder eine fruehere brach nach dem
 *   Anlegen ab. Die Uebernahme laeuft auf dieser Zeile, und wer zuerst
 *   bestaetigt, bucht; die andere findet sie danach als `erfasst`.
 */
export function wasMitVorhandenem(v: Pick<Vorhanden, 'datei_pfad' | 'vom_nutzer_geprueft' | 'entwurf_geaendert_am'>):
  'erfasst' | 'vergeben' | 'zurueckgenommen' | 'fortsetzen' {
  if (v.datei_pfad !== null) return 'vergeben';
  if (v.vom_nutzer_geprueft) return 'erfasst';
  if (v.entwurf_geaendert_am !== null) return 'zurueckgenommen';
  return 'fortsetzen';
}

/**
 * Die Zeile des Belegs, bevor die Angaben dazukommen.
 *
 * - Keine Datei: `datei_pfad`, Dateiname, Groesse und Fingerabdruck bleiben
 *   leer.
 * - Die Art ist Rechnung, vom Vermieter bestaetigt: er hat „Rechnung
 *   erfassen“ gewaehlt, und gelesen wird nichts, was eine andere Art
 *   vorschlagen koennte. Daran erscheint sie als Rechnung (`geltende_art`).
 * - In keiner Station: `erklaerte_art` bleibt leer, und das Objekt ist kein
 *   vorbelegtes eines Uploads (`objekt_vorbelegt_id`).
 * - Erfasst von Hand (`manuell`), nicht `ocr` wie beim Hochladen.
 * - Noch nicht geprueft: das setzt `bestaetigeBeleg` zusammen mit den
 *   Angaben, sonst stuende kurz eine gepruefte Rechnung ohne Betrag da, und
 *   die Datenbank liesse sie nicht zu (`beleg_geprueft_hat_bruttobetrag`).
 */
export function zeileOhneDatei(
  id: string,
  benutzerId: string,
  objektId: string,
  jetzt: Date,
): TablesInsert<'beleg'> {
  return {
    id,
    benutzer_id: benutzerId,
    objekt_id: objektId,
    objekt_vorbelegt_id: null,
    erklaerte_art: null,
    bestaetigte_art: 'rechnung',
    art_bestaetigt_am: jetzt.toISOString(),
    datei_pfad: null,
    original_dateiname: null,
    groesse_bytes: null,
    datei_sha256: null,
    erfassungsquelle: 'manuell',
    vom_nutzer_geprueft: false,
  };
}

/** Der Beleg unter der Kennung, oder null. Unter den Zugriffsregeln: ein fremder ist keiner. */
async function vorhanden(angemeldet: Angemeldet, belegId: string): Promise<Vorhanden | null | Fehler> {
  const zeile = await angemeldet.client.from('beleg').select(VORHANDEN).eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return null;
  const z = zeile.data as unknown as Record<string, unknown>;
  return {
    id: String(z.id),
    datei_pfad: (z.datei_pfad as string | null) ?? null,
    vom_nutzer_geprueft: Boolean(z.vom_nutzer_geprueft),
    entwurf_geaendert_am: (z.entwurf_geaendert_am as string | null) ?? null,
    objekt_id: (z.objekt_id as string | null) ?? null,
    lieferant: (z.lieferant as string | null) ?? null,
    rechnungsnummer: (z.rechnungsnummer as string | null) ?? null,
    rechnungsdatum: (z.rechnungsdatum as string | null) ?? null,
    bruttobetrag_cent: z.bruttobetrag_cent === null || z.bruttobetrag_cent === undefined ? null : Number(z.bruttobetrag_cent),
    geltende_art: (z.geltende_art as string | null) ?? null,
  };
}

/**
 * Die Antwort fuer eine schon erfasste Rechnung, aus dem, was gespeichert ist:
 * Zahl der Kostenzeilen, Doppelverdacht und Zeilenluecke wie beim ersten Mal,
 * damit die Maske nach einem Doppelklick nicht die zweite, leere Antwort zeigt.
 */
async function alsErfasst(angemeldet: Angemeldet, v: Vorhanden): Promise<BelegBestaetigt | Fehler> {
  const zeilen = await angemeldet.client.from('kostenposition').select('betrag_cent').eq('beleg_id', v.id);
  if (zeilen.error) return fehler('serverfehler', `Positionen lesen: ${zeilen.error.message}`);
  const betraege = (zeilen.data as { betrag_cent: number | string }[]).map((z) => Number(z.betrag_cent));
  const doppel = v.objekt_id === null ? [] : await sucheDoppel(angemeldet, v.id, v.objekt_id, {
    lieferant: v.lieferant, rechnungsnummer: v.rechnungsnummer, rechnungsdatum: v.rechnungsdatum,
    bruttobetrag_cent: v.bruttobetrag_cent ?? 0, positionen: [],
  }, v.geltende_art);
  return {
    ok: true, beleg_id: v.id, positionen: betraege.length, doppelverdacht: doppel,
    zeilenluecke: zeilenluecke(betraege, v.bruttobetrag_cent), schon_erfasst: true,
  };
}

/** Wie es mit einem vorhandenen Beleg weitergeht (`wasMitVorhandenem`). */
async function mitVorhandenem(
  angemeldet: Angemeldet,
  v: Vorhanden,
  eingang: BestaetigungEingang,
  laufendesJahr: number,
): Promise<Bestaetigung> {
  const was = wasMitVorhandenem(v);
  if (was === 'vergeben') return absage('zustand_unmoeglich', 'kennung_vergeben', {}, 'beleg_id');
  if (was === 'erfasst') return alsErfasst(angemeldet, v);
  if (was === 'zurueckgenommen') return absage('stand_geaendert', 'stand_geaendert', { gegenstand: 'rechnung' });
  // Fortsetzen. Die Zeile gehoert nicht dieser Anfrage; scheitert die
  // Uebernahme, bleibt sie stehen, und wer sie angelegt hat, raeumt sie weg.
  const ergebnis = await bestaetigeBeleg(angemeldet, v.id, eingang, laufendesJahr);
  return ergebnis.ok ? ergebnis : (await erfasstNachAbsage(angemeldet, v.id, ergebnis)) ?? ergebnis;
}

/**
 * Hat eine andere Anfrage mit derselben Kennung zuerst bestaetigt, sagt
 * `bestaetigeBeleg` `bereits_bestaetigt`. Das ist dann kein Fehler, sondern
 * die Rechnung ist erfasst. Sonst null.
 */
async function erfasstNachAbsage(angemeldet: Angemeldet, belegId: string, absageVon: Fehler): Promise<Bestaetigung | null> {
  if (absageVon.code !== 'bereits_bestaetigt') return null;
  const v = await vorhanden(angemeldet, belegId);
  if (v === null || 'ok' in v || wasMitVorhandenem(v) !== 'erfasst') return null;
  return alsErfasst(angemeldet, v);
}

/**
 * Nimmt die Zeile weg, die diese Anfrage angelegt hat. Nur ungeprueft: hat
 * inzwischen eine andere Anfrage mit derselben Kennung bestaetigt, bleibt
 * sie. Die Kostenzeilen fallen ueber die Kaskade mit. Scheitert es, steht es
 * im Protokoll und nicht nur auf der Konsole, denn die Zeile bleibt als
 * ungepruefte Rechnung ohne Datei stehen.
 */
async function raeumeAuf(angemeldet: Angemeldet, belegId: string, anlass: string): Promise<void> {
  let grund: string | null = null;
  try {
    const weg = await angemeldet.client.from('beleg').delete().eq('id', belegId).eq('vom_nutzer_geprueft', false);
    if (weg.error) grund = weg.error.message;
  } catch (ausnahme) {
    grund = ausnahme instanceof Error ? ausnahme.message : String(ausnahme);
  }
  if (grund === null) return;
  console.error(`Rechnung ohne Datei nicht weggeraeumt: ${belegId} — ${grund}`);
  await vermerke(angemeldet, 'beleg.ohne_datei_nicht_weggeraeumt', { art: 'beleg', id: belegId }, { anlass, grund });
}

/**
 * Legt eine Rechnung ohne Datei an und uebernimmt sie mit den Angaben aus dem
 * Rumpf. Die Antwort ist die des Bestaetigens, mit der Kennung des Belegs in
 * `beleg_id`; stand die Rechnung schon da, mit `schon_erfasst`.
 */
export async function erfasseRechnungOhneDatei(
  angemeldet: Angemeldet,
  rumpf: unknown,
  /** Fuer die Spanne des Zahlungsjahrs (ADR 0253); nur Tests geben es vor. */
  laufendesJahr: number = laufendesJahrJetzt(),
): Promise<Bestaetigung> {
  const geprueft = pruefeOhneDatei(rumpf);
  if (!geprueft.ok) return geprueft;
  const { objektId, belegId } = geprueft;
  // Dasselbe Objekt wie an der Zeile: `bestaetigeBeleg` haengt nichts um.
  const eingang: BestaetigungEingang = { ...geprueft.eingang, objekt_id: objektId };

  // Gehoert das Objekt dem Vermieter? Unter seinen Zugriffsregeln ist ein
  // fremdes von einem nicht vorhandenen nicht zu unterscheiden. Eine Angabe,
  // die keine Kennung sein kann, kommt gar nicht erst an die Datenbank: sie
  // antwortete mit einem Fehler der Spaltenform statt mit „gibt es nicht“.
  if (!KENNUNG.test(objektId)) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' }, 'objekt_id');
  const unbekannt = await pruefeObjekt(angemeldet, objektId);
  if (unbekannt !== null) return unbekannt;

  // Steht unter der Kennung schon etwas, ist das eine Wiederholung.
  const da = await vorhanden(angemeldet, belegId);
  if (da !== null && 'ok' in da) return da;
  if (da !== null) return mitVorhandenem(angemeldet, da, eingang, laufendesJahr);

  const { client, benutzerId } = angemeldet;
  let angelegt = false;
  try {
    const neu = await client.from('beleg').insert(zeileOhneDatei(belegId, benutzerId, objektId, new Date()));
    if (neu.error) {
      // Zwischen Nachsehen und Anlegen kam eine andere Anfrage mit derselben
      // Kennung zuvor, oder die Kennung gehoert einem anderen Konto.
      if (neu.error.code === '23505') {
        const jetzt = await vorhanden(angemeldet, belegId);
        if (jetzt !== null && 'ok' in jetzt) return jetzt;
        return jetzt === null
          ? absage('zustand_unmoeglich', 'kennung_vergeben', {}, 'beleg_id')
          : mitVorhandenem(angemeldet, jetzt, eingang, laufendesJahr);
      }
      if (istTagesgrenze(neu.error)) return absage('tagesgrenze_erreicht', 'tagesgrenze_erreicht', { was: 'dokumente' });
      return fehler('serverfehler', `Rechnung ohne Datei anlegen: ${neu.error.message}`);
    }
    angelegt = true;

    const ergebnis = await bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr);
    if (ergebnis.ok) return ergebnis;
    const erfasst = await erfasstNachAbsage(angemeldet, belegId, ergebnis);
    if (erfasst !== null) return erfasst;
    // Die Kostenzeilen hat `bestaetigeBeleg` selbst weggeraeumt; hier geht
    // die Zeile, die nur fuer diese Anfrage entstanden ist.
    await raeumeAuf(angemeldet, belegId, ergebnis.code);
    return ergebnis;
  } catch (ausnahme) {
    if (angelegt) await raeumeAuf(angemeldet, belegId, 'ausnahme');
    const grund = ausnahme instanceof Error ? ausnahme.message : String(ausnahme);
    return fehler('serverfehler', `Rechnung ohne Datei: ${grund}`);
  }
}
