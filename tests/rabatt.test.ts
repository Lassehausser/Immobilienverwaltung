// Ein Rabatt auf einer Rechnung ist eine eigene Kostenzeile mit Minus
// (ADR 0402, Issue #1092).
//
// Nachgebaut ist die Rechnung des Messdienstes ueber die Wartung der
// Rauchwarnmelder aus dem Testlauf vom 2026-10-12, ohne Absender und Nummer:
// 5 x 4,20 = 21,00, darauf 5 % Rabatt, MwSt 19 % = 3,79, Summe 23,74. Der
// Betrag nach Rabatt (19,95) stand nicht im Text der Erkennung, und den
// Betrag des Rabatts (1,05) druckt das Blatt nicht. Rein, ohne Datenbank.

import { describe, expect, it } from 'vitest';
import { pruefe, type RohBeleg, type RohPosition } from '@/lib/beleg/pruefung';
import { engAmBlatt } from '@/lib/beleg/am-blatt';
import { nachlassDerZeilen, nettoAufRechnungsbetrag, vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { unklaresDerRechnung } from '@/lib/lesezustand';

const KOPF: Belegkopf = {
  objekt_id: 'b0000000-0000-4000-8000-000000000001',
  lieferant: 'Messdienst', rechnungsnummer: 'R-1', rechnungsdatum: '2025-10-01',
  zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
};

const TEXT = [
  'Rechnung', 'Wartung Rauchwarnmelder 5 x 4,20 21,00', '5 % Rabatt', 'MwSt 19 % 3,79', 'Summe 23,74',
].join('\n');

function zeile(teil: Partial<RohPosition>): RohPosition {
  return {
    bezeichnung: 'Wartung Rauchwarnmelder', betrag: '21,00', leistungszeitraum_von: '2025-09-01', leistungszeitraum_bis: '2025-09-01',
    fundstelle: 'Wartung Rauchwarnmelder 5 x 4,20 21,00', ist_nachlass: false, nachlass_satz: null, ...teil,
  };
}

function rechnung(positionen: RohPosition[], teil: Partial<RohBeleg> = {}): RohBeleg {
  return {
    dokumentart: 'rechnung', lieferant: 'Messdienst', rechnungsnummer: 'R-1', rechnungsdatum: '2025-10-01',
    bruttobetrag: '23,74', nettobetrag: null, ust_satz: null, anmerkung: null, positionen,
    steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: null, steuerbetrag: '3,79' }],
    ...teil,
  };
}

const RABATT = zeile({ bezeichnung: '5 % Rabatt', betrag: null, fundstelle: '5 % Rabatt', ist_nachlass: true, nachlass_satz: '5',
  leistungszeitraum_von: null, leistungszeitraum_bis: null });

describe('Der Fall aus #1092', () => {
  const g = pruefe(engAmBlatt(rechnung([zeile({}), RABATT]), [TEXT]));

  it('rechnet den Rabatt aus dem Satz, abgeschnitten, als Minuszeile', () => {
    expect(g.positionen.map((p) => p.betragCent)).toEqual([2_100, -105]);
    expect(g.positionen[1].nachlass).toEqual({ auf: [0], satzHundertstel: 500, gerechnet: true });
  });

  it('geht mit der gedruckten Steuer auf: 21,00 - 1,05 + 3,79 = 23,74', () => {
    expect(g.positionsbasis).toBe('netto');
    expect(g.befunde.filter((b) => b.gewicht === 'schwer')).toEqual([]);
    expect(g.befunde.map((b) => b.art)).not.toContain('rechnung_steueraufteilung');
  });

  it('sagt mit einem leichten Befund, dass der Rabatt gerechnet ist', () => {
    const b = g.befunde.filter((x) => x.art === 'rechnung_nachlass_gerechnet');
    expect(b.map((x) => [x.feld, x.gewicht])).toEqual([['position.2.betrag', 'leicht']]);
  });

  const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 2_374 })!;

  it('gibt dem Rabatt die Kostenart und den Zeitraum der Leistung', () => {
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual(['rauchwarnmelder_wartung', 'rauchwarnmelder_wartung']);
    expect(v.entwurf.positionen[1].leistungszeitraum_von).toBe('2025-09-01');
    expect(v.zeilen[1].warum).toBeNull();
    expect(v.zeilen[1].nachlass).toEqual({ gerechnet: true });
  });

  it('bringt beide Zeilen auf den Rechnungsbetrag, ohne Rest', () => {
    const betraege = v.entwurf.positionen.map((p) => p.betrag_cent as number);
    expect(betraege[1]).toBeLessThan(0);
    expect(betraege.reduce((a, b) => a + b, 0)).toBe(2_374);
  });

  it('ist bis auf den gerechneten Rabatt klar gelesen', () => {
    const stelle = { seite: 1, kasten: { x: 0, y: 0, breite: 1, hoehe: 1 }, sicherheit: 0.99 };
    const fundstellen = Object.fromEntries(
      ['lieferant', 'rechnungsdatum', 'bruttobetrag', 'position.1.betrag', 'position.1.zeitraum', 'position.2.betrag', 'position.2.zeitraum']
        .map((k) => [k, stelle]),
    ) as unknown as Parameters<typeof unklaresDerRechnung>[1];
    expect(unklaresDerRechnung(v, fundstellen)).toEqual(['position.2.betrag']);
  });
});

describe('Rabatt und Nachlass in anderen Formen', () => {
  it('nimmt einen gedruckten Rabatt, wie er dasteht, und gibt ihm ein Minus, wo es fehlt', () => {
    const g = pruefe(rechnung([zeile({}), { ...RABATT, betrag: '1,05', fundstelle: '5 % Rabatt 1,05' }]));
    expect(g.positionen.map((p) => p.betragCent)).toEqual([2_100, -105]);
    expect(g.positionen[1].nachlass?.gerechnet).toBe(false);
    expect(g.befunde.map((b) => b.art)).not.toContain('rechnung_nachlass_gerechnet');
  });

  // ADR 0363, Punkt 8: was nicht auf dem Blatt steht, gilt nicht als gelesen.
  it('verwirft einen Rabattbetrag, den das Modell gerechnet hat, und rechnet ihn selbst', () => {
    const g = pruefe(engAmBlatt(rechnung([zeile({}), { ...RABATT, betrag: '-1,00' }]), [TEXT]));
    expect(g.positionen[1].betragCent).toBe(-105);
    expect(g.positionen[1].nachlass?.gerechnet).toBe(true);
  });

  it('schneidet ab: 3 % auf 33,33 sind 0,99 und nicht 1,00', () => {
    const g = pruefe(rechnung([zeile({ betrag: '33,33' }), { ...RABATT, nachlass_satz: '3' }], { bruttobetrag: '32,34', steueraufteilung: [] }));
    expect(g.positionen[1].betragCent).toBe(-99);
  });

  it('laesst die Summe um einen Cent je gerechnetem Rabatt offen, nicht mehr', () => {
    // 3 % auf 33,33 sind 0,9999: das Blatt rundet auf 1,00, der Kern schneidet ab.
    const gerundet = pruefe(rechnung([zeile({ betrag: '33,33' }), { ...RABATT, nachlass_satz: '3' }], { bruttobetrag: '32,33', steueraufteilung: [] }));
    expect(gerundet.befunde.map((b) => b.art)).not.toContain('rechnung_zeilensumme');
    // Der gerechnete Rabatt traegt den Cent, damit die Zeilen genau aufgehen.
    expect(gerundet.positionen.map((p) => p.betragCent)).toEqual([3_333, -100]);
    expect(gerundet.befunde.find((b) => b.art === 'rechnung_nachlass_gerechnet')?.text).toContain('-1,00 Euro');
    const daneben = pruefe(rechnung([zeile({ betrag: '33,33' }), { ...RABATT, nachlass_satz: '3' }], { bruttobetrag: '32,30', steueraufteilung: [] }));
    expect(daneben.befunde.map((b) => b.art)).toContain('rechnung_zeilensumme');
  });

  // Bis zum 2026-10-18 belegte ein Rabatt auf Zeilen verschiedener Kostenarten
  // und ein Prozentsatz auf die Summe keine Kostenart vor. Neue Entscheidung
  // (Lasse, Frage 50, ADR 0402): der Rabatt wird anteilig auf die Kosten der
  // Rechnung verteilt; die beiden Faelle sind danach umgeschrieben.
  it('verteilt einen gedruckten Rabatt auf Zeilen verschiedener Kostenarten anteilig', () => {
    const g = pruefe(rechnung([
      zeile({}), zeile({ bezeichnung: 'Grundsteuer', betrag: '10,00', fundstelle: 'Grundsteuer 10,00' }),
      { ...RABATT, betrag: '-1,55', fundstelle: '5 % Rabatt -1,55' },
    ], { bruttobetrag: '29,45', steueraufteilung: [] }));
    const n = nachlassDerZeilen(g.positionen);
    expect(n[2]?.teile?.map((t) => [t.kostenart_code, t.gewicht])).toEqual([['rauchwarnmelder_wartung', 2_100], ['grundsteuer', 1_000]]);
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 2_945 })!;
    // 1,55 im Verhaeltnis 21 zu 10, ohne Rest: 1,05 und 0,50.
    expect(v.entwurf.positionen.map((p) => [p.kostenart_code, p.betrag_cent])).toEqual([
      ['rauchwarnmelder_wartung', 2_100], ['grundsteuer', 1_000], ['rauchwarnmelder_wartung', -105], ['grundsteuer', -50],
    ]);
    expect(v.zeilen[2].nachlass).toEqual({ gerechnet: false });
    expect(v.zeilen[3].nachlass).toEqual({ gerechnet: false, aus_zeile: 3 });
    expect(v.zeilen.map((z) => z.warum)).toEqual([null, null, null, null]);
  });

  it('gibt einem Prozentsatz auf die Summe derselben Kostenart diese Kostenart', () => {
    const g = pruefe(rechnung([
      zeile({}), zeile({ betrag: '10,00', fundstelle: 'Wartung Rauchwarnmelder 10,00' }), RABATT,
    ], { bruttobetrag: '29,45', steueraufteilung: [] }));
    expect(g.positionen[2].betragCent).toBe(-155);
    expect(nachlassDerZeilen(g.positionen)[2]?.kostenart_code).toBe('rauchwarnmelder_wartung');
    expect(nachlassDerZeilen(g.positionen)[2]?.teile).toBeUndefined();
  });

  it('verteilt 5 % auf Wartung 21,00 und Geraetemiete 9,00: -1,05 und -0,45 (Frage 50)', () => {
    const g = pruefe(rechnung([
      zeile({}),
      zeile({ bezeichnung: 'Gerätemiete Rauchwarnmelder', betrag: '9,00', fundstelle: 'Gerätemiete Rauchwarnmelder 9,00' }),
      RABATT,
    ], { bruttobetrag: '28,50', steueraufteilung: [] }));
    expect(g.positionen[2].betragCent).toBe(-150);
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 2_850 })!;
    expect(v.entwurf.positionen.map((p) => [p.kostenart_code, p.betrag_cent])).toEqual([
      ['rauchwarnmelder_wartung', 2_100], ['rauchwarnmelder_miete', 900], ['rauchwarnmelder_wartung', -105], ['rauchwarnmelder_miete', -45],
    ]);
    expect(v.entwurf.positionen.reduce((n, p) => n + (p.betrag_cent as number), 0)).toBe(2_850);
    // Nur ein Prozentsatz stand da: beide Teile tragen "pruefen".
    expect(v.zeilen[2].nachlass).toEqual({ gerechnet: true });
    expect(v.zeilen[3].nachlass).toEqual({ gerechnet: true, aus_zeile: 3 });
    const stelle = { seite: 1, kasten: { x: 0, y: 0, breite: 1, hoehe: 1 }, sicherheit: 0.99 };
    const fundstellen = Object.fromEntries(
      ['lieferant', 'rechnungsdatum', 'bruttobetrag', 'position.1.betrag', 'position.1.zeitraum', 'position.2.betrag',
        'position.2.zeitraum', 'position.3.betrag', 'position.3.zeitraum'].map((k) => [k, stelle]),
    ) as unknown as Parameters<typeof unklaresDerRechnung>[1];
    const unklar = unklaresDerRechnung(v, fundstellen);
    expect(unklar).toContain('position.3.betrag');
    expect(unklar).toContain('position.4.betrag');
    expect(unklar).not.toContain('position.4.zeitraum');
  });

  it('schreibt den Satz mit Komma', () => {
    const g = pruefe(rechnung([zeile({ betrag: '40,00' }), { ...RABATT, nachlass_satz: '2,5' }], { bruttobetrag: '39,00', steueraufteilung: [] }));
    expect(g.befunde.find((b) => b.art === 'rechnung_nachlass_gerechnet')?.text).toContain('2,5 %');
  });

  it('rechnet ohne Satz und ohne Betrag nichts und meldet die Zeile ohne Betrag', () => {
    const g = pruefe(rechnung([zeile({}), { ...RABATT, nachlass_satz: null }]));
    expect(g.positionen[1].betragCent).toBeNull();
    expect(g.befunde.map((b) => b.art)).toContain('rechnung_zeile_betrag_unlesbar');
  });

  it('laesst eine Rechnung ohne Rabatt, wie sie war', () => {
    const g = pruefe(rechnung([zeile({})], { bruttobetrag: '24,99', steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: null, steuerbetrag: '3,99' }] }));
    expect(g.positionen[0].nachlass).toBeUndefined();
    expect(g.positionsbasis).toBe('netto');
  });
});

describe('Netto-Zeilen mit einer Minuszeile auf den Rechnungsbetrag', () => {
  it('verteilt ohne Rest und haelt das Minus', () => {
    const nachlass = { auf: [0], satzHundertstel: 500, gerechnet: true };
    const g = { positionsbasis: 'netto', bruttobetragCent: 2_374, positionen: [{ betragCent: 2_100 }, { betragCent: -105, nachlass }] };
    const r = nettoAufRechnungsbetrag(g as never, { bruttobetrag_cent: null })!;
    expect(r).toEqual([2_498, -124]);
  });

  it('gibt ohne Summe ueber null nichts', () => {
    const nachlass = { auf: [0], satzHundertstel: null, gerechnet: false };
    const g = { positionsbasis: 'netto', bruttobetragCent: 0, positionen: [{ betragCent: 100 }, { betragCent: -100, nachlass }] };
    expect(nettoAufRechnungsbetrag(g as never, { bruttobetrag_cent: null })).toBeNull();
  });

  it('bringt eine andere Minuszeile wie bisher nicht (ADR 0358)', () => {
    const g = { positionsbasis: 'netto', bruttobetragCent: 2_374, positionen: [{ betragCent: 2_100 }, { betragCent: -105 }] };
    expect(nettoAufRechnungsbetrag(g as never, { bruttobetrag_cent: null })).toBeNull();
  });
});
