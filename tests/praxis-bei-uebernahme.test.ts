// Die Praxis der Kostenarten entsteht mit dem Uebernehmen der Karte auf dem
// Server (#1178, Punkt 4; ADR 0293, ADR 0384 Punkt 4).
//
// Bis zum 2026-10-16 entschied die Oberflaeche Jahr und Zeilen
// (`praxisAusAbrechnung` in components/abrechnungspruefung.tsx) und schickte
// sie in einem zweiten Aufruf. Die Faelle hier sind dieselben wie dort in
// components/__tests__/abrechnung-am-blatt.test.ts, damit beide Fassungen
// nachweislich dieselbe Regel halten, bis die der Oberflaeche entfaellt.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BEGRUENDUNG_UEBERNOMMEN, deute, praxisAusUebernahme } from '../lib/server/eigene-abrechnung.ts';
import type { AbrechnungPositionEingang } from '../lib/vertrag.ts';

function zeile(teil: Partial<AbrechnungPositionEingang> = {}): AbrechnungPositionEingang {
  return {
    kostenart_text: 'Grundsteuer', kostenart_code: null, kostenart_codes: ['grundsteuer'],
    schluessel_text: 'Wohnfläche', schluessel: 'wohnflaeche', grundanteil_hundertstel: null,
    gesamt_cent: 146188, betrag_einheit_cent: 30776, bezugsgroesse_text: null, bezugsgroesse_gesamt_text: null,
    ...teil,
  } as AbrechnungPositionEingang;
}

describe('praxisAusUebernahme', () => {
  /* ADR 0400, Punkt 5 (#941): eine Wahl an einer Zeile, deren Schluessel auf
     dem Blatt das System nicht abbilden kann, lernt die Praxis nicht. */
  it('lernt keinen Schluessel an einer Zeile "nach Garage"', () => {
    const garage = zeile({ kostenart_text: 'Wartung Tiefgaragentor', kostenart_codes: ['sonstige'], schluessel_text: 'Garage', schluessel: 'personen' });
    const r = praxisAusUebernahme([zeile(), garage], ['wohnflaeche', null], null, 'a1', [false, true]);
    expect(r.zeilen.map((z) => z.kostenart_code)).toEqual(['grundsteuer']);
    expect(r.ausgelassen).toEqual([{ kostenart_text: 'Wartung Tiefgaragentor', kostenart_code: 'sonstige', grund: 'schluessel_nicht_moeglich' }]);
    // Ohne die Angabe wie bisher.
    expect(praxisAusUebernahme([zeile(), garage], ['wohnflaeche', null], null, 'a1').zeilen).toHaveLength(2);
  });

  it('bestaetigt je Kostenart den Schluessel der Karte, wie gelesen als Herkunft der Abrechnung', () => {
    const { zeilen, ausgelassen } = praxisAusUebernahme([zeile()], ['wohnflaeche'], null, 'a1');
    expect(ausgelassen).toEqual([]);
    expect(zeilen).toEqual([{
      kostenart_code: 'grundsteuer', schluessel: 'wohnflaeche', grundanteil_hundertstel: null,
      herkunft: 'eigene_abrechnung', quelle_beleg_id: 'a1', begruendung: BEGRUENDUNG_UEBERNOMMEN, einheit_id: null,
    }]);
  });

  it('schreibt dieselbe Begruendung wie bisher die Oberflaeche, damit deren zweiter Aufruf nichts aendert', () => {
    const karte = readFileSync(new URL('../components/abrechnungspruefung.tsx', import.meta.url), 'utf8');
    const dort = /BEGRUENDUNG_AM_BLATT = "([^"]+)"/.exec(karte)?.[1];
    // Entfaellt die Fassung der Oberflaeche, ist nichts mehr zu vergleichen.
    if (dort !== undefined) expect(BEGRUENDUNG_UEBERNOMMEN).toBe(dort);
  });

  it('nennt einen an der Karte geaenderten Schluessel als Wahl des Vermieters', () => {
    expect(praxisAusUebernahme([zeile({ schluessel: 'personen' })], ['wohnflaeche'], null, 'a1').zeilen[0].herkunft)
      .toBe('vermieter');
    // Ohne Lesung an derselben Stelle: immer Wahl des Vermieters.
    expect(praxisAusUebernahme([zeile()], null, null, 'a1').zeilen[0].herkunft).toBe('vermieter');
  });

  it('laesst eine Direktzuordnung ohne Wohnung aus und sagt es', () => {
    const ohne = praxisAusUebernahme([zeile({ schluessel: 'direktzuordnung' })], [null], null, 'a1');
    expect(ohne.zeilen).toEqual([]);
    expect(ohne.ausgelassen).toEqual([{ kostenart_text: 'Grundsteuer', kostenart_code: 'grundsteuer', grund: 'ohne_wohnung' }]);
    expect(praxisAusUebernahme([zeile({ schluessel: 'direktzuordnung' })], [null], 'e1', 'a1').zeilen[0].einheit_id).toBe('e1');
  });

  it('nimmt bei derselben Kostenart die erste und nennt eine spaetere mit anderem Schluessel', () => {
    const r = praxisAusUebernahme(
      [zeile(), zeile({ kostenart_text: 'Grundsteuer B', schluessel: 'personen' })], null, null, 'a1',
    );
    expect(r.zeilen).toHaveLength(1);
    expect(r.zeilen[0].schluessel).toBe('wohnflaeche');
    expect(r.ausgelassen).toEqual([{ kostenart_text: 'Grundsteuer B', kostenart_code: 'grundsteuer', grund: 'doppelt' }]);
  });

  it('laesst eine spaetere mit gleichem Schluessel still weg', () => {
    const r = praxisAusUebernahme([zeile(), zeile({ kostenart_text: 'Grundsteuer B' })], null, null, 'a1');
    expect(r.zeilen).toHaveLength(1);
    expect(r.ausgelassen).toEqual([]);
  });

  it('nimmt nichts aus einer Zeile ohne Kostenart oder ohne Schluessel', () => {
    expect(praxisAusUebernahme([zeile({ kostenart_codes: [] }), zeile({ schluessel: null })], null, null, 'a1'))
      .toEqual({ zeilen: [], ausgelassen: [] });
  });

  it('nimmt den einzelnen Code, wenn keine Liste kommt', () => {
    const r = praxisAusUebernahme([zeile({ kostenart_codes: undefined, kostenart_code: 'muellbeseitigung' })], null, null, 'a1');
    expect(r.zeilen.map((z) => z.kostenart_code)).toEqual(['muellbeseitigung']);
  });
});

describe('uebernimmAbrechnung bestaetigt die Praxis selbst', () => {
  const quelle = readFileSync(new URL('../lib/server/eigene-abrechnung.ts', import.meta.url), 'utf8');
  it('nur mit Karte, im selben Aufruf, und meldet sie in der Antwort', () => {
    expect(quelle).toContain('const praxis = angesehen\n    ? await bestaetigePraxisDerUebernahme(');
    expect(quelle).toContain('...(praxis !== undefined ? { praxis } : {}),');
  });
});

describe('„nach Garage“ ist bei der eigenen Abrechnung eine Direktzuordnung (#941)', () => {
  const k = (schluesselText: string) => ({
    text: 'Wartung Tiefgaragentor', gesamtCent: 61_880, schluesselText, grundanteilHundertstel: null,
    bezugsgroesseGesamtText: '5,0000', bezugsgroesseEinheitText: '1,0000', betragEinheitCent: 12_376,
  });

  // Bis zum 2026-10-28 stand die Zeile leer, mit der Kennung aus ADR 0400.
  // Lasse am 2026-10-27: eine Direktzuordnung mit den Anteilen laut den
  // Einzelblaettern, kein neuer Schluessel (ADR 0357, Punkt 2).
  it('steht im Vorschlag als Direktzuordnung, ohne Kennung', () => {
    for (const text of ['Garage', 'Verteilt nach Garage', 'Tiefgarage']) {
      const v = deute(k(text));
      expect(v.schluessel, text).toBe('direktzuordnung');
      expect(v.schluessel_mehrdeutig, text).toEqual([]);
      expect(v.schluessel_kennung, text).toBeUndefined();
      expect(v.schluessel_warum, text).toBeNull();
    }
  });

  it('traegt ohne einen solchen Schluessel keine Kennung', () => {
    expect(deute(k('Wohneinheit')).schluessel).toBe('einheiten');
    expect(deute(k('Wohneinheit')).schluessel_kennung).toBeUndefined();
  });
});
