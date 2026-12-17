// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein einzelnes Ergebnis abhaken. Eine eigene Route neben der Freigabe der
// ganzen Abrechnung, weil es zwei verschiedene Handlungen sind: hier liest der
// Vermieter einen Brief, dort gibt er den Stapel zur Post.
//
// Mit `fingerabdruck` darf `[id]` auch `objekt:jahr` sein, und der Server
// haelt den Stand selbst fest, wenn die Zahlen noch dieselben sind. Ohne ihn
// seit dem 2026-10-06 abgelehnt. ADR 0231, #701.

import { gibErgebnisFrei, standFuerHandlung } from '@/lib/server/schnappschuss';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; mietverhaeltnisId: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, mietverhaeltnisId } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as
    { freigegeben?: unknown; fingerabdruck?: unknown } | null;
  if (typeof rumpf?.freigegeben !== 'boolean') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'freigegeben'), anfrage);
  }
  const abdruck = rumpf.fingerabdruck;
  if (abdruck !== undefined && typeof abdruck !== 'string') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'fingerabdruck'), anfrage);
  }

  const stand = await standFuerHandlung(angemeldet, id, abdruck);
  if (!stand.ok) return antwortFehler(stand, anfrage);
  const fest = stand.festgehalten;
  if (fest && !fest.beibehalten) {
    await vermerke(angemeldet, 'abrechnung.festgehalten', { art: 'abrechnung', id: fest.abrechnung_id }, {
      objekt_id: fest.objekt_id, jahr: fest.jahr, positionen: fest.positionen,
    });
  }

  const ergebnis = await gibErgebnisFrei(angemeldet, stand.abrechnung_id, mietverhaeltnisId, rumpf.freigegeben);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      rumpf.freigegeben ? 'abrechnung.freigegeben' : 'abrechnung.freigabe_zurueckgenommen',
      { art: 'abrechnung', id: stand.abrechnung_id },
      { mietverhaeltnis_id: mietverhaeltnisId },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
