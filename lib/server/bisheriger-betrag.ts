// Ein Schreiben nennt einen anderen bisherigen Betrag: lesen fuer die
// Abrechnung und die Antwort auf ihre Frage, gegen die Datenbank. ADR 0519,
// Issue #1718.
//
// Die Regeln stehen rein in lib/bisheriger-betrag.ts. Gemerkt wird beim
// Uebernehmen in `trageAnpassungEin` (lib/server/mietanpassung.ts), gelesen
// fuer die Abrechnung in lib/server/bisherige-betraege-lesen.ts. Hier:
//
//   - `beantworteBisherigenBetrag`: die Antwort auf die Frage der Abrechnung.
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers.

import { amTag, beantworteBisherigenBetrag as beantworte, bisherigerBetragFrage, monatsname } from '../bisheriger-betrag.ts';
import { wirtschaftsjahr } from './abrechnung.ts';
import { alsAbweichung } from './bisherige-betraege-lesen.ts';
import { trageAnpassungEin } from './mietanpassung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type { BisherigerBetragAntwort, BisherigerBetragBeantwortet, Fehler } from '../vertrag.ts';

type Zeile = Record<string, unknown>;

/**
 * Die Antwort auf die Frage der Abrechnung. ADR 0519, Punkt 2.
 *
 * Der Server rechnet den Zeitraum selbst aus Objekt und Jahr, stellt die
 * Frage noch einmal und haelt die Antwort dagegen. Dann traegt er den Betrag
 * laut Schreiben als Mietanpassung von Hand ein, ab dem Tag der Antwort (bei
 * „davor“ mit dem fruehesten moeglichen Tag, ADR 0236), und merkt an der
 * Anpassung aus dem Schreiben, dass die Frage beantwortet ist. Gefragt wird
 * danach nicht wieder.
 */
export async function beantworteBisherigenBetrag(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  eingang: BisherigerBetragAntwort,
): Promise<BisherigerBetragBeantwortet | Fehler> {
  const { client } = angemeldet;
  if (!eingang || typeof eingang.mietanpassung_id !== 'string' || eingang.mietanpassung_id === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'mietanpassung_id');
  }
  if (eingang.antwort !== 'davor' && eingang.antwort !== 'ab') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antwort');
  }

  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const zeitraum = wirtschaftsjahr(objekt.data.wirtschaftsjahr_beginn_monat, objekt.data.wirtschaftsjahr_beginn_tag, jahr);

  const zeile = await client.from('mietanpassung')
    .select('id, mietverhaeltnis_id, beleg_id, ausgang, gilt_ab, schreiben_datum, vorauszahlung_betriebskosten_alt_cent, vorauszahlung_heizkosten_alt_cent, vorauszahlung_betriebskosten_bisher_cent, vorauszahlung_heizkosten_bisher_cent, bisheriger_betrag_geklaert_am')
    .eq('id', eingang.mietanpassung_id).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Anpassung lesen: ${zeile.error.message}`);
  if (!zeile.data) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'mietanpassung' }, 'mietanpassung_id');
  const abweichung = alsAbweichung(zeile.data as unknown as Zeile);
  if (!abweichung) return absage('zustand_unmoeglich', 'frage_erledigt', {});

  // Gehoert das Mietverhaeltnis zu diesem Objekt? Sonst liesse sich ueber die
  // Frage eines Hauses die Vorauszahlung eines anderen eintragen.
  const mv = await client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende')
    .eq('id', abweichung.mietverhaeltnis_id).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  const einheit = mv.data
    ? await client.from('einheit').select('objekt_id').eq('id', mv.data.einheit_id).maybeSingle()
    : null;
  if (!mv.data || einheit?.error || einheit?.data?.objekt_id !== objektId) {
    return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'mietanpassung' }, 'mietanpassung_id');
  }

  const alle = await client.from('vorauszahlung_zeitraum')
    .select('id, gueltig_ab, betriebskosten_cent, heizkosten_cent')
    .eq('mietverhaeltnis_id', abweichung.mietverhaeltnis_id).order('gueltig_ab').order('id');
  if (alle.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${alle.error.message}`);
  const reihe = (alle.data as Zeile[]).map((z) => ({
    gueltig_ab: String(z.gueltig_ab),
    betriebskosten_cent: Number(z.betriebskosten_cent ?? 0),
    heizkosten_cent: Number(z.heizkosten_cent ?? 0),
  }));

  const frage = bisherigerBetragFrage(abweichung, reihe, mv.data, zeitraum);
  if (!frage) return absage('zustand_unmoeglich', 'frage_erledigt', {});
  const neu = beantworte(frage, eingang);
  if ('mangel' in neu) {
    const erster = frage.monate[0];
    const letzter = frage.monate[frage.monate.length - 1];
    return absage('rumpf_ungueltig', 'bisheriger_betrag_monat_waehlen', {
      von: monatsname(erster.monat), bis: monatsname(letzter.monat),
    }, neu.mangel === 'davor' ? 'antwort' : 'ab');
  }

  // Die Stufe am Tag der Antwort: was das Schreiben nicht nennt, bleibt so.
  const an = amTag(reihe, neu.gueltig_ab);
  const bisher = {
    kaltmiete_cent: null,
    vorauszahlung_betriebskosten_cent: an?.betriebskosten_cent ?? null,
    vorauszahlung_heizkosten_cent: an?.heizkosten_cent ?? null,
  };
  const eingetragen = await trageAnpassungEin(angemeldet, {
    mietverhaeltnisId: abweichung.mietverhaeltnis_id,
    belegId: null,
    anlass: 'vorauszahlungsanpassung',
    giltAb: neu.gueltig_ab,
    schreibenDatum: null,
    neu: {
      kaltmiete_cent: null,
      vorauszahlung_betriebskosten_cent: frage.laut_schreiben.betriebskosten_cent,
      vorauszahlung_heizkosten_cent: frage.laut_schreiben.heizkosten_cent,
    },
    alt: bisher,
    // Eine Anpassung der Vorauszahlung fragt nicht nach der Zustimmung
    // (ADR 0119; § 560 Abs. 4 BGB, ungeprueft).
    zustimmung: 'nicht_noetig',
    bisher,
    fruehestens: { kaltmiete: null, vorauszahlung: neu.gueltig_ab_fruehestens },
  });
  if (!eingetragen.ok) return eingetragen;

  const geklaert = await client.from('mietanpassung').update({
    bisheriger_betrag_geklaert_am: new Date().toISOString(),
    bisheriger_betrag_ab: neu.gueltig_ab,
  }).eq('id', abweichung.mietanpassung_id);
  if (geklaert.error) {
    // Ohne den Vermerk kaeme die Frage wieder, obwohl die Stufe steht: sie
    // faellt dann von selbst weg (`bisherigerBetragFrage` sieht den Betrag
    // schon eingetragen). Die Stufe bleibt deshalb stehen.
    console.error(`Bisherigen Betrag als beantwortet vermerken: ${geklaert.error.message}`);
  }

  return {
    ok: true,
    mietanpassung_id: abweichung.mietanpassung_id,
    stufe_mietanpassung_id: eingetragen.mietanpassung_id,
    gueltig_ab: neu.gueltig_ab,
    gueltig_ab_fruehestens: neu.gueltig_ab_fruehestens,
  };
}
