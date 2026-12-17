import { describe, expect, it } from 'vitest';
import { gehoertZumBlattDavor, haengeRueckseitenAn, kannRueckseiteSein, ohneEigeneAngaben, type Rueckseitenblatt } from '../rueckseite.ts';

const um = (s: number) => new Date(Date.parse('2026-11-15T09:00:00Z') + s * 1000).toISOString();
const blatt = (id: string, teil: Partial<Rueckseitenblatt> = {}): Rueckseitenblatt => ({ id, art: 'rechnung', text: '', ...teil });
const karte = (...b: Rueckseitenblatt[]) => new Map(b.map((x) => [x.id, x]));

describe('Was eine Rueckseite sein kann (ADR 0512)', () => {
  it('ein Informationsblatt ohne Betrag, Datum, Nummer und Empfaenger', () => {
    expect(kannRueckseiteSein('informationsblatt', {})).toBe(true);
    expect(kannRueckseiteSein('informationsblatt', { lieferant: 'Stadtwerke', bruttobetrag: null })).toBe(true);
    expect(kannRueckseiteSein('rechnung', {})).toBe(false);
  });
  it('mit eigenen Angaben ist es ein eigenes Dokument', () => {
    expect(ohneEigeneAngaben({ bruttobetrag: 12.5 })).toBe(false);
    expect(ohneEigeneAngaben({ rechnungsdatum: '2026-02-12' })).toBe(false);
    expect(ohneEigeneAngaben({ rechnungsnummer: 'R-1' })).toBe(false);
    expect(ohneEigeneAngaben({ empfaenger: 'Muster GbR' })).toBe(false);
    expect(ohneEigeneAngaben({ positionen: [{ text: 'x' }] })).toBe(false);
  });
});

describe('Ob sie zum Blatt davor gehoert (Lasse, 2026-11-16)', () => {
  const davor = blatt('v', { aufgenommen_am: um(0), lieferant: 'Stadtwerke Musterstadt', text: 'Seite 1 von 2' });
  it('bis 15 Sekunden: ja', () => {
    expect(gehoertZumBlattDavor(blatt('r', { aufgenommen_am: um(15) }), davor)).toBe(true);
  });
  it('spaeter oder ohne Aufnahmezeit nur mit zweitem Hinweis', () => {
    expect(gehoertZumBlattDavor(blatt('r', { aufgenommen_am: um(16) }), davor)).toBe(false);
    expect(gehoertZumBlattDavor(blatt('r'), davor)).toBe(false);
    expect(gehoertZumBlattDavor(blatt('r', { lieferant: 'Stadtwerke Musterstadt' }), davor)).toBe(true);
    expect(gehoertZumBlattDavor(blatt('r', { text: 'Erläuterungen zur Rückseite' }), davor)).toBe(true);
    expect(gehoertZumBlattDavor(blatt('r', { text: 'Seite 2 von 2' }), davor)).toBe(true);
    expect(gehoertZumBlattDavor(blatt('r', { text: 'Seite 1 von 1' }), davor)).toBe(false);
  });
});

describe('Anhaengen im Stapel', () => {
  it('zwischen Vorder- und Folgeblatt: hinter das Vorderblatt', () => {
    const b = karte(blatt('v', { aufgenommen_am: um(0) }), blatt('r', { aufgenommen_am: um(5), art: 'informationsblatt' }), blatt('f', { aufgenommen_am: um(10) }));
    const r = haengeRueckseitenAn([['v', 'f'], ['r']], ['v', 'r', 'f'], b, new Set(['r']));
    expect(r.dokumente).toEqual([['v', 'r', 'f']]);
    expect([...r.angehaengt]).toEqual(['r']);
  });
  it('Bescheid fuer mehrere Haeuser: an das Blatt, das direkt davor fotografiert wurde (Frage 27)', () => {
    const b = karte(blatt('h1', { aufgenommen_am: um(0) }), blatt('h2', { aufgenommen_am: um(8) }), blatt('r', { aufgenommen_am: um(12), art: 'informationsblatt' }));
    expect(haengeRueckseitenAn([['h1'], ['h2'], ['r']], ['h1', 'h2', 'r'], b, new Set(['r'])).dokumente).toEqual([['h1'], ['h2', 'r']]);
  });
  it('als erstes Blatt des Stapels, oder schon mit anderen zusammen, bleibt sie, wo sie ist', () => {
    const b = karte(blatt('r', { aufgenommen_am: um(0) }), blatt('v', { aufgenommen_am: um(3) }));
    expect(haengeRueckseitenAn([['r'], ['v']], ['r', 'v'], b, new Set(['r'])).dokumente).toEqual([['r'], ['v']]);
    expect(haengeRueckseitenAn([['v', 'r']], ['v', 'r'], b, new Set(['r'])).dokumente).toEqual([['v', 'r']]);
  });
});
