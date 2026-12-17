// Ein Dokument, das mit Objekt hochgeladen wurde, durchlaeuft die Erkennung
// trotzdem. ADR 0352, Issue #1036.
//
// Nennt es ausdruecklich die Anschrift eines anderen Objekts, wird es dort
// zugeordnet, ohne Rueckfrage und mit einem Weg zurueck. Ausdruecklich heisst:
// die Anschrift, die das Dokument als die seines Objekts kennzeichnet
// (`genannteObjektanschrift`: ein Feld der Lesung, das Textmodell, eine
// Beschriftung wie „Verbrauchsstelle:“). Eine Anschrift, die nur irgendwo im
// Text steht, etwa die des Empfaengers, haengt nichts um: wohnt der Vermieter
// in einem seiner Haeuser, stuende sonst jede Rechnung an ihn dort (Lasse,
// 2026-10-13, Frage 25).

import { textDerLesungen } from './belegentwurf.ts';
import { ERKENNEN_SELBST, ladeObjektzeilen, objektfrageAus, pruefeObjekt, setzeObjekt } from './belege.ts';
import { nimmBestaetigungZurueck } from './bestaetigen.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';

type Kopfzeile = {
  id: string;
  objekt_id: string | null;
  objekt_vorbelegt_id: string | null;
  vom_nutzer_geprueft: boolean | null;
  automatisch_uebernommen_am: string | null;
  teil_von: string | null;
  geltende_art: string | null;
  datei_pfad: string | null;
};

const SPALTEN = 'id, objekt_id, objekt_vorbelegt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, teil_von, geltende_art, datei_pfad';

/**
 * Ob die Erkennung ein Dokument mit vorbelegtem Objekt umhaengen darf. Rein.
 * Nur einen ungeprueften, nicht uebernommenen Kopf, der noch an seiner Vorgabe
 * haengt und sein Haus nicht auf eigener Seite erkennt (Mietvertrag,
 * Mieterhoehung, eigene Abrechnung).
 */
export function darfUmhaengen(k: Kopfzeile): boolean {
  return k.objekt_vorbelegt_id !== null && k.objekt_id === k.objekt_vorbelegt_id
    && !k.vom_nutzer_geprueft && (k.automatisch_uebernommen_am ?? null) === null
    && (k.teil_von ?? null) === null && !ERKENNEN_SELBST.has(k.geltende_art ?? '');
}

/**
 * Nach dem Lesen: das Dokument dem Objekt zuordnen, dessen Anschrift es
 * ausdruecklich nennt, wenn das sicher ein anderes als das vorbelegte ist.
 * Gibt das neue Objekt zurueck, oder null. **Wirft nie und kippt das Lesen
 * nicht**; ein Fehler geht auf die Serverkonsole.
 */
export async function objektNachDemLesen(angemeldet: Angemeldet, kopfId: string): Promise<string | null> {
  try {
    const zeile = await angemeldet.client.from('beleg').select(SPALTEN).eq('id', kopfId).maybeSingle();
    if (zeile.error || !zeile.data) return null;
    const k = zeile.data as unknown as Kopfzeile;
    if (!darfUmhaengen(k)) return null;
    const dokument = await textDerLesungen(angemeldet, kopfId);
    if (dokument === null) return null;
    const zeilen = await ladeObjektzeilen(angemeldet);
    if (zeilen === null) return null;
    const f = objektfrageAus(dokument.text, dokument.gelesen, zeilen, dokument.objekt_anschrift);
    // Nur eine gekennzeichnete Anschrift (ADR 0352, Punkt 2), nur sicher (Punkt 3).
    const ziel = f.objekt_fall === 'sicher' && f.gelesene_anschrift !== null ? f.vorschlag_objekt?.objekt_id ?? null : null;
    if (ziel === null || ziel === k.objekt_id) return null;
    const gesetzt = await setzeObjekt(angemeldet, kopfId, k.datei_pfad, ziel);
    if (gesetzt !== null) {
      console.error(`Vorbelegtes Objekt umhängen, ${kopfId}: ${gesetzt.meldung}`);
      return null;
    }
    await vermerke(angemeldet, 'beleg.objekt_umgehaengt', { art: 'beleg', id: kopfId }, {
      von_objekt_id: k.objekt_vorbelegt_id, nach_objekt_id: ziel,
    });
    return ziel;
  } catch (e) {
    console.error(`Vorbelegtes Objekt umhängen, ${kopfId}: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

export type ObjektZurueck = { ok: true; beleg_id: string; objekt_id: string };

/**
 * Der Weg zurueck (ADR 0352, Punkt 4): das Dokument wieder dem Objekt
 * zuordnen, mit dem es hochgeladen wurde. Danach haengt die Erkennung es nicht
 * noch einmal um (`objekt_vorbelegt_id` ist leer).
 *
 * Wurde es im neuen Objekt ohne Karte uebernommen (ADR 0315), wird die
 * Uebernahme zuerst zurueckgenommen: ihre Kostenzeilen haengen an Einheiten
 * des falschen Hauses. Danach ist es im alten wieder zu pruefen. Hat der
 * Vermieter es dort schon geprueft, gibt es diesen Weg nicht mehr; er aendert
 * das Objekt wie jedes andere in der Rechnungsmaske.
 */
export async function objektZurueck(angemeldet: Angemeldet, belegId: string): Promise<ObjektZurueck | Fehler> {
  const zeile = await angemeldet.client.from('beleg').select(SPALTEN).eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg lesen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const k = zeile.data as unknown as Kopfzeile;
  const vorgabe = k.objekt_vorbelegt_id;
  // Nichts umgehaengt, oder schon zurueck: der Hinweis ist veraltet.
  if (vorgabe === null || vorgabe === k.objekt_id) {
    return absage('zustand_unmoeglich', 'stand_geaendert', { gegenstand: 'dokument' });
  }
  // Im neuen Objekt geprueft: geaendert wird es wie jedes andere in der Rechnung.
  if (k.vom_nutzer_geprueft) {
    return absage('bereits_bestaetigt', 'schon_uebernommen', { gegenstand: 'dokument' });
  }
  const fehlt = await pruefeObjekt(angemeldet, vorgabe);
  if (fehlt) return fehlt;
  if ((k.automatisch_uebernommen_am ?? null) !== null) {
    const zurueck = await nimmBestaetigungZurueck(angemeldet, belegId);
    if (!zurueck.ok) return zurueck;
  }
  const gesetzt = await setzeObjekt(angemeldet, belegId, k.datei_pfad, vorgabe);
  if (gesetzt !== null) return gesetzt;
  const geleert = await angemeldet.client.from('beleg').update({ objekt_vorbelegt_id: null }).eq('id', belegId);
  if (geleert.error) return fehler('serverfehler', `Vorgabe leeren: ${geleert.error.message}`);
  await vermerke(angemeldet, 'beleg.objekt_zurueck', { art: 'beleg', id: belegId }, { objekt_id: vorgabe });
  return { ok: true, beleg_id: belegId, objekt_id: vorgabe };
}
