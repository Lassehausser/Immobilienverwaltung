// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Anschrift nach Auszug fuer die Mieter eines Mietverhaeltnisses. PUT mit
// `{ anschrift: "Gartenweg 3\n79100 Freiburg" }` setzt sie, mit
// `{ anschrift: null }` wird sie entfernt. Gebraucht fuer das Dokument an
// Mieter, die ausgezogen sind. ADR 0246.
//
// Der Ausweg, wenn der Vermieter die neue Anschrift nicht kennt:
// `{ an_wohnungsanschrift: true }`, die Abrechnung geht an die bisherige
// Anschrift der Wohnung; `false` nimmt die Wahl zurueck. Beide Schluessel
// zugleich sind eine Absage. ADR 0316, Punkt 3.

import { setzeAnschriftNachAuszug, setzeNachAuszugAnWohnungsanschrift } from '@/lib/server/mieter';
import { vermerke } from '@/lib/server/protokoll';
import { absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => undefined) as { anschrift?: unknown; an_wohnungsanschrift?: unknown } | undefined;
  const mitAnschrift = Boolean(rumpf && typeof rumpf === 'object' && 'anschrift' in rumpf);
  const mitWahl = Boolean(rumpf && typeof rumpf === 'object' && 'an_wohnungsanschrift' in rumpf);
  if (!rumpf || mitAnschrift === mitWahl) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'anschrift'), anfrage);
  }
  const ergebnis = mitWahl
    ? await setzeNachAuszugAnWohnungsanschrift(angemeldet, id, rumpf.an_wohnungsanschrift)
    : await setzeAnschriftNachAuszug(angemeldet, id, rumpf.anschrift);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  // Die Anschrift selbst gehoert nicht ins Protokoll.
  await vermerke(angemeldet, 'mietverhaeltnis.anschrift_nach_auszug', { art: 'mietverhaeltnis', id }, {
    gesetzt: ergebnis.anschrift !== null,
    an_wohnungsanschrift: ergebnis.an_wohnungsanschrift,
  });
  return Response.json(ergebnis, { status: 200 });
}
