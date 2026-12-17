// Welche gelesenen Zeilen einer Rechnung keine Position werden. ADR 0475,
// Issues #1600 und #1602.
//
// Gelesen wird jede Zeile des Blattes, so wie sie dasteht. Nicht jede ist
// eine Leistung: eine Zeile ueber 0,00 Euro, eine Leistung auf Kulanz, ein
// Satz des Monteurs, an den das Modell den Betrag der Folgezeile gehaengt
// hat, eine Hausgeldzahlung oder der Nettobetrag einer Steuertabelle. Im
// Testlauf vom 2026-11-09 wurden sie alle zu Karten, und eine davon
// verdoppelte einen Betrag.
//
// Hier wird nichts gedeutet, was nicht dasteht, und nichts gerechnet ausser
// Addition ganzer Cent (Regel 1, Regel 3). Eine Zeile mit Geld faellt nur
// weg, wenn ihr Wortlaut sie als Zahlung nennt oder die Zeilen ohne sie genau
// aufgehen; im Zweifel bleibt sie. Die Zeile bleibt in der Lesung und am
// Entwurf sichtbar (`VorbelegteZeile.einzelzeilen`), sie wird nur keine
// Position.
//
// Rein: keine Datenbank, kein Client, keine Uhr. Gebraucht von der Pruefung
// (pruefung.ts, fuer neue Lesungen) und von der Vorbelegung
// (lib/belegvorbelegung.ts, auch fuer schon abgelegte Lesungen).

import { vergleichsform } from './zuordnung.ts';

/**
 * Warum eine gelesene Zeile keine Position wird. `ohne_preis` seit ADR 0484,
 * Punkt 7 (#1643, Teil D): die Zeile hat keinen eigenen Preis.
 */
export type Wegfallgrund = 'nullbetrag' | 'kulanz' | 'hinweis' | 'zahlung' | 'steuer' | 'ohne_preis' | 'doppelt';

/** Was die Regel von einer Zeile braucht. */
export type Zeilenangabe = {
  bezeichnung: string | null;
  betragCent: number | null;
  fundstelle: string | null;
  /** Was der Fragebogen ueber die Zeile sagt (seit ADR 0475), sonst fehlt es. */
  zeilenart?: string | null;
  /** Der erste Tag der Leistung, wenn gelesen; entscheidet, welcher doppelte Block bleibt (Punkt 6). */
  von?: string | null;
};

/** Was die Regel vom Kopf der Rechnung braucht. */
export type Rechnungskopf = {
  dokumentart: string | null;
  bruttobetragCent: number | null;
  nettobetragCent: number | null;
  /** Je Steuersatz die gedruckte Bemessungsgrundlage und der Steuerbetrag. */
  steuer: ReadonlyArray<{ bemessungCent: number | null; steuerCent: number | null }>;
};

const KULANZ = /(^| )kulanz/;

/** Zahlungen auf einer Hausgeldabrechnung: das Hausgeld je Monat, seine Nachberechnung, die Umbuchung des Vorschusses. „Ausgeld“ ist ein gemessener Lesefehler (Testlauf 2026-11-09). */
const HAUSGELDZAHLUNG = /^(h?ausgeld( |$)|umbuchung( |$)|vorschuss( |$)|vorschuesse( |$))/;

/** Zahlungen auf jeder Rechnung: was schon gezahlt ist oder kuenftig gezahlt wird. */
const ZAHLUNG = /(^| )(neuer (monatlicher )?abschlag|abschlagszahlung(en)?|bereits gezahlt|geleistete zahlung(en)?)( |$)/;

/** Ein Betrag in der Schreibweise eines deutschen Blattes, mit und ohne Tausenderpunkt. */
function schreibweisen(cent: number): string[] {
  const betrag = Math.abs(cent);
  const euro = Math.floor(betrag / 100);
  const rest = String(betrag % 100).padStart(2, '0');
  const mitPunkt = String(euro).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return [...new Set([`${euro},${rest}`, `${mitPunkt},${rest}`])];
}

/** Ob der Betrag im Ausschnitt steht. Ohne Ausschnitt: unbekannt, also ja. */
function stehtIm(fundstelle: string | null, cent: number): boolean {
  if (fundstelle === null || fundstelle.trim() === '') return true;
  return schreibweisen(cent).some((s) => fundstelle.includes(s));
}

function summe(zeilen: readonly Zeilenangabe[], ohne: ReadonlySet<number>): number | null {
  let s = 0;
  for (let i = 0; i < zeilen.length; i += 1) {
    if (ohne.has(i)) continue;
    const b = zeilen[i].betragCent;
    if (b === null) return null;
    s += b;
  }
  return s;
}

/** Ob die Zeilen ohne `ohne` auf den Rechnungsbetrag, den Nettobetrag oder Netto plus gedruckte Steuer aufgehen. */
function gehtAuf(zeilen: readonly Zeilenangabe[], ohne: ReadonlySet<number>, kopf: Rechnungskopf): boolean {
  const s = summe(zeilen, ohne);
  if (s === null) return false;
  const steuer = kopf.steuer.length > 0 && kopf.steuer.every((z) => z.steuerCent !== null)
    ? kopf.steuer.reduce((a, z) => a + Math.abs(z.steuerCent as number), 0) : null;
  return s === kopf.bruttobetragCent || s === kopf.nettobetragCent
    || (steuer !== null && kopf.bruttobetragCent !== null && s + steuer === kopf.bruttobetragCent);
}

/**
 * Je gelesener Zeile, warum sie keine Position wird, oder null. Rein.
 *
 * 1. **0,00 Euro**: faellt immer weg; mit „Kulanz“ im Wortlaut als `kulanz`.
 * 2. **Zahlung**: der Wortlaut nennt eine Zahlung -- auf einer
 *    Hausgeldabrechnung das Hausgeld je Monat, seine Nachberechnung und die
 *    Umbuchung des Vorschusses, auf jeder Rechnung ein neuer Abschlag oder
 *    eine schon geleistete Zahlung.
 * 3. **Hinweis**: der Betrag der Zeile steht nicht in ihrem eigenen
 *    Ausschnitt, aber gleich in dem der Folgezeile. Das Modell hat einem Satz
 *    ohne Betrag den der naechsten Zeile gegeben; er zaehlt einmal.
 * 4. **Ohne eigenen Preis** (ADR 0484, Punkt 7): eine Zeile ohne Betrag,
 *    die kein Hinweis ist, und eine Zeile, die den Betrag einer anderen
 *    traegt, ohne dass er in ihrem eigenen Ausschnitt steht. Nur, wenn die
 *    Zeilen ohne sie aufgehen. Tragen zwei Zeilen denselben Betrag und fehlt
 *    er in beiden Ausschnitten, faellt die erste: das Modell nimmt den Preis
 *    der Zeile darunter, wie beim Hinweis oben.
 * 5. **Steuer** und alles, was der Fragebogen als Hinweis, Zahlung oder
 *    Steuer fuehrt: nur, wenn die Zeilen ohne sie aufgehen und mit ihr
 *    nicht. Eine Zeile mit dem Nettobetrag oder einem Betrag der
 *    Steuertabelle gilt dafuer als Steuerzeile.
 *
 * 6. **Doppelt** (#1602, Nachpruefung vom 2026-11-14): das Modell hat
 *    dieselben Zeilen zweimal gelesen, etwa aus der Uebersicht und aus der
 *    Aufschluesselung eines Bescheids. Nur, wenn die Zeilen sonst nicht
 *    aufgehen, sich in zwei aufeinanderfolgende Bloecke teilen, die genau
 *    dieselben Betraege tragen, und jeder Block fuer sich aufgeht. Es bleibt
 *    der Block, an dem mehr Zeilen einen Leistungszeitraum tragen, bei
 *    Gleichstand der zweite; der andere faellt.
 *
 * Fiele jede Zeile weg, faellt keine: eine Rechnung ohne Position waere
 * schlimmer als eine Karte zu viel.
 */
export function wegfallendeZeilen(zeilen: readonly Zeilenangabe[], kopf: Rechnungskopf): Array<Wegfallgrund | null> {
  const grund: Array<Wegfallgrund | null> = zeilen.map(() => null);
  const text = (z: Zeilenangabe) => vergleichsform(z.bezeichnung ?? '');

  zeilen.forEach((z, i) => {
    if (z.betragCent === 0) {
      grund[i] = KULANZ.test(text(z)) || KULANZ.test(vergleichsform(z.fundstelle ?? '')) ? 'kulanz' : 'nullbetrag';
      return;
    }
    // Ein Satz ohne Betrag, den der Fragebogen als Hinweis fuehrt.
    if (z.betragCent === null && z.zeilenart === 'hinweis') {
      grund[i] = 'hinweis';
      return;
    }
    const t = text(z);
    if ((kopf.dokumentart === 'hausgeldabrechnung' && HAUSGELDZAHLUNG.test(t)) || ZAHLUNG.test(t)) {
      grund[i] = 'zahlung';
      return;
    }
    const n = zeilen[i + 1];
    if (z.betragCent !== null && n !== undefined && n.betragCent === z.betragCent
      && !stehtIm(z.fundstelle, z.betragCent) && stehtIm(n.fundstelle, z.betragCent)) {
      grund[i] = 'hinweis';
    }
  });

  // Zeilen, die nur fallen, wenn die Rechnung ohne sie aufgeht.
  const weg = () => new Set(grund.flatMap((g, i) => (g === null ? [] : [i])));

  // Ohne eigenen Preis (ADR 0484, Punkt 7): erst die Zeilen ohne Betrag,
  // zusammen, dann je eine Zeile mit dem Betrag einer anderen.
  const ohneBetrag = zeilen.flatMap((z, i) => (grund[i] === null && z.betragCent === null ? [i] : []));
  if (ohneBetrag.length > 0 && ohneBetrag.length < zeilen.length && gehtAuf(zeilen, new Set([...weg(), ...ohneBetrag]), kopf)) {
    for (const i of ohneBetrag) grund[i] = 'ohne_preis';
  }
  if (!gehtAuf(zeilen, weg(), kopf)) {
    zeilen.forEach((z, i) => {
      const b = z.betragCent;
      if (grund[i] !== null || b === null || z.fundstelle === null || stehtIm(z.fundstelle, b)) return;
      const andere = zeilen.some((a, j) => j !== i && grund[j] === null && a.betragCent === b
        && (j > i || stehtIm(a.fundstelle, b)));
      if (!andere) return;
      const ohne = weg();
      ohne.add(i);
      if (gehtAuf(zeilen, ohne, kopf)) grund[i] = 'ohne_preis';
    });
  }

  if (!gehtAuf(zeilen, weg(), kopf)) {
    const steuerbetraege = new Set<number>([
      ...(kopf.nettobetragCent !== null ? [kopf.nettobetragCent] : []),
      ...kopf.steuer.flatMap((s) => [s.bemessungCent, s.steuerCent].filter((c): c is number => c !== null)),
    ]);
    zeilen.forEach((z, i) => {
      if (grund[i] !== null || z.betragCent === null) return;
      const art = z.zeilenart ?? null;
      const kandidat: Wegfallgrund | null = art === 'hinweis' || art === 'zahlung' || art === 'steuer' ? art
        : steuerbetraege.has(z.betragCent) ? 'steuer' : null;
      if (kandidat === null) return;
      const ohne = weg();
      ohne.add(i);
      if (gehtAuf(zeilen, ohne, kopf)) grund[i] = kandidat;
    });
  }

  if (!gehtAuf(zeilen, weg(), kopf)) {
    const doppelt = doppelterBlock(zeilen, weg(), kopf);
    if (doppelt !== null) for (const i of doppelt) grund[i] = 'doppelt';
  }

  return grund.every((g) => g !== null) ? zeilen.map(() => null) : grund;
}

/**
 * Die Zeilen des Blocks, der doppelt gelesen ist, oder null (Punkt 6 oben).
 * Verglichen wird nur, was nicht schon wegfaellt. Rein; nur Vergleiche und
 * die Addition aus `gehtAuf`.
 */
function doppelterBlock(zeilen: readonly Zeilenangabe[], weg: ReadonlySet<number>, kopf: Rechnungskopf): number[] | null {
  const aktiv = zeilen.flatMap((_, i) => (weg.has(i) ? [] : [i]));
  if (aktiv.length < 4 || aktiv.length % 2 !== 0) return null;
  const haelfte = aktiv.length / 2;
  const vorn = aktiv.slice(0, haelfte);
  const hinten = aktiv.slice(haelfte);
  const betraege = (bl: number[]) => bl.map((i) => zeilen[i].betragCent);
  const a = betraege(vorn);
  const b = betraege(hinten);
  if (a.some((c) => c === null) || b.some((c) => c === null)) return null;
  const sortiert = (l: (number | null)[]) => (l as number[]).slice().sort((x, y) => x - y).join(',');
  if (sortiert(a) !== sortiert(b)) return null;
  const ohne = (bl: number[]) => new Set([...weg, ...bl]);
  if (!gehtAuf(zeilen, ohne(vorn), kopf) || !gehtAuf(zeilen, ohne(hinten), kopf)) return null;
  const mitZeitraum = (bl: number[]) => bl.filter((i) => typeof zeilen[i].von === 'string').length;
  return mitZeitraum(vorn) > mitZeitraum(hinten) ? hinten : vorn;
}

/**
 * Worauf sich die Zeilen summieren, die eine Position werden. Rein. Dieselbe
 * Probe wie in pruefung.ts, ohne den Spielraum gerechneter Rabatte: die
 * Vorbelegung braucht sie nur fuer schon abgelegte Lesungen, deren Pruefung
 * eine wegfallende Zeile noch mitgezaehlt hat.
 */
export function basisDerZeilen(
  betraege: readonly (number | null)[],
  kopf: Rechnungskopf,
): 'netto' | 'brutto' | 'unklar' {
  if (betraege.length === 0 || betraege.some((b) => b === null)) return 'unklar';
  const s = (betraege as number[]).reduce((a, b) => a + b, 0);
  if (kopf.bruttobetragCent !== null && s === kopf.bruttobetragCent) return 'brutto';
  if (kopf.nettobetragCent !== null && s === kopf.nettobetragCent) return 'netto';
  const steuer = kopf.steuer.length > 0 && kopf.steuer.every((z) => z.steuerCent !== null)
    ? kopf.steuer.reduce((a, z) => a + Math.abs(z.steuerCent as number), 0) : null;
  if (steuer !== null && steuer > 0 && kopf.bruttobetragCent !== null && s + steuer === kopf.bruttobetragCent) return 'netto';
  return 'unklar';
}

/**
 * Ob eine Zeile als eigene Rabatt- oder Nachlasszeile dasteht: ihr Wortlaut
 * nennt Rabatt, Nachlass oder einen Abzug. Eine Prozentspalte neben einem
 * gewoehnlichen Betrag ist kein Nachlass (#1602, B-R2): dort stand „5,0%“ in
 * jeder Zeile einer Dienstleistungsrechnung, und jede wurde negativ.
 */
export function istEigeneNachlasszeile(bezeichnung: string | null): boolean {
  return /rabatt|nachlass|(^| )(abzueglich|abzgl|abz)( |$)/.test(vergleichsform(bezeichnung ?? ''));
}

/**
 * Ob ein Ausschnitt Lohnkosten nennt (#1602, ADR 0475). Nur ein Betrag mit
 * einem dieser Woerter daneben ist Lohn vom Blatt; „Monteurstunden“ allein
 * sind es nicht -- dort hatte das Modell den Betrag der Zeile als Lohn
 * eingetragen, obwohl das Blatt keine Lohnkosten nennt.
 */
export function nenntLohn(text: string | null | undefined): boolean {
  return /lohn|arbeitskosten|35a|35 a|haushaltsnah|dienstleistung/.test(vergleichsform(text ?? ''));
}
