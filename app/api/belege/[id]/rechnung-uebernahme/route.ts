// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Eine durchweg klar gelesene Rechnung ohne Karte uebernehmen (ADR 0315,
// Punkt 2). Ohne Rumpf: die Werte kommen aus der gespeicherten Lesung, nicht
// aus der Anfrage, und ob die Rechnung klar genug ist, stellt der Server
// selbst fest (`uebernimmRechnungOhneKarte`). Sonst `nicht_klar_gelesen` mit
// dem, was nicht klar ist, und die Rechnung bleibt zu pruefen.
//
// POST: es entsteht etwas, einmal. Eine zweite Anfrage antwortet mit
// `schon_uebernommen` und schreibt nichts.

import { nachRueckfrage, uebernimmRechnungOhneKarte } from '@/lib/server/rechnung-ohne-karte';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await uebernimmRechnungOhneKarte(angemeldet, id);
  if (ergebnis.ok && !ergebnis.schon_uebernommen) {
    // Wie bei Vertrag und eigener Abrechnung: falsch heisst ohne Karte, die
    // Rechnung ist ungeprueft (ADR 0206).
    await vermerke(angemeldet, 'beleg.uebernommen', { art: 'beleg', id: ergebnis.beleg_id }, {
      positionen: ergebnis.positionen, angesehen: false, ...nachRueckfrage(ergebnis),
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
