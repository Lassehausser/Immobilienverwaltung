// Zwei Handlungen an der Rechnung zur Umlegbarkeit. ADR 0495, Issue #1645.
//
// - `trageSelbst`: „Reparatur, trage ich selbst“ (Punkt 7, Notiz 36). Die
//   Rechnung wird mit einer Position bestaetigt: Instandhaltung, nicht
//   umlagefaehig, die Summe der Positionen. Instandhaltung steht dort nur,
//   weil die Handlung sie ausdruecklich so nennt.
// - `beantworteVertragsfrage`: die Antwort auf die Frage, ob der Mietvertrag
//   eine Kostenart der sonstigen Betriebskosten nennt (Punkt 4, ADR 0482).
//   Der Server glaubt der Seite nicht, dass gefragt war: er rechnet die
//   Vertragslage selbst nach und schreibt nur, wenn die Frage nach Punkt 3
//   gestellt ist. Eine Antwort zur Rechnung ist keine Auskunft ueber den
//   Vertrag.

import { bestaetigeAusRumpf, mitLohnkostenDerRechnung, type Bestaetigung } from './bestaetigen.ts';
import { einzigeEinheitDes } from './belegentwurf.ts';
import { kostenartIds, ladeVertragsbestand } from './umlagevereinbarung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { betroffene, vertragslage, vertragsfrageGestellt } from '../vertragsklausel.ts';
import { antwortAus } from '../klaerung.ts';
import type {
  BestaetigungEingang, Fehler, PositionEingang, Umlageschluessel, Vertragsfrageantwort,
} from '../vertrag.ts';

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const ganzeCent = (w: unknown): number | null => (typeof w === 'number' && Number.isSafeInteger(w) ? w : null);

/**
 * Der Rumpf des Bestaetigens mit einer Position statt vieler (ADR 0495,
 * Punkt 7). Rein.
 *
 * - Betrag: die Summe der Positionen, in ganzen Cent addiert. Ist einer kein
 *   Betrag, bleibt der Betrag leer, und das Bestaetigen sagt es.
 * - Kostenart Instandhaltung, Schluessel `nicht_umlagefaehig`, keine Einheit.
 * - Leistungszeitraum vom fruehesten Anfang bis zum spaetesten Ende; traegt
 *   keine Position einen, bleibt er leer, und das Bestaetigen sagt es.
 * - Lohnkosten: die Summe derer, die welche tragen; sonst keine.
 *
 * Der Kopf bleibt, wie er kam. Die Lohnkosten der ganzen Rechnung sind vorher
 * auf die Positionen verteilt (`mitLohnkostenDerRechnung`).
 */
export function alsSelbstGetragen(eingang: BestaetigungEingang): BestaetigungEingang {
  const ps: readonly PositionEingang[] = Array.isArray(eingang.positionen) ? eingang.positionen : [];
  if (ps.length === 0) return eingang;
  const betraege = ps.map((p) => ganzeCent(p.betrag_cent));
  const betrag = betraege.every((b): b is number => b !== null) ? betraege.reduce((n, b) => n + b, 0) : null;
  const tage = (feld: 'leistungszeitraum_von' | 'leistungszeitraum_bis') => ps
    .map((p) => p[feld]).filter((d): d is string => typeof d === 'string' && DATUM.test(d)).sort();
  const lohn = ps.map((p) => ganzeCent(p.lohnkosten_cent)).filter((l): l is number => l !== null);
  const position: PositionEingang = {
    kostenart_code: 'instandhaltung',
    betrag_cent: betrag as number,
    leistungszeitraum_von: tage('leistungszeitraum_von')[0] ?? tage('leistungszeitraum_bis')[0] ?? '',
    leistungszeitraum_bis: tage('leistungszeitraum_bis').at(-1) ?? tage('leistungszeitraum_von').at(-1) ?? '',
    umlageschluessel: 'nicht_umlagefaehig',
    einheit_id: null,
    betraege_je_einheit: [],
    ...(lohn.length > 0 ? { lohnkosten_cent: lohn.reduce((n, l) => n + l, 0) } : {}),
  };
  const ohneModus: BestaetigungEingang = { ...eingang, positionen: [position] };
  delete ohneModus.modus;
  delete ohneModus.lohnkosten_rechnung_cent;
  return ohneModus;
}

/**
 * „Reparatur, trage ich selbst“: die Handlung hinter
 * `POST /api/belege/[id]/selbst-tragen` (ADR 0495, Punkt 7). Ein Bestaetigen
 * mit Blick, mit derselben Pruefung und derselben Antwort.
 *
 * Nur an einer gewoehnlichen Rechnung (geltende Art `rechnung`): eine
 * Hausgeld- oder Messdienstabrechnung, ein Bescheid oder ein Dokument ohne
 * Positionen ist keine Reparatur, die der Vermieter in einem Klick ablegt
 * (Durchsicht 1 zu A3, Befund 11). Sonst `selbst_tragen_nur_rechnung`.
 */
export async function trageSelbst(angemeldet: Angemeldet, belegId: string, rumpf: BestaetigungEingang): Promise<Bestaetigung> {
  const beleg = await angemeldet.client.from('beleg').select('id, geltende_art').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg nachschlagen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (beleg.data.geltende_art !== 'rechnung') return absage('falsche_art', 'selbst_tragen_nur_rechnung', {});
  const verteilt = mitLohnkostenDerRechnung(rumpf);
  if (!('positionen' in verteilt)) return verteilt;
  return bestaetigeAusRumpf(angemeldet, belegId, alsSelbstGetragen(verteilt));
}

/** Die Position, wie die Maske sie bei der Vertragsfrage zeigt. */
type PositionDerFrage = {
  kostenart_code: string;
  umlageschluessel: Umlageschluessel | null;
  einheit_id: string | null;
  leistungszeitraum_von: string | null;
  leistungszeitraum_bis: string | null;
  klaerung_antwort: 'umlagefaehig' | 'nicht_umlagefaehig' | null;
};

const SCHLUESSEL: readonly string[] = [
  'wohnflaeche', 'personen', 'einheiten', 'verbrauch', 'miteigentumsanteile', 'externe_abrechnung', 'direktzuordnung', 'nicht_umlagefaehig',
];

/** Der Rumpf der Vertragsfrage, geformt, oder null. Rein. */
export function vertragsfrageAus(rumpf: unknown): { position: PositionDerFrage; umlegen: boolean; objekt_id: string | null } | null {
  const r = rumpf as { position?: unknown; umlegen?: unknown; objekt_id?: unknown } | null;
  if (r === null || typeof r !== 'object' || typeof r.umlegen !== 'boolean') return null;
  const p = r.position as Record<string, unknown> | null | undefined;
  if (p === null || typeof p !== 'object' || typeof p.kostenart_code !== 'string' || p.kostenart_code === '') return null;
  const text = (w: unknown) => (typeof w === 'string' && w !== '' ? w : null);
  const schluessel = text(p.umlageschluessel);
  if (schluessel !== null && !SCHLUESSEL.includes(schluessel)) return null;
  const antwort = antwortAus(p.klaerung_antwort);
  if (antwort === undefined) return null;
  return {
    position: {
      kostenart_code: p.kostenart_code,
      umlageschluessel: schluessel as Umlageschluessel | null,
      einheit_id: text(p.einheit_id),
      leistungszeitraum_von: text(p.leistungszeitraum_von),
      leistungszeitraum_bis: text(p.leistungszeitraum_bis),
      klaerung_antwort: antwort,
    },
    umlegen: r.umlegen,
    objekt_id: text(r.objekt_id),
  };
}

/**
 * Die Antwort auf die Vertragsfrage an einer Rechnung: die Handlung hinter
 * `POST /api/belege/[id]/vertragsfrage` (ADR 0495, Punkt 4).
 *
 * Geschrieben wird nur, wenn die Frage gestellt ist: nach
 * `vertragsfrageGestellt` am Stand der Position, nicht im Objekt mit einer
 * Einheit (ADR 0496, Punkt 4), und nur, wenn die Vertragslage, am Server
 * nachgerechnet mit den Mietverhaeltnissen von heute, eine Frage traegt. Dann
 * an genau die Mietverhaeltnisse, deren Vertrag unbekannt ist, mit
 * `quelle = 'vermieter'`. Sonst `vertragsfrage_nicht_gestellt`, und nichts ist
 * geschrieben.
 */
export async function beantworteVertragsfrage(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: unknown,
): Promise<Vertragsfrageantwort | Fehler> {
  const frage = vertragsfrageAus(rumpf);
  if (frage === null) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  const { client } = angemeldet;
  const beleg = await client.from('beleg').select('id, objekt_id, rechnungsdatum, vom_nutzer_geprueft').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg nachschlagen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const erledigt = absage('zustand_unmoeglich', 'vertragsfrage_nicht_gestellt', {}, 'vertragsfrage');
  if (!vertragsfrageGestellt(frage.position)) return erledigt;
  // Das Haus wie am Entwurf (`liesBelegentwurf`): das der Maske, sonst das am
  // Beleg (Durchsicht 1 zu A3, Befund 8). Ein fremdes liefert unter den
  // Zugriffsregeln keine Mietverhaeltnisse und damit keine Frage.
  const objektId = frage.objekt_id ?? (beleg.data.objekt_id as string | null) ?? null;
  if (objektId === null || await einzigeEinheitDes(angemeldet, objektId) !== null) return erledigt;
  const bestand = await ladeVertragsbestand(angemeldet, objektId);
  const lage = vertragslage(
    frage.position.kostenart_code,
    betroffene(frage.position, bestand, (beleg.data.rechnungsdatum as string | null) ?? null),
    frage.position.umlageschluessel,
  );
  if (lage === null || lage.frage === undefined) return erledigt;
  const ids = await kostenartIds(angemeldet, [frage.position.kostenart_code]);
  if (!(ids instanceof Map)) return ids;
  const kostenartId = ids.get(frage.position.kostenart_code);
  if (kostenartId === undefined) return erledigt;
  const jetzt = new Date().toISOString();
  const geschrieben = await client.from('mietverhaeltnis_kostenart').upsert(
    lage.frage.mietverhaeltnis_ids.map((id) => ({
      mietverhaeltnis_id: id, kostenart_id: kostenartId, quelle: 'vermieter', umlegen: frage.umlegen, wortlaut: null, beantwortet_am: jetzt,
    })),
    { onConflict: 'mietverhaeltnis_id,kostenart_id' },
  );
  if (geschrieben.error) return fehler('serverfehler', `Antwort speichern: ${geschrieben.error.message}`);
  return {
    ok: true,
    beleg_id: belegId,
    kostenart_code: frage.position.kostenart_code,
    mietverhaeltnis_ids: lage.frage.mietverhaeltnis_ids,
    umlegen: frage.umlegen,
    ausgang: frage.umlegen ? lage.frage.umlegen : lage.frage.nicht_umlegen,
  };
}
