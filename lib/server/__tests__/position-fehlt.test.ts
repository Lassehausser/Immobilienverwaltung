// „Position nicht erkannt“ (ADR 0434, Punkt 4; Issue #1390): welches Feld des
// Vertragsvorschlags sagt, dass seine Stelle fehlt.

import { describe, expect, it } from 'vitest';
import { markiereFehlendePositionen, type Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import type { Verankerung } from '@/lib/beleg/verankerung';

const feld = (wert: string | number | null, mit: Partial<Vertragsfeld> = {}): Vertragsfeld => ({
  wert, sicherheit: null, verankert: false, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null, ...mit,
});
const anker = (gesucht: boolean, gefunden: boolean): Verankerung => ({
  gesucht, gefunden, treffer: gefunden ? 1 : 0, von: null, bis: null, minimum: null, mittel: null, woerter: 0,
});
const stelle = { seite: 1, beleg_id: 'b', kasten: { links: 0, oben: 0, breite: 1, hoehe: 1 }, sicherheit: 0.9, woerter: 1, text: '', art: null };

describe('Ein gelesener Wert ohne Stelle', () => {
  it('traegt fundstelle_fehlt, wenn es etwas zu suchen gab', () => {
    const felder = { kaltmiete_cent: feld(73000), kaution_cent: feld(156000) };
    markiereFehlendePositionen(felder, { kaltmiete: anker(true, false), kaution: anker(true, false) });
    expect(felder.kaltmiete_cent.fundstelle_fehlt).toBe('nicht_gefunden');
    expect(felder.kaution_cent.fundstelle_fehlt).toBe('nicht_gefunden');
  });

  it('traegt es nicht mit Stelle, ohne Wert, ohne Suche oder aus einer Antwort', () => {
    const felder = {
      kaltmiete_cent: feld(73000, { fundstelle: stelle }),
      kaution_cent: feld(null),
      vorauszahlung_betriebskosten_cent: feld(12000),
      vorauszahlung_heizkosten_cent: feld(5000, { aus_antwort: { gelesen: 4000 } }),
      einheit_etage: feld('1. OG'),
    };
    markiereFehlendePositionen(felder, {
      kaltmiete: anker(true, false), kaution: anker(true, false),
      vorauszahlung_betriebskosten: anker(false, false), vorauszahlung_heizkosten: anker(true, false),
    });
    for (const f of Object.values(felder)) expect(f.fundstelle_fehlt).toBeUndefined();
  });

  it('verliert es wieder, wenn der Wert inzwischen leer ist', () => {
    const felder = { kaltmiete_cent: feld(null, { fundstelle_fehlt: 'nicht_gefunden' }) };
    markiereFehlendePositionen(felder, { kaltmiete: anker(true, false) });
    expect('fundstelle_fehlt' in felder.kaltmiete_cent).toBe(false);
  });
});
