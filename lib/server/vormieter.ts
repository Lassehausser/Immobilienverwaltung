// Der Auszugstag eines Vormieters, dessen Ende vorlaeufig ist. ADR 0336,
// Punkte 4 bis 6, Issue #913.
//
// Ein Vormieter wird mit vorlaeufigem Ende uebernommen, wenn sein Vertrag
// kein Ende nennt und ein Nachfolger bekannt ist: das Ende steht dann auf dem
// Tag vor dessen Einzug, gekennzeichnet als vorlaeufig. Der echte Tag kommt
//
//   1. aus einer eigenen Abrechnung des Vormieters fuer diese Wohnung, als
//      letzter Tag ihrer Nutzung -- beim Uebernehmen des Vertrags, wenn sie
//      schon da ist (`auszugAusAbrechnung`), oder beim Uebernehmen der
//      Abrechnung, wenn sie spaeter kommt (`endeAusAbrechnung`);
//   2. vom Vermieter, wenn die Abrechnung danach fragt (`trageAuszugEin`).
//
// Abgeleitet wird er nie: zwischen Auszug und Einzug kann die Wohnung leer
// gestanden haben.

import type { Fehler } from '../vertrag.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler } from './supabase.ts';
import type { Angemeldet } from './supabase.ts';

const STUFENTABELLEN = ['kaltmiete_zeitraum', 'vorauszahlung_zeitraum', 'personenzahl_zeitraum'] as const;

export type AuszugEingetragen = {
  ok: true;
  mietverhaeltnis_id: string;
  /** Der Auszugstag, jetzt das Ende des Mietverhaeltnisses. */
  ende: string;
};

/** Eine eigene Abrechnung, so weit sie einen Auszug zeigt. */
export type Nutzung = {
  zeitraum_von: string;
  zeitraum_bis: string;
  nutzung_von: string | null;
  nutzung_bis: string | null;
};

/**
 * Der Auszug, den eine eigene Abrechnung zeigt: der letzte Tag der Nutzung,
 * wenn er vor dem Ende des Abrechnungszeitraums liegt. Endet die Nutzung mit
 * dem Zeitraum, ist niemand ausgezogen. Rein.
 *
 * Mit `beginn`, dem Beginn des Mietverhaeltnisses, nur, wenn die Abrechnung
 * dessen Zeit meint: ihre Nutzung beginnt spaetestens mit ihm oder mit dem
 * Zeitraum. Sonst ist es die Abrechnung eines anderen in derselben Wohnung,
 * etwa die des Leerstands danach (Nachpruefung #913, Ablauf 11: Leerstand
 * 22.11. bis 30.11.2025 nach dem Auszug am 21.11.); ihr Ende ist nicht sein
 * Auszug.
 */
export function auszugDerNutzung(a: Nutzung, beginn: string | null = null): string | null {
  if (a.nutzung_bis === null || a.nutzung_bis >= a.zeitraum_bis) return null;
  if (beginn !== null && a.nutzung_von !== null) {
    const ab = a.zeitraum_von > beginn ? a.zeitraum_von : beginn;
    if (a.nutzung_von > ab) return null;
  }
  return a.nutzung_bis;
}

/**
 * Der Auszug eines Vormieters aus den eigenen Abrechnungen seiner Wohnung,
 * zwischen seinem Beginn und dem vorlaeufigen Ende. Der spaeteste, wenn es
 * mehrere gibt. Null, wenn keine Abrechnung einen zeigt oder die Abfrage
 * ausfaellt: dann bleibt das Ende vorlaeufig, und die Abrechnung fragt.
 */
export async function auszugAusAbrechnung(
  angemeldet: Angemeldet,
  einheitId: string,
  beginn: string,
  spaetestens: string,
): Promise<string | null> {
  const gelesen = await angemeldet.client.from('eigene_abrechnung')
    .select('zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis')
    .eq('einheit_id', einheitId)
    .gte('nutzung_bis', beginn)
    .lte('nutzung_bis', spaetestens);
  if (gelesen.error) {
    console.error(`Auszug aus Abrechnung lesen: ${gelesen.error.message}`);
    return null;
  }
  const tage = (gelesen.data as Nutzung[]).map((a) => auszugDerNutzung(a, beginn)).filter((t): t is string => t !== null);
  return tage.length === 0 ? null : tage.reduce((a, b) => (a > b ? a : b));
}

/**
 * Setzt das Ende und laesst die offenen Stufen mit ihm enden (ADR 0336,
 * Punkt 6): jede, die offen ist oder am vorlaeufigen Ende endete. Eine Stufe,
 * die erst nach dem Auszug beginnt, bleibt, wie sie ist.
 */
async function setzeAuszug(
  angemeldet: Angemeldet,
  mv: { id: string; ende: string | null },
  auszug: string,
): Promise<Fehler | null> {
  const { client } = angemeldet;
  // Erst die Stufen, dann das Mietverhaeltnis: eine kuerzere Stufe passt immer
  // in die Mietzeit, ein kuerzeres Mietverhaeltnis nicht immer um die Stufen.
  for (const tabelle of STUFENTABELLEN) {
    const offen = await client.from(tabelle)
      .update({ gueltig_bis: auszug })
      .eq('mietverhaeltnis_id', mv.id)
      .lte('gueltig_ab', auszug)
      .or(mv.ende === null ? 'gueltig_bis.is.null' : `gueltig_bis.is.null,gueltig_bis.eq.${mv.ende}`);
    if (offen.error) return fehler('serverfehler', `Stufen beenden: ${offen.error.message}`);
  }
  const gesetzt = await client.from('mietverhaeltnis')
    .update({ ende: auszug, ende_vorlaeufig: false }).eq('id', mv.id);
  if (gesetzt.error) return fehler('serverfehler', `Auszug eintragen: ${gesetzt.error.message}`);
  return null;
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/** Ob ein Wert ein Tag als JJJJ-MM-TT ist, den es gibt. Rein. */
function istTag(wert: unknown): wert is string {
  return typeof wert === 'string' && DATUM.test(wert)
    && new Date(`${wert}T00:00:00Z`).toISOString().slice(0, 10) === wert;
}

/**
 * Die Antwort auf das Hindernis `auszug_vorlaeufig`: der Vermieter nennt den
 * Auszugstag. Er muss in der Mietzeit liegen und darf das vorlaeufige Ende
 * nicht ueberschreiten; das ist der Tag vor dem Einzug des Nachfolgers.
 *
 * Die Saetze an den Vermieter sind neu und vorlaeufig: Wortlaut offen,
 * Meldungsdurchsicht.
 */
export async function trageAuszugEin(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  eingabe: unknown,
): Promise<AuszugEingetragen | Fehler> {
  if (!eingabe || typeof eingabe !== 'object') return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  const auszug = (eingabe as Record<string, unknown>).auszug;
  if (!istTag(auszug)) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'auszug');

  const mv = await angemeldet.client.from('mietverhaeltnis')
    .select('id, beginn, ende, ende_vorlaeufig').eq('id', mietverhaeltnisId).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  if (!mv.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis');
  const m = mv.data as { id: string; beginn: string; ende: string | null; ende_vorlaeufig: boolean };
  if (!m.ende_vorlaeufig) {
    return absage('zustand_unmoeglich', 'mietende_steht_fest', {}, 'auszug');
  }
  if (auszug < m.beginn) {
    return absage('rumpf_ungueltig', 'auszug_vor_mietbeginn', {}, 'auszug');
  }
  if (m.ende !== null && auszug > m.ende) {
    return absage('rumpf_ungueltig', 'auszug_nach_folgemieter', {}, 'auszug');
  }

  const gesetzt = await setzeAuszug(angemeldet, m, auszug);
  if (gesetzt) return gesetzt;
  await vermerke(angemeldet, 'mietverhaeltnis.auszug_eingetragen', { art: 'mietverhaeltnis', id: m.id }, {
    auszug, vorlaeufig_bis: m.ende, aus: 'vermieter',
  });
  return { ok: true, mietverhaeltnis_id: m.id, ende: auszug };
}

/**
 * Nach dem Uebernehmen einer eigenen Abrechnung: zeigt sie den Auszug eines
 * Mietverhaeltnisses ihrer Wohnung, dessen Ende vorlaeufig ist, ersetzt er
 * das vorlaeufige Ende. Ein Fehler kommt als `Fehler` zurueck und darf die
 * Uebernahme nicht kippen; das haelt der Aufrufer.
 */
export async function endeAusAbrechnung(
  angemeldet: Angemeldet,
  a: Nutzung & { belegId: string; einheitId: string | null },
): Promise<{ eingetragen: boolean } | Fehler> {
  const auszug = auszugDerNutzung(a);
  if (a.einheitId === null || auszug === null) return { eingetragen: false };

  const offen = await angemeldet.client.from('mietverhaeltnis')
    .select('id, beginn, ende')
    .eq('einheit_id', a.einheitId)
    .eq('ende_vorlaeufig', true)
    .lte('beginn', auszug)
    .gte('ende', auszug);
  if (offen.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${offen.error.message}`);
  // Genau eines: zwei mit vorlaeufigem Ende um denselben Tag kann es nach der
  // Abweisung ueberlappender Mietverhaeltnisse nicht geben, und keines heisst,
  // die Abrechnung gehoert zu einem anderen.
  if (offen.data.length !== 1) return { eingetragen: false };
  const m = offen.data[0] as { id: string; beginn: string; ende: string | null };
  // Nur die Abrechnung seiner Zeit, nicht die eines Leerstands danach.
  if (auszugDerNutzung(a, m.beginn) === null) return { eingetragen: false };

  const gesetzt = await setzeAuszug(angemeldet, m, auszug);
  if (gesetzt) return gesetzt;
  await vermerke(angemeldet, 'mietverhaeltnis.auszug_eingetragen', { art: 'mietverhaeltnis', id: m.id }, {
    auszug, vorlaeufig_bis: m.ende, aus: 'abrechnung', beleg_id: a.belegId,
  });
  return { eingetragen: true };
}
