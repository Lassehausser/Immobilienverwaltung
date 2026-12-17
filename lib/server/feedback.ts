// Feedback annehmen und ablegen. ADR 0442, Issue #1429, Migration 0149.
//
// Der Knopf „Feedback“ auf jeder Seite schickt einen Text, die Seite und,
// wenn ein Element gewaehlt wurde, dessen Beschriftung, Art und Lage. Hier
// wird das geprueft und mit dem Token des Nutzers in `feedback` abgelegt.
// Lesen kann das Konto sein Feedback nicht; das geht nur mit dem
// Dienstschluessel (scripts/feedback.mjs).
//
// **Die Seite ohne Suchteil.** Was hinter `?` oder `#` steht, kann eine
// Kennung oder einen Suchbegriff tragen und gehoert nicht zum Ort.

import type { Json } from '../database.types.ts';
import {
  FEEDBACK_GRENZEN, type Feedbackeingang, type Feedbackelement, type Fehler,
} from '../vertrag.ts';
import { absage, fehler, istTagesgrenze, type Angemeldet } from './supabase.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GeprueftesFeedback = {
  text: string;
  seite: string;
  element: Feedbackelement | null;
  fenster: { breite: number; hoehe: number } | null;
  klickspur: { sitzung: string; folge: number } | null;
  geraetZeit: string | null;
};

const zahl = (w: unknown): w is number => typeof w === 'number' && Number.isFinite(w);

function alsObjekt(w: unknown): Record<string, unknown> | null {
  return w && typeof w === 'object' && !Array.isArray(w) ? (w as Record<string, unknown>) : null;
}

function alsElement(w: unknown): Feedbackelement | null | undefined {
  if (w === undefined || w === null) return null;
  const e = alsObjekt(w);
  if (!e) return undefined;
  const lage = alsObjekt(e.lage);
  if (typeof e.art !== 'string' || !e.art || e.art.length > 50) return undefined;
  if (e.beschriftung !== null && e.beschriftung !== undefined && typeof e.beschriftung !== 'string') return undefined;
  if (!lage || ![lage.x, lage.y, lage.breite, lage.hoehe].every(zahl)) return undefined;
  const beschriftung = typeof e.beschriftung === 'string'
    ? e.beschriftung.slice(0, FEEDBACK_GRENZEN.zeichenInBeschriftung)
    : null;
  return {
    beschriftung,
    art: e.art,
    lage: { x: lage.x as number, y: lage.y as number, breite: lage.breite as number, hoehe: lage.hoehe as number },
  };
}

function alsFenster(w: unknown): { breite: number; hoehe: number } | null | undefined {
  if (w === undefined || w === null) return null;
  const f = alsObjekt(w);
  if (!f || !zahl(f.breite) || !zahl(f.hoehe)) return undefined;
  return { breite: f.breite, hoehe: f.hoehe };
}

function alsVerweis(w: unknown): { sitzung: string; folge: number } | null | undefined {
  if (w === undefined || w === null) return null;
  const v = alsObjekt(w);
  if (!v || typeof v.sitzung !== 'string' || !UUID.test(v.sitzung)) return undefined;
  if (typeof v.folge !== 'number' || !Number.isInteger(v.folge) || v.folge < 0) return undefined;
  return { sitzung: v.sitzung.toLowerCase(), folge: v.folge };
}

/** Der Pfad ohne Suchteil und Anker. */
export function nurPfad(seite: string): string {
  return seite.split(/[?#]/, 1)[0];
}

/** Prueft ein Feedback, wie es aus dem Rumpf kommt. Rein, ohne Datenbank. */
export function pruefeFeedback(roh: unknown): GeprueftesFeedback | Fehler {
  const ungueltig = absage('rumpf_ungueltig', 'angaben_unvollstaendig', {});
  const r = alsObjekt(roh);
  if (!r) return ungueltig;
  const eingang = r as Partial<Record<keyof Feedbackeingang, unknown>>;

  if (typeof eingang.text !== 'string') return ungueltig;
  const text = eingang.text.trim();
  if (!text || text.length > FEEDBACK_GRENZEN.zeichenImText) return ungueltig;

  if (typeof eingang.seite !== 'string' || !eingang.seite.startsWith('/')) return ungueltig;
  const seite = nurPfad(eingang.seite);
  if (seite.length > FEEDBACK_GRENZEN.zeichenInSeite) return ungueltig;

  const element = alsElement(eingang.element);
  const fenster = alsFenster(eingang.fenster);
  const klickspur = alsVerweis(eingang.klickspur);
  if (element === undefined || fenster === undefined || klickspur === undefined) return ungueltig;

  let geraetZeit: string | null = null;
  if (eingang.geraet_zeit !== undefined && eingang.geraet_zeit !== null) {
    if (!zahl(eingang.geraet_zeit)) return ungueltig;
    const d = new Date(eingang.geraet_zeit);
    if (Number.isNaN(d.getTime())) return ungueltig;
    geraetZeit = d.toISOString();
  }

  return { text, seite, element, fenster, klickspur, geraetZeit };
}

/** Legt ein geprueftes Feedback mit dem Token des Nutzers ab. */
export async function legeFeedbackAb(
  angemeldet: Angemeldet,
  f: GeprueftesFeedback,
): Promise<{ ok: true } | Fehler> {
  const { error } = await angemeldet.client.from('feedback').insert({
    benutzer_id: angemeldet.benutzerId,
    text: f.text,
    seite: f.seite,
    element: f.element as unknown as Json,
    fenster: f.fenster as unknown as Json,
    klickspur_sitzung: f.klickspur?.sitzung ?? null,
    klickspur_folge: f.klickspur?.folge ?? null,
    geraet_zeit: f.geraetZeit,
  });
  if (istTagesgrenze(error)) return absage('tagesgrenze_erreicht', 'tagesgrenze_erreicht', { was: 'rueckmeldungen' });
  if (error) return fehler('serverfehler', `Feedback ablegen: ${error.message}`);
  return { ok: true };
}
