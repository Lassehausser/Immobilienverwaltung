// Die Pruefung eines Feedbacks, ohne Datenbank. ADR 0442, #1429. Was die
// Datenbank selbst haelt, steht in tests/isolation.test.ts unter "Feedback".

import { describe, expect, it } from 'vitest';
import { nurPfad, pruefeFeedback } from '@/lib/server/feedback';
import { FEEDBACK_GRENZEN } from '@/lib/vertrag';

const SITZUNG = '6f9619ff-8b86-4d01-b42d-00cf4fc964ff';
const ELEMENT = { beschriftung: 'Weiter', art: 'button', lage: { x: 10, y: 20, breite: 80, hoehe: 32 } };

describe('pruefeFeedback', () => {
  it('nimmt Feedback an einem Element an, mit Fenster, Verweis auf die Klickspur und Uhr des Geraets', () => {
    expect(pruefeFeedback({
      text: '  Der Knopf reagiert nicht. ',
      seite: '/einrichtung/vertraege?beleg=1#oben',
      element: ELEMENT,
      fenster: { breite: 1440, hoehe: 900 },
      klickspur: { sitzung: SITZUNG.toUpperCase(), folge: 12 },
      geraet_zeit: Date.UTC(2026, 9, 29, 10),
    })).toEqual({
      text: 'Der Knopf reagiert nicht.',
      seite: '/einrichtung/vertraege',
      element: ELEMENT,
      fenster: { breite: 1440, hoehe: 900 },
      klickspur: { sitzung: SITZUNG, folge: 12 },
      geraetZeit: '2026-10-29T10:00:00.000Z',
    });
  });

  it('nimmt allgemeines Feedback ohne Element an', () => {
    expect(pruefeFeedback({ text: 'Alles gut.', seite: '/' })).toMatchObject({
      element: null, fenster: null, klickspur: null, geraetZeit: null,
    });
  });

  it('kuerzt eine zu lange Beschriftung, statt das Feedback zu verlieren', () => {
    const lang = 'x'.repeat(FEEDBACK_GRENZEN.zeichenInBeschriftung + 50);
    const ergebnis = pruefeFeedback({ text: 'Text', seite: '/', element: { ...ELEMENT, beschriftung: lang } });
    if ('ok' in ergebnis) throw new Error('abgewiesen');
    expect(ergebnis.element?.beschriftung).toHaveLength(FEEDBACK_GRENZEN.zeichenInBeschriftung);
  });

  it.each([
    ['kein Objekt', null],
    ['leerer Text', { text: '   ', seite: '/' }],
    ['zu langer Text', { text: 'x'.repeat(FEEDBACK_GRENZEN.zeichenImText + 1), seite: '/' }],
    ['keine Seite', { text: 'Text' }],
    ['eine Seite ohne Schraegstrich', { text: 'Text', seite: 'https://beispiel.de/x' }],
    ['ein Element ohne Lage', { text: 'Text', seite: '/', element: { art: 'button', beschriftung: 'A' } }],
    ['ein Fenster ohne Hoehe', { text: 'Text', seite: '/', fenster: { breite: 100 } }],
    ['ein Verweis ohne UUID', { text: 'Text', seite: '/', klickspur: { sitzung: 'abc', folge: 0 } }],
    ['ein Verweis mit negativer Folge', { text: 'Text', seite: '/', klickspur: { sitzung: SITZUNG, folge: -1 } }],
    ['eine Uhr als Text', { text: 'Text', seite: '/', geraet_zeit: 'gestern' }],
  ])('weist ab: %s', (_fall, roh) => {
    expect(pruefeFeedback(roh)).toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'angaben_unvollstaendig' });
  });
});

describe('nurPfad', () => {
  it('nimmt Suchteil und Anker weg', () => {
    expect(nurPfad('/a/b?x=1#y')).toBe('/a/b');
    expect(nurPfad('/a#y')).toBe('/a');
    expect(nurPfad('/a')).toBe('/a');
  });
});
