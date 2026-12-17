// Einmal fragen, dann merken (ADR 0517, Issue #1745). Rein, ohne Datenbank:
// die bestaetigten Rechnungen stehen hier so, wie der Server sie liest.

import { describe, expect, it } from 'vitest';
import { pruefe, type RohBeleg } from '@/lib/beleg/pruefung';
import { vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { gemerkteWahl, nummernAus, wortlautform, derselbeLieferant, type Gemerktes, type GemerkteRechnung } from '@/lib/gemerkte-kostenart';
import { satzZu } from '@/lib/meldungen';

const HAUS = 'b0000000-0000-4000-8000-000000000001';
const ANDERES = 'b0000000-0000-4000-8000-000000000002';

const KOPF: Belegkopf = {
  objekt_id: HAUS, lieferant: 'Stadtwerke', rechnungsnummer: 'J-2', rechnungsdatum: '2027-03-01',
  zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
};

function rechnung(bezeichnung: string): RohBeleg {
  return {
    dokumentart: 'rechnung', lieferant: 'Stadtwerke', rechnungsnummer: 'J-2', rechnungsdatum: '2027-03-01',
    bruttobetrag: '341,20', nettobetrag: null, ust_satz: null, anmerkung: null,
    positionen: [{ bezeichnung, betrag: '341,20', leistungszeitraum_von: '2026-02-21', leistungszeitraum_bis: '2027-02-20', fundstelle: null }],
  };
}

function vorjahr(teil: Partial<GemerkteRechnung> = {}): GemerkteRechnung {
  return {
    beleg_id: 'c0000000-0000-4000-8000-000000000001', rechnungsdatum: '2026-03-01', objekt_id: HAUS,
    kostenart_code: 'allgemeinstrom', nummern: ['4711008'], wortlaute: [wortlautform('Ihr Stromverbrauch (499 kWh) in Euro')],
    ...teil,
  };
}

describe('Nummern und Wortlaut', () => {
  it('liest Kunden-, Vertrags-, Zählernummer und Kassenzeichen nur mit Beschriftung', () => {
    expect(nummernAus('Kundennummer: 4711 008\nVertragskonto 2000-33\nZählernummer 1ESY99\nKassenzeichen 5.123.456', 'Rechnung 9999')
      .sort()).toEqual(['1esy99', '200033', '4711', '5123456'].sort());
    expect(nummernAus('Kunden-Nr.: 4711008')).toEqual(['4711008']);
    expect(nummernAus('Bitte die Kundennummer angeben')).toEqual([]);
  });

  it('vergleicht den Wortlaut ohne die Zahlen, die jedes Jahr anders sind', () => {
    expect(wortlautform('Ihr Stromverbrauch (512 kWh) in Euro')).toBe(wortlautform('Ihr Stromverbrauch (499 kWh) in Euro'));
  });

  it('erkennt denselben Lieferanten in Suchform', () => {
    expect(derselbeLieferant('Stadtwerke', 'STADTWERKE')).toBe(true);
    expect(derselbeLieferant('Stadtwerke', null)).toBe(false);
  });
});

describe('Welche Rechnung gilt', () => {
  const zeile = 'Ihr Stromverbrauch (512 kWh) in Euro';

  it('gleiche Nummer und gleicher Wortlaut: klar', () => {
    expect(gemerkteWahl(zeile, { nummern: ['4711008'], objekt_id: HAUS, rechnungen: [vorjahr()] })?.klar).toBe(true);
  });

  it('gleiche Nummer, anderer Wortlaut: Vorschlag', () => {
    expect(gemerkteWahl('Stromlieferung', { nummern: ['4711008'], objekt_id: HAUS, rechnungen: [vorjahr()] })?.klar).toBe(false);
  });

  it('gleiche Nummer gilt auch in einem anderen Haus', () => {
    expect(gemerkteWahl(zeile, { nummern: ['4711008'], objekt_id: ANDERES, rechnungen: [vorjahr()] })?.klar).toBe(true);
  });

  it('verschiedene Nummern: ein anderer Vertrag, nichts', () => {
    expect(gemerkteWahl(zeile, { nummern: ['999888'], objekt_id: HAUS, rechnungen: [vorjahr()] })).toBeNull();
  });

  it('ohne Nummer: nur im selben Haus, nur bei gleichem Wortlaut, nie klar', () => {
    const ohne = vorjahr({ nummern: [] });
    expect(gemerkteWahl(zeile, { nummern: [], objekt_id: HAUS, rechnungen: [ohne] })?.klar).toBe(false);
    expect(gemerkteWahl(zeile, { nummern: [], objekt_id: ANDERES, rechnungen: [ohne] })).toBeNull();
    expect(gemerkteWahl('Stromlieferung', { nummern: [], objekt_id: HAUS, rechnungen: [ohne] })).toBeNull();
  });

  it('die letzte Wahl gilt: die jüngste Rechnung zuerst', () => {
    const neu = vorjahr({ beleg_id: 'c0000000-0000-4000-8000-000000000002', rechnungsdatum: '2026-09-01', kostenart_code: 'heizung' });
    expect(gemerkteWahl(zeile, { nummern: ['4711008'], objekt_id: HAUS, rechnungen: [neu, vorjahr()] })?.rechnung.kostenart_code).toBe('heizung');
  });
});

describe('In der Vorbelegung', () => {
  const g = pruefe(rechnung('Ihr Stromverbrauch (512 kWh) in Euro'));

  it('ohne Gemerktes: Allgemeinstrom mit „prüfen“ (ADR 0516)', () => {
    const v = vorbelegungAus(g, KOPF);
    expect(v?.zeilen[0].warum).toBe(satzZu('kostenart_strom_ohne_art', { bezeichnung: 'Ihr Stromverbrauch (512 kWh) in Euro' }));
    expect(v?.zeilen[0].kostenart_gemerkt).toBeUndefined();
  });

  it('mit gleicher Nummer und gleichem Wortlaut: klar, mit der Rechnung am Feld', () => {
    const gemerkt: Gemerktes = { nummern: ['4711008'], objekt_id: HAUS, rechnungen: [vorjahr()] };
    const v = vorbelegungAus(g, KOPF, null, gemerkt);
    expect(v?.entwurf.positionen[0].kostenart_code).toBe('allgemeinstrom');
    expect(v?.zeilen[0].warum).toBeNull();
    expect(v?.zeilen[0].kostenart_gemerkt).toEqual({
      beleg_id: vorjahr().beleg_id, rechnungsdatum: '2026-03-01', klar: true,
      satz: satzZu('kostenart_wie_rechnung', { datum: '01.03.2026' }),
    });
  });

  it('die gewählte Kostenart gilt vor der Wortliste: der Strom einer Wärmepumpe', () => {
    const gemerkt: Gemerktes = { nummern: [], objekt_id: HAUS, rechnungen: [vorjahr({ nummern: [], kostenart_code: 'heizung' })] };
    const v = vorbelegungAus(g, KOPF, null, gemerkt);
    expect(v?.entwurf.positionen[0].kostenart_code).toBe('heizung');
    expect(v?.zeilen[0].warum).toBe(satzZu('kostenart_wie_rechnung', { datum: '01.03.2026' }));
  });

  it('merkt nie die Umlegbarkeit: nur die Kostenart ändert sich', () => {
    const ohne = vorbelegungAus(g, KOPF);
    const mit = vorbelegungAus(g, KOPF, null, { nummern: ['4711008'], objekt_id: HAUS, rechnungen: [vorjahr()] });
    expect(mit?.entwurf.positionen[0].umlageschluessel).toBe(ohne?.entwurf.positionen[0].umlageschluessel);
    expect(mit?.entwurf.positionen[0].klaerung_antwort ?? null).toBe(ohne?.entwurf.positionen[0].klaerung_antwort ?? null);
  });
});
