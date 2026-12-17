// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Art eines Dokuments bestaetigen (POST) oder die Bestaetigung
// zuruecknehmen (DELETE). Die bestaetigte Art steht neben der erklaerten und
// der gelesenen, ueberschreibt keine und gilt, wo sie steht. Wechselt damit
// der Fragebogen, liest der Server das Dokument in derselben Anfrage neu.
// Jede Bestaetigung und jede Ruecknahme steht im Protokoll, mit gelesener und
// bestaetigter Art.
//
// Siehe ADR 0234, Issue #431.

import { bestaetigeArt, nimmArtZurueck, type Artvermerk } from '@/lib/server/bestaetigte-art';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null);
  const vermerk: Artvermerk = (e) => vermerke(angemeldet, 'beleg.art_bestaetigt', { art: 'beleg', id }, e);
  const ergebnis = await bestaetigeArt(angemeldet, id, rumpf, vermerk);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}

export async function DELETE(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const vermerk: Artvermerk = (e) => vermerke(angemeldet, 'beleg.art_zurueckgenommen', { art: 'beleg', id }, e);
  const ergebnis = await nimmArtZurueck(angemeldet, id, vermerk);
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
