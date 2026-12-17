// Wo jedes gelesene Feld eines Belegs auf dem Blatt steht (Issue #360).
//
// Fuer Mietvertrag und eigene Abrechnung kommen die Fundstellen mit ihrem
// Vorschlag (`vertragsvorschlag`, `abrechnungsvorschlag`). Eine Rechnung hat
// keinen Vorschlag: sie wird direkt in ihrer Maske erfasst. Ihre Seite zeigte
// deshalb seit #362 das Blatt, aber ohne Rahmen.
//
// Diese Funktion liefert die Fundstellen fuer jeden gelesenen Beleg nach dem
// Fragebogen, mit dem er gelesen wurde - derselbe Zeichenvergleich ueber die
// abgelegte Rohantwort wie bei den beiden Vorschlaegen. Sie legt nichts an und
// kostet keinen Modellaufruf. Ein ungelesener Beleg und einer ohne zweiten
// Fragebogen antworten mit einer leeren Sammlung.

import type { Belegfundstellen, Dokumentart, Fehler } from '../vertrag.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { schemaFuer } from '../beleg/weiche.ts';
import { fundstellen } from './blatt.ts';
import { juengsteLesung } from './feldabgleich.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

export async function belegfundstellen(
  angemeldet: Angemeldet,
  belegId: string,
  /**
   * Art und Lesung, wenn der Aufrufer sie schon hat und `belegId` der Kopf
   * ist: dann wird weder der Beleg noch die Lesung ein zweites Mal geholt
   * (Issue #1177). Sonst wie bisher.
   */
  vorab?: { art: Dokumentart; gelesen: Record<string, unknown> | null },
): Promise<Belegfundstellen | Fehler> {
  const { client } = angemeldet;
  if (vorab !== undefined) {
    const bogen = schemaFuer(vorab.art);
    const leer: Belegfundstellen = { ok: true, beleg_id: belegId, fundstellen: {} };
    if (bogen === null || vorab.gelesen === null) return leer;
    return { ...leer, fundstellen: await fundstellen(client, belegId, bogen, vorab.gelesen) };
  }

  const zeile = await client.from('beleg')
    .select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  // Eine Folgeseite steht fuer ihren Kopf (ADR 0088): dort liegt die Lesung.
  const kopfId = ((zeile.data as unknown as Record<string, unknown>).teil_von as string | null)
    ?? belegId;
  const leer: Belegfundstellen = { ok: true, beleg_id: kopfId, fundstellen: {} };

  // Die geltende Art, bestaetigt vor gelesen (ADR 0234): mit ihrem Fragebogen
  // ist nach einer Bestaetigung gelesen worden.
  const kopf = await client.from('beleg').select('geltende_art').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Beleg nachschlagen: ${kopf.error.message}`);
  const art = (kopf.data as { geltende_art?: string | null } | null)?.geltende_art ?? null;
  if (!istDokumentart(art)) return leer;
  const bogen = schemaFuer(art);
  if (bogen === null) return leer;

  const lesung = await juengsteLesung(client, kopfId);
  if (lesung !== null && 'ok' in lesung) return lesung;
  if (lesung === null || lesung.gelesen === null) return leer;

  return { ...leer, fundstellen: await fundstellen(client, kopfId, bogen, lesung.gelesen) };
}
