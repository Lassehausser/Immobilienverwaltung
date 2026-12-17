// Was der Vermieter in der Einrichtung tut, ohne dass etwas gespeichert wird:
// welche Seite er besucht, und wo er eine Pruefseite verlaesst oder "Spaeter
// weitermachen" waehlt. Issue #617, Punkte 3 und 4; ADR 0265, Folge vom
// 2026-10-10.
//
// Bis dahin lag das allein im Browser (sessionStorage) und ging beim
// Zuruecksetzen des Kontos verloren; ein Testlauf liess sich daran nicht
// nachvollziehen. Lasse, 2026-10-10: festhalten, auch damit sich mit
// externen Testern nachvollziehen laesst, wo ein Vermieter haengen bleibt.
//
// **So wenig wie moeglich.** Ein Vermerk nennt die Art, die Seite aus einer
// festen Liste und hoechstens die Kennung eines Dokuments. Nie, was auf der
// Seite eingegeben war, nie eine Adresse mit Parametern, nie freien Text: was
// nicht auf der Liste steht, wird abgewiesen statt gespeichert.
//
// **Seit dem 2026-10-16 auch der Wiedereinstieg** (#617, #1150; Lasse:
// „sicher ist sicher“). „Spaeter weitermachen“ merkt sich die Seite am Profil
// (Migration 0132), nicht mehr nur im sessionStorage des Browsers; der
// Einrichtungsstand gibt sie zurueck (`spaeter_weitermachen`). Oeffnet der
// Vermieter danach eine Seite der Einrichtung, ist er wieder eingestiegen,
// und sie wird geleert.

import { vermerke, type Handlung } from './protokoll.ts';
import { absage, type Angemeldet } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';

/** Die Seiten der Einrichtung, wie sie unter app/einrichtung/ stehen. */
export const EINRICHTUNGSSEITEN = [
  '/einrichtung/konto',
  '/einrichtung/profil',
  '/einrichtung/upload',
  '/einrichtung/upload/mietvertraege',
  '/einrichtung/upload/mietvertraege/pruefen',
  '/einrichtung/upload/objekte',
  '/einrichtung/upload/abrechnung',
  '/einrichtung/upload/abrechnung/pruefen',
  '/einrichtung/upload/abrechnung/umlage',
  '/einrichtung/objekt',
  '/einrichtung/mietverhaeltnisse',
  '/einrichtung/abschluss',
  '/einrichtung/angekommen',
  '/einrichtung/spaeter',
] as const;

/**
 * Die Arten eines Vermerks:
 * - `seite_besucht`: der Vermieter hat die Seite geoeffnet. Aus der Folge
 *   dieser Vermerke ergibt sich die Reihenfolge der Schritte (Punkt 4).
 * - `pruefseite_verlassen`: er hat eine Pruefseite verlassen, ohne zu
 *   uebernehmen oder zu speichern, mit dem Dokument, das offen war (Punkt 3).
 * - `spaeter_weitermachen`: er hat "Spaeter weitermachen" gewaehlt (Punkt 3).
 */
export const VERMERKARTEN = ['seite_besucht', 'pruefseite_verlassen', 'spaeter_weitermachen'] as const;
export type Vermerkart = (typeof VERMERKARTEN)[number];

const HANDLUNG: Record<Vermerkart, Handlung> = {
  seite_besucht: 'einrichtung.seite_besucht',
  pruefseite_verlassen: 'einrichtung.pruefseite_verlassen',
  spaeter_weitermachen: 'einrichtung.spaeter_weitermachen',
};

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type Einrichtungsvermerk = { art: Vermerkart; seite: (typeof EINRICHTUNGSSEITEN)[number]; beleg_id: string | null };

/** Der Rumpf als Vermerk, oder warum nicht. Rein. */
export function vermerkAus(roh: unknown): { ok: true; vermerk: Einrichtungsvermerk } | Fehler {
  const r = (roh ?? {}) as { art?: unknown; seite?: unknown; beleg_id?: unknown };
  if (!VERMERKARTEN.includes(r.art as Vermerkart)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'art');
  }
  if (!EINRICHTUNGSSEITEN.includes(r.seite as (typeof EINRICHTUNGSSEITEN)[number])) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'seite');
  }
  const beleg = r.beleg_id ?? null;
  if (beleg !== null && (typeof beleg !== 'string' || !KENNUNG.test(beleg))) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'beleg_id');
  }
  return {
    ok: true,
    vermerk: { art: r.art as Vermerkart, seite: r.seite as Einrichtungsvermerk['seite'], beleg_id: beleg as string | null },
  };
}

/**
 * Schreibt den Vermerk ins Protokoll. Ein Dokument eines anderen Kontos kann
 * nicht genannt werden, ohne dass es auffiele: das Protokoll speichert nur die
 * Kennung, und lesen darf jeder nur seine eigenen Zeilen (ADR 0068).
 */
export async function vermerkeEinrichtung(angemeldet: Angemeldet, roh: unknown): Promise<{ ok: true } | Fehler> {
  const gelesen = vermerkAus(roh);
  if (!gelesen.ok) return gelesen;
  const { art, seite, beleg_id } = gelesen.vermerk;
  await vermerke(
    angemeldet, HANDLUNG[art], beleg_id === null ? undefined : { art: 'beleg', id: beleg_id }, { seite },
  );
  await merkeWiedereinstieg(angemeldet, art, seite);
  return { ok: true };
}

/**
 * Wo der Vermieter weitermachen wollte, am Profil (#617, Migration 0132).
 *
 * - `spaeter_weitermachen` setzt die Seite und den Zeitpunkt.
 * - `seite_besucht` leert beides: er ist wieder in der Einrichtung. Die Seite
 *   „Bis spaeter“ selbst zaehlt dafuer nicht.
 * - `pruefseite_verlassen` aendert nichts.
 *
 * Scheitert das Schreiben, geht es auf die Serverkonsole, und der Vermerk
 * antwortet trotzdem `ok`: er haelt nichts auf (Durchsicht zu #1150,
 * Befund 6).
 *
 * Ohne Profil (vor dem Schritt „Profil“) gibt es keine Zeile, und gemerkt
 * wird nichts; der Einrichtungsstand fuehrt dann ohnehin dorthin (`weiter`).
 */
async function merkeWiedereinstieg(
  angemeldet: Angemeldet,
  art: Vermerkart,
  seite: Einrichtungsvermerk['seite'],
): Promise<void> {
  if (seite === '/einrichtung/spaeter' || art === 'pruefseite_verlassen') return;
  const { client, benutzerId } = angemeldet;
  const geschrieben = art === 'spaeter_weitermachen'
    ? await client.from('profil')
      .update({ einrichtung_spaeter_seite: seite, einrichtung_spaeter_am: new Date().toISOString() })
      .eq('id', benutzerId)
    : await client.from('profil')
      .update({ einrichtung_spaeter_seite: null, einrichtung_spaeter_am: null })
      .eq('id', benutzerId).not('einrichtung_spaeter_seite', 'is', null);
  if (geschrieben.error) console.error(`Wiedereinstieg merken (${art}): ${geschrieben.error.message}`);
}
