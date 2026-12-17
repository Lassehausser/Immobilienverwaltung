// Die Wohnung einer eigenen Abrechnung, die Flaeche, die sie mitbringt, und
// der Vergleich der Vorauszahlung. ADR 0356, Issues #1029 und #919.
//
// Die Regeln stehen rein in lib/: welche Wohnung (`findeWohnungDerAbrechnung`
// in lib/eigene-abrechnung-zusammenfassung.ts), welche Flaeche und ob still
// (`flaechenvorschlaege` in lib/wohnflaeche.ts), welcher Vergleich
// (`vorauszahlungsvergleich`). Hier wird geladen und, an genau zwei Stellen,
// geschrieben: die stille Flaeche (`wohnflaechenNachziehen`) und der
// uebernommene Vorschlag (`uebernimmWohnflaeche`). Beide nur in eine leere
// Flaeche, nie ueber eine vorhandene, und beide nur auf einem Schreibweg:
// kein GET schreibt (Durchsicht vom 2026-10-14).
//
// **An den Abrechnungen wird nichts eingetragen.** Die Wohnung, die hier
// gefunden wird, gilt fuer den Abgleich, die Flaeche und den Vergleich; die
// Abrechnung behaelt, was sie traegt. Eingetragen wird sie nur bei der
// Uebernahme ohne Karte (ADR 0335, Punkt 2), mit derselben Regel.
//
// **Gesucht wird nur, wo niemand gewaehlt hat.** Eine Abrechnung, die mit
// Karte uebernommen ist und keine Wohnung traegt, hat der Vermieter so
// gewaehlt (ADR 0335: „Mit Karte gilt, was der Vermieter dort gewaehlt hat,
// auch keine“). Gesucht wird nur fuer die ohne Karte uebernommenen, am Beleg
// erkennbar an `automatisch_uebernommen_am`.

import {
  findeWohnungDerAbrechnung, type Einheitszeile, type Namenszeichen, type Wohnungsfund,
} from '../eigene-abrechnung-zusammenfassung.ts';
import { ohneGaragen } from '../garage.ts';
import { zustandAusMessung } from '../lesezustand.ts';
import type { MietverhaeltnisMitMietern, NameVomBlatt } from '../mietername.ts';
import type { Verankerung } from '../beleg/verankerung.ts';
import type { Abrechnungshinweis, Fehler, Flaechenuebernahme } from '../vertrag.ts';
import { satzZu } from '../meldungen.ts';
import {
  flaecheKlarGelesen, flaechenabweichungenDesHauses, flaechenvorschlaege, hundertstelAlsText,
  type AbrechnungFuerFlaeche, type BehalteneFlaeche, type Flaechenabweichungseinheit, type Flaechenvorschlag,
} from '../wohnflaeche.ts';
import {
  vorauszahlungsvergleich, type AbrechnungFuerVergleich, type Vorauszahlungsvergleich,
} from '../vorauszahlungsvergleich.ts';
import { ladeMietverhaeltnisseMitMietern } from './mietername.ts';
import { vermerke } from './protokoll.ts';
import { inStuecken } from './stuecke.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Der Kopf einer eigenen Abrechnung, so viel die Suche braucht. */
export type Abrechnungskopf = {
  beleg_id: string;
  objekt_id: string;
  einheit_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  nutzung_von: string | null;
  nutzung_bis: string | null;
};

/** Eine Einheit, so viel die Suche braucht. */
export type Einheitsdaten = {
  id: string;
  objekt_id: string;
  bezeichnung: string | null;
  etage: string | null;
  wird_vermietet: boolean | null;
  nutzungsart: string | null;
};

/** Welche Wohnung eine Abrechnung meint, und woran: eingetragen, oder nach ADR 0356, Punkt 1 gefunden. */
export type Wohnungsstand = { einheit_id: string | null; wohnung: 'eingetragen' | Wohnungsfund | null };

/**
 * Was von der juengsten Lesung eines Blattes gebraucht wird, und nur das:
 * Lage und Namen fuer die Suche, die beiden Flaechen und ihr Anker fuer
 * "klar gelesen". Nicht der ganze Vorschlag und nicht die ganze Verankerung.
 */
export type Lesungsauszug = {
  einheit: string | null;
  mieter: NameVomBlatt[];
  gesamt_hundertstel: number | null;
  flaeche_hundertstel: number | null;
  anker: Verankerung | null;
};

const LESUNGSAUSZUG = 'beleg_id, erstellt_am, form:vorschlag->>form, einheit:vorschlag->>einheitBezeichnung, '
  + 'mieter:vorschlag->mieter, gesamt:vorschlag->gesamtflaecheHundertstel, '
  + 'flaeche:vorschlag->bezugsgroesseEinheitHundertstel, anker:verankerung->gesamtflaeche';

const zahlOderNull = (w: unknown): number | null => (typeof w === 'number' && Number.isFinite(w) ? w : null);

/**
 * Die juengste Lesung je Beleg, die eine eigene Abrechnung ist (`form`, wie
 * in lib/server/abgeloest.ts): eine spaeter anders gelesene zaehlt nicht.
 * In Stuecken, damit eine lange Liste die Adresse nicht sprengt.
 */
async function juengsteLesungen(angemeldet: Angemeldet, belege: readonly string[]): Promise<Map<string, Lesungsauszug> | Fehler> {
  const raus = new Map<string, Lesungsauszug>();
  const ids = [...new Set(belege)];
  if (ids.length === 0) return raus;
  const zeilen = await inStuecken<Record<string, unknown>>(ids, (stueck) => angemeldet.client.from('beleg_extraktion')
    .select(LESUNGSAUSZUG).in('beleg_id', stueck).order('erstellt_am', { ascending: false }));
  if (zeilen.error) return fehler('serverfehler', `Lesungen der eigenen Abrechnungen lesen: ${zeilen.error.message}`);
  // Die Stuecke sind nach Beleg getrennt; in jedem kommt die juengste zuerst.
  const gesehen = new Set<string>();
  for (const z of zeilen.data) {
    const beleg = String(z.beleg_id);
    if (gesehen.has(beleg)) continue;
    gesehen.add(beleg);
    if (z.form !== 'eigene_abrechnung') continue;
    raus.set(beleg, {
      einheit: typeof z.einheit === 'string' ? z.einheit : null,
      mieter: Array.isArray(z.mieter) ? z.mieter as NameVomBlatt[] : [],
      gesamt_hundertstel: zahlOderNull(z.gesamt),
      flaeche_hundertstel: zahlOderNull(z.flaeche),
      anker: z.anker !== null && typeof z.anker === 'object' ? z.anker as Verankerung : null,
    });
  }
  return raus;
}

/** Welche Belege ohne Karte uebernommen sind (`automatisch_uebernommen_am`). In Stuecken. */
async function ohneKarteUebernommen(angemeldet: Angemeldet, belege: readonly string[]): Promise<Set<string> | Fehler> {
  const ids = [...new Set(belege)];
  if (ids.length === 0) return new Set();
  const zeilen = await inStuecken<{ id: string; automatisch_uebernommen_am: string | null }>(ids, (stueck) =>
    angemeldet.client.from('beleg').select('id, automatisch_uebernommen_am').in('id', stueck));
  if (zeilen.error) return fehler('serverfehler', `Übernahme der eigenen Abrechnungen lesen: ${zeilen.error.message}`);
  return new Set(zeilen.data.filter((b) => b.automatisch_uebernommen_am != null).map((b) => b.id));
}

function alsEinheitszeile(e: Einheitsdaten): Einheitszeile & { nutzungsart: string | null } {
  return { id: e.id, bezeichnung: e.bezeichnung ?? '', wird_vermietet: e.wird_vermietet === true, etage: e.etage ?? null, nutzungsart: e.nutzungsart };
}

/** Was die Suche einmal laedt und weiterreicht: die gefundenen Wohnungen und die Lesungen dazu. */
export type Wohnungssuche = {
  stand: Map<string, Wohnungsstand>;
  lesungen: Map<string, Lesungsauszug>;
};

/**
 * Die Wohnung jeder eigenen Abrechnung, je Beleg. ADR 0356, Punkt 1.
 *
 * Eine eingetragene gilt immer, eine mit Karte uebernommene ohne Wohnung auch
 * (keine). Fuer die ohne Karte uebernommenen ohne Wohnung die, die
 * `findeWohnungDerAbrechnung` an der Lesung findet: Name, Lage, Zaehlung der
 * Geschosse. Geladen wird nur fuer diese: die Uebernahme am Beleg, ein
 * Auszug der Lesung, und die Mieter nur, wenn ein Blatt einen Namen traegt.
 * Der Zeitraum ist der gespeicherte, nicht der gelesene: nach einer Rueckfrage
 * kann er berichtigt sein.
 *
 * `auchLesungen` laedt die Lesungen weiterer Belege mit, in derselben
 * Abfrage, etwa fuer die Flaeche.
 */
export async function sucheWohnungen(
  angemeldet: Angemeldet,
  koepfe: readonly Abrechnungskopf[],
  einheiten: readonly Einheitsdaten[],
  auchLesungen: readonly string[] = [],
): Promise<Wohnungssuche | Fehler> {
  const stand = new Map<string, Wohnungsstand>();
  for (const k of koepfe) {
    stand.set(k.beleg_id, k.einheit_id !== null ? { einheit_id: k.einheit_id, wohnung: 'eingetragen' } : { einheit_id: null, wohnung: null });
  }
  const leer = koepfe.filter((k) => k.einheit_id === null);
  const ohneKarte = await ohneKarteUebernommen(angemeldet, leer.map((k) => k.beleg_id));
  if (!(ohneKarte instanceof Set)) return ohneKarte;
  const offen = leer.filter((k) => ohneKarte.has(k.beleg_id));

  const lesungen = await juengsteLesungen(angemeldet, [...offen.map((k) => k.beleg_id), ...auchLesungen]);
  if (!(lesungen instanceof Map)) return lesungen;
  if (offen.length === 0) return { stand, lesungen };

  const jeObjekt = new Map<string, ReturnType<typeof alsEinheitszeile>[]>();
  for (const e of einheiten) jeObjekt.set(e.objekt_id, [...(jeObjekt.get(e.objekt_id) ?? []), alsEinheitszeile(e)]);

  const mitNamen = offen.filter((k) => (lesungen.get(k.beleg_id)?.mieter.length ?? 0) > 0);
  const objekte = new Set(mitNamen.map((k) => k.objekt_id));
  const mieter: MietverhaeltnisMitMietern[] | null = mitNamen.length > 0
    ? await ladeMietverhaeltnisseMitMietern(angemeldet, ohneGaragen(einheiten.filter((e) => objekte.has(e.objekt_id))).map((e) => e.id))
    : null;

  for (const k of offen) {
    const l = lesungen.get(k.beleg_id);
    const zeichen: Namenszeichen | null = !l || l.mieter.length === 0 || mieter === null ? null : {
      namen: l.mieter, mietverhaeltnisse: mieter,
      zeitraum: { von: k.nutzung_von ?? k.zeitraum_von, bis: k.nutzung_bis ?? k.zeitraum_bis },
    };
    const fund = findeWohnungDerAbrechnung(jeObjekt.get(k.objekt_id) ?? [], l?.einheit ?? null, zeichen);
    if (fund.einheit_id !== null) stand.set(k.beleg_id, { einheit_id: fund.einheit_id, wohnung: fund.grund });
  }
  return { stand, lesungen };
}

/**
 * Wie `sucheWohnungen`, nur die Wohnungen, fuer reine Lesewege: faellt das
 * Laden aus, gilt nur die eingetragene Wohnung, und die Ursache geht auf die
 * Serverkonsole. Daran haengt dort nichts, was angehalten werden muesste.
 */
export async function wohnungenDerAbrechnungen(
  angemeldet: Angemeldet,
  koepfe: readonly Abrechnungskopf[],
  einheiten: readonly Einheitsdaten[],
): Promise<Map<string, Wohnungsstand>> {
  const suche = await sucheWohnungen(angemeldet, koepfe, einheiten);
  if (!('ok' in suche)) return suche.stand;
  console.error(`Einheit der eigenen Abrechnungen suchen: ${suche.meldung}`);
  return new Map(koepfe.map((k) => [k.beleg_id, { einheit_id: k.einheit_id, wohnung: k.einheit_id === null ? null : 'eingetragen' }]));
}

/** Eine Flaeche aus der Spalte `numeric` in Hundertsteln, oder null. */
function hundertstel(wert: unknown): number | null {
  if (wert === null || wert === undefined || wert === '') return null;
  const zahl = Number(wert);
  return Number.isFinite(zahl) ? Math.round(zahl * 100) : null;
}

/** Hundertstel als Wert fuer die Spalte `numeric(10,2)`, ueber den Text und ohne Rechnung. */
export function alsQuadratmeter(h: number): number {
  return Number(hundertstelAlsText(h).replace(',', '.'));
}

/**
 * Die gemerkte Antwort „behalten“ einer Einheit aus ihren Spalten
 * (Migration 0133, ADR 0385), oder keine.
 */
export function behalteneFlaeche(e: {
  wohnflaeche_behalten_m2?: unknown;
  wohnflaeche_behalten_abrechnung_m2?: unknown;
  wohnflaeche_behalten_beleg_id?: unknown;
}): BehalteneFlaeche | null {
  const eingetragen = hundertstel(e.wohnflaeche_behalten_m2);
  const abrechnung = hundertstel(e.wohnflaeche_behalten_abrechnung_m2);
  if (eingetragen === null || abrechnung === null) return null;
  const beleg = e.wohnflaeche_behalten_beleg_id;
  return { eingetragen_hundertstel: eingetragen, abrechnung_hundertstel: abrechnung, beleg_id: typeof beleg === 'string' ? beleg : null };
}

// --- Das Haus, einmal geladen ------------------------------------------------

type Hauseinheit = Einheitsdaten & {
  wohnflaeche_m2: number | null;
  wohnflaeche_herkunft: string | null;
  wohnflaeche_aus_beleg_id: string | null;
  // Die gemerkte Antwort „behalten“ (Migration 0133, ADR 0385).
  wohnflaeche_behalten_m2: number | null;
  wohnflaeche_behalten_abrechnung_m2: number | null;
  wohnflaeche_behalten_beleg_id: string | null;
};
type Hauskopf = Abrechnungskopf & {
  id: string;
  gesamtflaeche_m2: number | null;
  bezugsgroesse_einheit_m2: number | null;
  vorauszahlung_cent: number | null;
};

/**
 * Die eigenen Abrechnungen eines Hauses mit ihrer Wohnung, einmal geladen,
 * fuer Flaeche und Vergleich zugleich (`ladePruefung` reicht es an das
 * Hindernis und den Vergleich weiter). Lesungen fuer die Flaeche nur, wenn
 * einer Wohnung die Flaeche fehlt.
 */
export type AbrechnungenDesHauses = {
  objektId: string;
  einheiten: Hauseinheit[];
  koepfe: Hauskopf[];
} & Wohnungssuche;

export async function ladeAbrechnungenDesHauses(
  angemeldet: Angemeldet,
  objektId: string,
  /**
   * Die Lesungen fuer die Flaeche auch laden, wenn jede Wohnung eine hat:
   * fuer die Bedenken, wenn eine vorhandene Flaeche durch die der Abrechnung
   * ersetzt wird (`ersetzendeVorschlaege`, ADR 0385).
   */
  lesungenFuerFlaeche = false,
): Promise<AbrechnungenDesHauses | Fehler> {
  const { client } = angemeldet;
  const [einheiten, eigene] = await Promise.all([
    client.from('einheit')
      .select('id, objekt_id, bezeichnung, etage, wird_vermietet, nutzungsart, wohnflaeche_m2, wohnflaeche_herkunft, wohnflaeche_aus_beleg_id, wohnflaeche_behalten_m2, wohnflaeche_behalten_abrechnung_m2, wohnflaeche_behalten_beleg_id')
      .eq('objekt_id', objektId),
    client.from('eigene_abrechnung')
      .select('id, beleg_id, objekt_id, einheit_id, zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis, gesamtflaeche_m2, bezugsgroesse_einheit_m2, vorauszahlung_cent')
      .eq('objekt_id', objektId),
  ]);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  if (eigene.error) return fehler('serverfehler', `Eigene Abrechnungen lesen: ${eigene.error.message}`);
  const e = einheiten.data as Hauseinheit[];
  const k = eigene.data as Hauskopf[];
  const fehltFlaeche = ohneGaragen(e).some((x) => (hundertstel(x.wohnflaeche_m2) ?? 0) <= 0);
  const fuerFlaeche = fehltFlaeche || lesungenFuerFlaeche ? k.filter((a) => hundertstel(a.bezugsgroesse_einheit_m2) !== null).map((a) => a.beleg_id) : [];
  const suche = await sucheWohnungen(angemeldet, k, e, fuerFlaeche);
  if ('ok' in suche) return suche;
  return { objektId, einheiten: e, koepfe: k, ...suche };
}

/**
 * Was die eigenen Abrechnungen eines Hauses den Wohnungen ohne Flaeche
 * mitbringen, je Wohnung hoechstens eine, mit `still` und den Bedenken.
 * ADR 0356, Punkt 2. Leer, wenn jede Wohnung eine Flaeche hat; dann wird
 * nichts weiter geladen. Eine von Hand geleerte Flaeche (`hand` ohne Wert)
 * wird nur vorgeschlagen.
 */
export async function flaechenvorschlaegeAus(
  angemeldet: Angemeldet,
  haus: AbrechnungenDesHauses,
): Promise<Flaechenvorschlag[] | Fehler> {
  // Ohne die Garagen (ADR 0346): sie haben keine Flaeche in der Verteilung und
  // zaehlen nicht zur Gesamtflaeche des Blattes.
  const wohnungen = ohneGaragen(haus.einheiten).map((x) => {
    const flaeche = hundertstel(x.wohnflaeche_m2);
    return { id: x.id, flaeche_hundertstel: flaeche, bewusst_leer: x.wohnflaeche_herkunft === 'hand' && (flaeche ?? 0) <= 0 };
  });
  const ohne = new Set(wohnungen.filter((w) => (w.flaeche_hundertstel ?? 0) <= 0).map((w) => w.id));
  if (ohne.size === 0) return [];
  // Nur Abrechnungen, die einer Wohnung ohne Flaeche gelten, brauchen ihre Zeilen.
  const quellen = haus.koepfe.filter((a) => hundertstel(a.bezugsgroesse_einheit_m2) !== null
    && ohne.has(haus.stand.get(a.beleg_id)?.einheit_id ?? ''));
  if (quellen.length === 0) return [];

  const zeilen = await inStuecken<{ eigene_abrechnung_id: string; bezugsgroesse_text: string | null; bezugsgroesse_gesamt_text: string | null }>(
    quellen.map((a) => a.id),
    (stueck) => angemeldet.client.from('eigene_abrechnung_position')
      .select('eigene_abrechnung_id, bezugsgroesse_text, bezugsgroesse_gesamt_text').in('eigene_abrechnung_id', stueck),
  );
  if (zeilen.error) return fehler('serverfehler', `Kostenarten der Abrechnungen lesen: ${zeilen.error.message}`);

  // Fuer die Summenprobe zaehlen alle Abrechnungen mit Flaeche, nicht nur die Quellen.
  const abrechnungen: AbrechnungFuerFlaeche[] = haus.koepfe.filter((a) => hundertstel(a.bezugsgroesse_einheit_m2) !== null).map((a) => {
    const flaeche = hundertstel(a.bezugsgroesse_einheit_m2);
    const gesamt = hundertstel(a.gesamtflaeche_m2);
    const lesung = haus.lesungen.get(a.beleg_id);
    // Gemessen ist der gelesene Wert. Steht an der Abrechnung ein anderer --
    // auf der Karte geaendert --, gilt die Messung fuer ihn nicht.
    const wieGelesen = lesung !== undefined && lesung.gesamt_hundertstel === gesamt && lesung.flaeche_hundertstel === flaeche;
    const w = haus.stand.get(a.beleg_id) ?? { einheit_id: null, wohnung: null };
    return {
      beleg_id: a.beleg_id,
      zeitraum_von: a.zeitraum_von,
      zeitraum_bis: a.zeitraum_bis,
      nutzung_von: a.nutzung_von,
      nutzung_bis: a.nutzung_bis,
      flaeche_hundertstel: flaeche,
      einheit_id: w.einheit_id,
      wohnung: w.wohnung,
      gesamtflaeche_hundertstel: gesamt,
      flaeche_klar: wieGelesen && flaecheKlarGelesen({
        flaeche_hundertstel: flaeche,
        gesamtflaeche_hundertstel: gesamt,
        gesamtflaeche_klar: zustandAusMessung(gesamt, lesung.anker?.minimum ?? null, lesung.anker?.gefunden ?? false, null) === 'klar',
        zeilen: zeilen.data.filter((z) => z.eigene_abrechnung_id === a.id),
      }),
    };
  });
  return flaechenvorschlaege(wohnungen, abrechnungen);
}

/** `flaechenvorschlaegeAus` fuer ein Haus, das noch nicht geladen ist. */
export async function flaechenvorschlaegeDesHauses(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Flaechenvorschlag[] | Fehler> {
  const haus = await ladeAbrechnungenDesHauses(angemeldet, objektId);
  if ('ok' in haus) return haus;
  return flaechenvorschlaegeAus(angemeldet, haus);
}

/**
 * Die Wohnungen eines Hauses, deren Flaeche von ihrer juengsten ganzjaehrigen
 * eigenen Abrechnung abweicht (ADR 0342, Punkt 3), ohne die mit passender
 * gemerkter Antwort (ADR 0385, Punkt 3). Ohne die Garagen: sie nehmen an
 * keiner Verteilung teil (ADR 0346). Nach der Bezeichnung. Liest
 * nur, was `ladeAbrechnungenDesHauses` schon hat; die Regel steht in
 * `flaechenabweichungenDesHauses`.
 */
export function flaechenabweichungenAus(haus: AbrechnungenDesHauses): Flaechenabweichungseinheit[] {
  const herkunft = (wert: unknown) => (wert === 'hand' || wert === 'vertrag' || wert === 'abrechnung' ? wert : null);
  // Nach der Bezeichnung, wie in der Abrechnung; die Abfrage sortiert nicht,
  // weil die Vorschlaege der Flaeche ihre Reihenfolge behalten.
  const sortiert = [...ohneGaragen(haus.einheiten)].sort((a, b) => {
    const x = String(a.bezeichnung ?? '');
    const y = String(b.bezeichnung ?? '');
    return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return flaechenabweichungenDesHauses(
    sortiert.map((e) => ({
      id: e.id,
      bezeichnung: String(e.bezeichnung ?? ''),
      flaeche_hundertstel: hundertstel(e.wohnflaeche_m2),
      herkunft: herkunft(e.wohnflaeche_herkunft),
      aus_beleg_id: e.wohnflaeche_aus_beleg_id ?? null,
      behalten: behalteneFlaeche(e),
    })),
    haus.koepfe.map((a) => ({
      beleg_id: a.beleg_id,
      zeitraum_von: a.zeitraum_von,
      zeitraum_bis: a.zeitraum_bis,
      nutzung_von: a.nutzung_von,
      nutzung_bis: a.nutzung_bis,
      flaeche_hundertstel: hundertstel(a.bezugsgroesse_einheit_m2),
      einheit_id: haus.stand.get(a.beleg_id)?.einheit_id ?? null,
    })),
  );
}

/**
 * Der Hinweis `wohnflaeche_weicht_ab` zu den abweichenden Einheiten eines
 * Hauses (ADR 0385): einer fuer alle, mit der Liste. Rein.
 */
export function flaechenhinweis(einheiten: readonly Flaechenabweichungseinheit[]): Abrechnungshinweis {
  const werte = { anzahl: einheiten.length };
  return {
    art: 'wohnflaeche_weicht_ab',
    meldung: satzZu('wohnflaeche_weicht_ab', werte),
    kennung: 'wohnflaeche_weicht_ab',
    werte,
    beleg_id: null,
    einheiten: [...einheiten],
  };
}

/**
 * Was die eigenen Abrechnungen den genannten Wohnungen mitbraechten, wenn
 * ihre Flaeche leer waere: derselbe Vorschlag mit denselben Bedenken wie am
 * Hindernis `keine_wohnflaeche` (`flaechenvorschlaegeAus`), fuer die Antwort
 * „uebernehmen“ auf eine abweichende Flaeche (ADR 0385). Die Summenprobe
 * rechnet dabei mit den Flaechen, die nach diesen Antworten gelten. `haus`
 * mit den Lesungen fuer die Flaeche (`ladeAbrechnungenDesHauses(..., true)`),
 * sonst ist keine klar gelesen.
 */
export async function ersetzendeVorschlaege(
  angemeldet: Angemeldet,
  haus: AbrechnungenDesHauses,
  einheitIds: readonly string[],
): Promise<Flaechenvorschlag[] | Fehler> {
  if (einheitIds.length === 0) return [];
  const leer = new Set(einheitIds);
  const alle = await flaechenvorschlaegeAus(angemeldet, {
    ...haus,
    // Leer, aber nicht von Hand geleert: sonst stuende `bewusst_leer` dabei.
    einheiten: haus.einheiten.map((e) => (leer.has(e.id) ? { ...e, wohnflaeche_m2: null, wohnflaeche_herkunft: null } : e)),
  });
  if (!Array.isArray(alle)) return alle;
  return alle.filter((v) => leer.has(v.einheit_id));
}

/**
 * Traegt eine Flaeche aus einer eigenen Abrechnung ein, nur in eine leere.
 * Die Bedingung steht im Schreiben: hat der Vermieter zwischen dem Lesen und
 * hier eine Flaeche eingetragen, gewinnt seine. Wahr, wenn diese Anfrage
 * geschrieben hat.
 */
async function trageEin(angemeldet: Angemeldet, v: Flaechenvorschlag, still: boolean): Promise<boolean | Fehler> {
  const gesetzt = await angemeldet.client.from('einheit')
    .update({
      wohnflaeche_m2: alsQuadratmeter(v.hundertstel),
      wohnflaeche_herkunft: 'abrechnung',
      wohnflaeche_aus_beleg_id: v.beleg_id,
      // Wie: still (klar gelesen) oder vom Vermieter uebernommen, mit den
      // Bedenken von da (Migration 0132, #1150). Bisher nur im Protokoll.
      wohnflaeche_still: still,
      wohnflaeche_bedenken: v.bedenken,
    })
    .eq('id', v.einheit_id)
    .or('wohnflaeche_m2.is.null,wohnflaeche_m2.eq.0')
    .select('id');
  if (gesetzt.error) return fehler('serverfehler', `Wohnfläche eintragen: ${gesetzt.error.message}`);
  if (gesetzt.data.length === 0) return false;
  await vermerke(angemeldet, 'einheit.wohnflaeche_aus_abrechnung', { art: 'einheit', id: v.einheit_id }, {
    still,
    beleg_id: v.beleg_id,
    zeitraum_von: v.zeitraum_von,
    zeitraum_bis: v.zeitraum_bis,
    hundertstel: v.hundertstel,
    wohnung: v.wohnung,
  });
  return true;
}

export type Wohnflaechennachzug = { eingetragen: Flaechenvorschlag[]; vorschlaege: Flaechenvorschlag[] };

/**
 * Traegt jede Flaeche ein, die still eingetragen werden darf (ADR 0356,
 * Punkt 2), und gibt die uebrigen Vorschlaege zurueck. Wiederholbar: was
 * schon eingetragen ist, ist danach keine leere Flaeche mehr.
 *
 * Gerufen nach jeder Uebernahme und Berichtigung einer eigenen Abrechnung,
 * und ueber `POST /api/objekte/[id]/wohnflaechen`, bevor die Abrechnung
 * geoeffnet wird: die Abrechnungen eines Laufs sind dann meist laengst
 * uebernommen, und ohne diesen Weg hielte die Abrechnung an einer Flaeche an,
 * die gelesen ist (Ablauf D11).
 */
export async function wohnflaechenNachziehen(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Wohnflaechennachzug | Fehler> {
  const alle = await flaechenvorschlaegeDesHauses(angemeldet, objektId);
  if (!Array.isArray(alle)) return alle;
  const eingetragen: Flaechenvorschlag[] = [];
  for (const v of alle.filter((x) => x.still)) {
    const ergebnis = await trageEin(angemeldet, v, true);
    if (typeof ergebnis !== 'boolean') return ergebnis;
    if (ergebnis) eingetragen.push(v);
  }
  return { eingetragen, vorschlaege: alle.filter((x) => !x.still) };
}

/**
 * Wie `wohnflaechenNachziehen`, fuer die Aufrufer, deren Handlung schon steht:
 * ein Fehler geht auf die Serverkonsole und nicht in die Antwort.
 */
export async function wohnflaechenStillNachziehen(angemeldet: Angemeldet, objektId: string, anlass: string): Promise<void> {
  try {
    const nachzug = await wohnflaechenNachziehen(angemeldet, objektId);
    if ('ok' in nachzug) console.error(`Wohnfläche aus Abrechnung, ${anlass}: ${nachzug.meldung}`);
  } catch (ausnahme) {
    console.error(`Wohnfläche aus Abrechnung, ${anlass}:`, ausnahme);
  }
}

export type Wohnflaechennachgezogen = { ok: true; objekt_id: string } & Wohnflaechennachzug;

/**
 * `POST /api/objekte/[id]/wohnflaechen`: die stillen Flaechen eines Hauses
 * eintragen, bevor die Abrechnung geoeffnet wird. Antwortet mit dem, was
 * eingetragen ist, und den uebrigen Vorschlaegen.
 */
export async function zieheWohnflaechenNach(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Wohnflaechennachgezogen | Fehler> {
  // Eine Kennung, die keine uuid ist, gibt es nicht; die Datenbank antwortete
  // sonst mit einem Typfehler statt mit "nicht gefunden".
  if (!KENNUNG.test(objektId)) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const objekt = await angemeldet.client.from('objekt').select('id').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const nachzug = await wohnflaechenNachziehen(angemeldet, objektId);
  if ('ok' in nachzug) return nachzug;
  return { ok: true, objekt_id: objektId, ...nachzug };
}

/**
 * Die Vorschlaege fuer das Hindernis `keine_wohnflaeche`, nur fuer die
 * genannten Wohnungen. Faellt das Laden aus, ist die Liste leer: das
 * Hindernis steht dann wie bisher, ohne Vorschlag, und die Ursache geht auf
 * die Serverkonsole.
 */
export async function flaechenvorschlaegeFuer(
  angemeldet: Angemeldet,
  objektId: string,
  einheitIds: readonly string[],
  vorgeladen?: AbrechnungenDesHauses,
): Promise<Flaechenvorschlag[]> {
  try {
    const haus = vorgeladen ?? await ladeAbrechnungenDesHauses(angemeldet, objektId);
    const alle = 'ok' in haus ? haus : await flaechenvorschlaegeAus(angemeldet, haus);
    if (!Array.isArray(alle)) {
      console.error(`Wohnfläche aus Abrechnung vorschlagen: ${alle.meldung}`);
      return [];
    }
    return alle.filter((v) => einheitIds.includes(v.einheit_id));
  } catch (ausnahme) {
    console.error('Wohnfläche aus Abrechnung vorschlagen:', ausnahme);
    return [];
  }
}

export type Wohnflaecheuebernommen = {
  ok: true;
  einheit_id: string;
  wohnflaeche_m2: number;
  wohnflaeche_herkunft: 'abrechnung';
  beleg_id: string | null;
  /** Wie an der Einheit (`Einheit.wohnflaeche_uebernahme`): vom Vermieter uebernommen, mit den Bedenken. */
  wohnflaeche_uebernahme: Flaechenuebernahme;
};

/**
 * Der Vermieter uebernimmt den Vorschlag am Hindernis (ADR 0356, Punkt 2).
 * Rumpf `{ beleg_id }`: die Abrechnung, deren Flaeche er gesehen hat.
 *
 * Der Server rechnet den Vorschlag neu und nimmt nur, was er selbst vorschlaegt:
 * dieselbe Wohnung, dieselbe Abrechnung. Eine Zahl kommt nie aus der Anfrage.
 * Hat die Einheit inzwischen eine Flaeche, bleibt sie. Eine von Hand geleerte
 * Flaeche fuellt nur dieser Weg.
 */
export async function uebernimmWohnflaeche(
  angemeldet: Angemeldet,
  einheitId: string,
  eingabe: unknown,
): Promise<Wohnflaecheuebernommen | Fehler> {
  if (!KENNUNG.test(einheitId)) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' });
  const belegId = eingabe && typeof eingabe === 'object' ? (eingabe as Record<string, unknown>).beleg_id : undefined;
  if (typeof belegId !== 'string' || !KENNUNG.test(belegId)) {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'beleg_id' }, 'beleg_id');
  }
  const einheit = await angemeldet.client.from('einheit')
    .select('id, objekt_id, wohnflaeche_m2').eq('id', einheitId).maybeSingle();
  if (einheit.error) return fehler('serverfehler', `Einheit lesen: ${einheit.error.message}`);
  if (!einheit.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' });
  const vorhanden = hundertstel(einheit.data.wohnflaeche_m2);
  if (vorhanden !== null && vorhanden > 0) return absage('zustand_unmoeglich', 'wohnflaeche_schon_eingetragen', {});

  const alle = await flaechenvorschlaegeDesHauses(angemeldet, einheit.data.objekt_id);
  if (!Array.isArray(alle)) return alle;
  const v = alle.find((x) => x.einheit_id === einheitId && x.beleg_id === belegId);
  if (!v) return absage('stand_geaendert', 'wohnflaeche_vorschlag_entfallen', {});

  const geschrieben = await trageEin(angemeldet, v, false);
  if (typeof geschrieben !== 'boolean') return geschrieben;
  if (!geschrieben) return absage('zustand_unmoeglich', 'wohnflaeche_schon_eingetragen', {});
  return {
    ok: true, einheit_id: einheitId, wohnflaeche_m2: alsQuadratmeter(v.hundertstel),
    wohnflaeche_herkunft: 'abrechnung', beleg_id: v.beleg_id,
    wohnflaeche_uebernahme: { still: false, bedenken: v.bedenken },
  };
}

// --- Der Vergleich der Vorauszahlung, ADR 0356, Punkt 3 ---------------------

/** Ein Mietverhaeltnis, so viel der Vergleich braucht. */
export type Vergleichsmietverhaeltnis = { id: string; einheit_id: string; beginn: string; ende: string | null };

/**
 * Der Vergleich der Vorauszahlung je Mietverhaeltnis eines Hauses, fuer
 * Schritt 1 der Abrechnung (`ladePruefung`), mit den schon geladenen
 * Abrechnungen des Hauses. Die Abrechnungen finden ihre Wohnung nach
 * ADR 0356, Punkt 1. Gemeldet wird jede Abweichung; der Vergleich haelt
 * nichts an. Faellt eine Abfrage aus, gibt es keinen Vergleich, und die
 * Ursache geht auf die Serverkonsole.
 */
export async function vorauszahlungsvergleicheDesHauses(
  angemeldet: Angemeldet,
  haus: AbrechnungenDesHauses | Fehler,
  mietverhaeltnisse: readonly Vergleichsmietverhaeltnis[],
): Promise<Map<string, Vorauszahlungsvergleich | null>> {
  const raus = new Map<string, Vorauszahlungsvergleich | null>();
  if (mietverhaeltnisse.length === 0) return raus;
  if ('ok' in haus) {
    console.error(`Vorauszahlung mit eigenen Abrechnungen vergleichen: ${haus.meldung}`);
    return raus;
  }
  const stufen = await inStuecken<{ mietverhaeltnis_id: string; gueltig_ab: string; betriebskosten_cent: number | null; heizkosten_cent: number | null }>(
    mietverhaeltnisse.map((m) => m.id),
    (stueck) => angemeldet.client.from('vorauszahlung_zeitraum')
      .select('mietverhaeltnis_id, gueltig_ab, betriebskosten_cent, heizkosten_cent')
      .in('mietverhaeltnis_id', stueck).order('gueltig_ab'),
  );
  if (stufen.error) {
    console.error(`Vorauszahlung mit eigenen Abrechnungen vergleichen: ${stufen.error.message}`);
    return raus;
  }
  const abrechnungen: AbrechnungFuerVergleich[] = haus.koepfe.map((a) => ({
    beleg_id: a.beleg_id, einheit_id: haus.stand.get(a.beleg_id)?.einheit_id ?? null,
    zeitraum_von: a.zeitraum_von, zeitraum_bis: a.zeitraum_bis, nutzung_von: a.nutzung_von, nutzung_bis: a.nutzung_bis,
    vorauszahlung_cent: a.vorauszahlung_cent,
  }));
  for (const m of mietverhaeltnisse) {
    raus.set(m.id, vorauszahlungsvergleich(
      m,
      stufen.data.filter((s) => s.mietverhaeltnis_id === m.id)
        .sort((x, y) => x.gueltig_ab.localeCompare(y.gueltig_ab))
        .map((s) => ({ abTag: s.gueltig_ab, betriebskostenCent: s.betriebskosten_cent ?? 0, heizkostenCent: s.heizkosten_cent ?? 0 })),
      abrechnungen,
    ));
  }
  return raus;
}
