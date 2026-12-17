// Welche freigegebenen Fassungen an Mieter eine Aenderung an einem Beleg
// nicht mehr trifft. ADR 0287, Issue #674.
//
// Bis zum 2026-10-05 lehnten die Schreibwege an einem bestaetigten Beleg ab,
// sobald es fuer das Haus einen Stand gab, der nicht mehr Entwurf war. Das
// sperrte jedes Dokument des Hauses, und seit die Freigabe je Mieter an eine
// Fassung geht (ADR 0243), griff es nur noch bei Altstaenden. Seitdem sperrt
// nichts mehr: die Fassung beim Mieter ist abgelegt und aendert sich nicht
// (ADR 0246). Die Antwort sagt nur, welche Fassung den Beleg noch traegt.
//
// Gefragt wird am festgehaltenen Ergebnis (ADR 0231), nicht am Zeitraum: nur
// das Ergebnis weiss, welche Kostenzeile tatsaechlich in der Fassung steht.

import { fehler, type Angemeldet } from './supabase.ts';
import type { Fehler, GetroffeneFassung } from '../vertrag.ts';

/** Was als freigegeben gilt, wie in lib/abschluss.ts (ADR 0283). */
const FREIGEGEBEN = ['geprueft', 'versendet'] as const;

export type Standzeile = { id: string; zeitraum_von: string; zeitraum_bis: string };
export type Fassungszeile = {
  id: string; abrechnung_id: string; mietverhaeltnis_id: string; fassung: number | null; zustand: string;
};
export type Ergebniszeile = { abrechnung_id: string; mietverhaeltnis_id: string; detail_snapshot: unknown };

/**
 * Die Kennungen der Kostenzeilen in einem festgehaltenen Ergebnis je
 * Mietverhaeltnis. Eine zusammengefasste Zeile (ADR 0347, 0371) traegt alle
 * ihre Kostenpositionen in `zusammengefasstAus`; ohne das Feld steht sie
 * allein.
 */
function kostenzeilenIn(detail: unknown): string[] {
  const zeilen = (detail as { zeilen?: unknown } | null)?.zeilen;
  if (!Array.isArray(zeilen)) return [];
  return zeilen.flatMap((z) => {
    const alle = (z as { zusammengefasstAus?: unknown }).zusammengefasstAus;
    return Array.isArray(alle) && alle.length > 0
      ? alle.map((id) => String(id))
      : [String((z as { kostenzeileId?: unknown }).kostenzeileId ?? '')];
  });
}

/** Wie das Ergebnis das Mietverhaeltnis nennt: Wohnung und Mieter. */
function bezeichnungIn(detail: unknown): string {
  return String((detail as { bezeichnung?: unknown } | null)?.bezeichnung ?? '');
}

/**
 * Die getroffenen Fassungen. Rein.
 *
 * `staende` sind die geltenden Staende des Hauses (nicht `ersetzt`),
 * `fassungen` und `ergebnisse` die Zeilen zu ihnen. `kostenzeilen` sind die
 * Kennungen der Kostenzeilen des Belegs: eine Fassung, deren Ergebnis eine
 * davon traegt, ist getroffen (`enthalten`). `hinein` sind die
 * Abrechnungsjahre, in die der Beleg erst durch die Aenderung mit
 * umlagefaehigen Kosten kommt: jede freigegebene Fassung eines Stands dieser
 * Jahre, die ihn nicht traegt, ist ebenfalls getroffen (`fehlt`). ADR 0287,
 * Punkte 2 und 3.
 */
export function getroffeneFassungen(
  staende: readonly Standzeile[],
  fassungen: readonly Fassungszeile[],
  ergebnisse: readonly Ergebniszeile[],
  kostenzeilen: readonly string[],
  hinein: readonly number[] = [],
): GetroffeneFassung[] {
  const gesucht = new Set(kostenzeilen);
  const getroffen: GetroffeneFassung[] = [];
  for (const f of fassungen) {
    if (!(FREIGEGEBEN as readonly string[]).includes(f.zustand)) continue;
    const stand = staende.find((s) => s.id === f.abrechnung_id);
    if (!stand) continue;
    const ergebnis = ergebnisse.find(
      (e) => e.abrechnung_id === f.abrechnung_id && e.mietverhaeltnis_id === f.mietverhaeltnis_id,
    );
    const jahr = Number(stand.zeitraum_von.slice(0, 4));
    const enthalten = kostenzeilenIn(ergebnis?.detail_snapshot).some((id) => gesucht.has(id));
    if (!enthalten && !hinein.includes(jahr)) continue;
    getroffen.push({
      fassung_id: f.id,
      abrechnung_id: stand.id,
      jahr,
      zeitraum_von: stand.zeitraum_von,
      zeitraum_bis: stand.zeitraum_bis,
      mietverhaeltnis_id: f.mietverhaeltnis_id,
      bezeichnung: bezeichnungIn(ergebnis?.detail_snapshot),
      fassung: f.fassung,
      zustand: f.zustand as GetroffeneFassung['zustand'],
      beleg: enthalten ? 'enthalten' : 'fehlt',
    });
  }
  return getroffen.sort((a, b) => a.jahr - b.jahr
    || a.bezeichnung.localeCompare(b.bezeichnung, 'de')
    || (a.fassung ?? 0) - (b.fassung ?? 0));
}

/**
 * Liest die geltenden Staende des Hauses, ihre freigegebenen Fassungen und
 * die Ergebnisse dazu, und gibt die getroffenen zurueck. Schreibt nichts.
 *
 * Ohne Haus, oder ohne Kostenzeile und ohne Jahr, ist nichts getroffen: ein
 * Mietvertrag traegt keine Kostenzeilen und steht in keiner Abrechnung.
 */
export async function ladeGetroffeneFassungen(
  angemeldet: Angemeldet,
  objektId: string | null,
  kostenzeilen: readonly string[],
  hinein: readonly number[] = [],
): Promise<GetroffeneFassung[] | Fehler> {
  if (objektId === null || (kostenzeilen.length === 0 && hinein.length === 0)) return [];
  const { client } = angemeldet;

  const staende = await client.from('abrechnung')
    .select('id, zeitraum_von, zeitraum_bis').eq('objekt_id', objektId).neq('status', 'ersetzt');
  if (staende.error) return fehler('serverfehler', `Abrechnungen lesen: ${staende.error.message}`);
  if (staende.data.length === 0) return [];
  const ids = staende.data.map((s) => String(s.id));

  const fassungen = await client.from('ausgangsfassung')
    .select('id, abrechnung_id, mietverhaeltnis_id, fassung, zustand')
    .eq('art', 'betriebskostenabrechnung').in('abrechnung_id', ids).in('zustand', [...FREIGEGEBEN]);
  if (fassungen.error) return fehler('serverfehler', `Fassungen lesen: ${fassungen.error.message}`);
  if (fassungen.data.length === 0) return [];

  const ergebnisse = await client.from('abrechnung_position')
    .select('abrechnung_id, mietverhaeltnis_id, detail_snapshot').in('abrechnung_id', ids);
  if (ergebnisse.error) return fehler('serverfehler', `Ergebnisse lesen: ${ergebnisse.error.message}`);

  return getroffeneFassungen(
    staende.data.map((s) => ({
      id: String(s.id), zeitraum_von: String(s.zeitraum_von), zeitraum_bis: String(s.zeitraum_bis),
    })),
    fassungen.data.map((f) => ({
      id: String(f.id), abrechnung_id: String(f.abrechnung_id), mietverhaeltnis_id: String(f.mietverhaeltnis_id),
      fassung: (f.fassung as number | null) ?? null, zustand: String(f.zustand),
    })),
    ergebnisse.data.map((e) => ({
      abrechnung_id: String(e.abrechnung_id), mietverhaeltnis_id: String(e.mietverhaeltnis_id),
      detail_snapshot: e.detail_snapshot,
    })),
    kostenzeilen,
    hinein,
  );
}
