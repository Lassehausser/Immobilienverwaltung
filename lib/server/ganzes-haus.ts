// Die Angabe „Das ganze Haus ist an einen Mieter vermietet“. ADR 0507,
// Issue #1717.
//
// Sie liegt am Kopf des Vertrags in `beleg.hinweis_antworten` unter
// `angabe_ganzes_haus` (lib/beleg/ganzes-haus.ts), mit `ja` oder `nein`, und
// gilt vor der Lesung: der Vorschlag liest sie dort (`baueVorschlag`). Gilt
// das Haus als ganz vermietet, heisst die eine Einheit wie im Vertrag, sonst
// „Ganzes Haus“, und nach der Lage wird nicht gefragt.
//
// Zwei Wege fuehren hierher: das Kaestchen (`PUT /api/belege/[id]/ganzes-haus`)
// und die Antwort `ganzes_haus` auf die Frage nach der Lage
// (lib/server/rueckfragen.ts). Beide schreiben dieselbe Angabe.

import { liesAntworten } from '../beleg/hinweisantworten.ts';
import { GANZES_HAUS_SCHLUESSEL } from '../beleg/ganzes-haus.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { vertragsvorschlag } from './vertragsvorschlag.ts';
import type { Fehler, Ganzeshausgesetzt } from '../vertrag.ts';

/** Die Angabe aus dem Rumpf: true, false, null zum Zuruecknehmen, oder undefined, wenn sie nicht passt. Rein. */
export function angabeAusRumpf(eingabe: unknown): boolean | null | undefined {
  if (eingabe === null || typeof eingabe !== 'object' || Array.isArray(eingabe)) return undefined;
  if (!Object.hasOwn(eingabe, 'ganzes_haus')) return undefined;
  const wert = (eingabe as { ganzes_haus?: unknown }).ganzes_haus;
  return wert === true || wert === false || wert === null ? wert : undefined;
}

/**
 * Die Spalte mit der Angabe, oder ohne sie bei null. Rein: `am` kommt von
 * aussen, weil `schreibeAntworten` die Aenderung bei jedem neuen Lesen wieder
 * ruft (ADR 0419).
 */
export function spalteMitAngabe(spalte: unknown, angabe: boolean | null, am: string): Record<string, unknown> {
  const antworten = liesAntworten(spalte);
  if (angabe === null) delete antworten[GANZES_HAUS_SCHLUESSEL];
  else antworten[GANZES_HAUS_SCHLUESSEL] = { antwort: angabe ? 'ja' : 'nein', am };
  return antworten;
}

/**
 * Setzt die Angabe, waehlt sie ab oder nimmt sie zurueck, und liefert den
 * Stand danach.
 *
 * Nur an einem gelesenen Mietvertrag, der weder uebernommen noch als
 * frueherer Vertrag abgelegt ist; sonst `frage_erledigt`. Eine Folgeseite
 * nennt ihren Kopf (ADR 0088).
 */
export async function setzeGanzesHaus(
  angemeldet: Angemeldet,
  belegId: string,
  eingabe: unknown,
): Promise<Ganzeshausgesetzt | Fehler> {
  const angabe = angabeAusRumpf(eingabe);
  if (angabe === undefined) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'ganzes_haus');

  const zeile = await angemeldet.client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const b = zeile.data as { id: string; teil_von: string | null };
  const kopfId = b.teil_von ?? b.id;
  const kopf = await angemeldet.client.from('beleg')
    .select('geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am, frueherer_vertrag').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Beleg nachschlagen: ${kopf.error.message}`);
  const k = kopf.data as {
    geltende_art?: string | null; vom_nutzer_geprueft?: boolean; automatisch_uebernommen_am?: string | null; frueherer_vertrag?: boolean;
  } | null;
  if (!k) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (k.geltende_art !== 'mietvertrag') return absage('falsche_art', 'rueckfragen_nur_vertrag_abrechnung', {});
  // Ein uebernommener oder abgelegter Vertrag fragt nichts mehr.
  if (k.vom_nutzer_geprueft === true || (k.automatisch_uebernommen_am ?? null) !== null || k.frueherer_vertrag === true) {
    return absage('zustand_unmoeglich', 'frage_erledigt', {});
  }

  const am = new Date().toISOString();
  const gesetzt = await schreibeAntworten(angemeldet, kopfId, (spalte) => ({ spalte: spalteMitAngabe(spalte, angabe, am) }));
  if (!gesetzt.ok) return gesetzt;
  if (!gesetzt.gefunden) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  // Der Stand danach. Scheitert der Vorschlag, ist die Angabe trotzdem
  // gespeichert; die Oberflaeche holt den Stand dann selbst.
  const danach = await vertragsvorschlag(angemeldet, kopfId);
  return {
    ok: true,
    beleg_id: kopfId,
    schluessel: GANZES_HAUS_SCHLUESSEL,
    antwort: angabe === null ? null : angabe ? 'ja' : 'nein',
    ganzes_haus: danach.ok ? danach.ganzes_haus ?? null : null,
    rueckfragen: danach.ok ? danach.rueckfragen ?? null : null,
    fassung: gesetzt.fassung,
  };
}
