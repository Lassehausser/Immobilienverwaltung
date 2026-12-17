// Was eine nachgereichte Seite einem uebernommenen Mietvertrag hinzufuegt.
// ADR 0435, Issue #1379.
//
// Eine Seite, die beim Hochladen fehlte, haengt der Vermieter von Hand an den
// schon uebernommenen Vertrag (`verbindeVonHand`). Gelesen wird dabei nur sie;
// die vereinigte Lesung des Dokuments entsteht neu. Hier wird verglichen:
// was auf einem nachgereichten Blatt steht, gegen das Mietverhaeltnis, das
// die Uebernahme angelegt hat.
//
// Zwei Arten (Punkt 8). Eine **Ergaenzung** fuellt eine Luecke: Kaution oder
// Vorauszahlung, die am Mietverhaeltnis fehlt. Eine **Abweichung** steht nur
// da: am Mietverhaeltnis ein anderer Wert als auf der Seite. Eingetragen wird
// nur, was der Vermieter waehlt, und nur, wo der Wert noch fehlt (Punkt 9).
// Uebernommenes bleibt, wie es ist (Punkt 10).
//
// Seit ADR 0446 auch an einer uebernommenen Rechnung (`rechnungsnachtragZu`).
// Dort traegt nicht der Nachtrag ein, sondern die Maske: die neuen Werte
// stehen mit „pruefen“ darin, und Speichern uebernimmt neu (ADR 0359). Offen
// ist ein Nachtrag in beiden Faellen nur, solange die Seite etwas Neues
// liefert (ADR 0446, Punkt 9 und 15).

import { NACHGEREICHT, NACHGETRAGEN } from '../beleg/zusammenfuegen.ts';
import type { Fundstelle } from '../beleg/bloecke.ts';
import type { GepruefterBeleg } from '../beleg/pruefung.ts';
import { ladeVertragsfelder, type Vertragsfeld } from './vertragsvorschlag.ts';
import { ladeStand as ladeRechnungsstand } from './bestaetigen.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type {
  BestaetigungEingang, Fehler, Nachtrag, NachtragEingetragen, Nachtragsergaenzung, Rechnungsnachtrag,
  RechnungsnachtragErledigt, Rechnungsnachtragsfeld,
} from '../vertrag.ts';

const ERGAENZBAR: readonly Nachtragsergaenzung[] = [
  'kaution_cent', 'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent',
];

/** Was am Mietverhaeltnis steht, soweit der Nachtrag es vergleicht. */
export type Bestand = {
  mietverhaeltnisId: string;
  beginn: string;
  ende: string | null;
  kautionCent: number;
  /** Die erste Kaltmietstufe, die vom Beginn an gilt; null ohne Stufe. */
  kaltmieteCent: number | null;
  /** Die erste Stufe der Vorauszahlungen; null, wenn es keine gibt. */
  vorauszahlung: { id: string; betriebskostenCent: number; heizkostenCent: number } | null;
};

/**
 * Bildet den Nachtrag aus den Feldern des Vertragsvorschlags und dem Bestand.
 * Rein. Es zaehlt nur ein Feld mit Wert, dessen Fundstelle auf einem der
 * `nachgereicht`en Blaetter liegt.
 */
export function bildeNachtrag(
  felder: Readonly<Record<string, Vertragsfeld>>,
  bestand: Bestand,
  nachgereicht: ReadonlySet<string>,
): Pick<Nachtrag, 'ergaenzungen' | 'abweichungen'> {
  const ergaenzungen: Nachtrag['ergaenzungen'] = [];
  const abweichungen: Nachtrag['abweichungen'] = [];
  const vonDerSeite = (name: string): { wert: number | string; fundstelle: Fundstelle } | null => {
    const f = felder[name];
    if (!f || f.fundstelle === null || !nachgereicht.has(f.fundstelle.beleg_id)) return null;
    if (f.wert === null || f.wert === '') return null;
    return { wert: f.wert, fundstelle: f.fundstelle };
  };

  // Betraege: eine Luecke wird zur Ergaenzung, ein anderer Wert zur Abweichung.
  const betrag = (feld: Nachtragsergaenzung, amMietverhaeltnis: number | null, luecke: boolean) => {
    const seite = vonDerSeite(feld);
    if (seite === null || typeof seite.wert !== 'number' || seite.wert <= 0) return;
    if (luecke) ergaenzungen.push({ feld, wert: seite.wert, fundstelle: seite.fundstelle });
    else if (seite.wert !== amMietverhaeltnis) {
      abweichungen.push({ feld, auf_der_seite: seite.wert, am_mietverhaeltnis: amMietverhaeltnis, fundstelle: seite.fundstelle });
    }
  };
  // Die Kaution heisst am Mietverhaeltnis 0, wenn keine angegeben war
  // (`planeNeuesMietverhaeltnis`).
  betrag('kaution_cent', bestand.kautionCent, bestand.kautionCent === 0);
  const vz = bestand.vorauszahlung;
  betrag('vorauszahlung_betriebskosten_cent', vz?.betriebskostenCent ?? null, vz === null || vz.betriebskostenCent === 0);
  betrag('vorauszahlung_heizkosten_cent', vz?.heizkostenCent ?? null, vz === null || vz.heizkostenCent === 0);

  // Nie eine Luecke: beim Uebernehmen Pflicht, oder mehr als eine Luecke.
  const vergleiche = (feld: 'kaltmiete_cent' | 'beginn' | 'ende', amMietverhaeltnis: number | string | null) => {
    const seite = vonDerSeite(feld);
    if (seite === null || seite.wert === amMietverhaeltnis) return;
    abweichungen.push({ feld, auf_der_seite: seite.wert, am_mietverhaeltnis: amMietverhaeltnis, fundstelle: seite.fundstelle });
  };
  vergleiche('kaltmiete_cent', bestand.kaltmieteCent);
  vergleiche('beginn', bestand.beginn);
  vergleiche('ende', bestand.ende);

  return { ergaenzungen, abweichungen };
}

type Stand =
  | { ok: true; kopfId: string; blaetter: string[]; bestand: Bestand }
  | Fehler;

/** Kopf, nachgereichte Blaetter mit offenem Nachtrag und Bestand des Mietverhaeltnisses. */
async function ladeStand(angemeldet: Angemeldet, belegId: string): Promise<Stand> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Dokument nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopfId = String(zeile.data.teil_von ?? zeile.data.id);

  const mv = await client.from('mietverhaeltnis').select('id, beginn, ende, kaution_cent').eq('beleg_id', kopfId)
    .order('beginn', { ascending: true }).limit(1).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis nachschlagen: ${mv.error.message}`);
  if (!mv.data) return absage('zustand_unmoeglich', 'noch_nicht_uebernommen', { gegenstand: 'mietvertrag' });

  const blaetter = await client.from('beleg').select('id').eq('teil_von', kopfId).eq('anschluss_grund', NACHGEREICHT);
  if (blaetter.error) return fehler('serverfehler', `Nachgereichte Seiten: ${blaetter.error.message}`);

  const km = await client.from('kaltmiete_zeitraum').select('betrag_cent').eq('mietverhaeltnis_id', mv.data.id)
    .order('gueltig_ab', { ascending: true }).limit(1);
  if (km.error) return fehler('serverfehler', `Kaltmiete nachschlagen: ${km.error.message}`);
  const vz = await client.from('vorauszahlung_zeitraum').select('id, betriebskosten_cent, heizkosten_cent')
    .eq('mietverhaeltnis_id', mv.data.id).order('gueltig_ab', { ascending: true }).limit(1);
  if (vz.error) return fehler('serverfehler', `Vorauszahlung nachschlagen: ${vz.error.message}`);

  const ersteVz = vz.data?.[0] ?? null;
  return {
    ok: true,
    kopfId,
    blaetter: (blaetter.data ?? []).map((b) => String(b.id)),
    bestand: {
      mietverhaeltnisId: mv.data.id,
      beginn: mv.data.beginn,
      ende: mv.data.ende ?? null,
      kautionCent: Number(mv.data.kaution_cent ?? 0),
      kaltmieteCent: km.data?.[0] ? Number(km.data[0].betrag_cent) : null,
      vorauszahlung: ersteVz === null ? null : {
        id: ersteVz.id,
        betriebskostenCent: Number(ersteVz.betriebskosten_cent),
        heizkostenCent: Number(ersteVz.heizkosten_cent),
      },
    },
  };
}

/** `GET /api/belege/[id]/nachtrag`. ADR 0435, Punkt 8. */
export async function nachtragZu(angemeldet: Angemeldet, belegId: string): Promise<Nachtrag | Fehler> {
  const stand = await ladeStand(angemeldet, belegId);
  if (!stand.ok) return stand;
  const leer: Nachtrag = {
    ok: true, kopf_id: stand.kopfId, mietverhaeltnis_id: stand.bestand.mietverhaeltnisId,
    offen: false, blaetter: [], ergaenzungen: [], abweichungen: [],
  };
  if (stand.blaetter.length === 0) return leer;

  const vorschlag = await ladeVertragsfelder(angemeldet.client, stand.kopfId);
  if (!vorschlag.ok) return vorschlag;
  const gebildet = bildeNachtrag(vorschlag.felder, stand.bestand, new Set(stand.blaetter));
  return {
    ...leer,
    // Nichts Neues, keine Frage (ADR 0446, Punkt 9).
    offen: gebildet.ergaenzungen.length + gebildet.abweichungen.length > 0,
    blaetter: stand.blaetter,
    ...gebildet,
  };
}

/**
 * `POST /api/belege/[id]/nachtrag` mit `{ "uebernehmen": [...] }`. ADR 0435,
 * Punkt 9.
 *
 * Der Nachtrag wird hier neu gebildet; die Werte kommen nie aus dem Rumpf.
 * Eingetragen wird jede gewaehlte Ergaenzung nur, wo der Wert noch fehlt,
 * bedingt geschrieben: steht inzwischen einer da, bleibt er, und das Feld
 * steht unter `geblieben`. Danach ist der Nachtrag erledigt, auch wenn
 * nichts gewaehlt war: die Blaetter tragen `NACHGETRAGEN`.
 */
export async function trageNachtragEin(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: Record<string, unknown>,
): Promise<NachtragEingetragen | Fehler> {
  const gewaehlt = rumpf.uebernehmen;
  if (!Array.isArray(gewaehlt) || gewaehlt.some((f) => !(ERGAENZBAR as readonly unknown[]).includes(f))) {
    return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'uebernehmen');
  }
  const stand = await ladeStand(angemeldet, belegId);
  if (!stand.ok) return stand;
  const { client, benutzerId } = angemeldet;
  const { bestand } = stand;
  const antwort: NachtragEingetragen = { ok: true, mietverhaeltnis_id: bestand.mietverhaeltnisId, eingetragen: [], geblieben: [] };
  if (stand.blaetter.length === 0) {
    antwort.geblieben = [...new Set(gewaehlt as Nachtragsergaenzung[])];
    return antwort;
  }

  const vorschlag = await ladeVertragsfelder(client, stand.kopfId);
  if (!vorschlag.ok) return vorschlag;
  const { ergaenzungen } = bildeNachtrag(vorschlag.felder, bestand, new Set(stand.blaetter));
  const wertZu = new Map(ergaenzungen.map((e) => [e.feld, e.wert]));
  const wahl = new Set(gewaehlt as Nachtragsergaenzung[]);

  // Die Kaution, nur wo sie noch 0 ist.
  if (wahl.has('kaution_cent')) {
    const wert = wertZu.get('kaution_cent');
    const r = wert === undefined ? null : await client.from('mietverhaeltnis').update({ kaution_cent: wert })
      .eq('id', bestand.mietverhaeltnisId).eq('kaution_cent', 0).select('id');
    if (r?.error) return fehler('serverfehler', `Kaution eintragen: ${r.error.message}`);
    (r !== null && (r.data ?? []).length > 0 ? antwort.eingetragen : antwort.geblieben).push('kaution_cent');
  }

  // Die Vorauszahlungen: ohne Stufe eine neue vom Beginn an, sonst in der
  // ersten Stufe, nur wo der Betrag dort noch 0 ist.
  const vzFelder = (['vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent'] as const)
    .filter((f) => wahl.has(f));
  const spalte = { vorauszahlung_betriebskosten_cent: 'betriebskosten_cent', vorauszahlung_heizkosten_cent: 'heizkosten_cent' } as const;
  if (bestand.vorauszahlung === null) {
    const mitWert = vzFelder.filter((f) => wertZu.has(f));
    for (const f of vzFelder) if (!wertZu.has(f)) antwort.geblieben.push(f);
    if (mitWert.length > 0) {
      const neu = await client.from('vorauszahlung_zeitraum').insert({
        benutzer_id: benutzerId,
        mietverhaeltnis_id: bestand.mietverhaeltnisId,
        gueltig_ab: bestand.beginn,
        gueltig_bis: bestand.ende,
        // Nur das Gewaehlte; das andere bleibt 0, wie ohne Angabe.
        betriebskosten_cent: mitWert.includes('vorauszahlung_betriebskosten_cent')
          ? wertZu.get('vorauszahlung_betriebskosten_cent') ?? 0 : 0,
        heizkosten_cent: mitWert.includes('vorauszahlung_heizkosten_cent')
          ? wertZu.get('vorauszahlung_heizkosten_cent') ?? 0 : 0,
        herkunft: 'vertrag',
      }).select('id');
      // Ein anderer Aufruf hat dazwischen eine Stufe angelegt: dann bleibt sie.
      if (neu.error) antwort.geblieben.push(...mitWert);
      else antwort.eingetragen.push(...mitWert);
    }
  } else {
    for (const f of vzFelder) {
      const wert = wertZu.get(f);
      const aenderung = f === 'vorauszahlung_betriebskosten_cent' ? { betriebskosten_cent: wert } : { heizkosten_cent: wert };
      const r = wert === undefined ? null : await client.from('vorauszahlung_zeitraum').update(aenderung)
        .eq('id', bestand.vorauszahlung.id).eq(spalte[f], 0).select('id');
      if (r?.error) return fehler('serverfehler', `Vorauszahlung eintragen: ${r.error.message}`);
      (r !== null && (r.data ?? []).length > 0 ? antwort.eingetragen : antwort.geblieben).push(f);
    }
  }

  // Erledigt (Punkt 9).
  const erledigt = await client.from('beleg').update({ anschluss_grund: NACHGETRAGEN }).in('id', stand.blaetter);
  if (erledigt.error) return fehler('serverfehler', `Nachtrag abschließen: ${erledigt.error.message}`);
  return antwort;
}

// --- An einer uebernommenen Rechnung (ADR 0446) -------------------------------------

/** Was eine nachgereichte Seite der Rechnung sagt: ihre eigene Lesung. */
export type Rechnungsseite = { blatt: string; gelesen: Pick<GepruefterBeleg,
  'lieferant' | 'rechnungsnummer' | 'rechnungsdatum' | 'bruttobetragCent' | 'nettobetragCent' | 'positionen'> };

/** Wie zwei Angaben im Text verglichen werden: ohne Gross und Klein und ohne doppelten Leerraum. */
const gleicherText = (a: string, b: string) => a.trim().replace(/\s+/g, ' ').toLowerCase()
  === b.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Bildet den Rechnungsnachtrag aus dem gespeicherten Stand und den Lesungen
 * der nachgereichten Seiten. Rein. ADR 0446, Punkt 15.
 *
 * - Ein Kopffeld ist neu, wenn die Seite es traegt und es gespeichert fehlt
 *   oder anders lautet. Je Feld zaehlt die erste Seite, die es traegt.
 * - Eine Zeile der Seite ist neu, wenn ihr Betrag unter den gespeicherten
 *   Kostenzeilen nicht mehr frei ist: jede gespeicherte Zeile deckt eine
 *   Zeile der Seite mit demselben Betrag. So ist nach dem Speichern nichts
 *   mehr neu, was der Vermieter uebernommen hat.
 */
export function bildeRechnungsnachtrag(
  gespeichert: Pick<BestaetigungEingang,
    'lieferant' | 'rechnungsnummer' | 'rechnungsdatum' | 'bruttobetrag_cent' | 'nettobetrag_cent' | 'positionen'>,
  seiten: readonly Rechnungsseite[],
): Pick<Rechnungsnachtrag, 'felder' | 'positionen'> {
  const felder: Rechnungsnachtrag['felder'] = [];
  const texte: [Rechnungsnachtragsfeld, 'lieferant' | 'rechnungsnummer' | 'rechnungsdatum'][] = [
    ['lieferant', 'lieferant'], ['rechnungsnummer', 'rechnungsnummer'], ['rechnungsdatum', 'rechnungsdatum'],
  ];
  for (const [feld, schluessel] of texte) {
    const vorher = gespeichert[schluessel] ?? null;
    const von = seiten.find((s) => (s.gelesen[schluessel] ?? '').trim() !== '');
    const wert = von?.gelesen[schluessel] ?? null;
    if (von === undefined || wert === null) continue;
    if (vorher !== null && vorher.trim() !== '' && gleicherText(vorher, wert)) continue;
    felder.push({ feld, auf_der_seite: wert, gespeichert: vorher, blatt: von.blatt });
  }
  const betraege: [Rechnungsnachtragsfeld, 'bruttobetragCent' | 'nettobetragCent', number | null][] = [
    ['bruttobetrag_cent', 'bruttobetragCent', gespeichert.bruttobetrag_cent],
    ['nettobetrag_cent', 'nettobetragCent', gespeichert.nettobetrag_cent ?? null],
  ];
  for (const [feld, schluessel, vorher] of betraege) {
    const von = seiten.find((s) => typeof s.gelesen[schluessel] === 'number');
    const wert = von?.gelesen[schluessel] ?? null;
    if (von === undefined || wert === null || wert === vorher) continue;
    felder.push({ feld, auf_der_seite: wert, gespeichert: vorher, blatt: von.blatt });
  }

  const frei = new Map<number, number>();
  for (const p of gespeichert.positionen) frei.set(p.betrag_cent, (frei.get(p.betrag_cent) ?? 0) + 1);
  const positionen: Rechnungsnachtrag['positionen'] = [];
  for (const s of seiten) {
    for (const p of s.gelesen.positionen) {
      if (p.betragCent === null) continue;
      const da = frei.get(p.betragCent) ?? 0;
      if (da > 0) { frei.set(p.betragCent, da - 1); continue; }
      positionen.push({ bezeichnung: p.bezeichnung, betrag_cent: p.betragCent, von: p.von, bis: p.bis, blatt: s.blatt });
    }
  }
  return { felder, positionen };
}

type Rechnungsstand =
  | { ok: true; kopfId: string; blaetter: string[]; gespeichert: BestaetigungEingang }
  | Fehler;

/** Kopf, nachgereichte Blaetter mit offenem Nachtrag und der gespeicherte Stand der Rechnung. */
async function ladeStandDerRechnung(angemeldet: Angemeldet, belegId: string): Promise<Rechnungsstand> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Dokument nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopfId = String(zeile.data.teil_von ?? zeile.data.id);

  const kopf = await client.from('beleg').select('vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Kopf nachschlagen: ${kopf.error.message}`);
  const k = kopf.data as { vom_nutzer_geprueft: boolean; automatisch_uebernommen_am: string | null } | null;
  if (!k) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (!k.vom_nutzer_geprueft && (k.automatisch_uebernommen_am ?? null) === null) {
    return absage('zustand_unmoeglich', 'noch_nicht_uebernommen', { gegenstand: 'rechnung' });
  }

  const blaetter = await client.from('beleg').select('id').eq('teil_von', kopfId).eq('anschluss_grund', NACHGEREICHT);
  if (blaetter.error) return fehler('serverfehler', `Nachgereichte Seiten: ${blaetter.error.message}`);
  const stand = await ladeRechnungsstand(angemeldet, kopfId);
  if ('ok' in stand) return stand;
  return { ok: true, kopfId, blaetter: (blaetter.data ?? []).map((b) => String(b.id)), gespeichert: stand.eingang };
}

/** `GET /api/belege/[id]/rechnungsnachtrag`. ADR 0446, Punkte 15 und 16. */
export async function rechnungsnachtragZu(angemeldet: Angemeldet, belegId: string): Promise<Rechnungsnachtrag | Fehler> {
  const stand = await ladeStandDerRechnung(angemeldet, belegId);
  if (!stand.ok) return stand;
  const leer: Rechnungsnachtrag = { ok: true, kopf_id: stand.kopfId, offen: false, blaetter: [], felder: [], positionen: [] };
  if (stand.blaetter.length === 0) return leer;

  // Je Blatt die juengste eigene, fehlerfreie Lesung in der Form der Rechnung.
  const lesungen = await angemeldet.client.from('beleg_extraktion').select('beleg_id, herkunft, fehler, vorschlag, erstellt_am')
    .in('beleg_id', stand.blaetter).order('erstellt_am', { ascending: true });
  if (lesungen.error) return fehler('serverfehler', `Lesungen der nachgereichten Seiten: ${lesungen.error.message}`);
  const jeBlatt = new Map<string, GepruefterBeleg>();
  for (const l of (lesungen.data ?? []) as { beleg_id: string; herkunft: string; fehler: string | null; vorschlag: unknown }[]) {
    if (l.herkunft === 'zusammengefuehrt' || l.fehler !== null) continue;
    const v = l.vorschlag as Partial<GepruefterBeleg> | null;
    if (v?.form === 'rechnung' && Array.isArray(v.positionen)) jeBlatt.set(l.beleg_id, v as GepruefterBeleg);
  }
  const seiten = stand.blaetter.flatMap((blatt) => {
    const gelesen = jeBlatt.get(blatt);
    return gelesen === undefined ? [] : [{ blatt, gelesen }];
  });
  const gebildet = bildeRechnungsnachtrag(stand.gespeichert, seiten);
  return {
    ...leer,
    offen: gebildet.felder.length + gebildet.positionen.length > 0,
    blaetter: stand.blaetter,
    ...gebildet,
  };
}

/**
 * `POST /api/belege/[id]/rechnungsnachtrag`: der Vermieter laesst die neuen
 * Werte liegen (ADR 0446, Punkt 16). Die Blaetter tragen danach
 * `NACHGETRAGEN`, und nichts an der Rechnung aendert sich.
 */
export async function erledigeRechnungsnachtrag(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<RechnungsnachtragErledigt | Fehler> {
  const stand = await ladeStandDerRechnung(angemeldet, belegId);
  if (!stand.ok) return stand;
  const erledigt = await erledigeNachgereichte(angemeldet, stand.kopfId);
  if (erledigt !== null) return erledigt;
  return { ok: true, kopf_id: stand.kopfId, blaetter: stand.blaetter };
}

/** Die nachgereichten Blaetter eines Kopfes auf `NACHGETRAGEN`; null, oder der Fehler. */
async function erledigeNachgereichte(angemeldet: Angemeldet, kopfId: string): Promise<Fehler | null> {
  const erledigt = await angemeldet.client.from('beleg').update({ anschluss_grund: NACHGETRAGEN })
    .eq('teil_von', kopfId).eq('anschluss_grund', NACHGEREICHT);
  return erledigt.error ? fehler('serverfehler', `Nachtrag abschließen: ${erledigt.error.message}`) : null;
}

/**
 * Nach dem Nachreichen: liefert die Seite nichts Neues, ist ihr Nachtrag
 * gleich erledigt (ADR 0446, Punkt 9). Sonst bliebe sie `NACHGEREICHT`, und
 * eine spaetere Aenderung am Mietverhaeltnis oder an der Rechnung oeffnete
 * ihn gegen eine Seite, die der Vermieter laengst gesehen hat (Durchsicht vom
 * 2026-10-30, Befund 2). Wahr heisst: ein Nachtrag steht offen.
 */
export async function schliesseNachtragOhneNeues(angemeldet: Angemeldet, kopfId: string): Promise<boolean> {
  const amVertrag = await nachtragZu(angemeldet, kopfId);
  const nachtrag = amVertrag.ok ? amVertrag : await rechnungsnachtragZu(angemeldet, kopfId);
  if (!nachtrag.ok) return false;
  if (nachtrag.offen) return true;
  const erledigt = await erledigeNachgereichte(angemeldet, kopfId);
  if (erledigt !== null) console.error(`Nachtrag ${kopfId}: ${erledigt.meldung}`);
  return false;
}

