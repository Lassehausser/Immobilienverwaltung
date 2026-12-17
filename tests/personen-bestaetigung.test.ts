// Ob eine Personenzahl fuer den Zeitraum einer Abrechnung bestaetigt ist, was
// vorgeschlagen wird, und was eine Antwort an den Stufen aendert. ADR 0338,
// Punkt 3, Issue #915. Rein.

import { describe, expect, it } from 'vitest';
import {
  personenvorschlag, planeBestaetigung, unbestaetigtImZeitraum, type GespeicherteStufe,
} from '@/lib/personen-bestaetigung';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };
const MV = { beginn: '2020-01-01', ende: null };
const stufe = (ueber: Partial<GespeicherteStufe> = {}): GespeicherteStufe => ({
  id: 's-1', gueltig_ab: '2020-01-01', gueltig_bis: null, personen_hundertstel: 200, ...ueber,
});

describe('unbestaetigtImZeitraum', () => {
  it('eine Stufe ohne Bestaetigung im Zeitraum ist unbestaetigt', () => {
    expect(unbestaetigtImZeitraum([stufe()], MV, JAHR)).toBe(true);
  });

  it('bestaetigt bis zum Ende des Zeitraums, oder bis zu ihrem eigenen Ende', () => {
    expect(unbestaetigtImZeitraum([stufe({ bestaetigt_bis: '2025-12-31' })], MV, JAHR)).toBe(false);
    expect(unbestaetigtImZeitraum([stufe({ bestaetigt_bis: '2025-06-30' })], MV, JAHR)).toBe(true);
    expect(unbestaetigtImZeitraum([
      stufe({ gueltig_bis: '2025-06-30', bestaetigt_bis: '2025-06-30' }),
      stufe({ id: 's-2', gueltig_ab: '2025-07-01', bestaetigt_bis: '2025-12-31' }),
    ], MV, JAHR)).toBe(false);
  });

  it('zaehlt nur die Mietzeit im Zeitraum', () => {
    expect(unbestaetigtImZeitraum([stufe({ bestaetigt_bis: '2025-03-31' })], { beginn: '2020-01-01', ende: '2025-03-31' }, JAHR))
      .toBe(false);
    expect(unbestaetigtImZeitraum([stufe()], { beginn: '2020-01-01', ende: '2024-12-31' }, JAHR)).toBe(false);
  });

  it('ohne Stufe ist nichts unbestaetigt: das ist eine Luecke (ADR 0288)', () => {
    expect(unbestaetigtImZeitraum([], MV, JAHR)).toBe(false);
  });
});

describe('personenvorschlag', () => {
  const vertrag = { beleg_id: 'v-1', personen_hundertstel: 300, mieter: 2 };

  it('zuerst die juengste Zahl aus einer eigenen Abrechnung', () => {
    expect(personenvorschlag([
      stufe({ gueltig_bis: '2023-12-31' }),
      stufe({ id: 's-2', gueltig_ab: '2024-01-01', gueltig_bis: '2024-12-31', personen_hundertstel: 100, aus_beleg_id: 'b-2024' }),
    ], vertrag)).toEqual({ personen_hundertstel: 100, quelle: 'abrechnung', beleg_id: 'b-2024', stand: '2024-12-31' });
  });

  it('eine juengere eingetragene Zahl geht vor einer aelteren aus einer Abrechnung', () => {
    expect(personenvorschlag([
      stufe({ id: 's-2022', gueltig_ab: '2022-01-01', gueltig_bis: '2022-12-31', personen_hundertstel: 300, aus_beleg_id: 'b-2022' }),
      stufe({ id: 's-2023', gueltig_ab: '2023-01-01', personen_hundertstel: 200, bestaetigt_bis: '2025-12-31' }),
    ], vertrag)).toEqual({ personen_hundertstel: 200, quelle: 'eingetragen', beleg_id: null, stand: '2023-01-01' });
  });

  it('dann eine eingetragene Zahl, dann die Zahl im Vertrag, dann die Zahl der Mieter', () => {
    expect(personenvorschlag([stufe()], vertrag)).toMatchObject({ personen_hundertstel: 200, quelle: 'eingetragen' });
    expect(personenvorschlag([], vertrag)).toEqual({ personen_hundertstel: 300, quelle: 'vertrag', beleg_id: 'v-1', stand: null });
    expect(personenvorschlag([], { ...vertrag, personen_hundertstel: null }))
      .toEqual({ personen_hundertstel: 200, quelle: 'mieter', beleg_id: 'v-1', stand: null });
    expect(personenvorschlag([], { beleg_id: null, personen_hundertstel: null, mieter: 0 })).toBeNull();
  });
});

describe('planeBestaetigung', () => {
  it('„stimmt noch“ bestaetigt jede Stufe im Zeitraum bis zu ihrem Teil', () => {
    expect(planeBestaetigung([
      stufe({ gueltig_bis: '2025-06-30' }),
      stufe({ id: 's-2', gueltig_ab: '2025-07-01' }),
    ], MV, JAHR, { personen_hundertstel: 200, ab: null })).toEqual({
      bestaetigen: [{ id: 's-1', bestaetigt_bis: '2025-06-30' }, { id: 's-2', bestaetigt_bis: '2025-12-31' }],
      kuerzen: null, aendern: null, anlegen: null,
    });
  });

  it('„stimmt noch“ bei einem Wechsel im Zeitraum bestaetigt beide Zahlen, ueberschreibt keine', () => {
    // Durchsicht vom 2026-10-10: bis dahin wurde aus „2 bis Juni, 3 ab Juli“
    // still ein ganzes Jahr mit 3.
    expect(planeBestaetigung([
      stufe({ gueltig_bis: '2025-06-30' }),
      stufe({ id: 's-2', gueltig_ab: '2025-07-01', personen_hundertstel: 300 }),
    ], MV, JAHR, { personen_hundertstel: 300, ab: null })).toEqual({
      bestaetigen: [{ id: 's-1', bestaetigt_bis: '2025-06-30' }, { id: 's-2', bestaetigt_bis: '2025-12-31' }],
      kuerzen: null, aendern: null, anlegen: null,
    });
  });

  it('eine andere Zahl ohne Tag gilt ab dem Beginn des Zeitraums', () => {
    expect(planeBestaetigung([stufe()], MV, JAHR, { personen_hundertstel: 300, ab: null })).toEqual({
      bestaetigen: [],
      kuerzen: { id: 's-1', gueltig_bis: '2024-12-31' },
      aendern: null,
      anlegen: { gueltig_ab: '2025-01-01', gueltig_bis: null, personen_hundertstel: 300, bestaetigt_bis: '2025-12-31' },
    });
  });

  it('eine neue Zahl ab einem Tag: davor bestaetigt, danach neu', () => {
    expect(planeBestaetigung([stufe()], MV, JAHR, { personen_hundertstel: 300, ab: '2025-07-01' })).toEqual({
      bestaetigen: [{ id: 's-1', bestaetigt_bis: '2025-06-30' }],
      kuerzen: { id: 's-1', gueltig_bis: '2025-06-30' },
      aendern: null,
      anlegen: { gueltig_ab: '2025-07-01', gueltig_bis: null, personen_hundertstel: 300, bestaetigt_bis: '2025-12-31' },
    });
  });

  it('beginnt am Tag schon eine Stufe, bekommt sie die neue Zahl', () => {
    expect(planeBestaetigung([
      stufe({ gueltig_bis: '2025-06-30' }), stufe({ id: 's-2', gueltig_ab: '2025-07-01' }),
    ], MV, JAHR, { personen_hundertstel: 300, ab: '2025-07-01' })).toEqual({
      bestaetigen: [{ id: 's-1', bestaetigt_bis: '2025-06-30' }],
      kuerzen: null,
      aendern: { id: 's-2', personen_hundertstel: 300, bestaetigt_bis: '2025-12-31' },
      anlegen: null,
    });
  });

  it('widerspricht eine spaetere Stufe im Zeitraum, oder liegt der Tag ausserhalb: nichts', () => {
    expect(planeBestaetigung([
      stufe({ gueltig_bis: '2025-08-31' }), stufe({ id: 's-2', gueltig_ab: '2025-09-01', personen_hundertstel: 100 }),
    ], MV, JAHR, { personen_hundertstel: 300, ab: '2025-07-01' })).toEqual({ grund: 'stufe_danach' });
    expect(planeBestaetigung([stufe()], MV, JAHR, { personen_hundertstel: 300, ab: '2026-02-01' })).toEqual({ grund: 'ausserhalb' });
    expect(planeBestaetigung([stufe()], { beginn: '2020-01-01', ende: '2024-12-31' }, JAHR, { personen_hundertstel: 300, ab: null }))
      .toEqual({ grund: 'ausserhalb' });
  });

  it('ohne Stufe: die Zahl ab dem Beginn der Mietzeit im Zeitraum', () => {
    expect(planeBestaetigung([], { beginn: '2025-03-01', ende: null }, JAHR, { personen_hundertstel: 100, ab: null })).toEqual({
      bestaetigen: [], kuerzen: null, aendern: null,
      anlegen: { gueltig_ab: '2025-03-01', gueltig_bis: null, personen_hundertstel: 100, bestaetigt_bis: '2025-12-31' },
    });
  });
});
