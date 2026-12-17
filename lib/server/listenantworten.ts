// Mehrere Antworten der Abrechnung in einer Anfrage, ganz oder gar nicht.
// ADR 0374, Issue #976.
//
// Wo die Abrechnung dieselbe Frage fuer mehrere Faelle stellt und die
// Antworten verschieden sind, steht eine Liste mit einem Speichern. Eine halb
// gespeicherte Liste hinterliesse eine Frage, von der der Vermieter glaubt,
// sie sei beantwortet. Deshalb:
//
// 1. **Erst alles pruefen.** Jede Antwort wird gegen dieselben Regeln
//    gehalten wie auf ihrem Einzelweg, und die Maengel werden gesammelt. Hat
//    eine Antwort einen, wird nichts geschrieben.
// 2. **Dann ein Schreibbefehl.** Ein Befehl an eine Tabelle ist in der
//    Datenbank eine Anweisung, und eine Anweisung gilt ganz oder gar nicht.
//    Eine Funktion in der Datenbank mit einer Transaktion gibt es dafuer
//    nicht: jenseits von Auth, Storage und RLS kommt nichts von Supabase
//    dazu (AGENTS.md, Abhaengigkeiten).
//
// Gleiche Werte fuer alle Zeilen (der Schluessel je Kostenart) gehen als ein
// `update` mit Filter, neue Zeilen (die Vorauszahlung) als ein `insert` mit
// mehreren Zeilen. Verschiedene Werte in bestehenden Zeilen (Flaeche und
// Anteil je Einheit, der Monat je Rechnung in lib/server/belegzahlung.ts)
// gehen als ein `upsert` ueber die Kennung: jede Zeile ist vorher gelesen und
// gibt es, also wird jede nur geaendert. Ein `upsert` prueft die Bedingungen
// der Tabelle aber am ganzen Satz, bevor er sieht, dass es die Zeile schon
// gibt; deshalb traegt er jede Spalte mit, die eine Bedingung dort verlangt,
// mit ihrem gespeicherten Wert.
//
// Die Grenze: wird eine Zeile zwischen dem Lesen und dem Schreiben entfernt,
// legte der `upsert` sie mit den mitgeschickten Spalten neu an. Das Fenster
// ist eine Anfrage lang; eine Sperre dagegen gaebe es nur in einer
// Transaktion.

import type {
  BelegzahlungenGesetzt, FlaechenabweichungenBeantwortet, FlaechenUndAnteileGesetzt, Fehler, MaengelGefunden,
  SchluesselJeKostenartGesetzt,
  Serverhindernis, Umlageschluessel, VorauszahlungenEingetragen,
} from '../vertrag.ts';
import { freierMangel, mangel, type Gegenstand, type Mangel } from '../meldungen.ts';
import { tagDavor } from '../betragsherkunft.ts';
import { nutzungsbeginn, vorauszahlungGiltAmNutzungsbeginn } from '../stufen-im-zeitraum.ts';
import { antwortZumSchluessel } from '../klaerung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { einheitsmaengelMitKennung, flaechenherkunftBeimAendern } from './stammdaten.ts';
import { ladeUndRechne, wirtschaftsjahr } from './abrechnung.ts';
import {
  DIREKTZUORDNUNG_OHNE_EINHEIT, EXTERNE_OHNE_BETRAEGE, jahreDerZeile, positionsmaengel, type Positionsaenderung,
} from './bestaetigen.ts';
import { ladeGetroffeneFassungen } from './getroffene-fassungen.ts';
import { laufendesJahrJetzt, planeBelegzahlung, type Belegzahlungsplan } from './belegzahlung.ts';
import { entwuerfeMitZahlung } from './belegentwurf.ts';
import {
  alsQuadratmeter, ersetzendeVorschlaege, flaechenabweichungenAus, ladeAbrechnungenDesHauses,
} from './wohnung-der-abrechnung.ts';
import { gleichInDerRechnung } from '../wohnflaeche.ts';

/** Die Form einer Kennung (uuid). Was ihr nicht folgt, wird abgewiesen, bevor die Datenbank es sieht. */
const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Das Feld einer Antwort, gezaehlt ab 1 wie im Satz (#983). */
function feldDerAntwort(index: number, feld?: string): string {
  return feld ? `antworten.${index + 1}.${feld}` : `antworten.${index + 1}`;
}

/**
 * Die Antworten aus dem Rumpf `{ antworten: [...] }`, jede ein Objekt mit
 * einer Kennung unter `kennung`, keine zweimal. Sonst die Absage.
 */
function antwortenAus(
  rumpf: unknown,
  kennung: string,
  gegenstand: Gegenstand,
): { antworten: Record<string, unknown>[]; ids: string[] } | Fehler {
  const liste = rumpf !== null && typeof rumpf === 'object' && !Array.isArray(rumpf)
    ? (rumpf as Record<string, unknown>).antworten : undefined;
  if (!Array.isArray(liste) || liste.length === 0
    || liste.some((a) => a === null || typeof a !== 'object' || Array.isArray(a))) {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'antworten' }, 'antworten');
  }
  const antworten = liste as Record<string, unknown>[];
  const ids: string[] = [];
  for (const [i, a] of antworten.entries()) {
    const id = a[kennung];
    if (typeof id !== 'string' || !KENNUNG.test(id)) {
      return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand }, feldDerAntwort(i, kennung));
    }
    if (ids.includes(id)) {
      return absage('rumpf_ungueltig', 'doppelt_beantwortet', { gegenstand }, feldDerAntwort(i, kennung));
    }
    ids.push(id);
  }
  return { antworten, ids };
}

/** Gesammelte Maengel als Absage: die Saetze und daneben dieselben mit Kennung und Feld. */
function alsMaengel(maengel: readonly Mangel[]): MaengelGefunden {
  return { ...alsSatzmaengel(maengel.map((m) => m.satz)), maengel_mit_kennung: [...maengel] };
}

/** Maengel, die nur als Satz vorliegen, wie auf dem Einzelweg (`positionsmaengel`). */
function alsSatzmaengel(saetze: readonly string[]): MaengelGefunden {
  return {
    ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
    code: 'angaben_unvollstaendig',
    maengel: [...saetze],
  };
}

/** Ein Betrag in Cent: ganz und nicht negativ. */
function istCent(wert: unknown): wert is number {
  return typeof wert === 'number' && Number.isSafeInteger(wert) && wert >= 0;
}

// --- Die Vorauszahlung je Mietverhaeltnis ------------------------------------

/**
 * Traegt fuer Mietverhaeltnisse, denen im Abrechnungszeitraum die
 * Vorauszahlung fehlt, eine ein. Die Antwort auf das Buendel
 * `vorauszahlungen_fehlen` (Hindernis `keine_vorauszahlung`).
 *
 * **Ab dem Beginn des Abrechnungszeitraums**, oder ab Mietbeginn, wenn der
 * spaeter liegt (Lasse, 2026-10-15, Nachtrag zu ADR 0374): das System
 * behauptet nichts ueber die Zeit davor. Sie gilt bis zum Tag vor der naechsten
 * eingetragenen Stufe, sonst bis zum Mietende. Ein frueherer Zeitraum fragt
 * deshalb wieder (`vorauszahlungGiltAmNutzungsbeginn`), und der Rechenkern
 * haelt an der Luecke davor nicht an (`vorauszahlungenFuerDenKern`).
 *
 * Nur fuer Mietverhaeltnisse, denen am ersten Tag im Zeitraum eine fehlt: wer
 * eine bestehende aendert, tut es am Mietverhaeltnis oder ueber eine
 * Mietanpassung. Hat eines inzwischen eine bekommen, wird nichts geschrieben
 * (`stand_geaendert`).
 *
 * Eine Tabelle, ein `insert`. Herkunft und Tag der Herkunft setzt die
 * Datenbank (`hand`, heute), wie beim Anlegen im Mietverhaeltnis.
 */
export async function trageVorauszahlungenEin(
  angemeldet: Angemeldet,
  objektId: string,
  jahrImPfad: unknown,
  rumpf: unknown,
): Promise<VorauszahlungenEingetragen | MaengelGefunden | Fehler> {
  const jahr = jahrAus(jahrImPfad);
  if (jahr === null) return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'jahr' }, 'jahr');
  const gelesen = antwortenAus(rumpf, 'mietverhaeltnis_id', 'mietverhaeltnis');
  if ('ok' in gelesen) return gelesen;
  const { antworten, ids } = gelesen;
  const { client } = angemeldet;

  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const z = wirtschaftsjahr(Number(objekt.data.wirtschaftsjahr_beginn_monat), Number(objekt.data.wirtschaftsjahr_beginn_tag), jahr);

  const mvs = await client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende').in('id', ids);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  const mvNach = new Map((mvs.data as { id: string; einheit_id: string; beginn: string; ende: string | null }[])
    .map((m) => [String(m.id), m]));
  const einheitIds = [...new Set([...mvNach.values()].map((m) => String(m.einheit_id)))];
  const einheiten = einheitIds.length === 0 ? { data: [], error: null }
    : await client.from('einheit').select('id, objekt_id, bezeichnung').in('id', einheitIds);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const einheitNach = new Map((einheiten.data as { id: string; objekt_id: string; bezeichnung: string | null }[])
    .map((e) => [String(e.id), e]));

  for (const [i, id] of ids.entries()) {
    const mv = mvNach.get(id);
    const feld = feldDerAntwort(i, 'mietverhaeltnis_id');
    if (!mv) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, feld);
    if (einheitNach.get(String(mv.einheit_id))?.objekt_id !== objektId) {
      return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'mietverhaeltnis' }, feld);
    }
    if (String(mv.beginn) > z.bis || (mv.ende !== null && mv.ende < z.von)) {
      return absage('rumpf_ungueltig', 'nicht_im_zeitraum', { gegenstand: 'mietverhaeltnis' }, feld);
    }
  }

  const vorhanden = await client.from('vorauszahlung_zeitraum').select('mietverhaeltnis_id, gueltig_ab').in('mietverhaeltnis_id', ids);
  if (vorhanden.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${vorhanden.error.message}`);
  const stufenNach = new Map<string, { ab: string }[]>();
  for (const v of vorhanden.data as { mietverhaeltnis_id: string; gueltig_ab: string }[]) {
    const id = String(v.mietverhaeltnis_id);
    stufenNach.set(id, [...(stufenNach.get(id) ?? []), { ab: String(v.gueltig_ab) }]);
  }
  const schonDa = ids.findIndex((id) => vorauszahlungGiltAmNutzungsbeginn(stufenNach.get(id) ?? [], String(mvNach.get(id)!.beginn), z.von));
  if (schonDa >= 0) {
    return absage('stand_geaendert', 'stand_geaendert', { gegenstand: 'mietverhaeltnis' }, feldDerAntwort(schonDa, 'mietverhaeltnis_id'));
  }

  const maengel: Mangel[] = [];
  const zeilen: VorauszahlungenEingetragen['eingetragen'] = [];
  for (const [i, a] of antworten.entries()) {
    const mv = mvNach.get(ids[i])!;
    const bezeichnung = einheitNach.get(String(mv.einheit_id))?.bezeichnung?.trim();
    const ort = bezeichnung ? { ort: bezeichnung } : {};
    const bk = a.betriebskosten_cent;
    const hk = a.heizkosten_cent ?? 0;
    if (!istCent(bk)) maengel.push(mangel('kein_betrag', { angabe: 'vorauszahlung_betriebskosten', ...ort }, feldDerAntwort(i, 'betriebskosten_cent')));
    if (!istCent(hk)) maengel.push(mangel('kein_betrag', { angabe: 'vorauszahlung_heizkosten', ...ort }, feldDerAntwort(i, 'heizkosten_cent')));
    if (!istCent(bk) || !istCent(hk)) continue;
    // Bis zum Tag vor der naechsten Stufe: jede vorhandene beginnt spaeter
    // (sonst stand_geaendert oben), und die Datenbank laesst keine zwei
    // Stufen sich ueberschneiden.
    const ab = nutzungsbeginn(String(mv.beginn), z.von);
    const naechste = (stufenNach.get(ids[i]) ?? []).map((s) => s.ab).sort()[0];
    const bisNaechste = naechste === undefined ? null : tagDavor(naechste);
    const bis = bisNaechste === null ? mv.ende : mv.ende === null || bisNaechste < mv.ende ? bisNaechste : mv.ende;
    zeilen.push({
      mietverhaeltnis_id: ids[i], gueltig_ab: ab, gueltig_bis: bis,
      betriebskosten_cent: bk, heizkosten_cent: hk,
    });
  }
  if (maengel.length > 0) return alsMaengel(maengel);

  const geschrieben = await client.from('vorauszahlung_zeitraum')
    .insert(zeilen.map((zeile) => ({ ...zeile, benutzer_id: angemeldet.benutzerId })));
  if (geschrieben.error) return fehler('serverfehler', `Vorauszahlungen anlegen: ${geschrieben.error.message}`);
  return { ok: true, eingetragen: zeilen };
}

// --- Der Monat der Zahlung je Rechnung ---------------------------------------

/**
 * Setzt fuer mehrere Rechnungen eines Objekts, wann sie bezahlt wurden: die
 * Antwort auf das Buendel `zahlungsmonate_fehlen` (Hindernis
 * `zahlungsangabe_fehlt`).
 *
 * Jede Antwort geht durch dieselbe Pruefung wie `POST /api/belege/[id]/zahlung`
 * (`planeBelegzahlung`, ADR 0355): Monat, Datum, Jahr, Grenzmonat, und die
 * freigegebenen Fassungen, die der Wechsel trifft (ADR 0287; sie halten
 * nichts auf). Ein gespeicherter Entwurf zieht mit, wie dort. Geschrieben wird
 * erst, wenn keine Antwort einen Mangel hat, mit einem `upsert` ueber alle
 * Rechnungen. Er traegt `benutzer_id` und, wegen der Bedingung
 * `(entwurf is null) = (entwurf_geaendert_am is null)`, den Entwurf mit
 * seinem gespeicherten Zeitpunkt; sonst nur die drei Zahlungsspalten.
 */
export async function setzeBelegzahlungen(
  angemeldet: Angemeldet,
  objektId: string,
  rumpf: unknown,
  laufendesJahr: number = laufendesJahrJetzt(),
): Promise<BelegzahlungenGesetzt | MaengelGefunden | Fehler> {
  const gelesen = antwortenAus(rumpf, 'beleg_id', 'rechnung');
  if ('ok' in gelesen) return gelesen;
  const { antworten, ids } = gelesen;

  const plaene: Belegzahlungsplan[] = [];
  const maengel: Mangel[] = [];
  for (const [i, a] of antworten.entries()) {
    // Nur die Felder der Zahlung; die Kennung steht in `ids`.
    const eingabe = { zahlungsdatum: a.zahlungsdatum, bezahlt_im_monat: a.bezahlt_im_monat, bezahlt_im_jahr: a.bezahlt_im_jahr };
    const plan = await planeBelegzahlung(angemeldet, ids[i], eingabe, laufendesJahr);
    if ('antwort' in plan) {
      if (plan.beleg.objekt_id !== objektId) {
        return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'rechnung' }, feldDerAntwort(i, 'beleg_id'));
      }
      plaene.push(plan);
    } else if (plan.code === 'angaben_unvollstaendig' && 'maengel' in plan) {
      maengel.push(...(plan as MaengelGefunden).maengel.map((satz) => freierMangel(satz, feldDerAntwort(i))));
    } else {
      // Eine Absage, die nicht an der Angabe liegt (die Rechnung gibt es
      // nicht, eine Folgeseite, ein Lesefehler): sie gilt fuer die ganze
      // Anfrage, mit dem Feld dieser Antwort.
      return { ...plan, feld: feldDerAntwort(i, plan.feld) };
    }
  }
  if (maengel.length > 0) return alsMaengel(maengel);

  const entwuerfe = await entwuerfeMitZahlung(angemeldet, new Map(plaene.map((p) => [p.beleg.id, p.zahlungImEntwurf])));
  if (!(entwuerfe instanceof Map)) return entwuerfe;
  const fehlt = plaene.findIndex((p) => !entwuerfe.has(p.beleg.id));
  if (fehlt >= 0) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'rechnung' }, feldDerAntwort(fehlt, 'beleg_id'));

  const zeilen = plaene.map((p) => ({
    id: p.beleg.id,
    benutzer_id: p.beleg.benutzer_id,
    ...p.spalten,
    ...entwuerfe.get(p.beleg.id)!,
  }));
  const gesetzt = await angemeldet.client.from('beleg').upsert(zeilen, { onConflict: 'id' });
  if (gesetzt.error) return fehler('serverfehler', `Zahlungen speichern: ${gesetzt.error.message}`);
  return { ok: true, belege: plaene.map((p) => p.antwort) };
}

// --- Wohnflaeche und Miteigentumsanteil je Einheit ---------------------------

/** Was eine Einheit fuer den `upsert` mitbringt: jede Spalte, die eine Bedingung der Tabelle verlangt. */
type Einheitszeile = {
  id: string;
  benutzer_id: string;
  objekt_id: string;
  bezeichnung: string;
  wohnflaeche_m2: number | null;
  miteigentumsanteil: number | null;
  wohnflaeche_herkunft: 'hand' | 'vertrag' | 'abrechnung' | null;
  wohnflaeche_aus_beleg_id: string | null;
  // Seit Migration 0132: wie die Flaeche aus einer Abrechnung kam. Der
  // `upsert` schreibt jede Spalte, die hier steht; unveraendert also der
  // gespeicherte Wert.
  wohnflaeche_still: boolean | null;
  wohnflaeche_bedenken: string[] | null;
  // Seit Migration 0133: die gemerkte Antwort „behalten“ (ADR 0385). Faellt
  // mit einer Aenderung von Hand weg, sonst der gespeicherte Wert.
  wohnflaeche_behalten_m2: number | null;
  wohnflaeche_behalten_abrechnung_m2: number | null;
  wohnflaeche_behalten_beleg_id: string | null;
};

function zahlOderNull(wert: unknown): number | null {
  return wert === null || wert === undefined ? null : Number(wert);
}

/** Die Spalten einer Einheit, die der `upsert` mitschreibt. */
const EINHEITSSPALTEN = 'id, benutzer_id, objekt_id, bezeichnung, wohnflaeche_m2, miteigentumsanteil, wohnflaeche_herkunft, wohnflaeche_aus_beleg_id, wohnflaeche_still, wohnflaeche_bedenken, wohnflaeche_behalten_m2, wohnflaeche_behalten_abrechnung_m2, wohnflaeche_behalten_beleg_id';

/** Die gemerkte Antwort nach einer Aenderung: weg, wenn von Hand geaendert, sonst wie gespeichert. */
function behaltenNach(
  herkunft: ReturnType<typeof flaechenherkunftBeimAendern>,
  e: Record<string, unknown>,
): Pick<Einheitszeile, 'wohnflaeche_behalten_m2' | 'wohnflaeche_behalten_abrechnung_m2' | 'wohnflaeche_behalten_beleg_id'> {
  if (herkunft.wohnflaeche_behalten_m2 !== undefined) {
    return { wohnflaeche_behalten_m2: null, wohnflaeche_behalten_abrechnung_m2: null, wohnflaeche_behalten_beleg_id: null };
  }
  return {
    wohnflaeche_behalten_m2: zahlOderNull(e.wohnflaeche_behalten_m2),
    wohnflaeche_behalten_abrechnung_m2: zahlOderNull(e.wohnflaeche_behalten_abrechnung_m2),
    wohnflaeche_behalten_beleg_id: (e.wohnflaeche_behalten_beleg_id as string | null | undefined) ?? null,
  };
}

/** Die Einheit, wie sie gespeichert ist, als Zeile fuer den `upsert`. */
function gespeicherteZeile(e: Record<string, unknown>): Einheitszeile {
  return {
    id: String(e.id),
    benutzer_id: String(e.benutzer_id),
    objekt_id: String(e.objekt_id),
    bezeichnung: String(e.bezeichnung ?? ''),
    wohnflaeche_m2: zahlOderNull(e.wohnflaeche_m2),
    miteigentumsanteil: zahlOderNull(e.miteigentumsanteil),
    wohnflaeche_herkunft: (e.wohnflaeche_herkunft as Einheitszeile['wohnflaeche_herkunft']) ?? null,
    wohnflaeche_aus_beleg_id: (e.wohnflaeche_aus_beleg_id as string | null | undefined) ?? null,
    wohnflaeche_still: (e.wohnflaeche_still as boolean | null | undefined) ?? null,
    wohnflaeche_bedenken: (e.wohnflaeche_bedenken as string[] | null | undefined) ?? null,
    ...behaltenNach({}, e),
  };
}

/**
 * Setzt Wohnflaeche und Miteigentumsanteil mehrerer Einheiten eines Objekts,
 * die Antwort auf `keine_wohnflaeche` und `keine_miteigentumsanteile` im
 * Schritt selbst (ADR 0374, ADR 0373 Punkt 1).
 *
 * Dieselben Regeln wie im Objektformular (`einheitsmaengelMitKennung`), und
 * die Herkunft der Flaeche wie dort (`flaechenherkunftBeimAendern`): wer sie
 * aendert, setzt sie von Hand. Fehlt ein Feld, bleibt der gespeicherte Wert.
 */
export async function setzeFlaechenUndAnteile(
  angemeldet: Angemeldet,
  objektId: string,
  rumpf: unknown,
): Promise<FlaechenUndAnteileGesetzt | MaengelGefunden | Fehler> {
  const gelesen = antwortenAus(rumpf, 'einheit_id', 'einheit');
  if ('ok' in gelesen) return gelesen;
  const { antworten, ids } = gelesen;

  const gespeichert = await angemeldet.client.from('einheit')
    .select(EINHEITSSPALTEN)
    .in('id', ids);
  if (gespeichert.error) return fehler('serverfehler', `Einheiten lesen: ${gespeichert.error.message}`);
  const nach = new Map((gespeichert.data as Record<string, unknown>[]).map((e) => [String(e.id), e]));

  const maengel: Mangel[] = [];
  const zeilen: Einheitszeile[] = [];
  for (const [i, a] of antworten.entries()) {
    const e = nach.get(ids[i]);
    if (!e) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' }, feldDerAntwort(i, 'einheit_id'));
    if (e.objekt_id !== objektId) {
      return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'einheit' }, feldDerAntwort(i, 'einheit_id'));
    }
    const bezeichnung = String(e.bezeichnung ?? '');
    const ort = bezeichnung.trim() ? { ort: bezeichnung.trim() } : {};
    if (a.wohnflaeche_m2 === undefined && a.miteigentumsanteil === undefined) {
      maengel.push(mangel('angabe_fehlt', { angabe: 'wohnflaeche_m2', ...ort }, feldDerAntwort(i, 'wohnflaeche_m2')));
      continue;
    }
    const zahlen: { wohnflaeche_m2: number | null; miteigentumsanteil: number | null } = {
      wohnflaeche_m2: zahlOderNull(e.wohnflaeche_m2),
      miteigentumsanteil: zahlOderNull(e.miteigentumsanteil),
    };
    let tauglich = true;
    for (const feld of ['wohnflaeche_m2', 'miteigentumsanteil'] as const) {
      const wert = a[feld];
      if (wert === undefined) continue;
      if (typeof wert !== 'number' || !Number.isFinite(wert)) {
        maengel.push(mangel('keine_zahl', { angabe: feld, ...ort }, feldDerAntwort(i, feld)));
        tauglich = false;
      } else zahlen[feld] = wert;
    }
    if (!tauglich) continue;
    const gefunden = einheitsmaengelMitKennung({ bezeichnung, ...zahlen }, { ort: bezeichnung, pfad: `${feldDerAntwort(i)}.` });
    if (gefunden.length > 0) {
      maengel.push(...gefunden);
      continue;
    }
    const herkunft = flaechenherkunftBeimAendern(zahlen, { wohnflaeche_m2: e.wohnflaeche_m2 });
    zeilen.push({
      id: ids[i],
      benutzer_id: String(e.benutzer_id),
      objekt_id: objektId,
      bezeichnung,
      ...zahlen,
      wohnflaeche_herkunft: herkunft.wohnflaeche_herkunft !== undefined
        ? herkunft.wohnflaeche_herkunft : (e.wohnflaeche_herkunft as Einheitszeile['wohnflaeche_herkunft']) ?? null,
      wohnflaeche_aus_beleg_id: herkunft.wohnflaeche_aus_beleg_id !== undefined
        ? herkunft.wohnflaeche_aus_beleg_id : (e.wohnflaeche_aus_beleg_id as string | null) ?? null,
      wohnflaeche_still: herkunft.wohnflaeche_still !== undefined
        ? herkunft.wohnflaeche_still : (e.wohnflaeche_still as boolean | null | undefined) ?? null,
      wohnflaeche_bedenken: herkunft.wohnflaeche_bedenken !== undefined
        ? herkunft.wohnflaeche_bedenken : (e.wohnflaeche_bedenken as string[] | null | undefined) ?? null,
      ...behaltenNach(herkunft, e),
    });
  }
  if (maengel.length > 0) return alsMaengel(maengel);

  const geschrieben = await angemeldet.client.from('einheit').upsert(zeilen, { onConflict: 'id' });
  if (geschrieben.error) return fehler('serverfehler', `Einheiten speichern: ${geschrieben.error.message}`);
  return {
    ok: true,
    einheiten: zeilen.map((z) => ({
      einheit_id: z.id,
      wohnflaeche_m2: z.wohnflaeche_m2,
      miteigentumsanteil: z.miteigentumsanteil,
      wohnflaeche_herkunft: z.wohnflaeche_herkunft,
    })),
  };
}

// --- Die abweichende Flaeche aus der eigenen Abrechnung ---------------------

const FLAECHENANTWORTEN = ['uebernehmen', 'behalten', 'eigene'] as const;
type Flaechenantwort = (typeof FLAECHENANTWORTEN)[number];

/**
 * Die Antworten auf den Hinweis `wohnflaeche_weicht_ab` in Schritt 1 der
 * Abrechnung (ADR 0385), je Einheit eine, ganz oder gar nicht (ADR 0374).
 *
 * Jede Antwort nennt die Abrechnung, deren Flaeche der Vermieter gesehen hat
 * (`beleg_id`). Der Server rechnet die Abweichungen des Hauses neu
 * (`flaechenabweichungenAus`) und nimmt nur eine an, die noch genau so
 * besteht; die Zahl aus der Abrechnung kommt nie aus der Anfrage.
 *
 * - `uebernehmen`: die Flaeche der Abrechnung wird die Wohnflaeche, mit der
 *   Herkunft `abrechnung` und dem Verweis, wie ein uebernommener Vorschlag
 *   (`uebernimmWohnflaeche`: nicht still, mit den Bedenken aus
 *   `flaechenvorschlaege`, hier ueber `ersetzendeVorschlaege`). Eine gemerkte
 *   Antwort faellt weg: es weicht nichts mehr ab.
 * - `behalten`: die Wohnflaeche bleibt mit ihrer Herkunft; gemerkt werden
 *   beide Zahlen und der Beleg (Migration 0133).
 * - `eigene`: die Zahl gilt wie im Objektformular (`flaechenherkunftBeimAendern`,
 *   dieselbe Pruefung `einheitsmaengelMitKennung`), auf Hundertstel gerundet.
 *   Weicht sie in der Rechnung weiter von der Abrechnung ab, ist sie zugleich
 *   behalten; sonst kaeme die Frage, die gerade beantwortet ist, sofort wieder.
 */
export async function beantworteFlaechenabweichungen(
  angemeldet: Angemeldet,
  objektId: string,
  rumpf: unknown,
): Promise<FlaechenabweichungenBeantwortet | MaengelGefunden | Fehler> {
  const gelesen = antwortenAus(rumpf, 'einheit_id', 'einheit');
  if ('ok' in gelesen) return gelesen;
  const { antworten, ids } = gelesen;

  const gespeichert = await angemeldet.client.from('einheit').select(EINHEITSSPALTEN).in('id', ids);
  if (gespeichert.error) return fehler('serverfehler', `Einheiten lesen: ${gespeichert.error.message}`);
  const nach = new Map((gespeichert.data as Record<string, unknown>[]).map((e) => [String(e.id), e]));
  for (const [i] of antworten.entries()) {
    const e = nach.get(ids[i]);
    if (!e) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' }, feldDerAntwort(i, 'einheit_id'));
    if (e.objekt_id !== objektId) {
      return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'einheit' }, feldDerAntwort(i, 'einheit_id'));
    }
  }

  // Die Abweichungen, wie sie jetzt bestehen: dieselbe Regel wie im Hinweis.
  // Mit den Lesungen fuer die Flaeche, wenn uebernommen wird: fuer die
  // Bedenken, wie am Hindernis `keine_wohnflaeche`.
  const uebernommen = ids.filter((_, i) => antworten[i].antwort === 'uebernehmen');
  const haus = await ladeAbrechnungenDesHauses(angemeldet, objektId, uebernommen.length > 0);
  if ('ok' in haus) return haus;
  const abweichungJeEinheit = new Map(flaechenabweichungenAus(haus).map((a) => [a.einheit_id, a]));
  // Was die Abrechnung jeder uebernehmenden Einheit mitbraechte, mit
  // denselben Bedenken wie `uebernimmWohnflaeche` (`flaechenvorschlaege`).
  const vorschlaege = await ersetzendeVorschlaege(angemeldet, haus, uebernommen);
  if (!Array.isArray(vorschlaege)) return vorschlaege;

  const maengel: Mangel[] = [];
  const zeilen: { zeile: Einheitszeile; antwort: Flaechenantwort; beleg_id: string }[] = [];
  for (const [i, a] of antworten.entries()) {
    const e = nach.get(ids[i])!;
    const bezeichnung = String(e.bezeichnung ?? '');
    const ort = bezeichnung.trim() ? { ort: bezeichnung.trim() } : {};
    const antwort = a.antwort as Flaechenantwort;
    if (typeof antwort !== 'string' || !FLAECHENANTWORTEN.includes(antwort)) {
      maengel.push(mangel('angabe_fehlt', { angabe: 'antwort', ...ort }, feldDerAntwort(i, 'antwort')));
      continue;
    }
    if (typeof a.beleg_id !== 'string' || !KENNUNG.test(a.beleg_id)) {
      maengel.push(mangel('angabe_fehlt', { angabe: 'beleg_id', ...ort }, feldDerAntwort(i, 'beleg_id')));
      continue;
    }
    const abw = abweichungJeEinheit.get(ids[i]);
    if (!abw || abw.beleg_id !== a.beleg_id) {
      maengel.push(mangel('wohnflaeche_abweichung_entfallen', ort, feldDerAntwort(i)));
      continue;
    }
    const bisher = gespeicherteZeile(e);
    const ohneAntwort = { wohnflaeche_behalten_m2: null, wohnflaeche_behalten_abrechnung_m2: null, wohnflaeche_behalten_beleg_id: null };
    const gemerkt = (eingetragenHundertstel: number) => ({
      wohnflaeche_behalten_m2: alsQuadratmeter(eingetragenHundertstel),
      wohnflaeche_behalten_abrechnung_m2: alsQuadratmeter(abw.abrechnung_hundertstel),
      wohnflaeche_behalten_beleg_id: abw.beleg_id,
    });

    if (antwort === 'uebernehmen') {
      const v = vorschlaege.find((x) => x.einheit_id === ids[i] && x.beleg_id === abw.beleg_id);
      if (!v) {
        maengel.push(mangel('wohnflaeche_abweichung_entfallen', ort, feldDerAntwort(i)));
        continue;
      }
      zeilen.push({
        antwort,
        beleg_id: a.beleg_id,
        zeile: {
          ...bisher,
          wohnflaeche_m2: alsQuadratmeter(abw.abrechnung_hundertstel),
          wohnflaeche_herkunft: 'abrechnung',
          wohnflaeche_aus_beleg_id: abw.beleg_id,
          wohnflaeche_still: false,
          wohnflaeche_bedenken: v.bedenken,
          ...ohneAntwort,
        },
      });
    } else if (antwort === 'behalten') {
      zeilen.push({ antwort, beleg_id: a.beleg_id, zeile: { ...bisher, ...gemerkt(abw.eingetragen_hundertstel) } });
    } else {
      const wert = a.wohnflaeche_m2;
      if (wert === undefined || wert === null) {
        maengel.push(mangel('angabe_fehlt', { angabe: 'wohnflaeche_m2', ...ort }, feldDerAntwort(i, 'wohnflaeche_m2')));
        continue;
      }
      if (typeof wert !== 'number' || !Number.isFinite(wert)) {
        maengel.push(mangel('keine_zahl', { angabe: 'wohnflaeche_m2', ...ort }, feldDerAntwort(i, 'wohnflaeche_m2')));
        continue;
      }
      // Erst die Hundertstel, dann genau diesen Wert speichern und merken: die
      // Spalte haelt zwei Stellen, eine dritte rundete Postgres still, und
      // gespeicherte und gemerkte Flaeche gingen auseinander. Eine Kennung fuer
      // „zu viele Stellen“ gibt es nicht; gerundet wird wie beim Lesen.
      const hundertstel = Math.round(wert * 100);
      const flaeche = hundertstel > 0 ? alsQuadratmeter(hundertstel) : Math.min(wert, 0);
      const gefunden = einheitsmaengelMitKennung(
        { bezeichnung, wohnflaeche_m2: flaeche, miteigentumsanteil: null },
        { ort: bezeichnung, pfad: `${feldDerAntwort(i)}.` },
      );
      if (gefunden.length > 0) {
        maengel.push(...gefunden);
        continue;
      }
      const herkunft = flaechenherkunftBeimAendern({ wohnflaeche_m2: flaeche }, { wohnflaeche_m2: e.wohnflaeche_m2 });
      zeilen.push({
        antwort,
        beleg_id: a.beleg_id,
        zeile: {
          ...bisher,
          wohnflaeche_m2: flaeche,
          ...herkunft,
          // Weicht sie in der Rechnung nicht mehr ab, ist nichts zu merken.
          ...(gleichInDerRechnung(hundertstel, abw.abrechnung_hundertstel) ? ohneAntwort : gemerkt(hundertstel)),
        } as Einheitszeile,
      });
    }
  }
  if (maengel.length > 0) return alsMaengel(maengel);

  const geschrieben = await angemeldet.client.from('einheit').upsert(zeilen.map((z) => z.zeile), { onConflict: 'id' });
  if (geschrieben.error) return fehler('serverfehler', `Einheiten speichern: ${geschrieben.error.message}`);
  return {
    ok: true,
    einheiten: zeilen.map(({ zeile: z, antwort, beleg_id }) => ({
      einheit_id: z.id,
      antwort,
      beleg_id,
      wohnflaeche_m2: z.wohnflaeche_m2 as number,
      wohnflaeche_herkunft: z.wohnflaeche_herkunft,
      wohnflaeche_aus_beleg_id: z.wohnflaeche_herkunft === 'abrechnung' ? z.wohnflaeche_aus_beleg_id : null,
      behalten: z.wohnflaeche_behalten_m2 !== null,
    })),
  };
}

// --- Der Schluessel je Kostenart --------------------------------------------

/** Das Jahr aus dem Pfad, vierstellig. */
function jahrAus(wert: unknown): number | null {
  const zahl = typeof wert === 'number' ? wert : typeof wert === 'string' && /^\d{4}$/.test(wert) ? Number(wert) : NaN;
  return Number.isInteger(zahl) && zahl >= 1900 && zahl <= 2200 ? zahl : null;
}

/**
 * Die Kostenzeilen einer Kostenart, die in der Abrechnung des Jahres zaehlen
 * und keinen Schluessel haben: genau die, die das Hindernis `kein_schluessel`
 * nennt. Rein. Dieselbe Regel und keine zweite: welche Zeile in den Zeitraum
 * faellt, entscheidet allein `ladeUndRechne` (Abfluss oder Leistung, ADR 0290,
 * ADR 0355).
 */
function zeilenOhneSchluessel(gruende: readonly Serverhindernis[], kostenartCode: string): string[] {
  const ids: string[] = [];
  for (const g of gruende) {
    if (g.art === 'kein_schluessel' && g.kostenart_code === kostenartCode && !ids.includes(g.position)) ids.push(g.position);
  }
  return ids;
}

/**
 * Setzt den Schluessel fuer alle Kostenzeilen einer Kostenart, die in der
 * Abrechnung des Jahres zaehlen und noch keinen haben. ADR 0374: „die Antwort
 * gilt fuer alle Zeilen dieser Kostenart im Zeitraum“; Zeilen mit einem
 * Schluessel bleiben, wie sie sind.
 *
 * Dieselben Regeln wie an der einzelnen Zeile (`aenderePosition` in
 * lib/server/bestaetigen.ts): die Maengel aus `positionsmaengel`, eine
 * Direktzuordnung braucht ihre Einheit, „laut Messdienst“ braucht an jeder
 * Zeile Betraege je Einheit, und die Herkunft wird `vermieter`. Bei einer
 * Kostenart mit Rueckfrage ist der Schluessel zugleich die Antwort (ADR 0317,
 * Punkt 5). Alle Zeilen bekommen dieselben Werte, also ein `update` mit
 * Filter; `umlageschluessel is null` im Filter laesst eine Zeile stehen, die
 * inzwischen einen bekommen hat.
 */
export async function setzeSchluesselJeKostenart(
  angemeldet: Angemeldet,
  objektId: string,
  jahrImPfad: unknown,
  rumpf: unknown,
): Promise<SchluesselJeKostenartGesetzt | MaengelGefunden | Fehler> {
  const jahr = jahrAus(jahrImPfad);
  if (jahr === null) return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'jahr' }, 'jahr');
  if (rumpf === null || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'umlageschluessel' }, 'umlageschluessel');
  }
  const r = rumpf as Record<string, unknown>;
  const code = typeof r.kostenart_code === 'string' ? r.kostenart_code.trim() : '';
  if (code === '') return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'kostenart_code' }, 'kostenart_code');
  const aenderung: Positionsaenderung = {
    ...(r.umlageschluessel !== undefined ? { umlageschluessel: r.umlageschluessel as Umlageschluessel } : {}),
    ...(r.umlagefaehig !== undefined ? { umlagefaehig: r.umlagefaehig as boolean } : {}),
    ...(r.einheit_id !== undefined ? { einheit_id: r.einheit_id as string } : {}),
  };
  const gefunden = positionsmaengel(aenderung);
  if (gefunden.length > 0) return alsSatzmaengel(gefunden);
  const neu: Umlageschluessel = aenderung.umlagefaehig === false ? 'nicht_umlagefaehig' : aenderung.umlageschluessel!;
  const einheitId = neu === 'direktzuordnung' ? aenderung.einheit_id ?? null : null;
  if (neu === 'direktzuordnung' && einheitId === null) {
    return alsSatzmaengel([DIREKTZUORDNUNG_OHNE_EINHEIT]);
  }
  const { client } = angemeldet;
  if (einheitId !== null) {
    if (!KENNUNG.test(einheitId)) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' }, 'einheit_id');
    const eigene = await client.from('einheit').select('id, objekt_id').eq('id', einheitId).maybeSingle();
    if (eigene.error) return fehler('serverfehler', `Einheit lesen: ${eigene.error.message}`);
    if (!eigene.data) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' }, 'einheit_id');
    if (eigene.data.objekt_id !== objektId) {
      return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'einheit' }, 'einheit_id');
    }
  }

  // Welche Zeilen: die, die die Abrechnung des Jahres als ohne Schluessel
  // nennt. Er schreibt nichts (ADR 0231).
  let gruende: Serverhindernis[];
  try {
    const befund = await ladeUndRechne(angemeldet, objektId, jahr);
    gruende = befund.ok ? [] : befund.gruende;
  } catch (e) {
    return fehler('serverfehler', `Abrechnung prüfen: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (gruende.some((g) => g.art === 'objekt_fehlt')) {
    return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  }
  const ids = zeilenOhneSchluessel(gruende, code);
  if (ids.length === 0) return absage('zustand_unmoeglich', 'frage_erledigt', {});

  // „Laut Messdienst“ verteilt nur mit Betraegen je Einheit, an jeder Zeile.
  if (neu === 'externe_abrechnung') {
    const je = await client.from('kostenposition_einheit').select('kostenposition_id').in('kostenposition_id', ids);
    if (je.error) return fehler('serverfehler', `Beträge je Einheit lesen: ${je.error.message}`);
    const mit = new Set((je.data as { kostenposition_id: string }[]).map((z) => String(z.kostenposition_id)));
    if (ids.some((id) => !mit.has(id))) return alsSatzmaengel([EXTERNE_OHNE_BETRAEGE]);
  }

  // Welche freigegebenen Fassungen das trifft (ADR 0287), wie an der
  // einzelnen Zeile: eine Zeile ohne Schluessel stand in keinem Ergebnis eines
  // Mieters, also nur die Jahre, in die sie jetzt hineinkommt.
  const zeilen = await client.from('kostenposition').select('id, beleg_id, objekt_id').in('id', ids);
  if (zeilen.error) return fehler('serverfehler', `Kostenzeilen lesen: ${zeilen.error.message}`);
  const hinein = new Set<number>();
  if (neu !== 'nicht_umlagefaehig') {
    for (const z of zeilen.data as { id: string; beleg_id: string; objekt_id: string }[]) {
      const jahre = await jahreDerZeile(angemeldet, { id: String(z.id), beleg_id: String(z.beleg_id), objekt_id: String(z.objekt_id) });
      if (!Array.isArray(jahre)) return jahre;
      for (const j of jahre) hinein.add(j);
    }
  }
  const getroffen = await ladeGetroffeneFassungen(angemeldet, objektId, ids, [...hinein]);
  if (!Array.isArray(getroffen)) return getroffen;

  const antwort = antwortZumSchluessel(code, neu);
  const gesetzt = await client.from('kostenposition')
    .update({
      umlageschluessel: neu,
      einheit_id: einheitId,
      schluessel_herkunft: 'vermieter',
      schluessel_durchgesehen_am: null,
      umlage_bestaetigt_am: null,
      ...(antwort !== null ? { klaerung_antwort: antwort } : {}),
    })
    .in('id', ids)
    .is('umlageschluessel', null)
    .select('id, beleg_id');
  if (gesetzt.error) return fehler('serverfehler', `Schlüssel speichern: ${gesetzt.error.message}`);
  const geschrieben = new Set((gesetzt.data as { id: string }[]).map((z) => String(z.id)));
  return {
    ok: true,
    kostenart_code: code,
    umlageschluessel: neu,
    positionen: ids.filter((id) => geschrieben.has(id)),
    freigegebene_fassungen: getroffen,
  };
}
