// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Blatt, das die Software ohne Pruefbildschirm uebernommen hat, wird
// bestaetigt: ein Mietvertrag beim Wiedereinstieg auf dem Pruefbildschirm,
// eine eigene Abrechnung einzeln. Es entsteht nichts Neues; das Blatt wird
// geprueft, und der Feldabgleich haelt fest, was jetzt gilt.
//
// Eine Nutzerhandlung nach Regel 8: ohne `bestaetigt: true` im Rumpf
// geschieht nichts. Siehe ADR 0206, Punkt 6.

import { bestaetigeUebernahme } from '@/lib/server/uebernahme';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as { bestaetigt?: unknown } | null;
  const ergebnis = await bestaetigeUebernahme(angemeldet, id, rumpf?.bestaetigt === true);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.uebernahme_bestaetigt', { art: 'beleg', id: ergebnis.beleg_id }, {
      am: 'pruefbildschirm',
      mietverhaeltnis_id: ergebnis.mietverhaeltnis_id,
      eigene_abrechnung_id: ergebnis.eigene_abrechnung_id,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
