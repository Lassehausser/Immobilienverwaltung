// Die Vorauszahlung der eigenen Abrechnung als Vergleich (ADR 0335, Punkt 3),
// die Personen der Wohnung neben denen des Hauses (Punkt 4) und die Herkunft
// des Abrechnungsjahres beim Speichern des Formulars (Punkt 1). Issue #919.
//
// Die Faelle aus dem Lauf vom 2026-10-08 (B12): im EG von Haus A stand 1 €
// je Monat, die Abrechnung 2025/26 nennt 5 × 200 € und 7 × 240 €; im 2. OG
// standen 180 €, die Abrechnung nennt 250 €.

import { describe, expect, it } from 'vitest';
import { vorauszahlungsvergleich, type AbrechnungFuerVergleich } from '@/lib/vorauszahlungsvergleich';
import { personenDerWohnungInDenZeilen } from '@/lib/personen-aus-abrechnung';
import { herkunftBeimAendern, herkunftBeimAnlegen } from '@/lib/server/stammdaten';
import { herkunftAus } from '@/lib/server/abrechnungsjahr';

function abrechnung(ueber: Partial<AbrechnungFuerVergleich> = {}): AbrechnungFuerVergleich {
  return {
    beleg_id: 'b2526', einheit_id: 'eg',
    zeitraum_von: '2025-03-01', zeitraum_bis: '2026-02-28',
    nutzung_von: null, nutzung_bis: null,
    vorauszahlung_cent: 268000,
    ...ueber,
  };
}

const mv = { einheit_id: 'eg', beginn: '1982-01-01', ende: null };

describe('vorauszahlungsvergleich', () => {
  it('EG Haus A: 1 € je Monat eingetragen, die Abrechnung nennt 2.680 €', () => {
    const v = vorauszahlungsvergleich(mv, [{ abTag: '1982-01-01', betriebskostenCent: 100, heizkostenCent: 0 }], [abrechnung()]);
    expect(v).toEqual({
      beleg_id: 'b2526', von: '2025-03-01', bis: '2026-02-28', abrechnung_cent: 268000, eingetragen_cent: 1200,
    });
  });

  it('stimmen beide Summen, gibt es keinen Vergleich', () => {
    const stufen = [
      { abTag: '1982-01-01', betriebskostenCent: 20000, heizkostenCent: 0 },
      { abTag: '2025-08-01', betriebskostenCent: 24000, heizkostenCent: 0 },
    ];
    expect(vorauszahlungsvergleich(mv, stufen, [abrechnung()])).toBeNull();
  });

  it('Betriebs- und Heizkosten zaehlen zusammen', () => {
    const stufen = [{ abTag: '2020-01-01', betriebskostenCent: 15000, heizkostenCent: 10000 }];
    expect(vorauszahlungsvergleich(mv, stufen, [abrechnung({ vorauszahlung_cent: 300000 })])).toBeNull();
  });

  it('die juengste passende Abrechnung gilt', () => {
    const stufen = [{ abTag: '2020-01-01', betriebskostenCent: 18000, heizkostenCent: 0 }];
    const v = vorauszahlungsvergleich(mv, stufen, [
      abrechnung({ beleg_id: 'b2425', zeitraum_von: '2024-03-01', zeitraum_bis: '2025-02-28', vorauszahlung_cent: 216000 }),
      abrechnung({ beleg_id: 'b2526', vorauszahlung_cent: 300000 }),
    ]);
    expect(v).toMatchObject({ beleg_id: 'b2526', abrechnung_cent: 300000, eingetragen_cent: 216000 });
  });

  it('nur Abrechnungen derselben Wohnung, mit Vorauszahlung, und ganz in der Mietzeit', () => {
    const stufen = [{ abTag: '2020-01-01', betriebskostenCent: 18000, heizkostenCent: 0 }];
    expect(vorauszahlungsvergleich(mv, stufen, [abrechnung({ einheit_id: 'og' })])).toBeNull();
    expect(vorauszahlungsvergleich(mv, stufen, [abrechnung({ einheit_id: null })])).toBeNull();
    expect(vorauszahlungsvergleich(mv, stufen, [abrechnung({ vorauszahlung_cent: null })])).toBeNull();
    // Der Vormieter der Wohnung: seine Nutzung liegt vor dem Beginn.
    const nachmieter = { einheit_id: 'eg', beginn: '2025-12-01', ende: null };
    expect(vorauszahlungsvergleich(nachmieter, stufen, [
      abrechnung({ nutzung_von: '2025-03-01', nutzung_bis: '2025-11-21' }),
    ])).toBeNull();
  });

  it('beim Mieterwechsel ueber den Nutzungszeitraum, tagesgenau', () => {
    const nachmieter = { einheit_id: 'eg', beginn: '2025-12-01', ende: null };
    const stufen = [{ abTag: '2025-12-01', betriebskostenCent: 15000, heizkostenCent: 0 }];
    const v = vorauszahlungsvergleich(nachmieter, stufen, [
      abrechnung({ nutzung_von: '2025-12-01', nutzung_bis: '2026-02-28', vorauszahlung_cent: 60000 }),
    ]);
    expect(v).toMatchObject({ von: '2025-12-01', bis: '2026-02-28', abrechnung_cent: 60000, eingetragen_cent: 45000 });
  });

  it('ohne eingetragene Stufe kein Vergleich', () => {
    expect(vorauszahlungsvergleich(mv, [], [abrechnung()])).toBeNull();
  });
});

describe('personenDerWohnungInDenZeilen', () => {
  it('nennt die Zahl der Wohnung, auch mit Nachkommastellen', () => {
    expect(personenDerWohnungInDenZeilen([
      { schluessel: 'personen', bezugsgroesse_text: '0,81 Pers.' },
      { schluessel: 'personen', bezugsgroesse_text: '0,81 Pers.' },
      { schluessel: 'wohnflaeche', bezugsgroesse_text: '78,00 m²' },
    ])).toBe(81);
    expect(personenDerWohnungInDenZeilen([{ schluessel: 'personen', bezugsgroesse_text: '3' }])).toBe(300);
  });

  it('verschiedene Zahlen, unklare oder keine Zeile nach Personen: null', () => {
    expect(personenDerWohnungInDenZeilen([
      { schluessel: 'personen', bezugsgroesse_text: '0,81 Pers.' },
      { schluessel: 'personen', bezugsgroesse_text: '1,00 Pers.' },
    ])).toBeNull();
    expect(personenDerWohnungInDenZeilen([{ schluessel: 'personen', bezugsgroesse_text: '365 Personentage' }])).toBeNull();
    expect(personenDerWohnungInDenZeilen([{ schluessel: 'wohnflaeche', bezugsgroesse_text: '78,00 m²' }])).toBeNull();
  });
});

describe('Herkunft des Abrechnungsjahres', () => {
  const stand = (monat: number, tag: number, herkunft: string | null) => ({
    wirtschaftsjahr_beginn_monat: monat, wirtschaftsjahr_beginn_tag: tag, wirtschaftsjahr_herkunft: herkunft,
  });

  it('ein neues Haus mit dem 01.01. steht auf der Vorgabe, jedes andere ist von Hand', () => {
    expect(herkunftBeimAnlegen({ wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 })).toBe('vorgabe');
    expect(herkunftBeimAnlegen({ wirtschaftsjahr_beginn_monat: 3, wirtschaftsjahr_beginn_tag: 1 })).toBe('hand');
  });

  it('wer den Beginn im Formular nicht aendert, laesst die Herkunft stehen', () => {
    const eingang = { wirtschaftsjahr_beginn_monat: 3, wirtschaftsjahr_beginn_tag: 1 };
    expect(herkunftBeimAendern(eingang, stand(3, 1, 'abrechnung'))).toBe('abrechnung');
    expect(herkunftBeimAendern({ wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 }, stand(1, 1, 'vorgabe')))
      .toBe('vorgabe');
  });

  it('wer ihn aendert, setzt ihn von Hand, auch zurueck auf den 01.01.', () => {
    expect(herkunftBeimAendern({ wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 }, stand(3, 1, 'abrechnung')))
      .toBe('hand');
    expect(herkunftBeimAendern({ wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1 }, stand(1, 1, 'vorgabe')))
      .toBe('hand');
  });

  it('eine unbekannte oder fehlende Herkunft gilt als Vorgabe', () => {
    expect(herkunftAus(null)).toBe('vorgabe');
    expect(herkunftAus('irgendwas')).toBe('vorgabe');
    expect(herkunftAus('hand')).toBe('hand');
  });
});
