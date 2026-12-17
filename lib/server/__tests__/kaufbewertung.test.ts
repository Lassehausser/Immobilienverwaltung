// Die Pruefung der Bewertung vor dem Kauf am Server, und das Auffuellen
// gespeicherter Eingaben. ADR 0349.

import { describe, expect, it } from 'vitest';
import { kaufbewertungsmaengel, rechneKaufbewertung } from '../kaufbewertung.ts';
import { ergaenzt, vorgabeKaufbewertung } from '../../finanzen/kaufbewertung-vorgaben.ts';

const gueltig = () => ({ ...vorgabeKaufbewertung('2026-03-01'), kaufpreisCent: 30_000_000 });

describe('kaufbewertungsmaengel', () => {
  it('nimmt eine vollstaendige Eingabe an', () => {
    expect(kaufbewertungsmaengel({ bezeichnung: 'Musterstraße 1', eingaben: gueltig() })).toEqual([]);
  });

  it('nennt alle Maengel auf einmal', () => {
    const m = kaufbewertungsmaengel({
      bezeichnung: ' ',
      eingaben: { ...gueltig(), kaufpreisCent: 0, zinsHundertstel: 20_000, bundesland: 'XX' },
    });
    expect(m).toEqual(expect.arrayContaining([
      'Die Anschrift fehlt.',
      'Der Kaufpreis ist ein Betrag über null.',
      'Der Zinssatz liegt zwischen 0 und 100 Prozent.',
      'Das Bundesland ist keines der sechzehn Länder.',
    ]));
  });
});

describe('ergaenzt', () => {
  it('fuellt eine Angabe auf, die es beim Speichern noch nicht gab', () => {
    const alt: Record<string, unknown> = { ...gueltig(), wohnungen: { anzahl: 2, mieteCent: 1000 } };
    delete alt.wertsteigerungHundertstel;
    const e = ergaenzt(alt)!;
    expect(e.wertsteigerungHundertstel).toBe(200);
    expect(e.wohnungen.anzahl).toBe(2);
    expect(e.wohnungen.mietausfallHundertstel).toBe(300);
    expect(kaufbewertungsmaengel({ bezeichnung: 'Alt', eingaben: e })).toEqual([]);
  });

  it('laesst vorhandene Werte stehen, auch falsche', () => {
    const e = ergaenzt({ ...gueltig(), zinsHundertstel: -5 })!;
    expect(e.zinsHundertstel).toBe(-5);
    expect(kaufbewertungsmaengel({ bezeichnung: 'x', eingaben: e })).toContain('Der Zinssatz liegt zwischen 0 und 100 Prozent.');
  });

  it('gibt null fuer etwas, das kein Objekt ist', () => {
    expect(ergaenzt(null)).toBeNull();
    expect(ergaenzt([])).toBeNull();
  });
});

describe('rechneKaufbewertung', () => {
  it('rechnet ohne Anschrift und ohne zu speichern', () => {
    const r = rechneKaufbewertung({ eingaben: gueltig() });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.ergebnis.investition.kaufpreisCent).toBe(30_000_000);
  });

  it('nennt Maengel statt mit halben Angaben zu rechnen', () => {
    const r = rechneKaufbewertung({ eingaben: { ...gueltig(), kaufpreisCent: 0 } });
    expect(r.ok).toBe(false);
    if (!r.ok && 'maengel' in r) expect(r.maengel).toContain('Der Kaufpreis ist ein Betrag über null.');
  });
});

describe('Durchsicht von Lasse an #1051', () => {
  it('begrenzt die Steigerungen auf 10 Prozent im Jahr', () => {
    expect(kaufbewertungsmaengel({ bezeichnung: 'x', eingaben: { ...gueltig(), wertsteigerungHundertstel: 2000 } }))
      .toContain('Die Wertsteigerung liegt zwischen 0 und 10 Prozent im Jahr.');
  });

  it('nimmt ein Datum, das es nicht gibt, nicht an', () => {
    expect(kaufbewertungsmaengel({ bezeichnung: 'x', eingaben: { ...gueltig(), kaufdatum: '2026-13-01' } }))
      .toContain('Das Kaufdatum ist kein Datum.');
  });

  it('meldet einen Mangel, wenn sich trotz gueltiger Angaben nicht rechnen laesst', () => {
    // 600 Mio. Euro mit 10 % Wertsteigerung: jede Angabe fuer sich gueltig, zusammen zu gross
    const r = rechneKaufbewertung({ eingaben: { ...gueltig(), kaufpreisCent: 60_000_000_000, wertsteigerungHundertstel: 1000 } });
    expect(r.ok).toBe(false);
    if (!r.ok && 'maengel' in r) expect(r.maengel[0]).toContain('zu groß, um sie zu rechnen');
  });
});
