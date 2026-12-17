// Der Mieteingang je Mietverhaeltnis und Monat. ADR 0458, ADR 0466, Issue #1539.
//
// Liest fuer das Fenster „Mieteingänge“ und die Kachel der Zentrale, was je
// Monat bezahlt ist, und schreibt die Klicks auf „bezahlt“. Gerechnet wird in
// lib/finanzen/mieteingang.ts; hier wird geholt, geprueft und geschrieben.
//
// Dazu zwei Hilfen fuer die Finanzen und die Abrechnung: welche Monate eines
// Mietverhaeltnisses bezahlt sind, und ob ein ganzer Zeitraum bezahlt ist.
//
// Eine Tabelle wird geschrieben, `miete_monat` (Migration 0151): ein Klick ist
// eine Zeile, also kein Schreiben ueber mehrere Tabellen (ADR 0397).

import type { Tag, Zeitraum } from '../abrechnung/zeit.ts';
import type { Mietverhaeltnisfinanz } from '../finanzen/kennzahlen';
import {
  ganzerZeitraumBezahlt, kachelwert, letzterFaelligerMonat, mieteingangsmonate, monatsstaende, bezahlteMonate,
  ersterTagVon, letzterTagVon,
  type Bankeingang, type Jahresbestaetigung, type Monat, type Monatsklick, type Monatsstand,
} from '../finanzen/mieteingang';
import { cent, wirtschaftsjahr } from './abrechnung.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { heute as heuteInDeutschland } from './heute.ts';
import type {
  Fehler, Mieteingaenge, Mieteingangseingabe, Mieteingangszeile, Mietverhaeltnis, Objekt,
} from '../vertrag.ts';

export type { Mieteingangseingabe };

const OFFEN: Tag = '9999-12-31';
const MONAT = /^\d{4}-(0[1-9]|1[0-2])$/;
/** Hoechstens so viele Monate in einer Anfrage: ein Jahr fuer hundert Mietverhaeltnisse. */
const HOECHSTENS = 1_200;

type Zeile = Record<string, unknown>;

/** Ein Zeitstempel als Kalendertag in Deutschland. */
const TAG_IN_DEUTSCHLAND = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
});
function tagVon(zeitstempel: string): Tag {
  const t = Object.fromEntries(TAG_IN_DEUTSCHLAND.formatToParts(new Date(zeitstempel)).map((x) => [x.type, x.value]));
  return `${t.year}-${t.month}-${t.day}`;
}

/** Wie in lib/server/finanzen.ts: die Kaltmiete aus der Zeitreihe, sonst der alte Einzelbetrag. */
function alsRechenmietverhaeltnis(mv: Mietverhaeltnis): Mietverhaeltnisfinanz {
  const stufen = (mv.kaltmieten ?? []).map((k) => ({ abTag: k.gueltig_ab, betragCent: k.betrag_cent }));
  return {
    id: mv.id,
    einheitId: mv.einheit_id,
    von: mv.beginn,
    bis: mv.ende ?? OFFEN,
    kaltmieten: stufen.length > 0
      ? stufen
      : mv.kaltmiete_cent > 0 ? [{ abTag: mv.beginn, betragCent: mv.kaltmiete_cent }] : [],
    vorauszahlungen: mv.vorauszahlungen.map((v) => ({
      abTag: v.gueltig_ab,
      betragCent: v.betriebskosten_cent + v.heizkosten_cent,
    })),
  };
}

/** Der Abrechnungszeitraum eines Objekts, in dem ein Tag liegt. */
function zeitraumMit(o: { wirtschaftsjahr_beginn_monat: number; wirtschaftsjahr_beginn_tag: number }, t: Tag): Zeitraum {
  const jahr = Number(t.slice(0, 4));
  const diesesJahr = wirtschaftsjahr(o.wirtschaftsjahr_beginn_monat, o.wirtschaftsjahr_beginn_tag, jahr);
  return t >= diesesJahr.von
    ? diesesJahr
    : wirtschaftsjahr(o.wirtschaftsjahr_beginn_monat, o.wirtschaftsjahr_beginn_tag, jahr - 1);
}

function tagDavor(t: Tag): Tag {
  const [j, m, d] = t.split('-').map(Number);
  const x = new Date(Date.UTC(j, m - 1, d - 1));
  return x.toISOString().slice(0, 10);
}

/** Der Name des Hauptmieters, oder null. */
function mietername(mv: Mietverhaeltnis): string | null {
  const name = [mv.hauptmieter?.vorname, mv.hauptmieter?.nachname]
    .map((t) => (t ?? '').trim()).filter((t) => t !== '').join(' ');
  return name === '' ? null : name;
}

/**
 * Was zu den Mietverhaeltnissen bekannt ist: die Klicks, die
 * Jahresbestaetigungen samt ihrem Zeitraum und die Einzelzahlungen der Art
 * `miete`. `zeitraumZu` nennt den Abrechnungszeitraum, der an einem Tag
 * endet; aus ihm kommt der Beginn einer Jahresbestaetigung.
 */
async function ladeAngaben(
  angemeldet: Angemeldet,
  mvIds: readonly string[],
  zeitraumZu: (mvId: string, bis: Tag) => Zeitraum | null,
): Promise<{ klicks: Monatsklick[]; jahre: Jahresbestaetigung[]; bank: Bankeingang[] } | Fehler> {
  if (mvIds.length === 0) return { klicks: [], jahre: [], bank: [] };
  const { client } = angemeldet;
  const [klicks, zahlungen] = await Promise.all([
    // Fest sortiert, wie jede Abfrage auf dem Weg der Abrechnung (tests/fingerabdruck.test.ts).
    client.from('miete_monat').select('mietverhaeltnis_id, monat, bezahlt, geaendert_am').in('mietverhaeltnis_id', [...mvIds])
      .order('mietverhaeltnis_id').order('monat').order('id'),
    client.from('zahlung')
      .select('mietverhaeltnis_id, datum, betrag_cent, art, umfang, miete_vollstaendig, miete_bestaetigt_bis')
      .in('mietverhaeltnis_id', [...mvIds]).order('mietverhaeltnis_id').order('datum').order('id'),
  ]);
  if (klicks.error) return fehler('serverfehler', `Mieteingänge lesen: ${klicks.error.message}`);
  if (zahlungen.error) return fehler('serverfehler', `Zahlungen lesen: ${zahlungen.error.message}`);

  const jahre: Jahresbestaetigung[] = [];
  const bank: Bankeingang[] = [];
  for (const z of (zahlungen.data ?? []) as Zeile[]) {
    const mvId = String(z.mietverhaeltnis_id);
    if (z.art === 'vermieter_bestaetigt' && z.umfang === 'miete' && typeof z.miete_bestaetigt_bis === 'string') {
      const zeitraum = zeitraumZu(mvId, String(z.datum));
      if (zeitraum === null) continue;
      jahre.push({
        mietverhaeltnisId: mvId,
        zeitraum,
        bestaetigtBis: z.miete_bestaetigt_bis,
        vollstaendig: z.miete_vollstaendig === true,
        betragCent: cent(z.betrag_cent as number),
      });
    } else if (z.art === 'miete') {
      bank.push({ mietverhaeltnisId: mvId, tag: String(z.datum) });
    }
  }
  return {
    klicks: ((klicks.data ?? []) as Zeile[]).map((k) => ({
      mietverhaeltnisId: String(k.mietverhaeltnis_id),
      monat: String(k.monat).slice(0, 7),
      bezahlt: k.bezahlt === true,
      geaendertAm: tagVon(String(k.geaendert_am)),
    })),
    jahre,
    bank,
  };
}

/**
 * Das Fenster „Mieteingänge“ und der Wert der Kachel. ADR 0458, ADR 0466.
 *
 * Alle Objekte; die Auswahl eines Objekts trifft das Fenster. Gezaehlt werden
 * nur Wohnungen, die vermietet werden. `heute` ist die eine Uhr dieses Weges.
 */
export async function ladeMieteingaenge(
  angemeldet: Angemeldet,
  heute: Tag = heuteInDeutschland(),
): Promise<Mieteingaenge | Fehler> {
  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return baeume;

  const faellig = letzterFaelligerMonat(heute);
  const stichtag = ersterTagVon(faellig);
  const jeMv = new Map<string, { o: Objekt; einheit: Objekt['einheiten'][number]; mv: Mietverhaeltnis }>();
  for (const o of baeume.objekte) {
    for (const e of o.einheiten) {
      if (!e.wird_vermietet) continue;
      for (const mv of e.mietverhaeltnisse) jeMv.set(mv.id, { o, einheit: e, mv });
    }
  }

  const angaben = await ladeAngaben(angemeldet, [...jeMv.keys()], (mvId, bis) => {
    const x = jeMv.get(mvId);
    return x ? zeitraumMit(x.o, bis) : null;
  });
  if ('ok' in angaben) return angaben;

  const eingabe = [...jeMv.values()].map(({ o, mv }) => {
    const laufend = zeitraumMit(o, stichtag);
    return { mv: alsRechenmietverhaeltnis(mv), laufend, vorig: zeitraumMit(o, tagDavor(laufend.von)) };
  });
  const monate = mieteingangsmonate({ heute, mietverhaeltnisse: eingabe, ...angaben });

  const zeilen: Mieteingangszeile[] = monate.map((m) => {
    const { o, einheit, mv } = jeMv.get(m.mietverhaeltnisId)!;
    return {
      mietverhaeltnis_id: m.mietverhaeltnisId,
      monat: m.monat,
      objekt_id: o.id,
      objekt: o.bezeichnung,
      einheit_id: einheit.id,
      einheit: einheit.bezeichnung,
      mieter: mietername(mv),
      soll_cent: m.sollCent,
      faellig: m.faellig,
      bezahlt: m.bezahlt,
      bank_am: m.bankAm,
      von_hand: m.bezahlt && m.quelle !== 'bank',
      aus_jahresbestaetigung: m.quelle === 'jahr',
      geaendert_am: m.geaendertAm,
    };
  });
  const kachel = kachelwert(monate, heute);
  return {
    ok: true,
    heute,
    zeilen,
    kachel: kachel === null ? null : {
      monat: kachel.monat,
      erwartet: kachel.erwartet,
      eingegangen: kachel.eingegangen,
      bestaetigt_am: kachel.bestaetigtAm,
    },
  };
}

/**
 * Monate auf „bezahlt“ setzen oder zuruecknehmen, sofort und je
 * Mietverhaeltnis und Monat (ADR 0458, Punkt 4). Mehrere auf einmal fuer
 * „Alle bezahlt“ und „Alle zurücksetzen“. Zuruecknehmen schreibt
 * `bezahlt = false` und loescht nicht (ADR 0466, Punkt 4).
 *
 * Erlaubt ist jeder Monat, in dem das Mietverhaeltnis besteht, vom Beginn des
 * vorigen Abrechnungszeitraums bis zum Ende des laufenden (ADR 0466, Punkt 3).
 * Ganz oder gar nicht: eine einzige Zeile ausserhalb sagt ab, bevor etwas
 * geschrieben ist.
 *
 * Antwortet mit dem Fenster, damit die Oberflaeche nichts nachrechnet.
 */
export async function setzeMieteingaenge(
  angemeldet: Angemeldet,
  eingabe: Mieteingangseingabe,
  heute: Tag = heuteInDeutschland(),
  jetzt: Date = new Date(),
): Promise<Mieteingaenge | Fehler> {
  if (!eingabe || typeof eingabe !== 'object') return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {});
  if (typeof eingabe.bezahlt !== 'boolean') return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'bezahlt');
  const liste = eingabe.monate;
  if (!Array.isArray(liste) || liste.length === 0 || liste.length > HOECHSTENS
      || liste.some((x) => !x || typeof x !== 'object' || typeof x.mietverhaeltnis_id !== 'string'
        || x.mietverhaeltnis_id === '' || typeof x.monat !== 'string' || !MONAT.test(x.monat))) {
    return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'monate');
  }

  const { client, benutzerId } = angemeldet;
  const ids = [...new Set(liste.map((x) => x.mietverhaeltnis_id))];
  const mvs = await client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende').in('id', ids);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  const mvNach = new Map(((mvs.data ?? []) as Zeile[]).map((m) => [String(m.id), m]));
  if (ids.some((id) => !mvNach.has(id))) {
    return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'monate');
  }
  const einheitIds = [...new Set([...mvNach.values()].map((m) => String(m.einheit_id)))];
  const einheiten = await client.from('einheit').select('id, objekt_id').in('id', einheitIds);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const objektIds = [...new Set(((einheiten.data ?? []) as Zeile[]).map((e) => String(e.objekt_id)))];
  const objekte = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag').in('id', objektIds);
  if (objekte.error) return fehler('serverfehler', `Objekte lesen: ${objekte.error.message}`);
  const objektNach = new Map(((objekte.data ?? []) as Zeile[]).map((o) => [String(o.id), o]));
  const objektJeEinheit = new Map(((einheiten.data ?? []) as Zeile[]).map((e) => [String(e.id), objektNach.get(String(e.objekt_id))]));

  const stichtag = ersterTagVon(letzterFaelligerMonat(heute));
  for (const x of liste) {
    const mv = mvNach.get(x.mietverhaeltnis_id)!;
    const o = objektJeEinheit.get(String(mv.einheit_id));
    if (!o) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'monate');
    const beginn = { wirtschaftsjahr_beginn_monat: Number(o.wirtschaftsjahr_beginn_monat), wirtschaftsjahr_beginn_tag: Number(o.wirtschaftsjahr_beginn_tag) };
    const laufend = zeitraumMit(beginn, stichtag);
    const vorig = zeitraumMit(beginn, tagDavor(laufend.von));
    const von = ersterTagVon(x.monat);
    const bis = letzterTagVon(x.monat);
    const imFenster = bis >= vorig.von && von <= laufend.bis;
    const imMietverhaeltnis = bis >= String(mv.beginn) && von <= String((mv.ende as string | null) ?? OFFEN);
    if (!imFenster || !imMietverhaeltnis) {
      return absage('rumpf_ungueltig', 'nicht_im_zeitraum', { gegenstand: 'mietverhaeltnis' }, 'monate');
    }
  }

  // Eine Zeile je Mietverhaeltnis und Monat; doppelte in der Anfrage zaehlen einmal.
  const zeilen = [...new Map(liste.map((x) => [`${x.mietverhaeltnis_id}|${x.monat}`, x])).values()].map((x) => ({
    benutzer_id: benutzerId,
    mietverhaeltnis_id: x.mietverhaeltnis_id,
    monat: ersterTagVon(x.monat),
    bezahlt: eingabe.bezahlt,
    geaendert_am: jetzt.toISOString(),
  }));
  const geschrieben = await client.from('miete_monat').upsert(zeilen, { onConflict: 'mietverhaeltnis_id,monat' });
  if (geschrieben.error) return fehler('serverfehler', `Mieteingang speichern: ${geschrieben.error.message}`);
  return ladeMieteingaenge(angemeldet, heute);
}

// --- Fuer die Finanzen und die Abrechnung -------------------------------------

/**
 * Die bezahlten Monate je Mietverhaeltnis, fuer die Finanzen (ADR 0466,
 * Punkt 7). Die Mietverhaeltnisse kommen mit dem Abrechnungszeitraum ihres
 * Objekts, der an einem Tag endet; aus ihm liest eine Jahresbestaetigung
 * ihren Beginn. Einzelzahlungen stehen nicht darin; sie gehen in den
 * Finanzen ihren eigenen Weg (ADR 0157).
 */
export async function bezahlteMonateJe(
  angemeldet: Angemeldet,
  mvs: ReadonlyMap<string, { mv: Mietverhaeltnisfinanz; zeitraumZu: (bis: Tag) => Zeitraum }>,
): Promise<Map<string, Monat[]> | Fehler> {
  const angaben = await ladeAngaben(angemeldet, [...mvs.keys()], (id, bis) => mvs.get(id)?.zeitraumZu(bis) ?? null);
  if ('ok' in angaben) return angaben;
  const raus = new Map<string, Monat[]>();
  for (const [id, { mv }] of mvs) {
    const monate = bezahlteMonate(monatsstaende(mv, angaben.klicks, angaben.jahre, []));
    if (monate.length > 0) raus.set(id, monate);
  }
  return raus;
}

/**
 * Je Mietverhaeltnis, ob jeder seiner Monate im Zeitraum bezahlt ist. Fuer
 * die Vorauszahlung im Schritt Kosten und in der Abrechnung (ADR 0466, Punkt
 * 8; `zeilenFuerVorauszahlung`).
 *
 * Nur fuer Mietverhaeltnisse, an denen das Fenster etwas sagt, steht ein
 * Eintrag: mit einem Klick, oder mit einer Jahresbestaetigung als Betrag, die
 * erst das Auffuellen in Monate liest. Fuer alle anderen bleibt die Lesart
 * aus ADR 0399 (`zeilenFuerVorauszahlung` ohne dritte Angabe), und es wird
 * nichts weiter geladen.
 */
export async function ganzBezahltImZeitraum(
  angemeldet: Angemeldet,
  mvIds: readonly string[],
  zeitraum: Zeitraum,
): Promise<Map<string, boolean> | Fehler> {
  if (mvIds.length === 0) return new Map();
  const { client } = angemeldet;
  const [klicks, betraege] = await Promise.all([
    client.from('miete_monat').select('mietverhaeltnis_id').in('mietverhaeltnis_id', [...mvIds])
      .gte('monat', ersterTagVon(zeitraum.von.slice(0, 7))).lte('monat', zeitraum.bis).order('mietverhaeltnis_id').order('id'),
    client.from('zahlung').select('mietverhaeltnis_id, miete_vollstaendig')
      .in('mietverhaeltnis_id', [...mvIds]).eq('art', 'vermieter_bestaetigt').eq('umfang', 'miete').eq('datum', zeitraum.bis)
      .order('mietverhaeltnis_id').order('id'),
  ]);
  if (klicks.error) return fehler('serverfehler', `Mieteingänge lesen: ${klicks.error.message}`);
  if (betraege.error) return fehler('serverfehler', `Zahlungen lesen: ${betraege.error.message}`);
  const betroffen = new Set([
    ...((klicks.data ?? []) as Zeile[]).map((k) => String(k.mietverhaeltnis_id)),
    ...((betraege.data ?? []) as Zeile[]).filter((z) => z.miete_vollstaendig !== true).map((z) => String(z.mietverhaeltnis_id)),
  ]);
  if (betroffen.size === 0) return new Map();

  const ids = [...betroffen];
  const [mvs, kaltmieten, vorauszahlungen] = await Promise.all([
    client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende').in('id', ids).order('id'),
    client.from('kaltmiete_zeitraum').select('mietverhaeltnis_id, gueltig_ab, betrag_cent').in('mietverhaeltnis_id', ids)
      .order('mietverhaeltnis_id').order('gueltig_ab').order('id'),
    client.from('vorauszahlung_zeitraum')
      .select('mietverhaeltnis_id, gueltig_ab, betriebskosten_cent, heizkosten_cent').in('mietverhaeltnis_id', ids)
      .order('mietverhaeltnis_id').order('gueltig_ab').order('id'),
  ]);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  if (kaltmieten.error) return fehler('serverfehler', `Kaltmieten lesen: ${kaltmieten.error.message}`);
  if (vorauszahlungen.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${vorauszahlungen.error.message}`);

  // Nur Jahresbestaetigungen dieses Zeitraums zaehlen hier: sie enden an seinem Ende.
  const angaben = await ladeAngaben(angemeldet, ids, (_id, bis) => (bis === zeitraum.bis ? zeitraum : null));
  if ('ok' in angaben) return angaben;

  const raus = new Map<string, boolean>();
  for (const m of (mvs.data ?? []) as Zeile[]) {
    const id = String(m.id);
    const beginn = String(m.beginn);
    const stufen = ((kaltmieten.data ?? []) as Zeile[]).filter((k) => String(k.mietverhaeltnis_id) === id)
      .map((k) => ({ abTag: String(k.gueltig_ab), betragCent: cent(k.betrag_cent as number) }));
    const mv: Mietverhaeltnisfinanz = {
      id,
      einheitId: String(m.einheit_id),
      von: beginn,
      bis: (m.ende as string | null) ?? OFFEN,
      kaltmieten: stufen,
      vorauszahlungen: ((vorauszahlungen.data ?? []) as Zeile[]).filter((v) => String(v.mietverhaeltnis_id) === id)
        .map((v) => ({ abTag: String(v.gueltig_ab), betragCent: cent(v.betriebskosten_cent as number) + cent(v.heizkosten_cent as number) })),
    };
    const stand: Map<Monat, Monatsstand> = monatsstaende(mv, angaben.klicks, angaben.jahre, angaben.bank);
    raus.set(id, ganzerZeitraumBezahlt(mv, zeitraum, new Set(bezahlteMonate(stand))));
  }
  return raus;
}
