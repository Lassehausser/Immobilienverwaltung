// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das eigene Konto eines Hauses, abweichend vom Profil. PUT mit
// `{ iban, kontoinhaber }` setzt es, PUT mit `null` entfernt es -- dann gilt
// wieder das des Profils. Gelesen wird es mit dem Objekt (Feld
// `zahlungskonto`). ADR 0243.

import { setzeObjektZahlungskonto } from '@/lib/server/zahlungskonto';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  // `null` ist ein gueltiger Rumpf, und deshalb kein Rueckfall auf null beim
  // Lesen: ein kaputter Rumpf darf das Zahlungskonto nicht entfernen.
  let rumpf: unknown;
  try {
    rumpf = await anfrage.json();
  } catch {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await setzeObjektZahlungskonto(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(
    angemeldet,
    'objekt.zahlungskonto_gesetzt',
    { art: 'objekt', id },
    { gesetzt: ergebnis.zahlungskonto !== null },
  );
  return Response.json(ergebnis, { status: 200 });
}
