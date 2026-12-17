// Eine Personenzahl ab einem Tag nachtragen. ADR 0288, Issue #666. Und seit
// ADR 0323 (#485) still aus einer alten eigenen Abrechnung, unten.
//
// Die Antwort auf das Hindernis `keine_personenzahl`: „Wie viele Personen
// wohnten hier ab dem 01.01.2025?“ Ein eigener Weg und nicht das Speichern des
// ganzen Mietverhaeltnisses: das loescht seine Reihen und legt sie neu an, und
// was die Maske nicht zurueckschickt, waere danach weg (#44, ADR 0142). Hier
// entsteht genau eine Stufe, und keine andere wird angefasst.
//
// „Gilt seit dem 01.01.2025“ ist dieselbe Antwort mit der Zahl der Stufe, die
// nach der Luecke beginnt; das Hindernis nennt sie
// (`folgende_personen_hundertstel`). Gerechnet wird dasselbe, als haette die
// spaetere Stufe frueher begonnen.

import type { Fehler } from '../vertrag.ts';
import { waehleEinheit } from '../eigene-abrechnung-zusammenfassung.ts';
import {
  personenzahlDerAbrechnung, stufeAusAbrechnung, type AbrechnungFuerPersonen, type OhneStufe,
} from '../personen-aus-abrechnung.ts';
import { ersterTagOhnePersonenzahl } from './abrechnung.ts';
import { planeBestaetigung, type Bestaetigungsplan, type GespeicherteStufe } from '../personen-bestaetigung.ts';
import { vermerke } from './protokoll.ts';
import { absage, fehler } from './supabase.ts';
import type { Angemeldet } from './supabase.ts';
import { ohneGaragen } from '../garage.ts';

export type Personenzahleingabe = {
  /** Der erste Tag, fuer den die Zahl gilt, als JJJJ-MM-TT. */
  ab: string;
  /**
   * Das Ende des Zeitraums der Abrechnung, die fragt. Freiwillig; damit gilt
   * die Zahl bis dahin als bestaetigt (ADR 0338). Ohne fragt die Abrechnung
   * sie noch einmal in der Liste.
   */
  bis?: string;
  /** Personen in Hundertsteln, also 200 fuer zwei. */
  personen_hundertstel: number;
};

export type Personenzahlstufe = {
  ok: true;
  mietverhaeltnis_id: string;
  gueltig_ab: string;
  /** Der Tag vor der naechsten Stufe, oder null: gilt bis zum Ende des Mietverhaeltnisses. */
  gueltig_bis: string | null;
  personen_hundertstel: number;
};

/** Was an der Eingabe nicht stimmt. Rein. */
export function personenzahlmaengel(eingabe: unknown): Fehler | null {
  if (!eingabe || typeof eingabe !== 'object') return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  const { ab, personen_hundertstel: p } = eingabe as Record<string, unknown>;
  if (typeof ab !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ab) || Number.isNaN(Date.parse(`${ab}T00:00:00Z`))
    || new Date(`${ab}T00:00:00Z`).toISOString().slice(0, 10) !== ab) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'ab');
  }
  if (typeof p !== 'number' || !Number.isSafeInteger(p) || p < 0) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'personen_hundertstel');
  }
  return null;
}

/**
 * Traegt eine Stufe ab `ab` ein, bis zum Tag vor der naechsten Stufe.
 *
 * Nur in eine Luecke: `ab` muss ein Tag der Mietzeit sein, fuer den keine
 * Personenzahl gilt, gelesen wie beim Rechnen. Faellt er in eine bestehende
 * Stufe, wird nichts geschrieben; eine Zahl zu aendern ist Sache des
 * Mietverhaeltnisses, nicht dieser Antwort.
 */
export async function personenzahlNachtragen(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  eingabe: unknown,
): Promise<Personenzahlstufe | Fehler> {
  const mangel = personenzahlmaengel(eingabe);
  if (mangel) return mangel;
  const { ab, personen_hundertstel } = eingabe as Personenzahleingabe;
  const { client, benutzerId } = angemeldet;

  const mv = await client.from('mietverhaeltnis')
    .select('id, beginn, ende').eq('id', mietverhaeltnisId).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  if (!mv.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis');

  const stufen = await client.from('personenzahl_zeitraum')
    .select('gueltig_ab, gueltig_bis, personen_hundertstel')
    .eq('mietverhaeltnis_id', mietverhaeltnisId)
    .order('gueltig_ab').order('id');
  if (stufen.error) return fehler('serverfehler', `Personenzahl lesen: ${stufen.error.message}`);

  // Ob `ab` in der Mietzeit liegt und keine Angabe hat: dieselbe Lesart wie
  // das Hindernis, auf einen einzigen Tag angewandt.
  const luecke = ersterTagOhnePersonenzahl(stufen.data, mv.data, { von: ab, bis: ab });
  if (luecke === null) {
    return fehler(
      'rumpf_ungueltig',
      ab < mv.data.beginn || (mv.data.ende !== null && ab > mv.data.ende)
        ? 'Dieser Tag liegt nicht in der Mietzeit.'
        : 'Für diesen Tag ist schon eine Personenzahl eingetragen.',
      'ab',
    );
  }

  const naechste = stufen.data.find((s) => s.gueltig_ab > ab);
  const gueltigBis = naechste ? tagDavor(naechste.gueltig_ab) : null;

  // Die Antwort des Vermieters ist eine Bestaetigung (ADR 0338, Punkt 3): bis
  // zum Ende der Stufe, und ohne Ende bis zum Ende des Zeitraums, den die
  // Abrechnung mitschickt (`bis`), sonst fragte sie gleich danach noch einmal.
  // Ohne `bis` bleibt die Stufe unbestaetigt.
  const zeitraumBis = (eingabe as { bis?: unknown }).bis;
  const bestaetigtBis = gueltigBis
    ?? (typeof zeitraumBis === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(zeitraumBis) && zeitraumBis >= ab ? zeitraumBis : null);
  const geschrieben = await client.from('personenzahl_zeitraum').insert({
    benutzer_id: benutzerId,
    mietverhaeltnis_id: mietverhaeltnisId,
    gueltig_ab: ab,
    gueltig_bis: gueltigBis,
    personen_hundertstel,
    bestaetigt_bis: bestaetigtBis,
  });
  if (geschrieben.error) return fehler('serverfehler', `Personenzahl speichern: ${geschrieben.error.message}`);

  return {
    ok: true,
    mietverhaeltnis_id: mietverhaeltnisId,
    gueltig_ab: ab,
    gueltig_bis: gueltigBis,
    personen_hundertstel,
  };
}

function tagDavor(t: string): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// --- Aus der alten Abrechnung, still. ADR 0323, Issue #485 -------------------

export type PersonenzahlAusAbrechnung =
  | { eingetragen: true; mietverhaeltnis_id: string; gueltig_ab: string; gueltig_bis: string | null; personen_hundertstel: number }
  | { eingetragen: false; grund: OhneStufe };

/**
 * Traegt die Personenzahl, die eine eben uebernommene eigene Abrechnung fuer
 * ihre Wohnung nennt, als Stufe ab dem ersten Tag ihres Zeitraums ein, wenn
 * alle Bedingungen aus ADR 0323 gelten (`personenzahlDerAbrechnung`,
 * `stufeAusAbrechnung`). Sonst wird nichts geschrieben.
 *
 * Die Wohnung ist die gewaehlte, sonst die, die das Blatt nennt, nach
 * `waehleEinheit` und nur, wenn sie eindeutig ist.
 *
 * Die Stufe traegt den Beleg der Abrechnung (`aus_beleg_id`, Migration 0105)
 * und steht im Protokoll. Die Stufe, die am ersten Tag galt, endet am Tag
 * davor; keine andere wird angefasst. Erst verkuerzen, dann anlegen: die
 * Datenbank laesst keine zwei Stufen zu, die sich ueberschneiden
 * (`pz_keine_ueberlappung`). Scheitert das Anlegen, bekommt die verkuerzte
 * ihr altes Ende zurueck.
 *
 * Gerufen nach dem Uebernehmen, das dann schon gespeichert ist. Ein Fehler
 * hier kommt als `Fehler` zurueck und darf die Uebernahme nicht kippen; das
 * haelt der Aufrufer (`uebernimmAbrechnung`).
 */
export async function personenzahlAusAbrechnung(
  angemeldet: Angemeldet,
  a: AbrechnungFuerPersonen & {
    /** Der Kopf des Blattes der Abrechnung. */
    belegId: string;
    objektId: string;
    /** Die Wohnung an der Abrechnung, wenn eine gewaehlt ist. */
    einheitId: string | null;
    /** Die Lage, wie das Blatt sie nennt. */
    gelesen: string | null;
  },
): Promise<PersonenzahlAusAbrechnung | Fehler> {
  const zahl = personenzahlDerAbrechnung(a);
  if ('grund' in zahl) return { eingetragen: false, grund: zahl.grund };
  const { client, benutzerId } = angemeldet;

  const einheiten = await client.from('einheit')
    .select('id, bezeichnung, wird_vermietet, etage, nutzungsart').eq('objekt_id', a.objektId);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  // Eine Abrechnung gehoert nie zu einer Garage (ADR 0346).
  const einheit = waehleEinheit(
    (ohneGaragen(einheiten.data) as { id: string; bezeichnung: string | null; wird_vermietet: boolean | null; etage: string | null }[])
      .map((e) => ({ id: e.id, bezeichnung: e.bezeichnung ?? '', wird_vermietet: e.wird_vermietet === true, etage: e.etage ?? null })),
    a.einheitId,
    a.gelesen,
  );
  if (einheit === null) return { eingetragen: false, grund: 'keine_wohnung' };

  const mvs = await client.from('mietverhaeltnis').select('id, beginn, ende').eq('einheit_id', einheit.id);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  // Alle des Hauses, gleich in welchem Zustand; der Zeitraum entscheidet in
  // der reinen Funktion.
  const abrechnungen = await client.from('abrechnung').select('zeitraum_von, zeitraum_bis').eq('objekt_id', a.objektId);
  if (abrechnungen.error) return fehler('serverfehler', `Abrechnungen lesen: ${abrechnungen.error.message}`);
  const ids = mvs.data.map((m) => m.id);
  const stufen = ids.length === 0 ? { data: [], error: null } : await client.from('personenzahl_zeitraum')
    .select('id, mietverhaeltnis_id, gueltig_ab, gueltig_bis, personen_hundertstel, bestaetigt_bis')
    .in('mietverhaeltnis_id', ids);
  if (stufen.error) return fehler('serverfehler', `Personenzahl lesen: ${stufen.error.message}`);

  // Der Zeitraum, den das Blatt belegt: die Nutzung (ADR 0338, Punkt 2).
  const plan = stufeAusAbrechnung({
    von: zahl.von,
    bis: zahl.bis,
    personen_hundertstel: zahl.hundertstel,
    mietverhaeltnisse: mvs.data,
    abrechnungen: abrechnungen.data,
    stufen: stufen.data,
  });
  if ('grund' in plan) return { eingetragen: false, grund: plan.grund };

  // Dieselbe Zahl gilt schon: das Blatt bestaetigt sie fuer seinen Zeitraum.
  if (plan.art === 'bestaetigen') {
    const bestaetigt = await client.from('personenzahl_zeitraum')
      .update({ bestaetigt_bis: plan.bestaetigt_bis }).eq('id', plan.stufe_id);
    if (bestaetigt.error) return fehler('serverfehler', `Personenzahl bestätigen: ${bestaetigt.error.message}`);
    await vermerke(angemeldet, 'mietverhaeltnis.personenzahl_aus_abrechnung', {
      art: 'mietverhaeltnis', id: plan.mietverhaeltnis_id,
    }, { beleg_id: a.belegId, bestaetigt_bis: plan.bestaetigt_bis, bestaetigt_bisher: plan.vorher });
    return { eingetragen: false, grund: 'gilt_schon' };
  }

  if (plan.verkuerzt !== null) {
    const gekuerzt = await client.from('personenzahl_zeitraum')
      .update({ gueltig_bis: plan.verkuerzt.gueltig_bis }).eq('id', plan.verkuerzt.id);
    if (gekuerzt.error) return fehler('serverfehler', `Personenzahl verkürzen: ${gekuerzt.error.message}`);
  }
  const angelegt = await client.from('personenzahl_zeitraum').insert({
    benutzer_id: benutzerId,
    mietverhaeltnis_id: plan.mietverhaeltnis_id,
    ...plan.neu,
    aus_beleg_id: a.belegId,
  });
  if (angelegt.error) {
    if (plan.verkuerzt !== null) {
      const zurueck = await client.from('personenzahl_zeitraum')
        .update({ gueltig_bis: plan.verkuerzt.vorher }).eq('id', plan.verkuerzt.id);
      if (zurueck.error) {
        console.error(`Personenzahl aus Abrechnung: Stufe ${plan.verkuerzt.id} bleibt verkürzt — ${zurueck.error.message}`);
      }
    }
    return fehler('serverfehler', `Personenzahl anlegen: ${angelegt.error.message}`);
  }

  await vermerke(angemeldet, 'mietverhaeltnis.personenzahl_aus_abrechnung', {
    art: 'mietverhaeltnis', id: plan.mietverhaeltnis_id,
  }, {
    beleg_id: a.belegId,
    gueltig_ab: plan.neu.gueltig_ab,
    gueltig_bis: plan.neu.gueltig_bis,
    personen_hundertstel: plan.neu.personen_hundertstel,
    vorige_stufe_bis: plan.verkuerzt?.gueltig_bis ?? null,
  });
  return { eingetragen: true, mietverhaeltnis_id: plan.mietverhaeltnis_id, ...plan.neu };
}

// --- Die Antwort auf `personenzahl_bestaetigen`. ADR 0338, Issue #915 --------

export type Personenbestaetigung = { ok: true; bestaetigt: string[] };

type Bestaetigungsantwort = { mietverhaeltnis_id: string; personen_hundertstel: number; ab: string | null };

const TAG = /^\d{4}-\d{2}-\d{2}$/;
const istTag = (t: unknown): t is string => typeof t === 'string' && TAG.test(t)
  && new Date(`${t}T00:00:00Z`).toISOString().slice(0, 10) === t;

/**
 * Bestaetigt die Personenzahlen eines Objekts fuer einen Zeitraum, oder setzt
 * neue ab einem Tag. Die Antwort auf `personenzahl_bestaetigen`: eine Liste
 * fuer alle Mietverhaeltnisse, „alle stimmen noch“ schickt je Zeile den
 * Vorschlag ohne Tag.
 *
 * Rumpf `{ von, bis, antworten: [{ mietverhaeltnis_id, personen_hundertstel,
 * ab }] }`. Erst wird jede Antwort gegen die gespeicherten Stufen geplant
 * (`planeBestaetigung`); widerspricht eine, wird nichts geschrieben. Dann je
 * Mietverhaeltnis kuerzen, anlegen oder aendern und bestaetigen, in dieser
 * Reihenfolge, damit sich keine zwei Stufen ueberschneiden.
 *
 * Die Saetze an den Vermieter sind neu und vorlaeufig: Wortlaut offen,
 * Meldungsdurchsicht.
 */
export async function bestaetigePersonenzahlen(
  angemeldet: Angemeldet,
  objektId: string,
  eingabe: unknown,
): Promise<Personenbestaetigung | Fehler> {
  if (!eingabe || typeof eingabe !== 'object') return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  const { von, bis, antworten } = eingabe as Record<string, unknown>;
  if (!istTag(von) || !istTag(bis) || von > bis) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'von');
  }
  if (!Array.isArray(antworten) || antworten.length === 0) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antworten');
  }
  const liste: Bestaetigungsantwort[] = [];
  for (const a of antworten as Record<string, unknown>[]) {
    const p = a?.personen_hundertstel;
    if (typeof a?.mietverhaeltnis_id !== 'string' || typeof p !== 'number' || !Number.isSafeInteger(p) || p < 0
      || !(a.ab === null || a.ab === undefined || istTag(a.ab))) {
      return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antworten');
    }
    liste.push({ mietverhaeltnis_id: a.mietverhaeltnis_id, personen_hundertstel: p, ab: (a.ab as string | null | undefined) ?? null });
  }
  const { client } = angemeldet;

  const ids = [...new Set(liste.map((a) => a.mietverhaeltnis_id))];
  // Je Mietverhaeltnis eine Antwort: zwei wuerden gegen denselben Stand
  // geplant, und die zweite stiesse auf die erste.
  if (ids.length !== liste.length) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antworten');
  }
  const [mvs, einheiten] = await Promise.all([
    client.from('mietverhaeltnis').select('id, beginn, ende, einheit_id').in('id', ids),
    client.from('einheit').select('id').eq('objekt_id', objektId),
  ]);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const imObjekt = new Set((einheiten.data as { id: string }[]).map((e) => e.id));
  const mvNach = new Map((mvs.data as { id: string; beginn: string; ende: string | null; einheit_id: string }[])
    .filter((m) => imObjekt.has(m.einheit_id)).map((m) => [m.id, m]));
  if (ids.some((id) => !mvNach.has(id))) {
    return absage('position_nicht_gefunden', 'nicht_in_diesem_objekt', { gegenstand: 'mietverhaeltnis' }, 'antworten');
  }
  const stufen = await client.from('personenzahl_zeitraum')
    .select('id, mietverhaeltnis_id, gueltig_ab, gueltig_bis, personen_hundertstel, bestaetigt_bis')
    .in('mietverhaeltnis_id', ids);
  if (stufen.error) return fehler('serverfehler', `Personenzahl lesen: ${stufen.error.message}`);

  const plaene: { mv: string; plan: Bestaetigungsplan }[] = [];
  for (const a of liste) {
    const mv = mvNach.get(a.mietverhaeltnis_id)!;
    const plan = planeBestaetigung(
      (stufen.data as GespeicherteStufe[]).filter((s) => (s as unknown as { mietverhaeltnis_id: string }).mietverhaeltnis_id === mv.id),
      mv, { von, bis }, a,
    );
    if ('grund' in plan) {
      return fehler(
        'rumpf_ungueltig',
        plan.grund === 'ausserhalb'
          ? 'Der Tag liegt nicht in der Mietzeit dieses Zeitraums.'
          : 'Nach diesem Tag ist im Zeitraum schon eine andere Personenzahl eingetragen.',
        'antworten',
      );
    }
    plaene.push({ mv: mv.id, plan });
  }

  // Je Mietverhaeltnis fuer sich. Scheitert eines mittendrin, stehen die davor
  // geschrieben; eine zweite Antwort plant gegen den neuen Stand und heilt das.
  // Innerhalb eines Mietverhaeltnisses bekommt eine gekuerzte Stufe ihr Ende
  // zurueck, wenn das Anlegen danach scheitert, wie bei der Abrechnung.
  const vorher = new Map((stufen.data as { id: string; gueltig_bis: string | null }[]).map((z) => [z.id, z.gueltig_bis]));
  for (const { mv, plan } of plaene) {
    if (plan.kuerzen) {
      const r = await client.from('personenzahl_zeitraum').update({ gueltig_bis: plan.kuerzen.gueltig_bis }).eq('id', plan.kuerzen.id);
      if (r.error) return fehler('serverfehler', `Personenzahl verkürzen: ${r.error.message}`);
    }
    if (plan.anlegen) {
      const r = await client.from('personenzahl_zeitraum').insert({
        benutzer_id: angemeldet.benutzerId, mietverhaeltnis_id: mv, ...plan.anlegen,
      });
      if (r.error) {
        if (plan.kuerzen) {
          const zurueck = await client.from('personenzahl_zeitraum')
            .update({ gueltig_bis: vorher.get(plan.kuerzen.id) ?? null }).eq('id', plan.kuerzen.id);
          if (zurueck.error) console.error(`Personenzahl bestätigen: Stufe ${plan.kuerzen.id} bleibt verkürzt — ${zurueck.error.message}`);
        }
        return fehler('serverfehler', `Personenzahl anlegen: ${r.error.message}`);
      }
    }
    if (plan.aendern) {
      // Eine geaenderte Zahl stammt nicht mehr aus der Abrechnung (ADR 0323).
      const r = await client.from('personenzahl_zeitraum').update({
        personen_hundertstel: plan.aendern.personen_hundertstel, bestaetigt_bis: plan.aendern.bestaetigt_bis, aus_beleg_id: null,
      }).eq('id', plan.aendern.id);
      if (r.error) return fehler('serverfehler', `Personenzahl ändern: ${r.error.message}`);
    }
    for (const b of plan.bestaetigen) {
      const r = await client.from('personenzahl_zeitraum').update({ bestaetigt_bis: b.bestaetigt_bis }).eq('id', b.id);
      if (r.error) return fehler('serverfehler', `Personenzahl bestätigen: ${r.error.message}`);
    }
    await vermerke(angemeldet, 'mietverhaeltnis.personenzahl_bestaetigt', { art: 'mietverhaeltnis', id: mv }, {
      von, bis,
      neu_ab: plan.anlegen?.gueltig_ab ?? null,
      personen_hundertstel: plan.anlegen?.personen_hundertstel ?? plan.aendern?.personen_hundertstel ?? null,
      bestaetigt: plan.bestaetigen.length,
    });
  }
  return { ok: true, bestaetigt: plaene.map((p) => p.mv) };
}
