// Die Kautionsgrenze an einer Stelle (#1178, Punkt 2; ADR 0167).
//
// Drei Dinge: die reine Regel in lib/kaution.ts, der Hinweis am gespeicherten
// Mietverhaeltnis (`kautionshinweis` in lib/server/stammdaten.ts) und die
// Pruefung des gelesenen Mietvertrags, die seitdem dieselbe Regel liest.

import { describe, expect, it } from 'vitest';
import { grundmieteAmBeginn, kautionsgrenzeCent, kautionUeberGrenze } from '../lib/kaution.ts';
import { kautionshinweis } from '../lib/server/stammdaten.ts';
import { pruefeMietvertrag } from '../lib/beleg/pruefung.ts';

describe('die Regel', () => {
  it('erlaubt genau drei Grundmieten und meldet einen Cent darueber', () => {
    expect(kautionUeberGrenze(180_000, 60_000)).toBe(false);
    expect(kautionUeberGrenze(180_001, 60_000)).toBe(true);
  });

  it('hat keine Grenze ohne Grundmiete oder bei einer Grundmiete von null', () => {
    expect(kautionsgrenzeCent(null)).toBeNull();
    expect(kautionsgrenzeCent(0)).toBeNull();
    expect(kautionUeberGrenze(500_000, 0)).toBe(false);
    expect(kautionUeberGrenze(500_000, null)).toBe(false);
    expect(kautionUeberGrenze(null, 60_000)).toBe(false);
  });

  it('nimmt die Grundmiete der fruehesten Stufe und laesst unlesbare aus', () => {
    expect(grundmieteAmBeginn([
      { ab: '2024-01-01', cent: 70_000 },
      { ab: '2020-03-01', cent: null },
      { ab: '2021-06-01', cent: 60_000 },
    ])).toBe(60_000);
    expect(grundmieteAmBeginn([])).toBeNull();
  });
});

describe('der Hinweis am gespeicherten Mietverhaeltnis', () => {
  const mv = {
    beginn: '2021-06-01',
    kaution_cent: 200_000,
    kaltmiete_cent: 70_000,
    kaltmieten: [
      { gueltig_ab: '2024-01-01', betrag_cent: 70_000 },
      { gueltig_ab: '2021-06-01', betrag_cent: 60_000 },
    ],
  } as Parameters<typeof kautionshinweis>[0];

  it('steht bei Wohnraum, mit Kennung, Feld und Betraegen in Euro', () => {
    expect(kautionshinweis(mv, 'wohnen')).toEqual({
      kennung: 'kaution_ueber_drei_kaltmieten',
      werte: { kaution: '2.000,00 €', grenze: '1.800,00 €' },
      feld: 'kaution_cent',
      satz: 'Die Kaution von 2.000,00 € liegt über drei Kaltmieten (1.800,00 €).',
    });
  });

  it('misst an der Grundmiete am Mietbeginn, nicht an der heutigen', () => {
    // Gegen die heutige (700 Euro) laege die Kaution mit 2.000 Euro darunter.
    expect(kautionshinweis({ ...mv, kaltmieten: [] }, 'wohnen')).toBeNull();
    expect(kautionshinweis(mv, 'wohnen')).not.toBeNull();
  });

  it('fehlt bei Gewerbe, Garage und gemischter Nutzung', () => {
    expect(kautionshinweis(mv, 'gewerbe')).toBeNull();
    expect(kautionshinweis(mv, 'garage')).toBeNull();
    expect(kautionshinweis(mv, 'gemischt')).toBeNull();
    expect(kautionshinweis(mv, null)).toBeNull();
  });

  it('fehlt bei einer Kaution von genau drei Grundmieten und ohne Kaution', () => {
    expect(kautionshinweis({ ...mv, kaution_cent: 180_000 }, 'wohnen')).toBeNull();
    expect(kautionshinweis({ ...mv, kaution_cent: 0 }, 'wohnen')).toBeNull();
  });
});

describe('der gelesene Mietvertrag liest dieselbe Regel', () => {
  const arten = (kaution: string) => pruefeMietvertrag({ kaltmiete: '600,00', kaution } as Parameters<typeof pruefeMietvertrag>[0])
    .befunde.map((b) => b.art);

  it('meldet ueber drei Kaltmieten und nicht bei genau drei', () => {
    expect(arten('1.800,01')).toContain('vertrag_kaution_hoch');
    expect(arten('1.800,00')).not.toContain('vertrag_kaution_hoch');
  });
});
