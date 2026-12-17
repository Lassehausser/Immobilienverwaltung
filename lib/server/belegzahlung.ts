// Wann eine Rechnung bezahlt wurde: der Bezahlt-Haken. ADR 0253, Issue #582.
//
// Bis zum 2026-10-02 gab es dafuer keinen Schreibweg ausser dem Bestaetigen
// (lib/server/bestaetigen.ts). Der Haken in der Rechnungsliste ging ueber
// `belegSpeichern`, und das endete bei einem ungeprueften Beleg in einem
// Zuruecknehmen, das nichts schrieb, und bei einem geprueften in
// `bereits_bestaetigt`. Der Haken sprang nach Millisekunden zurueck (B8).
//
// Hier steht ein eigener Weg. Er schreibt **nur** `zahlungsdatum`,
// `bezahlt_im_jahr` und, seit ADR 0355, `bezahlt_im_monat`, bei einem
// ungeprueften wie bei einem bestaetigten Beleg, und fasst die Bestaetigung
// nicht an: eine bestaetigte Rechnung bleibt bestaetigt, eine ungepruefte
// ungeprueft. Was Monat und Jahr fuer die Abrechnung bedeuten, sagt die eine
// Regel in lib/abfluss.ts.

import { absage, fehler, type Angemeldet } from './supabase.ts';
import {
  abflussjahr, alsMonat, istGrenzmonat, KALENDERJAHR, leistungszeitraumDerLesung, leistungszeitraumDerZeilen,
  neueZahlungsangabe, ZEITRAUM_ARTEN, zeitraumDerAngabe, type Jahresbeginn, type Zahlungseingabe,
} from '../abfluss.ts';
import type { BelegzahlungGesetzt, Fehler, GetroffeneFassung, MaengelGefunden } from '../vertrag.ts';
import { ladeGetroffeneFassungen } from './getroffene-fassungen.ts';
import { entwurfMitZahlung } from './belegentwurf.ts';
import { laufendesJahr } from './heute.ts';

export type Belegzahlungsantwort = BelegzahlungGesetzt | MaengelGefunden | Fehler;

/**
 * Das laufende Jahr, zur Laufzeit bestimmt. Die Annahme eines Zahlungsjahrs
 * reicht bis hier plus eins (ADR 0253); `lib/abfluss.ts` liest selbst keine
 * Uhr, und Tests geben das Jahr vor.
 */
export function laufendesJahrJetzt(): number {
  return laufendesJahr();
}

/**
 * Wo das Wirtschaftsjahr des Objekts beginnt. Ohne Objekt (Beleg im Eingang)
 * das Kalenderjahr: ein Abrechnungsjahr gibt es dann noch nicht.
 *
 * Mit `bekannt` sagt die Antwort dazu, ob ein Objekt gefunden ist: ohne
 * Objekt gibt es keinen Abrechnungszeitraum, nur den Monat (ADR 0355).
 */
export async function jahresbeginn(
  angemeldet: Angemeldet,
  objektId: string | null,
): Promise<Jahresbeginn | Fehler> {
  const b = await jahresbeginnDes(angemeldet, objektId);
  return 'ok' in b ? b : b.beginn ?? KALENDERJAHR;
}

/** Wie `jahresbeginn`, aber null ohne Objekt statt des Kalenderjahrs. */
export async function jahresbeginnDes(
  angemeldet: Angemeldet,
  objektId: string | null,
): Promise<{ beginn: Jahresbeginn | null } | Fehler> {
  if (objektId === null) return { beginn: null };
  const o = await angemeldet.client.from('objekt')
    .select('wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag')
    .eq('id', objektId).maybeSingle();
  if (o.error) return fehler('serverfehler', `Objekt lesen: ${o.error.message}`);
  if (!o.data) return { beginn: null };
  return {
    beginn: {
      monat: Number(o.data.wirtschaftsjahr_beginn_monat) || 1,
      tag: Number(o.data.wirtschaftsjahr_beginn_tag) || 1,
    },
  };
}

function alsEingabe(rumpf: unknown): Zahlungseingabe | null {
  if (rumpf === null || typeof rumpf !== 'object' || Array.isArray(rumpf)) return null;
  const r = rumpf as Record<string, unknown>;
  return { zahlungsdatum: r.zahlungsdatum, bezahlt_im_monat: r.bezahlt_im_monat, bezahlt_im_jahr: r.bezahlt_im_jahr };
}

/** Der Monat fuer die Spalte `date`: am Ersten (Migration 0124). */
export function monatAlsSpalte(monat: string | null): string | null {
  return monat === null ? null : `${monat}-01`;
}

/**
 * Was `setzeBelegzahlung` schreiben wird, und was es danach antwortet.
 * Gelesen und geprueft ist alles; geschrieben ist nichts. Damit nimmt
 * `setzeBelegzahlungen` (ADR 0374) mehrere Antworten an und schreibt sie erst,
 * wenn keine einen Mangel hat.
 */
export type Belegzahlungsplan = {
  beleg: { id: string; benutzer_id: string; objekt_id: string | null };
  /** Die neuen Werte der drei Spalten; der Monat am Ersten (`monatAlsSpalte`). */
  spalten: { zahlungsdatum: string | null; bezahlt_im_jahr: number | null; bezahlt_im_monat: string | null };
  /** Ob sich der Monat aendern kann: nur dann schreibt der Einzelweg ihn. */
  monatGeaendert: boolean;
  /** Die Zahlungsfelder fuer einen gespeicherten Entwurf (`entwurfMitZahlung`). */
  zahlungImEntwurf: { zahlungsdatum: string | null; bezahlt_im_monat: string | null; bezahlt_im_jahr: number | null };
  antwort: BelegzahlungGesetzt;
};

/**
 * Setzt oder leert, wann eine Rechnung bezahlt wurde.
 *
 * Fehlt ein Feld im Rumpf, bleibt das gespeicherte; null leert es. Ein Datum
 * muss im angegebenen Monat liegen und im angegebenen Abrechnungsjahr (nach
 * dem Objekt, sonst nach dem vorbelegten). Ein neuer Monat ohne Jahr leert
 * das Jahr (`neueZahlungsangabe`). Eine Folgeseite traegt keine Zahlung: ihr
 * Kopf steht fuer sie.
 *
 * **Eine freigegebene Abrechnung haelt nichts auf** (ADR 0287, Issue #674).
 * Bis zum 2026-10-05 wurde nichts geschrieben, wenn ein Stand, der nicht mehr
 * Entwurf war, das bisherige oder das neue Abrechnungsjahr betraf (ADR 0253,
 * Durchsicht Befund 1). Seither nennt die Antwort nur, welche freigegebenen
 * Fassungen der Wechsel trifft: aus deren Jahr der Beleg herausfaellt, oder
 * in deren Jahr er hineinfaellt. Das gilt nur beim Abflussprinzip und nur,
 * wenn sich das Jahr aendert; sonst rechnet die Abrechnung wie vorher.
 */
export async function setzeBelegzahlung(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: unknown,
  laufendesJahr: number = laufendesJahrJetzt(),
): Promise<Belegzahlungsantwort> {
  const plan = await planeBelegzahlung(angemeldet, belegId, rumpf, laufendesJahr);
  if (!('antwort' in plan)) return plan;

  // Nur diese Spalten, und der Monat nur, wenn er sich aendern kann: wenn er
  // im Rumpf steht oder ein Jahr ohne Monatsfeld ihn ersetzt.
  // `vom_nutzer_geprueft` steht nicht darin, und das ist die Zusage: der Haken
  // entsichert nichts.
  //
  // **Ein gespeicherter Entwurf zieht mit** (Durchsicht, Befund 3). Er traegt
  // die Zahlungsfelder ausdruecklich, auch als null; wer danach aus ihm
  // bestaetigt, schickte sonst die alte Angabe und leerte still den Monat, oder
  // ein altes Jahr widerspraeche dem neuen Monat. Im selben Schreibweg, und
  // `entwurf_geaendert_am` bleibt: der Vermieter hat am Entwurf nichts getan.
  // Gelesen wird der Entwurf dort, wo er allein gelesen wird (lib/server/belegentwurf.ts).
  const mitEntwurf = await entwurfMitZahlung(angemeldet, belegId, plan.zahlungImEntwurf);
  if ('ok' in mitEntwurf) return mitEntwurf;
  const { entwurf } = mitEntwurf;
  const gesetzt = await angemeldet.client.from('beleg')
    .update({
      zahlungsdatum: plan.spalten.zahlungsdatum,
      bezahlt_im_jahr: plan.spalten.bezahlt_im_jahr,
      ...(plan.monatGeaendert ? { bezahlt_im_monat: plan.spalten.bezahlt_im_monat } : {}),
      ...(entwurf !== null ? { entwurf } : {}),
    })
    .eq('id', belegId);
  if (gesetzt.error) return fehler('serverfehler', `Zahlung speichern: ${gesetzt.error.message}`);

  return plan.antwort;
}

/** Wie `setzeBelegzahlung`, ohne zu schreiben. */
export async function planeBelegzahlung(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: unknown,
  laufendesJahr: number = laufendesJahrJetzt(),
): Promise<Belegzahlungsplan | MaengelGefunden | Fehler> {
  const { client } = angemeldet;

  const eingabe = alsEingabe(rumpf);
  if (eingabe === null) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  if (eingabe.zahlungsdatum === undefined && eingabe.bezahlt_im_jahr === undefined
    && eingabe.bezahlt_im_monat === undefined) {
    return absage('rumpf_ungueltig', 'angabe_fehlt', { angabe: 'zahlungsdatum' }, 'bezahlt_im_monat');
  }

  // Unter den Zugriffsregeln des Nutzers: ein fremder Beleg ist von einem
  // nicht vorhandenen nicht zu unterscheiden.
  const beleg = await client.from('beleg')
    .select('id, benutzer_id, objekt_id, objekt_vorbelegt_id, teil_von, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, rechnungsdatum, geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am')
    .eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg nachschlagen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (beleg.data.teil_von !== null) {
    return absage('zustand_unmoeglich', 'angehaengte_seite', {});
  }

  // Das Objekt des Belegs, sonst das, fuer das er hochgeladen ist (ADR 0352):
  // nach dessen Wirtschaftsjahr wird geprueft und ausgeschrieben. Ohne beides
  // das Kalenderjahr, und kein Zeitraum.
  const beginnDes = await jahresbeginnDes(angemeldet, beleg.data.objekt_id ?? beleg.data.objekt_vorbelegt_id ?? null);
  if ('ok' in beginnDes) return beginnDes;
  const beginn = beginnDes.beginn ?? KALENDERJAHR;

  const gespeicherterMonat = alsMonat(beleg.data.bezahlt_im_monat ?? null);
  const neu = neueZahlungsangabe(
    {
      zahlungsdatum: beleg.data.zahlungsdatum ?? null,
      bezahltImMonat: gespeicherterMonat,
      bezahltImJahr: beleg.data.bezahlt_im_jahr ?? null,
    },
    eingabe,
    beginn,
    laufendesJahr,
  );
  if (!neu.ok) {
    return {
      ...absage('angaben_unvollstaendig', 'zahlung_passt_nicht', {}),
      code: 'angaben_unvollstaendig',
      maengel: neu.maengel,
    };
  }

  // Wohin der Beleg bisher faellt und wohin danach. Bei Hausgeld und
  // Messdienst kann das am Leistungszeitraum haengen (ADR 0253); er wird nur
  // gelesen, wenn es auf ihn ankommen kann.
  const art = beleg.data.geltende_art ?? null;
  const zeitraum = art !== null && ZEITRAUM_ARTEN.has(art)
    ? await leistungszeitraum(angemeldet, belegId)
    : null;
  if (zeitraum !== null && 'ok' in zeitraum) return zeitraum;
  const angabeMit = (zahlungsdatum: string | null, bezahltImMonat: string | null, bezahltImJahr: number | null) => ({
    zahlungsdatum,
    bezahltImMonat,
    bezahltImJahr,
    rechnungsdatum: beleg.data!.rechnungsdatum ?? null,
    belegart: art,
    leistungszeitraum: zeitraum,
  });
  const bisher = abflussjahr(
    angabeMit(beleg.data.zahlungsdatum ?? null, gespeicherterMonat, beleg.data.bezahlt_im_jahr ?? null), beginn,
  );
  const angabeDanach = angabeMit(neu.zahlungsdatum, neu.bezahltImMonat, neu.bezahltImJahr);
  const danach = abflussjahr(angabeDanach, beginn);

  // Welche freigegebenen Fassungen der Wechsel trifft (ADR 0287). Gelesen,
  // bevor geschrieben wird, damit ein Lesefehler nichts halb zuruecklaesst.
  const getroffen = await getroffenVomWechsel(angemeldet, beleg.data, bisher, danach);
  if (!Array.isArray(getroffen)) return getroffen;

  return {
    beleg: { id: belegId, benutzer_id: String(beleg.data.benutzer_id), objekt_id: beleg.data.objekt_id ?? null },
    spalten: {
      zahlungsdatum: neu.zahlungsdatum,
      bezahlt_im_jahr: neu.bezahltImJahr,
      bezahlt_im_monat: monatAlsSpalte(neu.bezahltImMonat),
    },
    monatGeaendert: eingabe.bezahlt_im_monat !== undefined || neu.bezahltImMonat !== gespeicherterMonat,
    zahlungImEntwurf: {
      zahlungsdatum: neu.zahlungsdatum, bezahlt_im_monat: neu.bezahltImMonat, bezahlt_im_jahr: neu.bezahltImJahr,
    },
    antwort: {
      ok: true,
      beleg_id: belegId,
      zahlungsdatum: neu.zahlungsdatum,
      bezahlt_im_monat: neu.bezahltImMonat,
      bezahlt_im_jahr: neu.bezahltImJahr,
      abflussjahr: danach,
      // Ausgeschrieben, nie das Jahr allein (ADR 0355, Punkt 1); ohne Objekt keiner.
      zeitraum: beginnDes.beginn === null ? null : zeitraumDerAngabe(angabeDanach, beginnDes.beginn),
      grenzmonat: beginnDes.beginn !== null && neu.bezahltImMonat !== null
        && istGrenzmonat(neu.bezahltImMonat, beginnDes.beginn),
      freigegebene_fassungen: getroffen,
    },
  };
}

/**
 * Die freigegebenen Fassungen, die ein Wechsel des Abrechnungsjahrs trifft.
 * ADR 0287, Punkt 3.
 *
 * Nichts, wenn das Jahr bleibt, wenn das Haus nach dem Leistungsprinzip
 * rechnet (dort zaehlt die Zahlung nicht) oder wenn der Beleg ohne Haus ist.
 * Ein Beleg, der weder bestaetigt noch ohne Karte uebernommen ist, steht in
 * keiner Abrechnung und kommt auch in keine hinein; auch dann nichts. Ein ohne
 * Karte uebernommener zaehlt dagegen wie ein bestaetigter (ADR 0315, Punkt 2;
 * dieselbe Bedingung wie in `ladeUndRechne`), und seine Fassungen werden
 * genannt (ADR 0355, Punkt 7; Durchsicht, Befund 2). In ein Jahr hinein (`fehlt`) zaehlt er nur mit
 * einer umlagefaehigen Kostenzeile: sonst fehlt den Mietern dort nichts
 * (Durchsicht der Einreichung, Befund 1).
 */
async function getroffenVomWechsel(
  angemeldet: Angemeldet,
  beleg: {
    id: string; objekt_id: string | null; vom_nutzer_geprueft: boolean | null;
    automatisch_uebernommen_am?: string | null;
  },
  bisher: number | null,
  danach: number | null,
): Promise<GetroffeneFassung[] | Fehler> {
  const zaehlt = beleg.vom_nutzer_geprueft === true || (beleg.automatisch_uebernommen_am ?? null) !== null;
  if (bisher === danach || beleg.objekt_id === null || !zaehlt) return [];
  const objekt = await angemeldet.client.from('objekt')
    .select('abrechnungsprinzip').eq('id', beleg.objekt_id).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  // Nur beim Abflussprinzip haengt eine Abrechnung am Zahltag. Ohne Prinzip
  // (ADR 0353) rechnet keine, also ist auch keine freigegebene betroffen.
  if ((objekt.data?.abrechnungsprinzip ?? null) !== 'abfluss') return [];
  const zeilen = await angemeldet.client.from('kostenposition')
    .select('id, umlageschluessel').eq('beleg_id', beleg.id);
  if (zeilen.error) return fehler('serverfehler', `Kostenzeilen lesen: ${zeilen.error.message}`);
  const umgelegt = zeilen.data.some((z) => z.umlageschluessel !== null && z.umlageschluessel !== 'nicht_umlagefaehig');
  return ladeGetroffeneFassungen(
    angemeldet, beleg.objekt_id, zeilen.data.map((z) => String(z.id)),
    danach !== null && umgelegt ? [danach] : [],
  );
}

/**
 * Der Leistungszeitraum eines Belegs: aus seinen Kostenzeilen, und solange er
 * keine hat, aus der juengsten Lesung. Dieselben Quellen wie in der Liste.
 */
async function leistungszeitraum(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ von: string; bis: string } | null | Fehler> {
  const zeilen = await angemeldet.client.from('kostenposition')
    .select('leistungszeitraum_von, leistungszeitraum_bis').eq('beleg_id', belegId);
  if (zeilen.error) return fehler('serverfehler', `Kostenzeilen lesen: ${zeilen.error.message}`);
  const ausZeilen = leistungszeitraumDerZeilen(zeilen.data ?? []);
  if (ausZeilen !== null) return ausZeilen;
  const lesung = await angemeldet.client.from('beleg_extraktion')
    .select('vorschlag, erstellt_am').eq('beleg_id', belegId).order('erstellt_am');
  if (lesung.error) return fehler('serverfehler', `Lesung lesen: ${lesung.error.message}`);
  const juengste = (lesung.data ?? []).at(-1);
  return leistungszeitraumDerLesung(juengste?.vorschlag ?? null);
}
