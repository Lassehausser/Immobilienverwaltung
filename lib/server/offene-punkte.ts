// Was einer Betriebskostenabrechnung je Objekt noch fehlt. ADR 0273, Issue #624.
//
// Dieselbe Pruefung wie die Abrechnung selbst (`ladeUndRechne`), damit die
// Startseite nie "alles erledigt" sagt, waehrend die Abrechnung anhaelt. Bis
// zum 2026-10-04 rechneten Startseite und Abschluss ihre offenen Punkte im
// Browser, jede mit einer eigenen Liste.

import type { Fehler, OffenePunkteAntwort, OffenePunkteJeObjekt, Serverhindernis } from '../vertrag.ts';
import { ladeUndRechne, wirtschaftsjahr } from './abrechnung.ts';
import { abgeschlosseneStaende, type Fassungszustand } from '../abschluss.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import { heute } from './wiedererkennung.ts';
import { ohneGaragen } from '../garage.ts';

/**
 * Hindernisse, die an Belegen haengen. In einem Wirtschaftsjahr, das noch
 * laeuft, sind sie keine offenen Punkte: die Rechnungen kommen erst noch.
 */
const NUR_MIT_BELEGEN: ReadonlySet<Serverhindernis['art']> = new Set([
  'keine_rechnung', 'beleg_ungeprueft', 'zahlungsangabe_fehlt', 'rechnung_fehlt', 'kein_schluessel',
  // ADR 0303: was als Vorauszahlung geleistet ist, steht erst nach dem Jahr fest.
  'vorauszahlung_geleistet_offen',
  // `schluessel_nicht_durchgesehen` entsteht seit ADR 0368 nicht mehr.
  'externe_ohne_betraege', 'verbrauch_ohne_mengen', 'rechenkern',
  // ADR 0288: beide haengen an den Zeilen der Rechnungen. Ein Abzug, dessen
  // Rechnung im laufenden Jahr noch nicht da ist, ist kein offener Punkt.
  'vorwegabzug_ohne_zeile', 'nicht_umlagefaehig_verteilt',
  // ADR 0433: fragt nach den Kostenarten der Zeilen im Zeitraum.
  'umlage_nicht_vereinbart',
]);

/** Ein Zeitraum, an dem eine Abrechnung haengt. */
type Zeitraum = { von: string; bis: string };

/**
 * Fuer welches Abrechnungsjahr die offenen Punkte gelten. Rein. ADR 0273.
 *
 * Das jüngste abgelaufene Wirtschaftsjahr, fuer das die Abrechnung noch
 * nicht abgeschlossen ist (ADR 0283). `freigegeben` sind die Zeitraeume der
 * abgeschlossenen. Ist es abgeschlossen, oder hat das Objekt in ihm noch kein
 * Mietverhaeltnis -- etwa ein Haus, das erst dieses Jahr gekauft ist --, gilt
 * das laufende Jahr, und `laufend` sagt das.
 *
 * `jahr` ist das Jahr, in dem das Wirtschaftsjahr beginnt, wie bei
 * `wirtschaftsjahr` und `ladeUndRechne`.
 */
export function faelligesJahr(
  beginnMonat: number,
  beginnTag: number,
  stichtag: string,
  freigegeben: readonly Zeitraum[],
  fruehesterBeginn: string | null,
): { jahr: number; zeitraum: Zeitraum; laufend: boolean } {
  let jahr = Number(stichtag.slice(0, 4));
  // Das Wirtschaftsjahr, in dem der Stichtag liegt. Beginnt es spaeter im
  // Jahr, liegt der Stichtag noch im vorigen.
  if (wirtschaftsjahr(beginnMonat, beginnTag, jahr).von > stichtag) jahr -= 1;
  const laufend = { jahr, zeitraum: wirtschaftsjahr(beginnMonat, beginnTag, jahr), laufend: true };

  const vorjahr = wirtschaftsjahr(beginnMonat, beginnTag, jahr - 1);
  const schonFrei = freigegeben.some((z) => z.von === vorjahr.von && z.bis === vorjahr.bis);
  const ohneMieter = fruehesterBeginn === null || fruehesterBeginn > vorjahr.bis;
  if (schonFrei || ohneMieter) return laufend;
  return { jahr: jahr - 1, zeitraum: vorjahr, laufend: false };
}

/** Die Hindernisse, die fuer ein laufendes Jahr schon offen sind. Rein. */
export function nurOffene(hindernisse: readonly Serverhindernis[], laufend: boolean): Serverhindernis[] {
  return laufend ? hindernisse.filter((h) => !NUR_MIT_BELEGEN.has(h.art)) : [...hindernisse];
}

/**
 * Je Objekt das faellige Jahr nach `faelligesJahr`. Rein.
 *
 * Eine Stelle fuer die offenen Punkte und die Liste der Abrechnungen, damit
 * beide dasselbe Jahr faellig nennen (#1284, Punkt 1). `freigaben` sind die
 * abgeschlossenen Staende (ADR 0283), ohne die ersetzten. Den fruehesten
 * Mietbeginn zaehlen nur die Wohnungen, nicht die Garagen (ADR 0346).
 */
export function faelligeJahre(
  objekte: readonly { id: string; wirtschaftsjahr_beginn_monat: number; wirtschaftsjahr_beginn_tag: number }[],
  freigaben: readonly { objekt_id: string; zeitraum_von: string; zeitraum_bis: string }[],
  einheiten: readonly { id: string; objekt_id: string; nutzungsart: string | null }[],
  mietverhaeltnisse: readonly { einheit_id: string; beginn: string }[],
  stichtag: string,
): Map<string, { jahr: number; zeitraum: Zeitraum; laufend: boolean }> {
  const objektJeEinheit = new Map(ohneGaragen(einheiten).map((e) => [e.id, e.objekt_id]));
  const fruehester = new Map<string, string>();
  for (const m of mietverhaeltnisse) {
    const o = objektJeEinheit.get(m.einheit_id);
    if (o && (!fruehester.has(o) || m.beginn < fruehester.get(o)!)) fruehester.set(o, m.beginn);
  }
  return new Map(objekte.map((o) => {
    const frei = freigaben
      .filter((a) => a.objekt_id === o.id).map((a) => ({ von: a.zeitraum_von, bis: a.zeitraum_bis }));
    return [o.id, faelligesJahr(
      Number(o.wirtschaftsjahr_beginn_monat), Number(o.wirtschaftsjahr_beginn_tag), stichtag, frei, fruehester.get(o.id) ?? null,
    )];
  }));
}

/**
 * Je Objekt die offenen Punkte fuer die naechste Abrechnung.
 *
 * Sechs Abfragen fuer alle Objekte, dann je Objekt der Lauf der Abrechnung,
 * nebeneinander. Er schreibt nichts (ADR 0231).
 *
 * Abgeschlossen ist eine Abrechnung nach derselben Regel wie in der
 * Abrechnungsliste (`abgeschlosseneStaende`, ADR 0283): jeder Mieter des
 * geltenden Stands hat eine freigegebene Fassung. Bis zum 2026-10-05 stand
 * hier der Zustand des Rechenstands, den niemand mehr setzt, und ein fertiges
 * Jahr blieb offen (Issue #664).
 */
export async function ladeOffenePunkte(angemeldet: Angemeldet): Promise<OffenePunkteAntwort> {
  const { client } = angemeldet;
  const [objekte, staende, ergebnisse, fassungen, einheiten, mvs] = await Promise.all([
    client.from('objekt').select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag').order('id'),
    client.from('abrechnung').select('id, objekt_id, zeitraum_von, zeitraum_bis').neq('status', 'ersetzt'),
    client.from('abrechnung_position').select('abrechnung_id, mietverhaeltnis_id'),
    client.from('ausgangsfassung')
      .select('mietverhaeltnis_id, abrechnung_id, zustand')
      .eq('art', 'betriebskostenabrechnung'),
    client.from('einheit').select('id, objekt_id, nutzungsart'),
    client.from('mietverhaeltnis').select('einheit_id, beginn'),
  ]);
  if (objekte.error) return fehler('serverfehler', `Objekte lesen: ${objekte.error.message}`);
  if (staende.error) return fehler('serverfehler', `Abrechnungen lesen: ${staende.error.message}`);
  if (ergebnisse.error) return fehler('serverfehler', `Ergebnisse lesen: ${ergebnisse.error.message}`);
  if (fassungen.error) return fehler('serverfehler', `Fassungen lesen: ${fassungen.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);

  const alleStaende = staende.data as { id: string; objekt_id: string; zeitraum_von: string; zeitraum_bis: string }[];
  const abgeschlossen = abgeschlosseneStaende(
    alleStaende.map((a) => String(a.id)),
    (ergebnisse.data as { abrechnung_id: string; mietverhaeltnis_id: string }[]).map((p) => ({
      abrechnung_id: String(p.abrechnung_id), mietverhaeltnis_id: String(p.mietverhaeltnis_id),
    })),
    (fassungen.data as { mietverhaeltnis_id: string; abrechnung_id: string | null; zustand: string }[]).map((f) => ({
      abrechnung_id: f.abrechnung_id === null ? null : String(f.abrechnung_id),
      mietverhaeltnis_id: String(f.mietverhaeltnis_id),
      zustand: f.zustand as Fassungszustand,
    })),
  );
  const freigaben = alleStaende.filter((a) => abgeschlossen.has(String(a.id)));
  const alleObjekte = objekte.data as { id: string; wirtschaftsjahr_beginn_monat: number; wirtschaftsjahr_beginn_tag: number }[];
  const faellig = faelligeJahre(
    alleObjekte, freigaben,
    einheiten.data as { id: string; objekt_id: string; nutzungsart: string | null }[],
    mvs.data as { einheit_id: string; beginn: string }[],
    heute(),
  );

  const je = await Promise.all(alleObjekte.map(async (o): Promise<OffenePunkteJeObjekt | Fehler> => {
    const f = faellig.get(o.id)!;
    try {
      const befund = await ladeUndRechne(angemeldet, o.id, f.jahr);
      return {
        objekt_id: o.id, jahr: f.jahr, zeitraum: f.zeitraum, laufend: f.laufend,
        hindernisse: befund.ok ? [] : nurOffene(befund.gruende, f.laufend),
      };
    } catch (e) {
      return fehler('serverfehler', `Offene Punkte rechnen: ${e instanceof Error ? e.message : String(e)}`);
    }
  }));

  const gescheitert = je.find((x): x is Fehler => 'ok' in x && x.ok === false);
  if (gescheitert) return gescheitert;
  return { ok: true, objekte: je as OffenePunkteJeObjekt[] };
}
