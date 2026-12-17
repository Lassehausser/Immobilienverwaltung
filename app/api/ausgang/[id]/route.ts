// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die PDF-Datei einer Fassung eines Dokuments an einen Mieter, so wie sie
// abgelegt ist -- nie neu erzeugt (ADR 0246). Die Zugriffsregeln der Tabelle
// und des Buckets `ausgang` lassen nur die eigenen durch.

import { ladeFassungsdatei } from '@/lib/server/ausgang';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const datei = await ladeFassungsdatei(angemeldet, id);
  if (!datei.ok) return antwortFehler(datei, anfrage);
  return new Response(datei.bytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      // Der Name nach ADR 0508, mit `filename*` fuer Zeichen jenseits von U+00FF.
      'Content-Disposition': datei.disposition,
      'Cache-Control': 'private, no-store',
    },
  });
}
