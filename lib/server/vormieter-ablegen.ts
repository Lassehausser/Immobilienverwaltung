// Ein Vormieter vor der Grenze wird von der Software selbst als frueherer
// Vertrag abgelegt. ADR 0336, Punkt 2, Issue #913.
//
// Liegt der Einzug des Nachfolgers vor der Grenze des Hauses, ist der aeltere
// Vertrag „kein Mietverhältnis, nicht zu prüfen, nichts zu bestätigen“. Bis
// hierher wusste der Vorschlag das (`zusammenlegung.art`
// `frueherer_vertrag`), abgelegt wurde aber erst, wenn der Vermieter den
// Vertrag oeffnete und etwas waehlte. Bis dahin stand er offen in der Liste.
//
// Hier wird jeder offene, gelesene Vertrag gegen den heutigen Bestand
// gehalten, mit denselben Funktionen wie der Vorschlag und die Ordnung der
// Station (`zuordnungAusBestand`). Abgelegt wird nur, wo alles zusammenkommt:
//
// - die Wohnung ist **ueber die Lage** sicher erkannt, wie in Punkt 3 fuer
//   den Vormieter ohne Pruefseite; ueber Mieter oder Zeitraum nicht;
// - der Plan sagt `frueherer_vertrag`;
// - der Vermieter hat zum Vertrag keine Rueckfrage beantwortet: eine Antwort
//   zu Objekt oder Wohnung kann den Vorschlag aendern, und dann geht der Weg
//   ueber die Pruefseite wie bisher;
// - er hat den Vertrag nie zurueckgeholt (ADR 0227, Punkt 10: danach ordnet
//   die Software ihn nie wieder selbst ein).
//
// Ob es zutrifft, rechnet `legeAlsFruehererVertragAb` beim Ablegen noch einmal
// selbst nach. Angestossen wird nach dem Lesen und nach jeder Uebernahme eines
// Vertrags: die eine macht aus einem neuen Mietverhaeltnis einen Nachfolger,
// das andere bringt einen Vertrag, dessen Nachfolger schon dasteht, und eine
// eigene Abrechnung kann die Grenze verschieben (ADR 0335). Gescheitertes
// haelt nichts auf.

import type { GepruefterMietvertrag } from '../beleg/pruefung.ts';
import type { Fehler, Objekt } from '../vertrag.ts';
import { vermerke } from './protokoll.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import { legeAlsFruehererVertragAb } from './uebernahme.ts';
import { juengsteLesungen } from './vertragsordnung.ts';
import { baueVorschlag, type Vertragsfeld, type Vorschlagsmieter } from './vertragsvorschlag.ts';
import { heute, personenDesVertrags, zuordnungAusBestand } from './wiedererkennung.ts';
import { fremdeKoepfe } from './bekannte-namen.ts';

/** Was abzulegen ist: der Kopf und die Angaben, mit denen `legeAlsFruehererVertragAb` nachrechnet. */
export type Vormieterablage = { beleg_id: string; objekt_id: string; einheit_id: string; beginn: string };

/**
 * Ein offener Vertragskopf, wie ihn die Auswahl braucht: die Felder und Mieter
 * wie im Vorschlag, aus der juengsten fehlerfreien Lesung; null ohne sie.
 */
export type OffenerVertrag = {
  id: string;
  hinweis_antworten: Record<string, unknown> | null;
  gelesen: { felder: Record<string, Vertragsfeld>; mieter: readonly Vorschlagsmieter[] } | null;
};

/**
 * Welche der offenen Vertraege die Software selbst ablegt. Rein bis auf
 * `tag`, das hereingereicht wird.
 */
export function abzulegendeVormieter(
  offen: readonly OffenerVertrag[],
  objekte: readonly Objekt[],
  tag: string,
): Vormieterablage[] {
  const raus: Vormieterablage[] = [];
  for (const v of offen) {
    if (!v.gelesen) continue;
    // Eine beantwortete Rueckfrage kann Objekt oder Wohnung umstellen (ADR 0297, 0351).
    if (Object.keys(v.hinweis_antworten ?? {}).some((k) => k.startsWith('rueckfrage_'))) continue;
    // Ist aus dem Vertrag schon ein Mietverhaeltnis entstanden, ist er kein offener.
    if (objekte.some((o) => o.einheiten.some((e) => e.mietverhaeltnisse.some((m) => m.beleg_id === v.id)))) continue;

    const { felder, mieter } = v.gelesen;
    const beginn = felder.beginn?.wert;
    if (typeof beginn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(beginn)) continue;
    const zuordnung = zuordnungAusBestand(objekte, felder, tag, personenDesVertrags(mieter, felder), v.id);
    const einheit = zuordnung.einheit;
    if (!zuordnung.objekt || !einheit || einheit.grund !== 'lage') continue;
    if (einheit.zusammenlegung?.art !== 'frueherer_vertrag') continue;
    raus.push({ beleg_id: v.id, objekt_id: zuordnung.objekt.objekt_id, einheit_id: einheit.einheit_id, beginn });
  }
  return raus;
}

/**
 * Legt jeden offenen Vertrag als frueheren ab, dessen Nachfolger vor der
 * Grenze einzog, und vermerkt es. Gibt die abgelegten Koepfe zurueck.
 */
export async function legeVormieterSelbstAb(angemeldet: Angemeldet): Promise<string[] | Fehler> {
  const koepfe = await angemeldet.client.from('beleg')
    .select('id, hinweis_antworten')
    .is('teil_von', null).eq('geltende_art', 'mietvertrag')
    .eq('vom_nutzer_geprueft', false).eq('frueherer_vertrag', false)
    .is('zurueckgeholt_am', null).is('automatisch_uebernommen_am', null);
  if (koepfe.error) return fehler('serverfehler', `Offene Verträge nachschlagen: ${koepfe.error.message}`);
  // Ein Vertrag eines anderen Vermieters steht im Archiv und wird nicht als
  // frueherer abgelegt (ADR 0389, Punkt 9).
  const alle = koepfe.data as unknown as { id: string; hinweis_antworten: Record<string, unknown> | null }[];
  const fremd = await fremdeKoepfe(angemeldet, alle.map((z) => z.id));
  if (!(fremd instanceof Set)) return fremd;
  const zeilen = alle.filter((z) => !fremd.has(z.id));
  if (zeilen.length === 0) return [];

  const [bestand, lesungen] = await Promise.all([
    ladeObjektbaeume(angemeldet), juengsteLesungen(angemeldet, zeilen.map((z) => z.id)),
  ]);
  if (!bestand.ok) return bestand;
  if (!(lesungen instanceof Map)) return lesungen;

  // Die Felder wie im Vorschlag, ohne die Seiten: Anschrift, Lage, Beginn,
  // Ende und Mieter kommen allein aus der Lesung (wie `vertragsordnung`).
  const offen: OffenerVertrag[] = zeilen.map((z) => {
    const l = lesungen.get(z.id);
    if (!l || !l.fehlerfrei || (l.vorschlag as { form?: unknown } | null)?.form !== 'mietvertrag') {
      return { ...z, gelesen: null };
    }
    const gebaut = baueVorschlag(l.vorschlag as GepruefterMietvertrag, l.roh, l.verankerung ?? {});
    return { ...z, gelesen: { felder: gebaut.felder, mieter: gebaut.mieter } };
  });

  const abgelegt: string[] = [];
  for (const a of abzulegendeVormieter(offen, bestand.objekte, heute())) {
    const ergebnis = await legeAlsFruehererVertragAb(
      angemeldet, a.beleg_id, { objekt_id: a.objekt_id, einheit_id: a.einheit_id, beginn: a.beginn }, { selbst: true },
    );
    if (!ergebnis.ok) continue;
    abgelegt.push(ergebnis.beleg_id);
    await vermerke(angemeldet, 'beleg.frueher_abgelegt', { art: 'beleg', id: ergebnis.beleg_id }, {
      objekt_id: ergebnis.objekt_id,
      einheit_id: ergebnis.einheit_id,
      nachfolger_id: ergebnis.nachfolger_id,
      auszug: null,
      auszug_noch_offen: null,
      von: 'software',
    });
  }
  return abgelegt;
}
