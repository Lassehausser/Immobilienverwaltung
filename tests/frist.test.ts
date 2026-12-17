// Die Frist in der Liste der Entwuerfe, Issue #491.
//
// Die Objekte-Seite liest "Abrechnung faellig in 214 Tagen" aus der Liste und
// nicht mehr aus einer Pruefung je Haus. Beide nennen die Frist aus derselben
// Funktion; hier steht, was sie rechnet. Dass Liste und Pruefung an echten
// Zeilen dasselbe sagen, prueft tests/abrechnungslauf.test.ts gegen die
// Datenbank.

import { describe, expect, it } from 'vitest';
import { fristZu } from '@/lib/server/pruefung';
import { fristEnde } from '@/lib/abrechnung/zeit';

describe('fristZu', () => {
  it('nennt zwoelf Monate nach dem Zeitraumende', () => {
    expect(fristZu('2025-12-31', '2026-01-01').frist_ende).toBe('2026-12-31');
    expect(fristZu('2025-06-30', '2026-01-01').frist_ende).toBe('2026-06-30');
  });

  it('zaehlt die Tage bis dahin', () => {
    expect(fristZu('2025-12-31', '2026-12-30')).toEqual({
      frist_ende: '2026-12-31', frist_abgelaufen: false, tage_bis_frist: 1,
    });
    expect(fristZu('2025-12-31', '2026-01-01').tage_bis_frist).toBe(364);
  });

  it('ist am letzten Tag noch nicht abgelaufen', () => {
    expect(fristZu('2025-12-31', '2026-12-31')).toEqual({
      frist_ende: '2026-12-31', frist_abgelaufen: false, tage_bis_frist: 0,
    });
  });

  it('zaehlt nach Ablauf negativ', () => {
    expect(fristZu('2025-12-31', '2027-01-10')).toEqual({
      frist_ende: '2026-12-31', frist_abgelaufen: true, tage_bis_frist: -10,
    });
  });

  it('zaehlt ueber die Zeitumstellung ganze Tage', () => {
    // Ende Maerz hat der Tag in Deutschland 23 Stunden; gerechnet wird in UTC.
    expect(fristZu('2025-03-31', '2026-03-28').tage_bis_frist).toBe(3);
  });

  it('endet im Schaltjahr am 28. Februar, wie abrechnung.frist_ende (ADR 0229)', () => {
    // Wirtschaftsjahr ab Maerz, das Ende faellt auf den 29. Februar. Den Tag
    // gibt es im Folgejahr nicht; es gilt der fruehere, nicht der 1. Maerz.
    expect(fristZu('2024-02-29', '2025-02-01')).toEqual({
      frist_ende: '2025-02-28', frist_abgelaufen: false, tage_bis_frist: 27,
    });
    expect(fristZu('2024-02-29', '2025-02-28')).toEqual({
      frist_ende: '2025-02-28', frist_abgelaufen: false, tage_bis_frist: 0,
    });
    expect(fristZu('2024-02-29', '2025-03-01')).toEqual({
      frist_ende: '2025-02-28', frist_abgelaufen: true, tage_bis_frist: -1,
    });
  });
});

describe('fristEnde, ADR 0229', () => {
  it('nimmt denselben Tag ein Jahr spaeter', () => {
    expect(fristEnde('2023-12-31')).toBe('2024-12-31');
    expect(fristEnde('2023-02-28')).toBe('2024-02-28');
    expect(fristEnde('2024-04-30')).toBe('2025-04-30');
  });

  it('setzt einen weggefallenen 29. Februar auf den 28.', () => {
    expect(fristEnde('2024-02-29')).toBe('2025-02-28');
    expect(fristEnde('2000-02-29')).toBe('2001-02-28');
  });

  it('weist ein Datum ab, das es nicht gibt', () => {
    expect(() => fristEnde('2023-02-29')).toThrow(/gibt es nicht/);
    expect(() => fristEnde('2024-2-29')).toThrow(/kein Datum/);
  });
});
