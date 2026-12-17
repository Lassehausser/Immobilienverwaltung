// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die gezahlte Miete eines Mietverhaeltnisses fuer ein Abrechnungsjahr
// bestaetigen, ohne Bankanbindung. ADR 0399, Migration 0140.

import { setzeMietbestaetigung } from '@/lib/server/finanzen';
import type { Mietbestaetigungseingabe } from '@/lib/server/finanzen';
import { absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const j = Number(jahr);
  if (!Number.isInteger(j) || j < 1900 || j > 2200) {
    return antwortFehler(absage('rumpf_ungueltig', 'keine_zahl', { angabe: 'jahr' }, 'jahr'), anfrage);
  }
  // Die Form des Rumpfs prueft der Server; ohne Rumpf fehlen die Angaben.
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const eingabe = (rumpf ?? {}) as Mietbestaetigungseingabe;
  const ergebnis = await setzeMietbestaetigung(angemeldet, id, j, eingabe);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'finanzen.miete_bestaetigt', { art: 'objekt', id }, {
      jahr: j,
      mietverhaeltnis_id: eingabe.mietverhaeltnis_id,
      vollstaendig: eingabe.vollstaendig === true,
      betrag_cent: eingabe.betrag_cent ?? null,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
