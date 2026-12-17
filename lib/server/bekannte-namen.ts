// Die Liste bekannter Namen je Account: lesen, merken, aendern, entfernen.
// ADR 0389, Migration 0134, Issues #910, #945, #918.
//
// Wer ein Name ist, entscheidet lib/beleg/bekannte-namen.ts; hier wird nur
// gelesen und geschrieben. Ein Name kommt nur ueber eine Antwort auf eine
// gestellte Frage in die Liste (lib/server/hinweisantworten.ts), nie frei:
// den Namen nimmt der Server aus dem Dokument, nicht aus der Anfrage
// (ADR 0256, Punkt 2 und 3). Aendern und Entfernen gehen ueber die Kennung.

import {
  findeName, gleicheNamenAb, istNamensrolle, type GemerkterName, type Namensrolle,
} from '../beleg/bekannte-namen.ts';
import {
  namensschluessel, ohneMieter, vergleicheVermieter, vermieterUndVertreter, vollerName,
  type Person, type Vermieterlesung, type Vermieterprofil,
} from '../beleg/personen.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { juengsteLesungen } from './vertragsordnung.ts';
import { SCHWELLE_KLAR } from '../vertrag.ts';
import type {
  BekannteNamen, BekannterName, BekannterNameEntfernt, BekannterNameGesetzt, Fehler, Namensabgleich,
} from '../vertrag.ts';

const SPALTEN = 'id, name, schluessel, rolle, erstellt_am, geaendert_am';

type Zeile = {
  id: string; name: string; schluessel: string; rolle: string; erstellt_am: string; geaendert_am: string;
};

/** Eine Zeile, wie der Abgleich sie braucht. Eine Rolle, die es nicht gibt, faellt weg. */
function gemerkt(z: Zeile): (GemerkterName & { erstellt_am: string }) | null {
  return istNamensrolle(z.rolle)
    ? { id: z.id, name: z.name, schluessel: z.schluessel, rolle: z.rolle, geaendert_am: z.geaendert_am, erstellt_am: z.erstellt_am }
    : null;
}

/** Ein Eintrag, wie er an die Oberflaeche geht. */
export function alsBekannterName(n: GemerkterName & { erstellt_am: string }): BekannterName {
  return { id: n.id, name: n.name, rolle: n.rolle, erstellt_am: n.erstellt_am, geaendert_am: n.geaendert_am };
}

/**
 * Alle Eintraege des Accounts, fuer den Abgleich. Laesst sich die Liste nicht
 * lesen, ist das ein Serverfehler; die Vorschlaege fangen ihn ab und fragen
 * dann wie ohne Liste.
 */
export async function ladeGemerkteNamen(angemeldet: Angemeldet): Promise<(GemerkterName & { erstellt_am: string })[] | Fehler> {
  const zeilen = await angemeldet.client.from('bekannter_name').select(SPALTEN);
  if (zeilen.error) return fehler('serverfehler', `Bekannte Namen lesen: ${zeilen.error.message}`);
  return ((zeilen.data ?? []) as Zeile[]).map(gemerkt).filter((n) => n !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Die Liste fuer die Oberflaeche, `GET /api/bekannte-namen`. */
export async function listeBekannteNamen(angemeldet: Angemeldet): Promise<BekannteNamen> {
  const namen = await ladeGemerkteNamen(angemeldet);
  if (!Array.isArray(namen)) return namen;
  return { ok: true, namen: namen.map(alsBekannterName) };
}

/**
 * Merkt einen Namen mit seiner Rolle. Steht er mit demselben Schluessel in
 * der Liste, bekommt jener Eintrag die neue Rolle, und sein Name bleibt.
 * Sonst entsteht ein neuer, auch wenn ein aehnlicher dasteht: „Hans Maier“
 * aendert nie die Rolle von „Hans Meier“ (Durchsicht von C1, Befund 2).
 *
 * Aufgerufen nur aus `beantworteHinweis`, mit dem Namen, den der Vorschlag
 * selbst gelesen hat.
 */
export async function merkeName(
  angemeldet: Angemeldet,
  name: string,
  rolle: Namensrolle,
): Promise<{ ok: true; name: BekannterName } | Fehler> {
  const schluessel = namensschluessel(name);
  if (schluessel === '') return absage('zustand_unmoeglich', 'frage_erledigt', {});

  const namen = await ladeGemerkteNamen(angemeldet);
  if (!Array.isArray(namen)) return namen;
  const vorhanden = findeName(name, namen).genau;
  if (vorhanden) {
    const ergebnis = await angemeldet.client.from('bekannter_name')
      .update({ rolle }).eq('id', vorhanden.id).select(SPALTEN).maybeSingle();
    if (ergebnis.error) return fehler('serverfehler', `Bekannten Namen ändern: ${ergebnis.error.message}`);
    const z = ergebnis.data ? gemerkt(ergebnis.data as Zeile) : null;
    if (!z) return absage('zustand_unmoeglich', 'gibt_es_nicht_mehr', { gegenstand: 'name' });
    return { ok: true, name: alsBekannterName(z) };
  }

  // `upsert` auf den Schluessel: kommt dieselbe Antwort zweimal gleichzeitig,
  // entsteht ein Eintrag und nicht ein Fehler.
  const ergebnis = await angemeldet.client.from('bekannter_name')
    .upsert({ benutzer_id: angemeldet.benutzerId, name: name.trim(), schluessel, rolle }, { onConflict: 'benutzer_id,schluessel' })
    .select(SPALTEN).single();
  if (ergebnis.error) return fehler('serverfehler', `Bekannten Namen merken: ${ergebnis.error.message}`);
  const z = gemerkt(ergebnis.data as Zeile);
  if (!z) return fehler('serverfehler', 'Bekannten Namen merken: die Rolle kam nicht zurück.');
  return { ok: true, name: alsBekannterName(z) };
}

/** Eine andere Rolle fuer einen Eintrag, `PUT /api/bekannte-namen/[id]` mit `{ rolle }`. */
/** Eine Kennung, wie die Datenbank sie fuehrt. Alles andere gibt es nicht (sonst antwortete sie mit einem Fehler). */
const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function aendereBekanntenNamen(
  angemeldet: Angemeldet,
  id: string,
  eingabe: unknown,
): Promise<BekannterNameGesetzt> {
  if (!KENNUNG.test(id)) return absage('name_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'name' });
  const rolle = (eingabe as { rolle?: unknown } | null)?.rolle;
  if (!istNamensrolle(rolle)) return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'antwort' }, 'rolle');
  const ergebnis = await angemeldet.client.from('bekannter_name')
    .update({ rolle }).eq('id', id).select(SPALTEN).maybeSingle();
  if (ergebnis.error) return fehler('serverfehler', `Bekannten Namen ändern: ${ergebnis.error.message}`);
  const z = ergebnis.data ? gemerkt(ergebnis.data as Zeile) : null;
  if (!z) return absage('name_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'name' });
  return { ok: true, name: alsBekannterName(z) };
}

/**
 * Entfernt einen Eintrag, `DELETE /api/bekannte-namen/[id]`. Danach fragt
 * jedes Dokument mit diesem Namen wieder.
 */
export async function entferneBekanntenNamen(angemeldet: Angemeldet, id: string): Promise<BekannterNameEntfernt> {
  if (!KENNUNG.test(id)) return absage('name_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'name' });
  const ergebnis = await angemeldet.client.from('bekannter_name').delete().eq('id', id).select('id');
  if (ergebnis.error) return fehler('serverfehler', `Bekannten Namen entfernen: ${ergebnis.error.message}`);
  if ((ergebnis.data ?? []).length === 0) return absage('name_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'name' });
  return { ok: true, id };
}

// --- Der Abgleich am Dokument -----------------------------------------------

/** Welches Dokument gemeint ist, fuer das Fenster (#910, Lasse: „datei mieter und addresse“). */
export type Dokumentangaben = Pick<Namensabgleich, 'datei' | 'mieter' | 'anschrift' | 'lage'>;

const text = (w: unknown): string => (typeof w === 'string' ? w.trim() : '');

/** Die Anschrift eines Objekts als eine Zeile: „Straße Nr, PLZ Ort“, soweit gelesen. Null ohne jede Angabe. Rein. */
export function anschriftzeile(strasse: unknown, hausnummer: unknown, plz: unknown, ort: unknown): string | null {
  const vorn = `${text(strasse)} ${text(hausnummer)}`.trim();
  const hinten = `${text(plz)} ${text(ort)}`.trim();
  return [vorn, hinten].filter((t) => t !== '').join(', ') || null;
}

/** Die Mieter als Namen, ohne die leeren. Rein. */
export function mieternamen(mieter: readonly Pick<Person, 'vorname' | 'nachname'>[]): string[] {
  return mieter.map((m) => vollerName(m)).filter((n) => n !== '');
}

/** Der Name aus den Profildaten, wie das Fenster ihn nennt: Anzeigename, sonst Gesellschaft, sonst Vor- und Familienname. */
export function profilnameAus(profil: Vermieterprofil | null | undefined): string | null {
  return text(profil?.anzeigename) || text(profil?.gesellschaft_name)
    || `${text(profil?.vorname)} ${text(profil?.nachname)}`.trim() || null;
}

/**
 * Wer der Name auf einem Dokument ist: der Vermieter im Vertrag oder der
 * Absender einer eigenen Abrechnung. ADR 0389. Rein.
 *
 * - Der Vertreter („vertreten durch …“, „… fuer …“) wird abgetrennt und
 *   genannt, nicht still verworfen (#945); verglichen wird der Vertretene.
 * - Ein Mieter desselben Dokuments ist nie der Vermieter (`ohneMieter`).
 * - Stand der Name nur im Aufdruck des Vordrucks (`vordruck`), gibt es
 *   nichts zu vergleichen: der Verlag ist nie der Vermieter (#910, Notiz 6).
 * - Sonst gegen Profildaten und Liste (`gleicheNamenAb`).
 */
export function namensabgleichAus(e: {
  wortlaut: unknown;
  profil: Vermieterprofil | null;
  namen: readonly GemerkterName[];
  lesung?: Vermieterlesung | null;
  mieter?: readonly Pick<Person, 'vorname' | 'nachname'>[];
  vordruck?: boolean;
  dokument: Dokumentangaben;
}): { abgleich: Namensabgleich; eintrag: GemerkterName | null } {
  const wortlaut = text(e.wortlaut) || null;
  const mieter = e.mieter ?? [];
  const zerlegt = vermieterUndVertreter(wortlaut);
  const gelesen = e.vordruck ? null : ohneMieter(zerlegt.vermieter, mieter) || null;
  const vertreter = !e.vordruck && zerlegt.vertreter ? ohneMieter(zerlegt.vertreter, mieter) || null : null;
  const { ergebnis, eintrag, aehnlich } = gelesen === null
    ? { ergebnis: null, eintrag: null, aehnlich: null }
    : gleicheNamenAb(gelesen, e.profil, e.namen, e.lesung ?? null);
  return {
    eintrag,
    abgleich: {
      ergebnis,
      gelesen,
      wortlaut,
      vertreter,
      vertreter_wie_profil: vertreter === null ? null : vergleicheVermieter(vertreter, e.profil)?.passt ?? null,
      vertreter_rolle: vertreter === null ? null : findeName(vertreter, e.namen).genau?.rolle ?? null,
      profilname: profilnameAus(e.profil),
      rolle: eintrag?.rolle ?? null,
      name_id: eintrag?.id ?? null,
      vorbelegung: aehnlich === null ? null : { name_id: aehnlich.id, name: aehnlich.name, rolle: aehnlich.rolle },
      nicht_meins: ergebnis === 'bekannt' && eintrag?.rolle === 'fremd',
      vordruck: e.vordruck === true,
      ...e.dokument,
    },
  };
}

// --- Fremde Vertraege (ADR 0389) ----------------------------------------------

/** Was es braucht, um einen Vermieter einzuordnen: die Namen der Profildaten und die Liste. */
export type Namenslage = { profil: Vermieterprofil | null; namen: GemerkterName[] };

/**
 * Profildaten und Liste in einem Zug. Laesst sich eines nicht lesen, fehlt
 * es: dann wird nichts als fremd eingeordnet, im Zweifel nicht (ADR 0227).
 */
export async function ladeNamenslage(angemeldet: Angemeldet): Promise<Namenslage> {
  const [profil, namen] = await Promise.all([
    angemeldet.client.from('profil')
      .select('anzeigename, gesellschaft_name, vorname, nachname').eq('id', angemeldet.benutzerId).maybeSingle(),
    ladeGemerkteNamen(angemeldet),
  ]);
  return {
    profil: profil.error ? null : (profil.data as Vermieterprofil | null) ?? null,
    namen: Array.isArray(namen) ? namen : [],
  };
}

const OHNE_DOKUMENT: Dokumentangaben = { datei: null, mieter: [], anschrift: null, lage: null };

/**
 * Ob der Vermieter eines gelesenen Vertrags laut Liste jemand anderes ist
 * (`fremd`) und nicht zu den Profildaten passt. Dann steht der Vertrag im
 * Archiv, und aus ihm entsteht kein Mietverhaeltnis (ADR 0389). Von selbst
 * kommt nichts dorthin: nur, weil der Vermieter den Namen so beantwortet hat.
 * Rein.
 */
export function vertragIstFremd(
  vermieter: unknown,
  mieter: readonly Pick<Person, 'vorname' | 'nachname'>[],
  lage: Namenslage,
  lesung: Vermieterlesung | null = null,
): boolean {
  if (!lage.namen.some((n) => n.rolle === 'fremd')) return false;
  return namensabgleichAus({
    wortlaut: vermieter, profil: lage.profil, namen: lage.namen, mieter, lesung, dokument: OHNE_DOKUMENT,
  }).abgleich.nicht_meins;
}

/**
 * Ob die juengste Lesung eines Vertrags einen Vermieter nennt, den die Liste
 * als fremd fuehrt. Die Mieter und die Sicherheit des Vermieterfeldes kommen
 * aus derselben Lesung, mit derselben Schwelle wie im Vertragsvorschlag:
 * Vorschlag, Vertragsordnung, Archiv und Uebernahme urteilen gleich
 * (Durchsicht von C1, Befund 8). Rein.
 */
export function lesungIstFremd(
  lesung: {
    vorschlag: unknown; roh: Record<string, unknown>; verankerung?: Record<string, { minimum?: number | null }> | null;
  } | null | undefined,
  lage: Namenslage,
): boolean {
  const v = lesung?.vorschlag as { form?: unknown } | null | undefined;
  if (!lesung || !v || v.form !== 'mietvertrag') return false;
  const liste = Array.isArray(lesung.roh.mieter) ? (lesung.roh.mieter as Record<string, unknown>[]) : [];
  const mieter = liste.map((m) => ({
    vorname: typeof m?.vorname === 'string' ? m.vorname : null,
    nachname: typeof m?.nachname === 'string' ? m.nachname : null,
  }));
  const sicherheit = lesung.verankerung?.vermieter?.minimum ?? null;
  // Der Vermieter steht in der Rohfassung, nicht im geprueften Vertrag: von
  // dort nimmt ihn auch der Vertragsvorschlag (AUS_DER_ROHFASSUNG in
  // lib/server/vertragsvorschlag.ts). Bis zur CI von #1232 stand hier
  // `vorschlag.vermieter`, das es nicht gibt, und kein Vertrag galt je als fremd.
  return vertragIstFremd(lesung.roh.vermieter, mieter, lage, { sicherheit, schwelle: SCHWELLE_KLAR });
}

/**
 * Welche dieser Vertragskoepfe einem anderen Vermieter gehoeren (ADR 0389,
 * Punkt 9): fuer jede Stelle, die offene Vertraege zaehlt oder anbietet. Ohne
 * einen Eintrag `fremd` in der Liste kostet es eine Abfrage und liest keine
 * Lesung.
 */
export async function fremdeKoepfe(angemeldet: Angemeldet, koepfe: readonly string[]): Promise<Set<string> | Fehler> {
  if (koepfe.length === 0) return new Set();
  const lage = await ladeNamenslage(angemeldet);
  if (!lage.namen.some((n) => n.rolle === 'fremd')) return new Set();
  const lesungen = await juengsteLesungen(angemeldet, koepfe);
  if (!(lesungen instanceof Map)) return lesungen;
  return new Set(koepfe.filter((k) => lesungIstFremd(lesungen.get(k), lage)));
}
