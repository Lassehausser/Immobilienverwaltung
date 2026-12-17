// Ein Ende vor dem Beginn kommt beim Speichern der Mietverhaeltnisse einer
// Wohnung als Absage mit Satz zurueck, nicht als Serverfehler. Issue #630.
//
// Ohne Datenbank: die Pruefung steht vor dem ersten Lesen. Der Client hier
// wirft, sobald ihn jemand anfasst -- kommt die Absage, ist er nie gefragt
// worden, und nichts ist geschrieben.

import { describe, expect, it } from 'vitest';
import type { Angemeldet } from '@/lib/server/supabase';
import {
  ersetzeMietverhaeltnisse, mietverhaeltnismaengel, zeitraummaengel,
  type Mietverhaeltniseingabe,
} from '@/lib/server/stammdaten';

const unberuehrt = {
  client: new Proxy({}, {
    get() { throw new Error('Die Datenbank wurde gefragt, obwohl die Eingabe abzuweisen war.'); },
  }),
  benutzerId: 'nutzer-1',
  email: '',
  token: '',
} as unknown as Angemeldet;

function mv(beginn: string, ende: string | null): Mietverhaeltniseingabe {
  return {
    bezeichnung: '',
    hauptmieter: { vorname: 'Erika', nachname: 'Muster' },
    beginn,
    ende,
  } as unknown as Mietverhaeltniseingabe;
}

describe('Mietverhaeltnisse speichern: der Zeitraum wird vorher geprueft (#630)', () => {
  it('weist ein Ende vor dem Beginn mit Satz ab, ohne die Datenbank zu fragen', async () => {
    const antwort = await ersetzeMietverhaeltnisse(unberuehrt, 'einheit-1', [
      mv('2019-08-01', '2014-06-30'),
    ]);
    expect(antwort.ok).toBe(false);
    if (antwort.ok) return;
    expect(antwort.code).toBe('angaben_unvollstaendig');
    expect((antwort as { maengel?: string[] }).maengel).toEqual([
      'Das Mietverhältnis ab 01.08.2019: das Mietende liegt vor dem Mietbeginn.',
    ]);
  });

  it('nennt jedes betroffene Mietverhaeltnis, ein fehlender Beginn mit seiner Nummer', async () => {
    const antwort = await ersetzeMietverhaeltnisse(unberuehrt, 'einheit-1', [
      mv('2010-01-01', '2014-06-30'),
      mv('', null),
      mv('2024-07-01', '2024-06-30'),
    ]);
    expect(antwort.ok).toBe(false);
    expect((antwort as { maengel?: string[] }).maengel).toEqual([
      'Mietverhältnis 2: der Mietbeginn fehlt.',
      'Das Mietverhältnis ab 01.07.2024: das Mietende liegt vor dem Mietbeginn.',
    ]);
  });

  it('laesst Ende gleich Beginn durch, wie die Datenbankregel mv_ende_nach_beginn', () => {
    expect(zeitraummaengel(mv('2024-07-01', '2024-07-01'), 'x')).toEqual([]);
    expect(zeitraummaengel(mv('2024-07-01', null), 'x')).toEqual([]);
  });

  it('verlangt hier keinen Namen: das bleibt der Objektweg', () => {
    const ohneNamen = { ...mv('2019-08-01', null), hauptmieter: { vorname: '', nachname: '' } };
    expect(zeitraummaengel(ohneNamen, 'x')).toEqual([]);
    expect(mietverhaeltnismaengel(ohneNamen, 'x')).toEqual([
      'x: Vor- und Nachname des Hauptmieters sind Pflicht.',
    ]);
  });

  it('nimmt nur echte Kalenderdaten, den 31. April nicht', () => {
    expect(zeitraummaengel(mv('2026-04-31', null), 'x')).toEqual(['x: der Mietbeginn ist kein Datum.']);
    expect(zeitraummaengel(mv('2026-04-01', '2026-02-30'), 'x')).toEqual(['x: das Mietende ist kein Datum.']);
  });
});
