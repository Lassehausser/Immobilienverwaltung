// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Entfernen zurueckholen, eine Viertelstunde lang. Rumpf `{ kennung }`
// aus der Antwort von Entfernen oder Aufteilen. Was zurueckkommt, entscheidet
// lib/server/wiederherstellen.ts; hier wird es nur weitergereicht und je
// zurueckgekommener Datei vermerkt.
//
// Nicht zu verwechseln mit /api/belege/[id]/zurueckholen, dem Holen aus dem
// Archiv (ADR 0227). Siehe ADR 0330.

import { stelleEntferntesWiederHer } from '@/lib/server/wiederherstellen';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null) as { kennung?: unknown } | null;
  const ergebnis = await stelleEntferntesWiederHer(angemeldet, rumpf?.kennung);
  if (ergebnis.ok) {
    for (const id of ergebnis.wiederhergestellt) {
      await vermerke(angemeldet, 'beleg.wiederhergestellt', { art: 'beleg', id }, {
        eigenstaendig: ergebnis.eigenstaendig.includes(id),
      });
    }
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
