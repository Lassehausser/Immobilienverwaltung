// Eine Stufenreihe in der Datenbank abgleichen. → ADR 0191
//
// Drei Tabellen fuehren eine Reihe von Stufen je Mietverhaeltnis: Kaltmiete,
// Vorauszahlung und Personenzahl. Bis zum 2026-09-23 wurde jede von ihnen beim
// Aendern geloescht und neu geschrieben, an zwei Stellen und in zwei
// Fassungen (`ersetzeMietverhaeltnisse`, `schreibeReihe`). Was an einer Stufe
// hing, ging dabei still mit: seit Migration 0056 die Betraege fuer Garage und
// Keller, und bei jedem Speichern das Datum, an dem die Stufe eingetragen
// wurde.
//
// Hier steht der eine Weg fuer beide. Was zu tun ist, rechnet
// `gleicheReiheAb` in `lib/mietanpassung.ts`, rein und ohne Datenbank
// geprueft. Hier wird es nur geschrieben, in der Reihenfolge des Plans.
//
// `gleicheAb` schreibt ohne Transaktion: PostgREST kennt keine ueber mehrere
// Aufrufe. Scheitert ein Schritt, steht die Reihe halb abgeglichen da — aber
// nie leer, was beim Loeschen-und-Neuschreiben der schlimmste Zwischenstand
// war. `planeAbgleich` sammelt dieselben Schritte fuer einen Zug, der als
// eine Transaktion laeuft (ADR 0397); so schreiben die Stammdaten.

import { fehler, type Angemeldet, type OhneSchema } from './supabase.ts';
import {
  geerbteBetraege, gleicheReiheAb,
  type GespeicherteStufe, type Sachenbetrag, type Stufe,
} from '../mietanpassung.ts';
import type { Fehler } from '../vertrag.ts';
import { neueKennung, type Schreibplan } from './schreibplan.ts';
import { heute } from './heute.ts';

export type Reihentabelle = 'kaltmiete_zeitraum' | 'vorauszahlung_zeitraum' | 'personenzahl_zeitraum';

/** Die Betragsspalten je Reihe. Eine neue Spalte wird hier eingetragen. */
export const SPALTEN: Record<Reihentabelle, readonly string[]> = {
  kaltmiete_zeitraum: ['betrag_cent', 'sonstige_miete_cent'],
  vorauszahlung_zeitraum: ['betriebskosten_cent', 'heizkosten_cent'],
  personenzahl_zeitraum: ['personen_hundertstel'],
};

/**
 * Die gespeicherte Reihe eines Mietverhaeltnisses, mit Kennung je Stufe.
 *
 * Mit ausdruecklichen Spalten und nicht `*`: `gueltigkeit` ist eine erzeugte
 * Spalte und darf beim Zurueckschreiben nicht mitkommen.
 */
export async function ladeReihe(
  angemeldet: Angemeldet,
  tabelle: Reihentabelle,
  mietverhaeltnisId: string,
  spalten: readonly string[] = SPALTEN[tabelle],
): Promise<GespeicherteStufe[] | Fehler> {
  const gelesen = await (angemeldet.client as unknown as OhneSchema).from(tabelle)
    .select(['id', 'gueltig_ab', 'gueltig_bis', ...spalten].join(', '))
    .eq('mietverhaeltnis_id', mietverhaeltnisId);
  if (gelesen.error) return fehler('serverfehler', `${tabelle} lesen: ${gelesen.error.message}`);
  return (gelesen.data as unknown as Record<string, unknown>[]).map((z) => ({
    ...z,
    id: String(z.id),
    gueltig_ab: String(z.gueltig_ab),
    gueltig_bis: (z.gueltig_bis as string | null) ?? null,
  }));
}

/**
 * Was eine Stufe zusaetzlich bekommt, deren Betrag sich aendert. Fuer
 * `gleicheAb` und `planeAbgleich`, damit beide dasselbe schreiben.
 */
function markierungFuer(
  tabelle: Reihentabelle,
  vonHand: boolean,
): { spalten: readonly string[]; setze: Record<string, unknown> } | null {
  // Die Personenzahl traegt seit Migration 0105 den Beleg der Abrechnung, aus
  // der sie still eingetragen wurde (ADR 0323). Er bleibt an einer Stufe mit
  // demselben Beginn und derselben Zahl, auch wenn sich ihr Ende verschiebt;
  // aendert sich die Zahl, stammt sie nicht mehr aus der Abrechnung. Gleich,
  // wer aendert.
  return tabelle === 'personenzahl_zeitraum'
    // Seit ADR 0338 auch die Bestaetigung: eine geaenderte Zahl hat niemand
    // fuer einen Zeitraum bestaetigt (Durchsicht vom 2026-10-10).
    ? { spalten: ['personen_hundertstel'], setze: { aus_beleg_id: null, bestaetigt_bis: null } }
    : vonHand
      ? {
        spalten: tabelle === 'kaltmiete_zeitraum' ? ['betrag_cent'] : ['betriebskosten_cent', 'heizkosten_cent'],
        setze: { herkunft: 'hand', herkunft_am: heute() },
      }
      : null;
}

/**
 * Gleicht die gespeicherte Reihe an die gewuenschte an.
 *
 * `erben` gilt nur fuer die Kaltmiete: eine neu angelegte Stufe bekommt die
 * Betraege der mitvermieteten Sachen aus der Stufe, die an ihrem Stichtag
 * galt (ADR 0181, vierte Festlegung). Eine Stufe, die wegfaellt, nimmt ihre
 * eigenen Betraege ausdruecklich mit — nicht ueber eine Kaskade, die die
 * Datenbank seit Migration 0058 an dieser Stelle verweigert.
 *
 * Gibt die neu angelegten Stufen zurueck, damit der Aufrufer Betraege daran
 * haengen kann.
 */
export async function gleicheAb(
  angemeldet: Angemeldet,
  tabelle: Reihentabelle,
  mietverhaeltnisId: string,
  bestehend: readonly GespeicherteStufe[],
  gewuenscht: readonly (Stufe & Record<string, unknown>)[],
  spalten: readonly string[] = SPALTEN[tabelle],
  erben = tabelle === 'kaltmiete_zeitraum',
  /**
   * Die Aenderung kommt aus der Hand des Vermieters (die Mietermaske): eine
   * Stufe, deren Betrag sich aendert, heisst danach "von Hand eingetragen am"
   * heute. ADR 0236, Migration 0068. Nur Kaltmiete und Vorauszahlung tragen
   * eine Herkunft.
   */
  vonHand = false,
): Promise<{ ok: true; neu: { id: string; gueltig_ab: string }[] } | Fehler> {
  const { client, benutzerId } = angemeldet;
  // Die Reihe selbst ohne Schemabeschreibung: ein Ablauf fuer drei Tabellen.
  // Siehe `OhneSchema`. Die Betraege der Sachen bleiben getypt.
  const reihe = angemeldet.client as unknown as OhneSchema;
  const markiere = markierungFuer(tabelle, vonHand);
  const plan = gleicheReiheAb(bestehend, gewuenscht, spalten, markiere);
  const mitBetraegen = tabelle === 'kaltmiete_zeitraum';

  let betraege: Sachenbetrag[] = [];
  if (mitBetraegen && bestehend.length) {
    const gelesen = await client.from('mietsache_betrag')
      .select('mietsache_id, stufe_id, betrag_cent')
      .in('stufe_id', bestehend.map((s) => s.id));
    if (gelesen.error) {
      return fehler('serverfehler', `Mitvermietetes lesen: ${gelesen.error.message}`);
    }
    betraege = gelesen.data;
  }

  if (plan.loeschen.length) {
    if (mitBetraegen) {
      const sachen = await client.from('mietsache_betrag').delete().in('stufe_id', plan.loeschen);
      if (sachen.error) {
        return fehler('serverfehler', `Mitvermietetes entfernen: ${sachen.error.message}`);
      }
    }
    const weg = await reihe.from(tabelle).delete().in('id', plan.loeschen);
    if (weg.error) return fehler('serverfehler', `${tabelle} entfernen: ${weg.error.message}`);
  }

  // Einzeln und in der Reihenfolge des Plans: erst was kuerzer wird, dann was
  // laenger wird. Ein Stapel waere schneller und liesse die Datenbank die
  // Reihenfolge waehlen.
  for (const { id, felder } of plan.aendern) {
    const gesetzt = await reihe.from(tabelle).update(felder).eq('id', id);
    if (gesetzt.error) return fehler('serverfehler', `${tabelle} aendern: ${gesetzt.error.message}`);
  }

  let neu: { id: string; gueltig_ab: string }[] = [];
  if (plan.anlegen.length) {
    const angelegt = await reihe.from(tabelle).insert(plan.anlegen.map((s) => ({
      ...s,
      benutzer_id: benutzerId,
      mietverhaeltnis_id: mietverhaeltnisId,
    }))).select('id, gueltig_ab');
    if (angelegt.error) return fehler('serverfehler', `${tabelle} anlegen: ${angelegt.error.message}`);
    neu = (angelegt.data as unknown as Record<string, unknown>[]).map((z) => ({
      id: String(z.id),
      gueltig_ab: String(z.gueltig_ab),
    }));
  }

  if (mitBetraegen && erben && neu.length) {
    const geerbt = geerbteBetraege(bestehend, neu, betraege);
    if (geerbt.length) {
      const geschrieben = await client.from('mietsache_betrag')
        .insert(geerbt.map((b) => ({ ...b, benutzer_id: benutzerId })));
      if (geschrieben.error) {
        return fehler('serverfehler', `Mitvermietetes übernehmen: ${geschrieben.error.message}`);
      }
    }
  }

  return { ok: true, neu };
}

/**
 * Dasselbe wie `gleicheAb`, aber gesammelt statt geschrieben: die Schritte
 * gehen in einen Zug (`Schreibplan`, ADR 0397) und laufen dort mit den anderen
 * in einer Transaktion. Fuer die Mietverhaeltnisse der Stammdaten
 * (`ersetzeMietverhaeltnisse`, Issue #700).
 *
 * Gelesen wird vorher, was `gleicheAb` auch vorher liest: die Betraege der
 * Sachen an der bestehenden Reihe. Die Kennungen neuer Stufen vergibt der
 * Server (`neueKennung`), damit die geerbten Betraege und spaetere Schritte
 * auf sie zeigen koennen.
 *
 * Gibt die neuen Stufen zurueck und die ganze Reihe, wie sie nach dem Zug
 * steht: `planeSachenabgleich` las sie frueher nach dem Schreiben wieder aus der
 * Datenbank, im Zug steht sie dort erst am Ende.
 */
export async function planeAbgleich(
  plan: Schreibplan,
  tabelle: Reihentabelle,
  mietverhaeltnisId: string,
  bestehend: readonly GespeicherteStufe[],
  gewuenscht: readonly (Stufe & Record<string, unknown>)[],
  spalten: readonly string[] = SPALTEN[tabelle],
  erben = tabelle === 'kaltmiete_zeitraum',
  vonHand = false,
): Promise<
  | { ok: true; neu: { id: string; gueltig_ab: string }[]; danach: { id: string; gueltig_ab: string }[] }
  | Fehler
> {
  const { client, benutzerId } = plan.angemeldet;
  const reihenplan = gleicheReiheAb(bestehend, gewuenscht, spalten, markierungFuer(tabelle, vonHand));
  const mitBetraegen = tabelle === 'kaltmiete_zeitraum';

  let betraege: Sachenbetrag[] = [];
  if (mitBetraegen && erben && bestehend.length && reihenplan.anlegen.length) {
    const gelesen = await client.from('mietsache_betrag')
      .select('mietsache_id, stufe_id, betrag_cent')
      .in('stufe_id', bestehend.map((s) => s.id));
    if (gelesen.error) {
      return fehler('serverfehler', `Mitvermietetes lesen: ${gelesen.error.message}`);
    }
    betraege = gelesen.data;
  }

  if (reihenplan.loeschen.length) {
    if (mitBetraegen) plan.entfernen('mietsache_betrag', { stufe_id: reihenplan.loeschen }, 'Mitvermietetes entfernen');
    plan.entfernen(tabelle, { id: reihenplan.loeschen }, `${tabelle} entfernen`);
  }

  // In der Reihenfolge des Plans: erst was kuerzer wird, dann was laenger wird.
  for (const { id, felder } of reihenplan.aendern) {
    plan.aendern(tabelle, felder, { id }, `${tabelle} aendern`);
  }

  const zeilen = reihenplan.anlegen.map((s) => ({
    ...s,
    id: neueKennung(),
    benutzer_id: benutzerId,
    mietverhaeltnis_id: mietverhaeltnisId,
  }));
  plan.anlegen(tabelle, zeilen, `${tabelle} anlegen`);
  const neu = zeilen.map((z) => ({ id: z.id, gueltig_ab: String(z.gueltig_ab) }));

  if (mitBetraegen && erben && neu.length) {
    const geerbt = geerbteBetraege(bestehend, neu, betraege);
    plan.anlegen('mietsache_betrag', geerbt.map((b) => ({ ...b, benutzer_id: benutzerId })), 'Mitvermietetes übernehmen');
  }

  const weg = new Set(reihenplan.loeschen);
  const danach = [
    ...bestehend.filter((s) => !weg.has(s.id)).map((s) => ({ id: s.id, gueltig_ab: s.gueltig_ab })),
    ...neu,
  ];
  return { ok: true, neu, danach };
}
