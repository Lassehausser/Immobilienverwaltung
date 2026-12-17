// lib/wohnflaeche.ts an der Vorlage aus Nicos Lauf vom 2026-10-08 (#938,
// ADR 0342). Die Zahlen sind die gemessenen; Namen gibt es hier keine.

import { describe, expect, it } from 'vitest';
import {
  flaecheZehntel, flaechenabweichung, flaechenabweichungenDesHauses, gleichInDerRechnung, hundertstelAlsText,
  wohnflaecheNachRegel, type WohnungFuerAbgleich,
} from '@/lib/wohnflaeche';
import { flaechenhinweis } from '@/lib/server/wohnung-der-abrechnung';

const VORLAGE = [
  '2. Die Größe der Wohnung beträgt ca. **52,34 m²**. Diese Angabe dient wegen möglicher Messfehler nicht zur Festlegung des Mietgegenstandes.',
  'Die beheizte Fläche beträgt **50,15 m²**.',
].join('\n');

describe('Welche Fläche die Wohnfläche ist', () => {
  it('nimmt die Größe der Wohnung, nie die beheizte Fläche', () => {
    expect(wohnflaecheNachRegel([VORLAGE])).toMatchObject({ art: 'wert', hundertstel: 5_234 });
  });

  it('nimmt eine als Wohnfläche bezeichnete vor der Größe', () => {
    expect(wohnflaecheNachRegel(['Wohnfläche ca. 74,30 m²\nDie Größe der Wohnung beträgt 80 qm'])).toMatchObject({ hundertstel: 7_430 });
  });

  it('nimmt nie eine beheizte Wohnfläche, eine Kellerfläche oder eine Nutzfläche', () => {
    expect(wohnflaecheNachRegel(['beheizte Wohnfläche 50,15 m²\nKellerfläche 12 m²\nNutzfläche 30 m²'])).toEqual({ art: 'keine' });
  });

  // Lasse, 2026-10-16 (#938, #1150): nennt der Vertrag nur eine Fläche und
  // heißt sie beheizt, ist sie die Wohnfläche. Bei mehreren bleibt es dabei.
  it('nimmt eine beheizte Fläche, wenn der Vertrag nur diese eine nennt', () => {
    expect(wohnflaecheNachRegel(['§ 1 Die Wohnung (beheizt) hat ca. 50,15 m².'])).toMatchObject({ art: 'wert', hundertstel: 5_015 });
    expect(wohnflaecheNachRegel(['Die beheizte Fläche beträgt **50,15 m²**.', 'Seite 2: beheizt 50,15 m²'])).toMatchObject({ art: 'wert', hundertstel: 5_015 });
  });

  it('nimmt keine beheizte Fläche, wenn es mehrere gibt oder die Zeile sie anders ausschließt', () => {
    expect(wohnflaecheNachRegel(['Die Größe der Wohnung beträgt ca. 52,34 m², beheizt sind 50,15 m².'])).toEqual({ art: 'keine' });
    expect(wohnflaecheNachRegel(['beheizter Keller 12 m²'])).toEqual({ art: 'keine' });
    expect(wohnflaecheNachRegel(['beheizte Fläche 50,15 m²\n§ 4 ... 30 m²'])).toEqual({ art: 'keine' });
  });

  it('ist unklar bei mehreren Flächen ohne bekannte Bezeichnung', () => {
    expect(wohnflaecheNachRegel(['§ 1 ... 52,34 m² ...\nund 50,15 m²'])).toEqual({ art: 'unklar', flaechen: [5_234, 5_015] });
    expect(wohnflaecheNachRegel(['§ 1 ... 52,34 m² ...'])).toEqual({ art: 'keine' });
  });
});

describe('Der Abgleich mit einer eigenen Abrechnung (ADR 0342, Punkt 3)', () => {
  const abrechnung = (flaeche: number | null, nutzung: [string | null, string | null] = [null, null]) => ({
    beleg_id: 'b1', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    nutzung_von: nutzung[0], nutzung_bis: nutzung[1], flaeche_hundertstel: flaeche,
  });

  it('meldet eine andere Fläche bei ganzjähriger Nutzung', () => {
    expect(flaechenabweichung(5_234, [abrechnung(5_015)])).toMatchObject({ abrechnung_hundertstel: 5_015, beleg_id: 'b1' });
  });

  it('meldet nichts bei gleicher Fläche, bei unterjähriger Nutzung oder ohne Wohnfläche', () => {
    expect(flaechenabweichung(5_234, [abrechnung(5_234)])).toBeNull();
    expect(flaechenabweichung(5_234, [abrechnung(2_617, ['2024-07-01', '2024-12-31'])])).toBeNull();
    expect(flaechenabweichung(null, [abrechnung(5_015)])).toBeNull();
  });

  it('nimmt die jüngste ganzjährige', () => {
    const alt = { ...abrechnung(5_100), zeitraum_von: '2022-01-01', zeitraum_bis: '2022-12-31' };
    expect(flaechenabweichung(5_234, [alt, abrechnung(5_015)])?.abrechnung_hundertstel).toBe(5_015);
  });

  it('schreibt Hundertstel ohne Rechnung', () => {
    expect(hundertstelAlsText(5_271)).toBe('52,71');
    expect(hundertstelAlsText(5)).toBe('0,05');
  });
});

describe('Die behaltene Fläche (ADR 0385, Punkt 3)', () => {
  const abrechnung = (flaeche: number, beleg = 'b1', bis = '2024-12-31') => ({
    beleg_id: beleg, zeitraum_von: `${bis.slice(0, 4)}-01-01`, zeitraum_bis: bis,
    nutzung_von: null, nutzung_bis: null, flaeche_hundertstel: flaeche,
  });
  const behalten = { eingetragen_hundertstel: 7_000, abrechnung_hundertstel: 7_250, beleg_id: 'b1' };

  it('schweigt, solange beide Zahlen dieselben sind wie bei der Antwort', () => {
    expect(flaechenabweichung(7_000, [abrechnung(7_250)], behalten)).toBeNull();
    // Ohne Antwort meldet sie.
    expect(flaechenabweichung(7_000, [abrechnung(7_250)])).toMatchObject({ abrechnung_hundertstel: 7_250 });
  });

  it('meldet wieder, wenn sich die eingetragene Fläche ändert', () => {
    expect(flaechenabweichung(7_100, [abrechnung(7_250)], behalten)).toMatchObject({ abrechnung_hundertstel: 7_250 });
  });

  it('meldet wieder, wenn eine neuere Abrechnung eine andere Fläche nennt', () => {
    const neuer = abrechnung(7_300, 'b2', '2025-12-31');
    expect(flaechenabweichung(7_000, [abrechnung(7_250), neuer], behalten)).toMatchObject({ abrechnung_hundertstel: 7_300, beleg_id: 'b2' });
  });

  it('schweigt bei einer neueren Abrechnung mit derselben Fläche, und bei einer berichtigten nicht', () => {
    // Keine der beiden Zahlen ändert sich.
    expect(flaechenabweichung(7_000, [abrechnung(7_250), abrechnung(7_250, 'b2', '2025-12-31')], behalten)).toBeNull();
    // Dieselbe Abrechnung, auf der Karte berichtigt: eine andere Zahl.
    expect(flaechenabweichung(7_000, [abrechnung(7_200)], behalten)).toMatchObject({ abrechnung_hundertstel: 7_200 });
  });
});

describe('Die Abweichungen eines Hauses als ein Hinweis (ADR 0385, ADR 0374)', () => {
  const wohnung = (id: string, flaeche: number | null, teil: Partial<WohnungFuerAbgleich> = {}): WohnungFuerAbgleich => ({
    id, bezeichnung: id.toUpperCase(), flaeche_hundertstel: flaeche, herkunft: 'vertrag', aus_beleg_id: null, behalten: null, ...teil,
  });
  const abrechnung = (einheit: string | null, flaeche: number, beleg: string) => ({
    beleg_id: beleg, einheit_id: einheit, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    nutzung_von: null, nutzung_bis: null, flaeche_hundertstel: flaeche,
  });

  it('nennt je abweichende Wohnung beide Zahlen mit Herkunft, in der Reihenfolge der Wohnungen', () => {
    const liste = flaechenabweichungenDesHauses(
      [
        wohnung('eg', 7_000),
        wohnung('og', 6_150, { herkunft: 'abrechnung', aus_beleg_id: 'b-alt' }),
        wohnung('dg', 5_000, { behalten: { eingetragen_hundertstel: 5_000, abrechnung_hundertstel: 5_100, beleg_id: 'b-dg' } }),
        wohnung('ug', 4_000),
      ],
      [abrechnung('og', 6_200, 'b-og'), abrechnung('eg', 7_250, 'b-eg'), abrechnung('dg', 5_100, 'b-dg'),
        abrechnung('ug', 4_000, 'b-ug'), abrechnung(null, 9_999, 'b-ohne')],
    );
    expect(liste).toEqual([
      {
        einheit_id: 'eg', bezeichnung: 'EG', eingetragen_hundertstel: 7_000, wohnflaeche_herkunft: 'vertrag', wohnflaeche_aus_beleg_id: null,
        abrechnung_hundertstel: 7_250, beleg_id: 'b-eg', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
      },
      {
        einheit_id: 'og', bezeichnung: 'OG', eingetragen_hundertstel: 6_150, wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: 'b-alt',
        abrechnung_hundertstel: 6_200, beleg_id: 'b-og', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
      },
    ]);
  });

  it('ist ein Hinweis mit Kennung und Liste, keine Sperre', () => {
    const liste = flaechenabweichungenDesHauses([wohnung('eg', 7_000), wohnung('og', 6_000)],
      [abrechnung('eg', 7_250, 'b-eg'), abrechnung('og', 6_100, 'b-og')]);
    const h = flaechenhinweis(liste);
    expect(h).toMatchObject({
      art: 'wohnflaeche_weicht_ab', kennung: 'wohnflaeche_weicht_ab', werte: { anzahl: 2 }, beleg_id: null,
    });
    expect(h.art === 'wohnflaeche_weicht_ab' && h.einheiten.map((e) => e.einheit_id)).toEqual(['eg', 'og']);
    expect(h.meldung).toBe('Bei 2 Einheiten nennt Ihre letzte Abrechnung eine andere Wohnfläche als eingetragen. Welche gilt?');
    expect(flaechenhinweis(liste.slice(0, 1)).meldung).toMatch(/^Bei einer Einheit /);
  });
});

describe('Verglichen in der Genauigkeit der Rechnung (ADR 0385, Folgen vom 2026-10-16)', () => {
  const abrechnung = (flaeche: number) => ({
    beleg_id: 'b1', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', nutzung_von: null, nutzung_bis: null, flaeche_hundertstel: flaeche,
  });

  it('rundet wie der Kern: Zehntel aus der Spalte, als Zahl oder Text', () => {
    expect(flaecheZehntel('70.5')).toBe(705);
    expect(flaecheZehntel(72.54)).toBe(725);
    expect(flaecheZehntel(null)).toBe(0);
    expect(flaecheZehntel('keine')).toBe(0);
  });

  it('meldet nichts, was in Zehnteln verschwindet, und meldet, was dort bleibt', () => {
    expect(gleichInDerRechnung(7_250, 7_254)).toBe(true);
    expect(flaechenabweichung(7_250, [abrechnung(7_254)])).toBeNull();
    expect(flaechenabweichung(7_250, [abrechnung(7_256)])).toMatchObject({ abrechnung_hundertstel: 7_256 });
  });

  it('vergleicht eine gemerkte Antwort weiter genau', () => {
    const behalten = { eingetragen_hundertstel: 7_000, abrechnung_hundertstel: 7_250, beleg_id: 'b1' };
    // Die Abrechnung nennt jetzt 72,54: in Zehnteln dieselbe, aber nicht die gemerkte Zahl.
    expect(flaechenabweichung(7_000, [abrechnung(7_254)], behalten)).toMatchObject({ abrechnung_hundertstel: 7_254 });
  });
});
