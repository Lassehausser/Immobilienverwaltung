// Gezielte Rueckfragen statt der Pruefseite. ADR 0297, Issue #744.
//
// Warum es das gibt. Nach dem Lesen eines Mietvertrags oder einer eigenen
// Abrechnung gab es zwei Wege: die Anwendung uebernimmt selbst (ADR 0206,
// ADR 0279), oder die ganze Pruefseite oeffnet sich, auch wenn nur ein Punkt
// unsicher ist. Lasse am 2026-10-06: "Kann man bei so einem Punkt nicht
// gezielt nachfragen, ohne die ganze Pruefseite oeffnen zu muessen?"
//
// Diese Datei sagt an einer Stelle, was ein offener Punkt ist, wann gefragt
// wird und wann die Pruefseite kommt:
//
// - **Gefragt werden darf** nach dem Objekt (ADR 0294) und nach jedem einzelnen
//   Wert, der die Uebernahme heute anhaelt, weil er unsicher oder gar nicht
//   gelesen ist. Wohnung, Mietverhaeltnis und Absender kommen dazu, sobald ihre
//   Erkennung in der Form aus ADR 0294 anhaelt (#740, #730).
// - **Seit Issue #752 auch** ein Mieterhoehungsschreiben zum Vertrag, dieselbe
//   Datei im Konto und ein fehlender Vor- oder Nachname einer weiteren Person
//   (Lasse am 2026-10-07: "jetzt die drei einfachen Faelle").
// - **Bis zu drei** solche Punkte: Fragen. Mehr, oder ein Punkt, der sich nicht
//   in einer Frage klaeren laesst (Mark, Zusammenlegung, aus dem Archiv, Zahlen
//   gehen nicht auf, ein Schreiben ohne Stichtag oder Betrag): die Pruefseite,
//   mit den Feldern, die dort eine Eingabe brauchen.
// - **Nach der letzten Antwort** wird uebernommen wie ohne Pruefseite, und das
//   Dokument bleibt ungeprueft (ADR 0206).
//
// Die Antworten liegen am Kopf des Dokuments in `beleg.hinweis_antworten`, wie
// die Antworten auf Hinweise (ADR 0256), unter Art und Bezug. Der Bezug nennt,
// was gelesen ist; wird anders gelesen, kommt die Frage neu.
//
// Rein, ohne Abhaengigkeiten. Was aus dem Bestand und der Lesung kommt,
// bringt der Aufrufer in lib/server/rueckfragen.ts mit.

import { ANTWORT_GANZES_HAUS } from './beleg/ganzes-haus.ts';
import { hausOhnePruefseiteVertrag, type GeleseneAnschrift, type Hauserkennung } from './anschrift.ts';
import type { Hinweisantworten } from './beleg/hinweisantworten.ts';
import { centZuEuro } from './geld-text.ts';
import type { Betraege } from './mietanpassung.ts';
import { satzZu } from './meldungen.ts';
import { kostenart as kostenartImKatalog } from './katalog.ts';
import { suchform } from './suche.ts';
import { antwortDerPosition, hatRueckfrage } from './klaerung.ts';
import { aufDieEinzigeEinheit, mitStempelDerKostenart, nieUmlagefaehigerSchluessel } from './belegvorbelegung.ts';
import { brauchtEigeneKlausel, mitVertragslage, vertragsfrageGestellt, type Vertragsmietverhaeltnis } from './vertragsklausel.ts';
import {
  gesamtkostenStimmig, pflichtfelderVertrag, vertragsfeldZustand, zustandAusMessung, type GemessenesFeld,
} from './lesezustand.ts';
import type {
  Belegentwurf, Belegvorbelegung, PositionEntwurf, VorbelegteZeile,
  DieselbeDatei, Objektwahl, Offenerpunkt, Rueckfrage, Rueckfrageantwort, Rueckfrageart, Rueckfragestand, Sprungziel,
  Wertform, Wohnungswahl,
} from './vertrag.ts';

/** Bis zu so vielen offenen Punkten wird gefragt, darueber kommt die Pruefseite. Lasse, 2026-10-06. */
export const GRENZE = 3;

/** Die zulaessigen Antworten je Art. Was sie bewirken, steht an `Rueckfrage` in lib/vertrag.ts. */
export const RUECKFRAGEANTWORTEN = {
  rueckfrage_haus: ['dieses', 'neu', 'keines'],
  rueckfrage_weg: ['ja', 'nein'],
  // `keines` nur bei den Fragen aus ADR 0345: kein Ende, gehoert nicht dazu.
  rueckfrage_wert: ['stimmt', 'anders', 'keines'],
  rueckfrage_erhoehung: ['ja', 'nein'],
  rueckfrage_doppel: ['ja', 'nein'],
  // ADR 0351: dieselbe Wohnung, eine andere aus der Liste, oder eine neue.
  rueckfrage_wohnung: ['ja', 'andere', 'neu'],
  // #913, #1150: ein frueherer Vertrag dieser Einheit, ja oder nein.
  rueckfrage_frueher: ['ja', 'nein'],
  // ADR 0522, an einem Kostendokument.
  rueckfrage_kostenart: ['stimmt', 'anders'],
  rueckfrage_umlegbar: ['umlagefaehig', 'nicht_umlagefaehig'],
  rueckfrage_vertrag: ['umlegen', 'nicht_umlegen'],
  // ADR 0523: `so_uebernehmen` klickt die Luecke weg und wird nicht gespeichert.
  rueckfrage_seiten: ['nachreichen', 'so_uebernehmen'],
  // `ja` heisst dasselbe Dokument, anders als bei `rueckfrage_doppel`.
  rueckfrage_doppelverdacht: ['ja', 'nein'],
} as const satisfies Record<Rueckfrageart, readonly string[]>;

export function istRueckfrageart(art: string | undefined): art is Rueckfrageart {
  return art !== undefined && Object.hasOwn(RUECKFRAGEANTWORTEN, art);
}

/** Die Art aus einem Schluessel, oder null, wenn er keiner Rueckfrage gehoert. */
export function rueckfrageartAus(schluessel: string): Rueckfrageart | null {
  const art = schluessel.split('|', 1)[0];
  return istRueckfrageart(art) && schluessel.length > art.length + 1 ? art : null;
}

// --- Werte ------------------------------------------------------------------------

const DATUM = /^(\d{4})-(\d{2})-(\d{2})$/;

function datumGueltig(text: string): boolean {
  const m = DATUM.exec(text);
  // Ein Mietvertrag kann alt sein, aber nicht aus einem anderen Jahrhundert.
  if (!m || Number(m[1]) < 1900 || Number(m[1]) > 2100) return false;
  const tag = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return tag.toISOString().slice(0, 10) === text;
}

/**
 * Ob ein Wert in seiner Form stimmt. Rein. Ein Betrag in ganzen Cent als
 * Ziffern; ein Minus nur, wo `vorzeichen` es erlaubt (das Ergebnis, bei einem
 * Guthaben). Ein Zeitraum mit Beginn vor oder an seinem Ende.
 */
export function wertGueltig(form: Wertform, wert: string, vorzeichen = false, hoechstens = 200): boolean {
  if (form === 'datum') return datumGueltig(wert);
  if (form === 'zeitraum') {
    const [von, bis, rest] = wert.split('/');
    return rest === undefined && von !== undefined && bis !== undefined
      && datumGueltig(von) && datumGueltig(bis) && von <= bis;
  }
  if (form === 'cent') return (vorzeichen ? /^-?\d{1,12}$/ : /^\d{1,12}$/).test(wert);
  return wert.trim() !== '' && wert.trim().length <= hoechstens;
}

function datumText(iso: string): string {
  const [j, m, t] = iso.split('-');
  return `${t}.${m}.${j}`;
}

/** Ein gelesener Wert, wie er im Satz steht. */
function anzeige(feld: string, form: Wertform, wert: string): string {
  if (form === 'datum') return `den ${datumText(wert)}`;
  if (form === 'zeitraum') {
    const [von, bis] = wert.split('/');
    return `vom ${datumText(von)} bis ${datumText(bis)}`;
  }
  if (form === 'cent') {
    const cent = Number(wert);
    if (feld === 'saldo') {
      return cent < 0 ? `ein Guthaben von ${centZuEuro(-cent)} €` : `eine Nachzahlung von ${centZuEuro(cent)} €`;
    }
    return `${centZuEuro(cent)} €`;
  }
  return `„${wert}“`;
}

/**
 * Was je Feld gefragt wird: wie es heisst, in welcher Form, und die Frage,
 * wenn nichts gelesen ist. `hoechstens`: die laengste Antwort, bei der
 * Anschrift wie `ANSCHRIFT_HOECHSTLAENGE` in lib/server/stammdaten.ts.
 */
type Feldfrage = { name: string; form: Wertform; leer: string; vorzeichen?: boolean; hoechstens?: number };

/** Die Felder, nach denen gefragt werden kann. Beim Vertrag die Pflichtfelder aus lib/lesezustand.ts. */
export const FELDFRAGEN: Readonly<Record<string, Feldfrage>> = {
  beginn: { name: 'Mietbeginn', form: 'datum', leer: 'Wann begann das Mietverhältnis?' },
  mieter_vorname: { name: 'Vorname des Mieters', form: 'text', leer: 'Wie lautet der Vorname des Mieters?' },
  mieter_nachname: { name: 'Nachname des Mieters', form: 'text', leer: 'Wie lautet der Nachname des Mieters?' },
  objekt_strasse: { name: 'Straße des Objekts', form: 'text', leer: 'In welcher Straße liegt das Objekt?', hoechstens: 200 },
  objekt_hausnummer: { name: 'Hausnummer des Objekts', form: 'text', leer: 'Welche Hausnummer hat das Objekt?', hoechstens: 20 },
  objekt_plz: { name: 'Postleitzahl des Objekts', form: 'text', leer: 'Welche Postleitzahl hat das Objekt?', hoechstens: 10 },
  objekt_ort: { name: 'Ort des Objekts', form: 'text', leer: 'In welchem Ort liegt das Objekt?', hoechstens: 200 },
  einheit_bezeichnung: {
    name: 'Bezeichnung der Einheit', form: 'text', leer: 'Wie heißt die Einheit im Vertrag, etwa „1. OG links“?',
  },
  // Nur gefragt, wo als Kaltmiete die Gesamtmiete gelesen war (Issue #1239, `kaltmietefrage`).
  kaltmiete_cent: { name: 'Kaltmiete', form: 'cent', leer: 'Wie hoch ist die Kaltmiete je Monat?' },
  // Diese drei nur, wo an der Stelle zwei Betraege stehen (ADR 0427, `betragsfrage`).
  kaution_cent: { name: 'Kaution', form: 'cent', leer: 'Wie hoch ist die Kaution?' },
  vorauszahlung_betriebskosten_cent: {
    name: 'Vorauszahlung Betriebskosten', form: 'cent', leer: 'Wie hoch ist die Vorauszahlung für die Betriebskosten je Monat?',
  },
  vorauszahlung_heizkosten_cent: {
    name: 'Vorauszahlung Heizkosten', form: 'cent', leer: 'Wie hoch ist die Vorauszahlung für die Heizkosten je Monat?',
  },
  abrechnungszeitraum: { name: 'Abrechnungszeitraum', form: 'zeitraum', leer: 'Welchen Zeitraum rechnet die Abrechnung ab?' },
  gesamtkosten: { name: 'Gesamtkosten', form: 'cent', leer: 'Wie hoch sind die Gesamtkosten der Abrechnung?' },
  vorauszahlung: { name: 'Vorauszahlungen', form: 'cent', leer: 'Wie hoch sind die Vorauszahlungen?' },
  saldo: {
    name: 'Ergebnis', form: 'cent', vorzeichen: true,
    leer: 'Wie hoch ist das Ergebnis, die Nachzahlung oder das Guthaben?',
  },
};

/**
 * Die Felder eines Kostendokuments, nach denen gefragt werden kann (ADR 0522),
 * mit den Namen aus `unklar`. Eigens, weil die Felder je Dokumentart gelten:
 * der schnelle Weg des Mietvertrags (`schnellePruefung`) kennt nur
 * `FELDFRAGEN`. Ein Betrag darf negativ sein, eine Gutschrift.
 */
export const FELDFRAGEN_RECHNUNG: Readonly<Record<string, Feldfrage>> = {
  lieferant: { name: 'Absender', form: 'text', leer: 'Von wem ist das Dokument?' },
  rechnungsdatum: { name: 'Rechnungsdatum', form: 'datum', leer: 'Welches Datum trägt das Dokument?' },
  bruttobetrag: { name: 'Rechnungsbetrag', form: 'cent', vorzeichen: true, leer: 'Wie hoch ist der Rechnungsbetrag?' },
};

/** Ob ein Feld der Betrag einer Position eines Kostendokuments ist (`position.2.betrag`). */
const POSITIONSBETRAG = /^position\.\d+\.betrag$/;

/** Was zu einem Feld gefragt wird, gleich an welchem Dokument; ein Positionsbetrag mit Vorzeichen. */
function feldfrage(feld: string): Feldfrage | undefined {
  return FELDFRAGEN[feld] ?? FELDFRAGEN_RECHNUNG[feld]
    ?? (POSITIONSBETRAG.test(feld) ? { name: feld, form: 'cent', vorzeichen: true, leer: '' } : undefined);
}

/** Der Wert, wie er gelesen ist, in der Form der Antwort. Null: nichts Brauchbares gelesen. */
export function gelesenIn(form: Wertform, wert: unknown, vorzeichen = false, hoechstens = 200): string | null {
  if (wert === null || wert === undefined) return null;
  const text = String(wert).trim();
  if (text === '') return null;
  return wertGueltig(form, text, vorzeichen, hoechstens) ? text : null;
}

/** Ob ein Wert als Antwort auf dieses Feld taugt. Rein. */
export function feldwertGueltig(feld: string, form: Wertform, wert: string): boolean {
  const f = feldfrage(feld);
  return wertGueltig(form, wert, f?.vorzeichen, f?.hoechstens);
}

function antwortZu(antworten: Hinweisantworten, schluessel: string): Rueckfrageantwort | null {
  const a = antworten[schluessel];
  return a ? { antwort: a.antwort, wert: a.wert ?? null, am: a.am } : null;
}

/**
 * Eine Frage zu einem einzelnen Wert. Rein.
 *
 * Der Bezug ist das Feld und der gelesene Wert: wird ein anderer gelesen, gilt
 * die alte Antwort nicht mehr. Ist nichts gelesen, gibt es kein "stimmt".
 */
export function wertfrage(feld: string, gelesenRoh: unknown, antworten: Hinweisantworten): Rueckfrage {
  return wertfrageMit(feld, FELDFRAGEN[feld] ?? { name: feld, form: 'text', leer: 'Was steht an dieser Stelle?' }, gelesenRoh, antworten);
}

/** Wie `wertfrage`, mit Name und Form, die der Aufrufer bestimmt: ein Feld einer Position (ADR 0522). Rein. */
function wertfrageMit(
  feld: string, f: Feldfrage, gelesenRoh: unknown, antworten: Hinweisantworten,
  /** Am Kostendokument: die Positionen, fuer die die Frage gilt, damit sie im Bezug stehen. */
  positionen?: readonly number[],
): Rueckfrage {
  const gelesen = gelesenIn(f.form, gelesenRoh, f.vorzeichen, f.hoechstens);
  const schluessel = `rueckfrage_wert|${feld}|${gelesen ?? ''}${positionen ? `|@${positionen.join(',')}` : ''}`;
  return {
    schluessel,
    art: 'rueckfrage_wert',
    feld,
    // Ohne brauchbaren Wert: nicht gelesen, oder gelesen in einer Form, die
    // nicht stimmen kann (ein Zeitraum, der endet, bevor er beginnt).
    satz: gelesen === null
      ? `${f.name}: nicht sicher gelesen. ${f.leer}`
      : `Wir haben als ${f.name} ${anzeige(feld, f.form, gelesen)} gelesen, aber nicht sicher. Stimmt das?`,
    gelesen,
    form: f.form,
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: gelesen === null ? ['anders'] : WERTANTWORTEN,
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), gelesen === null ? ['anders'] : WERTANTWORTEN,
      (a) => a.antwort === 'stimmt' ? a.wert === null : a.wert !== null && feldwertGueltig(feld, f.form, a.wert)),
    zaehlt: true,
  };
}

/** Die Antworten einer gewoehnlichen Wertfrage: ohne `keines`. */
const WERTANTWORTEN: readonly string[] = ['stimmt', 'anders'];

/**
 * Die Frage nach der Kaltmiete, wo als Kaltmiete die Gesamtmiete gelesen war
 * und eine Vorauszahlung daneben steht (Issue #1239, Lasse 2026-10-26). Rein.
 * `vorschlag` ist Gesamtmiete minus Vorauszahlungen und Sachen, gerechnet in
 * der Summenprobe (`summenprobe`, lib/beleg/pruefung.ts), nie vom Modell
 * (Regel 3). Eine Wertfrage mit dem Vorschlag als Wert: `stimmt` uebernimmt
 * ihn, `anders` nimmt einen eigenen Betrag. Der Bezug ist der Vorschlag.
 */
export function kaltmietefrage(vorschlag: number, gesamtmiete: number | null, antworten: Hinweisantworten): Rueckfrage {
  const frage = wertfrage('kaltmiete_cent', String(vorschlag), antworten);
  return {
    ...frage,
    satz: satzZu('kaltmiete_statt_gesamtmiete', {
      gesamtmiete: gesamtmiete === null ? null : anzeige('kaltmiete_cent', 'cent', String(gesamtmiete)),
      kaltmiete: anzeige('kaltmiete_cent', 'cent', String(vorschlag)),
    }),
  };
}

/**
 * Die Frage nach einem Betrag, an dessen Stelle zwei stehen (ADR 0427,
 * Issues #1317 und #1239). Rein. Vorbelegt ist keiner, also gibt es kein
 * `stimmt`: die Antwort ist `anders` mit einem der beiden oder einem eigenen
 * Betrag. Der Bezug sind beide Betraege; wird anders gelesen, kommt die Frage
 * neu.
 */
export function betragsfrage(feld: string, betraege: readonly number[], antworten: Hinweisantworten): Rueckfrage {
  const f: Feldfrage = FELDFRAGEN[feld] ?? { name: feld, form: 'cent', leer: 'Welcher Betrag gilt?' };
  const schluessel = `rueckfrage_wert|${feld}|${betraege.join('/')}`;
  const genannt = betraege.map((b) => anzeige(feld, 'cent', String(b)));
  return {
    schluessel,
    art: 'rueckfrage_wert',
    feld,
    satz: satzZu('zwei_betraege_an_einer_stelle', {
      was: f.name,
      betraege: `${genannt.slice(0, -1).join(', ')} oder ${genannt.at(-1)}`,
    }),
    gelesen: null,
    form: 'cent',
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: ['anders'],
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), ['anders'],
      (a) => a.wert !== null && feldwertGueltig(feld, 'cent', a.wert)),
    zaehlt: true,
    betraege: [...betraege],
  };
}

// --- Was den Bestand still veraendert (ADR 0345) ------------------------------------

/** Die Antworten auf eine Frage, die den Bestand veraendert: dazu `keines`. */
const BESTANDSANTWORTEN: readonly string[] = ['stimmt', 'anders', 'keines'];

/**
 * Die Frage nach einem unsicher gelesenen Ende des Mietverhaeltnisses. Rein.
 * ADR 0345. Antworten: `stimmt`, `anders` mit dem richtigen Datum, `keines`
 * (kein Ende, unbefristet). Der Bezug ist das gelesene Datum.
 *
 * Wortlaut offen, Meldungsdurchsicht.
 */
export function endefrage(gelesenRoh: unknown, antworten: Hinweisantworten): Rueckfrage {
  const gelesen = gelesenIn('datum', gelesenRoh);
  const schluessel = `rueckfrage_wert|ende|${gelesen ?? ''}`;
  const erlaubt = gelesen === null ? ['anders', 'keines'] : BESTANDSANTWORTEN;
  return {
    schluessel,
    art: 'rueckfrage_wert',
    feld: 'ende',
    satz: gelesen === null
      ? 'Ende des Mietverhältnisses: nicht sicher gelesen. Endet es, und wann?'
      : `Wir haben als Ende des Mietverhältnisses ${anzeige('ende', 'datum', gelesen)} gelesen, aber nicht sicher. Stimmt das?`,
    gelesen,
    form: 'datum',
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: erlaubt,
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), erlaubt,
      (a) => a.antwort === 'anders' ? a.wert !== null && feldwertGueltig('ende', 'datum', a.wert) : a.wert === null),
    zaehlt: true,
  };
}

/**
 * Die Frage nach einer unsicher gelesenen weiteren Person. Rein. ADR 0345.
 * `nummer` zaehlt wie der Feldabgleich: 2 ist die zweite Person. Antworten:
 * `stimmt`, `anders` mit dem richtigen Namen, `keines` (gehoert nicht dazu).
 * Der Bezug ist der Name, wie gelesen.
 *
 * Wortlaut offen, Meldungsdurchsicht.
 */
export function personenfrage(nummer: number, name: string, antworten: Hinweisantworten): Rueckfrage {
  const feld = `mieter.${nummer}`;
  const gelesen = name.trim();
  const schluessel = `rueckfrage_wert|${feld}|${gelesen.replace(/\|/g, '/')}`;
  return {
    schluessel,
    art: 'rueckfrage_wert',
    feld,
    satz: `Wir haben als ${nummer}. Person im Vertrag „${gelesen}“ gelesen, aber nicht sicher. Stimmt das, und gehört sie dazu?`,
    gelesen,
    form: 'text',
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: BESTANDSANTWORTEN,
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), BESTANDSANTWORTEN,
      (a) => a.antwort === 'anders' ? a.wert !== null && feldwertGueltig(feld, 'text', a.wert) : a.wert === null),
    zaehlt: true,
  };
}

/** Eine gespeicherte Antwort, wenn sie zur Frage noch passt; sonst gilt sie nicht. */
function gueltigeAntwort(
  a: Rueckfrageantwort | null,
  erlaubt: readonly string[],
  passt: (a: Rueckfrageantwort) => boolean,
): Rueckfrageantwort | null {
  return a !== null && erlaubt.includes(a.antwort) && passt(a) ? a : null;
}

/**
 * Was an einer Antwort nicht stimmt, bevor sie gespeichert wird, oder null.
 * Rein. Die Frage ist die, die der Server in diesem Augenblick stellt.
 */
export function antwortmangel(frage: Rueckfrage, antwort: string, wert: string | null): string | null {
  if (!frage.antworten.includes(antwort)) return 'Diese Antwort passt nicht zu dieser Frage.';
  if (frage.art === 'rueckfrage_haus') {
    if (antwort === 'dieses') {
      return wert !== null && frage.auswahl.some((o) => o.objekt_id === wert)
        ? null : 'Wählen Sie eines der angebotenen Objekte.';
    }
    return wert === null ? null : 'Zu dieser Antwort gehört keine Angabe.';
  }
  if (frage.art === 'rueckfrage_wohnung') {
    // Wortlaut offen, Meldungsdurchsicht.
    if (antwort === 'andere') {
      return wert !== null && (frage.wohnungen ?? []).some((w) => w.einheit_id === wert)
        ? null : 'Wählen Sie eine der angebotenen Einheiten.';
    }
    return wert === null ? null : 'Zu dieser Antwort gehört keine Angabe.';
  }
  if (frage.art === 'rueckfrage_weg' || frage.art === 'rueckfrage_erhoehung' || frage.art === 'rueckfrage_doppel'
    || frage.art === 'rueckfrage_frueher' || frage.art === 'rueckfrage_doppelverdacht') {
    return wert === null ? null : 'Zu dieser Frage gehört nur Ja oder Nein.';
  }
  // ADR 0522, ADR 0523: Antworten ohne Angabe.
  if (frage.art === 'rueckfrage_umlegbar' || frage.art === 'rueckfrage_vertrag' || frage.art === 'rueckfrage_seiten') {
    return wert === null ? null : 'Zu dieser Antwort gehört keine Angabe.';
  }
  if (frage.art === 'rueckfrage_kostenart') {
    if (antwort === 'stimmt') return wert === null ? null : 'Zu „stimmt“ gehört keine Angabe.';
    return wert !== null && kostenartImKatalog(wert) !== undefined ? null : satzZu('kostenart_aus_der_liste', {});
  }
  if (antwort === 'stimmt') return wert === null ? null : 'Zu „stimmt“ gehört keine Angabe.';
  // ADR 0345, Wortlaut offen, Meldungsdurchsicht.
  if (antwort === 'keines') return wert === null ? null : 'Zu dieser Antwort gehört keine Angabe.';
  if (wert === null || !feldwertGueltig(frage.feld, frage.form ?? 'text', wert)) {
    return frage.form === 'datum' ? 'Tragen Sie ein Datum ein, etwa 01.03.2024.'
      : frage.form === 'zeitraum' ? 'Tragen Sie Beginn und Ende ein; das Ende liegt nach dem Beginn.'
        : frage.form === 'cent' ? 'Tragen Sie einen Betrag in Euro ein, etwa 1.240,00.'
          : `Der Wert darf nicht leer und höchstens ${feldfrage(frage.feld)?.hoechstens ?? 200} Zeichen lang sein.`;
  }
  return null;
}

/**
 * Der Wert, der nach den Antworten gilt, je Feld: bei `stimmt` der gelesene,
 * bei `anders` der genannte, bei `keines` (ADR 0345) die leere Zeichenkette:
 * kein Ende, die Person gehoert nicht dazu. Nur beantwortete Wertfragen. Rein.
 */
export function beantworteteWerte(stand: Pick<Rueckfragestand, 'rueckfragen'>): Map<string, string> {
  const werte = new Map<string, string>();
  for (const f of stand.rueckfragen) {
    if (f.art !== 'rueckfrage_wert' || f.antwort === null) continue;
    const w = f.antwort.antwort === 'stimmt' ? f.gelesen : f.antwort.antwort === 'keines' ? '' : f.antwort.wert;
    if (w !== null) werte.set(f.feld, w);
  }
  return werte;
}

// --- Ja oder Nein: Erhoehungsschreiben und dieselbe Datei (Issue #752) ---------------

/** Eine Frage mit Ja und Nein, ohne Wert. Eine Antwort gilt, solange der Bezug gilt. */
function janeinfrage(
  art: 'rueckfrage_erhoehung' | 'rueckfrage_doppel' | 'rueckfrage_frueher' | 'rueckfrage_doppelverdacht',
  bezug: string,
  feld: string,
  satz: string,
  dokumentId: string | null,
  antworten: Hinweisantworten,
): Rueckfrage {
  const schluessel = `${art}|${bezug.replace(/\|/g, '/')}`;
  const erlaubt = RUECKFRAGEANTWORTEN[art];
  return {
    schluessel,
    art,
    feld,
    satz,
    gelesen: null,
    form: null,
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: erlaubt,
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), erlaubt, (a) => a.wert === null),
    zaehlt: true,
    dokument_id: dokumentId,
  };
}

/**
 * Ein Mieterhoehungsschreiben zum Vertrag, so weit die Frage es braucht: die
 * Form von `Vertragsanpassung` in lib/server/vertragsanpassungen.ts. Rein
 * gehalten, deshalb hier nur, was gelesen wird.
 */
export type Erhoehungsschreiben = {
  beleg_id: string;
  /** Der Brief der Datei (ADR 0392); fehlt er, der Kopf. */
  schreiben_id?: string;
  schreiben_datum: string | null;
  gilt_ab: string | null;
  nur_bestaetigung: boolean;
  neu: Betraege;
  alt_laut_blatt: Betraege;
  betrag_fehlt: boolean;
  angewendet: boolean;
  befunde: readonly { art?: string }[];
};

/** Die bestaetigte Erhoehung, wie die Pruefseite sie mit dem Vertrag schickt (`Anpassungsbestaetigung`). */
export type Erhoehungsbestaetigung = {
  beleg_id: string;
  /** Der Brief der Datei (ADR 0392); fehlt er, der Kopf. */
  schreiben_id?: string;
  gilt_ab: string;
  kaltmiete_neu_cent: number | null;
  vorauszahlung_betriebskosten_neu_cent: number | null;
  vorauszahlung_heizkosten_neu_cent: number | null;
};

const BETRAGSNAMEN: readonly { feld: keyof Betraege; name: string }[] = [
  { feld: 'kaltmiete_cent', name: 'Kaltmiete' },
  { feld: 'vorauszahlung_betriebskosten_cent', name: 'Vorauszahlung Betriebskosten' },
  { feld: 'vorauszahlung_heizkosten_cent', name: 'Vorauszahlung Heizkosten' },
];

/**
 * Ob sich ein Schreiben in einer Frage klaeren laesst. Rein. Nein, wenn auf
 * der Pruefseite etwas einzutragen waere: kein Stichtag (auch eine Frage
 * „Ab wann?“ oder „Seit wann?“, ADR 0392), kein Betrag in Euro (auch in
 * Mark, `betrag_fehlt`), ein zweites Schreiben in derselben Datei, solange
 * die Briefe nicht einzeln gelesen sind (die Betraege koennen aus beiden
 * stammen; ADR 0392, Punkt 4), ein Stichtag am oder vor dem
 * Mietbeginn oder nach dem Ende, oder ein zweites Schreiben zum selben
 * Stichtag. Das sind die Faelle, in denen die Pruefseite das Schreiben nicht
 * vorbelegt oder die Uebernahme es abweist (`bestaetigungsmaengel`).
 */
export function erhoehungFragbar(
  s: Erhoehungsschreiben,
  alle: readonly Erhoehungsschreiben[],
  vertrag: { beginn: string | null; ende: string | null },
): boolean {
  if (s.angewendet || s.gilt_ab === null || s.betrag_fehlt) return false;
  if (s.befunde.some((b) => b.art === 'anpassung_zweites_schreiben')) return false;
  if (BETRAGSNAMEN.every((b) => s.neu[b.feld] === null)) return false;
  if (vertrag.beginn !== null && s.gilt_ab <= vertrag.beginn) return false;
  if (vertrag.ende !== null && s.gilt_ab > vertrag.ende) return false;
  return !alle.some((a) => a !== s && !a.angewendet && a.gilt_ab === s.gilt_ab);
}

/** Der Satz zu einem Schreiben, mit Datum und Betraegen. Rein. */
function erhoehungssatz(s: Erhoehungsschreiben & { gilt_ab: string }): string {
  const teile = BETRAGSNAMEN.filter((b) => s.neu[b.feld] !== null).map((b) => {
    const neu = s.neu[b.feld] as number;
    const alt = s.alt_laut_blatt[b.feld];
    return alt !== null && alt !== neu && !s.nur_bestaetigung
      ? `${b.name} von ${centZuEuro(alt)} € auf ${centZuEuro(neu)} €`
      : `${b.name} ${centZuEuro(neu)} €`;
  }).join(', ');
  const ab = datumText(s.gilt_ab);
  if (s.nur_bestaetigung) {
    return s.schreiben_datum !== null
      ? `Gehört das Schreiben vom ${datumText(s.schreiben_datum)}, das die Miete ab dem ${ab} bestätigt (${teile}), zu diesem Vertrag?`
      : `Gehört das Schreiben, das die Miete ab dem ${ab} bestätigt (${teile}), zu diesem Vertrag?`;
  }
  return s.schreiben_datum !== null
    ? `Gehört die Mietanpassung aus dem Schreiben vom ${datumText(s.schreiben_datum)} (ab dem ${ab}: ${teile}) zu diesem Vertrag?`
    : `Gehört die Mietanpassung ab dem ${ab} (${teile}) zu diesem Vertrag?`;
}

/**
 * Die Frage zu einem Erhoehungsschreiben. Rein. Issue #752.
 *
 * Der Bezug ist das Schreiben mit Stichtag und neuen Betraegen: wird es
 * anders gelesen, gilt die Antwort nicht mehr. Nur fuer ein Schreiben, das
 * `erhoehungFragbar` ist.
 */
export function erhoehungsfrage(s: Erhoehungsschreiben & { gilt_ab: string }, antworten: Hinweisantworten): Rueckfrage {
  return janeinfrage('rueckfrage_erhoehung', erhoehungsbezug(s), 'mietanpassungen',
    erhoehungssatz(s), s.beleg_id, antworten);
}

/**
 * Der Bezug der Frage zu einem Schreiben: der Brief, sein Stichtag und seine
 * Betraege. Je Brief, damit zwei Briefe einer Datei zwei Fragen sind
 * (ADR 0392). Rein.
 */
function erhoehungsbezug(s: Erhoehungsschreiben & { gilt_ab: string }): string {
  const betraege = BETRAGSNAMEN.map((b) => s.neu[b.feld] ?? '').join(';');
  return `${s.schreiben_id ?? s.beleg_id}|${s.gilt_ab}|${betraege}`;
}

/** Der Schluessel der Frage zu einem Schreiben, wie `erhoehungsfrage` ihn setzt. Rein. */
export function erhoehungsschluessel(s: Erhoehungsschreiben & { gilt_ab: string }): string {
  return `rueckfrage_erhoehung|${erhoehungsbezug(s).replace(/\|/g, '/')}`;
}

/**
 * Die Frage, ob der Vertrag dieselbe Wohnung meint wie ein anderer Vertrag im
 * Bestand (ADR 0351, Issue #912). Rein.
 *
 * Der Bezug ist die Lage, mit der gesucht wurde (gelesen oder aus einer
 * Antwort), und die Wohnung, nach der gefragt wird: aendert sich eines davon,
 * gilt die Antwort nicht mehr, und die Frage kommt neu. `andere` traegt die
 * Kennung einer Wohnung aus `wohnungen`.
 */
export function wohnungsfrage(
  lage: string,
  wohnung: Wohnungswahl,
  wohnungen: readonly Wohnungswahl[],
  antworten: Hinweisantworten,
): Rueckfrage {
  const schluessel = `rueckfrage_wohnung|${lage.replace(/\|/g, '/')}|${wohnung.einheit_id}`;
  const erlaubt = RUECKFRAGEANTWORTEN.rueckfrage_wohnung;
  const wer = wohnung.mieter !== null
    ? `die von ${wohnung.mieter}${wohnung.beginn !== null ? ` (Vertrag ab ${datumText(wohnung.beginn)})` : ''}`
    : `„${wohnung.name}“`;
  return {
    schluessel,
    art: 'rueckfrage_wohnung',
    feld: 'einheit',
    // Wortlaut offen, Meldungsdurchsicht (ADR 0351).
    satz: `Ist das dieselbe Einheit wie ${wer}?`,
    gelesen: null,
    form: null,
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: erlaubt,
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), erlaubt,
      (a) => a.antwort === 'andere' ? wohnungen.some((w) => w.einheit_id === a.wert) : a.wert === null),
    zaehlt: true,
    wohnung,
    wohnungen: [...wohnungen],
  };
}

// --- Ein frueherer Vertrag (#913, #1150) ------------------------------------------

/**
 * Die Frage, ob der Vertrag ein frueherer Vertrag dieser Wohnung ist. Rein.
 * Lasse am 2026-10-16: statt die Uebernahme mit `frueherer_vertrag`
 * abzubrechen und die Pruefseite zu oeffnen. Gestellt, wenn der Nachfolger in
 * der erkannten Wohnung vor der Grenze des Hauses einzog (ADR 0336, Punkt 2);
 * legt die Software den Vertrag nicht schon selbst ab (die Wohnung kam nicht
 * ueber die Lage), fragt sie.
 *
 * Der Bezug ist die Wohnung und der Nachfolger: aendert sich eines davon, gilt
 * die Antwort nicht mehr. Der Satz kommt aus dem Katalog (ADR 0334).
 */
export function fruehererVertragFrage(wohnung: Wohnungswahl, antworten: Hinweisantworten): Rueckfrage {
  const satz = satzZu('frueherer_vertrag_frage', {
    einheit: wohnung.name || null, mieter: wohnung.mieter, ab: wohnung.beginn === null ? null : datumText(wohnung.beginn),
  });
  const bezug = `${wohnung.einheit_id}|${wohnung.beginn ?? ''}`;
  return { ...janeinfrage('rueckfrage_frueher', bezug, 'einheit', satz, null, antworten), wohnung };
}

/** Der Grund fuer die Pruefseite, wenn auf die Frage oben mit Nein geantwortet ist. */
export const FRUEHER_VERNEINT = satzZu('frueherer_vertrag_verneint', {});

/**
 * Ob die Antwort auf die Frage nach derselben Wohnung die Zusammenlegung
 * bestaetigt, ohne Pruefseite (ADR 0351, Lasse 2026-10-14, Frage 29). Rein.
 *
 * Genau zwei Faelle:
 * - Der Vertrag ist der neuere: der bisherige bekommt ein vorlaeufiges Ende am
 *   Tag vor dem Einzug, und sonst aendert sich nichts. Den Auszugstag fragt
 *   die Abrechnung (ADR 0336, `auszug_vorlaeufig`).
 * - Der Vertrag ist der aeltere und liegt vor der Grenze: er wird als
 *   frueherer Vertrag abgelegt und aendert am Bestand nichts.
 * Jede andere Aenderung, etwa ein gekuerztes Ende oder ein Ende, das schon
 * stand, bleibt bei der Pruefseite.
 */
export function wohnungsantwortDeckt(plan: {
  art: string;
  ende_gekuerzt?: boolean;
  vorgaenger?: { ende_bisher: string | null; ende_vorlaeufig: boolean } | null;
} | null): boolean {
  if (plan === null) return false;
  if (plan.art === 'frueherer_vertrag') return true;
  return plan.art === 'anhaengen' && plan.ende_gekuerzt !== true && !!plan.vorgaenger
    && plan.vorgaenger.ende_bisher === null && plan.vorgaenger.ende_vorlaeufig;
}

/** Ob im Stand die Frage nach derselben Wohnung mit Ja oder einer Wahl beantwortet ist. Rein. */
export function wohnungBejaht(stand: Pick<Rueckfragestand, 'rueckfragen'>): boolean {
  return stand.rueckfragen.some((f) => f.art === 'rueckfrage_wohnung'
    && (f.antwort?.antwort === 'ja' || f.antwort?.antwort === 'andere'));
}

/** Was ein Ja auf die Frage zu einem Schreiben mit dem Vertrag bestaetigt. Rein. */
export function bestaetigungAus(s: Erhoehungsschreiben & { gilt_ab: string }): Erhoehungsbestaetigung {
  return {
    beleg_id: s.beleg_id,
    ...(s.schreiben_id === undefined ? {} : { schreiben_id: s.schreiben_id }),
    gilt_ab: s.gilt_ab,
    kaltmiete_neu_cent: s.neu.kaltmiete_cent,
    vorauszahlung_betriebskosten_neu_cent: s.neu.vorauszahlung_betriebskosten_cent,
    vorauszahlung_heizkosten_neu_cent: s.neu.vorauszahlung_heizkosten_cent,
  };
}

/**
 * Die Frage zu derselben Datei im Konto (Issue #436). Rein. Issue #752.
 *
 * Der Bezug ist das andere Dokument: wird es entfernt, stellt sich die Frage
 * nicht mehr; liegt dieselbe Datei als ein anderes da, kommt sie neu.
 */
export function doppelfrage(
  d: Pick<DieselbeDatei, 'grund' | 'beleg_id' | 'name' | 'original_dateiname' | 'hochgeladen_am' | 'objekt_name' | 'erstes_exemplar'>,
  antworten: Hinweisantworten,
): Rueckfrage {
  const welches = d.name ?? d.original_dateiname;
  const als = welches ? ` als „${welches}“` : '';
  const am = datumText(d.hochgeladen_am.slice(0, 10));
  // Seit ADR 0365 fragt auch das zuerst hochgeladene Exemplar, wenn ein
  // spaeteres schon zaehlt. Dann ist das andere die Kopie, nicht dieses.
  const satz = d.grund === 'uebernommen'
    ? `Dieses Dokument ist schon hochgeladen${als} und ${d.objekt_name ? `bei ${d.objekt_name}` : 'bei einem anderen Objekt'} übernommen. Trotzdem auch hier übernehmen?`
    : d.erstes_exemplar === true
      ? `Dieses Dokument liegt noch einmal vor${als}, hochgeladen am ${am}. Trotzdem übernehmen?`
      : `Dieses Dokument ist schon hochgeladen${als}, am ${am}. Trotzdem übernehmen?`;
  return janeinfrage('rueckfrage_doppel', d.beleg_id, 'dieselbe_datei', satz, d.beleg_id, antworten);
}

/** Der Satz, wenn auf die Frage zu derselben Datei mit Nein geantwortet ist: dann die Pruefseite. */
export const DOPPEL_ABGELEHNT = 'Sie wollen diese Datei nicht übernehmen. Entfernen Sie die Kopie, oder ändern Sie Ihre Antwort.';

/**
 * Was nach den Fragen zu derselben Datei gilt: die Frage, und ein Satz fuer
 * die Pruefseite, wenn mit Nein geantwortet ist. Rein.
 */
function doppelklaerung(
  d: Parameters<typeof doppelfrage>[0] | null | undefined,
  antworten: Hinweisantworten,
): { frage: Rueckfrage | null; nicht: string | null } {
  if (!d) return { frage: null, nicht: null };
  const frage = doppelfrage(d, antworten);
  return { frage, nicht: frage.antwort?.antwort === 'nein' ? DOPPEL_ABGELEHNT : null };
}

/** Ob auf die Frage zu derselben Datei mit Ja geantwortet ist. Rein. */
export function doppelBejaht(stand: Pick<Rueckfragestand, 'rueckfragen'>): boolean {
  return stand.rueckfragen.some((f) => f.art === 'rueckfrage_doppel' && f.antwort?.antwort === 'ja');
}

// --- Namen weiterer Personen (Issue #752) ----------------------------------------------

const PERSONENFELD = /^mieter\.(\d+)\.(vorname|nachname)$/;

/** Ob ein Feld der Name einer weiteren Person ist (`mieter.2.vorname`). Rein. */
export function istPersonenfeld(feld: string): boolean {
  const m = PERSONENFELD.exec(feld);
  return m !== null && Number(m[1]) >= 2;
}

/**
 * Die Frage nach einem fehlenden Vor- oder Nachnamen einer weiteren Person.
 * Rein. Issue #752. `nummer` zaehlt wie der Feldabgleich: 2 ist die zweite
 * Person der Liste. Der Bezug ist der andere Teil des Namens, wie gelesen:
 * steht dort nach einer neuen Lesung ein anderer, gilt die Antwort nicht mehr.
 * Gefragt wird nur der Wert; ein "stimmt" gibt es nicht.
 */
export function namensfrage(
  nummer: number,
  teil: 'vorname' | 'nachname',
  bekannt: string | null,
  antworten: Hinweisantworten,
): Rueckfrage {
  const feld = `mieter.${nummer}.${teil}`;
  const anderer = (bekannt ?? '').trim();
  const schluessel = `rueckfrage_wert|${feld}|@${anderer.replace(/\|/g, '/')}`;
  const was = teil === 'vorname' ? 'Vorname' : 'Nachname';
  const wer = anderer === '' ? `der ${nummer}. Person im Vertrag` : `der ${nummer}. Person im Vertrag („${anderer}“)`;
  const nur: readonly string[] = ['anders'];
  return {
    schluessel,
    art: 'rueckfrage_wert',
    feld,
    satz: `Wie lautet der ${was} ${wer}?`,
    gelesen: null,
    form: 'text',
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: nur,
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), nur, (a) => a.wert !== null && feldwertGueltig(feld, 'text', a.wert)),
    zaehlt: true,
  };
}

/**
 * Eine weitere Person im Vertrag, wie gelesen: ab der zweiten der Liste. Mit
 * der Sicherheit des Namens, wenn sie bekannt ist (ADR 0345).
 */
export type WeiterePerson = {
  vorname: string | null;
  nachname: string | null;
  sicherheit?: number | null;
  verankert?: boolean;
  /** Die Stelle auf dem Blatt, fuer das Zeilenminimum (ADR 0285). */
  fundstelle?: Parameters<typeof zustandAusMessung>[3];
};

/**
 * Ob eine Angabe, die den Bestand veraendert, gefragt wird (ADR 0345): gelesen
 * und nicht klar, wie die Pflichtfelder. Leer gelesen wird nicht gefragt:
 * kein Ende ist kein Ende, und eine Person ohne Namen fragt `namensfragen`.
 */
function bestandUnklar(zustand: string): boolean {
  return zustand === 'schwach' || zustand === 'ohne_aussage';
}

/** Ob das Ende eines Vertrags gefragt wird. Rein. ADR 0345. */
export function endeUnklar(felder: Readonly<Record<string, GemessenesFeld>>): boolean {
  return bestandUnklar(vertragsfeldZustand(felder.ende));
}

/** Ob eine weitere Person gefragt wird: voller Name, nicht klar gelesen. Rein. ADR 0345. */
export function personUnklar(p: WeiterePerson): boolean {
  if ((p.vorname ?? '').trim() === '' || (p.nachname ?? '').trim() === '') return false;
  const name = `${(p.vorname ?? '').trim()} ${(p.nachname ?? '').trim()}`;
  return bestandUnklar(zustandAusMessung(name, p.sicherheit ?? null, p.verankert ?? false, p.fundstelle ?? null));
}

/** Die Fragen zu fehlenden Namen weiterer Personen, in der Reihenfolge der Liste. Rein. */
export function namensfragen(weitere: readonly WeiterePerson[], antworten: Hinweisantworten): Rueckfrage[] {
  const fragen: Rueckfrage[] = [];
  weitere.forEach((p, i) => {
    const vorname = (p.vorname ?? '').trim();
    const nachname = (p.nachname ?? '').trim();
    if (vorname === '') fragen.push(namensfrage(i + 2, 'vorname', nachname || null, antworten));
    if (nachname === '') fragen.push(namensfrage(i + 2, 'nachname', vorname || null, antworten));
  });
  return fragen;
}

// --- Das Objekt -----------------------------------------------------------------

/**
 * Der eine Grund zum Objekt, den keine Wahl auf der Seite behebt: der Bestand
 * war nicht zu lesen. Jeder andere Grund aus `Hausklaerung.nicht_fragbar`
 * behebt sich am Feld `objekt`, und dorthin zeigt `sprungziele`.
 */
const OBJEKTE_NICHT_LESBAR = 'Ihre Objekte ließen sich gerade nicht lesen.';

/** Wohin ein Grund zum Objekt fuehrt, fuer `Rueckfragestand.sprungziele`. Issue #874. */
function sprungZumObjekt(h: Hausklaerung): Sprungziel[] {
  return h.nicht_fragbar !== null && h.nicht_fragbar !== OBJEKTE_NICHT_LESBAR
    ? [{ grund: h.nicht_fragbar, feld: 'objekt' }] : [];
}

/**
 * Was zum Objekt eines Dokuments geklaert ist. `objekt`: die Kennung, die
 * gilt; null heisst neu anlegen; undefined, solange die Frage offen ist.
 * `ist_weg` nur nach `neu`, undefined solange die Folgefrage offen ist.
 * `nicht_fragbar`: das Objekt laesst sich nicht in einer Frage klaeren, als
 * Satz.
 */
export type Hausklaerung = {
  frage: Rueckfrage | null;
  folgefrage: Rueckfrage | null;
  objekt: string | null | undefined;
  ist_weg: boolean | undefined;
  nicht_fragbar: string | null;
  /**
   * Nur beim Mietvertrag ohne jeden Kandidaten: es entsteht sicher ein neues
   * Objekt, das die Pruefseite anlegt, auch wenn `objekt` noch undefined ist.
   * Dann gehoert die Anschrift zur Speicherpflicht (ADR 0318).
   */
  objekt_neu?: true;
};

/** Der Bezug einer Objektfrage: die gelesene Anschrift in einer Form, die Schreibweisen nicht unterscheidet. */
export function anschriftsbezug(a: GeleseneAnschrift | null): string {
  if (a === null) return '-';
  const teile = [a.strasse, a.hausnummer, a.plz, a.ort].map((t) => (t ?? '').trim().toLowerCase().replace(/\s+/g, ' '));
  return teile.join(';').replace(/\|/g, '/');
}

/** Die Objekte zur Wahl: die genannten zuerst, in dieser Reihenfolge, dann die uebrigen. */
function auswahlMit(vorn: readonly (string | null)[], haeuser: readonly Objektwahl[]): Objektwahl[] {
  const zuerst = vorn.filter((id): id is string => id !== null);
  const vorne = zuerst.map((id) => haeuser.find((h) => h.objekt_id === id)).filter((h): h is Objektwahl => !!h);
  return [...vorne, ...haeuser.filter((h) => !zuerst.includes(h.objekt_id))];
}

function hausfrage(
  bezug: string,
  { satz, begruendung }: { satz: string; begruendung: string | null },
  kandidat: Objektwahl | null,
  auswahl: Objektwahl[],
  erkennung: Hauserkennung | null,
  neuErlaubt: boolean,
  antworten: Hinweisantworten,
): Rueckfrage {
  const schluessel = `rueckfrage_haus|${bezug}`;
  // Der Mietvertrag kann ein Objekt anlegen, die Abrechnung nicht: dort heisst
  // die zweite Antwort "keines davon", und sie fuehrt auf die Pruefseite.
  const erlaubt = neuErlaubt ? ['dieses', 'neu'] : ['dieses', 'keines'];
  return {
    schluessel,
    art: 'rueckfrage_haus',
    feld: 'objekt',
    satz,
    begruendung,
    gelesen: null,
    form: null,
    kandidat,
    auswahl,
    abweichungen: erkennung?.abweichungen ?? [],
    berichtigen: erkennung?.berichtigen === true && kandidat !== null && kandidat.objekt_id === erkennung.kandidat,
    antworten: erlaubt,
    // Eine Antwort gilt nur, solange das gewaehlte Objekt noch zur Wahl steht.
    antwort: gueltigeAntwort(antwortZu(antworten, schluessel), erlaubt,
      (a) => a.antwort === 'dieses' ? auswahl.some((o) => o.objekt_id === a.wert) : a.wert === null),
    zaehlt: true,
  };
}

/** Die Anschrift in einer Zeile, wie sie gelesen ist: "Hauptstr. 5, 70619 Stuttgart". */
function anschriftszeile(a: GeleseneAnschrift | null): string {
  if (a === null) return '';
  const strasse = `${(a.strasse ?? '').trim()} ${(a.hausnummer ?? '').trim()}`.trim();
  const ort = `${(a.plz ?? '').trim()} ${(a.ort ?? '').trim()}`.trim();
  return [strasse, ort].filter((t) => t !== '').join(', ');
}

/**
 * Die kurze Frage, ob der Vertrag dasselbe Objekt meint wie der eine
 * Kandidat (ADR 0390, Issue #936). Rein.
 *
 * Gestellt beim Mietvertrag, wenn die Anschriftregel aus ADR 0228 genau ein
 * Objekt nahe nennt, die Anschrift aber nicht sicher passt: die Strasse nur
 * aehnlich, Postleitzahl und Ort beide anders, oder das Objekt ist erkannt
 * und die Postleitzahl weicht ab (`hausOhnePruefseiteVertrag`).
 * Still zusammengelegt wird nie, still neu angelegt auch nicht.
 *
 * Dieselbe Art und derselbe Schluessel wie die Objektfrage (`rueckfrage_haus`,
 * `dieses` und `neu`), damit eine Antwort darauf weiter gilt; zur Wahl steht
 * nur der Kandidat. Ja ist `dieses` mit seiner Kennung, Nein ist `neu` und
 * legt sofort ein neues Objekt an.
 */
function dasselbeObjektFrage(
  bezug: string,
  anschrift: GeleseneAnschrift | null,
  kandidat: Objektwahl,
  erkennung: Hauserkennung,
  antworten: Hinweisantworten,
): Rueckfrage {
  const gelesen = anschriftszeile(anschrift);
  const frage = hausfrage(
    bezug,
    { satz: satzZu('dasselbe_objekt_frage', { gelesen: gelesen || null, objekt: kandidat.name }), begruendung: erkennung.satz },
    kandidat, [kandidat], erkennung, true, antworten,
  );
  return { ...frage, gelesen: gelesen || null, dasselbe_objekt: true };
}

function nameVon(id: string | null, haeuser: readonly Objektwahl[]): Objektwahl | null {
  return id === null ? null : haeuser.find((h) => h.objekt_id === id) ?? null;
}

/**
 * Das Objekt eines gelesenen Mietvertrags. Rein. ADR 0297 mit ADR 0294.
 *
 * - Bestand nicht lesbar (`erkennung` oder `haeuser` null): nicht fragbar.
 * - Darf ohne Pruefseite (`hausOhnePruefseiteVertrag`) mit einem Objekt: es gilt,
 *   keine Frage.
 * - Darf ohne Pruefseite ohne Objekt, also gar kein Kandidat (nach der Regel
 *   aus ADR 0228 "verschieden"): ein neues Objekt entsteht, ohne Frage und
 *   seit ADR 0390 ohne Pruefseite (`objekt_neu`).
 * - Genau ein Kandidat, die Anschrift aber unklar: die kurze Frage, ob es
 *   dasselbe Objekt ist (`dasselbeObjektFrage`, ADR 0390). Nein legt ein
 *   neues an.
 * - Mehrere: "Zu welchem Objekt gehoert der Vertrag?", mit allen eigenen
 *   Objekten zur Wahl und "neu anlegen". Die Folgefrage zur
 *   Eigentuemergemeinschaft nach "neu anlegen" entfaellt seit ADR 0337.
 */
export function hausklaerungVertrag(
  erkennung: Hauserkennung | null,
  anschrift: GeleseneAnschrift | null,
  haeuser: readonly Objektwahl[] | null,
  antworten: Hinweisantworten,
): Hausklaerung {
  const leer = { frage: null, folgefrage: null, ist_weg: undefined };
  if (erkennung === null || haeuser === null) {
    return { ...leer, objekt: undefined, nicht_fragbar: OBJEKTE_NICHT_LESBAR };
  }
  // Dasselbe Haus ohne Frage nur bei buchstabengleicher Strasse; liegt sie
  // nur in der Staffel der Lesefehler, kommt unten die kurze Frage (ADR 0390,
  // Punkt 5, Lasses Antwort 38 a; `hausOhnePruefseiteVertrag`).
  const grenze = hausOhnePruefseiteVertrag(erkennung);
  if (grenze.darf && grenze.objekt_id !== null) return { ...leer, objekt: grenze.objekt_id, nicht_fragbar: null };
  // Kein Objekt liegt nahe: es entsteht ein neues, ohne Frage und ohne
  // Pruefseite (ADR 0390, Issue #936). Die Pruefseite war bis zum 2026-10-16
  // Pflicht, weil nur dort nach der Eigentuemergemeinschaft gefragt wurde;
  // das fragt seit ADR 0337 die Abrechnung. Fehlt eine Angabe der Anschrift,
  // fragt die Kurzabfrage nach ihr wie nach jedem Pflichtfeld.
  if (grenze.darf) return { ...leer, objekt: null, objekt_neu: true, nicht_fragbar: null };

  const bezug = anschriftsbezug(anschrift);
  const kandidat = erkennung.antwort === 'mehrere' ? null : nameVon(erkennung.kandidat, haeuser);
  // Genau ein Objekt liegt nahe, die Anschrift passt aber nicht sicher: die
  // kurze Frage, ob es dasselbe ist (ADR 0390). Nein legt ein neues an.
  if (kandidat !== null) {
    const frage = dasselbeObjektFrage(bezug, anschrift, kandidat, erkennung, antworten);
    if (frage.antwort === null) return { frage, folgefrage: null, objekt: undefined, ist_weg: undefined, nicht_fragbar: null };
    return {
      frage, folgefrage: null, ist_weg: undefined, nicht_fragbar: null,
      objekt: frage.antwort.antwort === 'dieses' ? frage.antwort.wert : null,
    };
  }
  // Mehrere, oder ein Kandidat, den es unter den Objekten nicht gibt: die
  // Wahl aus allen. Nur die Frage, die Begruendung daneben (Lasse, Issue
  // #922, Notiz 44).
  const satz = erkennung.antwort === 'mehrere'
    ? { satz: 'Zu welchem Objekt gehört der Vertrag?', begruendung: 'Die Anschrift im Vertrag passt auf mehrere Objekte.' }
    : { satz: 'Zu welchem Objekt gehört der Vertrag?', begruendung: erkennung.satz };
  const frage = hausfrage(
    bezug, satz, null, auswahlMit(erkennung.kandidaten, haeuser),
    erkennung, erkennung.sonst === 'neu_anlegen', antworten,
  );
  if (frage.antwort === null) return { frage, folgefrage: null, objekt: undefined, ist_weg: undefined, nicht_fragbar: null };
  if (frage.antwort.antwort === 'dieses') {
    return { frage, folgefrage: null, objekt: frage.antwort.wert, ist_weg: undefined, nicht_fragbar: null };
  }
  // Passen mehrere Objekte, steht an dieser Anschrift schon eines, und ein
  // weiteres an derselben Anschrift bestaetigt nur, wer den Vertrag gesehen
  // hat (ADR 0147, `anschrift_bestaetigt`). Dann die Pruefseite statt einer
  // Absage nach der letzten Antwort (Durchsicht 2).
  if (erkennung.antwort === 'mehrere') {
    return {
      frage, folgefrage: null, objekt: undefined, ist_weg: undefined,
      nicht_fragbar: 'An dieser Anschrift steht schon ein Objekt. Wählen Sie es aus, oder legen Sie ein weiteres an.',
    };
  }
  // Nach „neu anlegen“ keine Folgefrage mehr: ob das neue Objekt zu einer
  // Eigentuemergemeinschaft gehoert, fragt die Abrechnung (ADR 0337). Bis zum
  // 2026-10-10 stand hier `folgefrageWeg` (ADR 0297).
  return { frage, folgefrage: null, objekt: null, ist_weg: undefined, nicht_fragbar: null };
}

/** Die Gruende, die das Objekt einer eigenen Abrechnung betreffen (ADR 0279, `unsicheresDerAbrechnung`). */
export const HAUSGRUENDE: ReadonlySet<string> = new Set([
  'objekt', 'objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort', 'objekt_weicht_ab',
]);

/**
 * Das Objekt einer eigenen Abrechnung. Rein. ADR 0297 mit ADR 0279.
 *
 * Gefragt wird nur, wenn einer der `HAUSGRUENDE` die Uebernahme anhaelt. Die
 * Abrechnung legt kein Objekt an: statt "neu anlegen" gibt es "keines davon",
 * und das fuehrt auf die Pruefseite. Ohne eigene Objekte, ohne gelesene
 * Anschrift und ohne Kandidaten ist es nicht fragbar.
 *
 * - **Am Dokument steht kein Objekt:** das naechstliegende aus der Erkennung
 *   ist der Kandidat, bei mehreren keiner.
 * - **Am Dokument steht eines, und die Anschrift passt auf ein anderes**
 *   (`objekt_weicht_ab`): beide stehen vorn zur Wahl, der Kandidat ist das aus
 *   der Anschrift.
 * - **Am Dokument steht eines, und nur die Anschrift ist unsicher gelesen:**
 *   es ist der Kandidat.
 *
 * `ohneKandidat` (ADR 0491): ohne Objekt am Dokument der Satz, warum der
 * Kandidat aus der Anschrift nicht gilt (das Objekt ist nicht angelegt, oder
 * ein lesbarer Mietername passt zu keinem Mieter dort). Dann fragt sie ohne
 * Kandidaten, „Zu welchem Ihrer Objekte gehoert die Abrechnung?“, mit diesem
 * Satz als Begruendung, und keines steht vorn (Lasse, 2026-11-11). Sonst
 * hiesse ein Ja, die Abrechnung eines fremden Hauses beim Kandidaten zu
 * uebernehmen.
 */
export function hausklaerungAbrechnung(
  gruende: readonly string[],
  amBlatt: string | null,
  erkennung: Hauserkennung | null,
  anschrift: GeleseneAnschrift | null,
  haeuser: readonly Objektwahl[] | null,
  antworten: Hinweisantworten,
  ohneKandidat: string | null = null,
): Hausklaerung {
  const leer = { frage: null, folgefrage: null, ist_weg: undefined };
  if (!gruende.some((g) => HAUSGRUENDE.has(g))) return { ...leer, objekt: undefined, nicht_fragbar: null };
  if (haeuser === null || (amBlatt === null && erkennung === null)) {
    return {
      ...leer, objekt: undefined,
      nicht_fragbar: anschrift === null && haeuser !== null
        ? 'Auf der Abrechnung ist keine Anschrift gelesen.' : OBJEKTE_NICHT_LESBAR,
    };
  }
  if (haeuser.length === 0) {
    return { ...leer, objekt: undefined, nicht_fragbar: 'Zu dieser Abrechnung gibt es noch kein Objekt.' };
  }
  // Ohne Objekt am Dokument und ohne Kandidaten gibt es nichts, wonach zu
  // fragen waere, nur eine Wahl aus allen Objekten, und die verleitet dazu,
  // irgendeines zu nehmen. Die Abrechnung legt kein Objekt an und nimmt dann
  // die Pruefseite (`hausOhnePruefseite`). Durchsicht 1, 2026-10-06.
  if (amBlatt === null && erkennung !== null && erkennung.antwort === 'nicht_sicher' && erkennung.kandidat === null) {
    return {
      ...leer, objekt: undefined,
      nicht_fragbar: anschrift === null
        ? 'Auf der Abrechnung ist keine Anschrift gelesen.'
        : 'Die Anschrift auf der Abrechnung passt zu keinem Ihrer Objekte.',
    };
  }
  // Gilt der Kandidat aus der Anschrift nicht, fragt sie ohne ihn: die Wahl
  // aus allen Objekten, oder keines (ADR 0491). Anders als oben ist hier ein
  // Objekt nahe, nur nicht dieses.
  const ohne = amBlatt === null && ohneKandidat !== null;

  const weichtAb = amBlatt !== null && gruende.includes('objekt_weicht_ab');
  const erkannt = erkennung === null || erkennung.antwort === 'mehrere' ? null : erkennung.kandidat;
  const kandidatId = ohne ? null : amBlatt === null || weichtAb ? erkannt : amBlatt;
  const kandidat = nameVon(kandidatId, haeuser);
  const amBlattName = nameVon(amBlatt, haeuser);

  // Nur die Frage, die Begruendung daneben (Lasse, Issue #922, Notiz 44).
  let satz: { satz: string; begruendung: string | null };
  if (ohne) {
    satz = { satz: 'Zu welchem Ihrer Objekte gehört die Abrechnung?', begruendung: ohneKandidat };
  } else if (weichtAb && amBlattName !== null) {
    satz = {
      satz: 'Zu welchem Objekt gehört die Abrechnung?',
      begruendung: kandidat !== null
        ? `Sie haben die Abrechnung beim Objekt ${amBlattName.name} abgelegt, die Anschrift darauf passt zu ${kandidat.name}.`
        // Zu gar keinem, auch nicht ungefaehr (ADR 0391, #942).
        : erkennung !== null && erkennung.antwort === 'nicht_sicher' && erkennung.kandidat === null
          ? `Sie haben die Abrechnung beim Objekt ${amBlattName.name} abgelegt, die Anschrift darauf passt zu keinem Ihrer Objekte.`
          : `Sie haben die Abrechnung beim Objekt ${amBlattName.name} abgelegt, die Anschrift darauf passt zu einem anderen.`,
    };
  } else if (kandidat !== null) {
    const grund = erkennung !== null && erkennung.kandidat === kandidat.objekt_id
      ? erkennung.satz : 'Die Anschrift auf der Abrechnung ist nicht sicher gelesen.';
    satz = { satz: `Gehört die Abrechnung zum Objekt ${kandidat.name}?`, begruendung: grund };
  } else if (erkennung?.antwort === 'mehrere') {
    satz = {
      satz: 'Zu welchem Objekt gehört die Abrechnung?',
      begruendung: 'Die Anschrift auf der Abrechnung passt auf mehrere Objekte.',
    };
  } else {
    satz = { satz: 'Zu welchem Ihrer Objekte gehört die Abrechnung?', begruendung: null };
  }

  const bezug = `${anschriftsbezug(anschrift)}@${amBlatt ?? '-'}`;
  const frage = hausfrage(
    bezug, satz, kandidat,
    auswahlMit(ohne ? [] : [kandidatId, amBlatt, ...(erkennung?.kandidaten ?? [])], haeuser),
    erkennung, erkennung?.sonst === 'neu_anlegen', antworten,
  );
  if (frage.antwort?.antwort === 'keines') {
    return {
      frage, folgefrage: null, objekt: undefined, ist_weg: undefined,
      nicht_fragbar: 'Die Abrechnung gehört nach Ihrer Antwort zu keinem Ihrer Objekte.',
    };
  }
  return {
    frage, folgefrage: null,
    objekt: frage.antwort === null ? undefined : frage.antwort.wert,
    ist_weg: undefined, nicht_fragbar: null,
  };
}

// --- Der Stand --------------------------------------------------------------------

/**
 * Aus den Fragen und dem, was sich nicht fragen laesst, der Weg. Rein.
 *
 * Gezaehlt werden alle Fragen, die zaehlen, beantwortet oder nicht: eine
 * Antwort macht den Punkt nicht ungeschehen, und die Grenze soll nicht
 * springen, weil schon geantwortet ist. Nur "neu anlegen" kann Punkte
 * hinzufuegen (die Anschrift des neuen Objekts); wird es dadurch mehr als
 * drei, kommt die Pruefseite.
 *
 * **Die Grenze bleibt innen** (ADR 0417, Issue #1319): sie zaehlt Felder und
 * entscheidet nur den Weg. Der Vermieter liest eine Zahl, die der offenen
 * Punkte (`offenePunkte`), und nie die Grenze.
 */
export function standAus(
  fragen: readonly Rueckfrage[],
  nichtFragbar: readonly string[],
  weitereFelder: readonly string[] = [],
  speicherpflicht: readonly string[] = [],
  sprungziele: readonly Sprungziel[] = [],
  wo: 'mietvertrag' | 'abrechnung' | 'dokument' = 'mietvertrag',
): Rueckfragestand {
  const zaehlend = fragen.filter((f) => f.zaehlt).length;
  const zuViele = zaehlend > GRENZE;
  if (nichtFragbar.length > 0 || zuViele) {
    const felder = [...new Set([...fragen.filter((f) => f.zaehlt).map((f) => f.feld), ...weitereFelder])];
    // Sperren duerfen nur die Speicher-Pflichtfelder; alles andere in
    // `felder` ist ein Hinweis. ADR 0318, Punkt 3.
    const sperrend = felder.filter((f) => speicherpflicht.includes(f));
    const punkte = offenePunkte(felder, sperrend);
    return {
      weg: 'pruefseite', rueckfragen: [], offen: 0, felder, sperrend,
      gruende: [...nichtFragbar, ...(zuViele ? [satzZu('angaben_zu_pruefen', { wo, anzahl: punkte.length })] : [])],
      sprungziele: sprungziele.filter((z) => nichtFragbar.includes(z.grund)),
      offene_punkte: punkte,
    };
  }
  // Eine Antwort, die anhaelt (ADR 0523: nachreichen), zaehlt als offen.
  const istOffen = (f: Rueckfrage) => f.antwort === null || f.haelt === true;
  const offen = fragen.filter(istOffen).length;
  return {
    weg: offen > 0 ? 'fragen' : 'ohne_pruefseite', rueckfragen: [...fragen], offen, felder: [], sperrend: [], gruende: [],
    sprungziele: [],
    offene_punkte: offenePunkte(fragen.filter(istOffen).map((f) => f.feld), []),
  };
}

/**
 * Die Zeilen der Pruefmaske des Mietvertrags und ihre Felder, in ihrer
 * Reihenfolge (`ZEILEN` in components/pruefbildschirm.tsx), dazu was die
 * Rueckfragen sonst nennen: `objekt` (welches Haus), `einheit` (welche
 * Wohnung), `dieselbe_datei`, `mietanpassungen`. ADR 0417.
 *
 * Die Namen sind Woerter der Oberflaeche (ADR 0049) und stehen hier, weil der
 * Server die eine Zaehlung liefert. Aendert die Maske eine Beschriftung,
 * aendert sie sich hier mit.
 */
export const PUNKTE_DER_MASKE: readonly { name: string; felder: readonly string[] }[] = [
  { name: 'Dieselbe Datei', felder: ['dieselbe_datei'] },
  { name: 'Objekt', felder: ['objekt'] },
  { name: 'Vermieter', felder: ['vermieter'] },
  { name: 'Anschrift', felder: ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort'] },
  { name: 'Lage der Einheit', felder: ['einheit', 'einheit_bezeichnung', 'einheit_lage'] },
  { name: 'Wohnungsnummer', felder: ['wohnungsnummer'] },
  { name: 'Zimmer', felder: ['zimmer'] },
  { name: 'Wohnfläche', felder: ['wohnflaeche_hundertstel', 'wohnflaeche_m2'] },
  { name: 'Nutzung', felder: ['nutzungsart'] },
  { name: 'Mietbeginn', felder: ['beginn'] },
  { name: 'Mietende', felder: ['ende'] },
  { name: 'Kaltmiete je Monat', felder: ['kaltmiete_cent'] },
  { name: 'Kaution', felder: ['kaution_cent'] },
  { name: 'Vorauszahlung Betriebskosten', felder: ['vorauszahlung_betriebskosten_cent'] },
  { name: 'Vorauszahlung Heizkosten', felder: ['vorauszahlung_heizkosten_cent'] },
  { name: 'Hauptmieter', felder: ['mieter_vorname', 'mieter_nachname'] },
  { name: 'Sonstige Miete', felder: ['sonstige_miete_cent'] },
  { name: 'IBAN des Mieters', felder: ['mieter_iban'] },
  { name: 'E-Mail des Mieters', felder: ['mieter_email'] },
  { name: 'Telefon des Mieters', felder: ['mieter_telefon'] },
  { name: 'Mietanpassungen', felder: ['mietanpassungen'] },
];

/** Der Name des Punkts zu einem Feld: die Zeile der Maske, eine weitere Person, sonst der Name der Frage. */
function punktname(feld: string): { name: string; rang: number } {
  const zeile = PUNKTE_DER_MASKE.findIndex((p) => p.felder.includes(feld));
  if (zeile >= 0) return { name: PUNKTE_DER_MASKE[zeile].name, rang: zeile };
  // `mieter.2`, `mieter.2.vorname`: die zweite Person, wie die Rahmen der
  // weiteren Personen auf der Maske heissen.
  const person = /^mieter\.(\d+)(?:\.|$)/.exec(feld);
  if (person) return { name: `Person ${person[1]}`, rang: PUNKTE_DER_MASKE.length + Number(person[1]) };
  // Am Kostendokument (ADR 0522): je Position ein Punkt, nach ihrer Nummer.
  const position = /^position\.(\d+)(?:\.|$)/.exec(feld);
  if (position) return { name: `Position ${position[1]}`, rang: PUNKTE_DER_MASKE.length + 100 + Number(position[1]) };
  return { name: feldfrage(feld)?.name ?? feld, rang: PUNKTE_DER_MASKE.length + 1000 };
}

/**
 * Die offenen Punkte zu Feldern: je Zeile einer, in der Reihenfolge der Maske,
 * gleichrangige in der Reihenfolge der Felder. Rein. ADR 0417.
 */
export function offenePunkte(felder: readonly string[], sperrend: readonly string[]): Offenerpunkt[] {
  const je = new Map<string, Offenerpunkt & { rang: number; zuerst: number }>();
  felder.forEach((feld, i) => {
    const { name, rang } = punktname(feld);
    const da = je.get(name);
    if (da) {
      if (!da.felder.includes(feld)) da.felder.push(feld);
      if (sperrend.includes(feld)) da.sperrt = true;
    } else {
      je.set(name, { name, felder: [feld], sperrt: sperrend.includes(feld), rang, zuerst: i });
    }
  });
  return [...je.values()]
    .sort((a, b) => a.rang - b.rang || a.zuerst - b.zuerst)
    .map(({ name, felder: f, sperrt }) => ({ name, felder: f, sperrt }));
}

// --- Was sperrt ---------------------------------------------------------------------

/**
 * Was ein Mietvertrag zum Speichern braucht, als Namen in `felder`. Rein.
 * ADR 0318, Punkt 2: das Objekt, die Einheit und die Pflichtfelder
 * (`pflichtfelderVertrag`) nach der Wahl, die der Server kennt. Nicht dabei:
 * Vorauszahlung, Kaltmiete, Kaution, Wohnflaeche, Personen. Sie halten beim
 * Hochladen nicht an; die Vorauszahlung haelt erst die Abrechnung an.
 */
export function speicherpflichtVertrag(wahl: { objektNeu: boolean; einheitNeu: boolean }): string[] {
  return ['objekt', 'einheit', ...pflichtfelderVertrag(wahl)];
}

/**
 * Was eine eigene Abrechnung zum Ablegen braucht: das Objekt und den
 * Abrechnungszeitraum, wie `abrechnungsmaengel` in
 * lib/server/eigene-abrechnung.ts. Die Einheit darf fehlen. Gesamtkosten,
 * Vorauszahlungen, Ergebnis, Kostenarten und Schluessel sind Hinweise.
 * ADR 0318, Punkt 2.
 */
export const SPEICHERPFLICHT_ABRECHNUNG: readonly string[] = ['objekt', 'abrechnungszeitraum'];

// --- Der Mietvertrag ----------------------------------------------------------------

/**
 * Die Werte, die nach den Antworten fuer die Felder eines Vertrags gelten,
 * gleich ob nach dem Feld gerade gefragt wird. Rein. Eine Antwort gilt nur fuer
 * den Wert, der gelesen ist (der Bezug), also nur, solange so gelesen ist.
 * Damit rechnet `vertragsrueckfragen` die Einheit und die Zusammenlegung mit
 * dem beantworteten Mietbeginn, bevor feststeht, ob nach der Einheit gefragt
 * wird. Durchsicht 1, 2026-10-06.
 */
export function vertragswerteNachAntworten(
  felder: Readonly<Record<string, GemessenesFeld>>,
  antworten: Hinweisantworten,
): Map<string, string> {
  const fragen = pflichtfelderVertrag({ objektNeu: true, einheitNeu: true })
    .map((feld) => wertfrage(feld, felder[feld]?.wert, antworten));
  // Dazu das Ende (ADR 0345): Erhoehungen und Zusammenlegung rechnen mit ihm.
  if (endeUnklar(felder)) fragen.push(endefrage(felder.ende?.wert, antworten));
  return beantworteteWerte({ rueckfragen: fragen });
}

export type VertragsrueckfragenEingabe = {
  felder: Readonly<Record<string, GemessenesFeld>>;
  haus: Hausklaerung;
  /**
   * Ob die Einheit neu angelegt wird: in dem Objekt, das gilt, ist keine
   * vorgeschlagen. Null, solange das Objekt nicht feststeht; dann wird nach
   * der Bezeichnung der Einheit noch nicht gefragt.
   */
  einheitNeu: boolean | null;
  /** Was die Pruefseite braucht und keine Frage ist, als Saetze (`nichtFragbarVertrag`). */
  nichtFragbar: readonly string[];
  antworten: Hinweisantworten;
  /**
   * Die Erhoehungsschreiben, nach denen gefragt wird (`erhoehungFragbar`).
   * Die anderen zaehlt der Aufrufer in `nichtFragbar`. Issue #752.
   */
  erhoehungen?: readonly (Erhoehungsschreiben & { gilt_ab: string })[];
  /** Dieselbe Datei im Konto (Issue #436), oder null. Issue #752. */
  dieselbeDatei?: Parameters<typeof doppelfrage>[0] | null;
  /** Die weiteren Personen im Vertrag, ab der zweiten. Issue #752. */
  weitere?: readonly WeiterePerson[];
  /** Die Frage, ob es dieselbe Wohnung ist (`wohnungsfrage`), oder null. ADR 0351. */
  wohnung?: Rueckfrage | null;
  /** Die Frage, ob es ein frueherer Vertrag ist (`fruehererVertragFrage`), oder null. #913, #1150. */
  frueher?: Rueckfrage | null;
};

/**
 * Was sich beim Vertrag nicht in einer Frage klaeren laesst. Rein. Dieselben
 * Faelle, in denen die Oberflaeche bis heute den Pruefbildschirm zeigt
 * (`vertragOhneBlick` in components/pruefbildschirm.tsx). Lasse am 2026-10-06:
 * vorerst die Pruefseite, langfristig auch Fragen.
 *
 * Seit Issue #752 sind drei davon Fragen, wo sie sich fragen lassen: ein
 * Erhoehungsschreiben, dieselbe Datei und ein fehlender Name. Die Eingaben
 * hier meinen dann nur noch den Rest: `mietanpassungen` die Schreiben, die
 * sich nicht fragen lassen (`erhoehungFragbar`), `dieselbeDatei` und
 * `personenOhneNamen` einen Fall ohne Frage. `vertragsrueckfragen` setzt sie
 * so.
 */
export function nichtFragbarVertrag(v: {
  zurueckgeholt: boolean;
  mietanpassungen: number;
  inMark: boolean;
  zusammenlegung: { art: string; aendert?: boolean } | null;
  personenOhneNamen: boolean;
  lesung: boolean;
  /** Dieselbe Datei liegt schon als anderes Dokument im Konto (Issue #436). */
  dieselbeDatei?: boolean;
  /**
   * Die Einheit ist im Objekt nicht sicher erkannt, und es gibt einen
   * Kandidaten oder mehrere (`einheitHaeltAn`, Issue #740). Ob es dieselbe
   * Einheit ist, entscheidet der Vermieter auf der Pruefseite. Seit ADR 0351
   * nur noch, wenn in der Kandidatin kein anderer Vertrag steht; sonst fragt
   * die Kurzabfrage (`wohnungsfrage`), und der Aufrufer setzt hier false.
   */
  einheitUnsicher?: boolean;
  /** Ein Vertrag ueber eine Garage: seine Verbindung bestaetigt ein Mensch (ADR 0346). */
  garage?: boolean;
}): string[] {
  const gruende: string[] = [];
  if (!v.lesung) gruende.push('Der Vertrag ist nicht vollständig gelesen.');
  if (v.dieselbeDatei === true) gruende.push('Dieselbe Datei ist schon als anderes Dokument hochgeladen.');
  if (v.zurueckgeholt) gruende.push('Sie haben den Vertrag aus dem Archiv zurückgeholt.');
  if (v.mietanpassungen > 0) gruende.push('Zum Vertrag gehören Mietanpassungen, die zu bestätigen sind.');
  if (v.inMark) gruende.push('Die Beträge stehen in D-Mark.');
  if (v.zusammenlegung !== null && (v.zusammenlegung.art !== 'anhaengen' || v.zusammenlegung.aendert === true)) {
    gruende.push('Die Einheit hat schon ein Mietverhältnis, und ein Vertragsende ändert sich.');
  }
  if (v.personenOhneNamen) gruende.push('Bei einer weiteren Person fehlt der Vor- oder Nachname.');
  if (v.einheitUnsicher === true) gruende.push('Welche Einheit der Vertrag meint, ist nicht sicher erkannt.');
  if (v.garage === true) gruende.push(GARAGE_MIT_BLICK);
  return gruende;
}

/** Warum ein Garagenvertrag nicht ohne Blick uebernommen wird. Der Satz aus dem Katalog (#1322). */
export const GARAGE_MIT_BLICK = satzZu('garage_mit_blick', {});

/**
 * Die Rueckfragen zu einem gelesenen Mietvertrag. Rein. ADR 0297.
 *
 * Offene Punkte sind das Objekt, wo es nicht sicher ist, und jedes
 * Pflichtfeld (`pflichtfelderVertrag`), das nicht klar gelesen ist: Mietbeginn
 * und Name immer, die Anschrift erst nach "neu anlegen", die Bezeichnung der
 * Einheit, wenn im Objekt keine vorgeschlagen ist. Mehr haelt die Uebernahme
 * ohne Pruefbildschirm heute nicht an, und mehr wird nicht gefragt. Seit
 * Issue #752 dazu, was sie ebenso anhaelt: dieselbe Datei im Konto (zuerst),
 * ein fehlender Name einer weiteren Person und jedes Erhoehungsschreiben,
 * das sich fragen laesst. Auf Nein zur Datei kommt die Pruefseite.
 *
 * Die Pruefseite bekommt dazu jedes andere Feld, das unsicher gelesen ist,
 * und die Kaltmiete, wenn sie fehlt: dort steht es als "pruefen", alle
 * uebrigen sind vorbelegt. Sperren duerfen davon nur die Felder aus
 * `speicherpflichtVertrag` (`sperrend`, ADR 0318).
 */
export function rueckfragenZumVertrag(e: VertragsrueckfragenEingabe): Rueckfragestand {
  const fragen: Rueckfrage[] = [];
  // Dieselbe Datei zuerst: auf Nein ist der Rest ohne Belang (Issue #752).
  const doppel = doppelklaerung(e.dieselbeDatei, e.antworten);
  if (doppel.frage) fragen.push(doppel.frage);
  if (e.haus.frage) fragen.push(e.haus.frage);
  if (e.haus.folgefrage) fragen.push(e.haus.folgefrage);
  if (e.wohnung) fragen.push(e.wohnung);
  if (e.frueher) fragen.push(e.frueher);
  const nicht = [
    ...e.nichtFragbar, ...(e.haus.nicht_fragbar ? [e.haus.nicht_fragbar] : []), ...(doppel.nicht ? [doppel.nicht] : []),
    // Nein auf die Frage nach dem frueheren Vertrag: dann die Pruefseite (#913, #1150).
    ...(e.frueher?.antwort?.antwort === 'nein' ? [FRUEHER_VERNEINT] : []),
  ];

  const pflicht = pflichtfelderVertrag({ objektNeu: e.haus.objekt === null, einheitNeu: e.einheitNeu === true });
  for (const feld of pflicht) {
    if (vertragsfeldZustand(e.felder[feld]) !== 'klar') fragen.push(mitHilfe(wertfrage(feld, e.felder[feld]?.wert, e.antworten), e.felder[feld]));
  }
  // Die Namen weiterer Personen und die Erhoehungsschreiben (Issue #752). Sie
  // zaehlen wie jede Frage; auf der Pruefseite sind sie Hinweise und sperren
  // nie, weil keines davon zum Speichern noetig ist (ADR 0318).
  fragen.push(...namensfragen(e.weitere ?? [], e.antworten));
  // Was den Bestand still veraendert, wenn es unsicher gelesen ist (ADR 0345):
  // das Ende des Mietverhaeltnisses und jede weitere Person mit vollem Namen.
  // Leer gelesen ist kein Ende, und danach wird nicht gefragt.
  if (endeUnklar(e.felder)) fragen.push(endefrage(e.felder.ende?.wert, e.antworten));
  (e.weitere ?? []).forEach((p, i) => {
    if (personUnklar(p)) fragen.push(personenfrage(i + 2, `${(p.vorname ?? '').trim()} ${(p.nachname ?? '').trim()}`, e.antworten));
  });
  for (const s of e.erhoehungen ?? []) fragen.push(erhoehungsfrage(s, e.antworten));
  // Als Kaltmiete stand die Gesamtmiete da: gefragt wird mit dem Vorschlag
  // (Issue #1239). Sonst hielte eine leere Kaltmiete den Weg ohne Pruefseite
  // nicht an.
  const kalt = e.felder.kaltmiete_cent;
  if (typeof kalt?.statt_gesamtmiete === 'number' && typeof kalt.rechnerisch === 'number' && (kalt.wert === null || kalt.wert === '')) {
    fragen.push(kaltmietefrage(kalt.rechnerisch, kalt.statt_gesamtmiete, e.antworten));
  }
  // Zwei Betraege an einer Stelle (ADR 0427): gefragt wird mit beiden.
  for (const [feld, f] of Object.entries(e.felder)) {
    const zurWahl = f?.betraege_zur_wahl ?? [];
    if (zurWahl.length >= 2 && (f.wert === null || f.wert === '')) fragen.push(betragsfrage(feld, zurWahl, e.antworten));
  }
  // Unsicher gelesen, und leer nur bei der Kaltmiete: ein leeres Feld wie die
  // Kaution kann richtig sein, nach der Kaltmiete fragen die Finanzen. Seit
  // ADR 0318 ein Hinweis und keine Sperre, und gespeichert wird sie dann als
  // fehlend, nicht als 0. "Ohne Aussage" zaehlt nicht: dort fehlt nur die
  // Sicherheitszahl, etwa bei einem abgeleiteten Feld wie der Waehrung.
  // Gesetzt beim Bau (Durchsicht 1 und 2).
  const unsicher = Object.entries(e.felder)
    .filter(([feld, f]) => !pflicht.includes(feld) && (vertragsfeldZustand(f) === 'schwach'
      || (feld === 'kaltmiete_cent' && vertragsfeldZustand(f) === 'nicht_gefunden')))
    .map(([feld]) => feld);
  if (!e.felder.kaltmiete_cent && !unsicher.includes('kaltmiete_cent')) unsicher.push('kaltmiete_cent');
  const sperre = sperreVertrag(e);
  const stand = standAus(fragen, nicht, [...unsicher, ...sperre], sperre, sprungZumObjekt(e.haus));
  // Ein neues Objekt ohne Frage (ADR 0390): die Oberflaeche legt es dann an,
  // statt auf eine Antwort zu warten, die nie kommt.
  return e.haus.objekt_neu === true && e.haus.frage === null ? { ...stand, objekt_neu: true } : stand;
}

/**
 * Eine Wertfrage mit dem, was der Vorschlag dazu weiss (ADR 0390, Issue
 * #911): bei der Postleitzahl der Vorschlag aus einem anderen Dokument
 * derselben Anschrift, bei der Lage die Seiten zur Wahl, wenn sie offen ist,
 * mit eigenem Satz. Der Bezug bleibt der der Wertfrage. Rein.
 */
function mitHilfe(frage: Rueckfrage, feld: GemessenesFeld | undefined): Rueckfrage {
  if (frage.feld === 'objekt_plz' && feld?.vorschlag_aus_dokument) {
    return { ...frage, vorschlag: feld.vorschlag_aus_dokument };
  }
  // Die Lage nimmt dazu die Angabe „das ganze Haus ist vermietet“ an
  // (ADR 0507, Punkt 4). Gespeichert wird sie nicht als Wert dieser Frage,
  // sondern als Angabe (lib/server/ganzes-haus.ts); danach ist die
  // Bezeichnung klar, und die Frage steht nicht mehr da.
  const lage = frage.feld === 'einheit_bezeichnung'
    ? { ...frage, antworten: [...frage.antworten, ANTWORT_GANZES_HAUS] } : frage;
  if (frage.feld === 'einheit_bezeichnung' && (feld?.seite_offen?.length ?? 0) >= 2) {
    const seiten = feld!.seite_offen!;
    const liste = seiten.length === 2 ? `${seiten[0]} oder ${seiten[1]}` : `${seiten.slice(0, -1).join(', ')} oder ${seiten.at(-1)}`;
    return { ...lage, seiten: [...seiten], satz: satzZu('lage_seite_offen', { lage: frage.gelesen, seiten: liste }) };
  }
  return lage;
}

/**
 * Was beim Vertrag auf der Pruefseite sperrt, solange es leer ist. Rein.
 * ADR 0318, Punkt 2, mit der Wahl, die der Server kennt.
 *
 * - **Steht das Objekt nicht fest** (`haus.objekt` undefined: die Frage ist
 *   offen, oder es laesst sich nicht fragen), sperrt `objekt`.
 * - **Entsteht ein neues Objekt** (nach "neu anlegen", oder ohne jeden
 *   Kandidaten, `objekt_neu`), sperrt jede Angabe der Anschrift, die nicht
 *   klar gelesen ist.
 * - **Steht die Einheit nicht fest** (`einheitNeu` null, weil das Objekt
 *   offen ist), sperrt `einheit`, und die Bezeichnung, wenn sie nicht klar
 *   gelesen ist: es kann eine neue Einheit werden. Bei einer neuen Einheit
 *   sperrt die Bezeichnung ebenso.
 * - Mietbeginn und Name immer, wenn sie nicht klar gelesen sind.
 *
 * Was klar gelesen ist, steht vorbelegt da und sperrt deshalb nie; es steht
 * hier nicht. Waehlt der Vermieter auf der Seite ein vorhandenes Objekt oder
 * eine vorhandene Einheit, entfallen Anschrift oder Bezeichnung wieder; das
 * weiss nur die Seite.
 */
function sperreVertrag(e: VertragsrueckfragenEingabe): string[] {
  const objektOffen = e.haus.objekt === undefined;
  const objektNeu = e.haus.objekt === null || e.haus.objekt_neu === true;
  const einheitOffen = e.einheitNeu === null && !objektNeu;
  const einheitNeu = e.einheitNeu === true || e.einheitNeu === null || objektNeu;
  return [
    ...(objektOffen ? ['objekt'] : []),
    ...(einheitOffen ? ['einheit'] : []),
    ...pflichtfelderVertrag({ objektNeu, einheitNeu }).filter((feld) => vertragsfeldZustand(e.felder[feld]) !== 'klar'),
  ];
}

// --- Die eigene Abrechnung ------------------------------------------------------------

/** Die Werte einer eigenen Abrechnung, nach denen gefragt werden kann, wie gelesen (Cent, JJJJ-MM-TT). */
export type GeleseneEckwerte = {
  zeitraum_von: string | null;
  zeitraum_bis: string | null;
  gesamtkosten: number | null;
  vorauszahlung: number | null;
  saldo: number | null;
};

export type AbrechnungsrueckfragenEingabe = {
  /**
   * Warum sie nicht ohne Karte uebernommen ist, mit den Namen aus
   * `EigeneAbrechnungNachLesen.karte_gruende`, ohne die beiden des Wartens
   * ('blaetter_ungelesen', 'station_nicht_fertig'): wer wartet, fragt noch nicht.
   */
  gruende: readonly string[];
  haus: Hausklaerung;
  gelesen: GeleseneEckwerte;
  /** Die Summe der Zeilen aus der Rechenprobe (`saldoprobe.summeCent`), oder null. */
  summeZeilenCent: number | null;
  antworten: Hinweisantworten;
  /**
   * Dieselbe Datei im Konto, wenn `gruende` 'dieselbe_datei' traegt. Dann eine
   * Frage statt der Pruefseite (Issue #752). Fehlt sie, bleibt es bei der
   * Pruefseite: ohne das andere Dokument laesst sich nicht fragen.
   */
  dieselbeDatei?: Parameters<typeof doppelfrage>[0] | null;
};

const WERTGRUENDE = ['abrechnungszeitraum', 'gesamtkosten', 'vorauszahlung', 'saldo'] as const;

/** Die Saetze zu den Gruenden, die keine Frage sind. */
const NICHT_FRAGBAR_ABRECHNUNG: Readonly<Record<string, string>> = {
  positionen: 'Auf der Abrechnung ist keine Kostenart gelesen.',
  rechenprobe: 'Die Beträge gehen nicht auf: die Kosten minus die Vorauszahlungen ergeben nicht das Ergebnis.',
  gesamtkosten_unstimmig: 'Die Gesamtkosten minus die Vorauszahlungen ergeben nicht das Ergebnis.',
  dieselbe_datei: 'Dieselbe Datei ist schon als anderes Dokument hochgeladen.',
  abrechnung_schon_da: 'Diese Abrechnung ist schon übernommen.',
  uebernahme_abgewiesen: 'Die Abrechnung ließ sich nicht von selbst übernehmen.',
};

/**
 * Die beiden Gegenproben (ADR 0279) mit den Werten, die nach den Antworten
 * gelten. Haengt eine an einem Wert, nach dem gefragt wird, entscheidet sie
 * erst, wenn er beantwortet ist: ein unsicher gelesenes Ergebnis laesst die
 * Rechenprobe oft gerade deshalb scheitern. Steht sie dann noch quer, oder
 * haengt sie an keinem gefragten Wert, ist sie nicht fragbar. Rein.
 */
function gegenproben(e: AbrechnungsrueckfragenEingabe, wertfragen: readonly Rueckfrage[]): string[] {
  const gilt = (feld: 'gesamtkosten' | 'vorauszahlung' | 'saldo'): number | null => {
    const f = wertfragen.find((w) => w.feld === feld);
    if (f?.antwort?.antwort === 'anders' && f.antwort.wert !== null) return Number(f.antwort.wert);
    return e.gelesen[feld];
  };
  const proben: { grund: string; haengt: readonly string[]; stimmt: () => boolean | null }[] = [
    {
      grund: 'rechenprobe', haengt: ['vorauszahlung', 'saldo'],
      stimmt: () => {
        const vz = gilt('vorauszahlung');
        const saldo = gilt('saldo');
        return e.summeZeilenCent === null || vz === null || saldo === null ? null : e.summeZeilenCent - vz === saldo;
      },
    },
    {
      grund: 'gesamtkosten_unstimmig', haengt: ['gesamtkosten', 'vorauszahlung', 'saldo'],
      stimmt: () => {
        const g = gilt('gesamtkosten');
        return g === null ? null : gesamtkostenStimmig(g, gilt('vorauszahlung'), gilt('saldo'));
      },
    },
  ];
  const gruende: string[] = [];
  for (const p of proben) {
    const gefragt = wertfragen.filter((w) => p.haengt.includes(w.feld));
    const schlug = e.gruende.includes(p.grund);
    if (gefragt.length === 0) {
      if (schlug) gruende.push(NICHT_FRAGBAR_ABRECHNUNG[p.grund]);
      continue;
    }
    if (gefragt.some((w) => w.antwort === null)) continue;
    const ergebnis = p.stimmt();
    if (ergebnis === false || (ergebnis === null && schlug)) gruende.push(NICHT_FRAGBAR_ABRECHNUNG[p.grund]);
  }
  return gruende;
}

/**
 * Die Rueckfragen zu einer gelesenen eigenen Abrechnung. Rein. ADR 0297.
 *
 * Offene Punkte sind das Objekt (`HAUSGRUENDE`), der Abrechnungszeitraum und
 * die drei Zahlen des Satzes, soweit sie die Uebernahme anhalten
 * (`unsicheresDerAbrechnung`), und seit Issue #752 dieselbe Datei im Konto,
 * wenn der Aufrufer das andere Dokument nennt (`dieselbeDatei`). Die Gegenproben entscheiden nach den Antworten
 * (`gegenproben`). Alles andere ist nicht fragbar, auch ein Grund, den diese
 * Regel nicht kennt: im Zweifel die Pruefseite. Dort sperren nur Objekt und
 * Zeitraum (`SPEICHERPFLICHT_ABRECHNUNG`, ADR 0318); die drei Zahlen sind ein
 * Hinweis. Den Weg ohne Blick halten sie weiter an (ADR 0279, Fassung A).
 */
export function rueckfragenZurAbrechnung(e: AbrechnungsrueckfragenEingabe): Rueckfragestand {
  const fragen: Rueckfrage[] = [];
  const doppel = doppelklaerung(e.gruende.includes('dieselbe_datei') ? e.dieselbeDatei : null, e.antworten);
  if (doppel.frage) fragen.push(doppel.frage);
  if (e.haus.frage) fragen.push(e.haus.frage);
  const nicht: string[] = e.haus.nicht_fragbar ? [e.haus.nicht_fragbar] : [];
  if (doppel.nicht) nicht.push(doppel.nicht);

  const wertfragen: Rueckfrage[] = [];
  for (const feld of WERTGRUENDE) {
    if (!e.gruende.includes(feld)) continue;
    const gelesen = feld === 'abrechnungszeitraum'
      ? (e.gelesen.zeitraum_von && e.gelesen.zeitraum_bis ? `${e.gelesen.zeitraum_von}/${e.gelesen.zeitraum_bis}` : null)
      : e.gelesen[feld];
    wertfragen.push(wertfrage(feld, gelesen, e.antworten));
  }
  fragen.push(...wertfragen);

  for (const grund of e.gruende) {
    if (HAUSGRUENDE.has(grund) || (WERTGRUENDE as readonly string[]).includes(grund)) continue;
    if (grund === 'rechenprobe' || grund === 'gesamtkosten_unstimmig') continue;
    if (grund === 'dieselbe_datei' && doppel.frage !== null) continue;
    const satz = NICHT_FRAGBAR_ABRECHNUNG[grund] ?? 'Die Abrechnung braucht eine Durchsicht.';
    if (!nicht.includes(satz)) nicht.push(satz);
  }
  for (const satz of gegenproben(e, wertfragen)) if (!nicht.includes(satz)) nicht.push(satz);
  // Steht das Objekt nicht fest, sperrt es, auch wenn sich nicht danach
  // fragen laesst (keine Anschrift gelesen, Bestand nicht lesbar, "keines
  // davon"). Der Zeitraum sperrt, wenn er nicht klar gelesen ist; dann steht
  // er schon als Frage in `felder`. ADR 0318.
  const objektOffen = e.haus.objekt === undefined && e.gruende.some((g) => HAUSGRUENDE.has(g));
  return standAus(fragen, nicht, objektOffen ? ['objekt'] : [], SPEICHERPFLICHT_ABRECHNUNG, sprungZumObjekt(e.haus), 'abrechnung');
}

// --- Das Kostendokument (ADR 0522, ADR 0523, Issue #1742) -----------------------------

/**
 * Das Objekt eines Kostendokuments, das unter keinem liegt. Rein. ADR 0522,
 * Punkt 2.
 *
 * Gefragt wird nur mit einem Kandidaten aus der Erkennung (ADR 0294): dem
 * naechstliegenden, oder mehreren. Ohne Kandidaten, ohne gelesene Anschrift
 * oder ohne eigene Objekte ist es nicht fragbar; eine Wahl aus allen Objekten
 * ohne Ausweg verleitet dazu, irgendeines zu nehmen (ADR 0297, Folgen der
 * ersten Durchsicht). Antworten `dieses` mit dem Objekt oder `keines`, und
 * `keines` fuehrt auf die Maske. `anschrift` ist die gelesene Anschrift in
 * einer Zeile (`BelegentwurfStand.gelesene_anschrift`), der Bezug.
 */
export function hausklaerungRechnung(
  erkennung: Hauserkennung | null | undefined,
  anschrift: string | null | undefined,
  haeuser: readonly Objektwahl[] | null,
  antworten: Hinweisantworten,
): Hausklaerung {
  const leer = { frage: null, folgefrage: null, ist_weg: undefined, objekt: undefined };
  if (haeuser === null) return { ...leer, nicht_fragbar: OBJEKTE_NICHT_LESBAR };
  if (haeuser.length === 0 || (erkennung && erkennung.antwort !== 'mehrere' && erkennung.kandidat === null)) {
    return { ...leer, nicht_fragbar: satzZu('dokument_ohne_passendes_objekt', {}) };
  }
  if (!erkennung) return { ...leer, nicht_fragbar: satzZu('dokument_ohne_anschrift', {}) };
  const kandidat = erkennung.antwort === 'mehrere' ? null : nameVon(erkennung.kandidat, haeuser);
  const bezug = (anschrift ?? '-').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\|/g, '/') || '-';
  const frage = hausfrage(
    `dokument@${bezug}`,
    { satz: satzZu('objekt_des_dokuments_frage', { objekt: kandidat?.name ?? null }), begruendung: erkennung.satz },
    kandidat, auswahlMit([...new Set([erkennung.kandidat, ...erkennung.kandidaten])], haeuser), erkennung, false, antworten,
  );
  if (frage.antwort?.antwort === 'keines') {
    return { ...leer, frage, nicht_fragbar: satzZu('dokument_zu_keinem_objekt', {}) };
  }
  return { ...leer, frage, objekt: frage.antwort === null ? undefined : frage.antwort.wert, nicht_fragbar: null };
}

/** Eine fehlende Seite, wie `fehlendeSeiteZu` sie als Hinweis nennt: Schluessel der Luecke und Satz. */
export type Seitenluecke = { schluessel: string; text: string };

/**
 * Die Frage zu einer fehlenden Seite (ADR 0523). Rein. `so_uebernehmen` ist
 * das Wegklicken der Luecke und wird nicht hier gespeichert: danach steht
 * kein Hinweis mehr da, und die Frage stellt sich nicht mehr. `nachreichen`
 * steht am Kopf und haelt an.
 */
export function seitenfrage(l: Seitenluecke, antworten: Hinweisantworten): Rueckfrage {
  const schluessel = `rueckfrage_seiten|${l.schluessel.replace(/\|/g, '/')}`;
  const antwort = gueltigeAntwort(antwortZu(antworten, schluessel), ['nachreichen'], (a) => a.wert === null);
  return {
    schluessel,
    art: 'rueckfrage_seiten',
    feld: 'seiten',
    satz: satzZu('seiten_fehlen_frage', {}),
    begruendung: l.text,
    gelesen: null,
    form: null,
    kandidat: null,
    auswahl: [],
    abweichungen: [],
    berichtigen: false,
    antworten: RUECKFRAGEANTWORTEN.rueckfrage_seiten,
    antwort,
    zaehlt: true,
    ...(antwort !== null ? { haelt: true as const } : {}),
  };
}

/** Ein anderes Dokument, das aussieht wie dieses (`sucheDoppel`), so viel die Frage braucht. */
export type Doppelkandidat = {
  beleg_id: string; lieferant: string | null; rechnungsdatum: string | null; bruttobetrag_cent: number;
};

/** Der Doppelverdacht als Frage (ADR 0522, Punkt 2). Rein. `ja` heisst dasselbe Dokument. */
export function doppelverdachtfrage(andere: readonly Doppelkandidat[], antworten: Hinweisantworten): Rueckfrage {
  const sortiert = [...andere].sort((a, b) => a.beleg_id.localeCompare(b.beleg_id));
  const erstes = sortiert[0];
  const satz = satzZu('doppelverdacht_frage', {
    lieferant: erstes?.lieferant ?? null,
    datum: erstes?.rechnungsdatum ? datumText(erstes.rechnungsdatum) : null,
    betrag: erstes ? `${centZuEuro(erstes.bruttobetrag_cent)} €` : null,
  });
  return janeinfrage(
    'rueckfrage_doppelverdacht', sortiert.map((a) => a.beleg_id).join(','), 'doppelverdacht', satz, erstes?.beleg_id ?? null, antworten,
  );
}

export type RechnungsrueckfragenEingabe = {
  /**
   * Warum das Dokument nicht ohne Karte uebernommen ist: die Schluessel aus
   * `Belegvorbelegung.unklar`, dazu, was die Uebernahme ohne Karte sonst
   * anhaelt (`seiten_fehlen`, `dieselbe_datei`, `doppelverdacht`,
   * `entwurf_gespeichert`, `keine_vorbelegung`). Ist das Objekt beantwortet,
   * kommen die uebrigen aus der Vorbelegung mit diesem Objekt.
   */
  gruende: readonly string[];
  /** Die Vorbelegung, aus der gelesen ist; null ohne. */
  vorbelegung: Pick<Belegvorbelegung, 'entwurf' | 'zeilen'> | null;
  haus: Hausklaerung;
  /** Die Luecke, die die Uebernahme anhaelt, oder null. */
  seiten?: Seitenluecke | null;
  dieselbeDatei?: Parameters<typeof doppelfrage>[0] | null;
  /** Die anderen Dokumente des Doppelverdachts, gesucht mit den Werten nach den Antworten. */
  doppel?: readonly Doppelkandidat[];
  /** Die Mietverhaeltnisse des Objekts fuer die Vertragslage (ADR 0482); leer: wie gelesen. */
  vertragsbestand?: readonly Vertragsmietverhaeltnis[];
  /** Die eine Einheit des Objekts (ADR 0496), oder null. */
  einzigeEinheit?: string | null;
  /** Die Kostenarten, deren Rueckfrage an diesem Beleg entfaellt (ADR 0495, Punkt 5). */
  erlassen?: readonly string[];
  antworten: Hinweisantworten;
};

/** Der Stand und die Vorbelegung nach den Antworten, die bis jetzt gegeben sind. */
export type Rechnungsrueckfragen = { stand: Rueckfragestand; entwurf: Belegentwurf | null };

/** Was ein Kostendokument zum Bestaetigen braucht (`maengelMitKennung`), als Namen wie in `unklar`. ADR 0318. */
function speicherpflichtRechnung(feld: string): boolean {
  return ['objekt', 'lieferant', 'rechnungsdatum', 'bruttobetrag', 'positionen'].includes(feld)
    || /^position\.\d+\.(kostenart|betrag|zeitraum)$/.test(feld);
}

/** Der Satz zu einem Grund, der an einem Kostendokument keine Frage ist. ADR 0522, Punkt 3. */
function nichtFragbarRechnung(grund: string): string {
  const position = /^position\.(\d+)\./.exec(grund);
  if (grund === 'positionen') return satzZu('keine_position_gelesen', {});
  if (grund === 'dokumentart') return satzZu('art_nicht_sicher', {});
  if (grund === 'summe.umlegbar' || grund === 'summe.gesamt') return satzZu('summen_der_abschnitte', {});
  if (grund === 'entwurf_gespeichert') return satzZu('entwurf_gespeichert', {});
  if (grund === 'keine_vorbelegung') return satzZu('keine_vorbelegung', {});
  if (grund === 'dieselbe_datei') return NICHT_FRAGBAR_ABRECHNUNG.dieselbe_datei;
  if (position && grund.endsWith('.umlageschluessel')) return satzZu('schluessel_aus_abschnitt', { position: Number(position[1]) });
  return satzZu('dokument_braucht_durchsicht', {});
}

/** Der Wert einer beantworteten Wertfrage: der gelesene bei `stimmt`, sonst der genannte. */
function wertDerAntwort(f: Rueckfrage): string | null {
  if (f.antwort === null) return null;
  return f.antwort.antwort === 'stimmt' ? f.gelesen : f.antwort.wert;
}

/** Aus einer Position der Vorbelegung die Angaben, die eine neue Kostenart nicht mehr traegt. */
function mitNeuerKostenart(p: PositionEntwurf, z: VorbelegteZeile | undefined, code: string): {
  p: PositionEntwurf; z: VorbelegteZeile | undefined;
} {
  const zeile = z === undefined ? undefined : (() => {
    const ohne: VorbelegteZeile = { ...z, warum: null, kandidaten: [] };
    delete ohne.kostenart_aus;
    delete ohne.kostenart_gemerkt;
    if (p.kostenart_code !== code) delete ohne.vertragslage;
    return ohne;
  })();
  if (p.kostenart_code === code) return { p, z: zeile };
  const k = kostenartImKatalog(code);
  // Was das Blatt als nicht umlegbar fuehrt, bleibt beim Blatt (ADR 0319).
  const vomBlatt = z?.eingeklappt === true && p.umlageschluessel === 'nicht_umlagefaehig';
  // Eine Einheit aus der Rechnung (ADR 0475) bleibt nur bei einer schlicht
  // umlagefaehigen Kostenart; sonst entscheidet erst eine Antwort.
  const direkt = p.umlageschluessel === 'direktzuordnung' && k?.umlagefaehigkeit === 'ja' && !brauchtEigeneKlausel(code);
  // Eine gewaehlte Kostenart traegt denselben Stempel wie eine gelesene,
  // etwa die Rohrreinigung „nicht umlegbar“ (ADR 0522, Punkt 5).
  return {
    p: mitStempelDerKostenart({
      ...p,
      kostenart_code: code,
      umlageschluessel: vomBlatt ? 'nicht_umlagefaehig' : direkt ? 'direktzuordnung' : null,
      einheit_id: direkt ? p.einheit_id : null,
      klaerung_antwort: vomBlatt && hatRueckfrage(code) ? 'nicht_umlagefaehig' : null,
    }),
    z: zeile,
  };
}

/**
 * Die Rueckfragen zu einem gelesenen Kostendokument. Rein. ADR 0522 und
 * ADR 0523, dieselbe Regel wie `rueckfragenZurAbrechnung`.
 *
 * Die offenen Punkte kommen aus `gruende`. Nacheinander, weil eine Antwort
 * den naechsten Punkt bestimmen kann: Objekt, Werte und Kostenart zuerst;
 * mit den Antworten darauf die Rueckfrage zur Umlegbarkeit; mit der Antwort
 * darauf die Vertragsfrage. Jede Antwort wirkt auf die Vorbelegung, bevor der
 * naechste Punkt gesucht wird. Zum Schluss die Gegenprobe der Betraege.
 *
 * `entwurf` ist die Vorbelegung mit allen Antworten, die bis jetzt gelten;
 * uebernommen wird sie nur bei `ohne_pruefseite`. Gerechnet wird nicht, nur
 * ersetzt und in ganzen Cent verglichen.
 */
export function rueckfragenZurRechnung(e: RechnungsrueckfragenEingabe): Rechnungsrueckfragen {
  const fragen: Rueckfrage[] = [];
  const nicht: string[] = [];
  const weitere: string[] = [];
  const nimmNicht = (satz: string, feld: string | null = null) => {
    if (!nicht.includes(satz)) nicht.push(satz);
    if (feld !== null && !weitere.includes(feld)) weitere.push(feld);
  };
  const gruende = new Set(e.gruende);

  // Was vor den Angaben steht: dieselbe Datei, der Doppelverdacht, die Seiten, das Objekt.
  const doppel = doppelklaerung(gruende.has('dieselbe_datei') ? e.dieselbeDatei : null, e.antworten);
  if (doppel.frage) fragen.push(doppel.frage);
  if (doppel.nicht) nimmNicht(doppel.nicht);
  if (gruende.has('dieselbe_datei') && !doppel.frage) nimmNicht(nichtFragbarRechnung('dieselbe_datei'));
  if (gruende.has('doppelverdacht')) {
    if ((e.doppel ?? []).length > 0) {
      const f = doppelverdachtfrage(e.doppel ?? [], e.antworten);
      fragen.push(f);
      if (f.antwort?.antwort === 'ja') nimmNicht(satzZu('doppelverdacht_bejaht', {}));
    } else {
      nimmNicht(nichtFragbarRechnung('doppelverdacht'));
    }
  }
  if (gruende.has('seiten_fehlen')) {
    if (e.seiten) fragen.push(seitenfrage(e.seiten, e.antworten));
    else nimmNicht(nichtFragbarRechnung('seiten_fehlen'));
  }
  if (gruende.has('objekt')) {
    if (e.haus.frage) fragen.push(e.haus.frage);
    if (e.haus.nicht_fragbar) nimmNicht(e.haus.nicht_fragbar, 'objekt');
  }
  for (const g of ['entwurf_gespeichert', 'keine_vorbelegung']) if (gruende.has(g)) nimmNicht(nichtFragbarRechnung(g));

  const v0 = e.vorbelegung;
  if (v0 === null) {
    if (!gruende.has('keine_vorbelegung') && !gruende.has('entwurf_gespeichert')) nimmNicht(nichtFragbarRechnung('keine_vorbelegung'));
    return { stand: rechnungsstand(fragen, nicht, weitere, e.haus), entwurf: null };
  }
  let positionen = v0.entwurf.positionen.map((p) => ({ ...p }));
  let zeilen: VorbelegteZeile[] = v0.zeilen.map((z) => ({ ...z }));
  const kopf = { ...v0.entwurf };
  if (e.haus.objekt !== undefined && e.haus.objekt !== null) kopf.objekt_id = e.haus.objekt;

  // --- Die Werte --------------------------------------------------------------------
  const einzigeMitRechnungsbetrag = positionen.length === 1 && zeilen[0]?.betrag_aus === 'rechnungsbetrag';
  // Die Gegenprobe laesst sich nach der Antwort nur rechnen, wenn jede
  // Position einen gelesenen Zeilenbetrag traegt, auch ein gelesener Nachlass
  // (ADR 0522, Punkt 6 und Folgen). Sonst wird nach keinem Betrag gefragt.
  const zeilenGelesen = positionen.length > 0 && positionen.every((p, i) => {
    const z = zeilen[i];
    return z?.betrag_aus === 'zeile' && z.summe === undefined && z.nachlass?.gerechnet !== true
      && z.nachlass?.aus_zeile === undefined && p.betrag_cent !== null && Number.isInteger(p.betrag_cent);
  });
  const summeGelesen = zeilenGelesen ? positionen.reduce((s, p) => s + (p.betrag_cent as number), 0) : null;
  // Ergeben die gelesenen Zeilen den unsicheren Rechnungsbetrag, haengen sie an
  // ihm, und nur er wird gefragt (ADR 0522, Punkt 6; ADR 0492, Punkt 3).
  const haengenAmBrutto = gruende.has('bruttobetrag') && summeGelesen !== null && summeGelesen === v0.entwurf.bruttobetrag_cent;
  const betragOffen = positionen.map((_, i) => gruende.has(`position.${i + 1}.betrag`));
  const betragGefragt = gruende.has('bruttobetrag') || betragOffen.some((x) => x);

  const wertfragen: Rueckfrage[] = [];
  for (const feld of ['lieferant', 'rechnungsdatum'] as const) {
    if (gruende.has(feld)) wertfragen.push(wertfrageMit(feld, FELDFRAGEN_RECHNUNG[feld], v0.entwurf[feld], e.antworten));
  }
  if (betragGefragt && !einzigeMitRechnungsbetrag && !zeilenGelesen) {
    // Nicht zu pruefen: die Maske, mit dem genauen Grund, wo einer da ist.
    let genannt = false;
    positionen.forEach((_, i) => {
      const n = i + 1;
      const z = zeilen[i];
      const gerechnet = z?.betrag_aus === 'netto_auf_rechnungsbetrag' || z?.betrag_aus === 'messdienst'
        || z?.nachlass?.gerechnet === true || z?.nachlass?.aus_zeile !== undefined;
      if (betragOffen[i] && gerechnet) {
        nimmNicht(satzZu('betrag_gerechnet', { position: n }), `position.${n}.betrag`);
        genannt = true;
      } else if (betragOffen[i]) {
        weitere.push(`position.${n}.betrag`);
      }
    });
    if (gruende.has('bruttobetrag')) weitere.push('bruttobetrag');
    if (!genannt) nimmNicht(satzZu('betraege_nicht_pruefbar', {}));
  } else if (betragGefragt) {
    const f = wertfrageMit('bruttobetrag', FELDFRAGEN_RECHNUNG.bruttobetrag, v0.entwurf.bruttobetrag_cent, e.antworten,
      einzigeMitRechnungsbetrag ? [1] : undefined);
    if (gruende.has('bruttobetrag') || einzigeMitRechnungsbetrag) {
      wertfragen.push(einzigeMitRechnungsbetrag ? { ...f, positionen: [1] } : f);
    }
    if (!einzigeMitRechnungsbetrag && !haengenAmBrutto) {
      positionen.forEach((p, i) => {
        if (!betragOffen[i]) return;
        const n = i + 1;
        const name = `Betrag von Position ${n}`;
        const q = wertfrageMit(`position.${n}.betrag`, { name, form: 'cent', vorzeichen: true, leer: `Wie hoch ist der ${name}?` },
          p.betrag_cent, e.antworten, [n]);
        wertfragen.push({ ...q, positionen: [n] });
      });
    }
  }
  // Zusammengefasst wird nur ein Zeitraum, der an allen Positionen gleich und
  // ganz gelesen ist; ungelesene und halb gelesene je einzeln (ADR 0522, Folgen).
  const zeitraeume = new Map<string, { gelesen: string | null; ns: number[] }>();
  positionen.forEach((p, i) => {
    const n = i + 1;
    if (!gruende.has(`position.${n}.zeitraum`)) return;
    const gelesen = p.leistungszeitraum_von && p.leistungszeitraum_bis ? `${p.leistungszeitraum_von}/${p.leistungszeitraum_bis}` : null;
    const gruppe = gelesen === null ? `!${n}` : gelesen;
    const da = zeitraeume.get(gruppe);
    if (da) da.ns.push(n);
    else zeitraeume.set(gruppe, { gelesen, ns: [n] });
  });
  for (const { gelesen, ns } of zeitraeume.values()) {
    const name = positionen.length === 1 || ns.length === positionen.length ? 'Leistungszeitraum'
      : ns.length === 1 ? `Leistungszeitraum von Position ${ns[0]}` : `Leistungszeitraum von ${ns.length} Positionen`;
    const f = wertfrageMit(`position.${ns[0]}.zeitraum`, { name, form: 'zeitraum', leer: 'Welchen Zeitraum betrifft das Dokument?' },
      gelesen, e.antworten, ns);
    wertfragen.push({ ...f, positionen: ns });
  }
  fragen.push(...wertfragen);
  for (const f of wertfragen) {
    const w = wertDerAntwort(f);
    if (w === null) continue;
    if (f.feld === 'lieferant') kopf.lieferant = w;
    else if (f.feld === 'rechnungsdatum') kopf.rechnungsdatum = w;
    else if (f.feld === 'bruttobetrag') {
      kopf.bruttobetrag_cent = Number(w);
      if (einzigeMitRechnungsbetrag) positionen[0] = { ...positionen[0], betrag_cent: Number(w) };
    } else if (f.feld.endsWith('.betrag')) {
      const i = (f.positionen ?? [])[0] - 1;
      positionen[i] = { ...positionen[i], betrag_cent: Number(w) };
    } else if (f.feld.endsWith('.zeitraum')) {
      const [von, bis] = w.split('/');
      for (const n of f.positionen ?? []) positionen[n - 1] = { ...positionen[n - 1], leistungszeitraum_von: von, leistungszeitraum_bis: bis };
    }
  }

  // --- Die Kostenart (Lasse 1: eine Frage je offener Kostenart) --------------------
  const offeneKostenart = new Set<number>();
  const nurUmlegbarkeit: number[] = [];
  const gruppen = new Map<string, number[]>();
  positionen.forEach((p, i) => {
    const n = i + 1;
    if (!gruende.has(`position.${n}.kostenart`)) return;
    const z = zeilen[i];
    const eintrag = p.kostenart_code === null ? undefined : kostenartImKatalog(p.kostenart_code);
    const kandidaten = [...(z?.kandidaten ?? [])].sort();
    const artOffen = eintrag === undefined || (z?.warum ?? null) !== null || kandidaten.length > 0;
    if (!artOffen) {
      nurUmlegbarkeit.push(n);
      return;
    }
    const code = eintrag === undefined ? null : p.kostenart_code;
    const schluessel = code !== null ? `k:${code}` : kandidaten.length > 0 ? `c:${kandidaten.join(',')}` : `p:${n}`;
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), n]);
  });
  for (const ns of gruppen.values()) {
    const erste = ns[0] - 1;
    const p = positionen[erste];
    const z = zeilen[erste];
    const code = p.kostenart_code !== null && kostenartImKatalog(p.kostenart_code) !== undefined ? p.kostenart_code : null;
    const kandidaten = [...(z?.kandidaten ?? [])].sort();
    // Der Bezug nennt, was gelesen ist: je Position auch der Wortlaut der
    // Zeile, damit eine Antwort nach neuem Lesen nicht an einer anderen
    // Zeile gilt (ADR 0522, Folgen).
    const zeilenbezug = ns.map((n) => `${n}:${suchform(zeilen[n - 1]?.wortlaut ?? '').replace(/[|,:]/g, ' ')}`).join(',');
    const schluessel = `rueckfrage_kostenart|${code ?? '-'}|${kandidaten.join(',')}|${zeilenbezug}`;
    const erlaubt: readonly string[] = code === null ? ['anders'] : RUECKFRAGEANTWORTEN.rueckfrage_kostenart;
    const antwort = gueltigeAntwort(antwortZu(e.antworten, schluessel), erlaubt,
      (a) => (a.antwort === 'stimmt' ? a.wert === null : a.wert !== null && kostenartImKatalog(a.wert) !== undefined));
    const frage: Rueckfrage = {
      schluessel,
      art: 'rueckfrage_kostenart',
      feld: `position.${ns[0]}.kostenart`,
      satz: satzZu('kostenart_frage', {
        kostenart: code === null ? null : kostenartImKatalog(code)!.bezeichnung,
        wortlaut: ns.length === 1 ? z?.wortlaut ?? null : null,
        anzahl: ns.length,
      }),
      begruendung: z?.warum ?? null,
      gelesen: code,
      form: null,
      kandidat: null,
      auswahl: [],
      abweichungen: [],
      berichtigen: false,
      antworten: erlaubt,
      antwort,
      zaehlt: true,
      positionen: ns,
      kandidaten,
    };
    fragen.push(frage);
    const neu = antwort === null ? null : antwort.antwort === 'stimmt' ? code : antwort.wert;
    for (const n of ns) {
      if (neu === null) {
        offeneKostenart.add(n);
        continue;
      }
      const r = mitNeuerKostenart(positionen[n - 1], zeilen[n - 1], neu);
      positionen[n - 1] = r.p;
      if (r.z !== undefined) zeilen[n - 1] = r.z;
    }
  }

  // Was die Vorbelegung an einer Kostenart setzt, auch an einer beantworteten:
  // den Schluessel des nie Umlagefaehigen (ADR 0495, Punkt 1) und die
  // Rueckfrage bei `nicht_umlagefaehig` oder selbst gewaehlter Wartung
  // (Punkte 2 und 5). Dann die Vertragslage mit der Kostenart von jetzt.
  const erlassen = e.erlassen ?? [];
  const nachRegeln = () => {
    positionen = positionen.map((p, i) => {
      if (offeneKostenart.has(i + 1) || p.kostenart_code === null) return p;
      const nie = p.umlageschluessel === null ? nieUmlagefaehigerSchluessel(p.kostenart_code) : null;
      const mit = nie === null ? p : { ...p, umlageschluessel: nie, einheit_id: null };
      const antwort = antwortDerPosition(mit, erlassen);
      return antwort === (mit.klaerung_antwort ?? null) ? mit : { ...mit, klaerung_antwort: antwort };
    });
    if ((e.vertragsbestand ?? []).length > 0) {
      const v = mitVertragslage(
        { entwurf: { ...kopf, positionen }, zeilen } as Belegvorbelegung,
        e.vertragsbestand ?? [], kopf.rechnungsdatum, (e.einzigeEinheit ?? null) !== null,
      );
      positionen = v.entwurf.positionen.map((p, i) => (offeneKostenart.has(i + 1) ? positionen[i] : p));
      zeilen = v.zeilen.map((z, i) => (offeneKostenart.has(i + 1) ? zeilen[i] : z));
    }
  };
  nachRegeln();

  // --- Die Umlegbarkeit (Lasse 4) -----------------------------------------------------
  const lageZu = (i: number) => {
    const lage = zeilen[i]?.vertragslage;
    return lage !== undefined && lage.kostenart_code === positionen[i].kostenart_code ? lage : undefined;
  };
  const umlegbar = new Map<string, number[]>();
  const vorbelegt: number[] = [];
  positionen.forEach((p, i) => {
    const n = i + 1;
    if (offeneKostenart.has(n) || p.kostenart_code === null || !hatRueckfrage(p.kostenart_code)) return;
    if ((lageZu(i)?.vorschlag ?? null) !== null) return;
    if ((p.klaerung_antwort ?? null) !== null) {
      // Die Vorbelegung hat die Rueckfrage schon beantwortet; haelt sie trotzdem
      // an, gibt es nichts zu fragen (ADR 0522, Offene Punkte).
      if (nurUmlegbarkeit.includes(n) && p.klaerung_antwort === 'nicht_umlagefaehig') vorbelegt.push(n);
      return;
    }
    umlegbar.set(p.kostenart_code, [...(umlegbar.get(p.kostenart_code) ?? []), n]);
  });
  for (const [code, ns] of umlegbar) {
    const schluessel = `rueckfrage_umlegbar|${code}|${ns.join(',')}`;
    const antwort = gueltigeAntwort(antwortZu(e.antworten, schluessel), RUECKFRAGEANTWORTEN.rueckfrage_umlegbar, (a) => a.wert === null);
    fragen.push({
      schluessel,
      art: 'rueckfrage_umlegbar',
      feld: `position.${ns[0]}.kostenart`,
      satz: satzZu('umlegbar_frage', {}),
      begruendung: kostenartImKatalog(code)?.klaerungshinweis ?? null,
      gelesen: code,
      form: null,
      kandidat: null,
      auswahl: [],
      abweichungen: [],
      berichtigen: false,
      antworten: RUECKFRAGEANTWORTEN.rueckfrage_umlegbar,
      antwort,
      zaehlt: true,
      positionen: ns,
    });
    if (antwort === null) continue;
    const nein = antwort.antwort === 'nicht_umlagefaehig';
    for (const n of ns) {
      const p = positionen[n - 1];
      positionen[n - 1] = nein
        ? { ...p, klaerung_antwort: 'nicht_umlagefaehig', umlageschluessel: 'nicht_umlagefaehig', einheit_id: null }
        : { ...p, klaerung_antwort: 'umlagefaehig' };
    }
  }
  for (const n of vorbelegt) nimmNicht(satzZu('umlegbarkeit_vorbelegt', { position: n }), `position.${n}.kostenart`);

  // --- Die Vertragsfrage (Lasse 4; ADR 0495, Punkt 3) ---------------------------------
  const vertrag = new Map<string, { ns: number[]; ids: string[] }>();
  positionen.forEach((p, i) => {
    const lage = lageZu(i);
    if (offeneKostenart.has(i + 1) || lage?.frage === undefined || !vertragsfrageGestellt(p)) return;
    const ids = [...lage.frage.mietverhaeltnis_ids].sort();
    const schluessel = `${p.kostenart_code}|${ids.join(',')}`;
    const da = vertrag.get(schluessel);
    if (da) da.ns.push(i + 1);
    else vertrag.set(schluessel, { ns: [i + 1], ids });
  });
  for (const [bezug, { ns }] of vertrag) {
    const lage = lageZu(ns[0] - 1)!;
    const schluessel = `rueckfrage_vertrag|${bezug}|${ns.join(',')}`;
    const antwort = gueltigeAntwort(antwortZu(e.antworten, schluessel), RUECKFRAGEANTWORTEN.rueckfrage_vertrag, (a) => a.wert === null);
    fragen.push({
      schluessel,
      art: 'rueckfrage_vertrag',
      feld: `position.${ns[0]}.kostenart`,
      satz: lage.satz,
      begruendung: null,
      gelesen: lage.kostenart_code,
      form: null,
      kandidat: null,
      auswahl: [],
      abweichungen: [],
      berichtigen: false,
      antworten: RUECKFRAGEANTWORTEN.rueckfrage_vertrag,
      antwort,
      zaehlt: true,
      positionen: ns,
    });
    if (antwort === null) continue;
    const ausgang = antwort.antwort === 'umlegen' ? lage.frage!.umlegen : lage.frage!.nicht_umlegen;
    for (const n of ns) {
      positionen[n - 1] = {
        ...positionen[n - 1],
        umlageschluessel: ausgang.umlageschluessel,
        ...(ausgang.klaerung_antwort ? { klaerung_antwort: ausgang.klaerung_antwort } : {}),
      };
    }
  }

  // Eine Kostenart ohne Frage, die trotzdem als offen gemeldet war: nichts,
  // was sich fragen liesse (ADR 0522, Punkt 3).
  for (const n of nurUmlegbarkeit) {
    const gefragt = fragen.some((f) => f.positionen?.includes(n) && (f.art === 'rueckfrage_umlegbar' || f.art === 'rueckfrage_vertrag'));
    if (!gefragt && !vorbelegt.includes(n)) nimmNicht(satzZu('dokument_braucht_durchsicht', {}), `position.${n}.kostenart`);
  }

  // Im Objekt mit einer Einheit „umlegbar ja oder nein“ wie in der Vorbelegung (ADR 0496).
  if ((e.einzigeEinheit ?? null) !== null) {
    const v = aufDieEinzigeEinheit({ entwurf: { ...kopf, positionen }, zeilen } as Belegvorbelegung, e.einzigeEinheit!);
    positionen = v.entwurf.positionen.map((p, i) => (offeneKostenart.has(i + 1) ? positionen[i] : p));
  }

  // --- Was keine Frage ist ------------------------------------------------------------
  const bekannt = (g: string) => ['objekt', 'lieferant', 'rechnungsdatum', 'bruttobetrag', 'seiten_fehlen', 'dieselbe_datei',
    'doppelverdacht', 'entwurf_gespeichert', 'keine_vorbelegung'].includes(g)
    || /^position\.\d+\.(kostenart|betrag|zeitraum)$/.test(g);
  for (const g of e.gruende) if (!bekannt(g)) nimmNicht(nichtFragbarRechnung(g), g);

  // --- Die Gegenprobe der Betraege (ADR 0522, Punkt 6) --------------------------------
  const betragsfragen = wertfragen.filter((f) => f.feld === 'bruttobetrag' || POSITIONSBETRAG.test(f.feld));
  if (betragsfragen.length > 0 && betragsfragen.every((f) => f.antwort !== null) && !einzigeMitRechnungsbetrag) {
    const summe = positionen.reduce<number | null>((s, p) => (s === null || p.betrag_cent === null ? null : s + p.betrag_cent), 0);
    if (summe === null || summe !== kopf.bruttobetrag_cent) nimmNicht(satzZu('summe_geht_nicht_auf', {}));
  }

  return { stand: rechnungsstand(fragen, nicht, weitere, e.haus), entwurf: { ...kopf, positionen } };
}

/** Der Stand eines Kostendokuments aus Fragen und Gruenden. Rein. */
function rechnungsstand(fragen: readonly Rueckfrage[], nicht: readonly string[], weitere: readonly string[], haus: Hausklaerung): Rueckfragestand {
  const felder = [...new Set([...fragen.map((f) => f.feld), ...weitere])];
  return standAus(fragen, nicht, weitere, felder.filter(speicherpflichtRechnung), sprungZumObjekt(haus), 'dokument');
}
