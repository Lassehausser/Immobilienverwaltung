// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Kaufpreis und Darlehen eines Hauses ersetzen. Migration 0040, ADR 0109.

import { speichereFinanzierung } from '@/lib/server/finanzen';
import type { Finanzierungseingabe } from '@/lib/server/finanzen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function PUT(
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

  const ergebnis = await speichereFinanzierung(angemeldet, id, rumpf as Finanzierungseingabe);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'finanzierung.gespeichert', { art: 'objekt', id }, {
      kaufpreis_cent: ergebnis.finanzierung.anschaffung?.kaufpreis_cent ?? null,
      darlehen: ergebnis.finanzierung.darlehen.length,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
