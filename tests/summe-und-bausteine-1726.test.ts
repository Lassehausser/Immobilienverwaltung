// Summe vorn, Bausteine hinten (ADR 0516, Issue #1726).
//
// Nachgebaut ist die Strom-Jahresrechnung eines Versorgers aus dem Lauf vom
// 2026-11-15, ohne Absender, Anschrift und Nummern, aus den Zahlen im Issue:
// Seite 1 die Summe (Stromverbrauch 333,60 brutto), Seite 2 die Zahlungen
// (falsch als Rechnungsbetrag gelesen: 348,00 brutto, 292,44 netto), Seite 3
// Grund- und Verbrauchspreis je Zeitraum (netto 280,34, brutto 333,60),
// Seite 4 der neue Abschlag ohne Kostenzeilen. Rein, ohne Datenbank.

import { describe, expect, it } from 'vitest';
import { pruefe, type RohBeleg, type RohPosition } from '@/lib/beleg/pruefung';
import { verschmelzeSeiten, type Seitenlesung } from '@/lib/beleg/seiten';
import { summeUndBausteine } from '@/lib/beleg/summe-und-bausteine';
import { vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { satzZu } from '@/lib/meldungen';

const KOPF: Belegkopf = {
  objekt_id: 'b0000000-0000-4000-8000-000000000001',
  lieferant: 'Stadtwerke', rechnungsnummer: 'J-1', rechnungsdatum: '2026-03-01',
  zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
};

function zeile(bezeichnung: string, betrag: string, von: string | null = null, bis: string | null = null): RohPosition {
  return { bezeichnung, betrag, leistungszeitraum_von: von, leistungszeitraum_bis: bis, fundstelle: `${bezeichnung} ${betrag}` };
}

function seite(teil: Partial<RohBeleg>): Record<string, unknown> {
  return {
    dokumentart: 'rechnung', lieferant: 'Stadtwerke', rechnungsnummer: 'J-1', rechnungsdatum: '2026-03-01',
    bruttobetrag: null, nettobetrag: null, ust_satz: null, anmerkung: null, positionen: [], ...teil,
  };
}

const BAUSTEINE: Array<[string, string]> = [
  ['Grundpreis', '18,53'], ['Verbrauchspreis', '37,13'],
  ['Grundpreis', '41,10'], ['Verbrauchspreis', '66,90'],
  ['Grundpreis', '24,71'], ['Verbrauchspreis', '49,63'],
  ['Grundpreis', '7,99'], ['Verbrauchspreis', '13,83'],
  ['Grundpreis', '7,68'], ['Verbrauchspreis', '12,84'],
];

const SEITEN: Seitenlesung[] = [
  { seite: 1, gelesen: seite({
    bruttobetrag: '333,60',
    positionen: [zeile('Ihr Stromverbrauch (499 kWh) in Euro', '333,60', '2025-02-21', '2026-02-20')],
  }) },
  { seite: 2, gelesen: seite({ bruttobetrag: '348,00', nettobetrag: '292,44' }) },
  { seite: 3, gelesen: seite({
    bruttobetrag: '333,60', nettobetrag: '280,34', ust_satz: '19',
    positionen: BAUSTEINE.map(([b, e]) => zeile(b, e)),
    steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: '280,34', steuerbetrag: '53,26' }],
  }) },
  { seite: 4, gelesen: seite({ dokumentart: 'abschlagsrechnung' }) },
];

describe('Die Strom-Jahresrechnung aus #1726', () => {
  const { roh } = verschmelzeSeiten(SEITEN);
  const g = pruefe(roh as unknown as RohBeleg);
  const v = vorbelegungAus(g, KOPF);

  it('ist eine Position über den Rechnungsbetrag, nicht elf', () => {
    expect(g.positionen).toHaveLength(1);
    expect(g.bruttobetragCent).toBe(33_360);
    expect(v?.entwurf.positionen).toHaveLength(1);
    expect(v?.entwurf.positionen[0].betrag_cent).toBe(33_360);
  });

  it('nimmt den Nettobetrag von der Seite mit den Bausteinen, nicht die Zahlungen', () => {
    expect(g.nettobetragCent).toBe(28_034);
    expect(g.befunde.map((b) => b.art)).not.toContain('rechnung_zeilensumme');
  });

  it('hängt die zehn Bausteine zum Aufklappen an, mit ihrem Anteil am Rechnungsbetrag', () => {
    const e = v?.zeilen[0].einzelzeilen ?? [];
    expect(e.map((z) => z.betrag_cent)).toEqual(BAUSTEINE.map(([, b]) => Math.round(Number(b.replace(',', '.')) * 100)));
    expect(e.reduce((s, z) => s + (z.betrag_brutto_cent ?? 0), 0)).toBe(33_360);
    expect(e.map((z) => z.stelle)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('schlägt Allgemeinstrom vor, mit „prüfen“ und dem Satz dazu', () => {
    expect(v?.entwurf.positionen[0].kostenart_code).toBe('allgemeinstrom');
    expect(v?.zeilen[0].warum).toBe(satzZu('kostenart_strom_ohne_art', { bezeichnung: 'Ihr Stromverbrauch (499 kWh) in Euro' }));
  });
});

describe('Summe und Bausteine: wann nicht', () => {
  it('lässt Seiten ohne das Muster unverändert', () => {
    const ohne = [SEITEN[1], SEITEN[3]];
    expect(summeUndBausteine(ohne)).toEqual(ohne);
  });

  it('legt nichts zusammen, wenn die Folgeseite einen anderen Rechnungsbetrag nennt', () => {
    const anders = [SEITEN[0], { ...SEITEN[2], gelesen: { ...SEITEN[2].gelesen, bruttobetrag: '400,00' } }];
    expect(summeUndBausteine(anders)).toEqual(anders);
  });

  it('lässt bei verschiedenen Kostenarten die Bausteine als Positionen stehen und die Summe weg', () => {
    const wasser: Seitenlesung[] = [
      { seite: 1, gelesen: seite({ bruttobetrag: '214,00', positionen: [zeile('Ihre Wasserrechnung', '214,00')] }) },
      { seite: 2, gelesen: seite({
        bruttobetrag: '214,00', nettobetrag: '214,00',
        positionen: [zeile('Trinkwasser', '120,00'), zeile('Schmutzwasser', '94,00')],
      }) },
    ];
    const { roh } = verschmelzeSeiten(wasser);
    const g = pruefe(roh as unknown as RohBeleg);
    expect(g.positionen.map((p) => p.bezeichnung)).toEqual(['Trinkwasser', 'Schmutzwasser']);
    expect(g.positionen.some((p) => p.bausteine !== undefined)).toBe(false);
  });
});

describe('Gas wie Strom (Lasse, 2026-11-17)', () => {
  it('schlägt bei „Erdgas“ Heizung vor, mit „prüfen“', () => {
    const g = pruefe(seite({ bruttobetrag: '812,40', positionen: [zeile('Erdgas', '812,40')] }) as unknown as RohBeleg);
    const v = vorbelegungAus(g, KOPF);
    expect(v?.entwurf.positionen[0].kostenart_code).toBe('heizung');
    expect(v?.zeilen[0].warum).toBe(satzZu('kostenart_gas_ohne_art', { bezeichnung: 'Erdgas' }));
  });
});
