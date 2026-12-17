// Das Ende eines Mietverhaeltnisses setzen und seine offenen Stufen dort
// auslaufen lassen. Aus lib/server/uebernahme.ts hierher gezogen, weil es seit
// ADR 0346 auch die Stammdaten brauchen: endet eine Wohnung und der Vermieter
// sagt, die verbundene Garage endet mit, endet sie auf demselben Weg.

import { fehler, type Angemeldet } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';
import type { Schreibplan } from './schreibplan.ts';

/** Die Reihen eines Mietverhaeltnisses, die mit seinem Ende auslaufen. */
const REIHEN = ['kaltmiete_zeitraum', 'vorauszahlung_zeitraum', 'personenzahl_zeitraum'] as const;

type Offene = { tabelle: (typeof REIHEN)[number]; id: string; gueltig_bis: string | null };

/** Das Ende vorher und die Stufen, die ueber das neue Ende hinausreichen. */
async function liesVorEnde(
  angemeldet: Pick<Angemeldet, 'client'>,
  mvId: string,
  ende: string,
): Promise<{ endeVorher: string | null; vorlaeufigVorher: boolean; stufenVorher: Offene[] } | Fehler> {
  const { client } = angemeldet;

  const vorher = await client.from('mietverhaeltnis').select('ende, ende_vorlaeufig').eq('id', mvId).maybeSingle();
  if (vorher.error) return fehler('serverfehler', `Mietverhältnis lesen: ${vorher.error.message}`);
  const endeVorher = (vorher.data as { ende: string | null } | null)?.ende ?? null;
  const vorlaeufigVorher = (vorher.data as { ende_vorlaeufig?: boolean } | null)?.ende_vorlaeufig === true;

  const stufenVorher: Offene[] = [];
  for (const tabelle of REIHEN) {
    const offen = await client.from(tabelle).select('id, gueltig_ab, gueltig_bis')
      .eq('mietverhaeltnis_id', mvId).lte('gueltig_ab', ende);
    if (offen.error) return fehler('serverfehler', `Stufen lesen: ${offen.error.message}`);
    for (const z of offen.data as { id: string; gueltig_bis: string | null }[]) {
      if (z.gueltig_bis !== null && z.gueltig_bis <= ende) continue;
      stufenVorher.push({ tabelle, id: z.id, gueltig_bis: z.gueltig_bis });
    }
  }

  return { endeVorher, vorlaeufigVorher, stufenVorher };
}

/**
 * Setzt das Ende eines Mietverhaeltnisses und laesst seine offenen Stufen dort
 * auslaufen. ADR 0213, Punkt 4.
 *
 * Eine Stufe, die offen ist oder ueber das neue Ende hinausreicht, endet mit
 * ihm. Sonst stuende eine Kaltmiete fuer eine Zeit da, in der schon ein
 * anderer wohnt. Gibt zurueck, wie es sich zuruecknehmen laesst.
 */
export async function beendeMietverhaeltnis(
  angemeldet: Angemeldet,
  mvId: string,
  ende: string,
  /** Das Ende ist der Tag vor dem Einzug des Nachfolgers, nicht der Auszug (ADR 0336). */
  vorlaeufig: boolean,
): Promise<{ ok: true; zuruecknehmen: () => Promise<void> } | Fehler> {
  const { client } = angemeldet;

  const gelesen = await liesVorEnde(angemeldet, mvId, ende);
  if ('ok' in gelesen) return gelesen;
  const { endeVorher, vorlaeufigVorher, stufenVorher } = gelesen;

  const zuruecknehmen = async () => {
    await client.from('mietverhaeltnis').update({ ende: endeVorher, ende_vorlaeufig: vorlaeufigVorher }).eq('id', mvId);
    for (const s of stufenVorher) {
      await client.from(s.tabelle).update({ gueltig_bis: s.gueltig_bis }).eq('id', s.id);
    }
  };

  const gesetzt = await client.from('mietverhaeltnis').update({ ende, ende_vorlaeufig: vorlaeufig }).eq('id', mvId);
  if (gesetzt.error) return fehler('serverfehler', `Ende des Vormieters setzen: ${gesetzt.error.message}`);
  for (const s of stufenVorher) {
    const gekuerzt = await client.from(s.tabelle).update({ gueltig_bis: ende }).eq('id', s.id);
    if (gekuerzt.error) {
      await zuruecknehmen();
      return fehler('serverfehler', `Stufe des Vormieters beenden: ${gekuerzt.error.message}`);
    }
  }
  return { ok: true, zuruecknehmen };
}

/**
 * Dasselbe Ende, gesammelt statt geschrieben (ADR 0397, Issue #700): die
 * Schritte gehen in den Zug der Stammdaten und laufen mit ihm in einer
 * Transaktion. Einen Rueckweg braucht es dann nicht; scheitert der Zug,
 * ist nichts geschrieben.
 */
export async function planeEnde(
  plan: Schreibplan,
  mvId: string,
  ende: string,
  vorlaeufig: boolean,
): Promise<Fehler | null> {
  const gelesen = await liesVorEnde(plan.angemeldet, mvId, ende);
  if ('ok' in gelesen) return gelesen;
  plan.aendern('mietverhaeltnis', { ende, ende_vorlaeufig: vorlaeufig }, { id: mvId }, 'Ende des Vormieters setzen');
  for (const s of gelesen.stufenVorher) {
    plan.aendern(s.tabelle, { gueltig_bis: ende }, { id: s.id }, 'Stufe des Vormieters beenden');
  }
  return null;
}
