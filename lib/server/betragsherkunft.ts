// Die Herkunft der Betraege beim Uebernehmen und der unbekannte Stichtag in
// der Abrechnung, gegen die Datenbank. ADR 0236, Issue #523; seit ADR 0275
// (Issue #654) ohne Rueckfrage beim Uebernehmen.
//
// Die Regeln stehen rein in lib/betragsherkunft.ts. Hier wird gelesen und
// geschrieben:
//
//   - `klaereBetraege`: macht aus den ersetzten Betraegen und den Angaben
//     "geaendert ab" den Plan, bevor die Uebernahme etwas anlegt.
//   - `vermerkeHerkunft`: die erste Stufe heisst "laut Vertrag" oder "als
//     Lesefehler korrigiert".
//   - `wendeMitHandAn`: die Erhoehungen aus den Schreiben und die von Hand,
//     in der Reihenfolge ihrer Stichtage.
//   - `beantworteStichtag`: die Antwort auf die Frage der Abrechnung
//     (`offeneStichtage` in lib/betragsherkunft.ts).
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers. Ohne
// Transaktion, wie ueberall unter lib/server/: was angelegt ist, nimmt der
// Rueckweg wieder weg.

import {
  alsStufe, beantworteStichtagsfrage, betragsfragen, betragsspanne, eingegebeneBetraege, planeHerkunft,
  pruefeBetragsantworten, stichtagsfrage, tagDavor,
  type GeplanteErhoehung, type Herkunftsplan, type Vorauszahlungsstufe,
} from '../betragsherkunft.ts';
import { giltAm, type Betraege } from '../mietanpassung.ts';
import { wirtschaftsjahr } from './abrechnung.ts';
import { trageAnpassungEin } from './mietanpassung.ts';
import { ladeReihe } from './reihe.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import {
  wendeAnpassungenAn, type Anpassungsbestaetigung, type AngewendeteErhoehung, type GeplanteAnpassung,
} from './vertragsanpassungen.ts';
import type {
  Betragsherkunft, ErhoehungVonHand, Fehler, MaengelGefunden, Mietverhaeltnis,
  Mietverhaeltniseingabe, StichtagBeantwortet, Stichtagsantwort,
} from '../vertrag.ts';

// --- Beim Uebernehmen ------------------------------------------------------------

/**
 * Macht aus den ersetzten Betraegen und den Angaben "geaendert ab" den Plan.
 * ADR 0275, Punkte 1 bis 3; bis ADR 0275 fragte hier der Server mit
 * `betrag_frage` (ADR 0236, Punkt 1).
 *
 * `gelesen` sind die Betraege der Lesung (null ohne Lesung: dann gibt es
 * nichts, was ersetzt sein koennte). `ende` ist das Ende, mit dem das
 * Mietverhaeltnis angelegt wird -- nach Auszug und Zusammenlegung --, und
 * begrenzt die Spanne eines Stichtags.
 *
 * Zwei Ausgaenge: Maengel an den Angaben (`angaben_unvollstaendig`), oder der
 * Plan. Ein ersetzter Betrag ohne Angabe ist darin ein Lesefehler.
 */
export function klaereBetraege(
  gelesen: Betraege | null,
  mv: Mietverhaeltniseingabe,
  ende: string | null,
  bestaetigt: readonly Anpassungsbestaetigung[],
  ueberschrieben: unknown,
  heute: string,
): { ok: true; plan: Herkunftsplan } | MaengelGefunden {
  const ersetzt = gelesen === null
    ? []
    : betragsfragen(gelesen, eingegebeneBetraege(mv), bestaetigt, betragsspanne(mv.beginn, ende, heute));
  const geprueft = pruefeBetragsantworten(ueberschrieben, ersetzt, bestaetigt.map((b) => b.gilt_ab));
  if (geprueft.maengel.length) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: geprueft.maengel,
    };
  }
  return { ok: true, plan: planeHerkunft(mv, ersetzt, geprueft.antworten, heute) };
}

/**
 * Die Herkunft der ersten Stufe je Reihe, nach dem Anlegen. Angelegt wird mit
 * der Vorgabe `hand`; ein Mietverhaeltnis aus einem Vertrag stammt aus dem
 * Vertrag, oder der Vermieter hat einen Lesefehler berichtigt.
 */
export async function vermerkeHerkunft(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  beginn: string,
  erste: Herkunftsplan['erste'],
): Promise<Fehler | null> {
  const { client } = angemeldet;
  const km = await client.from('kaltmiete_zeitraum').update({ herkunft: erste.kaltmiete })
    .eq('mietverhaeltnis_id', mietverhaeltnisId).eq('gueltig_ab', beginn);
  if (km.error) return fehler('serverfehler', `Herkunft der Kaltmiete vermerken: ${km.error.message}`);
  const vz = await client.from('vorauszahlung_zeitraum').update({ herkunft: erste.vorauszahlung })
    .eq('mietverhaeltnis_id', mietverhaeltnisId).eq('gueltig_ab', beginn);
  if (vz.error) return fehler('serverfehler', `Herkunft der Vorauszahlung vermerken: ${vz.error.message}`);
  return null;
}

/**
 * Das Mietverhaeltnis der Antwort mit der Herkunft der ersten Stufe, wie
 * `vermerkeHerkunft` sie eben geschrieben hat. Die Antwort der Uebernahme
 * traegt das Haus, wie es vorher gelesen wurde; ohne diese Stelle stuende dort
 * "von Hand" bis zum naechsten Laden.
 */
export function mitErsterHerkunft<M extends Pick<Mietverhaeltnis, 'beginn' | 'kaltmieten' | 'vorauszahlungen'>>(
  mv: M,
  erste: Herkunftsplan['erste'],
): M {
  const setze = <S extends { gueltig_ab: string; herkunft?: Betragsherkunft }>(s: S, art: Betragsherkunft['art']): S => (
    s.gueltig_ab === mv.beginn && s.herkunft ? { ...s, herkunft: { art, datum: null } } : s
  );
  return {
    ...mv,
    ...(mv.kaltmieten ? { kaltmieten: mv.kaltmieten.map((k) => setze(k, erste.kaltmiete)) } : {}),
    vorauszahlungen: mv.vorauszahlungen.map((v) => setze(v, erste.vorauszahlung)),
  };
}

/** Was am Stichtag gilt, aus den gespeicherten Reihen -- nach allem, was bis hierher angelegt ist. */
async function bestandAm(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  tag: string,
): Promise<Betraege | Fehler> {
  const km = await ladeReihe(angemeldet, 'kaltmiete_zeitraum', mietverhaeltnisId, ['betrag_cent']);
  if (!Array.isArray(km)) return km;
  const vz = await ladeReihe(angemeldet, 'vorauszahlung_zeitraum', mietverhaeltnisId, ['betriebskosten_cent', 'heizkosten_cent']);
  if (!Array.isArray(vz)) return vz;
  const k = giltAm(km, tag);
  const v = giltAm(vz, tag);
  const zahl = (w: unknown) => (w === null || w === undefined ? null : Number(w));
  return {
    kaltmiete_cent: k ? zahl(k.betrag_cent) : null,
    vorauszahlung_betriebskosten_cent: v ? zahl(v.betriebskosten_cent) : null,
    vorauszahlung_heizkosten_cent: v ? zahl(v.heizkosten_cent) : null,
  };
}

/**
 * Die Erhoehungen aus den Schreiben (ADR 0226) und die von Hand (ADR 0236),
 * **in der Reihenfolge ihrer Stichtage**.
 *
 * Nicht erst die einen und dann die anderen: eine Stufe erbt, was sie nicht
 * nennt, von der, die an ihrem Stichtag gilt. Ein Schreiben von 2022, das nur
 * die Heizkosten aendert, muss die Betriebskosten sehen, die seit 2020 von
 * Hand gelten -- sonst truege es die alten weiter.
 *
 * Ganz oder gar nicht, wie `wendeAnpassungenAn`: scheitert eine, werden die
 * schon angelegten wieder entfernt.
 */
export async function wendeMitHandAn(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  plan: readonly GeplanteAnpassung[],
  vonHand: readonly GeplanteErhoehung[],
): Promise<
  | { ok: true; angelegt: AngewendeteErhoehung[]; von_hand: ErhoehungVonHand[]; zuruecknehmen: () => Promise<void> }
  | Fehler
> {
  const schritte = [
    ...plan.map((p) => ({ tag: p.gilt_ab, schreiben: p, hand: null })),
    ...vonHand.map((h) => ({ tag: h.gilt_ab, schreiben: null, hand: h })),
  ].sort((a, b) => a.tag.localeCompare(b.tag));

  const angelegt: AngewendeteErhoehung[] = [];
  const vonHandAngelegt: ErhoehungVonHand[] = [];
  const rueckwege: (() => Promise<void>)[] = [];
  const zuruecknehmen = async () => {
    for (const r of [...rueckwege].reverse()) await r();
  };

  for (const s of schritte) {
    if (s.schreiben) {
      const e = await wendeAnpassungenAn(angemeldet, mietverhaeltnisId, [s.schreiben]);
      if (!e.ok) {
        await zuruecknehmen();
        return e;
      }
      angelegt.push(...e.angelegt);
      rueckwege.push(e.zuruecknehmen);
      continue;
    }
    const h = s.hand as GeplanteErhoehung;
    const bisher = await bestandAm(angemeldet, mietverhaeltnisId, h.gilt_ab);
    if ('ok' in bisher) {
      await zuruecknehmen();
      return bisher;
    }
    const eingetragen = await trageAnpassungEin(angemeldet, {
      mietverhaeltnisId,
      belegId: null,
      anlass: h.anlass,
      giltAb: h.gilt_ab,
      schreibenDatum: null,
      neu: h.neu,
      alt: bisher,
      zustimmung: h.zustimmung,
      bisher,
      fruehestens: h.fruehestens,
    });
    if (!eingetragen.ok) {
      await zuruecknehmen();
      return eingetragen;
    }
    const id = eingetragen.mietanpassung_id;
    rueckwege.push(async () => {
      const weg = await angemeldet.client.from('mietanpassung').delete().eq('id', id);
      if (weg.error) console.error(`Erhöhung von Hand zurücknehmen: ${JSON.stringify({ id, fehler: weg.error.message })}`);
    });
    vonHandAngelegt.push({
      mietanpassung_id: id,
      gilt_ab: h.gilt_ab,
      gilt_ab_fruehestens: h.fruehestens.kaltmiete ?? h.fruehestens.vorauszahlung,
      felder: h.felder,
    });
  }
  return { ok: true, angelegt, von_hand: vonHandAngelegt, zuruecknehmen };
}

// --- In der Abrechnung -------------------------------------------------------------

type Zeile = Record<string, unknown>;

/**
 * Die Antwort auf die Frage der Abrechnung. ADR 0236, zweite Festlegung.
 *
 * Der Server rechnet den Zeitraum selbst aus Objekt und Jahr, stellt die
 * Frage noch einmal und haelt die Antwort dagegen. Danach:
 *
 * 1. Die Mietanpassung von Hand zum alten Stichtag rueckt mit. Traegt sie
 *    auch die Kaltmiete, wird sie geteilt: die Kaltmiete bleibt, wo sie ist
 *    -- nach ihr hat niemand gefragt --, und die Vorauszahlung bekommt eine
 *    eigene Anpassung zum neuen Stichtag.
 * 2. Die Stufe davor endet am Tag vor dem neuen Stichtag.
 * 3. Die Stufe selbst bekommt den neuen Stichtag und die neue Spanne.
 *
 * Rueckt der Stichtag nicht (Antwort `frueher`), aendert sich nur die Spanne.
 */
export async function beantworteStichtag(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  eingang: Stichtagsantwort,
): Promise<StichtagBeantwortet | Fehler> {
  const { client } = angemeldet;
  if (!eingang || typeof eingang.stufe_id !== 'string' || eingang.stufe_id === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'stufe_id');
  }
  if (!['ganzer_zeitraum', 'ab', 'frueher'].includes(eingang.antwort)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antwort');
  }

  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const zeitraum = wirtschaftsjahr(objekt.data.wirtschaftsjahr_beginn_monat, objekt.data.wirtschaftsjahr_beginn_tag, jahr);

  const stufe = await client.from('vorauszahlung_zeitraum')
    .select('id, mietverhaeltnis_id, gueltig_ab, gueltig_ab_fruehestens, betriebskosten_cent, heizkosten_cent')
    .eq('id', eingang.stufe_id).maybeSingle();
  if (stufe.error) return fehler('serverfehler', `Vorauszahlung lesen: ${stufe.error.message}`);
  if (!stufe.data) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'vorauszahlung' }, 'stufe_id');
  const mvId = stufe.data.mietverhaeltnis_id;

  // Gehoert das Mietverhaeltnis zu diesem Objekt? Sonst liesse sich ueber die
  // Frage eines Hauses die Vorauszahlung eines anderen verschieben.
  const mv = await client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende').eq('id', mvId).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  const einheit = mv.data
    ? await client.from('einheit').select('objekt_id').eq('id', mv.data.einheit_id).maybeSingle()
    : null;
  if (!mv.data || einheit?.error || einheit?.data?.objekt_id !== objektId) {
    return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'vorauszahlung' }, 'stufe_id');
  }

  const alle = await client.from('vorauszahlung_zeitraum')
    .select('id, gueltig_ab, gueltig_ab_fruehestens, betriebskosten_cent, heizkosten_cent')
    .eq('mietverhaeltnis_id', mvId).order('gueltig_ab').order('id');
  if (alle.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${alle.error.message}`);
  const reihe = (alle.data as Zeile[]).map(alsStufe);

  const frage = stichtagsfrage(alsStufe(stufe.data as Zeile), reihe, mv.data, zeitraum);
  if (!frage) {
    return absage('zustand_unmoeglich', 'frage_erledigt', {});
  }
  const neu = beantworteStichtagsfrage(frage, eingang);
  if ('mangel' in neu) return fehler('rumpf_ungueltig', neu.mangel, eingang.antwort === 'ab' ? 'ab' : 'antwort');

  const alt = stufe.data.gueltig_ab;
  if (neu.gueltig_ab !== alt) {
    const verschoben = await verschiebeStichtag(angemeldet, mvId, alt, neu.gueltig_ab, reihe);
    if (verschoben) return verschoben;
  }
  const gesetzt = await client.from('vorauszahlung_zeitraum')
    .update({ gueltig_ab: neu.gueltig_ab, gueltig_ab_fruehestens: neu.gueltig_ab_fruehestens })
    .eq('id', eingang.stufe_id);
  if (gesetzt.error) return fehler('serverfehler', `Stichtag setzen: ${gesetzt.error.message}`);

  return { ok: true, stufe_id: eingang.stufe_id, gueltig_ab: neu.gueltig_ab, gueltig_ab_fruehestens: neu.gueltig_ab_fruehestens };
}

/**
 * Die Anpassung zum alten Stichtag und das Ende der Stufe davor, fuer einen
 * frueheren Stichtag der Vorauszahlung. Schritte 1 und 2 aus
 * `beantworteStichtag`; die Stufe selbst setzt der Aufrufer.
 */
async function verschiebeStichtag(
  angemeldet: Angemeldet,
  mvId: string,
  alt: string,
  neu: string,
  reihe: readonly Vorauszahlungsstufe[],
): Promise<Fehler | null> {
  const { client, benutzerId } = angemeldet;

  const anpassung = await client.from('mietanpassung')
    .select('id, anlass, kaltmiete_neu_cent, vorauszahlung_betriebskosten_neu_cent, vorauszahlung_heizkosten_neu_cent, '
      + 'vorauszahlung_betriebskosten_alt_cent, vorauszahlung_heizkosten_alt_cent')
    .eq('mietverhaeltnis_id', mvId).eq('gilt_ab', alt).eq('ausgang', 'gilt').is('beleg_id', null)
    .maybeSingle();
  if (anpassung.error) return fehler('serverfehler', `Anpassung lesen: ${anpassung.error.message}`);
  const a = anpassung.data as Zeile | null;

  if (a && a.kaltmiete_neu_cent !== null) {
    const eigene = await client.from('mietanpassung').insert({
      benutzer_id: benutzerId,
      mietverhaeltnis_id: mvId,
      beleg_id: null,
      anlass: 'vorauszahlungsanpassung',
      gilt_ab: neu,
      schreiben_datum: null,
      vorauszahlung_betriebskosten_neu_cent: a.vorauszahlung_betriebskosten_neu_cent as number | null,
      vorauszahlung_heizkosten_neu_cent: a.vorauszahlung_heizkosten_neu_cent as number | null,
      vorauszahlung_betriebskosten_alt_cent: a.vorauszahlung_betriebskosten_alt_cent as number | null,
      vorauszahlung_heizkosten_alt_cent: a.vorauszahlung_heizkosten_alt_cent as number | null,
      zustimmung: 'nicht_noetig',
    });
    if (eigene.error) {
      return eigene.error.code === '23505'
        ? absage('zustand_unmoeglich', 'anpassung_zum_tag_vorhanden', {}, 'ab')
        : fehler('serverfehler', `Anpassung der Vorauszahlung anlegen: ${eigene.error.message}`);
    }
    const geteilt = await client.from('mietanpassung').update({
      vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
      vorauszahlung_betriebskosten_alt_cent: null, vorauszahlung_heizkosten_alt_cent: null,
    }).eq('id', String(a.id));
    if (geteilt.error) return fehler('serverfehler', `Anpassung teilen: ${geteilt.error.message}`);
  } else if (a) {
    const gerueckt = await client.from('mietanpassung').update({ gilt_ab: neu }).eq('id', String(a.id));
    if (gerueckt.error) {
      return gerueckt.error.code === '23505'
        ? absage('zustand_unmoeglich', 'anpassung_zum_tag_vorhanden', {}, 'ab')
        : fehler('serverfehler', `Anpassung verschieben: ${gerueckt.error.message}`);
    }
  }

  // Die Stufe davor endet am Tag vor dem neuen Stichtag -- vorher, sonst
  // ueberschnitten sich die beiden (`vz_keine_ueberlappung`, Migration 0010).
  const vorige = reihe.filter((s) => s.gueltig_ab < alt).sort((x, y) => y.gueltig_ab.localeCompare(x.gueltig_ab))[0];
  if (vorige) {
    const gekuerzt = await client.from('vorauszahlung_zeitraum').update({ gueltig_bis: tagDavor(neu) }).eq('id', vorige.id);
    if (gekuerzt.error) return fehler('serverfehler', `Stufe davor kürzen: ${gekuerzt.error.message}`);
  }
  return null;
}
