// Die Messung der Ladezeit zaehlt Fahrten, Runden und belegte Zeit richtig.
// Anlass 2026-10-15: Seiten bauen sich langsam auf, und es gab keine Zahl.
//
// Ohne Datenbank und ohne echte Uhr: ein nachgebautes `fetch` wartet so lange,
// wie die Uhr es sagt, und die Uhr ruecken die Faelle selbst vor.

import { describe, expect, it } from 'vitest';
import {
  gemessen, messzeile, neueMessung, ohneKennung, werteAus, type Messung,
} from '../lib/server/messung.ts';

const fahrt = (art: 'anmeldung' | 'datenbank' | 'ablage', von: number, bis: number) => ({ art, von, bis });

describe('werteAus', () => {
  it('zaehlt Fahrten nacheinander als je eine Runde', () => {
    const m: Messung = { beginn: 0, fahrten: [
      fahrt('anmeldung', 0, 80),
      fahrt('datenbank', 80, 120),
      fahrt('datenbank', 120, 150),
      fahrt('datenbank', 150, 200),
    ] };
    expect(werteAus(m, 230)).toEqual({
      gesamtMs: 230, anmeldungMs: 80, datenbankMs: 120, runden: 3, fahrten: 3, restMs: 30,
    });
  });

  it('zaehlt gleichzeitige Fahrten als eine Runde und ihre Zeit nur einmal', () => {
    const m: Messung = { beginn: 0, fahrten: [
      fahrt('datenbank', 10, 60),
      fahrt('datenbank', 12, 50),
      fahrt('datenbank', 15, 70),
      fahrt('ablage', 100, 130),
    ] };
    const a = werteAus(m, 150);
    expect(a.runden).toBe(2);
    expect(a.fahrten).toBe(4);
    expect(a.datenbankMs).toBe(90);
    expect(a.restMs).toBe(60);
  });

  it('zaehlt eine Fahrt, die beginnt, waehrend die vorige noch laeuft, nicht als neue Runde', () => {
    const m: Messung = { beginn: 0, fahrten: [fahrt('datenbank', 0, 50), fahrt('datenbank', 40, 90)] };
    expect(werteAus(m, 90)).toMatchObject({ runden: 1, datenbankMs: 90, restMs: 0 });
  });

  it('kommt ohne eine einzige Fahrt aus', () => {
    expect(werteAus(neueMessung(5), 25)).toEqual({
      gesamtMs: 20, anmeldungMs: 0, datenbankMs: 0, runden: 0, fahrten: 0, restMs: 20,
    });
  });
});

describe('gemessen', () => {
  it('traegt jede Fahrt mit ihrer Art ein, auch eine gescheiterte', async () => {
    let jetzt = 0;
    const m = neueMessung(0);
    const holen: typeof fetch = async (eingabe) => {
      jetzt += 30;
      if (String(eingabe).includes('kaputt')) throw new Error('abgerissen');
      return new Response('[]');
    };
    const f = gemessen(m, holen, () => jetzt);
    await f('https://db.test/auth/v1/user');
    await f(new URL('https://db.test/rest/v1/objekt?select=*'));
    await f(new Request('https://db.test/storage/v1/object/belege/x'));
    await expect(f('https://db.test/rest/v1/kaputt')).rejects.toThrow('abgerissen');
    expect(m.fahrten).toEqual([
      fahrt('anmeldung', 0, 30),
      fahrt('datenbank', 30, 60),
      fahrt('ablage', 60, 90),
      fahrt('datenbank', 90, 120),
    ]);
  });
});

describe('messzeile', () => {
  it('nimmt Kennungen aus Pfad und Seite', () => {
    const id = '3f2b8c1e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';
    expect(ohneKennung(`/api/objekte/${id}/zahlungen/2025`)).toBe('/api/objekte/:id/zahlungen/2025');
    const zeile = messzeile('GET', `/api/belege/${id}`, `/belege/${id}`, {
      gesamtMs: 412.4, anmeldungMs: 85, datenbankMs: 290.2, runden: 6, fahrten: 21, restMs: 37,
    });
    expect(zeile).toBe(
      'Ladezeit GET /api/belege/:id von /belege/:id: 412 ms gesamt, Anmeldung 85 ms, '
      + 'Datenbank 290 ms in 6 Runden mit 21 Fahrten, Rest 37 ms',
    );
    expect(zeile).not.toContain(id);
  });
});
