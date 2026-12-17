// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Mietvertrag wird als frueherer Vertrag abgelegt statt uebernommen: die
// gewaehlte Wohnung hat ein juengeres Mietverhaeltnis, das vor dem Stichtag
// begann, oder -- seit ADR 0223 -- der Mieter ist ausgezogen (`auszug`), vor
// dem Stichtag oder mit der Antwort, dass fuer die Zeit nichts mehr offen ist.
// Es entsteht kein Mietverhaeltnis; das Blatt traegt danach sein Haus und die
// Kennzeichnung und bleibt ungeprueft.
//
// Ob das zutrifft, rechnet der Server selbst nach. Trifft es nicht zu, legt
// er nichts ab.
//
// Siehe ADR 0213, Punkt 4, und ADR 0223.

import { legeAlsFruehererVertragAb, type Ablageeingabe } from '@/lib/server/uebernahme';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as Ablageeingabe | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await legeAlsFruehererVertragAb(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'beleg.frueher_abgelegt',
      { art: 'beleg', id: ergebnis.beleg_id },
      {
        objekt_id: ergebnis.objekt_id,
        einheit_id: ergebnis.einheit_id,
        nachfolger_id: ergebnis.nachfolger_id,
        auszug: ergebnis.auszug,
        auszug_noch_offen: ergebnis.auszug_noch_offen,
      },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
