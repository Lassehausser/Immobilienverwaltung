// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Wohnflaeche und Miteigentumsanteil mehrerer Einheiten eines Objekts, im
// Schritt der Abrechnung selbst, in einer Anfrage und ganz oder gar nicht.
// POST mit `{ antworten: [{ einheit_id, wohnflaeche_m2?, miteigentumsanteil? }] }`.
// Die Antwort auf `keine_wohnflaeche` und `keine_miteigentumsanteile`.
// ADR 0374 und ADR 0373, Punkt 1; Issue #976.

import { setzeFlaechenUndAnteile } from '@/lib/server/listenantworten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await setzeFlaechenUndAnteile(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  for (const e of ergebnis.einheiten) {
    await vermerke(angemeldet, 'einheit.flaeche_und_anteil_gesetzt', { art: 'einheit', id: e.einheit_id }, {
      wohnflaeche_m2: e.wohnflaeche_m2, miteigentumsanteil: e.miteigentumsanteil,
    });
  }
  return Response.json(ergebnis);
}
