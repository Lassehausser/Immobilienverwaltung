// Dieselbe Frage der Abrechnung einmal stellen (ADR 0374, Issue #976). Rein.
//
// Zugesagt wird:
//
// 1. Je Art ein Buendel, beim Schluessel eines je Kostenart, in der
//    Reihenfolge, in der die Art zuerst unter den Hindernissen steht.
// 2. Jeder Fall einmal; die Hindernisse selbst bleiben, wie sie sind.
// 3. Was schon ein Punkt mit Liste ist, wird nicht noch einmal gebuendelt.
// 4. Betrag und Monate kommen vom Aufrufer; ohne sie null und leer.

import { describe, expect, it } from 'vitest';
import { buendeleHindernisse } from '@/lib/hindernisbuendel';
import type { Serverhindernis, Zahlungsmonat } from '@/lib/vertrag';

const HINDERNISSE: Serverhindernis[] = [
  { art: 'keine_vorauszahlung', mietverhaeltnis: 'mv-1' },
  { art: 'kein_schluessel', position: 'p-1', beleg: 'b-1', lieferant: 'Stadtwerke', kostenart_code: 'muellbeseitigung' },
  { art: 'zahlungsangabe_fehlt', beleg: 'b-2', lieferant: 'Gasversorger' },
  { art: 'keine_vorauszahlung', mietverhaeltnis: 'mv-2' },
  { art: 'kein_schluessel', position: 'p-2', beleg: 'b-3', lieferant: null, kostenart_code: 'hauswart' },
  { art: 'kein_schluessel', position: 'p-3', beleg: 'b-1', lieferant: 'Stadtwerke', kostenart_code: 'muellbeseitigung' },
  { art: 'zahlungsangabe_fehlt', beleg: 'b-4', lieferant: null },
  { art: 'keine_wohnflaeche', einheiten: ['e-1', 'e-2'] },
  { art: 'keine_miteigentumsanteile', einheiten: ['e-1'] },
  { art: 'verbrauch_ohne_mengen', positionen: ['p-9'], einheiten: ['e-2'] },
];

describe('Die Buendel der Abrechnung', () => {
  it('je Art eines, beim Schluessel je Kostenart, in der Reihenfolge des ersten Auftretens', () => {
    expect(buendeleHindernisse(HINDERNISSE)).toEqual([
      { art: 'vorauszahlungen_fehlen', mietverhaeltnisse: ['mv-1', 'mv-2'] },
      {
        art: 'schluessel_je_kostenart', kostenart_code: 'muellbeseitigung', positionen: ['p-1', 'p-3'],
        belege: [{ beleg: 'b-1', lieferant: 'Stadtwerke' }], rueckfrage: false, katalog_vorschlag: null,
      },
      {
        art: 'zahlungsmonate_fehlen',
        belege: [
          { beleg: 'b-2', lieferant: 'Gasversorger', betrag_cent: null },
          { beleg: 'b-4', lieferant: null, betrag_cent: null },
        ],
        monate: [],
      },
      {
        art: 'schluessel_je_kostenart', kostenart_code: 'hauswart', positionen: ['p-2'],
        belege: [{ beleg: 'b-3', lieferant: null }], rueckfrage: true, katalog_vorschlag: null,
      },
    ]);
  });

  it('was schon ein Punkt mit Liste ist, kommt nicht als Buendel', () => {
    const arten = buendeleHindernisse(HINDERNISSE).map((b) => b.art);
    expect(arten).not.toContain('keine_wohnflaeche');
    expect(buendeleHindernisse(HINDERNISSE.slice(7))).toEqual([]);
  });

  it('auch ein einzelner Fall ist ein Buendel', () => {
    expect(buendeleHindernisse([{ art: 'keine_vorauszahlung', mietverhaeltnis: 'mv-1' }]))
      .toEqual([{ art: 'vorauszahlungen_fehlen', mietverhaeltnisse: ['mv-1'] }]);
  });

  it('nennt jeden Fall einmal, auch wenn ein Hindernis doppelt kaeme', () => {
    const doppelt: Serverhindernis[] = [
      { art: 'zahlungsangabe_fehlt', beleg: 'b-2', lieferant: null },
      { art: 'zahlungsangabe_fehlt', beleg: 'b-2', lieferant: null },
      { art: 'kein_schluessel', position: 'p-1', beleg: 'b-1', lieferant: null, kostenart_code: 'grundsteuer' },
      { art: 'kein_schluessel', position: 'p-1', beleg: 'b-1', lieferant: null, kostenart_code: 'grundsteuer' },
      { art: 'keine_vorauszahlung', mietverhaeltnis: 'mv-1' },
      { art: 'keine_vorauszahlung', mietverhaeltnis: 'mv-1' },
    ];
    const b = buendeleHindernisse(doppelt);
    expect(b.map((x) => (x.art === 'zahlungsmonate_fehlen' ? x.belege.length
      : x.art === 'schluessel_je_kostenart' ? x.positionen.length : x.mietverhaeltnisse.length))).toEqual([1, 1, 1]);
  });

  it('traegt Betrag und Monate, die der Aufrufer mitgibt', () => {
    const monate: Zahlungsmonat[] = [{ monat: '2025-12', von: '2025-01-01', bis: '2025-12-31', grenzmonat: false }];
    const [b] = buendeleHindernisse(
      [{ art: 'zahlungsangabe_fehlt', beleg: 'b-2', lieferant: 'Gasversorger' }],
      { betragJeBeleg: new Map([['b-2', 12_345]]), monate },
    );
    expect(b).toEqual({
      art: 'zahlungsmonate_fehlen',
      belege: [{ beleg: 'b-2', lieferant: 'Gasversorger', betrag_cent: 12_345 }],
      monate,
    });
  });

  it('traegt je Kostenart das Angebot des Katalogs, das der Aufrufer mitgibt', () => {
    const b = buendeleHindernisse(HINDERNISSE, {
      angebotJeKostenart: new Map([['muellbeseitigung', 'personen'], ['hauswart', null]]),
    });
    expect(b.flatMap((x) => (x.art === 'schluessel_je_kostenart' ? [[x.kostenart_code, x.katalog_vorschlag]] : [])))
      .toEqual([['muellbeseitigung', 'personen'], ['hauswart', null]]);
  });

  it('laesst die Hindernisse unveraendert', () => {
    const vorher = structuredClone(HINDERNISSE);
    buendeleHindernisse(HINDERNISSE);
    expect(HINDERNISSE).toEqual(vorher);
  });
});
