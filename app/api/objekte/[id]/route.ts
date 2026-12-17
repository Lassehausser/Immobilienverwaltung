// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.

import { aendereObjekt, loescheObjekt } from '@/lib/server/stammdaten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import type { Objektaenderung } from '@/lib/server/stammdaten';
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

  const ergebnis = await aendereObjekt(angemeldet, id, rumpf as Objektaenderung);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'objekt.geaendert', { art: 'objekt', id }, {
      bezeichnung: ergebnis.objekt.bezeichnung,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function DELETE(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await loescheObjekt(angemeldet, id);
  // Der einzige Vermerk, der nach der Handlung nicht mehr nachschlagbar ist:
  // die Zeile ist weg. Deshalb steht hier wenigstens ihre Kennung.
  if (ergebnis.ok) await vermerke(angemeldet, 'objekt.geloescht', { art: 'objekt', id });
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
