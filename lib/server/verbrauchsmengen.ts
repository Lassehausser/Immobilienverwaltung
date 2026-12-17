// Selbst abgelesene Wassermengen je Haus und Jahr. ADR 0289, Issue #671.
//
// Fuer den Schluessel `verbrauch`: der Vermieter liest die Wasserzaehler der
// Wohnungen selbst ab, typisch in einem Haus ohne Messdienst, und traegt ein,
// was jede Wohnung verbraucht hat. Gerechnet wird damit in
// lib/server/abrechnung.ts; hier steht, wie die Mengen hineinkommen.
//
// **Je Haus und Jahr, nicht je Rechnung**: dieselben Mengen gelten fuer
// Wasser und Abwasser, auch wenn beides auf zwei Belegen kommt (Punkt 3).
//
// **Ersetzt statt ergaenzt**, wie `ersetzeVorwegabzug`: der Rumpf traegt den
// vollstaendigen Stand des Jahres, eine leere Liste loescht alle Mengen.

import {
  type Fehler, type MaengelGefunden, type Verbrauchsmengenansicht, type Verbrauchsmengeneingaben,
} from '../vertrag.ts';
import { istTag } from '../betragsherkunft.ts';
import { wirtschaftsjahr } from './abrechnung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { ohneGaragen } from '../garage.ts';

export type { Verbrauchsmengenansicht, Verbrauchsmengeneingaben };

export type Verbrauchsmengenantwort = Verbrauchsmengenansicht | MaengelGefunden | Fehler;

/** Was in eine Spalte `integer` passt. */
const HOECHSTENS = 2_147_483_647;

function istMenge(wert: unknown): wert is number {
  return typeof wert === 'number' && Number.isSafeInteger(wert) && wert >= 0 && wert <= HOECHSTENS;
}

/**
 * Was an den geschickten Mengen fehlt oder nicht zusammenpasst. Rein, alle
 * Maengel auf einmal, wie `abzugsmaengel`.
 *
 * `einheiten` sind die Kennungen der Einheiten dieses Hauses: eine Menge fuer
 * eine fremde oder geloeschte Wohnung verschwaende sonst still, und die
 * uebrigen truegen ihren Anteil mit.
 *
 * Je Wohnung einmal ohne Zeitraum, oder einmal je Nutzungszeitraum; beide
 * Daten oder keines; die Zeitraeume einer Wohnung ueberschneiden sich nicht.
 * Dieselbe Regel haelt die Datenbank (`vm_je_wohnung_und_nutzung_einmal`),
 * hier kommt sie als Satz und vor dem Loeschen.
 */
export function mengenmaengel(eingang: Verbrauchsmengeneingaben, einheiten: readonly string[]): string[] {
  if (!eingang || typeof eingang !== 'object') return ['Es wurde nichts geschickt.'];
  const gefunden: string[] = [];

  const haupt = eingang.hauptzaehler_liter ?? null;
  if (haupt !== null && !istMenge(haupt)) {
    gefunden.push('Die Menge des Hauptzählers ist keine ganze Zahl in Litern ab null.');
  }

  if (!Array.isArray(eingang.mengen)) {
    gefunden.push('Die Mengen haben nicht die erwartete Form, eine Liste.');
    return gefunden;
  }

  const bekannt = new Set(einheiten);
  const jeWohnung = new Map<string, { von: string | null; bis: string | null }[]>();
  eingang.mengen.forEach((m, i) => {
    const nr = `Zeile ${i + 1}`;
    if (typeof m?.einheit_id !== 'string' || !bekannt.has(m.einheit_id)) {
      gefunden.push(`${nr}: die Einheit gehört nicht zu diesem Objekt.`);
      return;
    }
    if (!istMenge(m.menge_liter)) {
      gefunden.push(`${nr}: die Menge ist keine ganze Zahl in Litern ab null.`);
    }
    const von = m.nutzung_von ?? null;
    const bis = m.nutzung_bis ?? null;
    if ((von === null) !== (bis === null)) {
      gefunden.push(`${nr}: ein Nutzungszeitraum braucht Beginn und Ende, oder keines von beiden.`);
      return;
    }
    if (von !== null && bis !== null) {
      if (!istTag(von) || !istTag(bis)) {
        gefunden.push(`${nr}: der Nutzungszeitraum ist kein Zeitraum.`);
        return;
      }
      if (bis < von) {
        gefunden.push(`${nr}: der Nutzungszeitraum ${von} bis ${bis} endet vor seinem Beginn.`);
        return;
      }
    }
    jeWohnung.set(m.einheit_id, [...(jeWohnung.get(m.einheit_id) ?? []), { von, bis }]);
  });

  for (const zeiten of jeWohnung.values()) {
    if (zeiten.length < 2) continue;
    if (zeiten.some((z) => z.von === null)) {
      gefunden.push('Eine Einheit steht zweimal. Mehrmals geht nur je Nutzungszeitraum.');
      continue;
    }
    const sortiert = [...zeiten].sort((a, b) => (a.von! < b.von! ? -1 : 1));
    if (sortiert.some((z, i) => i > 0 && z.von! <= sortiert[i - 1].bis!)) {
      gefunden.push('Zwei Nutzungszeiträume derselben Einheit überschneiden sich.');
    }
  }
  return gefunden;
}

function jahrUngueltig(jahr: number): Fehler | null {
  return Number.isSafeInteger(jahr) && jahr >= 1900 && jahr <= 2200
    ? null
    : absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr');
}

/** Was fuer dieses Haus und Jahr eingetragen ist, mit den Wohnungen dazu. */
export async function liesVerbrauchsmengen(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Verbrauchsmengenansicht | Fehler> {
  const { client } = angemeldet;
  const ungueltig = jahrUngueltig(jahr);
  if (ungueltig) return ungueltig;

  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag')
    .eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const z = wirtschaftsjahr(objekt.data.wirtschaftsjahr_beginn_monat, objekt.data.wirtschaftsjahr_beginn_tag, jahr);

  // Ohne die Garagen: sie haben keinen Verbrauch, der verteilt wird (ADR 0346).
  const alle = await client.from('einheit')
    .select('id, bezeichnung, nutzungsart').eq('objekt_id', objektId).order('bezeichnung').order('id');
  if (alle.error) return fehler('serverfehler', `Einheiten lesen: ${alle.error.message}`);
  const einheiten = { data: ohneGaragen(alle.data) };

  const mvs = await client.from('mietverhaeltnis')
    .select('id, einheit_id, beginn, ende')
    .in('einheit_id', einheiten.data.map((e) => e.id))
    .lte('beginn', z.bis)
    .or(`ende.is.null,ende.gte.${z.von}`)
    .order('beginn').order('id');
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);

  const zeilen = await client.from('verbrauchsmenge')
    .select('einheit_id, nutzung_von, nutzung_bis, menge_liter')
    .eq('objekt_id', objektId).eq('jahr', jahr)
    .order('einheit_id').order('nutzung_von', { nullsFirst: true }).order('id');
  if (zeilen.error) return fehler('serverfehler', `Wassermengen lesen: ${zeilen.error.message}`);

  const haupt = zeilen.data.find((m) => m.einheit_id === null);
  return {
    ok: true,
    objekt_id: objektId,
    jahr,
    zeitraum: z,
    mengen: zeilen.data
      .filter((m) => m.einheit_id !== null)
      .map((m) => ({
        einheit_id: m.einheit_id!,
        menge_liter: Number(m.menge_liter),
        nutzung_von: m.nutzung_von ?? null,
        nutzung_bis: m.nutzung_bis ?? null,
      })),
    hauptzaehler_liter: haupt ? Number(haupt.menge_liter) : null,
    wohnungen: einheiten.data.map((e) => ({
      id: e.id,
      bezeichnung: String(e.bezeichnung ?? ''),
      mietverhaeltnisse: mvs.data
        .filter((m) => m.einheit_id === e.id)
        .map((m) => ({ id: m.id, beginn: m.beginn, ende: m.ende ?? null })),
    })),
  };
}

/**
 * Ersetzt die Mengen eines Jahres durch die geschickten.
 *
 * Ohne Transaktion, wie `ersetzeVorwegabzug`: geloescht wird zuerst, dann
 * geschrieben. Scheitert das Schreiben, steht das Jahr ohne Mengen da, und die
 * Abrechnung haelt mit `verbrauch_ohne_mengen` an. Ein halber Satz Mengen
 * rechnete dagegen still falsch.
 */
export async function ersetzeVerbrauchsmengen(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  eingang: Verbrauchsmengeneingaben,
): Promise<Verbrauchsmengenantwort> {
  const { client, benutzerId } = angemeldet;
  const ungueltig = jahrUngueltig(jahr);
  if (ungueltig) return ungueltig;

  // Das Haus gehoert dem Nutzer? Unter seinen Zugriffsregeln ist ein fremdes
  // Haus von einem nicht vorhandenen nicht zu unterscheiden.
  const objekt = await client.from('objekt').select('id').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  const einheiten = await client.from('einheit').select('id, nutzungsart').eq('objekt_id', objektId);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);

  // Eine Menge fuer eine Garage wird nicht angenommen (ADR 0346).
  const gefunden = mengenmaengel(eingang, ohneGaragen(einheiten.data).map((e) => e.id));
  if (gefunden.length > 0) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden,
    };
  }

  const geloescht = await client.from('verbrauchsmenge').delete()
    .eq('objekt_id', objektId).eq('jahr', jahr);
  if (geloescht.error) return fehler('serverfehler', `Alte Wassermengen entfernen: ${geloescht.error.message}`);

  const haupt = eingang.hauptzaehler_liter ?? null;
  const zeilen = [
    ...eingang.mengen.map((m) => ({
      benutzer_id: benutzerId,
      objekt_id: objektId,
      jahr,
      einheit_id: m.einheit_id,
      nutzung_von: m.nutzung_von ?? null,
      nutzung_bis: m.nutzung_bis ?? null,
      menge_liter: m.menge_liter,
    })),
    ...(haupt === null ? [] : [{
      benutzer_id: benutzerId, objekt_id: objektId, jahr, einheit_id: null,
      nutzung_von: null, nutzung_bis: null, menge_liter: haupt,
    }]),
  ];
  if (zeilen.length > 0) {
    const angelegt = await client.from('verbrauchsmenge').insert(zeilen);
    if (angelegt.error) return fehler('serverfehler', `Wassermengen anlegen: ${angelegt.error.message}`);
  }

  return liesVerbrauchsmengen(angemeldet, objektId, jahr);
}
