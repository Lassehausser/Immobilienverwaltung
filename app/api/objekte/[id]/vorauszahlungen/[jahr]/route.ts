// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Vorauszahlung fuer mehrere Mietverhaeltnisse, denen sie im
// Abrechnungszeitraum fehlt, in einer Anfrage und ganz oder gar nicht. POST
// mit `{ antworten: [{ mietverhaeltnis_id, betriebskosten_cent,
// heizkosten_cent? }] }`; je Mietverhaeltnis entsteht eine Stufe ab dem
// Beginn des Zeitraums, oder ab Mietbeginn, wenn der spaeter liegt. Die
// Antwort auf das Buendel `vorauszahlungen_fehlen`. ADR 0374, Issue #976.
//
// Das Jahr steht im Pfad und nicht im Rumpf, wie bei den Nachbarrouten
// (`schluessel-je-kostenart/[jahr]`, `zahlungen/[jahr]`): den Zeitraum
// bestimmt der Server aus dem Wirtschaftsjahr des Objekts.

import { trageVorauszahlungenEin } from '@/lib/server/listenantworten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string; jahr: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id, jahr } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as unknown;
  const ergebnis = await trageVorauszahlungenEin(angemeldet, id, jahr, rumpf);
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  for (const z of ergebnis.eingetragen) {
    await vermerke(angemeldet, 'mietverhaeltnis.vorauszahlung_eingetragen', { art: 'mietverhaeltnis', id: z.mietverhaeltnis_id }, {
      jahr, gueltig_ab: z.gueltig_ab, gueltig_bis: z.gueltig_bis,
      betriebskosten_cent: z.betriebskosten_cent, heizkosten_cent: z.heizkosten_cent,
    });
  }
  return Response.json(ergebnis);
}
