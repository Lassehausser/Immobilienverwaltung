// Die Aenderung der Vorauszahlung aus einer eigenen Abrechnung: Vorschlag,
// Bestaetigen und die Liste der offenen. ADR 0325, Issue #865.
//
// Was daraus wird, entscheidet lib/vorauszahlungsaenderung.ts rein; hier wird
// geladen und, auf die Bestaetigung des Vermieters, eingetragen. Eingetragen
// wird ueber dieselbe Stelle wie das Anwenden eines Schreibens, der Vertrag
// und die Anpassung von Hand (`trageAnpassungEin`): eine Anpassung mit dem
// Anlass `vorauszahlungsanpassung` und der Abrechnung als Herkunft, und ihre
// Stufe in der Reihe der Vorauszahlungen.
//
// **Die Abrechnung bleibt unberuehrt.** Ihr Haken, ihr Objekt und ihre Zahlen
// gehoeren zu ihrem eigenen Pruefweg (ADR 0098, ADR 0279). Ein Schreiben wird
// beim Anwenden als geprueft vermerkt; eine Abrechnung hier nicht.
//
// **Nichts ist gespeichert, was nicht schon da ist** (ADR 0325, Punkt 8): ob
// eine Aenderung offen ist, folgt bei jedem Laden aus der Lesung, dem Bestand
// und den Anpassungen. Keine Migration.

import { textmodellAus } from '../beleg/art.ts';
import type { GepruefteEigeneAbrechnung } from '../beleg/pruefung.ts';
import { waehleEinheit, type Einheitszeile } from '../eigene-abrechnung-zusammenfassung.ts';
import { zustimmungsstand } from '../mietanpassung.ts';
import { mietverhaeltnisImZeitraum, type MietverhaeltnisMitMietern } from '../mietername.ts';
import {
  alteBetraege, ausgeloest, eingabemaengel, entscheideAenderung, istOffen, neueBetraege, stichtagspruefung,
} from '../vorauszahlungsaenderung.ts';
import type {
  Fehler, Mietverhaeltnis, Objekt, Vorauszahlungsaenderung, VorauszahlungsaenderungEingabe,
  VorauszahlungsaenderungEingetragen, Vorauszahlungsaenderungen,
} from '../vertrag.ts';
import { bestandAm, trageAnpassungEin } from './mietanpassung.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { ohneGaragen } from '../garage.ts';
import { imArchiv } from '../fremde-abrechnung.ts';

/** Ein Haus aus dem Bestand, so wie die Aenderung es braucht. */
type Haus = {
  einheiten: Einheitszeile[];
  mietverhaeltnisse: MietverhaeltnisMitMietern[];
  jeId: Map<string, Mietverhaeltnis>;
};

function hausAus(o: Objekt): Haus {
  const jeId = new Map<string, Mietverhaeltnis>();
  const mietverhaeltnisse: MietverhaeltnisMitMietern[] = [];
  // Ohne die Garagen: eine Abrechnung und ihre Vorauszahlung gehoeren nie zu
  // einer Garage (ADR 0346).
  const einheiten = ohneGaragen(o.einheiten);
  for (const e of einheiten) {
    for (const mv of e.mietverhaeltnisse) {
      jeId.set(mv.id, mv);
      mietverhaeltnisse.push({
        id: mv.id, einheit_id: e.id, beginn: mv.beginn, ende: mv.ende,
        mieter: mv.mieter?.length ? mv.mieter : (mv.hauptmieter ? [mv.hauptmieter] : []),
      });
    }
  }
  return {
    einheiten: einheiten.map((e) => ({
      id: e.id, bezeichnung: e.bezeichnung ?? '', wird_vermietet: e.wird_vermietet === true, etage: e.etage ?? null,
    })),
    mietverhaeltnisse,
    jeId,
  };
}

/** Was je Abrechnung geladen ist, bevor entschieden wird. */
type Abrechnungsstand = {
  kopfId: string;
  geprueft: GepruefteEigeneAbrechnung;
  /** Die Merkmale `aenderung_ab_stichtag` aller Urteile des Textmodells am Dokument. */
  merkmale: boolean[];
  /** Die gespeicherte Abrechnung, wenn sie uebernommen ist. */
  gespeichert: { objekt_id: string | null; einheit_id: string | null } | null;
  /** Das Objekt am Dokument oder das sicher erkannte; nach dem Gespeicherten. */
  objektId: string | null;
  /** Die Anpassung, die aus dieser Abrechnung schon entstanden ist. */
  eingetragen: string | null;
};

/**
 * Was aus der Aenderung einer Abrechnung wird, gegen den geladenen Bestand.
 * Null, wenn das Blatt keine ausspricht oder das Textmodell sagt, es aendere
 * sich nichts (ADR 0325, Punkt 2).
 */
function aenderungAus(s: Abrechnungsstand, objekte: readonly Objekt[]): Vorauszahlungsaenderung | null {
  const a = s.geprueft.vorauszahlungsaenderung ?? null;
  if (a === null || !ausgeloest(s.merkmale)) return null;

  const objektId = s.gespeichert?.objekt_id ?? s.objektId;
  const objekt = objektId === null ? null : objekte.find((o) => o.id === objektId) ?? null;
  const basis = {
    belegId: s.kopfId, aenderung: a, objektId: objekt?.id ?? null, eingetragen: s.eingetragen, bisher: null,
  };
  if (objekt === null) {
    return entscheideAenderung({
      ...basis, einheitId: null, ziel: null, waehlbar: [],
      ohneZiel: 'Zu dieser Abrechnung steht noch kein Objekt fest.',
    });
  }

  const haus = hausAus(objekt);
  const namen = s.geprueft.mieter ?? [];
  const zeitraum = {
    von: s.geprueft.nutzungVon ?? s.geprueft.von, bis: s.geprueft.nutzungBis ?? s.geprueft.bis,
  };
  const einheitId = s.gespeichert?.einheit_id
    ?? waehleEinheit(haus.einheiten, null, s.geprueft.einheitBezeichnung, {
      namen, mietverhaeltnisse: haus.mietverhaeltnisse, zeitraum,
    })?.id
    ?? null;
  const ziel = einheitId === null ? null : mietverhaeltnisImZeitraum(haus.mietverhaeltnisse, einheitId, zeitraum, namen);
  const ohneZiel = einheitId === null
    ? 'Die Einheit dieser Abrechnung ist nicht sicher erkannt.'
    : 'In der Einheit dieser Abrechnung läuft im Abrechnungszeitraum nicht genau ein Mietverhältnis.';
  const mv = ziel === null ? null : haus.jeId.get(ziel.id) ?? null;
  return entscheideAenderung({
    ...basis,
    einheitId,
    ziel: ziel === null ? null : { id: ziel.id, beginn: ziel.beginn, ende: ziel.ende },
    ohneZiel,
    waehlbar: haus.mietverhaeltnisse.map((m) => m.id),
    bisher: mv !== null && a.giltAb !== null ? bestandAm(mv, a.giltAb) : null,
  });
}

/** Die Kennungen der Blaetter eines Dokuments, der Kopf zuerst. */
async function blaetterVon(angemeldet: Angemeldet, koepfe: readonly string[]): Promise<Map<string, string[]> | Fehler> {
  const jeKopf = new Map(koepfe.map((k) => [k, [k]]));
  if (koepfe.length === 0) return jeKopf;
  const teile = await angemeldet.client.from('beleg').select('id, teil_von').in('teil_von', [...koepfe]);
  if (teile.error) return fehler('serverfehler', `Blaetter nachschlagen: ${teile.error.message}`);
  for (const t of teile.data as { id: string; teil_von: string }[]) jeKopf.get(String(t.teil_von))?.push(String(t.id));
  return jeKopf;
}

/** Je Dokument die Merkmale `aenderung_ab_stichtag` aller Urteile des Textmodells an seinen Lesungen. */
async function merkmaleVon(
  angemeldet: Angemeldet,
  blaetter: Map<string, string[]>,
): Promise<Map<string, boolean[]> | Fehler> {
  const kopfVon = new Map<string, string>();
  for (const [kopf, ids] of blaetter) for (const id of ids) kopfVon.set(id, kopf);
  const ergebnis = new Map<string, boolean[]>([...blaetter.keys()].map((k) => [k, []]));
  if (kopfVon.size === 0) return ergebnis;
  const lesungen = await angemeldet.client.from('beleg_extraktion').select('beleg_id, einordnung').in('beleg_id', [...kopfVon.keys()]);
  if (lesungen.error) return fehler('serverfehler', `Lesungen nachschlagen: ${lesungen.error.message}`);
  for (const l of lesungen.data as { beleg_id: string; einordnung: unknown }[]) {
    const urteil = textmodellAus(l.einordnung);
    const kopf = kopfVon.get(String(l.beleg_id));
    if (urteil !== null && kopf !== undefined && typeof urteil.aenderung_ab_stichtag === 'boolean') {
      ergebnis.get(kopf)!.push(urteil.aenderung_ab_stichtag);
    }
  }
  return ergebnis;
}

/** Je Dokument die Anpassung, die aus ihm schon entstanden ist. */
async function eingetrageneVon(angemeldet: Angemeldet, koepfe: readonly string[]): Promise<Map<string, string> | Fehler> {
  const ergebnis = new Map<string, string>();
  if (koepfe.length === 0) return ergebnis;
  const da = await angemeldet.client.from('mietanpassung').select('id, beleg_id').in('beleg_id', [...koepfe]);
  if (da.error) return fehler('serverfehler', `Anpassungen nachschlagen: ${da.error.message}`);
  for (const z of da.data as { id: string; beleg_id: string | null }[]) {
    if (z.beleg_id !== null) ergebnis.set(String(z.beleg_id), String(z.id));
  }
  return ergebnis;
}

/** Je Dokument die gespeicherte Abrechnung, wenn sie uebernommen ist. */
async function gespeicherteVon(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
): Promise<Map<string, { objekt_id: string | null; einheit_id: string | null }> | Fehler> {
  const ergebnis = new Map<string, { objekt_id: string | null; einheit_id: string | null }>();
  if (koepfe.length === 0) return ergebnis;
  const da = await angemeldet.client.from('eigene_abrechnung').select('beleg_id, objekt_id, einheit_id').in('beleg_id', [...koepfe]);
  if (da.error) return fehler('serverfehler', `Abrechnungen nachschlagen: ${da.error.message}`);
  for (const z of da.data as { beleg_id: string; objekt_id: string | null; einheit_id: string | null }[]) {
    ergebnis.set(String(z.beleg_id), { objekt_id: z.objekt_id ?? null, einheit_id: z.einheit_id ?? null });
  }
  return ergebnis;
}

/**
 * Die Aenderung der Vorauszahlung einer eigenen Abrechnung, fuer ihren
 * Vorschlag (`abrechnungsvorschlag`). Null, wenn keine vorzuschlagen ist.
 * `objektId` ist das Objekt am Dokument oder das sicher erkannte.
 */
export async function vorauszahlungsaenderungZu(
  angemeldet: Angemeldet,
  kopfId: string,
  geprueft: GepruefteEigeneAbrechnung,
  objektId: string | null,
): Promise<Vorauszahlungsaenderung | null | Fehler> {
  if ((geprueft.vorauszahlungsaenderung ?? null) === null) return null;
  const blaetter = await blaetterVon(angemeldet, [kopfId]);
  if (!(blaetter instanceof Map)) return blaetter;
  const [merkmale, eingetragen, gespeichert, baeume] = await Promise.all([
    merkmaleVon(angemeldet, blaetter), eingetrageneVon(angemeldet, [kopfId]), gespeicherteVon(angemeldet, [kopfId]),
    ladeObjektbaeume(angemeldet),
  ]);
  if (!(merkmale instanceof Map)) return merkmale;
  if (!(eingetragen instanceof Map)) return eingetragen;
  if (!(gespeichert instanceof Map)) return gespeichert;
  if (!baeume.ok) return baeume;
  return aenderungAus({
    kopfId, geprueft, merkmale: merkmale.get(kopfId) ?? [], gespeichert: gespeichert.get(kopfId) ?? null,
    objektId, eingetragen: eingetragen.get(kopfId) ?? null,
  }, baeume.objekte);
}

/** Die juengste Lesung je Kopf, wie `juengsteLesung`, fuer viele auf einmal. */
async function juengsteVorschlaege(
  angemeldet: Angemeldet,
  koepfe: readonly string[],
): Promise<Map<string, unknown> | Fehler> {
  const ergebnis = new Map<string, unknown>();
  if (koepfe.length === 0) return ergebnis;
  const lesungen = await angemeldet.client.from('beleg_extraktion')
    .select('beleg_id, vorschlag, erstellt_am').in('beleg_id', [...koepfe]).order('erstellt_am', { ascending: true });
  if (lesungen.error) return fehler('serverfehler', `Lesungen nachschlagen: ${lesungen.error.message}`);
  // Aufsteigend: die juengste setzt sich durch.
  for (const l of lesungen.data as { beleg_id: string; vorschlag: unknown }[]) ergebnis.set(String(l.beleg_id), l.vorschlag ?? null);
  return ergebnis;
}

/**
 * Die offenen Aenderungen aller eigenen Abrechnungen, Vorschlaege und
 * Aufgaben. ADR 0325, Punkt 8: auch eine Abrechnung, die ohne Karte
 * uebernommen ist, verliert ihre Aenderung so nicht.
 */
export async function offeneVorauszahlungsaenderungen(angemeldet: Angemeldet): Promise<Vorauszahlungsaenderungen | Fehler> {
  const koepfe = await angemeldet.client.from('beleg').select('id, objekt_id, teil_von, hinweis_antworten')
    .eq('geltende_art', 'eigene_abrechnung').is('teil_von', null);
  if (koepfe.error) return fehler('serverfehler', `Abrechnungen nachschlagen: ${koepfe.error.message}`);
  // Eine im Archiv gehoert zu keinem Objekt; ihre Aenderung betrifft keinen Mieter (ADR 0391).
  const liste = (koepfe.data as { id: string; objekt_id: string | null; hinweis_antworten?: unknown }[])
    .filter((k) => !imArchiv(k.hinweis_antworten));
  const ids = liste.map((k) => String(k.id));

  const vorschlaege = await juengsteVorschlaege(angemeldet, ids);
  if (!(vorschlaege instanceof Map)) return vorschlaege;
  const mitAenderung = liste.filter((k) => {
    const g = vorschlaege.get(String(k.id)) as GepruefteEigeneAbrechnung | null | undefined;
    return g?.form === 'eigene_abrechnung' && (g.vorauszahlungsaenderung ?? null) !== null;
  });
  if (mitAenderung.length === 0) return { ok: true, offen: [] };
  const mitIds = mitAenderung.map((k) => String(k.id));

  const blaetter = await blaetterVon(angemeldet, mitIds);
  if (!(blaetter instanceof Map)) return blaetter;
  const [merkmale, eingetragen, gespeichert, baeume] = await Promise.all([
    merkmaleVon(angemeldet, blaetter), eingetrageneVon(angemeldet, mitIds), gespeicherteVon(angemeldet, mitIds),
    ladeObjektbaeume(angemeldet),
  ]);
  if (!(merkmale instanceof Map)) return merkmale;
  if (!(eingetragen instanceof Map)) return eingetragen;
  if (!(gespeichert instanceof Map)) return gespeichert;
  if (!baeume.ok) return baeume;

  const offen: Vorauszahlungsaenderung[] = [];
  for (const k of mitAenderung) {
    const id = String(k.id);
    const v = aenderungAus({
      kopfId: id, geprueft: vorschlaege.get(id) as GepruefteEigeneAbrechnung, merkmale: merkmale.get(id) ?? [],
      gespeichert: gespeichert.get(id) ?? null, objektId: k.objekt_id ?? null, eingetragen: eingetragen.get(id) ?? null,
    }, baeume.objekte);
    if (v !== null && istOffen(v)) offen.push(v);
  }
  return { ok: true, offen };
}

/**
 * Der Vermieter bestaetigt die Aenderung: sie wird eine Anpassung mit Stufe.
 * ADR 0325, Punkte 5 bis 7.
 *
 * Der Vorschlag wird hier neu gerechnet, nie aus dem Rumpf genommen: das
 * Mietverhaeltnis muss das vorgeschlagene sein, oder bei einer Aufgabe eines
 * des Hauses der Abrechnung mit `von_hand`. Tag und Betraege darf der
 * Vermieter aendern; was er nicht schickt, gilt wie gelesen.
 */
export async function bestaetigeVorauszahlungsaenderung(
  angemeldet: Angemeldet,
  belegId: string,
  roh: unknown,
): Promise<VorauszahlungsaenderungEingetragen | Fehler> {
  const maengel = eingabemaengel(roh);
  if (maengel.length > 0) return fehler('rumpf_ungueltig', maengel.join(' '));
  const e = roh as VorauszahlungsaenderungEingabe;

  const kopf = await angemeldet.client.from('beleg').select('id, teil_von, objekt_id, geltende_art').eq('id', belegId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Beleg nachschlagen: ${kopf.error.message}`);
  if (!kopf.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopfId = (kopf.data.teil_von as string | null) ?? belegId;
  const k = kopfId === belegId ? kopf.data
    : (await angemeldet.client.from('beleg').select('id, teil_von, objekt_id, geltende_art').eq('id', kopfId).maybeSingle()).data;
  if (!k || k.geltende_art !== 'eigene_abrechnung') {
    return absage('falsche_art', 'vorauszahlungsaenderung_nur_abrechnung', {});
  }

  const lesung = await juengsteVorschlaege(angemeldet, [kopfId]);
  if (!(lesung instanceof Map)) return lesung;
  const geprueft = lesung.get(kopfId) as GepruefteEigeneAbrechnung | null | undefined;
  if (!geprueft || geprueft.form !== 'eigene_abrechnung') {
    return absage('nicht_lesbar', 'noch_nicht_gelesen', {});
  }
  const v = await vorauszahlungsaenderungZu(angemeldet, kopfId, geprueft, (k.objekt_id as string | null) ?? null);
  if (v !== null && 'ok' in v) return v;
  if (v === null) return absage('zustand_unmoeglich', 'keine_vorauszahlungsaenderung', {});
  if (v.stand === 'eingetragen') {
    return absage('bereits_bestaetigt', 'vorauszahlungsaenderung_eingetragen', {});
  }
  // Gilt am Tag schon genau das Neue, entstuende eine Anpassung, die nichts
  // aendert. Wer einen anderen Tag oder Betrag will, traegt ihn von Hand ein.
  if (v.stand === 'schon_erfasst') {
    return absage('zustand_unmoeglich', 'vorauszahlung_gilt_schon', {});
  }

  // Das Ziel: das vorgeschlagene, oder bei einer Aufgabe eines des Hauses,
  // ausdruecklich von Hand (ADR 0325, Punkt 7; wie ADR 0227, Festlegung 14).
  const vonHand = e.von_hand === true;
  if (vonHand ? !(v.stand === 'aufgabe' && v.waehlbar.includes(e.mietverhaeltnis_id))
    : e.mietverhaeltnis_id !== v.mietverhaeltnis_id) {
    return fehler(
      'rumpf_ungueltig',
      vonHand
        ? 'Von Hand wählen lässt sich nur ein Mietverhältnis des Objekts dieser Abrechnung, und nur, wenn keines vorgeschlagen ist.'
        : 'Dieses Mietverhältnis ist nicht das der Abrechnung.',
      'mietverhaeltnis_id',
    );
  }

  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return baeume;
  const mv = baeume.objekte.flatMap((o) => o.einheiten.flatMap((x) => x.mietverhaeltnisse))
    .find((m) => m.id === e.mietverhaeltnis_id) ?? null;
  if (mv === null) return absage('rumpf_ungueltig', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis_id');

  const giltAb = e.gilt_ab ?? v.gilt_ab;
  if (giltAb === null) {
    return absage('rumpf_ungueltig', 'ab_wann_fehlt', {}, 'gilt_ab');
  }
  const mangel = stichtagspruefung(giltAb, { id: mv.id, beginn: mv.beginn, ende: mv.ende });
  if (mangel !== null) return fehler('rumpf_ungueltig', mangel, 'gilt_ab');

  const a = geprueft.vorauszahlungsaenderung!;
  const gelesen = neueBetraege(a);
  const neu = {
    kaltmiete_cent: null,
    vorauszahlung_betriebskosten_cent: e.betriebskosten_neu_cent !== undefined
      ? e.betriebskosten_neu_cent : gelesen.vorauszahlung_betriebskosten_cent,
    vorauszahlung_heizkosten_cent: e.heizkosten_neu_cent !== undefined
      ? e.heizkosten_neu_cent : gelesen.vorauszahlung_heizkosten_cent,
  };
  if (neu.vorauszahlung_betriebskosten_cent === null && neu.vorauszahlung_heizkosten_cent === null) {
    return absage('rumpf_ungueltig', 'neuer_betrag_fehlt', {});
  }

  const eingetragen = await trageAnpassungEin(angemeldet, {
    mietverhaeltnisId: mv.id,
    belegId: kopfId,
    anlass: 'vorauszahlungsanpassung',
    giltAb,
    schreibenDatum: geprueft.erstelltAm,
    neu,
    alt: alteBetraege(a),
    // Eine Anpassung der Vorauszahlung fragt nicht nach der Zustimmung
    // (ADR 0119; § 560 Abs. 4 BGB, ungeprueft).
    zustimmung: zustimmungsstand('vorauszahlungsanpassung'),
    bisher: bestandAm(mv, giltAb),
  });
  if (!eingetragen.ok) {
    // Zwei Bestaetigungen zugleich: die zweite haelt der Index aus Migration
    // 0106 auf. Die Datenbank meldet das wie einen doppelten Stichtag; die
    // Absage sagt, was ist.
    const schon = await eingetrageneVon(angemeldet, [kopfId]);
    if (schon instanceof Map && schon.has(kopfId)) {
      return absage('bereits_bestaetigt', 'vorauszahlungsaenderung_eingetragen', {});
    }
    return eingetragen;
  }
  return { ok: true, beleg_id: kopfId, mietverhaeltnis_id: mv.id, mietanpassung_id: eingetragen.mietanpassung_id, gilt_ab: giltAb };
}

/**
 * Eine klar gelesene neue Vorauszahlung ohne Klick eintragen (ADR 0407,
 * Punkt 3; Lasse, 2026-10-20). Klar heisst: ein Vorschlag am Mietverhaeltnis,
 * mit Tag, mit mindestens einem neuen Betrag und ohne Hinweis -- kein
 * abweichender alter Betrag, kein Verdacht auf einen Jahresbetrag. Eingetragen
 * wird ueber denselben Weg wie beim Klick; alles andere bleibt offen und steht
 * in der Liste.
 *
 * Null, wenn nichts einzutragen ist; sonst das Ergebnis des Eintragens.
 */
export async function trageKlareAenderungEin(
  angemeldet: Angemeldet,
  kopfId: string,
  geprueft: GepruefteEigeneAbrechnung,
  objektId: string | null,
): Promise<VorauszahlungsaenderungEingetragen | Fehler | null> {
  const v = await vorauszahlungsaenderungZu(angemeldet, kopfId, geprueft, objektId);
  if (v === null || 'ok' in v) return v;
  if (!istKlar(v)) return null;
  return bestaetigeVorauszahlungsaenderung(angemeldet, kopfId, { mietverhaeltnis_id: v.mietverhaeltnis_id! });
}

/** Ob eine Aenderung ohne Klick eingetragen wird. Rein. */
export function istKlar(v: Vorauszahlungsaenderung): boolean {
  return v.stand === 'vorschlag'
    && v.mietverhaeltnis_id !== null
    && v.gilt_ab !== null
    && v.hinweise.length === 0
    && (v.neu.betriebskosten_cent !== null || v.neu.heizkosten_cent !== null);
}
