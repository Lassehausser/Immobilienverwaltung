// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Wann mehrere Rechnungen eines Objekts bezahlt wurden, in einer Anfrage und
// ganz oder gar nicht. POST mit `{ antworten: [{ beleg_id, bezahlt_im_monat?,
// zahlungsdatum?, bezahlt_im_jahr? }] }`, je Antwort dieselben Regeln wie
// `POST /api/belege/[id]/zahlung` (ADR 0355). Die Antwort auf das Buendel
// `zahlungsmonate_fehlen`. ADR 0374, Issue #976.

import { setzeBelegzahlungen } from '@/lib/server/listenantworten';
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
  const ergebnis = await setzeBelegzahlungen(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  for (const b of ergebnis.belege) {
    await vermerke(angemeldet, 'beleg.zahlung_gesetzt', { art: 'beleg', id: b.beleg_id }, {
      bezahlt_im_monat: b.bezahlt_im_monat ?? null,
      bezahlt_im_jahr: b.bezahlt_im_jahr,
      zahlungsdatum: b.zahlungsdatum,
    });
  }
  return Response.json(ergebnis);
}
