// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das Standardkonto fuer die Dokumente an den Mieter. PUT mit
// `{ iban, kontoinhaber }` setzt es, PUT mit `null` entfernt es. Gelesen wird
// es mit dem Profil (`GET /api/profil`, Feld `zahlungskonto`). ADR 0243.

import { setzeProfilZahlungskonto } from '@/lib/server/zahlungskonto';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function PUT(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  // `null` ist ein gueltiger Rumpf, und deshalb kein Rueckfall auf null beim
  // Lesen: ein kaputter Rumpf darf das Zahlungskonto nicht entfernen.
  let rumpf: unknown;
  try {
    rumpf = await anfrage.json();
  } catch {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await setzeProfilZahlungskonto(angemeldet, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(
    angemeldet,
    'profil.zahlungskonto_gesetzt',
    { art: 'profil', id: angemeldet.benutzerId },
    { gesetzt: ergebnis.zahlungskonto !== null },
  );
  return Response.json(ergebnis, { status: 200 });
}
