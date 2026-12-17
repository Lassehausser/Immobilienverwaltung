// Der Vormieter: die Grenze je Haus, das vorlaeufige Ende und die Stufen, die
// mit dem Mietverhaeltnis enden. ADR 0336, Issue #913.
//
// Der Fall aus dem Lauf vom 2026-10-08 (Testfall Ablauf 11): Haus A rechnet
// vom 01.03. bis 28.02. ab. Der Vormieter im Dachgeschoss ist am 21.11.2025
// ausgezogen, die Wohnung stand neun Tage leer, die Nachmieter zogen am
// 01.12.2025 ein. Der Vertrag des Vormieters nennt kein Ende.

import { describe, expect, it } from 'vitest';
import {
  auszugspruefung, grenzeDesHauses, grenzeFuer, planeZusammenlegung, stichtag, type Mietzeit,
} from '@/lib/beleg/wiedererkennung';
import { vormieterNurUeberLage } from '@/lib/server/wiedererkennung';
import { bisZumEnde } from '@/lib/mietanpassung';

const HEUTE = '2026-10-10';
const mv = (id: string, beginn: string, ende: string | null, mieter: string): Mietzeit => ({ id, beginn, ende, mieter });

describe('grenzeFuer', () => {
  it('nach Kalenderjahr ist es der Stichtag von bisher, der 1. Januar des Vorjahres', () => {
    expect(grenzeFuer(HEUTE, { monat: 1, tag: 1 })).toBe('2025-01-01');
    expect(grenzeFuer(HEUTE, { monat: 1, tag: 1 })).toBe(stichtag(HEUTE));
    expect(grenzeFuer('2026-01-01', { monat: 1, tag: 1 })).toBe('2025-01-01');
  });

  it('Haus A (01.03. bis 28.02.): der 01.03.2025', () => {
    expect(grenzeFuer(HEUTE, { monat: 3, tag: 1 })).toBe('2025-03-01');
    // Vor dem 01.03. liegt heute noch im Jahr davor.
    expect(grenzeFuer('2026-02-15', { monat: 3, tag: 1 })).toBe('2024-03-01');
  });

  it('Haus D (01.08. bis 31.07.): der 01.08.2025', () => {
    expect(grenzeFuer(HEUTE, { monat: 8, tag: 1 })).toBe('2025-08-01');
  });

  it('ohne bekanntes Abrechnungsjahr: zwei Jahre vor heute', () => {
    expect(grenzeFuer(HEUTE, null)).toBe('2024-10-10');
    expect(grenzeFuer('2028-02-29', null)).toBe('2026-03-01');
  });

  it('kein Abrechnungsjahr kann frueher beginnen als die Grenze ohne Abrechnungsjahr', () => {
    for (let monat = 1; monat <= 12; monat++) {
      for (const tag of [1, 10, 11, 28]) {
        expect(grenzeFuer(HEUTE, { monat, tag }) >= grenzeFuer(HEUTE, null)).toBe(true);
      }
    }
  });
});

describe('grenzeDesHauses', () => {
  const haus = (monat: number, tag: number, herkunft: string | null) => ({
    wirtschaftsjahr_beginn_monat: monat, wirtschaftsjahr_beginn_tag: tag, wirtschaftsjahr_herkunft: herkunft,
  });

  it('aus den Abrechnungen oder von Hand gilt der Beginn des Hauses', () => {
    expect(grenzeDesHauses(haus(3, 1, 'abrechnung'), HEUTE)).toBe('2025-03-01');
    expect(grenzeDesHauses(haus(8, 1, 'hand'), HEUTE)).toBe('2025-08-01');
  });

  it('die Vorgabe Kalenderjahr sagt nichts, ein fehlendes Haus auch nicht', () => {
    expect(grenzeDesHauses(haus(1, 1, 'vorgabe'), HEUTE)).toBe('2024-10-10');
    expect(grenzeDesHauses(haus(1, 1, null), HEUTE)).toBe('2024-10-10');
    expect(grenzeDesHauses(null, HEUTE)).toBe('2024-10-10');
  });
});

describe('Der Vormieter im Dachgeschoss von Haus A', () => {
  const nachmieter = [mv('dg-neu', '2025-12-01', null, 'Nachmieter')];

  it('wird mit vorlaeufigem Ende uebernommen, ohne Bestaetigung', () => {
    const plan = planeZusammenlegung(
      { beginn: '2023-05-15', ende: null, mieter: 'Vormieter' }, nachmieter, HEUTE, '2025-03-01',
    );
    expect(plan).toMatchObject({
      art: 'anhaengen', ende: '2025-11-30', ende_vorlaeufig: true, ende_gekuerzt: false, aendert: false,
    });
  });

  it('mit dem Auszug laut Abrechnung ist das Ende nicht vorlaeufig', () => {
    const plan = planeZusammenlegung(
      { beginn: '2023-05-15', ende: '2025-11-21', mieter: 'Vormieter' }, nachmieter, HEUTE, '2025-03-01',
    );
    expect(plan).toMatchObject({ art: 'anhaengen', ende: '2025-11-21', ende_vorlaeufig: false, aendert: false });
  });

  it('ein gelesenes Ende nach dem Einzug wird gekuerzt und bleibt zu bestaetigen', () => {
    const plan = planeZusammenlegung(
      { beginn: '2023-05-15', ende: '2026-05-14', mieter: 'Vormieter' }, nachmieter, HEUTE, '2025-03-01',
    );
    expect(plan).toMatchObject({ art: 'anhaengen', ende: '2025-11-30', ende_gekuerzt: true, ende_vorlaeufig: false, aendert: true });
  });

  it('ein Wechsel vor der Grenze des Hauses klappt zu', () => {
    // Haus A: Nachfolger am 01.02.2025, vor dem 01.03.2025. Nach dem alten
    // Stichtag (01.01.2025) waere er uebernommen worden.
    const plan = planeZusammenlegung(
      { beginn: '2019-01-01', ende: null, mieter: 'Vormieter' },
      [mv('neu', '2025-02-01', null, 'Nachmieter')], HEUTE, '2025-03-01',
    );
    expect(plan).toMatchObject({ art: 'frueherer_vertrag', nachfolger_id: 'neu' });
    expect(plan.satz).toContain('vor dem 01.03.2025');
  });

  it('Haus D: ein Auszug am 15.09.2025 bleibt, die Abrechnung 2025/26 braucht ihn', () => {
    const plan = planeZusammenlegung(
      { beginn: '2019-01-01', ende: null, mieter: 'Vormieter' },
      [mv('neu', '2025-09-16', null, 'Nachmieter')], HEUTE, grenzeFuer(HEUTE, { monat: 8, tag: 1 }),
    );
    expect(plan).toMatchObject({ art: 'anhaengen', ende: '2025-09-15', ende_vorlaeufig: true });
  });
});

describe('vormieterNurUeberLage', () => {
  const plan = planeZusammenlegung(
    { beginn: '2023-05-15', ende: null, mieter: 'Vormieter' },
    [mv('dg-neu', '2025-12-01', null, 'Nachmieter')], HEUTE, '2025-03-01',
  );

  it('ueber die Lage bleibt das vorlaeufige Ende ohne Bestaetigung', () => {
    expect(vormieterNurUeberLage(plan, 'lage')).toMatchObject({ aendert: false });
  });

  it('ueber Mieter oder Zeitraum ist es eine Aenderung, wie vor ADR 0336', () => {
    expect(vormieterNurUeberLage(plan, 'mieter')).toMatchObject({ aendert: true });
    expect(vormieterNurUeberLage(plan, 'zeitraum')).toMatchObject({ aendert: true });
    expect(vormieterNurUeberLage(null, 'mieter')).toBeNull();
  });
});

describe('auszugspruefung mit der Grenze des Hauses', () => {
  it('Haus A: ein Auszug am 15.02.2025 liegt vor dem 01.03.2025 und wird abgelegt', () => {
    expect(auszugspruefung('2025-02-15', HEUTE, '2025-03-01').art).toBe('ablegen');
    // Nach dem Stichtag von bisher waere gefragt worden.
    expect(auszugspruefung('2025-02-15', HEUTE).art).toBe('frage');
  });

  it('der 21.11.2025 liegt danach: gefragt wird wie bisher', () => {
    const p = auszugspruefung('2025-11-21', HEUTE, '2025-03-01');
    expect(p).toMatchObject({ art: 'frage', stichtag: '2025-03-01' });
  });
});

describe('bisZumEnde', () => {
  it('die letzte offene Stufe endet mit dem Mietverhaeltnis (B15)', () => {
    const stufen = [
      { gueltig_ab: '2023-05-15', gueltig_bis: '2024-12-31' },
      { gueltig_ab: '2025-01-01', gueltig_bis: null },
    ];
    expect(bisZumEnde(stufen, '2025-11-21')).toEqual([
      { gueltig_ab: '2023-05-15', gueltig_bis: '2024-12-31' },
      { gueltig_ab: '2025-01-01', gueltig_bis: '2025-11-21' },
    ]);
  });

  it('ohne Ende bleibt alles offen; eine Stufe nach dem Ende bleibt, wie sie ist', () => {
    const stufen = [{ gueltig_ab: '2023-05-15', gueltig_bis: null }];
    expect(bisZumEnde(stufen, null)).toEqual(stufen);
    expect(bisZumEnde([{ gueltig_ab: '2026-01-01', gueltig_bis: null }], '2025-11-21'))
      .toEqual([{ gueltig_ab: '2026-01-01', gueltig_bis: null }]);
  });
});
