// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Aenderung der Vorauszahlung aus einer eigenen Abrechnung als Stufe
// eintragen, auf die Bestaetigung des Vermieters. Der Vorschlag selbst steht
// am Vorschlag der Abrechnung (`vorauszahlungsaenderung`) und in der Liste
// unter /api/vorauszahlungsaenderungen. ADR 0325, Issue #865.

import { bestaetigeVorauszahlungsaenderung } from '@/lib/server/vorauszahlungsaenderung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf: unknown = await anfrage.json().catch(() => undefined);
  if (rumpf === undefined) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const { id } = await zusammenhang.params;
  const ergebnis = await bestaetigeVorauszahlungsaenderung(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'mietanpassung.eingetragen', { art: 'mietanpassung', id: ergebnis.mietanpassung_id }, {
      aus: 'eigene_abrechnung', beleg_id: ergebnis.beleg_id, mietverhaeltnis_id: ergebnis.mietverhaeltnis_id,
      anlass: 'vorauszahlungsanpassung', gilt_ab: ergebnis.gilt_ab,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
