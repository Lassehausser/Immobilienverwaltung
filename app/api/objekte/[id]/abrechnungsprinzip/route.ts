// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was fuer das Abrechnungsjahr zaehlt. PUT mit `{ abrechnungsprinzip:
// 'abfluss' }` oder `{ abrechnungsprinzip: 'leistung' }`. Die Antwort auf das
// Hindernis `abrechnungsprinzip_offen` der Abrechnung. ADR 0353, Issue #1044.

import { setzeAbrechnungsprinzip } from '@/lib/server/abrechnungsprinzip';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function PUT(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await setzeAbrechnungsprinzip(angemeldet, id, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  return Response.json(ergebnis);
}
