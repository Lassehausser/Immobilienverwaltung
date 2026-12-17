import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* ===========================================================================
   Die Regel aus ADR 0133, maschinell: jede Farbe, die @theme in
   app/globals.css hell definiert, hat einen dunklen Wert in der Regel
   `:root[data-darstellung="dunkel"]` derselben Datei.

   Warum das eine Pruefung braucht: ein Token, das nur hell existiert, faellt
   niemandem auf, der am Tag arbeitet - und wer dunkel arbeitet, sieht dann
   eine weisse Flaeche, die ein anderer Token haette sein sollen. Die Regel
   "alle Werte einmal, in globals.css" (Designsystem, "Wo die Werte stehen")
   macht die Pruefung ueberhaupt erst moeglich: es gibt genau eine Datei, in
   der eine Farbe fehlen kann.

   Geprueft wird die Form: welche --color-* Namen in welchem Block stehen.
   Ob die Werte gut sind, entscheidet kein Skript.
   =========================================================================== */

const CSS = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf8');

/** Der Inhalt des ersten Blocks, der mit `kopf` beginnt, bis zur schliessenden
    Klammer auf gleicher Tiefe. */
function block(kopf: string): string {
  const start = CSS.indexOf(kopf);
  if (start < 0) return '';
  const auf = CSS.indexOf('{', start);
  let tiefe = 0;
  for (let i = auf; i < CSS.length; i++) {
    if (CSS[i] === '{') tiefe++;
    if (CSS[i] === '}') tiefe--;
    if (tiefe === 0) return CSS.slice(auf + 1, i);
  }
  return '';
}

/** Alle --color-* Namen, die in einem Block definiert werden - Kommentare
    vorher entfernt, damit ein erwaehnter Name nicht als definierter zaehlt. */
function farbtoken(inhalt: string): Set<string> {
  const ohneKommentare = inhalt.replace(/\/\*[\s\S]*?\*\//g, '');
  return new Set([...ohneKommentare.matchAll(/(--color-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
}

describe('Dunkelmodus (ADR 0133)', () => {
  const hell = farbtoken(block('@theme'));
  const dunkel = farbtoken(block(':root[data-darstellung="dunkel"]'));

  it('kennt die helle Palette', () => {
    expect(hell.size).toBeGreaterThan(0);
  });

  it('hat die dunkle Regel', () => {
    expect(dunkel.size).toBeGreaterThan(0);
  });

  it('gibt jedem hellen Farbtoken einen dunklen Wert', () => {
    const fehlen = [...hell].filter((n) => !dunkel.has(n));
    expect(fehlen, `ohne dunklen Wert: ${fehlen.join(', ')}`).toEqual([]);
  });

  it('erfindet dunkel keinen Token, den es hell nicht gibt', () => {
    const zuviel = [...dunkel].filter((n) => !hell.has(n));
    expect(zuviel, `nur dunkel definiert: ${zuviel.join(', ')}`).toEqual([]);
  });

  it('setzt color-scheme in beiden Darstellungen', () => {
    expect(block(':root[data-darstellung="dunkel"]')).toMatch(/color-scheme:\s*dark/);
    expect(CSS).toMatch(/color-scheme:\s*light/);
  });
});
