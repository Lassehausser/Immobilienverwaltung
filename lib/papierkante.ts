// Ein Blatt, das schon auf dem Papier links abgeschnitten ist. ADR 0520, #1747.
//
// Warum es das gibt. `abgeschnitteneSeiten` (lib/zweite-quelle.ts, ADR 0492,
// Punkt 9) erkennt ein Foto, das an der Bildkante abschneidet. Im Lauf vom
// 2026-11-10 war eine kopierte Gesamtuebersicht der Gemeinschaft aber schon
// auf dem Papier abgeschnitten: das Foto hat einen Rand, und jeder Zeile
// fehlen links die ersten Buchstaben. Die Texterkennung liefert dort keinen
// Kleinbuchstaben am Zeilenanfang, sondern ergaenzt das Wort zu einem anderen,
// grossgeschriebenen: „Ausreinigung“, „Unterdienst“, „Ausmeister“.
//
// Daran erkennt es diese Datei: das erste Wort einer Zeile ist kein bekanntes
// Wort, aber sein Ende ohne den ersten Buchstaben ist das Ende eines bekannten
// Kostenartworts, dem vorn ein bis vier Buchstaben fehlen. Bekannt heisst: es
// steht in den Wortlisten, die schon im Repository liegen
// (lib/kostenart-suchwoerter.json, lib/beleg/zuordnung-worte.json), oder unter
// den allgemeinen Woertern (`ALLGEMEINE_WOERTER`). Gemessen an den Blockkaesten
// laesst es sich nicht: die Texterkennung liefert Bloecke, keine Zeilen, und
// die ganze Uebersicht war ein einziger Tabellenblock.
//
// Nur ein Hinweis (Lasse, 2026-11-17): nichts sperrt die Uebernahme, und kein
// Betrag wird davon unklar.
//
// Rein: kein Netz, keine Datenbank, kein Modell (Regel 3). Kein Geld.

import KOSTENARTWOERTER from './kostenart-suchwoerter.json' with { type: 'json' };
import ZUORDNUNGSWOERTER from './beleg/zuordnung-worte.json' with { type: 'json' };
import { suchform } from './suche.ts';
import { ALLGEMEINE_WOERTER, type Blattblock } from './zweite-quelle.ts';

/** Wie lang ein Zeilenanfang in Suchform mindestens ist, damit er als Wortrest zaehlen kann. */
export const WORTREST_AB_ZEICHEN = 8;
/** Wie viele Buchstaben dem Wort vorn hoechstens fehlen, gezaehlt ohne den ersten gelesenen. */
export const WORTREST_FEHLEN_HOECHSTENS = 4;
/** Wie viele verschiedene Wortreste eine Seite mindestens traegt, um als abgeschnitten zu gelten. */
export const WORTRESTE_MINDESTENS = 3;

/** Die Woerter der Wortlisten in Suchform, ab vier Zeichen. Ohne Hinweise, Kommentare und Fundorte. */
function wortlisten(): Set<string> {
  const eintraege: string[] = [];
  const sammle = (wert: unknown, schluessel: string): void => {
    if (schluessel === '$comment' || schluessel === 'hinweis' || schluessel === 'gesehen') return;
    if (typeof wert === 'string') eintraege.push(wert);
    else if (Array.isArray(wert)) for (const w of wert) sammle(w, '');
    else if (wert !== null && typeof wert === 'object') for (const [k, w] of Object.entries(wert)) sammle(w, k);
  };
  sammle(KOSTENARTWOERTER, '');
  sammle(ZUORDNUNGSWOERTER, '');
  const raus = new Set<string>();
  for (const e of eintraege) for (const w of suchform(e).split(' ')) if (w.length >= 4) raus.add(w);
  return raus;
}

const WOERTER = wortlisten();

/**
 * Das bekannte Wort, dessen Rest `wort` ist, oder null. `wort` in Suchform.
 *
 * Ein Wortrest ist ein Wort, das nicht bekannt ist und dessen Ende ohne den
 * ersten Buchstaben das Ende eines bekannten Wortes ist, dem davor ein bis
 * `WORTREST_FEHLEN_HOECHSTENS` Buchstaben stehen. Der erste Buchstabe zaehlt
 * nicht mit, weil die Texterkennung ihn ergaenzt oder verliest („Unterdienst“
 * aus „nterdienst“ von Winterdienst).
 */
export function wortrestVon(wort: string): string | null {
  if (wort.length < WORTREST_AB_ZEICHEN || WOERTER.has(wort) || ALLGEMEINE_WOERTER.has(wort)) return null;
  const rest = wort.slice(1);
  for (const bekannt of WOERTER) {
    const davor = bekannt.length - rest.length;
    if (davor >= 1 && davor <= WORTREST_FEHLEN_HOECHSTENS && bekannt.endsWith(rest)) return bekannt;
  }
  return null;
}

/** Der Anfang jeder Zeile eines Blocks: bei einer Tabelle die erste volle Zelle, sonst die Zeile. */
function zeilenanfaenge(text: string): string[] {
  const raus: string[] = [];
  for (const zeile of text.split('\n')) {
    const t = zeile.trim();
    if (t === '') continue;
    if (!t.startsWith('|')) { raus.push(t); continue; }
    // Die Trennzeile unter dem Tabellenkopf.
    if (/^\|[\s\-:|]+$/.test(t)) continue;
    const zelle = t.split('|').map((z) => z.trim()).find((z) => z !== '');
    if (zelle !== undefined) raus.push(zelle);
  }
  return raus;
}

/** Das erste Wort aus Buchstaben am Anfang, in Suchform, oder null. */
function erstesWort(anfang: string): string | null {
  const treffer = anfang.match(/\p{L}+/u);
  if (treffer === null) return null;
  const wort = suchform(treffer[0]);
  return wort === '' || wort.includes(' ') ? null : wort;
}

/**
 * Die Seiten, die schon auf dem Papier links abgeschnitten sind (ADR 0520). Rein.
 *
 * Eine Seite ist es, wenn die ersten Woerter ihrer Zeilen mindestens
 * `WORTRESTE_MINDESTENS` verschiedene Wortreste tragen (`wortrestVon`).
 * Gezaehlt werden Text- und Tabellenbloecke, nicht Kopf- und Fusszeilen und
 * keine Bilder. Ein Wort, das mehrfach als Zeilenanfang steht, zaehlt einmal.
 *
 * Was das nicht erkennt: eine rechts abgeschnittene Seite, und eine links
 * abgeschnittene, deren Zeilen nicht mit Kostenartwoertern beginnen.
 */
export function aufDemPapierAbgeschnitten(bloecke: readonly Blattblock[]): number[] {
  const jeSeite = new Map<number, Set<string>>();
  for (const b of bloecke) {
    if (b.art === 'picture' || b.art === 'header' || b.art === 'footer') continue;
    for (const anfang of zeilenanfaenge(b.text)) {
      const wort = erstesWort(anfang);
      if (wort === null || wortrestVon(wort) === null) continue;
      jeSeite.set(b.seite, (jeSeite.get(b.seite) ?? new Set()).add(wort));
    }
  }
  return [...jeSeite].filter(([, reste]) => reste.size >= WORTRESTE_MINDESTENS).map(([seite]) => seite).sort((a, b) => a - b);
}
