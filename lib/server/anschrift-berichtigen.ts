// Postleitzahl und Ort eines Objekts nach einem Dokument berichtigen.
// Lasse, 2026-10-06 (ADR 0294, Folgen), Issue #729.
//
// **Warum ein eigener, schmaler Weg.** Die Erkennung sagt bei einem Dokument,
// dessen Postleitzahl oder Ort von dem eines Objekts abweicht, dass die Angabe
// im Bestand die falsche sein kann (`Erkennung.berichtigen`). Der vorhandene
// Weg `PUT /api/objekte/[id]` ersetzt das ganze Objekt, und Einheiten, die im
// Rumpf fehlen, werden mit allem geloescht, was an ihnen haengt. Fuer zwei
// Felder ist das der falsche Hebel.
//
// **Was der Server selbst tut.** Die Anfrage nennt nur das Dokument. Der
// Server rechnet die Erkennung fuer dieses Dokument neu, genau wie die Seite
// sie bekommt (`vertragsvorschlag`, `abrechnungsvorschlag`), und uebernimmt die
// Werte vom Dokument nur, wenn sie fuer dieses Objekt `berichtigen` sagt
// (`berichtigungAus`). Nie Strasse oder Hausnummer, nie Einheiten, nie das
// ganze Objekt. Die Oberflaeche schickt keine Werte und entscheidet nichts.
//
// **Rueckweg.** Die alten Werte stehen danach im Verlauf: der Ausloeser
// `verlauf_haelt_fest` legt vor jeder Aenderung einer Zeile `objekt` die ganze
// Zeile ab (Migration 0084, ADR 0265). Die Seite zeigt vor dem Schreiben beide
// Werte, den vom Dokument und den am Objekt (`Abweichung`), denn auch eine ganz
// andere Stadt wird angeboten (Lasse, 2026-10-06).
//
// **Welche Dokumente.** Mietvertrag und eigene Abrechnung. Eine Rechnung bietet
// das Berichtigen nicht an (`ordneObjektZu`): ihre Anschrift steht nur im
// freien Text, und den gibt es nach dem Lesen nicht verlaesslich wieder.

import { berichtigungAus } from '../anschrift.ts';
import type { AnschriftBerichtigt, Erkennung, Fehler } from '../vertrag.ts';
import { abrechnungsvorschlag } from './eigene-abrechnung.ts';
import { aendereMitStelle, ANSCHRIFT_HOECHSTLAENGE } from './stammdaten.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { vertragsvorschlag } from './vertragsvorschlag.ts';

export type Berichtigungsantwort = AnschriftBerichtigt | Fehler;

/** Die Kennung des Dokuments aus dem Rumpf, oder null. Rein. */
export function belegAusRumpf(rumpf: unknown): string | null {
  if (!rumpf || typeof rumpf !== 'object' || Array.isArray(rumpf)) return null;
  const id = (rumpf as { beleg_id?: unknown }).beleg_id;
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

/** Ob fuer diese Art ein Dokument nach seiner Erkennung berichtigt werden kann. Rein. */
export function berichtigbareArt(art: string | null): 'mietvertrag' | 'eigene_abrechnung' | null {
  return art === 'mietvertrag' || art === 'eigene_abrechnung' ? art : null;
}

/**
 * Die Erkennung des Objekts fuer ein Dokument, wie die Pruefseite sie bekommt.
 * Null: das Dokument traegt keine (nicht gelesen, falsche Art, schon ein
 * Objekt am Dokument der Abrechnung, Bestand nicht lesbar).
 */
async function erkennungZum(
  angemeldet: Angemeldet,
  belegId: string,
  art: 'mietvertrag' | 'eigene_abrechnung',
): Promise<Erkennung | null> {
  const antwort = art === 'mietvertrag'
    ? await vertragsvorschlag(angemeldet, belegId)
    : await abrechnungsvorschlag(angemeldet, belegId);
  return antwort.ok ? antwort.objekt_erkennung ?? null : null;
}

/**
 * Postleitzahl und Ort von `objektId` nach dem Dokument im Rumpf berichtigen.
 * Antwort `AnschriftBerichtigt`, mit der danach neu gerechneten Erkennung.
 */
export async function berichtigeAnschrift(
  angemeldet: Angemeldet,
  objektId: string,
  rumpf: unknown,
): Promise<Berichtigungsantwort> {
  const belegId = belegAusRumpf(rumpf);
  if (belegId === null) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'beleg_id');

  const { client } = angemeldet;
  const beleg = await client.from('beleg').select('id, teil_von, geltende_art').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg lesen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  // Die Art steht am Kopf (ADR 0088, ADR 0234).
  const kopfId = (beleg.data.teil_von as string | null) ?? belegId;
  const kopf = kopfId === belegId ? beleg.data
    : (await client.from('beleg').select('id, teil_von, geltende_art').eq('id', kopfId).maybeSingle()).data;
  const art = berichtigbareArt((kopf?.geltende_art as string | null) ?? null);
  if (art === null) {
    return absage('nicht_berichtigbar', 'nichts_zu_berichtigen', {});
  }

  const vorher = await erkennungZum(angemeldet, kopfId, art);
  const berichtigung = berichtigungAus(vorher, objektId);
  if (!berichtigung.ok) return fehler('nicht_berichtigbar', berichtigung.satz);

  const zeile: { plz?: string; ort?: string } = {};
  if (berichtigung.plz !== undefined) zeile.plz = berichtigung.plz.trim();
  if (berichtigung.ort !== undefined) zeile.ort = berichtigung.ort.trim();
  // Dieselbe Grenze wie beim Vergleichen einer Anschrift (`pruefeAnschriftsfrage`):
  // was das Dokument dort nennt, ist gelesen und nicht eingegeben.
  if ((zeile.plz ?? '').length > ANSCHRIFT_HOECHSTLAENGE.plz || (zeile.ort ?? '').length > ANSCHRIFT_HOECHSTLAENGE.ort) {
    return absage('nicht_berichtigbar', 'angabe_zu_lang_fuer_objekt', {});
  }
  // Eine andere Postleitzahl ist eine andere Anschrift, und dort bekommt das
  // Haus seine Stelle (ADR 0416, Migration 0145).
  const geschrieben = await aendereMitStelle(angemeldet, objektId, zeile);
  if (!geschrieben.ok) return fehler('serverfehler', `Objekt berichtigen: ${geschrieben.meldung}`);
  if (!geschrieben.gefunden) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  return {
    ok: true,
    objekt_id: objektId,
    berichtigt: (['plz', 'ort'] as const).filter((f) => zeile[f] !== undefined),
    erkennung: await erkennungZum(angemeldet, kopfId, art),
  };
}
