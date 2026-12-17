// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Ein Eintrag der Liste bekannter Namen: eine andere Rolle (`{ rolle }`) oder
// entfernen. Danach gilt es fuer jedes Dokument mit diesem Namen (ADR 0389,
// Punkt 3); ein entfernter Name fragt wieder. Wird die Rolle „jemand
// anderes“, gehen die offenen Abrechnungen dieses Absenders ins Archiv
// (ADR 0394), mit je einem Vermerk wie ueber /hinweisantwort.

import { entferneBekanntenNamen } from '@/lib/server/bekannte-namen';
import { aendereRolleDesNamens } from '@/lib/server/hinweisantworten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

type Zusammenhang = { params: Promise<{ id: string }> };

export async function PUT(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await aendereRolleDesNamens(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'bekannter_name.geaendert', { art: 'bekannter_name', id }, { rolle: ergebnis.name.rolle });
    for (const a of ergebnis.abrechnungen_archiviert ?? []) {
      await vermerke(angemeldet, 'beleg.archiviert', { art: 'beleg', id: a.beleg_id }, {
        grund: 'absender_fremd', war_uebernommen: a.war_uebernommen, praxis_weggefallen: a.praxis_weggefallen,
        schon_im_archiv: a.schon_im_archiv ?? false,
      });
    }
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}

export async function DELETE(anfrage: Request, zusammenhang: Zusammenhang): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await entferneBekanntenNamen(angemeldet, id);
  if (ergebnis.ok) await vermerke(angemeldet, 'bekannter_name.entfernt', { art: 'bekannter_name', id });
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
