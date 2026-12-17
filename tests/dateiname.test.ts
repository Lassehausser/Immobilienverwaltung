// Der Name der heruntergeladenen Abrechnung. ADR 0508.
//
// Namen und Anschriften erfunden (ADR 0018).

import { describe, expect, it } from 'vitest';
import { dateinameDerAbrechnung, dateinamenteil, dispositionskopf, zeitraumImNamen } from '@/lib/ausgang/dateiname';

const teile = {
  anschrift: 'Probestraße 12',
  lage: 'EG links',
  nachnamen: ['Beispiel'],
  zeitraum: { von: '2025-10-01', bis: '2026-09-30' },
  stand: { entwurf: false as const, fassung: 1 },
};

describe('Der Dateiname (ADR 0508)', () => {
  it('nennt Anschrift, Lage, Mieter und Zeitraum, in dieser Folge', () => {
    expect(dateinameDerAbrechnung(teile)).toBe('Probestraße 12 - EG links - Beispiel - Betriebskostenabrechnung 2025-26.pdf');
  });

  it('nennt ein Kalenderjahr mit einer Zahl', () => {
    expect(zeitraumImNamen({ von: '2025-01-01', bis: '2025-12-31' })).toBe('2025');
    expect(zeitraumImNamen({ von: '2025-10-01', bis: '2026-09-30' })).toBe('2025-26');
  });

  it('haengt Entwurf an und eine Fassung erst ab der zweiten', () => {
    expect(dateinameDerAbrechnung({ ...teile, stand: { entwurf: true } })).toMatch(/ 2025-26 - Entwurf\.pdf$/);
    expect(dateinameDerAbrechnung({ ...teile, stand: { entwurf: false, fassung: 2 } })).toMatch(/ 2025-26 - Fassung 2\.pdf$/);
    expect(dateinameDerAbrechnung(teile)).toMatch(/ 2025-26\.pdf$/);
  });

  it('nennt jeden Familiennamen einmal', () => {
    expect(dateinameDerAbrechnung({ ...teile, nachnamen: ['Beispiel', 'Beispiel'] })).toContain(' - Beispiel - ');
    expect(dateinameDerAbrechnung({ ...teile, nachnamen: ['Beispiel', 'Muster'] })).toContain(' - Beispiel und Muster - ');
    expect(dateinameDerAbrechnung({ ...teile, nachnamen: ['A', 'B', 'C'] })).toContain(' - A, B und C - ');
  });

  it('laesst fehlende Teile weg, ohne doppelten Trenner', () => {
    expect(dateinameDerAbrechnung({ ...teile, nachnamen: [], lage: ' ' }))
      .toBe('Probestraße 12 - Betriebskostenabrechnung 2025-26.pdf');
  });

  it('ersetzt Zeichen, die in Dateinamen nicht gehen', () => {
    expect(dateinamenteil('Musterweg 104/1')).toBe('Musterweg 104-1');
    expect(dateinamenteil('Haus "A": links?')).toBe('Haus A links');
    expect(dateinamenteil('EG\tlinks.')).toBe('EG links');
    expect(dateinameDerAbrechnung({ ...teile, anschrift: 'Musterweg 104/1' })).not.toMatch(/[/\\:*?"<>|]/);
  });
});

describe('Der Kopf Content-Disposition', () => {
  it('traegt Umlaute in filename und den vollen Namen in filename*', () => {
    const kopf = dispositionskopf('inline', 'Probestraße 12 - EG links - Beispiel - Betriebskostenabrechnung 2025-26.pdf');
    expect(kopf).toContain('inline; filename="Probestraße 12 - EG links - Beispiel - Betriebskostenabrechnung 2025-26.pdf"');
    expect(kopf).toContain("filename*=UTF-8''Probestra%C3%9Fe%2012%20-%20EG");
  });

  it('haelt filename bei Zeichen bis U+00FF, damit der Kopf gesetzt werden kann', () => {
    const kopf = dispositionskopf('inline', 'Musterweg 1 - DG - Ștefănescu - Betriebskostenabrechnung 2025.pdf');
    const einfach = /filename="([^"]+)"/.exec(kopf)![1];
    expect(einfach).toBe('Musterweg 1 - DG - Stefanescu - Betriebskostenabrechnung 2025.pdf');
    expect([...kopf].every((z) => z.codePointAt(0)! <= 0xff)).toBe(true);
    expect(decodeURIComponent(/filename\*=UTF-8''(.+)$/.exec(kopf)![1])).toContain('Ștefănescu');
  });
});
