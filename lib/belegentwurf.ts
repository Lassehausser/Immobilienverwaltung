// Der Entwurf einer Rechnung: die Form, und nur die Form. ADR 0255.
//
// Ein Entwurf ist per Konstruktion unvollstaendig -- wer ohne den Haken
// „Geprüft“ speichert, hat noch nicht alles eingetragen. Gegen die Maengel aus
// `maengel()` (lib/server/bestaetigen.ts) wird er deshalb **nicht** geprueft;
// das tut erst die Bestaetigung, und nur sie macht Zahlen (ADR 0052).
//
// Gegen die Form schon. Ein Entwurf ist kein Freibrief fuer beliebiges JSON:
// jedes Feld hat seinen Typ, Cent sind ganze Zahlen, ein Datum ist
// JJJJ-MM-TT und ein Tag, den es gibt, und das Ganze ist begrenzt. Was nicht
// bekannt ist, wird abgewiesen und nicht still weggelassen: ein Feld, das
// beim Speichern verschwindet, faellt erst beim Wiederoeffnen auf.
//
// Rein: keine Datenbank, kein Client. Die Speicherstelle steht in
// lib/server/belegentwurf.ts.

import { alsMonat } from './abfluss.ts';
import {
  KLAERUNGSANTWORTEN, UMLAGESCHLUESSEL,
  type Belegentwurf, type Klaerungsantwort, type LohnkostenDesMessdienstesEntwurf, type PositionEntwurf, type Quellen,
  type Umlageschluessel,
} from './vertrag.ts';
import { LOHNZEILE } from './messdienstlohn.ts';

/** Hoechstens so viele Bytes, als JSON in UTF-8. Ein voller Entwurf mit
 *  zwanzig Positionen liegt bei rund 5 KiB. */
export const ENTWURF_HOECHSTENS_BYTES = 64 * 1024;
export const ENTWURF_HOECHSTENS_POSITIONEN = 200;
export const ENTWURF_HOECHSTENS_JE_EINHEIT = 500;

/** Laengen der Textfelder. Die Notiz ist Freitext, der Rest steht auf dem Blatt. */
const LAENGE = {
  lieferant: 300,
  rechnungsnummer: 100,
  notiz: 4000,
  kostenart_code: 100,
  /** Was nach Anzahl gezaehlt wird (ADR 0510), wie die Bedingung in Migration 0161. */
  anteile_bezeichnung: 60,
} as const;

/**
 * Was ein Betrag je Einheit ueber seine Lesung tragen darf (Issue #1177,
 * `Einheitsbetragslesung`). Gespeichert werden nur die Quellen.
 */
const BETRAG_LESUNG = ['bezeichnung', 'quellen', 'fundstelle', 'lesezustand'] as const;
export const ENTWURF_HOECHSTENS_QUELLEN = 50;
const QUELLE = /^einheitsbetrag\.[1-9]\d{0,4}$/;
/** Die Zeile einer Lohnkostenangabe des Messdienstes in der Lesung (ADR 0403). */
const LOHNQUELLE = new RegExp(`^${LOHNZEILE}\\.[1-9]\\d{0,4}$`);
/** Die Felder eines Eintrags der Lohnkosten des Messdienstes (ADR 0403). */
const LOHN_FELDER = [
  'einheit_id', 'einheit_bezeichnung', 'bezeichnung', 'art', 'gesamt_cent', 'lohnkosten_cent', 'anteil_cent',
  'nutzung_von', 'nutzung_bis', 'quellen', 'fundstelle', 'lesezustand',
] as const satisfies readonly (keyof LohnkostenDesMessdienstesEntwurf)[];
const LOHNARTEN: readonly string[] = ['haushaltsnah', 'handwerk'];

const KOPF_FELDER = [
  'objekt_id', 'lieferant', 'rechnungsnummer', 'rechnungsdatum', 'zahlungsdatum',
  'bezahlt_im_monat', 'bezahlt_im_jahr', 'bruttobetrag_cent', 'nettobetrag_cent', 'notiz', 'positionen',
  'lohnkosten_rechnung_cent', 'lohnkosten_messdienst',
] as const satisfies readonly (keyof Belegentwurf)[];

const POSITION_FELDER = [
  'kostenart_code', 'betrag_cent', 'leistungszeitraum_von', 'leistungszeitraum_bis',
  'umlageschluessel', 'einheit_id', 'anteile_je_einheit', 'betraege_je_einheit', 'klaerung_antwort', 'betrag_gelesen_cent',
  'lohnkosten_cent', 'ohne_einheiten', 'anteile_bezeichnung',
] as const satisfies readonly (keyof PositionEntwurf)[];

/**
 * Was Postgres in jsonb nicht ablegt: das Nullzeichen und ein halbes
 * Ersatzzeichenpaar. Ohne diese Pruefung kaeme es als Serverfehler zurueck,
 * ohne Hinweis auf das Feld -- etwa bei Text, der aus einem PDF kopiert ist.
 */
const UNSPEICHERBAR = /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATUM = /^(\d{4})-(\d{2})-(\d{2})$/;

export type Entwurfsform =
  | { ok: true; entwurf: Belegentwurf }
  | { ok: false; maengel: string[] };

function istObjekt(wert: unknown): wert is Record<string, unknown> {
  return wert !== null && typeof wert === 'object' && !Array.isArray(wert);
}

/** Ein Tag, den es gibt. `2025-02-30` hat die Form und ist trotzdem keiner. */
function istTag(wert: string): boolean {
  const t = DATUM.exec(wert);
  if (!t) return false;
  const [j, m, d] = [Number(t[1]), Number(t[2]), Number(t[3])];
  const tag = new Date(Date.UTC(j, m - 1, d));
  return tag.getUTCFullYear() === j && tag.getUTCMonth() === m - 1 && tag.getUTCDate() === d;
}

/** Sammelt die Maengel und formt dabei; ein Feld je Aufruf. */
class Former {
  readonly maengel: string[] = [];

  unbekannte(wert: Record<string, unknown>, bekannt: readonly string[], wo: string): void {
    const fremd = Object.keys(wert).filter((k) => !bekannt.includes(k));
    if (fremd.length) this.maengel.push(`${wo}: unbekannte Angabe ${fremd.join(', ')}.`);
  }

  text(wert: unknown, wo: string, hoechstens: number): string | null {
    if (wert === undefined || wert === null) return null;
    if (typeof wert !== 'string') {
      this.maengel.push(`${wo} ist kein Text.`);
      return null;
    }
    if (wert.length > hoechstens) this.maengel.push(`${wo} ist länger als ${hoechstens} Zeichen.`);
    if (UNSPEICHERBAR.test(wert)) {
      this.maengel.push(`${wo} enthält ein Zeichen, das nicht gespeichert werden kann.`);
    }
    return wert;
  }

  /** Eine Wahl: leer heisst nicht gewaehlt. */
  wahl(wert: unknown, wo: string, hoechstens: number): string | null {
    const t = this.text(wert, wo, hoechstens);
    return t === null || t.trim() === '' ? null : t;
  }

  kennung(wert: unknown, wo: string): string | null {
    const t = this.wahl(wert, wo, 64);
    if (t !== null && !KENNUNG.test(t)) {
      this.maengel.push(`${wo} ist keine Kennung.`);
      return null;
    }
    return t;
  }

  datum(wert: unknown, wo: string): string | null {
    const t = this.wahl(wert, wo, 10);
    if (t !== null && !istTag(t)) {
      this.maengel.push(`${wo} ist kein Datum in der Form JJJJ-MM-TT.`);
      return null;
    }
    return t;
  }

  /** Ein Monat JJJJ-MM (ADR 0355). Die Spanne prueft erst die Bestaetigung. */
  monat(wert: unknown, wo: string): string | null {
    if (wert === undefined || wert === null) return null;
    const m = alsMonat(wert);
    if (m === null) this.maengel.push(`${wo} ist kein Monat in der Form JJJJ-MM.`);
    return m;
  }

  /** Cent als ganze Zahl (Regel 1). Auch negativ: eine Gutschrift. */
  cent(wert: unknown, wo: string): number | null {
    if (wert === undefined || wert === null) return null;
    if (typeof wert !== 'number' || !Number.isSafeInteger(wert)) {
      this.maengel.push(`${wo} ist keine ganze Zahl in Cent.`);
      return null;
    }
    return wert;
  }

  /** Ein Jahr als ganze Zahl. Die Spanne prueft erst die Bestaetigung (ADR 0253). */
  jahr(wert: unknown, wo: string): number | null {
    if (wert === undefined || wert === null) return null;
    if (typeof wert !== 'number' || !Number.isSafeInteger(wert)) {
      this.maengel.push(`${wo} ist kein Jahr als ganze Zahl.`);
      return null;
    }
    return wert;
  }

  schluessel(wert: unknown, wo: string): Umlageschluessel | null {
    const t = this.wahl(wert, wo, 40);
    if (t === null) return null;
    if (!(UMLAGESCHLUESSEL as readonly string[]).includes(t)) {
      this.maengel.push(`${wo}: „${t}“ ist kein bekannter Verteilerschlüssel.`);
      return null;
    }
    return t as Umlageschluessel;
  }

  /** Die Antwort auf die Rueckfrage (ADR 0317). Leer heisst nicht beantwortet. */
  antwort(wert: unknown, wo: string): Klaerungsantwort | null {
    const t = this.wahl(wert, wo, 40);
    if (t === null) return null;
    if (!(KLAERUNGSANTWORTEN as readonly string[]).includes(t)) {
      this.maengel.push(`${wo}: „${t}“ ist keine Antwort auf die Rückfrage.`);
      return null;
    }
    return t as Klaerungsantwort;
  }

  jeEinheit(wert: unknown, wo: string): PositionEntwurf['betraege_je_einheit'] {
    if (wert === undefined || wert === null) return [];
    if (!Array.isArray(wert)) {
      this.maengel.push(`${wo}: die Beträge je Einheit sind keine Liste aus Einheit und Betrag.`);
      return [];
    }
    if (wert.length > ENTWURF_HOECHSTENS_JE_EINHEIT) {
      this.maengel.push(`${wo}: mehr als ${ENTWURF_HOECHSTENS_JE_EINHEIT} Beträge je Einheit.`);
      return [];
    }
    const raus: PositionEntwurf['betraege_je_einheit'] = [];
    wert.forEach((e, i) => {
      const hier = `${wo}, Betrag je Einheit ${i + 1}`;
      if (!istObjekt(e)) {
        this.maengel.push(`${hier} ist keine Angabe aus Einheit und Betrag.`);
        return;
      }
      this.unbekannte(e, ['einheit_id', 'betrag_cent', 'nutzung_von', 'nutzung_bis', ...BETRAG_LESUNG], hier);
      const einheit = this.kennung(e.einheit_id, `${hier}: einheit_id`);
      if (einheit === null) {
        // Ohne Einheit ist der Betrag niemandem zuzuordnen; die Zeile hat
        // dann keinen Sinn, auch nicht als Entwurf.
        if (e.einheit_id === undefined || e.einheit_id === null || e.einheit_id === '') {
          this.maengel.push(`${hier}: die Einheit fehlt.`);
        }
        return;
      }
      const betrag = { einheit_id: einheit, betrag_cent: this.cent(e.betrag_cent, `${hier}: betrag_cent`) };
      // Der Nutzungszeitraum (ADR 0291) nur, wenn er da ist: ein Entwurf ohne
      // ihn sieht aus wie bisher.
      const von = this.datum(e.nutzung_von, `${hier}: nutzung_von`);
      const bis = this.datum(e.nutzung_bis, `${hier}: nutzung_bis`);
      // Die Bezeichnung der Zeile (ADR 0340, Punkt 2), die die Rechnungsmaske
      // an einem Betrag des Messdienstes mitschickt. Bis zum 2026-10-16 fehlte
      // sie hier, und der Entwurf wurde als unbekannte Angabe abgewiesen.
      const bezeichnung = typeof e.bezeichnung === 'string' && e.bezeichnung.trim() !== '' ? e.bezeichnung.trim().slice(0, 200) : null;
      if (e.bezeichnung !== undefined && e.bezeichnung !== null && typeof e.bezeichnung !== 'string') {
        this.maengel.push(`${hier}: die Bezeichnung ist kein Text.`);
      }
      // Die Quellen in der Lesung (Issue #1177) nur, wenn sie mitkommen: ein
      // Entwurf ohne sie sieht aus wie bisher. Ausschnitt und Lesezustand
      // werden angenommen und nicht gespeichert; das Lesen des Entwurfs bildet
      // sie aus den Quellen neu.
      const quellen = this.quellen(e.quellen, `${hier}: quellen`);
      const mitZeit = von !== null || bis !== null ? { ...betrag, nutzung_von: von, nutzung_bis: bis } : betrag;
      const mitBezeichnung = bezeichnung !== null ? { ...mitZeit, bezeichnung } : mitZeit;
      raus.push(quellen !== null ? { ...mitBezeichnung, quellen } : mitBezeichnung);
    });
    return raus;
  }

  /**
   * Die Quellen eines Betrags je Einheit (Issue #1177): die Kennung der
   * Lesung und ihre Zeilen, Schluessel `einheitsbetrag.<n>`, jede hoechstens
   * einmal. Fehlen sie, null.
   */
  quellen(wert: unknown, wo: string, muster: RegExp = QUELLE): Quellen | null {
    if (wert === undefined || wert === null) return null;
    if (!istObjekt(wert)) {
      this.maengel.push(`${wo}: keine Angabe aus Lesung und Zeilen.`);
      return null;
    }
    this.unbekannte(wert, ['lesung', 'zeilen'], wo);
    const lesung = this.kennung(wert.lesung, `${wo}: lesung`);
    if (lesung === null && (wert.lesung === undefined || wert.lesung === null || wert.lesung === '')) {
      this.maengel.push(`${wo}: die Lesung fehlt.`);
    }
    const zeilen = wert.zeilen;
    if (!Array.isArray(zeilen) || zeilen.length > ENTWURF_HOECHSTENS_QUELLEN
      || !zeilen.every((q) => typeof q === 'string' && muster.test(q))) {
      this.maengel.push(`${wo}: keine Liste aus höchstens ${ENTWURF_HOECHSTENS_QUELLEN} Zeilen der Lesung.`);
      return null;
    }
    if (new Set(zeilen).size !== zeilen.length) {
      this.maengel.push(`${wo}: eine Zeile der Lesung steht zweimal da.`);
      return null;
    }
    return lesung === null ? null : { lesung, zeilen: [...zeilen] as string[] };
  }

  /** Die herausgenommenen Einheiten (ADR 0510): eine Liste von Kennungen. */
  ausnahmen(wert: unknown, wo: string): string[] {
    if (wert === undefined || wert === null) return [];
    if (!Array.isArray(wert)) {
      this.maengel.push(`${wo}: die herausgenommenen Einheiten sind keine Liste.`);
      return [];
    }
    if (wert.length > ENTWURF_HOECHSTENS_JE_EINHEIT) {
      this.maengel.push(`${wo}: mehr als ${ENTWURF_HOECHSTENS_JE_EINHEIT} herausgenommene Einheiten.`);
      return [];
    }
    const raus: string[] = [];
    wert.forEach((e, i) => {
      const id = this.kennung(e, `${wo}, herausgenommene Einheit ${i + 1}`);
      if (id !== null && !raus.includes(id)) raus.push(id);
    });
    return raus;
  }

  /** Die Anteile einer Direktzuordnung (ADR 0357): Einheit und ganze Zahl ab 0, im Entwurf auch leer. */
  anteile(wert: unknown, wo: string): NonNullable<PositionEntwurf['anteile_je_einheit']> {
    if (wert === undefined || wert === null) return [];
    if (!Array.isArray(wert)) {
      this.maengel.push(`${wo}: die Anteile je Einheit sind keine Liste aus Einheit und Anteil.`);
      return [];
    }
    if (wert.length > ENTWURF_HOECHSTENS_JE_EINHEIT) {
      this.maengel.push(`${wo}: mehr als ${ENTWURF_HOECHSTENS_JE_EINHEIT} Anteile je Einheit.`);
      return [];
    }
    const raus: NonNullable<PositionEntwurf['anteile_je_einheit']> = [];
    wert.forEach((e, i) => {
      const hier = `${wo}, Anteil ${i + 1}`;
      if (!istObjekt(e)) {
        this.maengel.push(`${hier} ist keine Angabe aus Einheit und Anteil.`);
        return;
      }
      this.unbekannte(e, ['einheit_id', 'anteil'], hier);
      const einheit = this.kennung(e.einheit_id, `${hier}: einheit_id`);
      if (einheit === null) {
        if (e.einheit_id === undefined || e.einheit_id === null || e.einheit_id === '') {
          this.maengel.push(`${hier}: die Einheit fehlt.`);
        }
        return;
      }
      const anteil = e.anteil === undefined || e.anteil === null ? null : e.anteil;
      if (anteil !== null && (typeof anteil !== 'number' || !Number.isSafeInteger(anteil) || anteil < 0)) {
        this.maengel.push(`${hier}: der Anteil ist keine ganze Zahl ab 0.`);
        return;
      }
      raus.push({ einheit_id: einheit, anteil: anteil as number | null });
    });
    return raus;
  }

  /**
   * Die Lohnkosten nach § 35a, die der Messdienst je Wohnung druckt (ADR
   * 0403). Im Entwurf darf jedes Feld leer sein, auch die Einheit: eine, die
   * die Vorbelegung nicht sicher findet, waehlt der Vermieter. Ausschnitt und
   * Lesezustand werden angenommen und nicht gespeichert, wie an den Betraegen
   * je Einheit.
   */
  lohnkosten(wert: unknown): LohnkostenDesMessdienstesEntwurf[] {
    const wo = 'lohnkosten_messdienst';
    if (wert === null) return [];
    if (!Array.isArray(wert)) {
      this.maengel.push(`${wo} ist keine Liste.`);
      return [];
    }
    if (wert.length > ENTWURF_HOECHSTENS_JE_EINHEIT) {
      this.maengel.push(`${wo}: mehr als ${ENTWURF_HOECHSTENS_JE_EINHEIT} Einträge.`);
      return [];
    }
    const raus: LohnkostenDesMessdienstesEntwurf[] = [];
    wert.forEach((e, i) => {
      const hier = `${wo}, Eintrag ${i + 1}`;
      if (!istObjekt(e)) {
        this.maengel.push(`${hier} ist keine Angabe aus Feldern.`);
        return;
      }
      this.unbekannte(e, LOHN_FELDER, hier);
      const art = this.wahl(e.art, `${hier}: art`, 40);
      if (art !== null && !LOHNARTEN.includes(art)) this.maengel.push(`${hier}: „${art}“ ist keine Art der Lohnkosten.`);
      const von = this.datum(e.nutzung_von, `${hier}: nutzung_von`);
      const bis = this.datum(e.nutzung_bis, `${hier}: nutzung_bis`);
      const blatt = this.text(e.einheit_bezeichnung, `${hier}: einheit_bezeichnung`, 200);
      const quellen = this.quellen(e.quellen, `${hier}: quellen`, LOHNQUELLE);
      raus.push({
        einheit_id: this.kennung(e.einheit_id, `${hier}: einheit_id`),
        ...(blatt !== null ? { einheit_bezeichnung: blatt } : {}),
        bezeichnung: this.wahl(e.bezeichnung, `${hier}: bezeichnung`, 200),
        art: art !== null && LOHNARTEN.includes(art) ? (art as 'haushaltsnah' | 'handwerk') : null,
        gesamt_cent: this.cent(e.gesamt_cent, `${hier}: gesamt_cent`),
        lohnkosten_cent: this.cent(e.lohnkosten_cent, `${hier}: lohnkosten_cent`),
        anteil_cent: this.cent(e.anteil_cent, `${hier}: anteil_cent`),
        ...(von !== null || bis !== null ? { nutzung_von: von, nutzung_bis: bis } : {}),
        ...(quellen !== null ? { quellen } : {}),
      });
    });
    return raus;
  }

  position(wert: unknown, nr: number): PositionEntwurf | null {
    const wo = `Position ${nr}`;
    if (!istObjekt(wert)) {
      this.maengel.push(`${wo} ist keine Angabe aus Feldern.`);
      return null;
    }
    this.unbekannte(wert, POSITION_FELDER, wo);
    return {
      kostenart_code: this.wahl(wert.kostenart_code, `${wo}: kostenart_code`, LAENGE.kostenart_code),
      betrag_cent: this.cent(wert.betrag_cent, `${wo}: betrag_cent`),
      leistungszeitraum_von: this.datum(wert.leistungszeitraum_von, `${wo}: leistungszeitraum_von`),
      leistungszeitraum_bis: this.datum(wert.leistungszeitraum_bis, `${wo}: leistungszeitraum_bis`),
      umlageschluessel: this.schluessel(wert.umlageschluessel, `${wo}: umlageschluessel`),
      einheit_id: this.kennung(wert.einheit_id, `${wo}: einheit_id`),
      // Nur wenn sie mitkommen (ADR 0357): ein Entwurf ohne Anteile bleibt,
      // wie er war.
      ...(Array.isArray(wert.anteile_je_einheit) && wert.anteile_je_einheit.length > 0
        || (wert.anteile_je_einheit !== undefined && wert.anteile_je_einheit !== null && !Array.isArray(wert.anteile_je_einheit))
        ? { anteile_je_einheit: this.anteile(wert.anteile_je_einheit, wo) }
        : {}),
      // Nur wenn sie mitkommen (ADR 0510), wie die Anteile.
      ...(wert.ohne_einheiten !== undefined && wert.ohne_einheiten !== null
        && !(Array.isArray(wert.ohne_einheiten) && wert.ohne_einheiten.length === 0)
        ? { ohne_einheiten: this.ausnahmen(wert.ohne_einheiten, wo) }
        : {}),
      ...(wert.anteile_bezeichnung !== undefined && wert.anteile_bezeichnung !== null && wert.anteile_bezeichnung !== ''
        ? { anteile_bezeichnung: this.text(wert.anteile_bezeichnung, `${wo}: anteile_bezeichnung`, LAENGE.anteile_bezeichnung) }
        : {}),
      betraege_je_einheit: this.jeEinheit(wert.betraege_je_einheit, wo),
      // Fehlt das Feld, etwa in einem Entwurf von vor ADR 0317, kommt null
      // zurueck; der Entwurf bleibt lesbar.
      klaerung_antwort: this.antwort(wert.klaerung_antwort, `${wo}: klaerung_antwort`),
      // Nur wenn er mitkommt (ADR 0358): ein Entwurf ohne Umrechnung bleibt,
      // wie er war.
      ...(wert.betrag_gelesen_cent !== undefined && wert.betrag_gelesen_cent !== null
        ? { betrag_gelesen_cent: this.cent(wert.betrag_gelesen_cent, `${wo}: betrag_gelesen_cent`) }
        : {}),
      // Die Lohnkosten (ADR 0379), wie sie kommen: null heisst keine, ein
      // fehlendes Feld bleibt weg. Bis zum 2026-10-16 fehlte das Feld hier,
      // und jeder Entwurf der Rechnungsmaske, die es immer mitschickt, wurde
      // als unbekannte Angabe abgewiesen.
      ...(wert.lohnkosten_cent !== undefined
        ? { lohnkosten_cent: this.cent(wert.lohnkosten_cent, `${wo}: lohnkosten_cent`) }
        : {}),
    };
  }
}

/**
 * Prueft die Form eines Entwurfs und bringt ihn in die Form, in der er
 * gespeichert wird: jedes Feld da, Leeres als `null`.
 *
 * Was vollstaendig hingeht, kommt gleich zurueck. Ein fehlendes Feld kommt
 * als `null` zurueck, eine leere Wahl ebenso. Alle Maengel auf einmal, nicht
 * der erste.
 */
export function formeEntwurf(roh: unknown): Entwurfsform {
  const f = new Former();
  if (!istObjekt(roh)) return { ok: false, maengel: ['Der Entwurf ist keine Angabe aus Feldern.'] };

  f.unbekannte(roh, KOPF_FELDER, 'Entwurf');

  let positionen: PositionEntwurf[] = [];
  if (roh.positionen !== undefined && roh.positionen !== null) {
    if (!Array.isArray(roh.positionen)) {
      f.maengel.push('positionen ist keine Liste.');
    } else if (roh.positionen.length > ENTWURF_HOECHSTENS_POSITIONEN) {
      f.maengel.push(`Der Entwurf hat mehr als ${ENTWURF_HOECHSTENS_POSITIONEN} Positionen.`);
    } else {
      positionen = roh.positionen
        .map((p, i) => f.position(p, i + 1))
        .filter((p): p is PositionEntwurf => p !== null);
    }
  }

  const entwurf: Belegentwurf = {
    objekt_id: f.kennung(roh.objekt_id, 'objekt_id'),
    lieferant: f.text(roh.lieferant, 'lieferant', LAENGE.lieferant),
    rechnungsnummer: f.text(roh.rechnungsnummer, 'rechnungsnummer', LAENGE.rechnungsnummer),
    rechnungsdatum: f.datum(roh.rechnungsdatum, 'rechnungsdatum'),
    zahlungsdatum: f.datum(roh.zahlungsdatum, 'zahlungsdatum'),
    // Nur, wenn er im Entwurf steht: ein Entwurf von vor ADR 0355 bleibt, wie er ist.
    ...(roh.bezahlt_im_monat !== undefined ? { bezahlt_im_monat: f.monat(roh.bezahlt_im_monat, 'bezahlt_im_monat') } : {}),
    bezahlt_im_jahr: f.jahr(roh.bezahlt_im_jahr, 'bezahlt_im_jahr'),
    bruttobetrag_cent: f.cent(roh.bruttobetrag_cent, 'bruttobetrag_cent'),
    nettobetrag_cent: f.cent(roh.nettobetrag_cent, 'nettobetrag_cent'),
    notiz: f.text(roh.notiz, 'notiz', LAENGE.notiz),
    // Nur, wenn es im Entwurf steht (#1193): ein Entwurf von vorher bleibt, wie er ist.
    ...(roh.lohnkosten_rechnung_cent !== undefined
      ? { lohnkosten_rechnung_cent: f.cent(roh.lohnkosten_rechnung_cent, 'lohnkosten_rechnung_cent') }
      : {}),
    // Nur, wenn es im Entwurf steht (ADR 0403): sonst bleibt er, wie er ist.
    ...(roh.lohnkosten_messdienst !== undefined ? { lohnkosten_messdienst: f.lohnkosten(roh.lohnkosten_messdienst) } : {}),
    positionen,
  };

  if (f.maengel.length) return { ok: false, maengel: f.maengel };

  const bytes = new TextEncoder().encode(JSON.stringify(entwurf)).length;
  if (bytes > ENTWURF_HOECHSTENS_BYTES) {
    return {
      ok: false,
      maengel: [`Der Entwurf ist ${bytes} Bytes groß, erlaubt sind ${ENTWURF_HOECHSTENS_BYTES}.`],
    };
  }
  return { ok: true, entwurf };
}

/**
 * Die Quellen der Betraege je Einheit aus dem gespeicherten Entwurf, wo der
 * neue sie nicht mitbringt. Rein. Issue #1177.
 *
 * Eine Seite, die die Betraege zurueckschickt, ohne `quellen` zu kennen,
 * loescht sie damit nicht: ein fehlendes Feld heisst „nicht gesagt“, nicht
 * „keine“. Uebernommen wird nur an derselben Stelle: aus der Position mit
 * derselben Kostenart und demselben Leistungszeitraum -- an derselben Stelle
 * der Liste, sonst der einzigen solchen --, und dort vom Betrag derselben
 * Einheit mit demselben Nutzungszeitraum. Nur dort beschreiben die Quellen
 * noch denselben Betrag. Ob er noch der gelesene ist und aus der juengsten
 * Lesung stammt, prueft das Lesen (`mitLesung`).
 */
export function behalteQuellen(neu: Belegentwurf, alt: Belegentwurf | null): Belegentwurf {
  if (alt === null) return neu;
  type Position = Belegentwurf['positionen'][number];
  const zeitraum = (b: { nutzung_von?: string | null; nutzung_bis?: string | null }) =>
    `${b.nutzung_von ?? ''}|${b.nutzung_bis ?? ''}`;
  const gleichePosition = (a: Position, b: Position) => a.kostenart_code === b.kostenart_code
    && a.leistungszeitraum_von === b.leistungszeitraum_von && a.leistungszeitraum_bis === b.leistungszeitraum_bis;
  const vorgaenger = (p: Position, i: number): Position | null => {
    const hier = alt.positionen[i];
    if (hier !== undefined && gleichePosition(hier, p)) return hier;
    const gleiche = alt.positionen.filter((a) => gleichePosition(a, p));
    return gleiche.length === 1 ? gleiche[0] : null;
  };
  // Die Lohnkosten des Messdienstes (ADR 0403): vom Eintrag mit derselben
  // Einheit, Kostenposition, demselben Betrag und Zeitraum, wenn es genau einen gibt.
  type Lohn = NonNullable<Belegentwurf['lohnkosten_messdienst']>[number];
  const gleicherLohn = (a: Lohn, b: Lohn) => a.einheit_id === b.einheit_id && a.bezeichnung === b.bezeichnung
    && a.anteil_cent === b.anteil_cent && zeitraum(a) === zeitraum(b);
  const lohnVorher = alt.lohnkosten_messdienst ?? [];
  const lohnkosten = neu.lohnkosten_messdienst?.map((l) => {
    if (l.quellen !== undefined) return l;
    const gleich = lohnVorher.filter((v) => v.quellen !== undefined && gleicherLohn(v, l));
    return gleich.length === 1 ? { ...l, quellen: gleich[0].quellen } : l;
  });
  return {
    ...neu,
    ...(lohnkosten !== undefined ? { lohnkosten_messdienst: lohnkosten } : {}),
    positionen: neu.positionen.map((p, i) => {
      if (p.betraege_je_einheit.every((b) => b.quellen !== undefined)) return p;
      const vorher = vorgaenger(p, i)?.betraege_je_einheit ?? [];
      if (vorher.every((b) => b.quellen === undefined)) return p;
      return {
        ...p,
        betraege_je_einheit: p.betraege_je_einheit.map((b) => {
          if (b.quellen !== undefined) return b;
          const gleich = vorher.find((v) => v.quellen !== undefined && v.einheit_id === b.einheit_id && zeitraum(v) === zeitraum(b));
          return gleich === undefined ? b : { ...b, quellen: gleich.quellen };
        }),
      };
    }),
  };
}
