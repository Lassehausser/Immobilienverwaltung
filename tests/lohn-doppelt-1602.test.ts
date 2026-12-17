// Fehler aus der Nachpruefung von #1602 und #1639 am 2026-11-14 und die
// Durchsicht dazu (#1710, #1714), ohne
// Personenbezug nachgebaut:
//
// 1. Am Durchlauferhitzer stand an der Monteurzeile der Stundensatz 70,70 als
//    Lohnkosten, auf dem Blatt aber „Lohnanteil 131,55 € zuzueglich 19 %“,
//    gelesen als Summe 156,54. Die Zeile widerspricht der Summe; es gilt die
//    Summe. Ein Rundungscent je Zeile ist kein Widerspruch (#1710); eine Zeile
//    ohne Lohnkosten bekommt aus der Summe nichts (#1714).
// 2. Ein Abfallbescheid trug seine Gebuehren zweimal: aus der Uebersicht und
//    aus der Aufschluesselung. Jeder Block geht fuer sich auf den
//    Rechnungsbetrag auf; der Block ohne Zeitraum faellt als `doppelt`.
// 3. Eine Wasserrechnung (#1639) mit Wasser zu 7 % und Abwasser ohne Steuer:
//    die Umrechnung auf brutto gibt jeder Zeile die Steuer ihres Satzes.

import { describe, expect, it } from 'vitest';
import { lohnkostenJePosition } from '@/lib/lohnkosten';
import { wegfallendeZeilen, type Zeilenangabe } from '@/lib/beleg/zeilen';
import { pruefe, type RohBeleg } from '@/lib/beleg/pruefung';
import { vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';

const p = (kostenart_code: string | null, betrag_cent: number | null) => ({ kostenart_code, betrag_cent });

describe('Lohnkosten: Zeile gegen Summe (#1602)', () => {
  it('nimmt die Summe, wenn die Zeilen ihr widersprechen und sie sich zuordnen laesst', () => {
    expect(lohnkostenJePosition([7070], 15_654, [p('heizung_wartung', 18_332)])).toEqual([15_654]);
  });

  it('behaelt die Zeilen, wenn sie die Summe ergeben', () => {
    expect(lohnkostenJePosition([8104, 1179], 9283, [p('instandhaltung', 12_066), p('instandhaltung', 9068)]))
      .toEqual([8104, 1179]);
  });

  it('behaelt die Zeilen, wenn sich die Summe nicht zuordnen laesst', () => {
    expect(lohnkostenJePosition([7140, undefined], 99_999, [p('gebaeudereinigung', 7140), p('gartenpflege', 5000)]))
      .toEqual([7140, null]);
  });

  it('behaelt die Zeilen bei einem Rundungscent je Zeile (#1710)', () => {
    expect(lohnkostenJePosition([5000, 3000], 8001, [p('instandhaltung', 20_000), p('instandhaltung', 5000)]))
      .toEqual([5000, 3000]);
    expect(lohnkostenJePosition([8777, 5363, 5363], 19_504, [p('instandhaltung', 9000), p('instandhaltung', 6000), p('instandhaltung', 6000)]))
      .toEqual([8777, 5363, 5363]);
  });

  it('nimmt die Summe, wenn der Abstand ueber einem Cent je Zeile liegt (#1710)', () => {
    expect(lohnkostenJePosition([5000, 3000], 8003, [p('instandhaltung', 20_000), p('instandhaltung', 5000)]))
      .not.toEqual([5000, 3000]);
  });

  it('gibt aus der Summe nichts an eine Zeile ohne Lohnkosten (#1714)', () => {
    expect(lohnkostenJePosition([5000, undefined], 5500, [p('instandhaltung', 20_000), p('instandhaltung', 5000)]))
      .toEqual([5500, null]);
  });

  it('nimmt am Durchlauferhitzer weiter die Summe (#1714)', () => {
    expect(lohnkostenJePosition([7070, undefined], 15_654, [p('heizung_wartung', 18_332), p('heizung_wartung', 3000)]))
      .toEqual([15_654, null]);
  });

  it('nimmt keine Summe ueber dem Betrag der Position', () => {
    expect(lohnkostenJePosition([7070], 20_000, [p('heizung_wartung', 18_332)])).toEqual([7070]);
  });
});

describe('Doppelt gelesene Zeilen (#1602)', () => {
  const kopf = { dokumentart: 'gebuehrenbescheid', bruttobetragCent: 28_813, nettobetragCent: null, steuer: [] };
  const z = (betragCent: number, von: string | null = null): Zeilenangabe => ({
    bezeichnung: 'Gebuehr', betragCent, fundstelle: null, von,
  });
  const uebersicht = [z(8448), z(10_220), z(0), z(6720), z(3425), z(0)];
  const aufschluesselung = [z(8448, '2026-01-01'), z(10_220, '2026-01-01'), z(6720, '2026-01-01'), z(3425, '2025-01-01')];

  it('laesst die Uebersicht fallen und behaelt die Aufschluesselung mit Zeitraum', () => {
    expect(wegfallendeZeilen([...uebersicht, ...aufschluesselung], kopf)).toEqual([
      'doppelt', 'doppelt', 'nullbetrag', 'doppelt', 'doppelt', 'nullbetrag', null, null, null, null,
    ]);
  });

  it('behaelt den Block mit Zeitraum auch, wenn er vorn steht', () => {
    const grund = wegfallendeZeilen([...aufschluesselung, ...uebersicht], kopf);
    expect(grund.slice(0, 4)).toEqual([null, null, null, null]);
    expect(grund.slice(4).filter((g) => g === 'doppelt')).toHaveLength(4);
  });

  it('laesst bei Gleichstand den ersten Block fallen', () => {
    expect(wegfallendeZeilen([z(100), z(200), z(100), z(200)], { ...kopf, bruttobetragCent: 300 }))
      .toEqual(['doppelt', 'doppelt', null, null]);
  });

  it('greift nicht, wenn die Zeilen schon aufgehen', () => {
    expect(wegfallendeZeilen([z(100), z(200), z(100), z(200)], { ...kopf, bruttobetragCent: 600 }))
      .toEqual([null, null, null, null]);
  });

  it('greift nicht bei verschiedenen Betraegen in den Bloecken', () => {
    expect(wegfallendeZeilen([z(100), z(200), z(50), z(250)], { ...kopf, bruttobetragCent: 300 }))
      .toEqual([null, null, null, null]);
  });
});

describe('Netto-Zeilen auf brutto je Steuersatz (#1639)', () => {
  // Wasser 342,50 netto mit 7 % (23,98), Abwasser 164,10 ohne Steuer; Rechnungsbetrag 530,58.
  const wasser = { bezeichnung: 'Wasser', betrag: '342,50', fundstelle: 'Wasser 342,50' };
  const abwasser = { bezeichnung: 'Abwasser', betrag: '164,10', fundstelle: 'Abwasser 164,10' };
  const roh = {
    dokumentart: 'rechnung',
    bruttobetrag: '530,58',
    nettobetrag: '506,60',
    lieferant: 'Versorger',
    rechnungsdatum: '2026-02-01',
    steueraufteilung: [
      { art: 'umsatzsteuer', satz: '7', bemessungsgrundlage: '342,50', steuerbetrag: '23,98' },
      { art: 'umsatzsteuer', satz: '0', bemessungsgrundlage: '164,10', steuerbetrag: '0,00' },
    ],
    positionen: [wasser, abwasser],
  } as unknown as RohBeleg;
  const kopf = {
    objekt_id: null, lieferant: 'Versorger', rechnungsnummer: null, rechnungsdatum: '2026-02-01',
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 53_058, nettobetrag_cent: 50_660, notiz: null,
  } as unknown as Belegkopf;

  it('gibt jeder Zeile die Steuer ihres Satzes', () => {
    const v = vorbelegungAus(pruefe(roh), kopf);
    expect(v?.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([36_648, 16_410]);
  });

  it('verteilt wie bisher, wenn eine Zeile keinem Satz gehoert', () => {
    const anders = { ...roh, positionen: [wasser, { ...abwasser, betrag: '164,00' }, { bezeichnung: 'Gebuehr', betrag: '0,10', fundstelle: 'Gebuehr 0,10' }] } as unknown as RohBeleg;
    const v = vorbelegungAus(pruefe(anders), kopf);
    const summe = (v?.entwurf.positionen ?? []).reduce((s, p) => s + (p.betrag_cent ?? 0), 0);
    expect(summe).toBe(53_058);
    expect(v?.entwurf.positionen[0].betrag_cent).not.toBe(36_648);
  });
});
