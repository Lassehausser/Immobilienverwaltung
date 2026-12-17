// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Verteilerschluessel fuer eine Kostenart: er gilt fuer jede Kostenzeile
// dieser Kostenart, die in der Abrechnung des Jahres zaehlt und keinen hat.
// Zeilen mit einem Schluessel bleiben. POST mit `{ kostenart_code,
// umlageschluessel?, umlagefaehig?, einheit_id? }`. Die Antwort auf das
// Buendel `schluessel_je_kostenart`. ADR 0374, Issue #976.
//
// Das Jahr steht im Pfad und nicht im Rumpf, wie bei den Nachbarrouten.

import { setzeSchluesselJeKostenart } from '@/lib/server/listenantworten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await setzeSchluesselJeKostenart(angemeldet, id, jahr, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'kostenposition.schluessel_je_kostenart', { art: 'objekt', id }, {
    jahr, kostenart: ergebnis.kostenart_code, schluessel: ergebnis.umlageschluessel, positionen: ergebnis.positionen,
  });
  return Response.json(ergebnis);
}
