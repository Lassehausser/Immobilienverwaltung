// Die Bewertung eines Objekts vor dem Kauf: lesen, anlegen, aendern,
// entfernen. ADR 0349, Migration 0119.
//
// **Gerechnet wird in lib/finanzen/kaufbewertung.ts, nicht hier.** Diese
// Datei prueft die Eingaben, schreibt sie als ein Dokument und reicht beim
// Lesen das Ergebnis des Rechenmoduls durch. Gespeichert wird kein Ergebnis.

import { bewerteKaufSicher } from '../finanzen/kaufbewertung.ts';
import { BUNDESLAENDER, ergaenzt, type Kaufbewertungseingabe } from '../finanzen/kaufbewertung-vorgaben.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type {
  Kaufbewertung, Kaufbewertungsantwort, Kaufbewertungsrechnung, Kaufbewertungseintrag, Kaufbewertungsliste,
  Kaufbewertungsrumpf, KaufbewertungEntfernt, MaengelGefunden,
} from '../vertrag.ts';
import type { Json } from '../database.types.ts';

// Weitergereicht, damit die Durchreichen unter app/api/ sie bekommen (ADR 0045).
export type { Kaufbewertungsrumpf };

type Zeile = {
  id: string;
  bezeichnung: string;
  eingaben: Json;
  erstellt_am: string;
  geaendert_am: string;
};

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
/** Ein Tag, den es gibt: die Form allein liesse einen 13. Monat durch, und daran bricht die Rechnung ab. */
const IST_TAG = (t: unknown): t is string => {
  if (typeof t !== 'string' || !DATUM.test(t)) return false;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
};
/** Hoechstens 10 % Steigerung im Jahr: mehr ist ein Tippfehler (20 statt 2,0), und ueber fuenfzig Jahre nicht zu rechnen. */
const STEIGERUNG_GRENZE = 1_000;
const STEIGERUNGEN: [keyof Kaufbewertungseingabe, string][] = [
  ['kostensteigerungHundertstel', 'Die Kostensteigerung'],
  ['mietsteigerungHundertstel', 'Die Mietsteigerung'],
  ['wertsteigerungHundertstel', 'Die Wertsteigerung'],
];
/** Mit allen Angaben in Ordnung, aber nicht zu rechnen. */
const NICHT_ZU_RECHNEN = 'Mit diesen Angaben werden die Beträge über die Jahre zu groß, um sie zu rechnen. Kaufpreis und Steigerungen prüfen.';
const GANZ = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n);
/** Hoechstens eine Milliarde Euro: darueber laege kein Kleinvermieter, und das Rechnen bliebe exakt. */
const BETRAG_GRENZE = 100_000_000_000;

// --- Pruefen ----------------------------------------------------------------

const ARTNAMEN = {
  wohnungen: 'Wohneinheiten',
  wgZimmer: 'WG-Zimmer',
  sonstigeFlaechen: 'Gewerbe- und Nutzflächen',
  stellplaetze: 'Stellplätze',
} as const;

const BETRAEGE: [keyof Kaufbewertungseingabe, string][] = [
  ['kaufpreisStellplatzCent', 'Der Kaufpreis je Stellplatz'],
  ['renovierungCent', 'Die Renovierung'],
  ['kuecheCent', 'Die Küche'],
  ['sanitaerCent', 'Die Sanitärausstattung'],
  ['sonstigeAusstattungCent', 'Die sonstige Ausstattung'],
  ['kontofuehrungMonatCent', 'Die Kontoführung'],
  ['hausgeldCent', 'Das Hausgeld'],
  ['hausgeldUmlagefaehigCent', 'Der umlagefähige Teil des Hausgelds'],
  ['hausgeldRuecklageCent', 'Die Rücklage im Hausgeld'],
  ['eigenkapitalCent', 'Das Eigenkapital'],
  ['foerderungCent', 'Die Förderung'],
];

const SAETZE: [keyof Kaufbewertungseingabe, string][] = [
  ['maklerHundertstel', 'Die Maklerprovision'],
  ['notarHundertstel', 'Der Satz für den Notar'],
  ['grundbuchHundertstel', 'Der Satz für das Grundbuch'],
  ['grunderwerbsteuerHundertstel', 'Die Grunderwerbsteuer'],
  ['zinsHundertstel', 'Der Zinssatz'],
  ['tilgungHundertstel', 'Die Tilgung'],
  ['anschlusszinsHundertstel', 'Der Anschlusszins'],
  ['gebaeudeanteilHundertstel', 'Der Gebäudeanteil'],
  ['afaGebaeudeHundertstel', 'Die Abschreibung des Gebäudes'],
  ['afaAusstattungHundertstel', 'Die Abschreibung der Ausstattung'],
  ['grenzsteuersatzHundertstel', 'Der Grenzsteuersatz'],
  ['verkaufskostenHundertstel', 'Die Verkaufskosten'],
];

/** Was am Rumpf fehlt oder nicht passt, als Saetze. Alle auf einmal. */
export function kaufbewertungsmaengel(rumpf: unknown): string[] {
  if (!rumpf || typeof rumpf !== 'object') return ['Erwartet werden eine Anschrift und die Angaben zur Bewertung.'];
  const r = rumpf as Partial<Kaufbewertungsrumpf>;
  const m: string[] = [];
  if (typeof r.bezeichnung !== 'string' || r.bezeichnung.trim() === '') m.push('Die Anschrift fehlt.');
  else if (r.bezeichnung.trim().length > 200) m.push('Die Anschrift ist länger als 200 Zeichen.');

  const e = r.eingaben as Record<string, unknown> | undefined;
  if (!e || typeof e !== 'object' || Array.isArray(e)) return [...m, 'Die Angaben zur Bewertung fehlen.'];

  if (!IST_TAG(e.kaufdatum)) m.push('Das Kaufdatum ist kein Datum.');
  if (e.bundesland !== null && !BUNDESLAENDER.some((b) => b.code === e.bundesland)) {
    m.push('Das Bundesland ist keines der sechzehn Länder.');
  }
  if (!GANZ(e.kaufpreisCent) || e.kaufpreisCent <= 0 || e.kaufpreisCent > BETRAG_GRENZE) {
    m.push('Der Kaufpreis ist ein Betrag über null.');
  }
  for (const [schluessel, name] of BETRAEGE) {
    const w = e[schluessel];
    if (!GANZ(w) || w < 0 || w > BETRAG_GRENZE) m.push(`${name} ist ein Betrag ab null.`);
  }
  for (const [schluessel, name] of STEIGERUNGEN) {
    const w = e[schluessel];
    if (!GANZ(w) || w < 0 || w > STEIGERUNG_GRENZE) m.push(`${name} liegt zwischen 0 und 10 Prozent im Jahr.`);
  }
  for (const [schluessel, name] of SAETZE) {
    const w = e[schluessel];
    if (!GANZ(w) || w < 0 || w > 10_000) m.push(`${name} liegt zwischen 0 und 100 Prozent.`);
  }

  if (e.objektart !== 'wohnung' && e.objektart !== 'objekt') m.push('Die Art des Objekts fehlt: Eigentumswohnung oder ganzes Objekt.');
  if (e.baujahr !== null && (!GANZ(e.baujahr) || e.baujahr < 1500 || e.baujahr > 2100)) m.push('Das Baujahr ist eine Jahreszahl.');
  if (GANZ(e.hausgeldCent) && GANZ(e.hausgeldUmlagefaehigCent) && GANZ(e.hausgeldRuecklageCent)
    && e.hausgeldUmlagefaehigCent + e.hausgeldRuecklageCent > e.hausgeldCent) {
    m.push('Umlagefähiger Teil und Rücklage sind zusammen nicht mehr als das Hausgeld.');
  }
  if (!GANZ(e.haltedauerJahre) || e.haltedauerJahre < 0 || e.haltedauerJahre > 45) {
    m.push('Der Verkauf liegt zwischen 0 und 45 Jahren nach dem Kauf.');
  }
  if (!GANZ(e.zinsbindungJahre) || e.zinsbindungJahre < 0 || e.zinsbindungJahre > 50) {
    m.push('Die Zinsbindung ist eine ganze Zahl von Jahren zwischen 0 und 50.');
  }
  for (const [schluessel, name] of Object.entries(ARTNAMEN)) {
    const a = e[schluessel] as Record<string, unknown> | undefined;
    if (!a || typeof a !== 'object') { m.push(`${name}: die Angaben fehlen.`); continue; }
    if (!GANZ(a.anzahl) || a.anzahl < 0 || a.anzahl > 10_000) m.push(`${name}: die Anzahl ist eine ganze Zahl ab null.`);
    if (!GANZ(a.flaecheZehntel) || a.flaecheZehntel < 0 || a.flaecheZehntel > 10_000_000) m.push(`${name}: die Fläche ist eine Zahl ab null.`);
    for (const feld of ['mieteCent', 'verwaltungCent', 'instandhaltungCent', 'ruecklageCent'] as const) {
      const w = a[feld];
      if (!GANZ(w) || w < 0 || w > 1_000_000_000) m.push(`${name}: jeder Betrag ist ein Betrag ab null.`);
    }
    if (!GANZ(a.mietausfallHundertstel) || a.mietausfallHundertstel < 0 || a.mietausfallHundertstel > 10_000) {
      m.push(`${name}: das Mietausfallwagnis liegt zwischen 0 und 100 Prozent.`);
    }
  }
  return [...new Set(m)];
}

function unvollstaendig(maengel: string[]): MaengelGefunden {
  return {
    ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
    code: 'angaben_unvollstaendig',
    maengel,
  };
}

function nichtGefunden() {
  return absage('kaufbewertung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'kaufbewertung' });
}

/** Nur die bekannten Schluessel, in fester Form. Was der Rumpf sonst traegt, wird nicht gespeichert. */
function bereinigt(e: Kaufbewertungseingabe): Kaufbewertungseingabe {
  const art = (a: Kaufbewertungseingabe['wohnungen']) => ({
    anzahl: a.anzahl, flaecheZehntel: a.flaecheZehntel, mieteCent: a.mieteCent,
    verwaltungCent: a.verwaltungCent, instandhaltungCent: a.instandhaltungCent,
    ruecklageCent: a.ruecklageCent, mietausfallHundertstel: a.mietausfallHundertstel,
  });
  return {
    kaufdatum: e.kaufdatum,
    bundesland: e.bundesland,
    objektart: e.objektart,
    baujahr: e.baujahr,
    hausgeldCent: e.hausgeldCent,
    hausgeldUmlagefaehigCent: e.hausgeldUmlagefaehigCent,
    hausgeldRuecklageCent: e.hausgeldRuecklageCent,
    wohnungen: art(e.wohnungen),
    wgZimmer: art(e.wgZimmer),
    sonstigeFlaechen: art(e.sonstigeFlaechen),
    stellplaetze: art(e.stellplaetze),
    kaufpreisCent: e.kaufpreisCent,
    kaufpreisStellplatzCent: e.kaufpreisStellplatzCent,
    maklerHundertstel: e.maklerHundertstel,
    notarHundertstel: e.notarHundertstel,
    grundbuchHundertstel: e.grundbuchHundertstel,
    grunderwerbsteuerHundertstel: e.grunderwerbsteuerHundertstel,
    renovierungCent: e.renovierungCent,
    kuecheCent: e.kuecheCent,
    sanitaerCent: e.sanitaerCent,
    sonstigeAusstattungCent: e.sonstigeAusstattungCent,
    kontofuehrungMonatCent: e.kontofuehrungMonatCent,
    kostensteigerungHundertstel: e.kostensteigerungHundertstel,
    mietsteigerungHundertstel: e.mietsteigerungHundertstel,
    wertsteigerungHundertstel: e.wertsteigerungHundertstel,
    eigenkapitalCent: e.eigenkapitalCent,
    foerderungCent: e.foerderungCent,
    zinsHundertstel: e.zinsHundertstel,
    tilgungHundertstel: e.tilgungHundertstel,
    zinsbindungJahre: e.zinsbindungJahre,
    anschlusszinsHundertstel: e.anschlusszinsHundertstel,
    gebaeudeanteilHundertstel: e.gebaeudeanteilHundertstel,
    afaGebaeudeHundertstel: e.afaGebaeudeHundertstel,
    afaAusstattungHundertstel: e.afaAusstattungHundertstel,
    grenzsteuersatzHundertstel: e.grenzsteuersatzHundertstel,
    haltedauerJahre: e.haltedauerJahre,
    verkaufskostenHundertstel: e.verkaufskostenHundertstel,
  };
}

// --- Zeile zu Vertragsform ----------------------------------------------------

/**
 * Eine Zeile mit Ergebnis. Fehlende Angaben, etwa eine, die es beim
 * Speichern noch nicht gab, kommen aus der Vorbelegung (`ergaenzt`).
 *
 * Passt auch danach etwas nicht, oder bricht die Rechnung ab, kommt die Zeile
 * trotzdem -- mit ihren Eingaben und ohne Ergebnis. Sonst waeren Liste, Seite
 * und Entfernen gesperrt, und heraus kaeme man nur ueber die Datenbank
 * (Durchsicht von Lasse an #1051). Das deckt auch eine Pruefung, die spaeter
 * strenger wird.
 */
function alsKaufbewertung(z: Zeile): Kaufbewertung {
  const eingaben = ergaenzt(z.eingaben) ?? ergaenzt({})!;
  const passt = kaufbewertungsmaengel({ bezeichnung: z.bezeichnung, eingaben }).length === 0;
  return {
    id: z.id,
    bezeichnung: z.bezeichnung,
    erstellt_am: z.erstellt_am,
    geaendert_am: z.geaendert_am,
    eingaben,
    ergebnis: passt ? bewerteKaufSicher(eingaben) : null,
  };
}

/** Die Maengel des Rumpfs, und wenn keine, ob sich mit ihm rechnen laesst. Vor jedem Schreiben. */
function maengelMitRechnung(rumpf: unknown): string[] {
  const maengel = kaufbewertungsmaengel(rumpf);
  if (maengel.length) return maengel;
  return bewerteKaufSicher((rumpf as Kaufbewertungsrumpf).eingaben) ? [] : [NICHT_ZU_RECHNEN];
}

// --- Zugaenge -----------------------------------------------------------------

export async function listeKaufbewertungen(angemeldet: Angemeldet): Promise<Kaufbewertungsliste> {
  const { data, error } = await angemeldet.client
    .from('kaufbewertung').select('*').order('erstellt_am', { ascending: false });
  if (error) return fehler('serverfehler', `Kaufbewertungen lesen: ${error.message}`);
  const kaufbewertungen: Kaufbewertungseintrag[] = [];
  for (const z of data as Zeile[]) {
    // Nicht still weglassen: eine Zeile ohne Ergebnis steht da, ohne Zahlen,
    // und die Oberflaeche sagt, dass die Angaben zu pruefen sind.
    const k = alsKaufbewertung(z);
    kaufbewertungen.push({
      id: k.id,
      bezeichnung: k.bezeichnung,
      erstellt_am: k.erstellt_am,
      geaendert_am: k.geaendert_am,
      gesamt_cent: k.ergebnis?.investition.gesamtCent ?? null,
      cashflow_nach_steuern_monat_cent: k.ergebnis?.monat.cashflowNachSteuernCent ?? null,
      bruttomietrendite_hundertstel: k.ergebnis?.kennzahlen.bruttomietrenditeHundertstel ?? null,
    });
  }
  return { ok: true, kaufbewertungen };
}

export async function ladeKaufbewertung(angemeldet: Angemeldet, id: string): Promise<Kaufbewertungsantwort> {
  const { data, error } = await angemeldet.client.from('kaufbewertung').select('*').eq('id', id).maybeSingle();
  if (error) return fehler('serverfehler', `Kaufbewertung lesen: ${error.message}`);
  if (!data) return nichtGefunden();
  return { ok: true, kaufbewertung: alsKaufbewertung(data as Zeile) };
}

export async function legeKaufbewertungAn(angemeldet: Angemeldet, rumpf: unknown): Promise<Kaufbewertungsantwort> {
  const maengel = maengelMitRechnung(rumpf);
  if (maengel.length) return unvollstaendig(maengel);
  const r = rumpf as Kaufbewertungsrumpf;
  const { data, error } = await angemeldet.client.from('kaufbewertung').insert({
    benutzer_id: angemeldet.benutzerId,
    bezeichnung: r.bezeichnung.trim(),
    eingaben: bereinigt(r.eingaben) as unknown as Json,
  }).select('*').single();
  if (error) return fehler('serverfehler', `Kaufbewertung anlegen: ${error.message}`);
  return { ok: true, kaufbewertung: alsKaufbewertung(data as Zeile) };
}

export async function aendereKaufbewertung(angemeldet: Angemeldet, id: string, rumpf: unknown): Promise<Kaufbewertungsantwort> {
  const maengel = maengelMitRechnung(rumpf);
  if (maengel.length) return unvollstaendig(maengel);
  const r = rumpf as Kaufbewertungsrumpf;
  const { data, error } = await angemeldet.client.from('kaufbewertung').update({
    bezeichnung: r.bezeichnung.trim(),
    // geaendert_am setzt der Ausloeser aus Migration 0120, nach der Uhr der Datenbank.
    eingaben: bereinigt(r.eingaben) as unknown as Json,
  }).eq('id', id).select('*');
  if (error) return fehler('serverfehler', `Kaufbewertung ändern: ${error.message}`);
  if (!data || data.length === 0) return nichtGefunden();
  return { ok: true, kaufbewertung: alsKaufbewertung(data[0] as Zeile) };
}

export async function entferneKaufbewertung(angemeldet: Angemeldet, id: string): Promise<KaufbewertungEntfernt> {
  const { data, error } = await angemeldet.client.from('kaufbewertung').delete().eq('id', id).select('id');
  if (error) return fehler('serverfehler', `Kaufbewertung entfernen: ${error.message}`);
  if (!data || data.length === 0) return nichtGefunden();
  return { ok: true, id };
}

/**
 * Nur rechnen, nichts speichern: fuer die Vorschau beim Tippen. Der Rumpf
 * traegt nur die Eingaben; eine Anschrift braucht die Vorschau nicht.
 */
export function rechneKaufbewertung(rumpf: unknown): Kaufbewertungsrechnung {
  const eingaben = rumpf && typeof rumpf === 'object' ? (rumpf as { eingaben?: unknown }).eingaben : undefined;
  const maengel = maengelMitRechnung({ bezeichnung: 'Vorschau', eingaben });
  if (maengel.length) return unvollstaendig(maengel);
  return { ok: true, ergebnis: bewerteKaufSicher(bereinigt(eingaben as Kaufbewertungseingabe))! };
}
