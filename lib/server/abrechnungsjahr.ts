// Das Abrechnungsjahr eines Hauses aus seinen eigenen Abrechnungen
// nachziehen. ADR 0335, Punkt 1, Issue #919.
//
// Gerufen nach jeder Uebernahme und Berichtigung einer eigenen Abrechnung,
// wenn sie schon gespeichert ist. Ein Fehler hier kommt als `Fehler` zurueck
// und darf die Uebernahme nicht kippen; das haelt der Aufrufer.
//
// Eingetragen wird ohne Rueckfrage, aber nie ueber einen Beginn, den der
// Vermieter von Hand gesetzt hat, und nie mehr, sobald das Haus in der
// Anwendung eine Abrechnung hat: ein verschobenes Jahr loeste sie aus ihrem
// Zeitraum.

import type { Fehler } from '../vertrag.ts';
import { abrechnungsjahrAus, type Abrechnungszeitraum } from '../abrechnungsjahr.ts';
import { grenzeDesHauses } from '../beleg/wiedererkennung.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler } from './supabase.ts';
import type { Angemeldet } from './supabase.ts';

export type Wirtschaftsjahrherkunft = 'vorgabe' | 'abrechnung' | 'hand';

export type Abrechnungsjahrnachzug =
  | { eingetragen: true; monat: number; tag: number; bisher: { monat: number; tag: number } }
  | {
    eingetragen: false;
    grund: 'von_hand' | 'schon_abgerechnet' | 'widerspruch' | 'keine_abrechnung' | 'gilt_schon';
  };

/** Ob ein Wert eine bekannte Herkunft ist; alles andere gilt als Vorgabe. */
export function herkunftAus(wert: unknown): Wirtschaftsjahrherkunft {
  return wert === 'abrechnung' || wert === 'hand' ? wert : 'vorgabe';
}

export async function abrechnungsjahrNachziehen(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Abrechnungsjahrnachzug | Fehler> {
  const { client } = angemeldet;

  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag, wirtschaftsjahr_herkunft')
    .eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const o = objekt.data as {
    wirtschaftsjahr_beginn_monat: number; wirtschaftsjahr_beginn_tag: number; wirtschaftsjahr_herkunft: string | null;
  };
  if (herkunftAus(o.wirtschaftsjahr_herkunft) === 'hand') return { eingetragen: false, grund: 'von_hand' };

  const abgerechnet = await client.from('abrechnung').select('id').eq('objekt_id', objektId).limit(1);
  if (abgerechnet.error) return fehler('serverfehler', `Abrechnungen lesen: ${abgerechnet.error.message}`);
  if (abgerechnet.data.length > 0) return { eingetragen: false, grund: 'schon_abgerechnet' };

  const eigene = await client.from('eigene_abrechnung').select('zeitraum_von, zeitraum_bis').eq('objekt_id', objektId);
  if (eigene.error) return fehler('serverfehler', `Eigene Abrechnungen lesen: ${eigene.error.message}`);
  const befund = abrechnungsjahrAus((eigene.data as { zeitraum_von: string; zeitraum_bis: string }[])
    .map((z): Abrechnungszeitraum => ({ von: z.zeitraum_von, bis: z.zeitraum_bis })));
  if (befund.art === 'keiner') return { eingetragen: false, grund: 'keine_abrechnung' };
  if (befund.art === 'widerspruch') return { eingetragen: false, grund: 'widerspruch' };

  const bisher = { monat: o.wirtschaftsjahr_beginn_monat, tag: o.wirtschaftsjahr_beginn_tag };
  if (bisher.monat === befund.monat && bisher.tag === befund.tag
    && herkunftAus(o.wirtschaftsjahr_herkunft) === 'abrechnung') {
    return { eingetragen: false, grund: 'gilt_schon' };
  }

  // Die Bedingung steht noch einmal im Schreiben: setzt der Vermieter den
  // Beginn zwischen dem Lesen und hier von Hand, gewinnt seine Angabe.
  const gesetzt = await client.from('objekt')
    .update({
      wirtschaftsjahr_beginn_monat: befund.monat,
      wirtschaftsjahr_beginn_tag: befund.tag,
      wirtschaftsjahr_herkunft: 'abrechnung',
    })
    .eq('id', objektId)
    .neq('wirtschaftsjahr_herkunft', 'hand')
    .select('id');
  if (gesetzt.error) return fehler('serverfehler', `Abrechnungsjahr eintragen: ${gesetzt.error.message}`);
  if (gesetzt.data.length === 0) return { eingetragen: false, grund: 'von_hand' };

  await vermerke(angemeldet, 'objekt.abrechnungsjahr_aus_abrechnung', { art: 'objekt', id: objektId }, {
    monat: befund.monat,
    tag: befund.tag,
    bisher_monat: bisher.monat,
    bisher_tag: bisher.tag,
    zeitraum_von: befund.aus.von,
    zeitraum_bis: befund.aus.bis,
  });
  return { eingetragen: true, monat: befund.monat, tag: befund.tag, bisher };
}

/**
 * Zwei volle Abrechnungen eines Hauses, die sich mit verschiedenem Beginn
 * ueberschneiden, fuer den Hinweis am Haus (ADR 0335, Punkt 1). Sonst null.
 */
export function abrechnungsjahrWiderspruch(
  zeitraeume: readonly Abrechnungszeitraum[],
): [Abrechnungszeitraum, Abrechnungszeitraum] | null {
  const befund = abrechnungsjahrAus(zeitraeume);
  return befund.art === 'widerspruch' ? befund.zeitraeume : null;
}

/**
 * Wie `abrechnungsjahrNachziehen`, fuer die Aufrufer, deren Handlung schon
 * steht: ein Fehler geht auf die Serverkonsole und nicht in die Antwort.
 */
export async function abrechnungsjahrStillNachziehen(
  angemeldet: Angemeldet,
  objektId: string,
  belegId: string,
): Promise<void> {
  try {
    const nachzug = await abrechnungsjahrNachziehen(angemeldet, objektId);
    if ('ok' in nachzug) console.error(`Abrechnungsjahr aus Abrechnung, Dokument ${belegId}: ${nachzug.meldung}`);
  } catch (ausnahme) {
    console.error(`Abrechnungsjahr aus Abrechnung, Dokument ${belegId}:`, ausnahme);
  }
}

/**
 * Die Grenze fuer den Vormieter im Haus mit dieser Kennung (ADR 0336,
 * Punkt 1), wo das Haus nicht schon geladen ist. Ohne Kennung, und wenn die
 * Abfrage ausfaellt, zwei Jahre vor heute: die weiteste Grenze klappt nichts
 * zu, was eine Abrechnung noch brauchen kann.
 */
export async function grenzeDesObjekts(
  angemeldet: Angemeldet,
  objektId: string | null | undefined,
  heute: string,
): Promise<string> {
  if (!objektId) return grenzeDesHauses(null, heute);
  const o = await angemeldet.client.from('objekt')
    .select('wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag, wirtschaftsjahr_herkunft')
    .eq('id', objektId).maybeSingle();
  if (o.error) console.error(`Abrechnungsjahr für die Grenze lesen: ${o.error.message}`);
  return grenzeDesHauses(o.error ? null : o.data, heute);
}
