// Wann eine Rechnung beim Abflussprinzip als bezahlt gilt. ADR 0355, die
// ADR 0253 ersetzt; Issues #582 und #1034.
//
// Beim Abflussprinzip faellt eine Rechnung in das Abrechnungsjahr, in dem sie
// bezahlt wurde. Bis zum 2026-10-02 stand die Regel an fuenf Stellen in zwei
// Fassungen: die Berechnung nahm ersatzweise das Rechnungsdatum, die Liste der
// Entwuerfe und die alte Maske nicht. Eine bestaetigte Rechnung ohne
// Zahlungsdatum steckte damit in der Berechnung, ohne dass die Liste sie einem
// Jahr zuordnete (Befund B-pruef-4).
//
// Seither steht sie hier, einmal, und gilt fuer alle:
//
//   1. das genaue Zahlungsdatum, wenn es da ist,
//   2. sonst der Monat der Zahlung ("bezahlt im August 2025"), ausser im
//      Grenzmonat (siehe `istGrenzmonat`),
//   3. sonst das Abrechnungsjahr, das der Vermieter frueher angeben konnte
//      ("bezahlt im Abrechnungsjahr ..."; gefragt wird es seit ADR 0355
//      nicht mehr, gespeichert zaehlt es weiter),
//   4. sonst, bei einer Hausgeld- oder Messdienstabrechnung, das
//      Abrechnungsjahr ihres Leistungszeitraums,
//   5. sonst das Abrechnungsjahr, in das das Rechnungsdatum faellt,
//   6. sonst unbekannt -- und dann haelt die Abrechnung an.
//
// Festgelegt von Lasse am 2026-10-02 (Punkt 4 als zweite Antwort am selben
// Tag: eine Hausgeldabrechnung 2025 wird im Juni 2026 gestellt, ihre
// Vorschuesse sind 2025 gezahlt), der Monat am 2026-10-14 ("der vermieter
// kennt die cutoff daten nicht"). Ob eine einzelne Rechnung so richtig
// eingeordnet ist, ist Rechtsfrage und ungeprueft (#583).
//
// Rein, ohne Datenbank und ohne Uhr. Gerechnet wird mit Kalendertagen, nicht
// mit Geld; lib/abrechnung/ bleibt unberuehrt. Die Tage im Zeitraum zaehlt
// `anteilImZeitraum` aus lib/abrechnung/zeit.ts, dieselbe Zaehlung wie beim
// Leistungsprinzip (ADR 0290).

import { anteilImZeitraum } from './abrechnung/zeit.ts';

/** Was ueber die Zahlung einer Rechnung bekannt ist. */
export type Zahlungsangabe = {
  zahlungsdatum: string | null;
  /**
   * Der Monat der Zahlung als JJJJ-MM, wie der Vermieter ihn angibt (ADR
   * 0355). Aus der Datenbank kommt er am Ersten (JJJJ-MM-01); `alsMonat`
   * nimmt beides.
   */
  bezahltImMonat: string | null;
  /** Das Abrechnungsjahr der Zahlung, wie der Vermieter es frueher angab. */
  bezahltImJahr: number | null;
  rechnungsdatum: string | null;
  /**
   * Die geltende Art des Belegs (ADR 0234). Nur fuer Punkt 4 gebraucht;
   * fehlt sie, gilt der Beleg als gewoehnliche Rechnung.
   */
  belegart?: string | null;
  /**
   * Der Leistungszeitraum des Blattes: bei einem bestaetigten Beleg von der
   * fruehesten bis zur spaetesten Kostenzeile, sonst aus der Lesung
   * (`leistungszeitraumDerLesung`). Nur fuer Punkt 4 gebraucht.
   */
  leistungszeitraum?: { von: string; bis: string } | null;
};

/**
 * Die Arten, bei denen ohne Zahlungsangabe der Leistungszeitraum vor dem
 * Rechnungsdatum gilt. Beide werden nach dem Zeitraum gestellt, den sie
 * abrechnen, und die Vorschuesse dafuer sind in diesem Zeitraum gezahlt.
 * Lasse am 2026-10-02: "ja, Empfehlung".
 */
export const ZEITRAUM_ARTEN: ReadonlySet<string> = new Set(['hausgeldabrechnung', 'messdienstabrechnung']);

/**
 * Womit die Regel eine Rechnung einordnet.
 *
 *   tag       ein Tag, aus dem genauen Zahlungsdatum oder ersatzweise aus dem
 *             Rechnungsdatum (`quelle`)
 *   monat     der Monat der Zahlung, JJJJ-MM; nie ein Grenzmonat
 *   jahr      nur das Abrechnungsjahr, ohne Tag
 *   zeitraum  der Leistungszeitraum einer Hausgeld- oder Messdienstabrechnung;
 *             welches Abrechnungsjahr das ist, sagt `jahrDesZeitraums`
 *   unbekannt nichts davon
 */
export type Abflussstelle =
  | { art: 'tag'; tag: string; quelle: 'zahlungsdatum' | 'rechnungsdatum' }
  | { art: 'monat'; monat: string }
  | { art: 'jahr'; jahr: number }
  | { art: 'zeitraum'; von: string; bis: string }
  | { art: 'unbekannt' };

/** Wo das Wirtschaftsjahr eines Objekts beginnt. Ohne Objekt: am 1. Januar. */
export type Jahresbeginn = { monat: number; tag: number };

export const KALENDERJAHR: Jahresbeginn = { monat: 1, tag: 1 };

/**
 * Die grobe Spanne, in der ein gespeichertes Zahlungsjahr ueberhaupt als
 * Jahr gelesen wird. Dieselbe haelt die Datenbank (Migration 0077). Sie ist
 * eine Plausibilitaet und keine Pruefung der Eingabe: die steht in
 * `neueZahlungsangabe`, enger und mit dem laufenden Jahr.
 */
export const JAHR_VON = 1900;
export const JAHR_BIS = 2100;

/**
 * Das frueheste Jahr, das der Server als Zahlung annimmt, fuer das Jahr wie
 * fuer das Jahr eines Zahlungsdatums. Das spaeteste ist das laufende Jahr
 * plus eins. ADR 0253, Durchsicht Befund 2: ein Tippfehler wie 2052 statt
 * 2025 liesse eine Rechnung sonst still aus jeder Abrechnung fallen.
 */
export const ANNAHME_AB = 2000;

/**
 * Wie viele Tage vor dem Ende eines Zeitraums eine Rechnung ohne genaues
 * Zahlungsdatum einen Hinweis bekommt. Lasse am 2026-10-02 zu Notiz 7.
 * Gezaehlt einschliesslich des letzten Tages: bei einem Kalenderjahr ab dem
 * 17. November.
 */
export const WARNFRIST_TAGE = 45;

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

function zwei(n: number): string {
  return String(n).padStart(2, '0');
}

/** Ein Tag in der Form JJJJ-MM-TT, den es im Kalender gibt, sonst null. */
export function alsTag(wert: unknown): string | null {
  if (typeof wert !== 'string') return null;
  const t = wert.trim();
  if (!DATUM.test(t)) return null;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t ? t : null;
}

/** Ein Zahlungsjahr ist eine ganze Zahl in der Spanne oben, sonst null. */
export function alsJahr(wert: unknown): number | null {
  return typeof wert === 'number' && Number.isInteger(wert) && wert >= JAHR_VON && wert <= JAHR_BIS
    ? wert : null;
}

const MONAT = /^(\d{4})-(\d{2})(?:-01)?$/;

/**
 * Ein Monat in der Form JJJJ-MM, oder null. Angenommen wird JJJJ-MM und, wie
 * die Datenbank ihn liefert, JJJJ-MM-01; ein anderer Tag ist ein Datum und
 * kein Monat. Das Jahr in derselben groben Spanne wie `alsJahr`.
 */
export function alsMonat(wert: unknown): string | null {
  if (typeof wert !== 'string') return null;
  const t = MONAT.exec(wert.trim());
  if (t === null) return null;
  const jahr = Number(t[1]);
  const monat = Number(t[2]);
  if (monat < 1 || monat > 12 || jahr < JAHR_VON || jahr > JAHR_BIS) return null;
  return `${t[1]}-${t[2]}`;
}

/**
 * Ob ein Monat zwei Abrechnungsjahre beruehrt (ADR 0355, Punkt 1). Das ist
 * nur so, wenn das Wirtschaftsjahr nicht am Ersten eines Monats beginnt, und
 * dann genau der Monat, in dem es beginnt: bei Beginn am 15. August liegen
 * der 1. bis 14. August im einen, der 15. bis 31. im anderen Jahr. Fuer
 * diesen Monat reicht der Monat nicht, gefragt wird nach dem Tag.
 */
export function istGrenzmonat(monat: string, beginn: Jahresbeginn = KALENDERJAHR): boolean {
  return (beginn.tag || 1) !== 1 && Number(monat.slice(5, 7)) === (beginn.monat || 1);
}

/**
 * Die Regel: Zahlungsdatum, sonst Monat (ausser im Grenzmonat), sonst Jahr,
 * sonst (Hausgeld, Messdienst) der Leistungszeitraum, sonst Rechnungsdatum,
 * sonst unbekannt.
 *
 * `beginn` braucht es nur fuer den Grenzmonat. Ohne ihn gilt das
 * Kalenderjahr, und das hat keinen.
 */
export function abflussstelle(a: Zahlungsangabe, beginn: Jahresbeginn = KALENDERJAHR): Abflussstelle {
  const gezahlt = alsTag(a.zahlungsdatum);
  if (gezahlt !== null) return { art: 'tag', tag: gezahlt, quelle: 'zahlungsdatum' };
  const monat = alsMonat(a.bezahltImMonat);
  if (monat !== null && !istGrenzmonat(monat, beginn)) return { art: 'monat', monat };
  const jahr = alsJahr(a.bezahltImJahr);
  if (jahr !== null) return { art: 'jahr', jahr };
  if (a.belegart && ZEITRAUM_ARTEN.has(a.belegart) && a.leistungszeitraum) {
    const von = alsTag(a.leistungszeitraum.von);
    const bis = alsTag(a.leistungszeitraum.bis);
    if (von !== null && bis !== null && von <= bis) return { art: 'zeitraum', von, bis };
  }
  const gestellt = alsTag(a.rechnungsdatum);
  if (gestellt !== null) return { art: 'tag', tag: gestellt, quelle: 'rechnungsdatum' };
  return { art: 'unbekannt' };
}

/**
 * Das Abrechnungsjahr, in das ein Tag faellt.
 *
 * Das Abrechnungsjahr heisst nach dem Jahr, in dem es beginnt: beginnt das
 * Wirtschaftsjahr am 1. August, liegt der 15.03.2025 im Abrechnungsjahr 2024.
 * Dieselbe Lesart wie `wirtschaftsjahr()` in lib/server/abrechnung.ts und
 * `abrechnungszeitraum()` in lib/rechnen.ts.
 */
export function abrechnungsjahrVon(tag: string, beginn: Jahresbeginn = KALENDERJAHR): number {
  const j = Number(tag.slice(0, 4));
  const ab = `${String(j).padStart(4, '0')}-${zwei(beginn.monat || 1)}-${zwei(beginn.tag || 1)}`;
  return tag < ab ? j - 1 : j;
}

/**
 * Der Name eines Abrechnungsjahrs aus seinem Zeitraum: das Jahr, und beginnt
 * der Zeitraum nicht am 1. Januar, Beginnjahr und Endjahr ("2025/2026").
 * Null ohne gueltiges Ende. ADR 0369, Punkt 5.
 *
 * Gelesen wird nur, ob Anfang und Ende im selben Kalenderjahr liegen. Ein
 * Zeitraum von zwoelf Monaten liegt genau dann in einem, wenn er am 1. Januar
 * beginnt. Bis zum 2026-10-15 stand die Funktion in
 * lib/eigene-abrechnung-zusammenfassung.ts und galt nur fuer die eigenen
 * Abrechnungen; dort heisst die Abrechnung ueber 01.08.2025-31.07.2026 schon
 * so, in der Liste der Abrechnungen hiess sie "Wirtschaftsjahr 2025".
 *
 * Die Kennung im Link, das gespeicherte Abrechnungsjahr und die Zuordnung der
 * Umlagepraxis bleiben beim Jahr, in dem der Zeitraum beginnt
 * (`abrechnungsjahrVon`); nur der Name nennt beide.
 */
export function abrechnungsjahr(von: string | null, bis: string | null): string | null {
  const jb = bis?.slice(0, 4) ?? null;
  const jv = von?.slice(0, 4) ?? null;
  if (jb === null || !/^\d{4}$/.test(jb)) return null;
  return jv !== null && /^\d{4}$/.test(jv) && jv !== jb ? `${jv}/${jb}` : jb;
}

const TAG_MS = 24 * 60 * 60 * 1000;
const ms = (tag: string) => Date.parse(`${tag}T00:00:00Z`);

/**
 * Erster und letzter Tag des Abrechnungsjahrs `jahr`. Dieselbe Lesart wie
 * `wirtschaftsjahr()` in lib/server/abrechnung.ts.
 */
export function abrechnungszeitraum(jahr: number, beginn: Jahresbeginn = KALENDERJAHR): { von: string; bis: string } {
  return spanne(jahr, beginn);
}

function spanne(jahr: number, beginn: Jahresbeginn): { von: string; bis: string } {
  const monat = beginn.monat || 1;
  const tag = beginn.tag || 1;
  const von = `${String(jahr).padStart(4, '0')}-${zwei(monat)}-${zwei(tag)}`;
  const naechster = new Date(Date.UTC(jahr + 1, monat - 1, tag));
  naechster.setUTCDate(naechster.getUTCDate() - 1);
  return { von, bis: naechster.toISOString().slice(0, 10) };
}

/**
 * Das Abrechnungsjahr eines Leistungszeitraums: das, in dem **die meisten
 * seiner Tage** liegen; bei Gleichstand das spaetere. Ein Zeitraum innerhalb
 * eines Abrechnungsjahrs ergibt dieses Jahr. Eine Heizperiode vom 01.07.2024
 * bis 30.06.2025 hat 184 Tage in 2024 und 181 in 2025 und faellt in 2024.
 *
 * Warum die meisten Tage und nicht das Ende: die Vorschuesse, um die es beim
 * Abflussprinzip geht, sind ueber den Zeitraum verteilt gezahlt, die meisten
 * also dort, wo die meisten Tage liegen. Das Ende waere das Jahr, in dem die
 * Abrechnung entsteht -- und das ist das Rechnungsdatum, das hier gerade nicht
 * gelten soll. ADR 0253.
 */
export function jahrDesZeitraums(von: string, bis: string, beginn: Jahresbeginn = KALENDERJAHR): number {
  const erstes = abrechnungsjahrVon(von, beginn);
  const letztes = abrechnungsjahrVon(bis, beginn);
  let bestes = erstes;
  let meiste = -1;
  for (let j = erstes; j <= letztes; j++) {
    const s = spanne(j, beginn);
    const ab = von > s.von ? von : s.von;
    const bisTag = bis < s.bis ? bis : s.bis;
    const tage = Math.round((ms(bisTag) - ms(ab)) / TAG_MS) + 1;
    if (tage >= meiste) { meiste = tage; bestes = j; }
  }
  return bestes;
}

/** In welches Abrechnungsjahr eine Rechnung beim Abflussprinzip faellt, oder null. */
export function abflussjahr(a: Zahlungsangabe, beginn: Jahresbeginn = KALENDERJAHR): number | null {
  const stelle = abflussstelle(a, beginn);
  if (stelle.art === 'tag') return abrechnungsjahrVon(stelle.tag, beginn);
  // Kein Grenzmonat, also liegt der ganze Monat in einem Abrechnungsjahr.
  if (stelle.art === 'monat') return abrechnungsjahrVon(`${stelle.monat}-01`, beginn);
  if (stelle.art === 'jahr') return stelle.jahr;
  if (stelle.art === 'zeitraum') return jahrDesZeitraums(stelle.von, stelle.bis, beginn);
  return null;
}

/**
 * Der Abrechnungszeitraum, in den eine Rechnung beim Abflussprinzip faellt,
 * mit beiden Tagen, oder null, wenn keiner bekannt ist. Das ist, was die
 * Frage nach dem Monat ausschreibt (ADR 0355, Punkt 1): nie das Jahr allein.
 */
export function zeitraumDerAngabe(
  a: Zahlungsangabe, beginn: Jahresbeginn = KALENDERJAHR,
): { von: string; bis: string } | null {
  const jahr = abflussjahr(a, beginn);
  return jahr === null ? null : spanne(jahr, beginn);
}

/** Der Beginn des Wirtschaftsjahrs, wie ein Zeitraum aus `wirtschaftsjahr()` ihn traegt. */
export function beginnAus(z: { von: string }): Jahresbeginn {
  return { monat: Number(z.von.slice(5, 7)), tag: Number(z.von.slice(8, 10)) };
}

/**
 * Der Leistungszeitraum aus einer abgelegten Lesung, fuer einen Beleg, der
 * noch keine Kostenzeilen hat: bei der Messdienstabrechnung ihr
 * Abrechnungszeitraum (`von`, `bis`), sonst von der fruehesten bis zur
 * spaetesten gelesenen Zeile. Null, wenn nichts Brauchbares gelesen ist.
 */
export function leistungszeitraumDerLesung(vorschlag: unknown): { von: string; bis: string } | null {
  if (vorschlag === null || typeof vorschlag !== 'object') return null;
  const v = vorschlag as { form?: unknown; von?: unknown; bis?: unknown; positionen?: unknown };
  if (v.form === 'messdienstabrechnung') {
    const von = alsTag(v.von);
    const bis = alsTag(v.bis);
    return von !== null && bis !== null && von <= bis ? { von, bis } : null;
  }
  return leistungszeitraumDerZeilen(Array.isArray(v.positionen) ? v.positionen : []);
}

/** Von der fruehesten bis zur spaetesten Zeile; nur Zeilen mit beiden Daten. */
export function leistungszeitraumDerZeilen(
  zeilen: readonly { von?: unknown; bis?: unknown; leistungszeitraum_von?: unknown; leistungszeitraum_bis?: unknown }[],
): { von: string; bis: string } | null {
  let von: string | null = null;
  let bis: string | null = null;
  for (const z of zeilen) {
    const a = alsTag(z.leistungszeitraum_von ?? z.von);
    const b = alsTag(z.leistungszeitraum_bis ?? z.bis);
    if (a === null || b === null || a > b) continue;
    if (von === null || a < von) von = a;
    if (bis === null || b > bis) bis = b;
  }
  return von !== null && bis !== null ? { von, bis } : null;
}

/**
 * Ob eine Rechnung beim Abflussprinzip in diesen Abrechnungszeitraum faellt.
 * Null heisst: unbekannt. Wer fragt, entscheidet, was das bedeutet -- die
 * Berechnung haelt dann an (ADR 0253, Punkt 3).
 *
 * Ein Tag zaehlt, wenn er im Zeitraum liegt; ein Monat, wenn sein Erster
 * darin liegt (ein Grenzmonat ist hier schon keine Angabe mehr, also liegt
 * der ganze Monat drin oder draussen); ein Jahr, wenn es das Abrechnungsjahr
 * des Zeitraums ist, und das heisst nach dem Jahr seines Beginns. Fuer einen
 * Zeitraum aus `wirtschaftsjahr()` ist das dasselbe wie
 * `abflussjahr(a, beginn) === jahr`; die Liste der Entwuerfe fragt so herum,
 * weil sie die Jahre erst sammelt.
 *
 * Der Beginn des Wirtschaftsjahrs, den Grenzmonat und Zeitraum brauchen,
 * steht im Zeitraum selbst.
 */
export function faelltInDenZeitraum(a: Zahlungsangabe, z: { von: string; bis: string }): boolean | null {
  const beginn = beginnAus(z);
  const stelle = abflussstelle(a, beginn);
  if (stelle.art === 'tag') return stelle.tag >= z.von && stelle.tag <= z.bis;
  if (stelle.art === 'monat') return `${stelle.monat}-01` >= z.von && `${stelle.monat}-01` <= z.bis;
  if (stelle.art === 'jahr') return stelle.jahr === Number(z.von.slice(0, 4));
  if (stelle.art === 'zeitraum') {
    return jahrDesZeitraums(stelle.von, stelle.bis, beginn) === Number(z.von.slice(0, 4));
  }
  return null;
}

/** Ein Tag als Zeichenkette, um Tage verschoben. */
function verschoben(tag: string, tage: number): string {
  const d = new Date(`${tag}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
}

/** Der erste Tag des Fensters, in dem eine Rechnung den Hinweis bekommt. */
export function warnfristAb(bis: string): string {
  return verschoben(bis, -(WARNFRIST_TAGE - 1));
}

/**
 * Ob eine Rechnung nahe am Ende des Zeitraums liegt und weder ein genaues
 * Zahlungsdatum noch einen Monat der Zahlung hat. Dann ist zu pruefen, wann
 * sie bezahlt wurde: eine Dezemberrechnung, die erst im Januar bezahlt ist,
 * gehoert beim Abflussprinzip ins naechste Jahr. Ein Hinweis, keine Sperre.
 *
 * Gemessen am Rechnungsdatum, weil es das einzige Datum ist, das dann sicher
 * da ist. Der Monat hebt den Hinweis auf (ADR 0355, Punkt 4), ausser im
 * Grenzmonat: dort sagt er nicht, in welches Jahr die Zahlung faellt. Ein
 * angegebenes Jahr hebt ihn nicht auf: es ist genau die Angabe, die hier zu
 * pruefen ist.
 */
export function zahlungNaheZeitraumende(a: Zahlungsangabe, z: { von: string; bis: string }): boolean {
  if (alsTag(a.zahlungsdatum) !== null) return false;
  const monat = alsMonat(a.bezahltImMonat);
  if (monat !== null && !istGrenzmonat(monat, beginnAus(z))) return false;
  const gestellt = alsTag(a.rechnungsdatum);
  if (gestellt === null) return false;
  return gestellt >= z.von && gestellt <= z.bis && gestellt >= warnfristAb(z.bis);
}

/**
 * Ob eine Rechnung nur nach ihrem Rechnungsdatum in ein anderes
 * Abrechnungsjahr faellt, obwohl ihre Leistung diesen Zeitraum beruehrt (ADR
 * 0355, Punkt 5). Dann der Zeitraum, in den sie faellt, sonst null. Rein.
 *
 * Drei Bedingungen: sie traegt weder Zahlungsdatum noch Monat noch Jahr und
 * ist deshalb nach dem Rechnungsdatum eingeordnet -- auch ein gespeicherter
 * Grenzmonat ist hier eine Angabe: der Vermieter hat geantwortet, und die
 * Frage nach dem Tag stellt die Seite, nicht dieser Hinweis (Durchsicht,
 * Befund 1); sie faellt dadurch nicht in `z`; und mindestens eine ihrer
 * Kostenzeilen liegt mit **mindestens `HINWEIS_AB_TAGEN` Tagen** in `z`,
 * beide Grenzen eingeschlossen (ADR 0355, Folgen vom 2026-10-14). Hausgeld
 * und Messdienst nie: die ordnet die Regel nach ihrem Zeitraum, und der
 * Hinweis wiederholte sie nur.
 *
 * So fehlte im Lauf vom 2026-10-12 ein Bescheid vom 08.01.2025 ueber
 * Leistungen 2025 still in der Abrechnung 01.08.2025 bis 31.07.2026.
 */
/**
 * Wie viele Tage einer Kostenzeile im Zeitraum liegen muessen, damit der
 * Hinweis aus ADR 0355 Punkt 5 kommt. Lasse am 2026-10-14: „ja zu 30“. Die
 * Jahresrechnung Strom vom 31.07.2025 bis 30.07.2026 beruehrt das Jahr davor
 * an einem Tag und gehoert nicht dorthin.
 */
export const HINWEIS_AB_TAGEN = 30;

export function rechnungInAnderemJahr(
  a: Zahlungsangabe,
  z: { von: string; bis: string },
  zeilen: readonly { leistungszeitraum_von?: unknown; leistungszeitraum_bis?: unknown }[],
): { von: string; bis: string } | null {
  if (a.belegart && ZEITRAUM_ARTEN.has(a.belegart)) return null;
  if (alsMonat(a.bezahltImMonat) !== null) return null;
  const beginn = beginnAus(z);
  const stelle = abflussstelle(a, beginn);
  if (stelle.art !== 'tag' || stelle.quelle !== 'rechnungsdatum') return null;
  if (stelle.tag >= z.von && stelle.tag <= z.bis) return null;
  const beruehrt = zeilen.some((p) => {
    const von = alsTag(p.leistungszeitraum_von);
    const bis = alsTag(p.leistungszeitraum_bis);
    return von !== null && bis !== null && von <= bis
      && anteilImZeitraum(0, { von, bis }, z).tage >= HINWEIS_AB_TAGEN;
  });
  return beruehrt ? spanne(abrechnungsjahrVon(stelle.tag, beginn), beginn) : null;
}

// --- Die Frage nach dem Monat ------------------------------------------------

/** Ein Monat zur Wahl, mit dem Abrechnungszeitraum, in den er faellt. */
export type Zahlungsmonat = {
  /** JJJJ-MM */
  monat: string;
  /** Der Abrechnungszeitraum; null ohne Objekt und im Grenzmonat. */
  von: string | null;
  bis: string | null;
  /** Der Monat beruehrt zwei Abrechnungsjahre; dann ist der Tag zu fragen. */
  grenzmonat: boolean;
};

/**
 * Wie weit die Auswahl vor dem ersten Leistungstag reicht (#1191, Lasse am
 * 2026-10-16): zwoelf Monate, damit eine im Voraus bezahlte Jahresrechnung
 * (Versicherung im Dezember fuer das folgende Jahr) waehlbar bleibt. Nach
 * hinten endet die Auswahl im laufenden Monat: ein Monat in der Zukunft ist
 * noch nicht bezahlt. Bis zum 2026-10-16 reichte sie 12 Monate vor bis 24
 * nach dem Rechnungsdatum, ohne Rechnungsdatum bis Dezember des naechsten
 * Jahres. Die Annahme ist weiter (`neueZahlungsangabe`); die Auswahl ist nur,
 * was die Seite anbietet.
 */
export const AUSWAHL_MONATE_DAVOR = 12;
/** Ohne Leistungstag und Rechnungsdatum: so viele Monate bis zum laufenden. */
export const AUSWAHL_MONATE_OHNE_BEZUG = 36;

const MONATSNAMEN = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

/** JJJJ-MM als „August 2025“, fuer einen Satz. */
export function monatText(monat: string): string {
  return `${MONATSNAMEN[Number(monat.slice(5, 7)) - 1]} ${monat.slice(0, 4)}`;
}

const monatsnummer = (monat: string) => Number(monat.slice(0, 4)) * 12 + Number(monat.slice(5, 7)) - 1;
const alsMonatstext = (n: number) => `${String(Math.floor(n / 12)).padStart(4, '0')}-${zwei((n % 12) + 1)}`;

/**
 * Die Monate, die die Seite zur Frage „bezahlt im …“ anbietet, aufsteigend,
 * je mit dem Abrechnungszeitraum, in den sie fallen (ADR 0355, Punkt 1;
 * #1191). Rein; den laufenden Monat (JJJJ-MM) gibt der Aufrufer.
 *
 * Bis zum laufenden Monat, ab `AUSWAHL_MONATE_DAVOR` Monaten vor dem ersten
 * Leistungstag, ohne ihn vor dem Rechnungsdatum. Ohne beides, oder wenn der
 * Anfang nach dem laufenden Monat laege, die `AUSWAHL_MONATE_OHNE_BEZUG`
 * Monate bis zum laufenden. Nie vor Januar `ANNAHME_AB`. Ein gespeicherter
 * Monat steht immer darin, auch ausserhalb.
 *
 * Ohne Objekt (`beginn` null) ohne Zeitraum: der Monat haengt nicht am
 * Objekt, wohl aber, in welches Jahr er faellt.
 *
 * Die Aufrufer geben den laufenden Monat in UTC. In den ersten ein, zwei
 * Stunden eines Monats fehlt deutscher Zeit nach der neue Monat noch in der
 * Liste; ein gespeicherter steht trotzdem darin. Hingenommen (Pruefung zu
 * #1191): bezahlt wird selten in der ersten Stunde eines Monats.
 */
export function zahlungsmonate(
  beginn: Jahresbeginn | null,
  bezug: { rechnungsdatum: string | null; leistungAb?: string | null; monat?: string | null },
  laufenderMonat: string,
): Zahlungsmonat[] {
  const erster = ANNAHME_AB * 12;
  const bis = monatsnummer(laufenderMonat);
  const anker = alsTag(bezug.leistungAb ?? null) ?? alsTag(bezug.rechnungsdatum);
  let von = anker === null ? bis - (AUSWAHL_MONATE_OHNE_BEZUG - 1) : monatsnummer(anker.slice(0, 7)) - AUSWAHL_MONATE_DAVOR;
  if (von > bis) von = bis - (AUSWAHL_MONATE_OHNE_BEZUG - 1);
  von = Math.max(von, erster);
  const nummern = new Set<number>();
  for (let n = von; n <= bis; n++) nummern.add(n);
  const gespeichert = alsMonat(bezug.monat);
  if (gespeichert !== null && monatsnummer(gespeichert) >= erster) nummern.add(monatsnummer(gespeichert));
  return [...nummern].sort((a, b) => a - b).map((n) => {
    const monat = alsMonatstext(n);
    if (beginn === null) return { monat, von: null, bis: null, grenzmonat: false };
    if (istGrenzmonat(monat, beginn)) return { monat, von: null, bis: null, grenzmonat: true };
    const z = spanne(abrechnungsjahrVon(`${monat}-01`, beginn), beginn);
    return { monat, von: z.von, bis: z.bis, grenzmonat: false };
  });
}

/** Was die Seite zur Frage „bezahlt im …“ braucht. Beschrieben in lib/vertrag.ts. */
export type Zahlungsfrage = {
  gestellt: boolean;
  monat: string | null;
  grenzmonat: boolean;
  eingeordnet_nach: 'zahlungsdatum' | 'monat' | 'jahr' | 'leistungszeitraum' | 'rechnungsdatum' | null;
  zeitraum: { von: string; bis: string } | null;
  objekt_id: string | null;
  monate: Zahlungsmonat[];
  /**
   * Der Abrechnungszeitraum, in den die Leistung faellt: nach dem ersten
   * Leistungstag, ohne ihn nach dem Rechnungsdatum. Faellt ein gewaehlter
   * Monat in einen anderen, sagt die Seite es in einem Satz, ohne zu sperren
   * (#1191, ADR 0355 Offene Punkte). Null ohne Objekt oder ohne beides.
   */
  leistung?: { von: string; bis: string } | null;
};

/**
 * Die Frage nach dem Monat zu einem Beleg (ADR 0355, Punkte 1 und 8). Rein.
 *
 * `beginn` ist das Wirtschaftsjahr des Objekts, nach dem gerechnet wird, oder
 * null ohne Objekt: dann gibt es keinen Zeitraum, nur den Monat. Ob gefragt
 * wird, entscheidet der Aufrufer (Prinzip, Art, Betrag); gefragt oder nicht,
 * steht da, wohin der Beleg faellt.
 */
export function zahlungsfrage(
  a: Zahlungsangabe,
  beginn: Jahresbeginn | null,
  objektId: string | null,
  gestellt: boolean,
  laufenderMonat: string,
): Zahlungsfrage {
  const monat = alsMonat(a.bezahltImMonat);
  const leistungAb = alsTag(a.leistungszeitraum?.von ?? null) ?? alsTag(a.rechnungsdatum);
  const stelle = abflussstelle(a, beginn ?? KALENDERJAHR);
  const eingeordnet: Zahlungsfrage['eingeordnet_nach'] = stelle.art === 'tag' ? stelle.quelle
    : stelle.art === 'zeitraum' ? 'leistungszeitraum'
      : stelle.art === 'unbekannt' ? null : stelle.art;
  return {
    gestellt,
    monat,
    grenzmonat: beginn !== null && monat !== null && istGrenzmonat(monat, beginn),
    eingeordnet_nach: eingeordnet,
    zeitraum: beginn === null ? null : zeitraumDerAngabe(a, beginn),
    objekt_id: beginn === null ? null : objektId,
    monate: gestellt ? zahlungsmonate(beginn, { rechnungsdatum: a.rechnungsdatum, leistungAb: a.leistungszeitraum?.von ?? null, monat }, laufenderMonat) : [],
    leistung: beginn === null || leistungAb === null ? null : spanne(abrechnungsjahrVon(leistungAb, beginn), beginn),
  };
}

// --- Schreiben ---------------------------------------------------------------

/** Was der Vermieter schickt. Fehlt ein Feld, bleibt es; null leert es. */
export type Zahlungseingabe = {
  zahlungsdatum?: unknown;
  /** JJJJ-MM (ADR 0355). */
  bezahlt_im_monat?: unknown;
  bezahlt_im_jahr?: unknown;
};

export type NeueZahlungsangabe =
  | { ok: true; zahlungsdatum: string | null; bezahltImMonat: string | null; bezahltImJahr: number | null }
  | { ok: false; maengel: string[] };

/**
 * Die Abrechnungsjahre, die ein Monat beruehrt: eines, im Grenzmonat zwei.
 * Nach dem Jahresbeginn, ohne Objekt nach dem Kalenderjahr.
 */
export function jahreDesMonats(monat: string, beginn: Jahresbeginn = KALENDERJAHR): number[] {
  const erstes = abrechnungsjahrVon(`${monat}-01`, beginn);
  if (!istGrenzmonat(monat, beginn)) return [erstes];
  const j = Number(monat.slice(0, 4));
  const m = Number(monat.slice(5, 7));
  const letzter = new Date(Date.UTC(j, m, 0)).toISOString().slice(0, 10);
  const zweites = abrechnungsjahrVon(letzter, beginn);
  return zweites === erstes ? [erstes] : [erstes, zweites];
}

/** Die gespeicherte Angabe, wie `neueZahlungsangabe` sie braucht. */
export type GespeicherteZahlung = {
  zahlungsdatum: string | null;
  /** Fehlt sie, gilt: kein Monat (Aufrufer von vor ADR 0355). */
  bezahltImMonat?: string | null;
  bezahltImJahr: number | null;
};

function deutsch(tag: string): string {
  return `${tag.slice(8, 10)}.${tag.slice(5, 7)}.${tag.slice(0, 4)}`;
}

/**
 * Die Zahlungsangabe nach einer Eingabe, oder was daran nicht stimmt.
 *
 * Jedes Feld fuer sich: fehlt es in der Eingabe, gilt das gespeicherte. So
 * loescht ein Haken, der nur das Jahr schickt, kein Datum, und ein Bestaetigen
 * ohne Jahr kein Jahr, das der Haken vorher gesetzt hat.
 *
 * **Ein Datum muss zum Monat und zum Jahr passen.** Stehen danach beide da,
 * muss das Datum im Monat liegen, und im angegebenen Abrechnungsjahr, nach
 * dem Wirtschaftsjahr des Objekts. Sonst wuerde das Datum still gewinnen, und
 * die Angabe, die der Vermieter sieht, waere nicht die, nach der gerechnet
 * wird. Ebenso ein Monat zum Jahr, ausser im Grenzmonat.
 *
 * **Ein neuer Monat ersetzt das Jahr und einen Tag in einem anderen Monat**
 * (#1191), wenn kein Tag mitkommt. **Ein Jahr ohne Monatsfeld ersetzt den
 * Monat nur, wenn es ihm widerspricht** (ADR 0355, Punkt 1). Schickt die
 * Seite einen Monat und kein Jahr, faellt das gespeicherte Jahr weg. Schickt
 * sie ein Jahr und kein Monatsfeld -- die alte Rechnungsmaske tut das bei
 * jedem Speichern und Bestaetigen, mit dem Jahr, das sie angezeigt hat --,
 * bleibt ein gespeicherter Monat stehen, wenn er in dieses Abrechnungsjahr
 * faellt (nach dem Jahresbeginn des Objekts, ohne Objekt nach dem
 * Kalenderjahr; ein Grenzmonat passt zu beiden Jahren, die er beruehrt), und
 * das geschickte Jahr wird dann nicht gespeichert: das gespeicherte bleibt,
 * wie es war. Widerspricht es, faellt der Monat weg, und das Jahr gilt.
 * `null` fuer das Jahr ohne Monatsfeld -- der alte Haken „aus“: keine
 * Zahlungsangabe -- leert beides. Ein Rumpf mit beiden Feldern gilt, wie er
 * ist, und widersprechen sie sich, ist das ein Mangel. Sonst stuenden zwei
 * Antworten auf dieselbe Frage da, und die eine, die der Vermieter nicht
 * sieht, koennte der anderen widersprechen; und die alte Maske loeschte still
 * einen Monat, den der Vermieter anderswo gesetzt hat (Nico an #1081).
 *
 * Warum das passende Jahr nicht dazu gespeichert wird: es ist meist nur das,
 * was die Maske als Vorbelegung zeigte (`abflussjahr`), keine Antwort. Neben
 * einem Grenzmonat, der selbst nicht zaehlt, entschiede es sonst die
 * Abrechnung. Das gespeicherte Jahr bleibt, und es passt zum Monat, weil kein
 * Weg die beiden widersprechend ablegt.
 *
 * **Angenommen wird nur, was neu kommt, von `ANNAHME_AB` bis zum laufenden
 * Jahr plus eins** -- beim Jahr, beim Monat und beim Kalenderjahr eines
 * Datums. Das laufende Jahr gibt der Aufrufer mit; diese Datei liest keine
 * Uhr.
 */
export function neueZahlungsangabe(
  gespeichert: GespeicherteZahlung,
  eingabe: Zahlungseingabe,
  beginn: Jahresbeginn,
  laufendesJahr: number,
): NeueZahlungsangabe {
  const maengel: string[] = [];
  const bis = laufendesJahr + 1;
  const spanne = `zwischen ${ANNAHME_AB} und ${bis}`;

  let zahlungsdatum = gespeichert.zahlungsdatum;
  if (eingabe.zahlungsdatum === null) zahlungsdatum = null;
  else if (eingabe.zahlungsdatum !== undefined) {
    const tag = alsTag(eingabe.zahlungsdatum);
    if (tag === null) maengel.push('Das Zahlungsdatum ist kein Datum.');
    else if (Number(tag.slice(0, 4)) < ANNAHME_AB || Number(tag.slice(0, 4)) > bis) {
      maengel.push(`Das Zahlungsdatum ${deutsch(tag)} liegt nicht ${spanne}.`);
    } else zahlungsdatum = tag;
  }

  let bezahltImMonat = alsMonat(gespeichert.bezahltImMonat ?? null);
  /** Ein Jahr ohne Monatsfeld, das zum gespeicherten Monat passt (siehe oben). */
  let jahrPasstZumMonat = false;
  if (eingabe.bezahlt_im_monat === null) bezahltImMonat = null;
  else if (eingabe.bezahlt_im_monat === undefined && eingabe.bezahlt_im_jahr !== undefined) {
    const jahr = alsJahr(eingabe.bezahlt_im_jahr);
    if (bezahltImMonat !== null && jahr !== null && jahreDesMonats(bezahltImMonat, beginn).includes(jahr)) {
      jahrPasstZumMonat = true;
    } else bezahltImMonat = null;
  } else if (eingabe.bezahlt_im_monat !== undefined) {
    const monat = alsMonat(eingabe.bezahlt_im_monat);
    if (monat === null) maengel.push('Der Monat der Zahlung ist kein Monat.');
    else if (Number(monat.slice(0, 4)) < ANNAHME_AB || Number(monat.slice(0, 4)) > bis) {
      maengel.push(`Der Monat der Zahlung liegt nicht zwischen Januar ${ANNAHME_AB} und Dezember ${bis}.`);
    } else {
      bezahltImMonat = monat;
      // Ein neu gewaehlter Monat ersetzt einen gespeicherten Tag in einem
      // anderen Monat (#1191, Lasse am 2026-10-16). Bis dahin blieb der Tag
      // stehen und gewann still gegen den Monat, oder die Angabe wurde mit
      // „liegt nicht im …“ abgewiesen. Ein Tag, der mitkommt, gilt wie
      // geschickt.
      if (eingabe.zahlungsdatum === undefined && zahlungsdatum !== null && zahlungsdatum.slice(0, 7) !== monat) {
        zahlungsdatum = null;
      }
    }
  }

  let bezahltImJahr = gespeichert.bezahltImJahr;
  if (eingabe.bezahlt_im_jahr === null) bezahltImJahr = null;
  else if (eingabe.bezahlt_im_jahr !== undefined) {
    const jahr = alsJahr(eingabe.bezahlt_im_jahr);
    if (jahr === null || jahr < ANNAHME_AB || jahr > bis) {
      maengel.push(`Das Jahr der Zahlung liegt nicht ${spanne}.`);
    } else if (!jahrPasstZumMonat) bezahltImJahr = jahr;
  } else if (eingabe.bezahlt_im_monat !== undefined && eingabe.bezahlt_im_monat !== null) {
    // Ein neuer Monat ohne Jahr ersetzt das gespeicherte Jahr (siehe oben).
    bezahltImJahr = null;
  }

  if (maengel.length === 0 && zahlungsdatum !== null && bezahltImMonat !== null
    && zahlungsdatum.slice(0, 7) !== bezahltImMonat) {
    maengel.push(
      `Das Zahlungsdatum ${deutsch(zahlungsdatum)} liegt nicht im ${monatText(bezahltImMonat)}. `
        + 'Ändern Sie den Monat oder das Datum.',
    );
  }

  if (maengel.length === 0 && bezahltImMonat !== null && bezahltImJahr !== null
    && !jahreDesMonats(bezahltImMonat, beginn).includes(bezahltImJahr)) {
    maengel.push(
      `Der Monat ${monatText(bezahltImMonat)} liegt nicht im Abrechnungsjahr ${bezahltImJahr}, `
        + `sondern im Abrechnungsjahr ${jahreDesMonats(bezahltImMonat, beginn).join(' oder ')}. `
        + 'Ändern Sie das Jahr oder den Monat.',
    );
  }

  if (maengel.length === 0 && zahlungsdatum !== null && bezahltImJahr !== null) {
    const jahrDesTages = abrechnungsjahrVon(zahlungsdatum, beginn);
    if (jahrDesTages !== bezahltImJahr) {
      maengel.push(
        `Das Zahlungsdatum ${deutsch(zahlungsdatum)} liegt nicht im Abrechnungsjahr ${bezahltImJahr}, `
          + `sondern im Abrechnungsjahr ${jahrDesTages}. Ändern Sie das Jahr oder das Datum.`,
      );
    }
  }

  return maengel.length > 0 ? { ok: false, maengel } : { ok: true, zahlungsdatum, bezahltImMonat, bezahltImJahr };
}
