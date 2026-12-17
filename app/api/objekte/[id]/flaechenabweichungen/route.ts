// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Antworten auf eine abweichende Wohnflaeche aus der eigenen Abrechnung,
// im Schritt der Abrechnung selbst, in einer Anfrage und ganz oder gar nicht.
// POST mit `{ antworten: [{ einheit_id, beleg_id, antwort, wohnflaeche_m2? }] }`,
// `antwort` ist `uebernehmen`, `behalten` oder `eigene` (dann mit
// `wohnflaeche_m2`). Die Antwort auf den Hinweis `wohnflaeche_weicht_ab`.
// ADR 0385 und ADR 0374; Issue #1163.

import { beantworteFlaechenabweichungen } from '@/lib/server/listenantworten';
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
  const ergebnis = await beantworteFlaechenabweichungen(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  for (const e of ergebnis.einheiten) {
    await vermerke(angemeldet, 'einheit.flaechenabweichung_beantwortet', { art: 'einheit', id: e.einheit_id }, {
      antwort: e.antwort, wohnflaeche_m2: e.wohnflaeche_m2, beleg_id: e.beleg_id, behalten: e.behalten,
    });
  }
  return Response.json(ergebnis);
}
