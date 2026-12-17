// Heizkosten direkt an den Versorger: was die Abrechnung aus den beiden
// Angaben an der Einheit und der Antwort am Mietverhaeltnis macht. ADR 0487,
// Issue #1651, Migration 0157.
//
// Gerechnet wird hier nichts. Den Kreis der Einheiten je Kostenzeile wendet
// der Rechenkern an (`Kostenzeile.kreis`, lib/abrechnung/abrechnung.ts); hier
// entstehen die Fragen, Hinweise und die Liste, was ein Mietverhaeltnis nach
// seiner Antwort nicht traegt. Bis auf `beantworteThermeWartung` alles rein:
// die Abrechnung reicht hinein, was sie ohnehin gelesen hat.

import { centZuEuro } from '../geld-text.ts';
import { mangel, satzZu, type Mangel } from '../meldungen.ts';
import type { Umlageschluessel } from '../katalog.ts';
import type { Kostenzeile } from '../abrechnung/abrechnung.ts';
import { imKreis, nurEinKreis, type Versorgungskreis } from '../abrechnung/abrechnung.ts';
import {
  KOSTEN_DER_EIGENEN_THERME, anZentralheizung, istThermeWartung, kreisDerKostenart, warmwasserZentral,
  type ThermeWartung,
} from '../zentralanlage.ts';
import type { Abrechnungshinweis, Fehler, Serverhindernis, Thermewartungsstand } from '../vertrag.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

/** Was die Pruefung von einer Einheit braucht. */
export type Heizungseinheit = {
  id: string;
  bezeichnung: string | null;
  an_zentralheizung?: boolean | null;
  warmwasser_zentral?: boolean | null;
};

/** Was die Pruefung von einem Mietverhaeltnis braucht. */
export type Heizungsmietverhaeltnis = {
  id: string;
  einheit_id: string;
  beginn: string;
  ende: string | null;
  wartung_eigene_therme?: string | null;
};

/** Eine Kostenposition, die in diesem Lauf zaehlt. */
export type Heizungsposition = {
  id: string;
  beleg_id: string;
  code: string;
  bezeichnung: string | null;
  lieferant: string | null;
  schluessel: Umlageschluessel | null;
  einheit_id: string | null;
  /** Die Einheiten mit einem Anteil ueber 0 bei einer Direktzuordnung an mehrere (ADR 0357). */
  anteile_einheiten?: readonly string[];
  betrag_cent: number;
};

/** Eine Stufe der Vorauszahlung, nur die Heizkosten. */
export type Heizungsstufe = { mietverhaeltnis_id: string; gueltig_ab: string; heizkosten_cent: number };

/** Die Schluessel, bei denen der Kreis gilt; dieselben wie im Kern. */
const NACH_GROESSE: ReadonlySet<string> = new Set(['wohnflaeche', 'einheiten', 'miteigentumsanteile', 'verbrauch', 'personen']);

/** Die Angaben einer Einheit in der Form des Kerns. */
function alsKern(e: Heizungseinheit): { zentralheizung: boolean; warmwasserZentral: boolean } {
  return { zentralheizung: anZentralheizung(e), warmwasserZentral: warmwasserZentral(e) };
}

/** Ob eine Position einer Einheit direkt zugeordnet ist, allein oder mit Anteil. */
function trifftEinheit(p: Pick<Heizungsposition, 'schluessel' | 'einheit_id' | 'anteile_einheiten'>, einheitId: string): boolean {
  if (p.schluessel !== 'direktzuordnung') return false;
  return p.einheit_id === einheitId || (p.anteile_einheiten ?? []).includes(einheitId);
}

/** Ob eine Position eine Rechnung der eigenen Therme dieser Einheit ist (ADR 0487, Punkt 2). */
function istThermeDer(p: Heizungsposition, einheitId: string): boolean {
  return KOSTEN_DER_EIGENEN_THERME.includes(p.code) && trifftEinheit(p, einheitId);
}

/** Der Kreis, in dem eine Position verteilt wird, oder null: sie trifft jede Einheit. */
function kreisDer(p: Pick<Heizungsposition, 'code' | 'schluessel'>): Versorgungskreis | null {
  const kreis = kreisDerKostenart(p.code);
  return kreis !== null && p.schluessel !== null && NACH_GROESSE.has(p.schluessel) ? kreis : null;
}

/**
 * Die Fragen und Hinweise zur Zentralheizung fuer einen Lauf der Abrechnung.
 * Rein. Alles nur, wo eine Einheit nicht an der Zentralanlage haengt; sonst
 * kommt nichts, und jedes bestehende Objekt rechnet wie bisher.
 *
 * Hindernisse (`art: 'rechenkern'` mit Kennung, ADR 0487):
 * - `therme_wartung_frage`: einer Einheit ohne Anschluss an die
 *   Zentralheizung ist eine Rechnung fuer Wartung oder Schornsteinfeger direkt
 *   zugeordnet, und ihr Mietverhaeltnis hat die Frage nicht beantwortet. Je
 *   Mietverhaeltnis eines.
 * - `heizkosten_verbunden_getrennt`: Heiz- und Warmwasserkosten in einem
 *   Betrag, nach einer Groesse verteilt, und eine Einheit haengt nur an einem
 *   der beiden (Punkt 6, eigene Festlegung). Je Position eines.
 *
 * Hinweise, die nicht anhalten:
 * - `zentralanlage_ohne_einheit`: eine Position der Zentralanlage, deren Kreis
 *   keine Einheit enthaelt; der Vermieter traegt sie (eigene Festlegung).
 * - `heizkosten_vorauszahlung_ohne_zentralheizung`: Vorauszahlung Heizkosten
 *   ueber 0 € im Zeitraum, Einheit weder an Heizung noch Warmwasser der
 *   Zentralanlage (Punkt 10).
 * - `co2_selbstversorger`: einmal, mit den Mietverhaeltnissen solcher
 *   Einheiten (Punkt 4).
 * - `anlage_nur_warmwasser`: je Einheit, die nur das Warmwasser zentral
 *   bekommt und Wartung oder Schornsteinfeger der Anlage voll mittraegt
 *   (Punkt 12).
 */
export function zentralanlagenbefunde(e: {
  einheiten: readonly Heizungseinheit[];
  mietverhaeltnisse: readonly Heizungsmietverhaeltnis[];
  positionen: readonly Heizungsposition[];
  vorauszahlungen: readonly Heizungsstufe[];
  zeitraum: { von: string; bis: string };
}): { gruende: Serverhindernis[]; hinweise: Abrechnungshinweis[] } {
  const gruende: Serverhindernis[] = [];
  const hinweise: Abrechnungshinweis[] = [];
  const selbst = e.einheiten.filter((x) => !anZentralheizung(x));
  const gemischt = e.einheiten.filter((x) => nurEinKreis(alsKern(x)));
  // Eine Einheit ohne zentrales Warmwasser, aber an der Heizung, steht unter `gemischt`.
  if (selbst.length === 0 && gemischt.length === 0) return { gruende, hinweise };
  const name = (id: string) => e.einheiten.find((x) => x.id === id)?.bezeichnung?.trim() || null;
  const selbstIds = new Set(selbst.map((x) => x.id));

  // Die Frage je Mietverhaeltnis, nur wenn eine Rechnung der Therme zaehlt.
  for (const m of e.mietverhaeltnisse) {
    if (!selbstIds.has(m.einheit_id) || istThermeWartung(m.wartung_eigene_therme)) continue;
    if (!e.positionen.some((p) => istThermeDer(p, m.einheit_id))) continue;
    const werte = { einheit: name(m.einheit_id) };
    gruende.push({
      art: 'rechenkern', meldung: satzZu('therme_wartung_frage', werte), kennung: 'therme_wartung_frage', werte,
      mietverhaeltnis_id: m.id, einheit_id: m.einheit_id,
    });
  }

  // Wartung und Schornsteinfeger der Anlage bei einer Einheit, die nur das
  // Warmwasser zentral bekommt (Punkt 12): sie zahlt voll mit, ein Hinweis.
  const nurWarmwasser = e.einheiten.filter((x) => !anZentralheizung(x) && warmwasserZentral(x));
  const anlageNurWarmwasser = new Map<string, string[]>();
  for (const p of e.positionen) {
    const kreis = kreisDer(p);
    if (kreis === null) continue;
    if (kreis === 'verbunden' && gemischt.length > 0) {
      const werte = { lieferant: p.lieferant, einheit: name(gemischt[0].id) };
      gruende.push({
        art: 'rechenkern', meldung: satzZu('heizkosten_verbunden_getrennt', werte), kennung: 'heizkosten_verbunden_getrennt',
        werte, position_id: p.id, einheit_id: gemischt[0].id,
      });
      continue;
    }
    if (p.betrag_cent === 0) continue;
    if (kreis === 'anlage' && KOSTEN_DER_EIGENEN_THERME.includes(p.code)) {
      for (const x of nurWarmwasser) anlageNurWarmwasser.set(x.id, [...(anlageNurWarmwasser.get(x.id) ?? []), p.id]);
    }
    if (e.einheiten.some((x) => imKreis(alsKern(x), kreis))) continue;
    const werte = { lieferant: p.lieferant, kostenart: p.bezeichnung, betrag: `${centZuEuro(p.betrag_cent)} €` };
    hinweise.push({
      art: 'zentralanlage_ohne_einheit', meldung: satzZu('zentralanlage_ohne_einheit', werte), kennung: 'zentralanlage_ohne_einheit',
      werte, position_id: p.id, beleg_id: p.beleg_id, kostenart_code: p.code, betrag_cent: p.betrag_cent,
    });
  }

  for (const [einheitId, ids] of anlageNurWarmwasser) {
    const werte = { einheit: name(einheitId) };
    hinweise.push({
      art: 'anlage_nur_warmwasser', meldung: satzZu('anlage_nur_warmwasser', werte), kennung: 'anlage_nur_warmwasser',
      werte, beleg_id: null, einheit_id: einheitId, position_ids: ids,
    });
  }

  const imZeitraum = e.mietverhaeltnisse.filter((m) => selbstIds.has(m.einheit_id)
    && m.beginn <= e.zeitraum.bis && (m.ende === null || m.ende >= e.zeitraum.von));
  // Der Widerspruch nur, wo die Einheit gar nichts aus der Zentralanlage
  // bekommt (Lasse, 2026-11-11): im gemischten Fall kann eine Vorauszahlung
  // Heizkosten das zentrale Warmwasser decken.
  for (const m of imZeitraum.filter((x) => versorgtSichSelbst(e.einheiten.find((y) => y.id === x.einheit_id)!))) {
    const betrag = heizkostenImZeitraum(e.vorauszahlungen.filter((v) => v.mietverhaeltnis_id === m.id), m, e.zeitraum);
    if (betrag === null) continue;
    const werte = { einheit: name(m.einheit_id), betrag: `${centZuEuro(betrag)} €` };
    hinweise.push({
      art: 'heizkosten_vorauszahlung_ohne_zentralheizung',
      meldung: satzZu('heizkosten_vorauszahlung_ohne_zentralheizung', werte),
      kennung: 'heizkosten_vorauszahlung_ohne_zentralheizung',
      werte, beleg_id: null, mietverhaeltnis: m.id, einheit_id: m.einheit_id, heizkosten_cent: betrag,
    });
  }
  if (imZeitraum.length > 0) {
    hinweise.push({
      art: 'co2_selbstversorger', meldung: satzZu('co2_selbstversorger', {}), kennung: 'co2_selbstversorger',
      beleg_id: null, mietverhaeltnisse: imZeitraum.map((m) => m.id),
    });
  }
  return { gruende, hinweise };
}

/**
 * Ob eine Einheit weder Heizung noch Warmwasser aus der Zentralanlage
 * bekommt: nur dann widerspricht ihr eine Vorauszahlung fuer Heizkosten
 * ueber 0 € (ADR 0487, Punkt 10; Lasse, 2026-11-11). Rein.
 */
export function versorgtSichSelbst(e: Pick<Heizungseinheit, 'an_zentralheizung' | 'warmwasser_zentral'>): boolean {
  return !anZentralheizung(e) && !warmwasserZentral(e);
}

/**
 * Die Vorauszahlung fuer Heizkosten ueber 0 €, die im Zeitraum gilt, je Monat:
 * die der juengsten solchen Stufe. Null, wenn keine. Rein; verglichen werden
 * nur Tage als JJJJ-MM-TT, gerechnet wird nicht.
 */
export function heizkostenImZeitraum(
  stufen: readonly Pick<Heizungsstufe, 'gueltig_ab' | 'heizkosten_cent'>[],
  mv: Pick<Heizungsmietverhaeltnis, 'beginn' | 'ende'>,
  zeitraum: { von: string; bis: string } | null,
): number | null {
  const sortiert = [...stufen].sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : a.gueltig_ab > b.gueltig_ab ? 1 : 0));
  let gefunden: number | null = null;
  sortiert.forEach((s, i) => {
    if (!(s.heizkosten_cent > 0)) return;
    if (zeitraum !== null) {
      const naechste = sortiert[i + 1]?.gueltig_ab ?? null;
      // Die Stufe gilt von ihrem Tag bis vor die naechste, innerhalb des Mietverhaeltnisses.
      const ab = s.gueltig_ab > mv.beginn ? s.gueltig_ab : mv.beginn;
      if (ab > zeitraum.bis || (mv.ende !== null && ab > mv.ende)) return;
      if (naechste !== null && naechste <= zeitraum.von) return;
    }
    gefunden = s.heizkosten_cent;
  });
  return gefunden;
}

/**
 * Der Hinweis am Mietverhaeltnis in den Stammdaten (ADR 0487, Punkt 10), oder
 * null: die Einheit bekommt weder Heizung noch Warmwasser aus der
 * Zentralanlage, und eine Stufe nennt Heizkosten ueber 0 €. Rein.
 */
export function heizkostenhinweis(
  einheit: Heizungseinheit,
  stufen: readonly Pick<Heizungsstufe, 'gueltig_ab' | 'heizkosten_cent'>[],
  mv: Pick<Heizungsmietverhaeltnis, 'beginn' | 'ende'>,
): Mangel | null {
  if (!versorgtSichSelbst(einheit)) return null;
  const betrag = heizkostenImZeitraum(stufen, mv, null);
  if (betrag === null) return null;
  return mangel('heizkosten_vorauszahlung_ohne_zentralheizung', {
    einheit: einheit.bezeichnung?.trim() || null, betrag: `${centZuEuro(betrag)} €`,
  }, 'vorauszahlungen');
}

/**
 * Was ein Mietverhaeltnis nach seiner Antwort „Mieter tragen selbst“ nicht
 * traegt: die Kostenzeilen fuer Wartung und Schornsteinfeger, die seiner
 * Einheit direkt zugeordnet sind (ADR 0487, Punkt 2). Nur bei einer Einheit,
 * die nicht an der Zentralheizung haengt. Rein; geht als `nichtUmgelegt` in den
 * Kern (ADR 0433, Punkt 7).
 */
export function thermeNichtUmgelegt(
  zeilen: readonly (Pick<Kostenzeile, 'id' | 'schluessel' | 'vorgabe'> & { kostenartId: string })[],
  mietverhaeltnisse: readonly Pick<Heizungsmietverhaeltnis, 'id' | 'einheit_id' | 'wartung_eigene_therme'>[],
  einheiten: readonly Heizungseinheit[],
  codeVon: (kostenartId: string) => string,
): Map<string, string[]> {
  const selbst = new Set(einheiten.filter((x) => !anZentralheizung(x)).map((x) => x.id));
  const ergebnis = new Map<string, string[]>();
  for (const m of mietverhaeltnisse) {
    if (!selbst.has(m.einheit_id) || m.wartung_eigene_therme !== 'mieter_selbst') continue;
    const ids = zeilen.filter((z) => KOSTEN_DER_EIGENEN_THERME.includes(codeVon(z.kostenartId)) && z.schluessel === 'direktzuordnung'
      && (z.vorgabe?.einheitId === m.einheit_id || (z.vorgabe?.anteileJeEinheit?.[m.einheit_id] ?? 0) > 0)).map((z) => z.id);
    if (ids.length > 0) ergebnis.set(m.id, ids);
  }
  return ergebnis;
}

/**
 * Die Antwort auf die Frage nach Wartung und Schornsteinfeger der eigenen
 * Therme (ADR 0487, Punkt 2), mit `{ wartung_eigene_therme: 'mieter_selbst' |
 * 'vermieter_legt_um' | null }`. Null nimmt die Antwort zurueck. Gespeichert
 * wird an jedem Mietverhaeltnis; in die Abrechnung geht sie nur, solange seine
 * Einheit nicht an der Zentralheizung haengt.
 */
export async function beantworteThermeWartung(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  rumpf: unknown,
): Promise<Thermewartungsstand | Fehler> {
  const roh = rumpf !== null && typeof rumpf === 'object' ? rumpf as Record<string, unknown> : null;
  const antwort = roh?.wartung_eigene_therme;
  if (roh === null || !('wartung_eigene_therme' in roh) || (antwort !== null && !istThermeWartung(antwort))) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'wartung_eigene_therme');
  }
  const { client } = angemeldet;
  const mv = await client.from('mietverhaeltnis').select('id, einheit_id').eq('id', mietverhaeltnisId).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  if (!mv.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis');
  const geschrieben = await client.from('mietverhaeltnis')
    .update({ wartung_eigene_therme: antwort as ThermeWartung | null }).eq('id', mietverhaeltnisId);
  if (geschrieben.error) return fehler('serverfehler', `Antwort speichern: ${geschrieben.error.message}`);
  const einheit = await client.from('einheit').select('an_zentralheizung').eq('id', String(mv.data.einheit_id)).maybeSingle();
  if (einheit.error) return fehler('serverfehler', `Einheit lesen: ${einheit.error.message}`);
  return {
    ok: true,
    mietverhaeltnis_id: mietverhaeltnisId,
    einheit_id: String(mv.data.einheit_id),
    an_zentralheizung: einheit.data?.an_zentralheizung !== false,
    wartung_eigene_therme: (antwort as ThermeWartung | null),
  };
}

/**
 * Was die Uebernahme eines Mietvertrags an der Einheit setzt (ADR 0487,
 * Punkt 3): allein, was die Maske schickt. Der Vorschlag der Textprobe geht
 * nie still an die Einheit; die Maske zeigt ihn zum Pruefen, und erst wenn sie
 * ihn schickt, gilt er (Durchsicht vom 2026-11-11: elf der echten
 * Vertraege schlugen mit der ersten Fassung der Probe falsch an). Null:
 * nichts zu setzen. Rein.
 */
export function heizungAnDerEinheit(
  einheit: { an_zentralheizung?: unknown; warmwasser_zentral?: unknown } | null,
): { an_zentralheizung?: boolean; warmwasser_zentral?: boolean } | null {
  const heizung = einheit?.an_zentralheizung;
  const warmwasser = einheit?.warmwasser_zentral;
  if (typeof heizung !== 'boolean' && typeof warmwasser !== 'boolean') return null;
  return {
    ...(typeof heizung === 'boolean' ? { an_zentralheizung: heizung } : {}),
    ...(typeof warmwasser === 'boolean' ? { warmwasser_zentral: warmwasser } : {}),
  };
}

/**
 * Eine Rechnung fuer Wartung oder Schornsteinfeger in einem Objekt mit genau
 * einer Einheit, die nicht an der Zentralheizung haengt, etwa im Reihenhaus
 * mit eigener Therme (ADR 0487, Punkt 16, eigene Festlegung aus der
 * Durchsicht vom 2026-11-11): sie betrifft die Therme dieser Einheit und
 * wird behandelt wie eine ihr direkt zugeordnete. Dann gilt die
 * Wartungsfrage. Sonst geht die Rechnung unveraendert durch. Rein;
 * `einheiten` sind die des Objekts ohne Garagen.
 */
export function alsThermeDerEinzigen<P extends { umlageschluessel: string | null; einheit_id: string | null }>(
  p: P, code: string, einheiten: readonly Heizungseinheit[],
): P {
  if (einheiten.length !== 1 || anZentralheizung(einheiten[0])) return p;
  if (!KOSTEN_DER_EIGENEN_THERME.includes(code) || p.umlageschluessel === null || !NACH_GROESSE.has(p.umlageschluessel)) return p;
  return { ...p, umlageschluessel: 'direktzuordnung', einheit_id: einheiten[0].id };
}
