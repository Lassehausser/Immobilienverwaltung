// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.
//
// Der Entwurf einer Rechnung, ADR 0255, Issue #580. Er zaehlt nie; Zahlen
// macht erst `POST .../bestaetigen` (ADR 0052).

import { liesBelegentwurf, speichereBelegentwurf, verwirfBelegentwurf } from '@/lib/server/belegentwurf';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

type Zusammenhang = { params: Promise<{ id: string }> };

export async function GET(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  // Das Objekt, das die Seite gewaehlt hat, solange am Beleg keines steht:
  // die Vorbelegung einer Messdienstabrechnung nimmt dann dessen Wohnungen
  // (ADR 0324, Punkt 8). Freiwillig.
  const objektId = new URL(anfrage.url).searchParams.get('objekt_id');
  const ergebnis = await liesBelegentwurf(angemeldet, id, { objekt_id: objektId });
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function PUT(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf: unknown = await anfrage.json().catch(() => undefined);
  if (rumpf === undefined) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await speichereBelegentwurf(angemeldet, id, rumpf);
  // Nur dass gespeichert wurde, nie was: im Entwurf stehen Betraege und
  // Lieferanten, und die gehoeren nicht ins Protokoll.
  if (ergebnis.ok) await vermerke(angemeldet, 'beleg.entwurf_gespeichert', { art: 'beleg', id });
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function DELETE(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await verwirfBelegentwurf(angemeldet, id);
  if (ergebnis.ok) await vermerke(angemeldet, 'beleg.entwurf_verworfen', { art: 'beleg', id });
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
