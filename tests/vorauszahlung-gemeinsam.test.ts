// Die Auswahl bei Betriebs- und Heizkosten in einem Betrag (ADR 0344,
// Testfall Ablauf 17: Finkelstrasse 160 bei den Heizkosten, Clarastrasse
// 100 als ein Betrag).

import { describe, expect, it } from 'vitest';
import { gemeinsamerBetrag } from '@/lib/vorauszahlung-gemeinsam';

describe('Ein gemeinsamer Betrag', () => {
  it('nimmt die Heizkosten, wenn die Betriebskosten leer sind (Notiz 11)', () => {
    expect(gemeinsamerBetrag(null, 16_000)).toEqual({ betriebskostenCent: 16_000, heizkostenCent: null, verfaellt: null });
    expect(gemeinsamerBetrag(0, 16_000).betriebskostenCent).toBe(16_000);
  });

  it('nimmt die Betriebskosten und lässt die Heizkosten verfallen, ohne zu addieren', () => {
    expect(gemeinsamerBetrag(9_000, 3_000)).toEqual({
      betriebskostenCent: 9_000, heizkostenCent: null, verfaellt: { feld: 'vorauszahlung_heizkosten', cent: 3_000 },
    });
  });

  it('behält einen Betrag, der in beiden Feldern gleich steht, einmal', () => {
    expect(gemeinsamerBetrag(10_000, 10_000).betriebskostenCent).toBe(10_000);
  });

  it('gibt keinen Betrag, wenn keiner dasteht', () => {
    expect(gemeinsamerBetrag(null, null)).toEqual({ betriebskostenCent: null, heizkostenCent: null, verfaellt: null });
  });
});

describe('Die Übernahme mit gemeinsamem Betrag', () => {
  it('wendet dieselbe Regel an, nur mit dem Kästchen', async () => {
    const { mitGemeinsamemBetrag } = await import('@/lib/server/uebernahme');
    const mv = { vorauszahlungen: [{ gueltig_ab: '2022-01-01', betriebskosten_cent: 0, heizkosten_cent: 16_000 }] } as never;
    expect((mitGemeinsamemBetrag(mv, true) as { vorauszahlungen: unknown[] }).vorauszahlungen)
      .toEqual([{ gueltig_ab: '2022-01-01', betriebskosten_cent: 16_000, heizkosten_cent: 0 }]);
    expect(mitGemeinsamemBetrag(mv, false)).toBe(mv);
  });
});

describe('Nach einer geleerten Summe ist die andere Vorauszahlung nicht klar (ADR 0344, Punkt 4)', () => {
  it('markiert die Heizkosten neben der als Summe geleerten Betriebskostenzeile', async () => {
    // Finkelstrasse: Miete 780, die Summe 940 als Betriebskosten, 160 als Heizkosten.
    const { pruefeMietvertrag } = await import('@/lib/beleg/pruefung');
    const { baueVorschlag } = await import('@/lib/server/vertragsvorschlag');
    const roh = {
      dokumentart: 'mietvertrag', mieter: [{ vorname: 'Erika', nachname: 'Muster', fundstelle: 'Erika Muster' }],
      mietbeginn: '2022-01-01', mietsachen: [],
      kaltmiete: '780.00 €', vorauszahlung_betriebskosten: '940.00 €', vorauszahlung_heizkosten: '160.00 €',
    } as never;
    const v = baueVorschlag(pruefeMietvertrag(roh), roh, {}, {}, [{ nummer: 1, datei: 'kopf', text: '780.00 € / 160.00 € / 940.00 €' }]);
    expect(v.felder.vorauszahlung_betriebskosten_cent.wert).toBeNull();
    expect(v.felder.vorauszahlung_heizkosten_cent.wert).toBe(16_000);
    expect(v.felder.vorauszahlung_heizkosten_cent.verankert).toBe(false);
    expect(v.befunde.find((b) => b.art === 'vertrag_vorauszahlung_zeile_unsicher')?.feld).toBe('vorauszahlung_heizkosten');
  });
});
