// Sortieren, bevor gelesen wird.
//
// Nicht jeder Beleg gehoert vor ein Modell. Eine E-Rechnung nach ZUGFeRD oder
// Factur-X ist ein ganz normal aussehendes PDF, in das die Rechnungsdaten
// zusaetzlich als XML eingebettet sind. Diese Daten sind exakt: Betrag,
// Steuersatz, Leistungszeitraum und Lieferant stehen als Feld da und nicht als
// Bild. Bei einer hybriden Rechnung ist der strukturierte Teil ausserdem der
// massgebliche, wenn Bild und XML voneinander abweichen.
//
// Ein Modell darauf loszulassen waere also nicht nur teurer, sondern falsch.
// Diese Datei entscheidet deshalb zuerst, welchen Weg eine Datei nimmt.
//
// Erkannt wird an den ersten Bytes, nicht an der Dateiendung. Eine Endung ist
// eine Behauptung des Absenders: ein Handyfoto, das jemand in .pdf umbenannt
// hat, faellt sonst durch und erzeugt einen Fehler an einer Stelle, an der ihn
// niemand erwartet.
//
// node:zlib ist eingebaut und keine neue Abhaengigkeit. Diese Datei laeuft
// deshalb serverseitig, nicht im Browser, und das ist auch ihr Ort: der Beleg
// liegt zu diesem Zeitpunkt bereits im Bucket. Einzige Ausnahme ist
// `xmlIstRechnung`, das die Annahme vor dem Ablegen fragt (ADR 0395).

import { inflateSync, inflateRawSync } from 'node:zlib';

export type Sortierung =
  /** Die Rechnungsdaten liegen strukturiert vor. Kein Modell noetig. */
  | { weg: 'e-rechnung'; format: 'zugferd' | 'xrechnung'; xml: string }
  /**
   * Es ist erkennbar eine E-Rechnung, das XML war aber nicht herauszuloesen.
   * Der Beleg geht dann den Modellweg, und der Nutzer erfaehrt, dass exakte
   * Daten vorhanden waren und nicht benutzt wurden. Stillschweigend auf das
   * Bild auszuweichen waere hier das Schlechteste.
   */
  | { weg: 'e-rechnung-verschlossen'; medientyp: string; grund: string }
  /** Nichts Strukturiertes vorhanden, das Modell liest. */
  | { weg: 'modell'; art: 'pdf' | 'bild'; medientyp: string }
  /** Nichts davon. Wird nicht weitergereicht. */
  | { weg: 'abgelehnt'; grund: string };

// --- Erkennung an den ersten Bytes -------------------------------------------

function beginntMit(daten: Uint8Array, bytes: number[], ab = 0): boolean {
  if (daten.length < ab + bytes.length) return false;
  return bytes.every((b, i) => daten[ab + i] === b);
}

/**
 * Der Medientyp, an den ersten Bytes erkannt, oder null.
 *
 * Bewusst nur die Typen, die der Bucket aus Migration 0011 zulaesst. Was hier
 * null ergibt, wird abgelehnt und nicht geraten.
 */
export function medientyp(daten: Uint8Array): string | null {
  if (beginntMit(daten, [0x25, 0x50, 0x44, 0x46])) return 'application/pdf'; // %PDF
  if (beginntMit(daten, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (beginntMit(daten, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (beginntMit(daten, [0x49, 0x49, 0x2a, 0x00]) || beginntMit(daten, [0x4d, 0x4d, 0x00, 0x2a])) {
    return 'image/tiff';
  }
  // WEBP und die HEIF-Familie tragen ihre Kennung nicht ganz vorn, sondern in
  // einem Kasten ab Byte 4 beziehungsweise 8.
  if (beginntMit(daten, [0x52, 0x49, 0x46, 0x46]) && beginntMit(daten, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp';
  }
  if (beginntMit(daten, [0x66, 0x74, 0x79, 0x70], 4)) {
    const marke = new TextDecoder().decode(daten.subarray(8, 12));
    if (['heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1'].includes(marke)) return 'image/heic';
    if (['mif2', 'avif'].includes(marke)) return 'image/heif';
  }
  // XML darf eine Byte-Reihenfolge-Marke und Leerraum vor sich haben.
  const kopf = new TextDecoder('utf-8', { fatal: false })
    .decode(daten.subarray(0, 200))
    .replace(/^﻿/, '')
    .trimStart();
  if (kopf.startsWith('<?xml') || kopf.startsWith('<')) return 'application/xml';
  return null;
}

// --- E-Rechnung --------------------------------------------------------------

/**
 * Die Wurzelelemente, an denen eine E-Rechnung zu erkennen ist.
 *
 * CrossIndustryInvoice ist das CII-Schema von UN/CEFACT, das ZUGFeRD, Factur-X
 * und die CII-Auspraegung der XRechnung benutzen. Invoice ist die UBL-Fassung
 * nach OASIS, die zweite zugelassene Auspraegung der XRechnung. Der Namensraum
 * steht als Praefix davor und wird deshalb nicht mitgeprueft.
 */
const WURZELN = ['CrossIndustryInvoice', 'CreditNote', 'Invoice'];

/**
 * Wie weit am Anfang eines Textes nach dem Wurzelelement gesucht wird, in
 * Bytes und damit hoechstens ebenso vielen Zeichen. ADR 0395.
 *
 * Gebraucht werden nur tausend Zeichen nach dem Vorspann (siehe
 * `istRechnungsXml`). Der Vorspann der offiziellen Musterdateien hat einige
 * tausend Zeichen; 64 KiB lassen ihm das Zehnfache. Ein Vorspann, der laenger
 * ist, laesst das Wurzelelement ungesehen: die Datei gilt dann nicht als
 * Rechnung und nimmt den Modellweg oder wird abgewiesen.
 *
 * Bis zum 2026-10-18 lief die Suche ueber den ganzen Text, mit Ausdruecken, die
 * ohne schliessendes Gegenstueck quadratisch werden (Issue #1174, Punkt 2):
 * 156 KB aus lauter `<?` brauchten 2,0 Sekunden, 270 KB `<!DOCTYPE` 3,7, auf
 * dem einen Faden, der alle Konten bedient.
 */
export const SUCHFENSTER = 64 * 1024;

/**
 * Der Anfang des Dokuments ohne Vorspann, Kommentare und Verarbeitungsanweisungen.
 *
 * Die offiziellen Musterdateien des Standards beginnen mit einem
 * Nutzungsrechte-Hinweis von mehreren tausend Zeichen, deutsch und englisch.
 * Ein Blick auf die ersten Zeichen der Datei trifft davon nur den Kommentar und
 * nie das Wurzelelement. Genau daran sind beim ersten Lauf gegen die
 * Musterdateien 26 von 27 CII-Rechnungen gescheitert, und dieselbe Ursache hat
 * jedes ZUGFeRD-PDF als "verschlossen" gemeldet, obwohl das XML herausgeloest
 * war.
 *
 * Kommentare werden deshalb uebersprungen und nicht ueberlesen. Ein Kommentar,
 * in dem das Wort Invoice vorkommt, waere sonst ein Treffer.
 *
 * Seit ADR 0395 von vorn nach hinten und nur im Suchfenster: je Stueck ein
 * `indexOf` nach seinem Ende, also linear. Ein Stueck ohne Ende heisst, vor dem
 * Wurzelelement steht etwas Unvollstaendiges, und dann ist es keine Rechnung.
 * Bis dahin entfernten drei Ausdruecke dieselben Stuecke ueberall im Text;
 * fuer die Frage, was vorn steht, kommt dasselbe heraus.
 */
function ohneVorspann(text: string): string {
  const s = text.length > SUCHFENSTER ? text.slice(0, SUCHFENSTER) : text;
  let i = s.charCodeAt(0) === 0xfeff ? 1 : 0;
  for (;;) {
    while (i < s.length && /\s/.test(s[i])) i++;
    let ende = -1;
    if (s.startsWith('<?', i)) {
      ende = s.indexOf('?>', i + 2);
      if (ende === -1) return '';
      i = ende + 2;
    } else if (s.startsWith('<!--', i)) {
      ende = s.indexOf('-->', i + 4);
      if (ende === -1) return '';
      i = ende + 3;
    } else if (s.slice(i, i + 9).toUpperCase() === '<!DOCTYPE') {
      ende = s.indexOf('>', i + 9);
      if (ende === -1) return '';
      i = ende + 1;
    } else {
      return s.slice(i);
    }
  }
}

function istRechnungsXml(text: string): boolean {
  // Nach dem Entfernen des Vorspanns steht das Wurzelelement vorn. Ein Fenster
  // von tausend Zeichen reicht dann und verhindert, dass ein Treffer tief im
  // Dokument als Wurzel durchgeht.
  const anfang = ohneVorspann(text).slice(0, 1000);
  return WURZELN.some((w) => new RegExp(`^<(?:[A-Za-z0-9_.-]+:)?${w}[\\s>]`).test(anfang));
}

/**
 * Ob die Bytes einer XML-Datei eine Rechnung nach XRechnung oder ZUGFeRD sind.
 *
 * Gelesen wird nur das Suchfenster. Steht auch hier, damit die Annahme
 * (`nimmBelegAn`) eine XML-Datei, die keine Rechnung ist, abweist, bevor sie
 * abgelegt ist (Issue #1174, Punkt 3; ADR 0395), nach derselben Regel wie das
 * Lesen danach.
 */
export function xmlIstRechnung(daten: Uint8Array): boolean {
  return istRechnungsXml(new TextDecoder('utf-8', { fatal: false }).decode(daten.subarray(0, SUCHFENSTER)));
}

/**
 * Ob eine XML-Datei Teile einer Webseite oder einer Grafik traegt: Elemente
 * aus dem Namensraum von XHTML oder SVG, oder ein `script`.
 *
 * Eine Rechnung nach XRechnung oder ZUGFeRD hat nichts davon. Bis zum
 * 2026-11-04 pruefte die Annahme nur das erste Element, und eine Datei mit
 * `<Invoice>` vorn und einem Skript darunter wurde abgelegt (#1550,
 * ADR 0395, Folgen). Gelesen werden die ersten 4 MiB. Eine XML-Rechnung darf
 * hoechstens 2 MiB haben (`HOECHSTENS_XML_ZEICHEN`); diese Grenze prueft die
 * Annahme erst danach, und was groesser ist, wird dort abgewiesen.
 */
export function xmlTraegtSeite(daten: Uint8Array): boolean {
  const text = new TextDecoder('utf-8', { fatal: false }).decode(daten.subarray(0, 4 * 1024 * 1024));
  return /\bxmlns(?::[\w.-]+)?\s*=\s*["']http:\/\/www\.w3\.org\/(?:1999\/xhtml|2000\/svg)["']/i.test(text)
    || /<\s*(?:[\w.-]+:)?script\b/i.test(text);
}

/** Hoechstens so viel entpackt ein einzelner Datenstrom. Entscheidung 6, ADR 0395. */
export const HOECHSTENS_JE_STROM = 2 * 1024 * 1024;

/** Hoechstens so viel ueber alle Datenstroeme einer Datei; danach wird abgebrochen. */
export const HOECHSTENS_JE_DATEI = 16 * 1024 * 1024;

/**
 * Was ein Versuch mindestens kostet, und bis wohin er klein ist.
 *
 * Gezaehlt wird gegen `HOECHSTENS_JE_DATEI` nicht nur, was herauskommt.
 * Ein Strom, der zwei Megabyte entpackt und dann an kaputten Daten scheitert,
 * hat die Arbeit getan und nichts geliefert; zaehlte nur das Gelieferte, liesse
 * sich die Grenze mit vielen solchen Stroemen umgehen. Deshalb entpackt jeder
 * Versuch zuerst hoechstens diese Menge. Gelingt das, kostet er sie; ist der
 * Strom laenger, geht es mit der vollen Grenze weiter, und ein Scheitern dort
 * kostet die volle Grenze.
 *
 * Damit ist auch die Zahl der Versuche je Datei begrenzt, auf 4096, und eine
 * Datei aus einer Million winziger Stroeme haelt nicht auf.
 */
const GRUNDKOSTEN = 4 * 1024;

/**
 * Was ein Versuch kostet, der gleich am Anfang an den Daten scheitert.
 *
 * Mehr als ein gelungener, weil ein Scheitern teurer ist: zlib wirft dann einen
 * Fehler mit Aufrufliste, am 2026-10-18 gemessen gut 40 Mikrosekunden gegen 16
 * fuer einen gelungenen kleinen Strom, unter Last ein Vielfaches. Hoechstens
 * 1024 solche Versuche je Datei. Was zu keinem Verfahren passt, etwa ein Bild in
 * JPEG, kommt gar nicht erst so weit (`kannPassen`) und kostet nichts.
 */
const FEHLVERSUCH = 16 * 1024;

type Entpacker = (stueck: Buffer, optionen: { maxOutputLength: number }) => Buffer;

/** Ob ein Versuch an der Grenze abgebrochen ist und nicht an den Daten. */
function ueberDerGrenze(fehler: unknown): boolean {
  return (fehler as { code?: unknown } | null)?.code === 'ERR_BUFFER_TOO_LARGE';
}

/**
 * Ein Versuch, mit seinen Kosten. `grenze` ist, was dieser Datei noch bleibt;
 * die Bytes sind null, wenn das Verfahren nicht passt oder die Grenze reisst.
 */
function versuche(entpacke: Entpacker, stueck: Buffer, grenze: number): { bytes: Buffer | null; kosten: number } {
  const klein = Math.min(GRUNDKOSTEN, grenze);
  try {
    const bytes = entpacke(stueck, { maxOutputLength: klein });
    return { bytes, kosten: GRUNDKOSTEN };
  } catch (fehler) {
    if (!ueberDerGrenze(fehler)) return { bytes: null, kosten: FEHLVERSUCH };
    if (klein === grenze) return { bytes: null, kosten: grenze };
  }
  const voll = Math.min(HOECHSTENS_JE_STROM, grenze);
  try {
    const bytes = entpacke(stueck, { maxOutputLength: voll });
    return { bytes, kosten: GRUNDKOSTEN + bytes.length };
  } catch {
    return { bytes: null, kosten: GRUNDKOSTEN + voll };
  }
}

/** Die beiden Schluesselwoerter als Bytes, einmal und nicht je Suche umgewandelt. */
const STREAM = Buffer.from('stream', 'latin1');
const ENDSTREAM = Buffer.from('endstream', 'latin1');

/** Die Datenbytes selbst, ungepackt. Gelesen wird ohnehin nur das Suchfenster. */
const UNGEPACKT: Entpacker = (b) => b;

/** Die drei Verfahren in der Reihenfolge, in der sie versucht werden. */
const VERFAHREN: readonly Entpacker[] = [inflateSync as Entpacker, inflateRawSync as Entpacker, UNGEPACKT];

/**
 * Ob ein Verfahren zu den ersten Bytes passen kann. Was hier nein sagt, wuerde
 * das Verfahren selbst am Anfang abweisen; die Frage spart nur, fuer jeden
 * Strom eines Bildes oder einer Schrift zlib anzuwerfen. Am 2026-10-18 waren
 * das bei hunderttausend winzigen Stroemen 200 Millisekunden ohne und unter
 * Last fast drei Sekunden mit diesem Anwerfen.
 */
function kannPassen(entpacke: Entpacker, roh: Buffer, von: number, bis: number): boolean {
  const laenge = bis - von;
  const b = (i: number) => roh[von + i];
  if (entpacke === inflateSync) {
    // Kopf nach RFC 1950: Verfahren 8 (deflate), und beide Bytes zusammen
    // durch 31 teilbar.
    return laenge >= 2 && (b(0) & 0x0f) === 8 && ((b(0) << 8) | b(1)) % 31 === 0;
  }
  if (entpacke === inflateRawSync) {
    // Erster Block nach RFC 1951: Art 3 gibt es nicht, und ein ungepackter
    // Block traegt seine Laenge zweimal, einmal umgekehrt.
    const art = (b(0) >> 1) & 3;
    if (art === 3) return false;
    return art !== 0 || (laenge >= 5 && ((b(1) | (b(2) << 8)) ^ (b(3) | (b(4) << 8))) === 0xffff);
  }
  // Ungepackt kommt nur in Frage, was nach Leerraum mit "<" beginnt.
  let i = laenge >= 3 && b(0) === 0xef && b(1) === 0xbb && b(2) === 0xbf ? 3 : 0;
  while (i < laenge && (b(i) === 0x20 || b(i) === 0x09 || b(i) === 0x0a || b(i) === 0x0d)) i++;
  return i < laenge && b(i) === 0x3c;
}

/**
 * Holt das eingebettete Rechnungs-XML aus einem PDF, oder null.
 *
 * Vorgehen mit Absicht grob: statt den Objektbaum des PDF zu zerlegen, werden
 * alle Datenstroeme der Reihe nach entpackt und daraufhin angesehen, ob dabei
 * ein Rechnungs-XML herauskommt. Der Objektbaum eines PDF laesst sich auf
 * mehrere gueltige Arten aufschreiben, und ein Zerleger, der eine davon nicht
 * kennt, faellt still auf das Bild zurueck.
 *
 * Die Pruefung am Ende ist streng: nur was sich entpacken laesst und ein
 * bekanntes Wurzelelement traegt, gilt als gefunden. Ein Stroem, der etwas
 * anderes enthaelt, wird uebergangen, nicht gemeldet.
 *
 * **Mit Grenzen, seit ADR 0395.** Bis zum 2026-10-18 entpackte diese Funktion
 * jeden Strom ganz: 200 MB Nullen packen sich auf 199 KB, und eine Datei an der
 * Uploadgrenze haette sich auf rund 25 GB entpackt (Issue #1174, Punkt 1).
 * Heute entpackt ein Strom hoechstens `HOECHSTENS_JE_STROM`, und ueber alle
 * Stroeme werden hoechstens `HOECHSTENS_JE_DATEI` gezaehlt (siehe
 * `GRUNDKOSTEN`). Ist das erreicht, ist kein XML gefunden: die Datei geht als
 * "verschlossen" oder ueber das Modell weiter, wie jedes PDF ohne XML.
 *
 * Damit Bilder und Schriften die Grenze nicht vor dem Anhang aufbrauchen,
 * kommen zuerst die Stroeme, die sich als eingebettete Datei ausweisen, und
 * Bilder gar nicht (Durchsicht vom 2026-10-18).
 */
export function holeEingebettetesXml(daten: Uint8Array): string | null {
  const roh = Buffer.from(daten.buffer, daten.byteOffset, daten.byteLength);
  const lauf: Lauf = { roh, dekodierer: new TextDecoder('utf-8', { fatal: false }), verbraucht: 0 };

  // Erster Durchgang: die Stroeme, deren Woerterbuch sie als eingebettete
  // Datei ausweist. ZUGFeRD und Factur-X verlangen `/Type /EmbeddedFile`, und
  // der Anhang steht bei den ueblichen Erzeugern ganz hinten; ohne diesen
  // Durchgang haetten Bilder und Schriften davor die Grenze aufgebraucht.
  const versucht = new Set<number>();
  for (let suche = 0; ;) {
    const marke = roh.indexOf(EINGEBETTET, suche);
    if (marke === -1) break;
    suche = marke + EINGEBETTET.length;
    // `/EmbeddedFiles` ist der Namensbaum, nicht der Strom.
    if (/[A-Za-z0-9]/.test(String.fromCharCode(roh[suche] ?? 0x20))) continue;
    const strom = naechsterStrom(roh, suche);
    if (strom === null) break;
    suche = strom.weiter;
    if (versucht.has(strom.inhalt)) continue;
    versucht.add(strom.inhalt);
    const ergebnis = versucheStrom(lauf, strom.inhalt, strom.ende);
    if (ergebnis !== undefined) return ergebnis;
  }

  // Zweiter Durchgang: jeder andere Strom der Reihe nach, wie bis zum
  // 2026-10-18 jeder. Ausser Bildern: ein Bild ist nie das XML.
  for (let ab = 0; ;) {
    const strom = naechsterStrom(roh, ab);
    if (strom === null) return null;
    const vorher = ab;
    ab = strom.weiter;
    if (strom.ende === strom.inhalt || versucht.has(strom.inhalt)) continue;
    if (!irgendeinVerfahrenKannPassen(roh, strom.inhalt, strom.ende)) continue;
    if (istBild(roh, vorher, strom.anfang)) {
      // Ein uebergangenes Bild kostet wenig, aber nicht nichts: sonst liesse
      // sich mit einer Million "Bildern" die Pruefung der Woerterbuecher
      // beliebig verlaengern.
      lauf.verbraucht += GRUNDKOSTEN / 4;
      if (lauf.verbraucht >= HOECHSTENS_JE_DATEI) return null;
      continue;
    }
    const ergebnis = versucheStrom(lauf, strom.inhalt, strom.ende);
    if (ergebnis !== undefined) return ergebnis;
  }
}

/** Was ein Durchgang mitfuehrt: die Bytes, den Dekodierer, das Verbrauchte. */
type Lauf = { roh: Buffer; dekodierer: TextDecoder; verbraucht: number };

/** Das Merkmal der eingebetteten Datei im Woerterbuch ihres Stroms. */
const EINGEBETTET = Buffer.from('/EmbeddedFile', 'latin1');

/** Wie weit vor dem Schluesselwort `stream` nach dessen Woerterbuch gesucht wird. */
const WOERTERBUCH = 2048;

/**
 * Der naechste Strom ab `ab`: wo das Schluesselwort steht, wo der Inhalt
 * beginnt und endet, und wo die Suche danach weitergeht. Null, wenn keiner
 * mehr kommt oder einer nicht endet.
 */
function naechsterStrom(roh: Buffer, ab: number): { anfang: number; inhalt: number; ende: number; weiter: number } | null {
  // Nicht einfach "stream": das Wort steckt auch in "endstream" und die Suche
  // liefe dann im Kreis. In einem PDF steht vor dem Schluesselwort immer ein
  // Zeilenumbruch oder ein Leerzeichen.
  let anfang = ab;
  for (;;) {
    anfang = roh.indexOf(STREAM, anfang);
    if (anfang === -1) return null;
    const davor = anfang === 0 ? 0x20 : roh[anfang - 1];
    if (davor !== 0x64 /* d, also endstream */) break;
    anfang += 'stream'.length;
  }
  // Nach dem Schluesselwort steht ein Zeilenumbruch, entweder \r\n oder \n.
  let inhalt = anfang + 'stream'.length;
  if (roh[inhalt] === 0x0d) inhalt += 1;
  if (roh[inhalt] === 0x0a) inhalt += 1;
  const ende = roh.indexOf(ENDSTREAM, inhalt);
  if (ende === -1) return null;
  return { anfang, inhalt, ende, weiter: ende + 'endstream'.length };
}

/** Ob das Woerterbuch vor dem Strom ihn als Bild ausweist. Gelesen nur seit dem letzten Strom. */
function istBild(roh: Buffer, vorher: number, anfang: number): boolean {
  const fenster = roh.subarray(Math.max(vorher, anfang - WOERTERBUCH), anfang);
  const objekt = fenster.lastIndexOf('obj');
  return /\/Subtype\s*\/Image\b/.test(fenster.subarray(objekt === -1 ? 0 : objekt).toString('latin1'));
}

function irgendeinVerfahrenKannPassen(roh: Buffer, von: number, bis: number): boolean {
  return VERFAHREN.some((v) => kannPassen(v, roh, von, bis));
}

/**
 * Ein Strom mit allen Verfahren. Der Text, wenn er eine Rechnung ist; null,
 * wenn die Grenze der Datei erreicht ist (dann wird abgebrochen); undefined,
 * wenn es weitergeht.
 */
function versucheStrom(lauf: Lauf, inhalt: number, ende: number): string | null | undefined {
  const { roh, dekodierer } = lauf;
  if (ende === inhalt) return undefined;
  // Erst geschnitten, wenn ein Verfahren passen kann: bei hunderttausend
  // Stroemen kostet schon das Schneiden selbst.
  let stueck: Buffer | null = null;
  for (const entpacke of VERFAHREN) {
    if (lauf.verbraucht >= HOECHSTENS_JE_DATEI) return null;
    if (!kannPassen(entpacke, roh, inhalt, ende)) continue;
    stueck ??= roh.subarray(inhalt, ende);
    const { bytes, kosten } = versuche(entpacke, stueck, HOECHSTENS_JE_DATEI - lauf.verbraucht);
    lauf.verbraucht += kosten;
    if (bytes === null) continue; // Nicht dieses Verfahren, oder ueber der Grenze.
    // Erst der Anfang: ob es eine Rechnung ist, steht im Suchfenster. Den
    // ganzen Text gibt es nur fuer den Treffer.
    if (istRechnungsXml(dekodierer.decode(bytes.subarray(0, SUCHFENSTER)))) return dekodierer.decode(bytes);
    // Ein Strom, der sich entpacken liess, ist mit diesem Verfahren gepackt;
    // die anderen beiden finden darin nichts.
    if (entpacke !== UNGEPACKT) break;
  }
  return lauf.verbraucht >= HOECHSTENS_JE_DATEI ? null : undefined;
}

/**
 * Erkennt an den Anhangsnamen, dass ein PDF eine E-Rechnung ist.
 *
 * Diese Namen schreibt der Standard vor. Sie stehen unverschluesselt im PDF,
 * auch wenn der Datenstrom selbst nicht zu entpacken ist. Damit laesst sich
 * unterscheiden: hier war nichts, oder hier war etwas und es kam nicht heraus.
 */
const ANHANGSNAMEN = [
  'factur-x.xml',
  'zugferd-invoice.xml',
  'xrechnung.xml',
  'order-x.xml',
  'zugferd-invoice.XML',
];

export function sieht_nach_erechnung_aus(daten: Uint8Array): boolean {
  const text = new TextDecoder('latin1').decode(daten);
  return ANHANGSNAMEN.some((n) => text.toLowerCase().includes(n.toLowerCase()));
}

// --- Die Entscheidung --------------------------------------------------------

/**
 * Entscheidet, welchen Weg eine hochgeladene Datei nimmt.
 *
 * Der Dateiname wird nur fuer die Begruendung benutzt, nie fuer die
 * Entscheidung.
 */
export function sortiere(daten: Uint8Array, dateiname = 'die Datei'): Sortierung {
  if (daten.length === 0) {
    return { weg: 'abgelehnt', grund: `${dateiname} ist leer.` };
  }

  const typ = medientyp(daten);

  if (typ === null) {
    return {
      weg: 'abgelehnt',
      grund:
        `${dateiname} ist kein bekannter Belegtyp. Erwartet werden PDF, XML oder ein Foto ` +
        '(JPEG, PNG, HEIC, WEBP, TIFF).',
    };
  }

  if (typ === 'application/xml') {
    if (xmlIstRechnung(daten)) {
      const text = new TextDecoder('utf-8', { fatal: false }).decode(daten).replace(/^﻿/, '');
      return { weg: 'e-rechnung', format: 'xrechnung', xml: text };
    }
    return {
      weg: 'abgelehnt',
      grund:
        `${dateiname} ist zwar XML, aber keine Rechnung nach XRechnung oder ZUGFeRD. ` +
        'Erwartet wird CrossIndustryInvoice oder Invoice als äußerstes Element.',
    };
  }

  if (typ === 'application/pdf') {
    const xml = holeEingebettetesXml(daten);
    if (xml !== null) {
      return { weg: 'e-rechnung', format: 'zugferd', xml };
    }
    if (sieht_nach_erechnung_aus(daten)) {
      return {
        weg: 'e-rechnung-verschlossen',
        medientyp: typ,
        grund:
          `${dateiname} trägt einen Anhang mit dem Namen einer E-Rechnung, aber der Inhalt ` +
          'war nicht herauszuloesen. Die Zahlen werden deshalb aus dem Bild gelesen, obwohl ' +
          'sie in der Datei genau vorliegen. Das ist ein Fall zum Ansehen.',
      };
    }
    return { weg: 'modell', art: 'pdf', medientyp: typ };
  }

  return { weg: 'modell', art: 'bild', medientyp: typ };
}
