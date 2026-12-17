// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.
//
// Eine Rechnung ohne Datei, ADR 0383. Derselbe Rumpf wie beim Bestaetigen
// einer Rechnung (`POST /api/belege/[id]/bestaetigen`), dazu die Kennung des
// neuen Belegs in `beleg_id`; dieselbe Antwort.

import { erfasseRechnungOhneDatei } from '@/lib/server/rechnung-ohne-datei';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  // Was kein JSON ist, kommt als leerer Rumpf an und wird mit allen Maengeln
  // abgewiesen, wie ein leeres Formular.
  const rumpf: unknown = await anfrage.json().catch(() => null);
  const ergebnis = await erfasseRechnungOhneDatei(angemeldet, rumpf);
  // Anlegen und Bestaetigen in einem Schritt, deshalb ein eigener Vermerk.
  // Nur das Objekt, nie Betraege oder Lieferanten (ADR 0068). Eine
  // Wiederholung mit derselben Kennung hat nichts erfasst und vermerkt nichts.
  if (ergebnis.ok && !ergebnis.schon_erfasst) {
    const objekt = (rumpf as { objekt_id?: unknown }).objekt_id;
    await vermerke(angemeldet, 'beleg.ohne_datei_erfasst', { art: 'beleg', id: ergebnis.beleg_id }, {
      objekt_id: typeof objekt === 'string' ? objekt : null,
      positionen: ergebnis.positionen,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
