// Ein Blatt, das schon auf dem Papier links abgeschnitten ist. ADR 0520, #1747.
// Erfundene Blaetter; der Fall des Laufs vom 2026-11-10 ist nur in seiner Form
// nachgebildet (eine Tabelle, ein Block, Rand ringsum).

import { describe, expect, it } from 'vitest';
import { aufDemPapierAbgeschnitten, wortrestVon, WORTRESTE_MINDESTENS } from '@/lib/papierkante';
import { abgeschnitteneSeiten, type Blattblock } from '@/lib/zweite-quelle';
import { MELDUNGEN, satzZu } from '@/lib/meldungen';
import type { Kastenanteil } from '@/lib/vertrag';

function kasten(links: number, oben: number, breite: number, hoehe: number): Kastenanteil {
  return { links, oben, breite, hoehe };
}
function block(text: string, k: Kastenanteil | null = kasten(10, 10, 60, 40), seite = 1, art = 'table'): Blattblock {
  return { seite, text, art, kasten: k };
}
function tabelle(zeilen: [string, string][]): string {
  return ['| Kostenart | Betrag |', '| --- | --- |', ...zeilen.map(([a, b]) => `| ${a} | ${b} |`)].join('\n');
}

/** Eine Uebersicht, der links ein bis zwei Buchstaben fehlen; die Texterkennung hat gross ergaenzt. */
const ABGESCHNITTEN = tabelle([
  ['Artenpflege', '1.204,00 €'],
  ['Hornsteinfeger', '98,76 €'],
  ['Lebaudeversicherung', '1.674,02 €'],
  ['Trassenreinigung', '312,40 €'],
  ['Ullabfuhr', '1.071,80 €'],
  ['Versicherungen', '220,00 €'],
]);

/** Dieselbe Uebersicht, vollstaendig. */
const VOLLSTAENDIG = tabelle([
  ['Gartenpflege', '1.204,00 €'],
  ['Schornsteinfeger', '98,76 €'],
  ['Gebäudeversicherung', '1.674,02 €'],
  ['Straßenreinigung', '312,40 €'],
  ['Müllabfuhr', '1.071,80 €'],
  ['Hausreinigung', '220,00 €'],
]);

describe('Wortrest am Zeilenanfang (ADR 0520, Punkt 3)', () => {
  it('ein Wort, dem vorn Buchstaben fehlen, ist ein Wortrest des Listenworts', () => {
    expect(wortrestVon('artenpflege')).toBe('gartenpflege');
    expect(wortrestVon('hornsteinfeger')).toBe('schornsteinfeger');
  });

  it('ein bekanntes Wort, ein kurzes Wort und ein fremdes Wort sind keiner', () => {
    expect(wortrestVon('hausreinigung')).toBeNull();
    expect(wortrestVon('rechnung')).toBeNull();
    expect(wortrestVon('dusche')).toBeNull();
    expect(wortrestVon('lieferschein')).toBeNull();
  });
});

describe('Auf dem Papier links abgeschnittene Seite (ADR 0520)', () => {
  it('eine Uebersicht mit Wortresten in einem einzigen Tabellenblock mit Rand: Hinweis', () => {
    expect(aufDemPapierAbgeschnitten([block(ABGESCHNITTEN, kasten(12, 8, 75, 60))])).toEqual([1]);
    // Die Bildkante sieht daran nichts: der Kasten hat Rand ringsum.
    expect(abgeschnitteneSeiten([block(ABGESCHNITTEN, kasten(12, 8, 75, 60))])).toEqual([]);
  });

  it('dieselbe Uebersicht vollstaendig, auch linksbuendig in vielen Bloecken: kein Hinweis', () => {
    expect(aufDemPapierAbgeschnitten([block(VOLLSTAENDIG)])).toEqual([]);
    const zeilen = VOLLSTAENDIG.split('\n').slice(2).map((z, i) => block(z.replace(/\|/g, ' ').trim(), kasten(8, 10 + i * 5, 70, 3), 1, 'text'));
    expect(aufDemPapierAbgeschnitten(zeilen)).toEqual([]);
  });

  it('eine Tabelle, deren Spalten mit Kleinbuchstaben oder Zahlen beginnen: kein Hinweis', () => {
    const tabelleKlein = [
      '| m² | kWh | inkl. MwSt. |', '| --- | --- | --- |',
      '| qm Wohnfläche | 4.210 | 119,00 € |', '| 12,5 | ablesung | 15,30 € |',
      '| zzgl. Umsatzsteuer | 19 % | 22,61 € |', '| abzgl. Vorauszahlung | 1.200,00 € |  |',
      '| eichgebühr | 2 Stück | 30,00 € |',
    ].join('\n');
    expect(aufDemPapierAbgeschnitten([block(tabelleKlein)])).toEqual([]);
  });

  it('Fliesstext, dessen Zeilen klein weitergehen: kein Hinweis', () => {
    const brief = 'Sehr geehrte Damen und Herren,\nnachfolgend erhalten Sie die Abrechnung\nfür den oben genannten Zeitraum, sowie\nden Anteil Ihrer Wohnung.';
    expect(aufDemPapierAbgeschnitten([block(brief, kasten(10, 20, 70, 10), 1, 'text')])).toEqual([]);
  });

  it(`weniger als ${WORTRESTE_MINDESTENS} verschiedene Wortreste, auch mehrfach: kein Hinweis`, () => {
    const zwei = tabelle([['Artenpflege', '10,00 €'], ['Artenpflege', '12,00 €'], ['Hornsteinfeger', '98,76 €'], ['Hausreinigung', '1,00 €']]);
    expect(aufDemPapierAbgeschnitten([block(zwei)])).toEqual([]);
  });

  it('Kopf- und Fusszeilen und Bilder zaehlen nicht', () => {
    expect(aufDemPapierAbgeschnitten([block(ABGESCHNITTEN, kasten(0, 0, 100, 5), 1, 'header')])).toEqual([]);
    expect(aufDemPapierAbgeschnitten([block(ABGESCHNITTEN, kasten(0, 95, 100, 5), 1, 'footer')])).toEqual([]);
    expect(aufDemPapierAbgeschnitten([block(ABGESCHNITTEN, kasten(10, 10, 40, 40), 1, 'picture')])).toEqual([]);
  });

  it('ein am Bildrand abgeschnittenes Foto mit vollstaendigen Woertern: nur die Bildkante', () => {
    const anDerKante = VOLLSTAENDIG.split('\n').slice(2).map((z, i) => block(z.replace(/\|/g, ' ').trim(), kasten(0.3, 10 + i * 8, 40, 3), 1, 'text'));
    expect(abgeschnitteneSeiten(anDerKante)).toEqual([1]);
    expect(aufDemPapierAbgeschnitten(anDerKante)).toEqual([]);
  });

  it('die Seite traegt ihre Nummer, je Seite gezaehlt', () => {
    const bloecke = [
      block(VOLLSTAENDIG, kasten(10, 10, 60, 40), 1),
      block(ABGESCHNITTEN, kasten(10, 10, 60, 40), 3),
      // Zwei Wortreste auf Seite 2 und einer auf Seite 4 ergeben zusammen keine Seite.
      block(tabelle([['Artenpflege', '1,00 €'], ['Hornsteinfeger', '2,00 €']]), kasten(10, 10, 60, 40), 2),
      block(tabelle([['Ullabfuhr', '3,00 €']]), kasten(10, 10, 60, 40), 4),
    ];
    expect(aufDemPapierAbgeschnitten(bloecke)).toEqual([3]);
  });
});

describe('Der Hinweis (ADR 0520, Punkt 2)', () => {
  it('kommt aus dem Katalog, nennt die Seite, die Kostenarten und den Ausweg', () => {
    expect(MELDUNGEN.blatt_auf_papier_abgeschnitten.stufe).toBe('zu_pruefen');
    expect(satzZu('blatt_auf_papier_abgeschnitten', { blattseiten: [1] })).toBe(
      'Seite 1 ist auf dem Papier links abgeschnitten, den Kostenarten fehlen Buchstaben. '
        + 'Neu kopieren oder fotografieren, oder die Rechnung von Hand eingeben.',
    );
    expect(satzZu('blatt_auf_papier_abgeschnitten', { blattseiten: [1, 3] })).toMatch(/^Die Seiten 1, 3 sind auf dem Papier links abgeschnitten/);
  });
});
