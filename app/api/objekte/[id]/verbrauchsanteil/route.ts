// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Verbrauchsanteil eines Objekts, wie die Abrechnungen ihn nennen.
// GET liest: je Art (Heizung, Warmwasser) der Vorschlag, alle Quellen und der
// offene Punkt, falls der Wert am Objekt abweicht oder fehlt. POST uebernimmt
// den Vorschlag eines Dokuments; die Anfrage nennt das Dokument, die Zahl
// setzt der Server. ADR 0241, Issue #354.

import {
  uebernimmVerbrauchsanteil,
  verbrauchsanteilVorschlag,
  type Verbrauchsanteiluebernahme,
} from '@/lib/server/verbrauchsanteil';
import { vermerke } from '@/lib/server/protokoll';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await verbrauchsanteilVorschlag(angemeldet, id);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as Verbrauchsanteiluebernahme | null;
  if (rumpf === null || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await uebernimmVerbrauchsanteil(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'objekt.verbrauchsanteil_uebernommen',
      { art: 'objekt', id: ergebnis.objekt_id },
      { art: ergebnis.art, beleg_id: rumpf.beleg_id, verbrauch_hundertstel: ergebnis.verbrauch_hundertstel },
    );
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
