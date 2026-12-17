// Ein Mietverhaeltnis wird nur geloescht, wenn die Liste es ausdruecklich zum
// Entfernen nennt. ADR 0331, Issue #933.
//
// Ohne Datenbank: geprueft wird die Aufteilung der Liste. Dass ein fehlendes
// Mietverhaeltnis in der Datenbank stehen bleibt, prueft tests/stammdaten.test.ts
// gegen die Uebungsdatenbank (CI).

import { describe, expect, it } from 'vitest';
import type { Angemeldet } from '@/lib/server/supabase';
import { ersetzeMietverhaeltnisse, teileListeAuf, type Mietverhaeltniseingabe } from '@/lib/server/stammdaten';

const bestand = [{ id: 'a' }, { id: 'b' }];

function mv(teil: Partial<Mietverhaeltniseingabe> = {}): Mietverhaeltniseingabe {
  return {
    bezeichnung: '', hauptmieter: { vorname: 'Erika', nachname: 'Muster' }, beginn: '2020-01-01', ende: null,
    ...teil,
  } as unknown as Mietverhaeltniseingabe;
}

describe('Die Liste der Mietverhaeltnisse einer Wohnung (ADR 0331)', () => {
  it('entfernt bei einer leeren Liste nichts', () => {
    // Der Fall vom 2026-10-08: fuenf leere Listen, fuenf Mietverhaeltnisse weg.
    expect(teileListeAuf(bestand, [])).toEqual({ liste: [], entfernen: [] });
  });

  it('entfernt nicht, was nur fehlt', () => {
    expect(teileListeAuf(bestand, [mv({ id: 'a' })])).toEqual({ liste: [mv({ id: 'a' })], entfernen: [] });
  });

  it('entfernt, was ausdruecklich genannt ist, und nur aus dieser Wohnung', () => {
    expect(teileListeAuf(bestand, [
      mv({ id: 'a' }),
      { id: 'b', entfernen: true },
      { id: 'anderswo', entfernen: true },
    ])).toEqual({ liste: [mv({ id: 'a' })], entfernen: ['b'] });
  });

  it('weist ein Entfernen ohne Kennung ab', () => {
    expect(teileListeAuf(bestand, [{ entfernen: true }])).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
  });

  it('weist ab, was zugleich gespeichert und entfernt werden soll', () => {
    expect(teileListeAuf(bestand, [mv({ id: 'a' }), { id: 'a', entfernen: true }]))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
  });

  it('prueft den Zeitraum nur an dem, was gespeichert wird', async () => {
    const unberuehrt = {
      client: new Proxy({}, { get() { throw new Error('Die Datenbank wurde gefragt.'); } }),
      benutzerId: 'nutzer-1', email: '', token: '',
    } as unknown as Angemeldet;
    const antwort = await ersetzeMietverhaeltnisse(unberuehrt, 'einheit-1', [
      { id: 'a', entfernen: true },
      mv({ beginn: '2019-08-01', ende: '2014-06-30' }),
    ]);
    expect(antwort).toMatchObject({
      ok: false,
      code: 'angaben_unvollstaendig',
      maengel: ['Das Mietverhältnis ab 01.08.2019: das Mietende liegt vor dem Mietbeginn.'],
    });
  });
});
