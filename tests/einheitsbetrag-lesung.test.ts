// Woher ein Betrag je Einheit einer Messdienstabrechnung kommt, und ob er klar
// gelesen ist. Issue #1177, Punkt 3; ADR 0306, Punkt 1 und 2.
//
// Bis zum 2026-10-16 trug nur eine offene Zeile ihren Ausschnitt; ein
// zugeordneter Betrag hatte weder Fundstelle noch Lesezustand. Geprueft
// werden hier die reinen Teile: die Nummer der Zeile in der Lesung, die
// Quellen in der Vorbelegung, der Lesezustand und das Behalten der Quellen
// beim Speichern. Der Weg ueber die Route steht in tests/belegentwurf.test.ts.

import { describe, expect, it } from 'vitest';
import { nummeriereZeilen, paketzeilenAus, type Paketzeile, type RohMessdienst } from '@/lib/beleg/pruefung';
import { messdienstvorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { mitLesung, zustandDesEinheitsbetrags } from '@/lib/lesezustand';
import { behalteQuellen, formeEntwurf } from '@/lib/belegentwurf';
import type { Fundstelle } from '@/lib/beleg/bloecke';
import type { Belegentwurf } from '@/lib/vertrag';

function stelle(sicherheit: number | null): Fundstelle {
  return { seite: 1, beleg_id: 'md', kasten: { links: 1, oben: 2, breite: 3, hoehe: 4 }, sicherheit, woerter: 3, text: 'Zeile', art: 'table' };
}

const roh = (zeilen: RohMessdienst['einheitsbetraege']) => ({ einheitsbetraege: zeilen });
const rohzeile = (einheit: string, betrag: string | null, fundstelle: string | null = null) => ({
  einheit_bezeichnung: einheit, kostenart_text: 'Heizkosten', betrag, anteil_text: null, fundstelle,
});

describe('Die Nummer der Zeile in der Lesung', () => {
  it('ist die Stelle in der Lesung, nicht in der Liste der brauchbaren Zeilen', () => {
    const zeilen = paketzeilenAus(roh([rohzeile('EG', null), rohzeile('DG', '5,00')]));
    expect(zeilen.map((z) => [z.einheit, z.nummer])).toEqual([['DG', 2]]);
  });

  it('wird fuer abgelegte Zeilen ohne Nummer an der gleichen Zeile der Lesung nachgeholt', () => {
    const lesung = roh([rohzeile('DG', '5,00', 'DG 5,00'), rohzeile('DG', '5,00', 'DG 5,00'), rohzeile('EG', '7,00')]);
    const abgelegt = paketzeilenAus(lesung).map((z) => {
      const ohne = { ...z };
      delete ohne.nummer;
      return ohne;
    });
    expect(nummeriereZeilen(abgelegt, lesung).map((z) => z.nummer)).toEqual([1, 2, 3]);
  });

  it('bleibt weg, wo keine Zeile der Lesung in allem gleicht', () => {
    const abgelegt: Paketzeile[] = [{ einheit: 'DG', kostenart: 'Heizkosten', betragCent: 999, nutzungVon: null, nutzungBis: null, fundstelle: null }];
    expect(nummeriereZeilen(abgelegt, roh([rohzeile('DG', '5,00')]))[0].nummer).toBeUndefined();
  });
});

const LESUNG = 'e0000000-0000-4000-8000-000000000001';
const ANDERE = 'e0000000-0000-4000-8000-000000000002';
const q = (...zeilen: number[]) => ({ lesung: LESUNG, zeilen: zeilen.map((n) => `einheitsbetrag.${n}`) });

describe('Die Quellen in der Vorbelegung', () => {
  const kopf: Belegkopf = {
    objekt_id: 'o', lieferant: null, rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null,
    bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
  };
  const wohnungen = [{ id: 'dg', bezeichnung: 'DG', etage: null }];
  const zeitraum = { von: '2024-01-01', bis: '2024-12-31' };
  const vorbelegt = (zeilen: Paketzeile[], lesung: string | null = LESUNG) =>
    messdienstvorbelegungAus(zeilen, kopf, zeitraum, wohnungen, null, lesung)!.entwurf.positionen[0].betraege_je_einheit[0];

  it('nennt je Betrag seine Lesung, seine Zeile und ihren Ausschnitt', () => {
    expect(vorbelegt(paketzeilenAus(roh([rohzeile('DG', '5,00', 'DG 5,00')])))).toMatchObject({ quellen: q(1), fundstelle: 'DG 5,00' });
  });

  it('nennt bei zusammengezaehlten Zeilen alle, und keinen einzelnen Ausschnitt', () => {
    expect(vorbelegt(paketzeilenAus(roh([rohzeile('DG', '5,00', 'DG 5,00'), rohzeile('DG', '2,00', 'DG 2,00')])))).toMatchObject({
      betrag_cent: 700, quellen: q(1, 2), fundstelle: null,
    });
  });

  it('laesst beides weg, wenn einer Zeile die Nummer fehlt oder keine Lesung genannt ist', () => {
    const ohne: Paketzeile[] = [{ einheit: 'DG', kostenart: 'Heizkosten', betragCent: 500, nutzungVon: null, nutzungBis: null, fundstelle: 'DG 5,00' }];
    expect(vorbelegt(ohne)).not.toHaveProperty('quellen');
    expect(vorbelegt(ohne)).not.toHaveProperty('fundstelle');
    expect(vorbelegt(paketzeilenAus(roh([rohzeile('DG', '5,00')])), null)).not.toHaveProperty('quellen');
  });
});

describe('Der Lesezustand eines Betrags je Einheit', () => {
  const gelesen = new Map([['einheitsbetrag.1', 500], ['einheitsbetrag.2', 200]]);
  const klar = { 'einheitsbetrag.1': stelle(0.99), 'einheitsbetrag.2': stelle(0.95) };

  it('ist klar, wenn jede seiner Zeilen klar gelesen ist', () => {
    expect(zustandDesEinheitsbetrags(700, ['einheitsbetrag.1', 'einheitsbetrag.2'], gelesen, klar)).toBe('klar');
  });

  it('ist es nicht, sobald eine Zeile unter der Schwelle liegt oder keine Fundstelle hat', () => {
    expect(zustandDesEinheitsbetrags(700, ['einheitsbetrag.1', 'einheitsbetrag.2'], gelesen, { ...klar, 'einheitsbetrag.2': stelle(0.4) })).toBe('schwach');
    // Wie bei der Rechnung ist die Fundstelle hier die Verankerung (`zustandAusFundstelle`).
    expect(zustandDesEinheitsbetrags(500, ['einheitsbetrag.1'], gelesen, {})).toBe('ohne_aussage');
  });

  it('gibt es nicht, wenn der Betrag nicht der gelesene ist', () => {
    expect(zustandDesEinheitsbetrags(600, ['einheitsbetrag.1'], gelesen, klar)).toBeNull();
    expect(zustandDesEinheitsbetrags(500, ['einheitsbetrag.9'], gelesen, klar)).toBeNull();
    expect(zustandDesEinheitsbetrags(500, [], gelesen, klar)).toBeNull();
    expect(zustandDesEinheitsbetrags(500, undefined, gelesen, klar)).toBeNull();
    expect(zustandDesEinheitsbetrags(null, ['einheitsbetrag.1'], gelesen, klar)).toBeNull();
  });

  it('wird an jeden Betrag mit Quellen dieser Lesung gesetzt und faellt sonst weg', () => {
    const zeilen = [
      { nummer: 1, betragCent: 500, fundstelle: 'DG 5,00' },
      { nummer: 2, betragCent: 200, fundstelle: 'DG 2,00' },
    ];
    const [p] = mitLesung([{
      betraege_je_einheit: [
        { einheit_id: 'a', betrag_cent: 500, quellen: q(1) },
        { einheit_id: 'b', betrag_cent: 999, quellen: q(2), lesezustand: 'klar' as const },
        { einheit_id: 'c', betrag_cent: 1, lesezustand: 'klar' as const },
        // Gebunden an eine fruehere Lesung: dieselbe Nummer ist dort eine fremde Zeile.
        { einheit_id: 'd', betrag_cent: 500, quellen: { lesung: ANDERE, zeilen: ['einheitsbetrag.1'] }, fundstelle: 'alt', lesezustand: 'klar' as const },
      ],
    }], LESUNG, zeilen, klar);
    expect(p.betraege_je_einheit).toEqual([
      { einheit_id: 'a', betrag_cent: 500, quellen: q(1), fundstelle: 'DG 5,00', lesezustand: 'klar' },
      { einheit_id: 'b', betrag_cent: 999, quellen: q(2), fundstelle: 'DG 2,00' },
      { einheit_id: 'c', betrag_cent: 1 },
      { einheit_id: 'd', betrag_cent: 500, quellen: { lesung: ANDERE, zeilen: ['einheitsbetrag.1'] } },
    ]);
  });
});

describe('Die Quellen beim Speichern', () => {
  type Position = Belegentwurf['positionen'][number];
  const position = (betraege: Position['betraege_je_einheit'], teil: Partial<Position> = {}): Position => ({
    kostenart_code: 'heizung', betrag_cent: 700, leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31',
    umlageschluessel: 'externe_abrechnung', einheit_id: null, betraege_je_einheit: betraege, klaerung_antwort: null, ...teil,
  });
  const entwurf = (...positionen: Position[]): Belegentwurf => ({
    objekt_id: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null,
    bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null, positionen,
  });
  const alt = entwurf(
    position([
      { einheit_id: 'a', betrag_cent: 500, quellen: q(1) },
      { einheit_id: 'b', betrag_cent: 200, nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30', quellen: q(2) },
    ]),
    position([{ einheit_id: 'a', betrag_cent: 90, quellen: q(3) }], { kostenart_code: 'warmwasser' }),
  );
  const quellen = (e: Belegentwurf) => e.positionen.map((p) => p.betraege_je_einheit.map((b) => b.quellen));

  it('bleiben an derselben Stelle, wenn die Seite sie nicht mitschickt', () => {
    const neu = behalteQuellen(entwurf(
      position([{ einheit_id: 'a', betrag_cent: 450 }, { einheit_id: 'b', betrag_cent: 200, nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30' }]),
      position([{ einheit_id: 'a', betrag_cent: 90 }], { kostenart_code: 'warmwasser' }),
    ), alt);
    expect(quellen(neu)).toEqual([[q(1), q(2)], [q(3)]]);
  });

  it('folgen der Kostenart, wenn die Positionen die Stelle getauscht haben', () => {
    const neu = behalteQuellen(entwurf(
      position([{ einheit_id: 'a', betrag_cent: 90 }], { kostenart_code: 'warmwasser' }),
      position([{ einheit_id: 'a', betrag_cent: 500 }]),
    ), alt);
    expect(quellen(neu)).toEqual([[q(3)], [q(1)]]);
  });

  it('bleiben nicht bei anderer Kostenart, anderem Leistungszeitraum, anderer Einheit oder anderem Nutzungszeitraum', () => {
    expect(quellen(behalteQuellen(entwurf(position([{ einheit_id: 'a', betrag_cent: 500 }], { kostenart_code: 'kaltwasser' })), alt)))
      .toEqual([[undefined]]);
    expect(quellen(behalteQuellen(entwurf(position([{ einheit_id: 'a', betrag_cent: 500 }], { leistungszeitraum_von: '2023-01-01' })), alt)))
      .toEqual([[undefined]]);
    expect(quellen(behalteQuellen(entwurf(position([
      { einheit_id: 'c', betrag_cent: 500 },
      { einheit_id: 'b', betrag_cent: 200 },
      { einheit_id: 'a', betrag_cent: 500, quellen: { lesung: LESUNG, zeilen: [] } },
    ])), alt))).toEqual([[undefined, undefined, { lesung: LESUNG, zeilen: [] }]]);
  });

  it('aendern nichts ohne gespeicherten Entwurf', () => {
    const neu = entwurf(position([{ einheit_id: 'a', betrag_cent: 500 }]));
    expect(behalteQuellen(neu, null)).toBe(neu);
  });
});

describe('Die Form der Quellen im Entwurf', () => {
  const mit = (quellen: unknown) => formeEntwurf({
    positionen: [{ betraege_je_einheit: [{ einheit_id: 'c0000000-0000-4000-8000-000000000001', betrag_cent: 1, quellen }] }],
  });

  it('nimmt Lesung und Zeilen an', () => {
    const e = mit(q(1, 2));
    expect(e.ok && e.entwurf.positionen[0].betraege_je_einheit[0].quellen).toEqual(q(1, 2));
  });

  it('weist doppelte Zeilen, fremde Schluessel, fehlende Lesung und die alte Liste ab', () => {
    expect(mit(q(2, 2)).ok).toBe(false);
    const doppelt = mit(q(2, 2));
    expect(!doppelt.ok && doppelt.maengel.join(' ')).toContain('zweimal');
    expect(mit({ lesung: LESUNG, zeilen: ['position.1.betrag'] }).ok).toBe(false);
    expect(mit({ zeilen: ['einheitsbetrag.1'] }).ok).toBe(false);
    expect(mit({ lesung: 'keine-kennung', zeilen: ['einheitsbetrag.1'] }).ok).toBe(false);
    expect(mit(['einheitsbetrag.1']).ok).toBe(false);
  });
});
