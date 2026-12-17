// Was auf den gelesenen Seiten steht, Issue #314.
//
// Die Formen sind die gemessenen, mit erfundenen Namen: der alte Vordruck
// ohne Seitenangabe und der neue mit Randaufdruck und Fusszeile (beide wie in
// gruppierung.test.ts), und der Fall aus #314 -- nur die hinteren Seiten mit
// § 20 bis § 23, dahinter die Hausordnung.

import { describe, expect, it } from 'vitest';
import { seiteninhalt, vertragskopfGelesen } from '@/lib/beleg/seiteninhalt';
import type { Textseite } from '@/lib/beleg/schreiben';

function seiten(texte: string[]): Textseite[] {
  return texte.map((text, i) => ({ nummer: i + 1, datei: `datei-${i + 1}`, text }));
}

const ALTER_KOPF = '# Mietvertrag\n\nZwischen Erika Beispiel als Vermieter\n\nund Anna Meier als Mieter\n\n'
  + 'wird folgender Mietvertrag geschlossen:\n\n# § 1 Mieträume\n\n'
  + 'Vermietet werden im Hause Beispielweg 21 die Räume im 2. OG.\n\nNachdruck verboten\n\n1';

const RAND = 'www.hausbesitzerverlag.de - Seriennummer: 0000000000000—0000-000000';
const FUSS = 'Mietvertrag des Verlags für Hausbesitzer GmbH. Version 10/2021. Nachdruck verboten.';
const vordruck = (nr: number) => {
  const inhalt = nr === 1
    ? '# Wohnraummietvertrag\n\nZwischen\n\nErika Beispiel GbR\n\n(Vor- und Zuname)\n\nund\n\nAnna Meier\n\n'
      + 'wird folgender Mietvertrag geschlossen:\n\n## § 1 Mietsache\n\nVermietet wird die Einheit im Dachgeschoss.'
    : `## § ${nr + 1} Abschnitt\n\nDer Mieter verpflichtet sich zu den nachstehenden Bedingungen.`;
  return `${RAND}\n\n${inhalt}\n\n${FUSS}\n\nSeite ${nr} von 8`;
};

/** Der Fall aus #314: nur Seite 9 und 10 eines Vertrags. */
const HINTERE_SEITEN = [
  '## § 20 Schlussbestimmungen\n\nÄnderungen und Ergänzungen dieses Vertrages bedürfen der Schriftform. '
    + 'Vereinbarungen zwischen Vermieter und Mieter gelten nur schriftlich.\n\n'
    + '## § 21 Hausordnung\n\nDie Hausordnung ist Bestandteil dieses Vertrages.\n\n'
    + '**§ 22 Salvatorische Klausel**\n\nSollte eine Bestimmung unwirksam sein, gilt § 139 BGB nicht.\n\n'
    + '§ 23 Sonstige Vereinbarungen\n\nKeine.\n\n9',
  '# Hausordnung\n\n1. Der Mieter hat seine Räume rein und in Ordnung zu halten.\n\n'
    + '2. Ruhezeiten sind von 22 bis 6 Uhr einzuhalten.\n\n10',
];

describe('Was auf den gelesenen Seiten steht', () => {
  it('sagt im Fall aus #314, dass nur § 20 bis § 23 und die Hausordnung vorliegen', () => {
    const inhalt = seiteninhalt(seiten(HINTERE_SEITEN));
    expect(inhalt).toEqual([
      {
        seite: 1,
        mit_text: true,
        paragraphen: [20, 21, 22, 23],
        ueberschriften: ['§ 20 Schlussbestimmungen', '§ 21 Hausordnung'],
        vertragskopf: false,
      },
      { seite: 2, mit_text: true, paragraphen: [], ueberschriften: ['Hausordnung'], vertragskopf: false },
    ]);
    // Die Aussage, auf die es ankommt: es gab Text, und kein Kopf stand darin.
    expect(vertragskopfGelesen(inhalt)).toBe(false);
  });

  it('zaehlt einen Verweis mitten im Satz nicht als Paragraphen des Dokuments', () => {
    // "§ 139 BGB" steht in HINTERE_SEITEN mitten im Satz.
    expect(seiteninhalt(seiten(HINTERE_SEITEN))[0].paragraphen).not.toContain(139);
  });

  it('haelt "Vereinbarungen zwischen Vermieter und Mieter" nicht fuer die Parteien', () => {
    expect(seiteninhalt(seiten([HINTERE_SEITEN[0]]))[0].vertragskopf).toBe(false);
  });

  it('erkennt den Kopf des alten Vordrucks an Titel und Parteien', () => {
    const inhalt = seiteninhalt(seiten([ALTER_KOPF, '# § 12 Heizung\n\nMit der Verteilung ist der Mieter einverstanden.\n\n6']));
    expect(inhalt[0]).toMatchObject({ vertragskopf: true, paragraphen: [1], ueberschriften: ['Mietvertrag', '§ 1 Mieträume'] });
    expect(inhalt[1]).toMatchObject({ vertragskopf: false, paragraphen: [12] });
    expect(vertragskopfGelesen(inhalt)).toBe(true);
  });

  it('erkennt den Kopf des neuen Vordrucks nur auf Seite 1, trotz Fusszeile auf jeder', () => {
    const inhalt = seiteninhalt(seiten(Array.from({ length: 8 }, (_, i) => vordruck(i + 1))));
    expect(inhalt.map((s) => s.vertragskopf)).toEqual([true, false, false, false, false, false, false, false]);
    expect(inhalt[3].paragraphen).toEqual([5]);
  });

  it('erkennt die Parteien auch ohne Titel', () => {
    const ohneTitel = 'Zwischen Herrn Erich Vormann, Beispielweg 3\n\nnachstehend Vermieter genannt,\n\n'
      + 'und Frau Anna Meier\n\nnachstehend Mieter genannt';
    expect(seiteninhalt(seiten([ohneTitel]))[0].vertragskopf).toBe(true);
  });

  it('haelt "Anlage zum Mietvertrag" nicht fuer einen Titel', () => {
    const anlage = '# Anlage zum Mietvertrag\n\nÜbergabeprotokoll der Einheit im 2. OG.';
    expect(seiteninhalt(seiten([anlage]))[0].vertragskopf).toBe(false);
  });

  it('sagt ohne gelesenen Text nichts, statt "kein Kopf"', () => {
    const inhalt = seiteninhalt(seiten(['', '   \n\n']));
    expect(inhalt.every((s) => !s.mit_text && s.paragraphen.length === 0)).toBe(true);
    expect(vertragskopfGelesen(inhalt)).toBeNull();
    expect(vertragskopfGelesen([])).toBeNull();
  });

  it('nimmt hoechstens zwoelf Ueberschriften und keine ueberlange', () => {
    const viele = Array.from({ length: 20 }, (_, i) => `## Abschnitt ${i + 1}`).join('\n\n');
    const lang = `## ${'Sehr lange Zeile '.repeat(10)}`;
    const inhalt = seiteninhalt(seiten([`${lang}\n\n${viele}`]))[0];
    expect(inhalt.ueberschriften).toHaveLength(12);
    expect(inhalt.ueberschriften[0]).toBe('Abschnitt 1');
  });
});
