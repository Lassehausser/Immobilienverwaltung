// Die Nummer des Messdienstes an der Wohnung schreiben und zuruecknehmen.
// ADR 0340, Punkt 2, Migration 0112. Die Regeln stehen rein in
// lib/messdienstnummer.ts; hier steht nur der Weg in die Datenbank.

import { ersetztGespeicherte, firmaSchluessel, messdienstnummernJeEinheit, type ZeileMitBezeichnung } from '../messdienstnummer.ts';
import type { Fehler } from '../vertrag.ts';
import { fehler, type Angemeldet } from './supabase.ts';

/**
 * Schreibt je Wohnung die Nummer, die eine bestaetigte Messdienstabrechnung
 * fuer sie nennt, mit der Firma des Messdienstes.
 *
 * Je Wohnung und Firma eine: steht schon eine da, wird sie ersetzt, ausser
 * die gespeicherte stammt aus einer juengeren Abrechnung. Eine andere Firma
 * kommt dazu, ihre alte Nummer bleibt stehen.
 */
export async function schreibeMessdienstnummern(
  angemeldet: Angemeldet,
  a: {
    belegId: string;
    /** Der Lieferant, wie der Vermieter ihn bestaetigt hat. */
    firma: string;
    /** Das Ende des Abrechnungszeitraums; null, wenn keines bekannt ist. */
    standBis: string | null;
    zeilen: readonly ZeileMitBezeichnung[];
  },
): Promise<{ ok: true; geschrieben: number } | Fehler> {
  const firma = a.firma.trim();
  const nummern = messdienstnummernJeEinheit(a.zeilen);
  if (firma === '' || firma.length > 120 || nummern.size === 0) return { ok: true, geschrieben: 0 };
  const { client, benutzerId } = angemeldet;

  const da = await client.from('einheit_messdienstnummer')
    .select('id, einheit_id, nummer, stand_bis, beleg_id')
    .in('einheit_id', [...nummern.keys()]).eq('firma_schluessel', firmaSchluessel(firma));
  if (da.error) return fehler('serverfehler', `Messdienstnummern lesen: ${da.error.message}`);
  const vorhanden = new Map(da.data.map((z) => [z.einheit_id, z]));

  let geschrieben = 0;
  for (const [einheitId, nummer] of nummern) {
    const alt = vorhanden.get(einheitId);
    if (alt === undefined) {
      const neu = await client.from('einheit_messdienstnummer').insert({
        benutzer_id: benutzerId, einheit_id: einheitId, firma, nummer, stand_bis: a.standBis, beleg_id: a.belegId,
      });
      if (neu.error) return fehler('serverfehler', `Messdienstnummer anlegen: ${neu.error.message}`);
      geschrieben += 1;
    } else if (ersetztGespeicherte(a.standBis, alt.stand_bis)
      && (alt.nummer !== nummer || alt.stand_bis !== a.standBis || alt.beleg_id !== a.belegId)) {
      // Auch bei gleicher Nummer: die juengere Abrechnung wird ihre Herkunft.
      // Sonst naehme die Ruecknahme der aelteren eine Nummer mit, die die
      // juengere bestaetigt (Durchsicht vom 2026-10-12).
      const geaendert = await client.from('einheit_messdienstnummer')
        .update({ firma, nummer, stand_bis: a.standBis, beleg_id: a.belegId }).eq('id', alt.id);
      if (geaendert.error) return fehler('serverfehler', `Messdienstnummer ändern: ${geaendert.error.message}`);
      geschrieben += 1;
    }
  }
  return { ok: true, geschrieben };
}

/**
 * Nimmt die Nummern zurueck, die aus diesem Beleg stammen, wenn seine
 * Bestaetigung zurueckgenommen wird. Eine Nummer, die eine andere Abrechnung
 * gesetzt hat, bleibt. Was eine zurueckgenommene ersetzt hatte, kommt nicht
 * von selbst zurueck: es steht im Verlauf (ADR 0265), und die naechste
 * Bestaetigung einer Abrechnung dieser Firma setzt die Nummer neu.
 */
export async function nimmMessdienstnummernZurueck(angemeldet: Angemeldet, belegId: string): Promise<{ ok: true } | Fehler> {
  const weg = await angemeldet.client.from('einheit_messdienstnummer').delete().eq('beleg_id', belegId);
  return weg.error ? fehler('serverfehler', `Messdienstnummern zurücknehmen: ${weg.error.message}`) : { ok: true };
}
