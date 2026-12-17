// Ob die Station eines Dokuments fertig gelesen ist. ADR 0278, ADR 0279, ADR 0297.
//
// Herausgeloest aus `nachDemLesen` (lib/server/eigene-abrechnung.ts), weil die
// gezielten Rueckfragen dieselbe Frage stellen: gefragt wird erst an der
// fertigen Fassung, beim Mietvertrag wie bei der eigenen Abrechnung. Eine
// Antwort ist ein Nutzerzustand am Kopf, und ein Kopf mit Nutzerzustand wird
// nicht mehr zusammengefuegt (`traegtNutzerzustand`, lib/beleg/zusammenfuegen.ts).

import { istVorauswahl } from '../beleg/weiche.ts';
import type { Angemeldet } from './supabase.ts';
import { ungeleseneBlaetter } from './ungelesen.ts';
import { ladeLesestand } from './upload.ts';
import { stapelstandOhneStation } from './zusammenfuegen.ts';

/**
 * Ob die Station eines Blattes noch offen ist: ein Blatt wartet auf sein
 * Lesen, oder sie ist noch nicht fertig zusammengefuegt und nachgelesen
 * (ADR 0278, `ladeLesestand`). Vorher kann ein Blatt noch an ein anderes
 * Dokument gehen oder mit dem Fragebogen der eigenen Abrechnung neu gelesen
 * werden; uebernommen und gefragt wird erst an der fertigen Fassung. Laesst
 * sich das nicht feststellen, gilt sie als nicht fertig. Null: die
 * ungelesenen Blaetter liessen sich nicht lesen.
 */
export async function stationsstand(
  angemeldet: Angemeldet,
  stufe: string | null,
  belegId: string,
): Promise<{ offen: boolean; nichtFertig: boolean } | null> {
  const ungelesen = await ungeleseneBlaetter(angemeldet, stufe);
  if (!Array.isArray(ungelesen)) {
    console.error(`Nach dem Lesen, Dokument ${belegId}: ${ungelesen.meldung}`);
    return null;
  }
  if (ungelesen.length > 0) return { offen: true, nichtFertig: false };
  // Ohne Station (ADR 0362, Punkt 6): offen, solange das Dokument noch
  // zusammengefuegt wird oder an ihm noch nachzulesen ist. Bis zum 2026-10-14
  // war ein Blatt ohne Station fertig, sobald nichts mehr ungelesen war.
  if (stufe === null) {
    const stand = await stapelstandOhneStation(angemeldet.client);
    if (stand === null) return null;
    const zeile = await angemeldet.client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
    const kopf = (zeile.data as { teil_von?: string | null } | null)?.teil_von ?? belegId;
    const offen = stand.stapel.has(kopf) || stand.nachzulesen.includes(kopf);
    return { offen, nichtFertig: offen };
  }
  if (!istVorauswahl(stufe)) return { offen: false, nichtFertig: false };
  const lesestand = await ladeLesestand(angemeldet);
  if (!lesestand.ok) console.error(`Nach dem Lesen, Lesestand: ${lesestand.meldung}`);
  const station = lesestand.ok ? lesestand.stationen.find((s) => s.stufe === stufe) : undefined;
  const nichtFertig = !lesestand.ok || (station !== undefined && !station.fertig);
  return { offen: nichtFertig, nichtFertig };
}
