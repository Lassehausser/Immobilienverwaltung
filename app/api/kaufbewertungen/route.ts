// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Bewertungen vor dem Kauf: auflisten und anlegen. Migration 0119, ADR 0349.

import { legeKaufbewertungAn, listeKaufbewertungen } from '@/lib/server/kaufbewertung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await listeKaufbewertungen(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await legeKaufbewertungAn(angemeldet, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'kaufbewertung.gespeichert', { art: 'kaufbewertung', id: ergebnis.kaufbewertung.id }, {
      kaufpreis_cent: ergebnis.kaufbewertung.eingaben.kaufpreisCent,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
