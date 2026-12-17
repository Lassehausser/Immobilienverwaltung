// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.

import { after } from 'next/server';
import { entferneBeleg, type Nacharbeit } from '@/lib/server/belege';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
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

/**
 * Genau diese eine Datei, und nur solange sie nicht bestaetigt ist.
 *
 * Was an ihr haengt, wird geloest und nicht mitgeloescht, und jedes geloeste
 * Dokument bekommt seinen eigenen Vermerk — geschrieben, sobald es geloest
 * ist, auch wenn das Entfernen danach noch scheitert. ADR 0218.
 *
 * Die Antwort kommt, sobald die Zeile geloescht ist; Datei und Vermerk danach.
 * Sie nennt die Kennung, mit der sich das Entfernen eine Viertelstunde lang
 * zurueckholen laesst. ADR 0330.
 */
export async function DELETE(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await entferneBeleg(angemeldet, id, (teilId, kopfId) => vermerke(
    angemeldet, 'beleg.geloest', { art: 'beleg', id: teilId }, { kopf: kopfId, anlass: 'kopf_entfernt' },
  ), nachDerAntwort);
  if (ergebnis.ok) await nachDerAntwort(() => vermerke(angemeldet, 'beleg.entfernt', { art: 'beleg', id }));
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
