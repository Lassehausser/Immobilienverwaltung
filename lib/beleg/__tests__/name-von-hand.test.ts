// Der Name von Hand, rein. ADR 0277, Issue #651.

import { describe, expect, it } from 'vitest';
import { geltenderNameVonHand, nameVonHand, NAME_HOECHSTENS } from '@/lib/beleg/benennung';

describe('Ein Name von Hand', () => {
  it('wird an den Raendern gekuerzt, und Leerraum in ihm wird ein Leerzeichen', () => {
    expect(nameVonHand('  Mietvertrag   OG\t2010 ')).toEqual({ ok: true, name: 'Mietvertrag OG 2010' });
  });

  it('setzt leer, als Leerraum oder als null auf die Regel zurueck', () => {
    for (const roh of ['', '   ', null, undefined]) expect(nameVonHand(roh)).toEqual({ ok: true, name: null });
  });

  it('nimmt Umlaute und Sonderzeichen', () => {
    expect(nameVonHand('Mieterhöhung DG – 2025 (Zustimmung fehlt)')).toMatchObject({ ok: true });
  });

  it('lehnt Steuerzeichen, zu Langes und Nicht-Text ab', () => {
    expect(nameVonHand('Miet\u0000vertrag')).toMatchObject({ ok: false });
    expect(nameVonHand('x'.repeat(NAME_HOECHSTENS + 1))).toMatchObject({ ok: false });
    expect(nameVonHand('x'.repeat(NAME_HOECHSTENS))).toMatchObject({ ok: true });
    expect(nameVonHand(42)).toMatchObject({ ok: false });
  });
});

describe('Welcher Name von Hand fuer ein Dokument gilt', () => {
  it('der des Kopfes', () => {
    expect(geltenderNameVonHand('Vertrag OG', [{ seite: 2, name_von_hand: 'Alt' }])).toBe('Vertrag OG');
  });

  it('sonst der erste der angehaengten Blaetter in Seitenreihenfolge — der Name wandert nicht mit', () => {
    expect(geltenderNameVonHand(null, [
      { seite: 3, name_von_hand: 'Spaeter' },
      { seite: 2, name_von_hand: 'Frueher' },
    ])).toBe('Frueher');
  });

  it('keiner, wenn nirgends einer steht', () => {
    expect(geltenderNameVonHand(null, [{ seite: 2, name_von_hand: null }])).toBeNull();
  });
});
