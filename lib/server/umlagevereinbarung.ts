// Was der Mietvertrag zur Umlage vereinbart, am Mietverhaeltnis, und die
// Antwort des Vermieters auf eine Kostenart, die er nicht vereinbart.
// ADR 0433, Migration 0147.
//
// Drei Wege schreiben:
// - die Uebernahme eines Mietvertrags (`setzeUmlageAusVertrag`): Art und
//   Einzelliste aus der Lesung;
// - der Vermieter setzt die Art selbst (`setzeUmlagevereinbarung`), auch
//   `keine`, die die Lesung nie setzt;
// - der Vermieter antwortet auf das Hindernis `umlage_nicht_vereinbart`
//   (`beantworteUmlage`), nur bei bekannter Vereinbarung. Bei unbekannter
//   schreibt allein die Vertragsfrage an der Rechnung (ADR 0495, Punkt 4).
// Aendert sich die Vereinbarung, entfallen die Antworten des Vermieters an
// diesem Mietverhaeltnis (ADR 0433, Punkt 4).

import { absage, fehler, type Angemeldet } from './supabase.ts';
import {
  UMLAGEVEREINBARUNGSARTEN, nichtVereinbart,
  type Umlagedeutung, type Umlagevereinbarungsart, type Vereinbarungszeile,
} from '../umlagevereinbarung.ts';
import type { Vertragsmietverhaeltnis } from '../vertragsklausel.ts';
import type { Fehler, Umlagestand } from '../vertrag.ts';

/** Die Kennungen der Katalogkostenarten zu ihren Codes. Unbekannte fehlen. */
export async function kostenartIds(angemeldet: Angemeldet, codes: readonly string[]): Promise<Map<string, string> | Fehler> {
  if (codes.length === 0) return new Map();
  const arten = await angemeldet.client.from('kostenart').select('id, code')
    .in('code', [...codes]).is('benutzer_id', null).order('code');
  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  return new Map(arten.data.map((a) => [String(a.code), String(a.id)]));
}

/** Art und Zeilen eines Mietverhaeltnisses, wie die Antwort sie nennt. */
export async function ladeUmlagestand(angemeldet: Angemeldet, mietverhaeltnisId: string): Promise<Umlagestand | Fehler> {
  const { client } = angemeldet;
  const mv = await client.from('mietverhaeltnis').select('id, umlagevereinbarung').eq('id', mietverhaeltnisId).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  if (!mv.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis');
  const zeilen = await client.from('mietverhaeltnis_kostenart')
    .select('kostenart_id, quelle, umlegen, wortlaut, beantwortet_am')
    .eq('mietverhaeltnis_id', mietverhaeltnisId).order('kostenart_id');
  if (zeilen.error) return fehler('serverfehler', `Umlagevereinbarung lesen: ${zeilen.error.message}`);
  const ids = [...new Set(zeilen.data.map((z) => String(z.kostenart_id)))];
  const arten = ids.length === 0 ? { data: [], error: null }
    : await client.from('kostenart').select('id, code').in('id', ids).order('id');
  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  const codeVon = new Map(arten.data.map((a) => [String(a.id), String(a.code)]));
  return {
    ok: true,
    mietverhaeltnis_id: mietverhaeltnisId,
    umlagevereinbarung: (mv.data.umlagevereinbarung as Umlagevereinbarungsart | null) ?? null,
    kostenarten: zeilen.data
      .map((z) => ({
        kostenart_code: codeVon.get(String(z.kostenart_id)) ?? '',
        quelle: z.quelle as 'vertrag' | 'vermieter',
        umlegen: Boolean(z.umlegen),
        wortlaut: (z.wortlaut as string | null) ?? null,
        beantwortet_am: (z.beantwortet_am as string | null) ?? null,
      }))
      .sort((a, b) => (a.kostenart_code < b.kostenart_code ? -1 : a.kostenart_code > b.kostenart_code ? 1 : 0)),
  };
}

/**
 * Setzt aus der Lesung eines Mietvertrags die Art und die Einzelliste
 * (ADR 0433, Punkt 2 und 3). Ersetzt, was vorher am Mietverhaeltnis stand,
 * samt den Antworten des Vermieters. Eine unbekannte Art (leere Lesung) setzt
 * nichts und laesst stehen, was da ist.
 */
export async function setzeUmlageAusVertrag(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  deutung: Umlagedeutung,
): Promise<Fehler | null> {
  if (deutung.art === null) return null;
  const { client } = angemeldet;
  const ids = await kostenartIds(angemeldet, deutung.kostenarten.map((k) => k.code));
  if (!(ids instanceof Map)) return ids;

  const art = await client.from('mietverhaeltnis').update({ umlagevereinbarung: deutung.art }).eq('id', mietverhaeltnisId);
  if (art.error) return fehler('serverfehler', `Umlagevereinbarung setzen: ${art.error.message}`);
  const weg = await client.from('mietverhaeltnis_kostenart').delete().eq('mietverhaeltnis_id', mietverhaeltnisId);
  if (weg.error) return fehler('serverfehler', `Umlagevereinbarung ersetzen: ${weg.error.message}`);
  const neu = deutung.kostenarten
    .filter((k) => ids.has(k.code))
    .map((k) => ({ mietverhaeltnis_id: mietverhaeltnisId, kostenart_id: ids.get(k.code)!, quelle: 'vertrag', umlegen: true, wortlaut: k.wortlaut.slice(0, 500) }));
  if (neu.length > 0) {
    const geschrieben = await client.from('mietverhaeltnis_kostenart').insert(neu);
    if (geschrieben.error) return fehler('serverfehler', `Einzelliste schreiben: ${geschrieben.error.message}`);
  }
  return null;
}

/**
 * Der Vermieter setzt die Art selbst (ADR 0433, Punkt 1 und 4). Aendert sie
 * sich, entfallen seine Antworten. Die Einzelliste aus dem Vertrag entfaellt
 * mit, wenn die Art nicht mehr `einzeln` ist: sonst saesse unter `keine`
 * eine Antwort auf derselben Zeile (eine je Mietverhaeltnis und Kostenart,
 * Migration 0001) und loeschte den Wortlaut des Vertrags.
 */
export async function setzeUmlagevereinbarung(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  rumpf: unknown,
): Promise<Umlagestand | Fehler> {
  const art = (rumpf as { umlagevereinbarung?: unknown } | null)?.umlagevereinbarung;
  if (art !== null && !UMLAGEVEREINBARUNGSARTEN.includes(art as Umlagevereinbarungsart)) {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'antwort' }, 'umlagevereinbarung');
  }
  const vorher = await ladeUmlagestand(angemeldet, mietverhaeltnisId);
  if (!vorher.ok) return vorher;
  if (vorher.umlagevereinbarung === art) return vorher;

  const { client } = angemeldet;
  const gesetzt = await client.from('mietverhaeltnis').update({ umlagevereinbarung: art as Umlagevereinbarungsart | null })
    .eq('id', mietverhaeltnisId);
  if (gesetzt.error) return fehler('serverfehler', `Umlagevereinbarung setzen: ${gesetzt.error.message}`);
  const weg = art === 'einzeln'
    ? await client.from('mietverhaeltnis_kostenart').delete().eq('mietverhaeltnis_id', mietverhaeltnisId).eq('quelle', 'vermieter')
    : await client.from('mietverhaeltnis_kostenart').delete().eq('mietverhaeltnis_id', mietverhaeltnisId);
  if (weg.error) return fehler('serverfehler', `Antworten entfernen: ${weg.error.message}`);
  return ladeUmlagestand(angemeldet, mietverhaeltnisId);
}

/**
 * Die Antworten auf `umlage_nicht_vereinbart`: je Kostenart umlegen oder
 * nicht. Alle oder keine (ADR 0374). Eine Kostenart, die der Vertrag schon
 * vereinbart, braucht keine Antwort und wird abgewiesen. Bei unbekannter
 * Vereinbarung gibt es das Hindernis nicht (ADR 0433); dort nimmt die Antwort
 * nur die Rechnung an, die weiss, ob gefragt war (ADR 0495, Punkt 4).
 */
export async function beantworteUmlage(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  rumpf: unknown,
): Promise<Umlagestand | Fehler> {
  const antworten = (rumpf as { antworten?: unknown } | null)?.antworten;
  if (!Array.isArray(antworten) || antworten.length === 0
    || !antworten.every((a) => a !== null && typeof a === 'object'
      && typeof (a as { kostenart_code?: unknown }).kostenart_code === 'string'
      && typeof (a as { umlegen?: unknown }).umlegen === 'boolean')) {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'antworten' }, 'antworten');
  }
  const liste = antworten as { kostenart_code: string; umlegen: boolean }[];
  const codes = [...new Set(liste.map((a) => a.kostenart_code))];
  if (codes.length !== liste.length) return absage('rumpf_ungueltig', 'doppelt_beantwortet', { gegenstand: 'position' }, 'antworten');

  const vorher = await ladeUmlagestand(angemeldet, mietverhaeltnisId);
  if (!vorher.ok) return vorher;
  const ids = await kostenartIds(angemeldet, codes);
  if (!(ids instanceof Map)) return ids;
  const unbekannt = codes.filter((c) => !ids.has(c));
  if (unbekannt.length > 0) return absage('rumpf_ungueltig', 'kostenart_nicht_zugeordnet', { bezeichnung: unbekannt[0] }, 'antworten');
  // Bei unbekannter Vereinbarung fragt hier niemand: die Abrechnung nur bei
  // `einzeln` und `keine` (ADR 0433), die Rechnung ueber die eigene Route
  // (ADR 0495, Punkt 4). Eine Antwort von hier waere eine Auskunft ueber den
  // Mietvertrag ohne gestellte Frage.
  if (vorher.umlagevereinbarung === null) return absage('zustand_unmoeglich', 'frage_erledigt', {}, 'antworten');
  const zeilen: Vereinbarungszeile[] = vorher.kostenarten.map((k) => ({ code: k.kostenart_code, quelle: k.quelle, umlegen: k.umlegen }));
  // Gefragt ist nur, was nicht vereinbart ist; eine schon gegebene Antwort
  // darf geaendert werden.
  const offen = nichtVereinbart(vorher.umlagevereinbarung, zeilen.filter((z) => z.quelle === 'vertrag'), codes).offen;
  const ausDemVertrag = new Set(zeilen.filter((z) => z.quelle === 'vertrag').map((z) => z.code));
  const vereinbart = codes.filter((c) => !offen.includes(c) || ausDemVertrag.has(c));
  if (vereinbart.length > 0) {
    // Vereinbart oder nie gefragt: die Frage gibt es nicht (mehr).
    return absage('zustand_unmoeglich', 'frage_erledigt', {}, 'antworten');
  }

  const jetzt = new Date().toISOString();
  const geschrieben = await angemeldet.client.from('mietverhaeltnis_kostenart').upsert(
    liste.map((a) => ({
      mietverhaeltnis_id: mietverhaeltnisId, kostenart_id: ids.get(a.kostenart_code)!,
      quelle: 'vermieter', umlegen: a.umlegen, wortlaut: null, beantwortet_am: jetzt,
    })),
    { onConflict: 'mietverhaeltnis_id,kostenart_id' },
  );
  if (geschrieben.error) return fehler('serverfehler', `Antworten speichern: ${geschrieben.error.message}`);
  return ladeUmlagestand(angemeldet, mietverhaeltnisId);
}

/**
 * Fuer die Abrechnung: je Mietverhaeltnis die Art und die Zeilen mit Code.
 * Ein Mietverhaeltnis ohne Zeilen steht mit leerer Liste da.
 */
export async function ladeVereinbarungen(
  angemeldet: Angemeldet,
  mietverhaeltnisse: readonly { id: string; umlagevereinbarung: string | null }[],
): Promise<Map<string, { art: Umlagevereinbarungsart | null; zeilen: Vereinbarungszeile[] }>> {
  const ergebnis = new Map(mietverhaeltnisse.map((m) => [m.id, {
    art: (m.umlagevereinbarung as Umlagevereinbarungsart | null) ?? null, zeilen: [] as Vereinbarungszeile[],
  }]));
  // Alle, nicht nur `einzeln` und `keine`: eine Antwort an der Rechnung kann
  // auch bei unbekannter Vereinbarung stehen (ADR 0482, Punkt 6).
  const mitArt = mietverhaeltnisse.map((m) => m.id);
  if (mitArt.length === 0) return ergebnis;
  const zeilen = await angemeldet.client.from('mietverhaeltnis_kostenart')
    .select('mietverhaeltnis_id, kostenart_id, quelle, umlegen').in('mietverhaeltnis_id', mitArt)
    .order('mietverhaeltnis_id').order('kostenart_id');
  if (zeilen.error) throw new Error(`Umlagevereinbarung lesen: ${zeilen.error.message}`);
  const ids = [...new Set(zeilen.data.map((z) => String(z.kostenart_id)))];
  const arten = ids.length === 0 ? { data: [], error: null }
    : await angemeldet.client.from('kostenart').select('id, code').in('id', ids).order('id');
  if (arten.error) throw new Error(`Kostenarten lesen: ${arten.error.message}`);
  const codeVon = new Map(arten.data.map((a) => [String(a.id), String(a.code)]));
  for (const z of zeilen.data) {
    ergebnis.get(String(z.mietverhaeltnis_id))?.zeilen.push({
      code: codeVon.get(String(z.kostenart_id)) ?? '', quelle: z.quelle as 'vertrag' | 'vermieter', umlegen: Boolean(z.umlegen),
    });
  }
  return ergebnis;
}

/**
 * Fuer die Vorbelegung einer Rechnung: die Mietverhaeltnisse eines Hauses mit
 * Einheit, Laufzeit, Vereinbarung, Zeilen samt Wortlaut und Mietvertrag
 * (ADR 0482). Leer ohne Haus; wirft nicht, sondern gibt leer zurueck, denn
 * eine Absage der Vorbelegung waere schlimmer als kein Vorschlag.
 */
export async function ladeVertragsbestand(angemeldet: Angemeldet, objektId: string | null): Promise<Vertragsmietverhaeltnis[]> {
  if (objektId === null) return [];
  const { client } = angemeldet;
  const einheiten = await client.from('einheit').select('id, bezeichnung').eq('objekt_id', objektId).order('id');
  if (einheiten.error || einheiten.data.length === 0) return [];
  const name = new Map(einheiten.data.map((e) => [String(e.id), String(e.bezeichnung ?? '')]));
  const mvs = await client.from('mietverhaeltnis')
    .select('id, einheit_id, beginn, ende, umlagevereinbarung, beleg_id')
    .in('einheit_id', [...name.keys()]).order('id');
  if (mvs.error || mvs.data.length === 0) return [];
  const zeilen = await client.from('mietverhaeltnis_kostenart')
    .select('mietverhaeltnis_id, kostenart_id, quelle, umlegen, wortlaut')
    .in('mietverhaeltnis_id', mvs.data.map((m) => String(m.id))).order('mietverhaeltnis_id').order('kostenart_id');
  if (zeilen.error) return [];
  const ids = [...new Set(zeilen.data.map((z) => String(z.kostenart_id)))];
  const arten = ids.length === 0 ? { data: [], error: null }
    : await client.from('kostenart').select('id, code').in('id', ids).order('id');
  if (arten.error) return [];
  const codeVon = new Map(arten.data.map((a) => [String(a.id), String(a.code)]));
  return mvs.data.map((m) => ({
    id: String(m.id),
    einheit_id: String(m.einheit_id),
    einheit: name.get(String(m.einheit_id)) ?? '',
    beginn: String(m.beginn),
    ende: (m.ende as string | null) ?? null,
    art: (m.umlagevereinbarung as Umlagevereinbarungsart | null) ?? null,
    beleg_id: (m.beleg_id as string | null) ?? null,
    zeilen: zeilen.data.filter((z) => String(z.mietverhaeltnis_id) === String(m.id)).map((z) => ({
      code: codeVon.get(String(z.kostenart_id)) ?? '',
      quelle: z.quelle as 'vertrag' | 'vermieter',
      umlegen: Boolean(z.umlegen),
      wortlaut: (z.wortlaut as string | null) ?? null,
    })),
  }));
}
