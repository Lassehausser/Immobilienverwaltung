// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Eine Bewertung vor dem Kauf: lesen, aendern, entfernen. Migration 0119, ADR 0349.

import { aendereKaufbewertung, entferneKaufbewertung, ladeKaufbewertung } from '@/lib/server/kaufbewertung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

type Zusammenhang = { params: Promise<{ id: string }> };

export async function GET(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await ladeKaufbewertung(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}

export async function PUT(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await aendereKaufbewertung(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'kaufbewertung.gespeichert', { art: 'kaufbewertung', id }, {
      kaufpreis_cent: ergebnis.kaufbewertung.eingaben.kaufpreisCent,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}

export async function DELETE(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await entferneKaufbewertung(angemeldet, id);
  if (ergebnis.ok) await vermerke(angemeldet, 'kaufbewertung.entfernt', { art: 'kaufbewertung', id });
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
