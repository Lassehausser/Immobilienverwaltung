// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Antwort auf die Frage der Abrechnung, wenn ein uebernommenes Schreiben
// eine andere bisherige Vorauszahlung nennt (Hindernis
// `bisheriger_betrag_offen`): galt sie schon vor dem Beginn des Zeitraums,
// oder ab welchem Monat? Der Server rechnet den Zeitraum aus Objekt und Jahr
// selbst und haelt die Antwort gegen die Frage. ADR 0519, Issue #1718.

import { beantworteBisherigenBetrag } from '@/lib/server/bisheriger-betrag';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const zahl = Number(jahr);
  if (!Number.isInteger(zahl) || zahl < 1900 || zahl > 2200) {
    return antwortFehler(absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr'), anfrage);
  }
  const rumpf = await anfrage.json().catch(() => null) as Parameters<typeof beantworteBisherigenBetrag>[3] | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await beantworteBisherigenBetrag(angemeldet, id, zahl, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'abrechnung.bisheriger_betrag_beantwortet', { art: 'mietanpassung', id: ergebnis.mietanpassung_id }, {
      objekt_id: id, jahr: zahl, antwort: rumpf.antwort, ab: rumpf.ab ?? null,
      gueltig_ab: ergebnis.gueltig_ab, gueltig_ab_fruehestens: ergebnis.gueltig_ab_fruehestens,
      stufe_mietanpassung_id: ergebnis.stufe_mietanpassung_id,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
