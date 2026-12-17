// Was auf den gelesenen Seiten eines Dokuments steht, grob. Issue #314.
//
// Warum es das gibt. Ein Altvertrag war so hochgeladen, dass nur die hinteren
// Seiten vorlagen -- im Betrachter Seite 9 mit § 20 bis § 23. Die Stammdaten
// stehen vorn, gefunden wurde fast nichts, und die Oberflaeche konnte nur
// vermuten: "Meist fehlen die ersten Seiten". Sie wusste nicht, was auf den
// Seiten steht, auf denen nichts gefunden wurde. Diese Datei sagt es ihr: je
// Seite die Paragraphen und Ueberschriften, die dort anfangen, und ob dort ein
// Vertragskopf steht. Den Satz bildet die Oberflaeche.
//
// **Rein und ohne Modell** (Regel 3, ADR 0036). Gelesen wird der Text, den die
// Texterkennung ohnehin abgelegt hat; hier wird nur gezaehlt, was dasteht.
//
// Die Muster stehen hier und nicht in gruppierung.ts, obwohl die Paragraphen
// dort ebenso gesucht werden: dort entscheiden sie ueber das Zusammenfuegen,
// hier nur ueber eine Auskunft, und eine Aenderung am einen soll das andere
// nicht still mitnehmen. Dieselbe Ueberlegung wie in schreiben.ts.

import type { Textseite } from './schreiben.ts';

/** Was auf einer Seite erkannt wurde. */
export type Seiteninhalt = {
  /** Die laufende Nummer im Dokument, ab 1, wie der Pruefbildschirm sie zeigt. */
  seite: number;
  /** Ob die Seite Text traegt. Falsch: nicht gelesen, oder die Texterkennung fand nichts. */
  mit_text: boolean;
  /**
   * Die Paragraphen, die auf dieser Seite eine Ueberschrift anfangen, als Zahl,
   * aufsteigend und ohne Doppel: `[20, 21, 22, 23]` fuer "§ 20" bis "§ 23".
   * Ein Verweis mitten im Satz ("gemaess § 556 BGB") zaehlt nicht.
   */
  paragraphen: number[];
  /**
   * Die Ueberschriften der Seite, woertlich und ohne Auszeichnung, in ihrer
   * Reihenfolge: "§ 20 Schlussbestimmungen", "Hausordnung". Hoechstens
   * `HOECHSTENS_UEBERSCHRIFTEN`, und keine laenger als `HOECHSTENS_ZEICHEN`.
   */
  ueberschriften: string[];
  /**
   * Ob auf dieser Seite ein Vertragskopf steht: der Titel ("Mietvertrag",
   * "Wohnraummietvertrag") oder die Parteien ("Zwischen ... und ... wird
   * folgender Mietvertrag geschlossen"). Dort stehen bei jedem Vordruck
   * Mieter, Anschrift und Miete.
   */
  vertragskopf: boolean;
};

export const HOECHSTENS_UEBERSCHRIFTEN = 12;
export const HOECHSTENS_ZEICHEN = 100;

/** Wie weit oben auf einer Seite der Kopf stehen darf, in Zeilen mit Inhalt. */
const KOPFZEILEN = 15;

/* Ein Paragraph am Zeilenanfang, auch hinter Rauten, Fettdruck oder Zitat. */
const PARAGRAPH = /^[\s#>*_]*§\s*(\d{1,3})(?!\d)/;

/* Der Titel eines Mietvertrags als ganze Zeile: "Mietvertrag",
   "Wohnraummietvertrag", "Mietvertrag für Wohnraum (Staffelmiete)". Nicht
   "Anlage zum Mietvertrag" und kein Satz: kein Punkt, kein Doppelpunkt.
   Die Fusszeile des Vordrucks ("Mietvertrag des Verlags ... Version 10/2021")
   ist laenger und faellt ueber die Laenge heraus. */
const TITEL = /^[\p{L}-]*mietvertrag\b[^.§:]*$/iu;
const TITEL_HOECHSTENS = 60;

/* "Zwischen ... und ... wird folgender Mietvertrag geschlossen". */
const GESCHLOSSEN = /\b(?:wird|werden)\s+(?:folgender|nachstehender|der\s+folgende|nachfolgender)\s+(?:[\p{L}-]+\s+)?[\p{L}-]*vertrag\s+(?:geschlossen|vereinbart|abgeschlossen)/iu;

/* "Zwischen" am Anfang einer Kopfzeile, und irgendwo auf der Seite ein
   Vermieter. Mitten im Satz ("Vereinbarungen zwischen Vermieter und Mieter")
   zaehlt es nicht. */
const ZWISCHEN = /^zwischen\b/i;
const VERMIETER = /\bvermieter/i;

/** Eine Zeile ohne Markdown-Zeichen, getrimmt. */
function ohneAuszeichnung(zeile: string): string {
  return zeile.replace(/^[\s#>]+/, '').replace(/[*_`~|]/g, '').replace(/\s+/g, ' ').trim();
}

/** Die Zeilen mit Inhalt. */
function inhaltszeilen(text: string): string[] {
  return text.split('\n').map(ohneAuszeichnung).filter((z) => /[\p{L}\d§]/u.test(z));
}

function paragraphenAuf(text: string): number[] {
  const gefunden = new Set<number>();
  for (const zeile of text.split('\n')) {
    const t = PARAGRAPH.exec(zeile);
    if (!t) continue;
    const n = Number(t[1]);
    if (Number.isInteger(n) && n >= 1 && n <= 199) gefunden.add(n);
  }
  return [...gefunden].sort((a, b) => a - b);
}

function ueberschriftenAuf(text: string): string[] {
  const raus: string[] = [];
  for (const roh of text.split('\n')) {
    if (!/^\s*#{1,6}\s/.test(roh)) continue;
    const zeile = ohneAuszeichnung(roh);
    if (zeile === '' || zeile.length > HOECHSTENS_ZEICHEN || raus.includes(zeile)) continue;
    raus.push(zeile);
    if (raus.length === HOECHSTENS_UEBERSCHRIFTEN) break;
  }
  return raus;
}

function hatVertragskopf(text: string): boolean {
  const kopf = inhaltszeilen(text).slice(0, KOPFZEILEN);
  if (kopf.some((z) => z.length <= TITEL_HOECHSTENS && TITEL.test(z))) return true;
  if (GESCHLOSSEN.test(text.replace(/\s+/g, ' '))) return true;
  return kopf.some((z) => ZWISCHEN.test(z)) && VERMIETER.test(text);
}

/** Je Seite, was darauf erkannt wurde, in der Reihenfolge der Seiten. */
export function seiteninhalt(seiten: readonly Textseite[]): Seiteninhalt[] {
  return seiten.map((s) => {
    const text = s.text ?? '';
    const mitText = /[\p{L}\d]/u.test(text);
    return {
      seite: s.nummer,
      mit_text: mitText,
      paragraphen: mitText ? paragraphenAuf(text) : [],
      ueberschriften: mitText ? ueberschriftenAuf(text) : [],
      vertragskopf: mitText && hatVertragskopf(text),
    };
  });
}

/**
 * Ob auf irgendeiner gelesenen Seite ein Vertragskopf stand.
 *
 * Null heisst **keine Aussage**: keine Seite traegt Text, es ist also nichts
 * gelesen worden, an dem sich das zeigen koennte. Falsch heisst: es gab Text,
 * und auf keiner Seite stand ein Kopf -- der Fall aus Issue #314, in dem die
 * ersten Seiten fehlen.
 */
export function vertragskopfGelesen(inhalt: readonly Seiteninhalt[]): boolean | null {
  if (!inhalt.some((s) => s.mit_text)) return null;
  return inhalt.some((s) => s.vertragskopf);
}
