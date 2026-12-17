// Der Abschluss der Einrichtung bestaetigt, was noch ungeprueft ist.
//
// Warum es das gibt. Nach ADR 0203 zieht die Bestaetigung eines klar
// gelesenen Mietvertrags an den Abschluss: die Software uebernimmt ihn ohne
// Pruefbildschirm, und der Vermieter sieht die Werte zum ersten Mal auf der
// Abschlussseite. ADR 0206, Punkt 6 sagt, was das Abschliessen dann tut: es
// bestaetigt jeden Vertrag, der noch ungeprueft ist, setzt den Haken und
// schreibt den zweiten Feldabgleich.
//
// **Warum eine eigene Datei und nicht in `schliesseEinrichtungAb`.** Die
// Bestaetigung wohnt in uebernahme.ts, und uebernahme.ts haengt ueber den
// Vertragsvorschlag an profil.ts. Stuende der Aufruf in profil.ts, liefe die
// Kette im Kreis. Hier steht sie obenauf, und `schliesseEinrichtungAb` bleibt,
// was sie war: das Setzen des Zeitpunkts.
//
// Eigene Abrechnungen bestaetigt der Abschluss nicht: ihr Ort ist die Umlage
// des Hauses (ADR 0216, verworfene Alternative "an den Abschluss").
//
// **Seit ADR 0329 findet er nur noch Vertraege aus der Zeit davor.** Ein
// Vertrag, den der Server ohne Blick annimmt, ist mit der Uebernahme geprueft.
// Ungeprueft mit Vermerk ist nur, was vor dem 2026-10-09 so hereinkam und noch
// nicht bestaetigt ist, oder ein Vertrag, dessen Bestaetigung jemand
// zurueckgenommen hat. Der Bestand wird nicht nachgezogen (Lasse, ADR 0329,
// Punkt 3), deshalb bleibt dieser Weg stehen.

import { ladeEinrichtungsstand, schliesseEinrichtungAb, type Einrichtungsantwort } from './profil.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import { bestaetigeVertrag } from './uebernahme.ts';

/**
 * Die ungeprueft uebernommenen Vertraege, die noch ein Mietverhaeltnis haben.
 *
 * Nur Koepfe, wie ueberall in der Einrichtung. Ein Vertrag, dessen
 * Mietverhaeltnis der Vermieter inzwischen geloescht hat, bleibt ungeprueft
 * und wirkt auf nichts: ohne Mietverhaeltnis haelt er keine Abrechnung an, und
 * zu bestaetigen gibt es an ihm nichts mehr.
 */
async function ungepruefteVertraege(angemeldet: Angemeldet): Promise<string[] | ReturnType<typeof fehler>> {
  const { client } = angemeldet;
  const belege = await client.from('beleg').select('id')
    .is('teil_von', null).eq('geltende_art', 'mietvertrag').eq('vom_nutzer_geprueft', false)
    .not('automatisch_uebernommen_am', 'is', null);
  if (belege.error) return fehler('serverfehler', `Ungeprüfte Verträge lesen: ${belege.error.message}`);
  const ids = belege.data.map((b) => b.id);
  if (ids.length === 0) return [];

  const mvs = await client.from('mietverhaeltnis').select('beleg_id').in('beleg_id', ids);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  const mitMv = new Set(mvs.data.map((m) => m.beleg_id));
  return ids.filter((id) => mitMv.has(id));
}

/**
 * Die Einrichtung abschliessen und dabei jeden ungeprueften Vertrag
 * bestaetigen. ADR 0206, Punkt 6; ADR 0203, Punkt 3.
 *
 * Ohne `bestaetigt: true` geschieht nichts, auch keine Bestaetigung eines
 * Vertrags. Ist die Einrichtung schon abgeschlossen, bleibt es beim alten
 * Zeitpunkt, und bestaetigt wird nichts: der Abschluss ist eine Handlung und
 * geschieht einmal.
 *
 * Erst die Vertraege, dann der Zeitpunkt. Scheitert eine Bestaetigung, ist die
 * Einrichtung nicht abgeschlossen, und die schon bestaetigten bleiben es --
 * jede fuer sich ist richtig, und ein zweiter Druck bestaetigt den Rest.
 */
export async function schliesseAbUndBestaetige(
  angemeldet: Angemeldet,
  bestaetigt: boolean,
): Promise<Einrichtungsantwort> {
  if (!bestaetigt) return schliesseEinrichtungAb(angemeldet, false);

  const stand = await ladeEinrichtungsstand(angemeldet);
  if (!stand.ok) return stand;
  if (stand.abgeschlossen_am) return stand;

  const offen = await ungepruefteVertraege(angemeldet);
  if (!Array.isArray(offen)) return offen;
  // Genannt wird nur, was diese Anfrage bestaetigt hat: ein Vertrag, den eine
  // gleichzeitige eben bestaetigt hat, bekaeme sonst einen zweiten Vermerk.
  // Durchsicht von #509, 2026-09-30.
  const umgestellt: string[] = [];
  for (const kopfId of offen) {
    const vertrag = await bestaetigeVertrag(angemeldet, kopfId);
    if (!vertrag.ok) return vertrag;
    if (vertrag.umgestellt) umgestellt.push(kopfId);
  }

  const ergebnis = await schliesseEinrichtungAb(angemeldet, true);
  return ergebnis.ok ? { ...ergebnis, bestaetigte_vertraege: umgestellt } : ergebnis;
}
