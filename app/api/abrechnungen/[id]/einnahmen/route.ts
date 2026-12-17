// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der letzte Schritt des Laufs: was im Zeitraum hereinkommen sollte, und der
// Haken darunter. ADR 0077, ADR 0095.
//
// Seit ADR 0231 darf `[id]` auch `objekt:jahr` sein. Das Lesen braucht dann
// keinen festgehaltenen Stand; das Bestaetigen braucht den Fingerabdruck der
// Zahlen und haelt den Stand selbst fest.

import { ladeEinnahmen, setzeEinnahmenbestaetigung } from '@/lib/server/einnahmen';
import { standFuerHandlung } from '@/lib/server/schnappschuss';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await ladeEinnahmen(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as
    { bestaetigt?: unknown; fingerabdruck?: unknown } | null;
  if (typeof rumpf?.bestaetigt !== 'boolean') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'bestaetigt'), anfrage);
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

  const ergebnis = await setzeEinnahmenbestaetigung(angemeldet, stand.abrechnung_id, rumpf.bestaetigt);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      rumpf.bestaetigt
        ? 'abrechnung.einnahmen_bestaetigt'
        : 'abrechnung.einnahmen_bestaetigung_zurueckgenommen',
      { art: 'abrechnung', id: stand.abrechnung_id },
      // Der genannte Sollbetrag gehoert in den Vermerk: er ist das, was
      // bestaetigt wurde, und ohne ihn stuende im Protokoll nur, dass
      // irgendetwas abgehakt wurde. ADR 0068.
      { soll_cent: ergebnis.soll_cent },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
