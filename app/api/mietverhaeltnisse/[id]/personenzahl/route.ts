// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Eine Personenzahl ab einem Tag nachtragen. POST mit
// `{ ab: "2025-01-01", personen_hundertstel: 200 }`. Die Antwort auf das
// Hindernis `keine_personenzahl`; „gilt seit“ schickt dessen
// `folgende_personen_hundertstel` mit. Legt genau eine Stufe an und fasst
// keine andere an. ADR 0288, Issue #666.

import { personenzahlNachtragen } from '@/lib/server/personenzahl';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await personenzahlNachtragen(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'mietverhaeltnis.personenzahl_nachgetragen', { art: 'mietverhaeltnis', id }, {
    ab: ergebnis.gueltig_ab, personen_hundertstel: ergebnis.personen_hundertstel,
  });
  return Response.json(ergebnis, { status: 201 });
}
