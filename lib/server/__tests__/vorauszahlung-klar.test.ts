// Eine klar gelesene neue Vorauszahlung traegt die Uebernahme der eigenen
// Abrechnung gleich ein (ADR 0407, Punkt 3). Geprueft wird hier, was klar
// heisst; das Eintragen selbst ist der Weg des Klicks
// (tests/vorauszahlungsaenderung.test.ts).

import { describe, expect, it } from 'vitest';
import { istKlar } from '@/lib/server/vorauszahlungsaenderung';
import type { Vorauszahlungsaenderung } from '@/lib/vertrag';

const v = (x: Partial<Vorauszahlungsaenderung>): Vorauszahlungsaenderung => ({
  beleg_id: 'b1', stand: 'vorschlag', gilt_ab: '2025-08-01',
  neu: { betriebskosten_cent: 24_000, heizkosten_cent: null }, alt_laut_blatt: { betriebskosten_cent: 20_000, heizkosten_cent: null },
  bisher: null, fundstelle: null, objekt_id: 'o1', einheit_id: 'e1', mietverhaeltnis_id: 'mv1', waehlbar: [],
  satz: '', hinweise: [], mietanpassung_id: null, ...x,
});

describe('Klar gelesene Vorauszahlung', () => {
  it('ein Vorschlag am Mietverhaeltnis, mit Tag, Betrag und ohne Hinweis', () => {
    expect(istKlar(v({}))).toBe(true);
  });
  it('nicht als Aufgabe, ohne Mietverhaeltnis, ohne Tag, ohne Betrag oder mit Hinweis', () => {
    expect(istKlar(v({ stand: 'aufgabe' }))).toBe(false);
    expect(istKlar(v({ mietverhaeltnis_id: null }))).toBe(false);
    expect(istKlar(v({ gilt_ab: null }))).toBe(false);
    expect(istKlar(v({ neu: { betriebskosten_cent: null, heizkosten_cent: null } }))).toBe(false);
    expect(istKlar(v({ hinweise: ['Der bisherige Betrag laut Blatt weicht ab.'] }))).toBe(false);
  });
  it('nicht, wenn sie schon eingetragen oder erfasst ist', () => {
    expect(istKlar(v({ stand: 'eingetragen' }))).toBe(false);
    expect(istKlar(v({ stand: 'schon_erfasst' }))).toBe(false);
  });
});
