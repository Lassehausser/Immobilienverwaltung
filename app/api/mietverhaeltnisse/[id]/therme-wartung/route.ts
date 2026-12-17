// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Antwort auf die Frage nach Wartung und Schornsteinfeger der eigenen
// Therme (Kennung `therme_wartung_frage`), je Mietverhaeltnis. PUT mit
// `{ wartung_eigene_therme: 'mieter_selbst' | 'vermieter_legt_um' | null }`;
// null nimmt die Antwort zurueck. ADR 0487, Punkt 2.

import { beantworteThermeWartung } from '@/lib/server/zentralheizung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await beantworteThermeWartung(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'mietverhaeltnis.therme_wartung_beantwortet', { art: 'mietverhaeltnis', id }, {
    wartung_eigene_therme: ergebnis.wartung_eigene_therme,
  });
  return Response.json(ergebnis);
}
