import { describe, expect, it } from 'vitest';
import { fensterOhneStation, OHNE_STATION_ZURUECK, stapelOhneStation, type Stapelzeile } from '../stapel.ts';
import type { Kurzlesung } from '../lesezustand.ts';

// Der Stapel ohne Station (ADR 0362, Punkt 3): dieselbe Regel fuer das
// Zusammenfuegen, die Belegliste und die Uebernahme ohne Klick.

const JETZT = Date.parse('2026-10-14T12:00:00Z');

function zeile(id: string, teil: Partial<Stapelzeile> = {}): Stapelzeile {
  return { id, teil_von: null, anschluss_grund: null, datei_pfad: `u/${id}.pdf`, lesen_seit: null, lesen_aufgegeben_am: null, ...teil };
}
const gelesen: Kurzlesung = { herkunft: 'modell', fehler: null, erstellt_am: '2026-10-14T11:00:00Z' };
const gescheitert: Kurzlesung = { herkunft: 'modellfehler', fehler: 'x', erstellt_am: '2026-10-14T11:00:00Z' };

describe('Der Stapel ohne Station', () => {
  it('nimmt, was noch nicht zusammengefuegt ist, gelesen oder nicht, mit seinen Seiten', () => {
    const stapel = stapelOhneStation(
      [zeile('a'), zeile('a2', { teil_von: 'a' }), zeile('b')],
      new Map([['a', [gelesen]], ['a2', [gelesen]]]), JETZT,
    );
    expect([...stapel].sort()).toEqual(['a', 'a2', 'b']);
  });

  it('laesst aus, was zusammengefuegt ist oder einen Nutzerzustand traegt, auch an einer Seite', () => {
    const stapel = stapelOhneStation([
      zeile('vermerkt', { anschluss_grund: 'zusammengefuegt' }),
      zeile('bestaetigt', { vom_nutzer_geprueft: true }),
      zeile('uebernommen', { automatisch_uebernommen_am: '2026-10-14T11:30:00Z' }),
      zeile('entwurf', { entwurf_geaendert_am: '2026-10-14T11:30:00Z' }),
      zeile('kopf'), zeile('seite', { teil_von: 'kopf', name_von_hand: 'Von Hand' }),
      zeile('frei'),
    ], new Map(), JETZT);
    expect([...stapel]).toEqual(['frei']);
  });

  it('laesst abgelehnte und endgueltig gescheiterte Blaetter aus, damit sie nichts anhalten (Durchsicht, Befund 1)', () => {
    const stapel = stapelOhneStation([
      zeile('abgelehnt'), zeile('aufgegeben', { lesen_aufgegeben_am: '2026-10-14T11:30:00Z' }), zeile('frei'),
    ], new Map([
      ['abgelehnt', [{ ...gelesen, herkunft: 'abgelehnt' }]],
      ['aufgegeben', [gescheitert]],
    ]), JETZT);
    expect([...stapel]).toEqual(['frei']);
  });

  it('nimmt ein aufgegebenes Blatt wieder, wenn ein spaeterer Versuch gelingt', () => {
    const stapel = stapelOhneStation(
      [zeile('wieder', { lesen_aufgegeben_am: '2026-10-14T10:00:00Z' })],
      new Map([['wieder', [gescheitert, { ...gelesen, erstellt_am: '2026-10-14T11:30:00Z' }]]]), JETZT,
    );
    expect([...stapel]).toEqual(['wieder']);
  });

  it('sieht nur die juengsten Zeilen an, in der Reihenfolge des Hochladens', () => {
    const viele = Array.from({ length: OHNE_STATION_ZURUECK + 5 }, (_, i) => ({
      id: `z${i}`, erstellt_am: new Date(JETZT - (OHNE_STATION_ZURUECK + 5 - i) * 1000).toISOString(),
    }));
    const fenster = fensterOhneStation([...viele].reverse());
    expect(fenster).toHaveLength(OHNE_STATION_ZURUECK);
    expect(fenster[0].id).toBe('z5');
    expect(fenster.at(-1)?.id).toBe(`z${OHNE_STATION_ZURUECK + 4}`);
  });
});
