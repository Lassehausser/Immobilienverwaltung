// Eine zweite Quelle fuer eine gelesene Angabe, und was einer Angabe trotz
// guter Wortsicherheit nicht zu trauen ist. ADR 0492.
//
// Warum es das gibt. Ob eine Angabe klar gelesen ist, misst `zustandAusMessung`
// (lib/lesezustand.ts) an **einer** Stelle gegen eine Schwelle (ADR 0306). Im
// Lauf vom 2026-11-10 stand der Lieferant 18-mal richtig da und trug doch
// „pruefen“, weil der eine Ausschnitt unter 0,9 lag, waehrend derselbe Name
// zwei- bis sechsmal auf dem Briefbogen stand (#1641). Umgekehrt war ein Wort
// vom Ordnerreiter am Bildrand Lieferant geworden (#1643 C).
//
// Hier steht, was die Bloecke der Texterkennung dazu sagen: wo derselbe Name
// noch steht, ob der Kasten am Bildrand liegt, ob eine Seite am Bildrand
// abgeschnitten ist (#1648 B). Gemessen wird an Bloecken, nicht an
// Vorkommen: am Blatt der Gemeinschaft stand „Fonds“ zweimal im selben Block,
// und das ist **eine** Stelle.
//
// Rein: kein Netz, keine Datenbank, kein Modell (Regel 3). Gerechnet wird nur
// mit Prozent der Seite, nie mit Geld.

import { anteilVon, type Dokumentseite, type Fundstelle, type Kastenanteil } from './beleg/bloecke.ts';
import { suchform } from './suche.ts';

/** Ein Block einer Seite, mit seinem Kasten in Prozent der angezeigten Seite. */
export type Blattblock = {
  /** Die laufende Nummer der Seite im Dokument, ab 1, wie `Fundstelle.seite`. */
  seite: number;
  text: string;
  /** `text`, `table`, `picture`, `header`, `footer` — was der Anbieter sagt. */
  art: string | null;
  kasten: Kastenanteil | null;
};

/** Die Bloecke jeder Seite, aufgerichtet wie die Rahmen der Fundstellen (`anteilVon`). */
export function bloeckeDer(seiten: readonly Dokumentseite[]): Blattblock[] {
  const raus: Blattblock[] = [];
  for (const s of seiten) {
    for (const b of s.inhalt.blocks ?? []) {
      const hatKasten = [b.topLeftX, b.topLeftY, b.bottomRightX, b.bottomRightY].every((z) => typeof z === 'number');
      raus.push({
        seite: s.nummer,
        text: b.content ?? '',
        art: b.type ?? null,
        kasten: hatKasten
          ? anteilVon(
            { x1: b.topLeftX as number, y1: b.topLeftY as number, x2: b.bottomRightX as number, y2: b.bottomRightY as number },
            s.inhalt.dimensions ?? {}, s.ausrichtung,
          )
          : null,
      });
    }
  }
  return raus;
}

/** Der kleinste Name, der durch Wiederholung klar werden kann, in Zeichen der Suchform. */
export const NAME_AB_ZEICHEN = 4;

/** Wie nah eine Kante des Kastens am Bildrand liegt, damit er „am Bildrand“ liegt, in Prozent. */
export const RAND_PROZENT = 2.5;

/**
 * Ob ein Kasten am Bildrand liegt: eine Kante hoechstens `RAND_PROZENT` vom
 * Rand, und er ist in beiden Richtungen kleiner als die halbe Seite. Ein
 * Block ueber die ganze Seite (so liefert der Anbieter manches Foto) sagt
 * ueber den Rand nichts. Gesetzt an den beiden Faellen des Laufs vom
 * 2026-11-10 (Abstand 0,0 % und 2,3 %).
 */
export function amBildrand(k: Kastenanteil): boolean {
  if (k.breite >= 50 || k.hoehe >= 50) return false;
  return k.links <= RAND_PROZENT || k.oben <= RAND_PROZENT
    || k.links + k.breite >= 100 - RAND_PROZENT || k.oben + k.hoehe >= 100 - RAND_PROZENT;
}

/** Ob die Suchform `name` als ganze Woerter in `text` steht. */
function enthaelt(text: string, name: string): boolean {
  return ` ${suchform(text)} `.includes(` ${name} `);
}

/** In wie vielen Bloecken der Name steht (Suchform, ganze Woerter). Zweimal im selben Block zaehlt einmal. */
export function bloeckeMitName(name: string, bloecke: readonly Blattblock[]): number {
  const n = suchform(name);
  if (n === '') return 0;
  return bloecke.filter((b) => enthaelt(b.text, n)).length;
}

/**
 * Woerter, die kein Name sind: was auf jedem Blatt steht. Besteht der
 * gelesene Lieferant nur aus solchen (und Zahlen), macht ihn keine zweite
 * Quelle klar (ADR 0492, Folgen 2026-11-12; Durchsicht 1, Befund 1).
 */
export const ALLGEMEINE_WOERTER: ReadonlySet<string> = new Set([
  'rechnung', 'rechnungen', 'rechnungsnummer', 'rechnungsdatum', 'rechnungsbetrag', 'seite', 'seiten', 'blatt', 'von', 'bis',
  'kunde', 'kunden', 'kundennummer', 'datum', 'betrag', 'betraege', 'summe', 'gesamt', 'gesamtbetrag', 'netto', 'brutto',
  'euro', 'eur', 'konto', 'kontonummer', 'bank', 'iban', 'bic', 'strasse', 'str', 'weg', 'platz', 'postfach', 'telefon', 'tel',
  'fax', 'email', 'mail', 'internet', 'www', 'nr', 'nummer', 'ust', 'mwst', 'steuer', 'steuernummer', 'zahlung', 'zahlbetrag',
  'hinweis', 'anlage', 'kopie', 'rechnungskopie', 'abrechnung', 'bescheid', 'fonds', 'evu', 'und', 'der', 'die', 'das', 'des',
  'fuer', 'fur', 'mit', 'gmbh', 'ag', 'kg', 'co', 'ohg', 'gbr', 'ev', 'mbh', 'ihr', 'ihre', 'sie', 'wir', 'uns',
  // Seit Durchsicht 2 zu A2.
  'herr', 'herrn', 'frau', 'familie', 'firma', 'eheleute', 'hausverwaltung', 'verwaltung', 'bankverbindung', 'absender',
  'empfanger', 'empfaenger', 'anschrift', 'kontakt', 'ansprechpartner', 'vertreten', 'durch', 'zu', 'handen', 'z', 'hd',
]);

/** Ob der Name nur aus allgemeinen Woertern und Zahlen besteht. */
export function istAllgemein(name: string): boolean {
  const woerter = suchform(name).split(' ').filter((w) => w !== '');
  return woerter.length === 0 || woerter.every((w) => ALLGEMEINE_WOERTER.has(w) || /^\d+$/.test(w));
}

/**
 * Was nie Lieferant aus einer zweiten Quelle sein kann: der Empfaenger und
 * sein Anschriftfeld, und die Namen, die der Vermieter als seine eigenen
 * gemerkt hat (`bin_ich`, `vertrete_ich`, ADR 0389). Texte wie gelesen.
 */
export type Fremde = {
  /** Der gelesene Empfaenger. */
  empfaenger?: readonly (string | null | undefined)[];
  /**
   * Der Text des Blocks, in dem der Empfaenger steht (die Fundstelle
   * `empfaenger`, das Anschriftfeld). Steht jedes eigene Wort des Namens darin,
   * zaehlt er nicht.
   */
  anschriftfeld?: readonly (string | null | undefined)[];
  /** Die eigenen Namen des Accounts. */
  eigene?: readonly string[];
};

/**
 * Ob der Name nur ein Ort ist: er beginnt mit einer Postleitzahl, oder er
 * steht in einem Block unmittelbar hinter einer (Durchsicht 2 zu A2,
 * Befund 4). „Stadt Sindelfingen“ als Absender und „71065 Sindelfingen“ in
 * der Anschrift sind sonst zwei Stellen.
 */
export function istOrt(name: string, bloecke: readonly Blattblock[]): boolean {
  const n = suchform(name);
  if (n === '' || /^\d{5}\b/.test(n)) return n !== '';
  return bloecke.some((b) => new RegExp(String.raw`(?:^| )\d{5} ${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`).test(suchform(b.text)));
}

/** Ob der Name im Anschriftfeld, beim Empfaenger oder unter den eigenen Namen steht. */
function istFremd(name: string, fremde: Fremde): boolean {
  // Jedes Wort des Namens, das kein allgemeines ist, im Block des Anschriftfelds:
  // dann stammt der Name von dort (Durchsicht 2 zu A2, Befund 4).
  const woerter = name.split(' ').filter((w) => w !== '' && !ALLGEMEINE_WOERTER.has(w) && !/^\d+$/.test(w));
  const imFeld = (t: string) => woerter.length > 0 && woerter.every((w) => enthaelt(t, w));
  if ((fremde.anschriftfeld ?? []).some((t) => typeof t === 'string' && imFeld(t))) return true;
  if ((fremde.empfaenger ?? []).some((t) => typeof t === 'string' && enthaelt(t, name))) return true;
  return (fremde.eigene ?? []).some((e) => {
    const eigen = suchform(e);
    return eigen !== '' && (enthaelt(e, name) || ` ${name} `.includes(` ${eigen} `));
  });
}

/**
 * Was den gelesenen Lieferanten ausser seiner Fundstelle traegt. ADR 0492,
 * Punkte 1 und 2. Rein.
 *
 * - `rand`: der Kasten seiner Fundstelle liegt am Bildrand, und der Name steht
 *   in hoechstens einem Block. Dann ist er nie klar, und nichts anderes zaehlt.
 * - `blatt`: der Name als Ganzes (alle seine Woerter, in Suchform) steht in
 *   mindestens zwei Bloecken, einer davon der seiner Fundstelle. Steht er auf
 *   dem Blatt laenger da, ist das in Ordnung: der gelesene ist ein Teil.
 * - `bekannt`: derselbe Name (Suchform) ist Lieferant an einem Dokument, das
 *   der Vermieter selbst bestaetigt hat (`bekannte`, in Suchform).
 * - null: nichts davon, oder kein Name, keine Fundstelle, ein zu kurzer Name,
 *   nur allgemeine Woerter, oder der Name des Empfaengers, seines
 *   Anschriftfelds oder des Vermieters selbst (`fremde`).
 */
export function quelleDesLieferanten(
  lieferant: string | null | undefined,
  fundstelle: Fundstelle | null | undefined,
  bloecke: readonly Blattblock[],
  bekannte: ReadonlySet<string> = new Set(),
  fremde: Fremde = {},
): 'blatt' | 'bekannt' | 'rand' | null {
  const name = suchform(lieferant);
  if (name === '' || fundstelle === null || fundstelle === undefined) return null;
  const stellen = bloeckeMitName(name, bloecke);
  if (amBildrand(fundstelle.kasten) && stellen <= 1) return 'rand';
  if (name.replace(/ /g, '').length < NAME_AB_ZEICHEN || istAllgemein(name) || istFremd(name, fremde) || istOrt(name, bloecke)) return null;
  if (stellen >= 2 && enthaelt(fundstelle.text, name)) return 'blatt';
  if (bekannte.has(name)) return 'bekannt';
  return null;
}

/**
 * Ob der gelesene Lieferant eines Blattes vom Bildrand stammt: der einzige
 * Block, in dem er steht, liegt am Bildrand (ADR 0492, Punkt 2). Ohne
 * Fundstelle, an den Bloecken allein. Rein. Fuer das Zusammenfuegen, wo ein
 * solcher Lieferant als nicht gelesen zaehlt (Folgen 2026-11-12).
 */
export function lieferantVomRand(lieferant: string | null | undefined, bloecke: readonly Blattblock[]): boolean {
  const name = suchform(lieferant);
  if (name === '') return false;
  const mit = bloecke.filter((b) => enthaelt(b.text, name));
  return mit.length === 1 && mit[0].kasten !== null && amBildrand(mit[0].kasten);
}

/**
 * Die Bloecke einer abgelegten Antwort der Texterkennung (`rohantwort`), mit
 * Kaesten in Prozent der gespeicherten Seite, ohne Aufrichten. Fuer Fragen,
 * die nur den Rand betreffen: ein Kasten an einer Kante liegt nach dem
 * Drehen an einer Kante. Rein.
 */
export function bloeckeDerAntwort(rohantwort: unknown): Blattblock[] {
  const seiten = (rohantwort as { pages?: unknown } | null)?.pages;
  if (!Array.isArray(seiten)) return [];
  const raus: Blattblock[] = [];
  seiten.forEach((s, i) => {
    const seite = s as { blocks?: Record<string, unknown>[]; dimensions?: { width?: number; height?: number } };
    const w = seite.dimensions?.width;
    const h = seite.dimensions?.height;
    for (const b of seite.blocks ?? []) {
      const [x1, y1, x2, y2] = [b.topLeftX, b.topLeftY, b.bottomRightX, b.bottomRightY];
      const mitKasten = typeof w === 'number' && typeof h === 'number' && w > 0 && h > 0
        && [x1, y1, x2, y2].every((z) => typeof z === 'number');
      raus.push({
        seite: i + 1,
        text: typeof b.content === 'string' ? b.content : '',
        art: typeof b.type === 'string' ? b.type : null,
        kasten: mitKasten
          ? { links: (x1 as number) / w * 100, oben: (y1 as number) / h * 100, breite: ((x2 as number) - (x1 as number)) / w * 100, hoehe: ((y2 as number) - (y1 as number)) / h * 100 }
          : null,
      });
    }
  });
  return raus;
}

/**
 * Ob zwei gelesene Lieferanten derselbe sind: einer steckt als ganze Woerter
 * im anderen (Suchform). Nur Namen mit mindestens einem Wort ausserhalb der
 * allgemeinen (Durchsicht 2 zu A2, Befund 6): „GmbH“ ist keiner.
 */
export function gleicherLieferant(a: string, b: string): boolean {
  const x = suchform(a);
  const y = suchform(b);
  if (istAllgemein(x) || istAllgemein(y)) return false;
  return ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `);
}

/** Ein gelesener Lieferant, der etwas sagt: mindestens ein Wort ausserhalb der allgemeinen. Sonst null. */
export function lieferantMitNamen(lieferant: string | null | undefined): string | null {
  return typeof lieferant === 'string' && !istAllgemein(lieferant) ? lieferant : null;
}

/** Wie nah ein Textblock dem Bildrand kommen muss, um anzustossen, in Prozent. */
export const ANSTOSS_PROZENT = 1;
/** Wie viele Textbloecke an derselben Kante anstossen muessen. */
export const ANSTOSS_MINDESTENS = 4;

/**
 * Die Seiten, die am Bildrand abgeschnitten sind (ADR 0492, Punkt 9). Rein.
 *
 * Eine Seite ist es, wenn an derselben Bildkante mindestens
 * `ANSTOSS_MINDESTENS` Textbloecke anstossen (hoechstens `ANSTOSS_PROZENT`
 * vom Rand) und sie mindestens ein Viertel ihrer Textbloecke sind. Bilder
 * zaehlen nicht, und kein Block ueber die halbe Seite: er sagt ueber den
 * Rand nichts. Ein gewoehnliches Blatt mit Rand ringsum, auch linksbuendig,
 * stoesst nirgends an.
 *
 * Was das nicht erkennt: einen Ausdruck, der schon auf dem Papier
 * abgeschnitten ist und ganz im Bild liegt (Offener Punkt der ADR).
 */
export function abgeschnitteneSeiten(bloecke: readonly Blattblock[]): number[] {
  const jeSeite = new Map<number, Kastenanteil[]>();
  for (const b of bloecke) {
    if (b.kasten === null || b.art === 'picture' || b.text.trim().length < 3) continue;
    if (b.kasten.breite >= 50 && b.kasten.hoehe >= 50) continue;
    jeSeite.set(b.seite, [...(jeSeite.get(b.seite) ?? []), b.kasten]);
  }
  const raus: number[] = [];
  for (const [seite, kaesten] of jeSeite) {
    const an = [
      kaesten.filter((k) => k.links <= ANSTOSS_PROZENT).length,
      kaesten.filter((k) => k.oben <= ANSTOSS_PROZENT).length,
      kaesten.filter((k) => k.links + k.breite >= 100 - ANSTOSS_PROZENT).length,
      kaesten.filter((k) => k.oben + k.hoehe >= 100 - ANSTOSS_PROZENT).length,
    ];
    const meiste = Math.max(...an);
    if (meiste >= ANSTOSS_MINDESTENS && meiste * 4 >= kaesten.length) raus.push(seite);
  }
  return raus.sort((a, b) => a - b);
}
