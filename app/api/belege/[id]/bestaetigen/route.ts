// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.

import { bestaetigeAusRumpf, nimmBestaetigungZurueck, type BestaetigungEingang } from '@/lib/server/bestaetigen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;

  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  // Mit `modus: 'neu_uebernehmen'` das Speichern an einer uebernommenen
  // Rechnung (ADR 0359), sonst das Bestaetigen wie bisher. Welcher Weg, sagt
  // `bestaetigeAusRumpf`.
  const ergebnis = await bestaetigeAusRumpf(angemeldet, id, rumpf as BestaetigungEingang);
  // Die Bestaetigung ist der Schritt, an dem aus einem gelesenen Beleg Zahlen
  // werden (ADR 0052). Von allen Belegvermerken ist dieser der wichtigste.
  if (ergebnis.ok && ergebnis.objekt_zugeordnet) {
    // Beim Bestaetigen aus dem Eingang zugeordnet (Issue #578): derselbe
    // Vermerk wie an der eigenen Route, damit das Protokoll keinen der beiden
    // Wege verschweigt.
    await vermerke(
      angemeldet, 'beleg.zugeordnet', { art: 'beleg', id }, { objekt_id: ergebnis.objekt_zugeordnet },
    );
  }
  if (ergebnis.ok && 'aenderung' in ergebnis && ergebnis.aenderung !== undefined) {
    // „nichts“ getrennt von „kopf“ (#1195, B10-A), damit das Protokoll beide unterscheidet.
    const aenderung = 'unveraendert' in ergebnis && ergebnis.unveraendert ? 'nichts' : ergebnis.aenderung;
    await vermerke(angemeldet, 'beleg.neu_gespeichert', { art: 'beleg', id }, { aenderung });
  } else if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.bestaetigt', { art: 'beleg', id });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

/**
 * Die Bestaetigung zuruecknehmen, damit ein Tippfehler nicht endgueltig ist.
 *
 * ADR 0021 verlangt es, ADR 0052 hatte den Weg nicht gebaut.
 */
export async function DELETE(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await nimmBestaetigungZurueck(angemeldet, id);
  if (ergebnis.ok) await vermerke(angemeldet, 'beleg.bestaetigung_zurueckgenommen', { art: 'beleg', id });
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
