// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// „Daten herunterladen": alle Dokumente und Stammdaten des Nutzers als ZIP
// (Issue #1348). Was im Archiv steht, sagt lib/server/export.ts.

import { bereiteExportVor } from '@/lib/server/export';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

/** Viele Dateien nacheinander aus der Ablage: dieselbe Hoechstdauer wie beim Lesen. */
export const maxDuration = 300;

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const archiv = await bereiteExportVor(angemeldet);
  if (!archiv.ok) return antwortFehler(archiv, anfrage);
  await vermerke(angemeldet, 'daten.heruntergeladen', { art: 'profil', id: angemeldet.benutzerId }, {});
  return new Response(archiv.strom, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${archiv.dateiname}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
