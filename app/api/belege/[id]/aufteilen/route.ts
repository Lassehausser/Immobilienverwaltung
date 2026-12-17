// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Dokument aus mehreren Dateien aufteilen, am Kopf: welche Dateien
// entfernt, welche als eigenes Dokument abgespalten werden. Was danach ohne
// Lesung dasteht, nennt die Antwort unter `neu_zu_lesen`. Festlegung von Lasse
// vom 2026-09-29, ADR 0218.
//
// Was entfernt wurde, laesst sich eine Viertelstunde lang zurueckholen; die
// Antwort nennt die Kennung unter `wiederherstellen`. ADR 0330.

import { after } from 'next/server';
import { teileAuf, type Nacharbeit } from '@/lib/server/belege';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

/**
 * Was nach der Antwort laeuft: Datei beiseitelegen, Anzeigefassungen und
 * Vermerk (ADR 0330, Punkt 7). Ausserhalb einer Anfrage wirft `after()`; dann
 * laeuft es sofort und wird abgewartet.
 */
const nachDerAntwort: Nacharbeit = (aufgabe) => {
  try {
    after(aufgabe);
  } catch {
    return aufgabe();
  }
};

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  // Ein Vermerk je Datei, sobald ihr Schritt vollstaendig ist.
  const einzelheiten = (kopfId: string) => ({ kopf: kopfId, anlass: 'aufteilen' });
  const ergebnis = await teileAuf(angemeldet, id, rumpf as Record<string, unknown>, {
    entfernt: (belegId, kopfId) => vermerke(
      angemeldet, 'beleg.entfernt', { art: 'beleg', id: belegId }, einzelheiten(kopfId),
    ),
    abgespalten: (belegId, kopfId) => vermerke(
      angemeldet, 'beleg.abgespalten', { art: 'beleg', id: belegId }, einzelheiten(kopfId),
    ),
    geloest: (belegId, kopfId) => vermerke(
      angemeldet, 'beleg.geloest', { art: 'beleg', id: belegId }, einzelheiten(kopfId),
    ),
  }, nachDerAntwort);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
