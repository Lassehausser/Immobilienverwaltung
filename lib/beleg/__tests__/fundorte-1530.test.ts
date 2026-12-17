// Fundstellen, die das Modell schon lieferte und die nie gesucht wurden.
// Issue #1530.
//
// Nach dem Testlauf vom 2026-11-02 (Notiz 9: der Vermieter will sehen, wo ein
// Wert gelesen wurde) zeigte die Durchsicht vier Fundstellen im Schema, die
// keine Feldtabelle nannte: an der eigenen Abrechnung die Miteigentumsanteile,
// das Konto und die Aenderung der Vorauszahlung, an der Rechnung die
// Ueberschrift des Abschnitts. Nachgebaut ohne Personenbezug; die IBAN ist die
// bekannte Beispielnummer.

import { describe, expect, it } from 'vitest';
import { feldsuchen, verankereGelesenes, type Wort } from '../verankerung.ts';
import { findeFundstellen, type Block, type Dokumentseite } from '../bloecke.ts';

function woerter(text: string): Wort[] {
  return [...text.matchAll(/\s*\S+/g)].map((t) => ({ text: t[0], confidence: 0.98, startIndex: t.index }));
}

function block(inhalt: string, i: number): Block {
  return { content: inhalt, type: 'text', topLeftX: 100, topLeftY: 100 + i * 40, bottomRightX: 700, bottomRightY: 130 + i * 40 };
}

function dokument(zeilen: string[]): { seite: { markdown: string; confidenceScores: { wordConfidenceScores: Wort[] } }; dokument: Dokumentseite[] } {
  const text = zeilen.join('\n\n');
  const seite = { markdown: text, confidenceScores: { wordConfidenceScores: woerter(text) } };
  return {
    seite,
    dokument: [{
      nummer: 1, beleg_id: 'blatt', ausrichtung: 1,
      inhalt: { ...seite, dimensions: { width: 1000, height: 2000, dpi: 200 }, blocks: zeilen.map(block) },
    }],
  };
}

describe('Die eigene Abrechnung: Miteigentumsanteile, Konto, Aenderung der Vorauszahlung', () => {
  const ZEILEN = [
    'Betriebskostenabrechnung 2025',
    'Miteigentumsanteile gesamt: 1.000,00',
    'Bitte zahlen Sie auf IBAN DE89 3704 0044 0532 0130 00',
    'Anpassung Ihrer Vorauszahlung ab der Mietzahlung für August 2025',
    'von derzeit 200,00 EUR auf neu 240,00 EUR',
  ];
  const { seite, dokument: blatt } = dokument(ZEILEN);
  const GELESEN = {
    dokumentart: 'eigene_abrechnung',
    miteigentumsanteile_gesamt: '1.000,00',
    miteigentumsanteile_fundstelle: 'Miteigentumsanteile gesamt: 1.000,00',
    zahlungskonto_iban: 'DE89370400440532013000',
    zahlungskonto_fundstelle: 'Bitte zahlen Sie auf IBAN DE89 3704 0044 0532 0130 00',
    vorauszahlungsaenderung: {
      gilt_ab: '2025-08-01',
      gilt_ab_fundstelle: 'ab der Mietzahlung für August 2025',
      vorauszahlung_betriebskosten_alt: '200,00',
      vorauszahlung_betriebskosten_neu: '240,00',
      vorauszahlung_heizkosten_alt: null,
      vorauszahlung_heizkosten_neu: null,
      fundstelle: 'von derzeit 200,00 EUR auf neu 240,00 EUR',
    },
  };

  it('verankert alle vier unter eigenem Schluessel', () => {
    const v = verankereGelesenes('eigene_abrechnung', GELESEN, [seite]);
    expect(v.miteigentumsanteile_gesamt.gefunden).toBe(true);
    expect(v.zahlungskonto.gefunden).toBe(true);
    expect(v.vorauszahlungsaenderung.gefunden).toBe(true);
    expect(v['vorauszahlungsaenderung.gilt_ab'].gefunden).toBe(true);
  });

  it('gibt jedem einen Rahmen, so wie die Oberflaeche ihn unter `fundstellen` bekommt', () => {
    const stellen = findeFundstellen('eigene_abrechnung', GELESEN, blatt);
    expect(stellen.miteigentumsanteile_gesamt?.text).toContain('1.000,00');
    expect(stellen.zahlungskonto?.text).toContain('DE89 3704 0044 0532 0130 00');
    expect(stellen.vorauszahlungsaenderung?.text).toContain('240,00');
    expect(stellen['vorauszahlungsaenderung.gilt_ab']?.text).toContain('August 2025');
  });

  it('das Konto braucht seine Nummer im Ausschnitt oder auf dem Blatt, wie die IBAN des Mieters', () => {
    const fremd = { ...GELESEN, zahlungskonto_iban: 'DE02120300000000202051' };
    expect(verankereGelesenes('eigene_abrechnung', fremd, [seite]).zahlungskonto.gefunden).toBe(false);
    expect(findeFundstellen('eigene_abrechnung', fremd, blatt).zahlungskonto).toBeUndefined();
  });

  it('ohne Aenderung der Vorauszahlung wird darin nichts gesucht', () => {
    const ohne = { ...GELESEN, vorauszahlungsaenderung: null };
    const schluessel = feldsuchen('eigene_abrechnung', ohne).map((f) => f.schluessel);
    expect(schluessel).not.toContain('vorauszahlungsaenderung');
    expect(schluessel).not.toContain('vorauszahlungsaenderung.gilt_ab');
  });

  it('eine aeltere Lesung ohne die Felder bekommt keinen Rahmen dafuer', () => {
    const stellen = findeFundstellen('eigene_abrechnung', { dokumentart: 'eigene_abrechnung' }, blatt);
    expect(Object.keys(stellen)).toEqual([]);
  });
});

describe('Die Rechnung: die Ueberschrift des Abschnitts je Zeile', () => {
  const UEBERSCHRIFT = '1) Betriebskosten (auf Mieter umlegbar nach II. BV)';
  const ZEILEN = [
    'Hausgeldabrechnung 2025',
    UEBERSCHRIFT,
    'Hausmeister 1.200,00',
    'Gartenpflege 300,00',
    '2) Sonstige Kosten',
    'Verwaltung 400,00',
  ];
  const { seite, dokument: blatt } = dokument(ZEILEN);
  const zeile = (bezeichnung: string, betrag: string, abschnitt: string | null) => ({
    bezeichnung, betrag, fundstelle: `${bezeichnung} ${betrag}`, abschnitt, abschnitt_fundstelle: abschnitt,
  });
  const GELESEN = {
    dokumentart: 'rechnung',
    positionen: [
      zeile('Hausmeister', '1.200,00', UEBERSCHRIFT),
      zeile('Gartenpflege', '300,00', UEBERSCHRIFT),
      zeile('Verwaltung', '400,00', '2) Sonstige Kosten'),
    ],
  };

  it('heisst position.<n>.abschnitt, wie der Betrag position.<n>.betrag', () => {
    const v = verankereGelesenes('rechnung', GELESEN, [seite]);
    for (const n of [1, 2, 3]) expect(v[`position.${n}.abschnitt`]?.gefunden, `Zeile ${n}`).toBe(true);
  });

  it('jede Zeile eines Abschnitts zeigt auf dieselbe Ueberschrift', () => {
    const stellen = findeFundstellen('rechnung', GELESEN, blatt);
    expect(stellen['position.1.abschnitt']?.text).toBe(UEBERSCHRIFT);
    expect(stellen['position.2.abschnitt']?.text).toBe(UEBERSCHRIFT);
    expect(stellen['position.3.abschnitt']?.text).toBe('2) Sonstige Kosten');
  });

  it('eine Zeile ohne Abschnitt bekommt keinen Eintrag', () => {
    const ohne = { ...GELESEN, positionen: [zeile('Wasser', '124,00', null)] };
    expect(feldsuchen('rechnung', ohne).map((f) => f.schluessel)).not.toContain('position.1.abschnitt');
  });
});
