// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das ist der Schritt aus Regel 8 fuer ein Dokument an den Mieter: der
// Vermieter gibt die Datei frei, die er gesehen hat. Der Rumpf nennt ihre
// Pruefsumme; stimmt sie nicht, wird nichts gesetzt. ADR 0246.

import { gibFassungFrei } from '@/lib/server/ausgang';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as { pruefsumme?: unknown } | null;
  const ergebnis = await gibFassungFrei(angemeldet, id, rumpf?.pruefsumme);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  // Regel 8: die Freigabe ist eine Handlung des Vermieters und steht deshalb
  // im Protokoll, mit Nummer und Pruefsumme.
  await vermerke(angemeldet, 'ausgang.freigegeben', { art: 'ausgangsfassung', id }, {
    fassung: ergebnis.fassung.fassung, pruefsumme: ergebnis.fassung.pruefsumme, abgeloest: ergebnis.abgeloest,
    rechnungen_geprueft: ergebnis.rechnungen_geprueft,
  });
  return Response.json(ergebnis, { status: 200 });
}
