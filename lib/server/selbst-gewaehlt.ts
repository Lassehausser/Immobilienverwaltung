// Ob der Vermieter eine Kostenart selbst gewaehlt oder vom System
// vorgeschlagen bekommen hat. ADR 0495, Punkt 5; Issue #1645, Notiz 27.
//
// Eine selbst gewaehlte Wartung der Heizungsanlage gilt ohne Rueckfrage als
// umlegbar (Lasse, 2026-11-10, Frage 5); eine vorgeschlagene wird weiter
// gefragt. Woher die Kostenart kommt, sagt keine Angabe der Seite: der Server
// rechnet nach, was seine eigene Vorbelegung aus der abgelegten Lesung
// vorschlaegt, an jeder Position, unter den Kandidaten einer Zeile und in
// jedem Text der Lesung, den die Wortliste deutet. Was dort irgendwo
// auftaucht, gilt als vorgeschlagen, ueber alle Lesungen des Belegs. Im
// Zweifel wird gefragt: laesst sich die Lesung nicht holen, ist die juengste
// fehlgeschlagen oder ist eine keine Rechnung, ist nichts erlassen.

import { vorbelegungAus, type Belegkopf } from '../belegvorbelegung.ts';
import { deuteKostenart } from '../beleg/zuordnung.ts';
import { RUECKFRAGE_DURCH_WAHL, rueckfrageErlassen } from '../klaerung.ts';
import type { GepruefterBeleg } from '../beleg/pruefung.ts';
import type { Datenbankclient } from './supabase.ts';

const LEERER_KOPF: Belegkopf = {
  objekt_id: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null,
  bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
};

/**
 * Die Kostenarten, die der Server fuer diese Lesung vorschlaegt. Rein. Null,
 * wenn es keine Rechnung ist: dann ist es nicht festzustellen.
 */
export function vorgeschlagenIn(g: unknown): string[] | null {
  const r = g as GepruefterBeleg | null | undefined;
  if (r === null || r === undefined) return [];
  if (r.form !== 'rechnung') return null;
  const codes = new Set<string>();
  const deute = (text: string | null | undefined) => {
    if (typeof text !== 'string') return;
    const d = deuteKostenart(text);
    if (d.code !== null) codes.add(d.code);
    for (const c of d.mehrdeutig) codes.add(c);
  };
  deute(r.ueberschrift?.wortlaut);
  deute(r.betreff?.wortlaut);
  deute(r.gewerkBriefkopf?.wortlaut);
  for (const p of r.positionen ?? []) {
    deute(p.bezeichnung);
    deute(p.abschnitt?.wortlaut);
  }
  try {
    const v = vorbelegungAus(r, LEERER_KOPF, null);
    for (const p of v?.entwurf.positionen ?? []) if (p.kostenart_code !== null) codes.add(p.kostenart_code);
    for (const z of v?.zeilen ?? []) for (const c of z.kandidaten) codes.add(c);
  } catch {
    return null;
  }
  return [...codes].sort();
}

/**
 * Die Kostenarten, die der Server fuer einen Beleg vorschlaegt, ueber alle
 * seine Lesungen, nicht nur die juengste: was eine aeltere vorgeschlagen hat,
 * kann der Vermieter gesehen haben (Durchsicht 1 zu A3, Befund 3). Rein.
 *
 * - Keine Lesung: nichts vorgeschlagen.
 * - Die juengste ist fehlgeschlagen oder ohne Vorschlag, oder eine ist keine
 *   Rechnung: nicht festzustellen (null), also wird gefragt.
 */
export function vorgeschlagenInAllen(lesungen: readonly { vorschlag: unknown; fehler?: string | null }[]): string[] | null {
  if (lesungen.length === 0) return [];
  const juengste = lesungen[0];
  if (juengste.vorschlag === null || juengste.vorschlag === undefined || (juengste.fehler ?? null) !== null) return null;
  const codes = new Set<string>();
  for (const l of lesungen) {
    if (l.vorschlag === null || l.vorschlag === undefined) continue;
    const je = vorgeschlagenIn(l.vorschlag);
    if (je === null) return null;
    for (const c of je) codes.add(c);
  }
  return [...codes].sort();
}

/**
 * Die Kostenarten, deren Rueckfrage an diesem Beleg entfaellt, wenn der
 * Vermieter sie waehlt (`rueckfrageErlassen`). Antwortet die Datenbank nicht,
 * ist nichts erlassen.
 */
export async function rueckfrageErlassenFuer(client: Datenbankclient, belegId: string): Promise<string[]> {
  const lesungen = await client.from('beleg_extraktion').select('vorschlag, fehler, erstellt_am')
    .eq('beleg_id', belegId).order('erstellt_am', { ascending: false });
  if (lesungen.error) return [];
  return rueckfrageErlassen(vorgeschlagenInAllen((lesungen.data ?? []) as { vorschlag: unknown; fehler: string | null }[]));
}

/** Ob eine der Positionen eine Kostenart traegt, deren Rueckfrage die Wahl beantworten kann. */
export function brauchtHerkunft(positionen: readonly { kostenart_code?: string | null; klaerung_antwort?: unknown }[]): boolean {
  return positionen.some((p) => typeof p.kostenart_code === 'string' && RUECKFRAGE_DURCH_WAHL.includes(p.kostenart_code)
    && (p.klaerung_antwort === undefined || p.klaerung_antwort === null || p.klaerung_antwort === ''));
}
