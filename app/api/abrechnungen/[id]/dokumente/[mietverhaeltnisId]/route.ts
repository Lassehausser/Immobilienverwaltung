// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Den Entwurf des Dokuments fuer ein Mietverhaeltnis erzeugen und ablegen.
// `[id]` ist ein festgehaltener Stand oder, mit `fingerabdruck` im Rumpf,
// `objekt:jahr`: dann haelt der Server den Stand vorher fest, wenn er nur die
// Zahlen traegt, die der Vermieter gesehen hat (ADR 0231). Die Datei selbst
// kommt ueber `GET /api/ausgang/[id]`. ADR 0246.

import { erzeugeEntwurf } from '@/lib/server/ausgang';
import { standFuerHandlung } from '@/lib/server/schnappschuss';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; mietverhaeltnisId: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, mietverhaeltnisId } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => ({})) as { fingerabdruck?: unknown } | null;
  const abdruck = rumpf?.fingerabdruck;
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

  const ergebnis = await erzeugeEntwurf(angemeldet, stand.abrechnung_id, mietverhaeltnisId);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'ausgang.entwurf_erzeugt', { art: 'ausgangsfassung', id: ergebnis.fassung.id }, {
    abrechnung_id: stand.abrechnung_id, mietverhaeltnis_id: mietverhaeltnisId, pruefsumme: ergebnis.fassung.pruefsumme,
  });
  return Response.json(ergebnis, { status: 200 });
}
