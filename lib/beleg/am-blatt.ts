// Was nicht auf dem Blatt steht, gilt nicht als gelesen. ADR 0363.
//
// Warum es das gibt. Am 2026-10-12 hat das Modell an acht echten Rechnungen
// Luecken gefuellt, die das Blatt laesst: eine Steuer von 19 % auf einer
// Aufstellung ohne jede Steuerangabe, Netto und Steuer, die nirgends stehen,
// die oberste von sechs Rechnungsnummern als die Nummer des Blattes, und einen
// Absender mit „(über …)“ und Web-Adresse. In der Maske sieht ein erfundener
// Wert aus wie ein gelesener (Issue #1038).
//
// Ob ein Wert auf dem Blatt steht, laesst sich am Text der Texterkennung
// nachsehen, ohne Modell. Deshalb entscheidet das hier der Code (Regel 3):
// das Modell liest und nennt, was es sieht; was davon nicht dasteht, wird
// verworfen, bevor die Lesung geprueft und vorbelegt wird.
//
// Rein: keine Datenbank, kein Netz, kein Modell. Geld nur als ganze Cent und
// ohne Division (Regel 1): verglichen wird, ob derselbe Betrag im Text steht.

import { betragVomBlattZuCent, euroZuCent } from '../geld-text.ts';
import { lieferantVomBlatt } from '../lieferant.ts';
import type { RohBeleg, RohSteuerzeile } from './pruefung.ts';
import { datumsangaben } from './verankerung.ts';

// --- Betraege im Text ---------------------------------------------------------

/** Ziffernfolgen mit Punkt und Komma darin: "720,00", "1.234,56", "720.00", "720". */
const ZAHL = /\d[\d.,]*\d|\d/g;
/** Mit Leerzeichen als Tausendertrennung: "1 234,56". */
const ZAHL_MIT_LUECKE = /\d{1,3}(?:[   ]\d{3})+(?:,\d{1,2})?(?!\d)/g;

/**
 * Jeder Betrag, der im Text steht, in ganzen Cent und ohne Vorzeichen.
 *
 * Jede Schreibweise, die `euroZuCent` liest: "720,00", "720.00", "720",
 * "1.234,56", "720,-". Eine Zahl, die keine Geldschreibweise hat (ein Datum,
 * eine Telefonnummer), faellt dort heraus oder ergibt einen Betrag, der zu
 * nichts passt; beides schadet nicht, denn hier wird nur gesucht, ob ein
 * gelesener Betrag dasteht.
 */
export function betraegeImText(texte: readonly string[]): Set<number> {
  const raus = new Set<number>();
  for (const text of texte) {
    for (const muster of [ZAHL, ZAHL_MIT_LUECKE]) {
      for (const m of text.matchAll(muster)) {
        const cent = euroZuCent(m[0]);
        if (cent !== null) raus.add(Math.abs(cent));
      }
    }
  }
  return raus;
}

/**
 * Ein gelesener Betrag, wenn er im Text steht, sonst null. Was keine Zahl
 * ist, bleibt, wie es ist: das ist ein Lesefehler, den die Pruefung meldet,
 * und keine Erfindung.
 */
function nurVomBlatt(wert: string | null | undefined, imText: ReadonlySet<number>): string | null {
  if (wert === null || wert === undefined) return null;
  const cent = betragVomBlattZuCent(wert);
  if (cent === null) return wert;
  return imText.has(Math.abs(cent)) ? wert : null;
}

// --- Nummern und Daten im Text --------------------------------------------------

/**
 * Der Text zum Suchen: ohne die Rueckstriche, mit denen die Texterkennung
 * Satzzeichen in Markdown schuetzt, Leerraum zu einem Zeichen, klein.
 */
function suchform(text: string): string {
  return text.replace(/\\(?=[^\p{L}\p{N}\s])/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

const ZEICHEN = /[\p{L}\p{N}]/u;

/** Ob `wert` woertlich im Text steht, mit keinem Buchstaben und keiner Ziffer unmittelbar davor oder dahinter. */
function stehtWoertlich(wert: string, text: string): boolean {
  const nadel = suchform(wert);
  if (nadel === '') return false;
  for (let i = text.indexOf(nadel); i !== -1; i = text.indexOf(nadel, i + 1)) {
    const davor = i > 0 ? text[i - 1] : '';
    const danach = text[i + nadel.length] ?? '';
    if (!ZEICHEN.test(davor) && !ZEICHEN.test(danach)) return true;
  }
  return false;
}

/** Eine Nummer zum Vergleichen: nur Buchstaben und Ziffern, klein. */
function nummernform(nummer: string): string {
  return nummer.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Die verschiedenen Rechnungsnummern, die im Text stehen.
 *
 * Steckt eine ganz in einer anderen ("12345" in der Zahlungsreferenz
 * "KD999-12345"), zaehlen beide als eine: die Referenz wiederholt die Nummer
 * und nennt keine zweite Rechnung.
 */
function verschiedeneNummern(nummern: readonly unknown[], text: string): string[] {
  const formen = new Set<string>();
  for (const n of nummern) {
    if (typeof n !== 'string' || !/\p{N}/u.test(n) || !stehtWoertlich(n, text)) continue;
    const form = nummernform(n);
    if (form !== '') formen.add(form);
  }
  const alle = [...formen];
  return alle.filter((f) => !alle.some((g) => g !== f && g.includes(f)));
}

/** Ein Tag als Schluessel zum Vergleichen, mit zweistelligem Jahr: "19.10.25" und "19.10.2025" sind einer. */
function tagesschluessel(a: { tag: number; monat: number; jahr: number }): string {
  return `${a.tag}.${a.monat}.${a.jahr % 100}`;
}

/** Derselbe Schluessel aus JJJJ-MM-TT, oder null. */
function tagesschluesselAus(iso: unknown): string | null {
  const t = typeof iso === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim()) : null;
  return t ? tagesschluessel({ tag: Number(t[3]), monat: Number(t[2]), jahr: Number(t[1]) }) : null;
}

const DATUM_ROH = String.raw`\d{1,2}\s*\.\s*\d{1,2}\s*\.\s*(?:\d{4}|\d{2})`;
/** Zwei Daten als Spanne: "01.01.2025 bis 31.12.2025", "vom 01.01.2025 bis zum 31.12.2025", "01.01.25 - 31.12.25". */
const SPANNE = new RegExp(String.raw`(?<![\d.])(${DATUM_ROH})\s*(?:-|–|—|bis(?:\s+zum)?)\s*(${DATUM_ROH})(?!\d)`, 'gi');

/**
 * Die Spannen eines Blattes, je als Paar von Tagesschluesseln: die im Text als
 * Spanne stehen, und die Leistungszeitraeume der Lesung (des Kopfes und jeder
 * Zeile). ADR 0492, Punkt 5.
 */
function spannen(roh: Spannenquelle, text: string): Set<string> {
  const raus = new Set<string>();
  const paar = (a: string | null, b: string | null) => {
    if (a !== null && b !== null && a !== b) raus.add(`${a}|${b}`);
  };
  for (const m of text.matchAll(SPANNE)) {
    const a = datumsangaben(m[1])[0];
    const b = datumsangaben(m[2])[0];
    if (a !== undefined && b !== undefined) paar(tagesschluessel(a), tagesschluessel(b));
  }
  paar(tagesschluesselAus(roh.leistungszeitraum_von), tagesschluesselAus(roh.leistungszeitraum_bis));
  for (const z of Array.isArray(roh.positionen) ? roh.positionen : []) {
    if (z !== null && typeof z === 'object') paar(tagesschluesselAus(z.leistungszeitraum_von), tagesschluesselAus(z.leistungszeitraum_bis));
  }
  return raus;
}

/** Was `istAufstellung` ausser den Listen liest: die Leistungszeitraeume, wo es sie gibt. */
type Spannenquelle = Partial<Pick<RohBeleg, 'leistungszeitraum_von' | 'leistungszeitraum_bis' | 'positionen'>>;

/**
 * Die verschiedenen Daten, die im Text stehen, in jeder Schreibweise.
 *
 * Ein Eintrag zaehlt nur mit Tag, Monat und Jahr; "Dezember 2025" ist kein
 * Rechnungsdatum. Zwei Schreibweisen desselben Tages ("19.10.25",
 * "19.10.2025") sind ein Datum. Seit ADR 0492, Punkt 5 zaehlen zwei Daten
 * nicht, die zusammen Anfang und Ende einer Spanne sind (`spannen`): der
 * Leistungszeitraum, als zwei Rechnungsdaten gelesen.
 */
function verschiedeneDaten(daten: readonly unknown[], text: string, roh: Spannenquelle = {}): string[] {
  const imText = datumsangaben(text);
  const gleich = (a: { tag: number; monat: number; jahr: number; jahrStellen: 2 | 4 },
    b: { tag: number; monat: number; jahr: number; jahrStellen: 2 | 4 }) =>
    a.tag === b.tag && a.monat === b.monat
    && (a.jahrStellen === 4 && b.jahrStellen === 4 ? a.jahr === b.jahr : a.jahr % 100 === b.jahr % 100);
  const raus = new Set<string>();
  for (const d of daten) {
    if (typeof d !== 'string') continue;
    const angabe = datumsangaben(d)[0];
    if (angabe === undefined || !imText.some((t) => gleich(t, angabe))) continue;
    raus.add(tagesschluessel(angabe));
  }
  const alle = [...raus];
  const gespannt = spannen(roh, text);
  const inSpanne = new Set<string>();
  for (const a of alle) {
    for (const b of alle) {
      if (gespannt.has(`${a}|${b}`)) {
        inSpanne.add(a);
        inSpanne.add(b);
      }
    }
  }
  return alle.filter((a) => !inSpanne.has(a));
}

/**
 * Ob das Blatt eine Aufstellung mehrerer Rechnungen ist. ADR 0363, Punkt 1.
 *
 * Eine Zaehlung und kein Urteil: mehr als eine verschiedene Rechnungsnummer
 * oder mehr als ein verschiedenes Rechnungsdatum aus den Listen des
 * Fragebogens, und jedes davon steht im Text des Blattes. Was das Modell
 * nennt, aber nicht dasteht, zaehlt nicht. Zwei Daten, die Anfang und Ende
 * eines Zeitraums sind, zaehlen nicht (ADR 0492, Punkt 5).
 */
export function istAufstellung(
  roh: Pick<RohBeleg, 'rechnungsnummern' | 'rechnungsdaten'> & Spannenquelle,
  texte: readonly string[],
): boolean {
  const text = suchform(texte.join('\n'));
  if (text === '') return false;
  const nummern = Array.isArray(roh.rechnungsnummern) ? roh.rechnungsnummern : [];
  const daten = Array.isArray(roh.rechnungsdaten) ? roh.rechnungsdaten : [];
  return verschiedeneNummern(nummern, text).length > 1
    || verschiedeneDaten(daten, texte.join('\n'), roh).length > 1;
}

/**
 * Ob eine abgelegte Lesung (`beleg_extraktion.vorschlag`) das Blatt als
 * Aufstellung fuehrt. Die eine Regel fuer die Bestaetigung (ADR 0429) und den
 * Beleg in der Liste (ADR 0492, Punkt 10). Rein.
 */
export function aufstellungDerLesung(vorschlag: unknown): boolean {
  return vorschlag !== null && typeof vorschlag === 'object' && (vorschlag as { aufstellung?: unknown }).aufstellung === true;
}

// --- Die Lesung, eng am Blatt -----------------------------------------------------

/**
 * Die Rohfassung einer Rechnung, so eng am Blatt, wie es steht. ADR 0363,
 * Punkte 1, 8 und 9.
 *
 * - **Aufstellung** (`istAufstellung`): Rechnungsnummer und Rechnungsdatum
 *   bleiben leer, samt Fundstelle, und `aufstellung` ist gesetzt. Ein
 *   Kassenzeichen ausserhalb eines Bescheids ist eine Rechnungsnummer im
 *   falschen Feld (ADR 0314) und bleibt ebenso leer; sonst kaeme es ueber
 *   `ordneKassenzeichenEin` als Nummer zurueck.
 * - **Keine erfundene Steuer**: Nettobetrag, Bemessungsgrundlage und
 *   Steuerbetrag, die in keiner Schreibweise im Text stehen, werden verworfen.
 *   Der Satz einer Steuerzeile bleibt; ihn nennt der Fragebogen nur, wenn er
 *   dasteht.
 * - **Rabatt nur als Satz** (ADR 0402): der Betrag einer Nachlasszeile mit
 *   Prozentsatz, der nicht im Text steht, wird verworfen; ihn rechnet der Kern.
 * - **Lieferant** ohne Zusatz „(über …)“, den die Fundstelle nicht traegt, und
 *   ohne Web-Adresse (`lieferantVomBlatt`).
 *
 * Ohne Text gilt nichts davon: dann laesst sich nicht nachsehen, und nicht
 * nachsehen zu koennen ist kein Beweis, dass etwas fehlt. Rein und
 * idempotent; dieselbe Rohfassung, wenn nichts zu tun war.
 */
export function engAmBlatt(roh: RohBeleg, seitentexte: readonly string[]): RohBeleg {
  const texte = seitentexte.filter((t) => typeof t === 'string' && t.trim() !== '');
  if (texte.length === 0) return roh;
  const neu: RohBeleg = { ...roh };
  let geaendert = false;
  const setze = <K extends keyof RohBeleg>(feld: K, wert: RohBeleg[K]) => {
    if (neu[feld] === wert) return;
    neu[feld] = wert;
    geaendert = true;
  };

  if (istAufstellung(roh, texte)) {
    setze('rechnungsnummer', null);
    setze('rechnungsnummer_fundstelle', null);
    setze('rechnungsdatum', null);
    setze('rechnungsdatum_fundstelle', null);
    if (roh.dokumentart !== 'gebuehrenbescheid') {
      if (roh.kassenzeichen !== undefined) setze('kassenzeichen', null);
      if (roh.kassenzeichen_fundstelle !== undefined) setze('kassenzeichen_fundstelle', null);
    }
    setze('aufstellung', true);
  }

  const imText = betraegeImText(texte);
  const netto = nurVomBlatt(roh.nettobetrag, imText);
  if (typeof roh.nettobetrag === 'string' && netto !== roh.nettobetrag) {
    setze('nettobetrag', netto);
    if (roh.nettobetrag_fundstelle !== undefined) setze('nettobetrag_fundstelle', null);
  }
  if (Array.isArray(roh.steueraufteilung)) {
    let zeilenGeaendert = false;
    const zeilen = roh.steueraufteilung.map((z): RohSteuerzeile => {
      if (z === null || typeof z !== 'object') return z;
      const basis = nurVomBlatt(z.bemessungsgrundlage, imText);
      const steuer = nurVomBlatt(z.steuerbetrag, imText);
      if (basis === z.bemessungsgrundlage && steuer === z.steuerbetrag) return z;
      zeilenGeaendert = true;
      return { ...z, bemessungsgrundlage: basis, steuerbetrag: steuer };
    });
    if (zeilenGeaendert) setze('steueraufteilung', zeilen);
  }

  // Ein Rabatt mit Prozentsatz, dessen Betrag nicht im Text steht, hat das
  // Modell gerechnet: der Betrag gilt nicht als gelesen, den bildet der Kern
  // aus dem Satz (ADR 0402, Punkt 4). Ohne Satz bleibt er stehen; dann ist er
  // ein Lesefehler, den die Zeilensumme meldet, und keine Rechnung.
  if (Array.isArray(roh.positionen)) {
    let zeilenGeaendert = false;
    const zeilen = roh.positionen.map((z) => {
      if (z === null || typeof z !== 'object' || z.ist_nachlass !== true) return z;
      if (typeof z.nachlass_satz !== 'string' || z.nachlass_satz.trim() === '') return z;
      const betrag = nurVomBlatt(z.betrag, imText);
      if (betrag === z.betrag) return z;
      zeilenGeaendert = true;
      return { ...z, betrag };
    });
    if (zeilenGeaendert) setze('positionen', zeilen);
  }

  const lieferant = lieferantVomBlatt(roh.lieferant, roh.lieferant_fundstelle);
  if (lieferant !== (roh.lieferant ?? null)) setze('lieferant', lieferant);

  return geaendert ? neu : roh;
}
