// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Umlagepraxis eines Hauses fuer ein Jahr: welcher Verteilerschluessel fuer
// welche Kostenart gilt.
//
// GET schlaegt sie aus den bestaetigten Blaettern vor — Einigkeitsregel,
// Auffaelligkeiten, Rechenproben — und legt nichts an.
//
// POST ist die Handlung, die ADR 0097 verlangt. Vor ihr steht in
// `umlagepraxis` keine Zeile. Jeder Wert kommt aus dem Rumpf, also aus dem, was
// der Vermieter gesehen und begruendet hat, und nicht aus dem, was ein Modell
// gelesen hat.
//
// Das Jahr steht im Pfad und nicht im Rumpf, wie bei
// `/api/objekte/[id]/abrechnung/[jahr]`. Ein Jahr im Rumpf waere dieselbe
// Angabe an einem zweiten Ort.

import {
  praxisvorschlag,
  uebernimmPraxis,
  type PraxisUebernahmeeingabe,
} from '@/lib/server/eigene-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const ergebnis = await praxisvorschlag(angemeldet, id, Number(jahr));
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as
    Omit<PraxisUebernahmeeingabe, 'jahr'> | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await uebernimmPraxis(angemeldet, id, { ...rumpf, jahr: Number(jahr) });
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'umlagepraxis.bestaetigt',
      { art: 'objekt', id: ergebnis.objekt_id },
      { jahr: ergebnis.jahr, zeilen: ergebnis.zeilen },
    );
    // Seit ADR 0216 bestaetigt die Umlage auch die Blaetter, die ungeprueft
    // uebernommen waren. Jedes bekommt seinen eigenen Vermerk.
    for (const beleg of ergebnis.bestaetigte_blaetter ?? []) {
      await vermerke(angemeldet, 'beleg.uebernahme_bestaetigt', { art: 'beleg', id: beleg }, {
        am: 'umlage', objekt_id: ergebnis.objekt_id, jahr: ergebnis.jahr,
      });
    }
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
