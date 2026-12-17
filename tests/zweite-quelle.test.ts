// Eine zweite Quelle macht klar, und was nie klar wird. ADR 0492 (#1641,
// #1643 Teile A bis C, #1648 Teil B, #1403). Erfundene Daten; die Faelle des
// Laufs vom 2026-11-10 sind ohne Namen nachgebildet.

import { describe, expect, it } from 'vitest';
import {
  abgeschnitteneSeiten, amBildrand, bloeckeDerAntwort, bloeckeMitName, gleicherLieferant, istAllgemein, istOrt, lieferantVomRand,
  quelleDesLieferanten, type Blattblock,
} from '@/lib/zweite-quelle';
import { ordneEin, type Modellaufruf } from '@/lib/beleg/verarbeitung';
import { gehenAufDenRechnungsbetrag, unklaresDerRechnung } from '@/lib/lesezustand';
import { mitKopfzeitraum } from '@/lib/belegvorbelegung';
import { aufstellungDerLesung, istAufstellung } from '@/lib/beleg/am-blatt';
import { artDerEinordnung, artFuerGrenzen, istBescheidOhneZahlung } from '@/lib/beleg/art';
import { bindeGleicheRechnung, gleicheRechnung, stehtAlsRechnungsnummer, type Grenzblatt } from '@/lib/beleg/zusammenfuegen';
import { feldsuchen } from '@/lib/beleg/verankerung';
import { pruefe, type RohBeleg, type RohPosition } from '@/lib/beleg/pruefung';
import { satzZu } from '@/lib/meldungen';
import type { Belegvorbelegung, Fundstelle, Kastenanteil, PositionEntwurf, VorbelegteZeile } from '@/lib/vertrag';

const KLAR = 0.95;
const SCHWACH = 0.6;

function kasten(links: number, oben: number, breite: number, hoehe: number): Kastenanteil {
  return { links, oben, breite, hoehe };
}
function stelle(sicherheit: number, teil: Partial<Fundstelle> = {}): Fundstelle {
  return {
    seite: 1, beleg_id: 'b-1', kasten: kasten(10, 20, 30, 2), sicherheit, woerter: 3, text: 'eine Zeile', art: 'text', ...teil,
  } as Fundstelle;
}
function block(text: string, k: Kastenanteil | null = kasten(10, 10, 30, 2), seite = 1, art = 'text'): Blattblock {
  return { seite, text, art, kasten: k };
}

// --- Punkt 1 und 2: der Lieferant ------------------------------------------------

describe('Lieferant aus einer zweiten Quelle (ADR 0492, Punkt 1)', () => {
  const kopf = block('Stadtwerke Musterstadt GmbH - Postfach 1 - 12345 Musterstadt');
  const fuss = block('Stadtwerke Musterstadt GmbH, Sitz Musterstadt, Amtsgericht', kasten(10, 92, 60, 2));
  const fs = stelle(SCHWACH, { text: kopf.text });

  it('mehrfach auf dem Blatt: in zwei Bloecken, einer davon die Fundstelle', () => {
    expect(quelleDesLieferanten('Stadtwerke Musterstadt GmbH', fs, [kopf, fuss])).toBe('blatt');
  });

  it('zweimal im selben Block ist eine Stelle (Darf nicht: „Fonds“)', () => {
    const einer = block('# Abrechnung des\nFonds\nFonds (Fortsetzung)');
    expect(bloeckeMitName('Fonds', [einer])).toBe(1);
    expect(quelleDesLieferanten('Fonds', stelle(0.16, { text: einer.text }), [einer, block('Summe 12,00')])).toBeNull();
  });

  it('nur einmal auf dem Blatt: keine zweite Quelle', () => {
    expect(quelleDesLieferanten('Elektro Muster', stelle(SCHWACH, { text: 'Elektro Muster, Weg 4' }),
      [block('Elektro Muster, Weg 4'), block('Rechnung 2026-1')])).toBeNull();
  });

  it('die Fundstelle muss den Namen tragen', () => {
    expect(quelleDesLieferanten('Stadtwerke Musterstadt GmbH', stelle(SCHWACH, { text: 'Musterstadt GmbH' }), [kopf, fuss])).toBeNull();
  });

  it('ein kurzes Kuerzel wird durch Wiederholung nicht klar', () => {
    const a = block('Ablesekennz.: Hochrechnung EVU');
    expect(quelleDesLieferanten('EVU', stelle(SCHWACH, { text: a.text }), [a, block('Ablesekennz.: Hochrechnung EVU')])).toBeNull();
  });

  it('ohne Fundstelle nie', () => {
    expect(quelleDesLieferanten('Stadtwerke Musterstadt GmbH', null, [kopf, fuss])).toBeNull();
  });

  it('bekannt: derselbe Name an einem vom Vermieter bestaetigten Dokument', () => {
    const allein = block('Gebaeudeversicherung Muster AG');
    const bekannte = new Set(['gebaudeversicherung muster ag']);
    expect(quelleDesLieferanten('Gebäudeversicherung Muster AG', stelle(SCHWACH, { text: allein.text }), [allein], bekannte)).toBe('bekannt');
    expect(quelleDesLieferanten('Gebäudeversicherung Muster AG', stelle(SCHWACH, { text: allein.text }), [allein])).toBeNull();
  });
});

describe('Kein Lieferant vom Bildrand (ADR 0492, Punkt 2; #1643 C)', () => {
  it('am Rand und nur einmal: rand, auch ueber der Schwelle und auch wenn bekannt', () => {
    const reiter = block('Alte Rechn', kasten(97.8, 53.9, 2.2, 12.8));
    const fs = stelle(0.99, { text: 'Alte Rechn', kasten: reiter.kasten as Kastenanteil });
    expect(quelleDesLieferanten('Alte Rechn', fs, [reiter, block('Rg.-Nr.: 1')])).toBe('rand');
    expect(quelleDesLieferanten('Alte Rechn', fs, [reiter], new Set(['alte rechn']))).toBe('rand');
  });

  it('am Rand, aber mehrfach auf dem Blatt: kein Rand', () => {
    const rand = block('Muster Hausverwaltung GmbH', kasten(96.4, 5.9, 1.3, 11.6));
    const fs = stelle(0.7, { text: rand.text, kasten: rand.kasten as Kastenanteil });
    expect(quelleDesLieferanten('Muster Hausverwaltung GmbH', fs, [rand, block('Muster Hausverwaltung GmbH, Postfach')])).toBe('blatt');
  });

  it('was am Bildrand heisst', () => {
    expect(amBildrand(kasten(97.8, 53.9, 2.2, 12.8))).toBe(true);
    expect(amBildrand(kasten(96.4, 5.9, 1.3, 11.6))).toBe(true);
    expect(amBildrand(kasten(16.7, 2.4, 18.5, 4.5))).toBe(true);
    expect(amBildrand(kasten(16.7, 2.9, 18.5, 4.5))).toBe(false);
    expect(amBildrand(kasten(81.7, 18.6, 1.5, 31.1))).toBe(false);
    // Ein Block ueber die ganze Seite sagt ueber den Rand nichts.
    expect(amBildrand(kasten(0, 0, 100, 100))).toBe(false);
  });
});

// --- Punkt 9: abgeschnittene Seite ----------------------------------------------

describe('Am Bildrand abgeschnittene Seite (ADR 0492, Punkt 9; #1648 B)', () => {
  it('viele Textbloecke an derselben Kante: abgeschnitten', () => {
    const bloecke = [
      ...[10, 20, 30, 40, 50].map((oben) => block(`usreinigung ${oben}`, kasten(0.3, oben, 40, 3))),
      ...[60, 70, 80].map((oben) => block(`Zeile ${oben}`, kasten(20, oben, 40, 3))),
    ];
    expect(abgeschnitteneSeiten(bloecke)).toEqual([1]);
  });

  it('ein gewoehnliches linksbuendiges Blatt bekommt den Befund nicht', () => {
    const bloecke = [10, 20, 30, 40, 50, 60, 70, 80].map((oben) => block(`Zeile ${oben}`, kasten(8, oben, 70, 3)));
    expect(abgeschnitteneSeiten(bloecke)).toEqual([]);
  });

  it('einzelne Bloecke am Rand, ein Bild oder ein Block ueber die ganze Seite: nicht', () => {
    expect(abgeschnitteneSeiten([
      block('Fusszeile', kasten(10, 99.2, 50, 0.8)), block('Logo', kasten(0, 0, 20, 10), 1, 'picture'),
      ...[10, 20, 30, 40].map((oben) => block(`Zeile ${oben}`, kasten(10, oben, 50, 3))),
    ])).toEqual([]);
    expect(abgeschnitteneSeiten([block('alles', kasten(0, 0, 100, 100))])).toEqual([]);
  });

  it('die Seite traegt ihre Nummer, und der Satz kommt aus dem Katalog', () => {
    const bloecke = [10, 20, 30, 40].map((oben) => block(`ext ${oben}`, kasten(99.5 - 30, oben, 30, 3), 2));
    expect(abgeschnitteneSeiten(bloecke)).toEqual([2]);
    expect(satzZu('blatt_abgeschnitten', { blattseiten: [2] })).toMatch(/^Seite 2 ist am Bildrand abgeschnitten/);
  });
});

// --- Die Messung der Rechnung ------------------------------------------------------

describe('Was an einer Rechnung klar ist, mit zweiter Quelle (ADR 0492)', () => {
  function position(teil: Partial<PositionEntwurf> = {}): PositionEntwurf {
    return {
      kostenart_code: 'schornsteinfeger', betrag_cent: 5_363,
      leistungszeitraum_von: '2026-09-10', leistungszeitraum_bis: '2026-09-10',
      umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], ...teil,
    };
  }
  function zeile(teil: Partial<VorbelegteZeile> = {}): VorbelegteZeile {
    return { wortlaut: 'Kehren', fundstelle: 'Kehren 53,63', warum: null, kandidaten: [], betrag_aus: 'zeile', ...teil };
  }
  function rechnung(
    teil: Partial<Belegvorbelegung['entwurf']> = {},
    positionen = [position(), position({ betrag_cent: 4_513 })],
    zeilen = [zeile(), zeile({ fundstelle: 'Kehren 45,13' })],
  ): Belegvorbelegung {
    return {
      entwurf: {
        objekt_id: 'b0000000-0000-4000-8000-000000000001', lieferant: 'Schornsteinfeger Muster', rechnungsnummer: '1578-2026',
        rechnungsdatum: '2026-09-21', zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 9_876,
        nettobetrag_cent: null, notiz: null, positionen, ...teil,
      },
      zeilen,
    };
  }
  function stellen(teil: Record<string, Fundstelle | undefined> = {}): Record<string, Fundstelle> {
    const alle: Record<string, Fundstelle | undefined> = {
      lieferant: stelle(KLAR), rechnungsdatum: stelle(KLAR), bruttobetrag: stelle(KLAR),
      'position.1.betrag': stelle(0.77), 'position.1.zeitraum': stelle(KLAR),
      'position.2.betrag': stelle(KLAR), 'position.2.zeitraum': stelle(KLAR),
      ...teil,
    };
    return Object.fromEntries(Object.entries(alle).filter((e): e is [string, Fundstelle] => e[1] !== undefined));
  }

  it('Betraege, die auf den Cent den klaren Rechnungsbetrag ergeben, sind klar', () => {
    expect(unklaresDerRechnung(rechnung(), stellen(), {}, {})).toEqual([]);
  });

  it('Darf nicht: ein Cent daneben', () => {
    expect(unklaresDerRechnung(rechnung({ bruttobetrag_cent: 9_877 }), stellen())).toEqual(['position.1.betrag']);
  });

  it('Darf nicht: eine Position ohne Betrag', () => {
    const v = rechnung({}, [position({ betrag_cent: 9_876 }), position({ betrag_cent: null })]);
    expect(unklaresDerRechnung(v, stellen())).toContain('position.2.betrag');
    expect(gehenAufDenRechnungsbetrag(v, stellen(), { brutto: true })).toBe(false);
  });

  it('Darf nicht: ein gerechneter Betrag (Rabatt aus dem Satz, gezahlter Betrag)', () => {
    const rabatt = rechnung({}, undefined, [zeile(), zeile({ nachlass: { gerechnet: true } })]);
    expect(gehenAufDenRechnungsbetrag(rabatt, stellen(), { brutto: true })).toBe(false);
    const gezahlt = rechnung({}, undefined, [zeile({ betrag_aus: 'gezahlt' }), zeile({ betrag_aus: 'gezahlt' })]);
    expect(gehenAufDenRechnungsbetrag(gezahlt, stellen(), { brutto: true })).toBe(false);
  });

  it('Darf nicht: ein Betrag ohne Fundstelle (vom Modell ergaenzt)', () => {
    expect(unklaresDerRechnung(rechnung(), stellen({ 'position.1.betrag': undefined }))).toContain('position.1.betrag');
  });

  it('Darf nicht: der Rechnungsbetrag selbst ist nicht klar', () => {
    expect(unklaresDerRechnung(rechnung(), stellen({ bruttobetrag: stelle(SCHWACH) })))
      .toEqual(['bruttobetrag', 'position.1.betrag']);
  });

  it('Zeilen ohne Umsatzsteuer: die gelesenen Zeilen ergeben den klaren Nettobetrag', () => {
    const v = rechnung({ nettobetrag_cent: 8_299 }, undefined,
      [zeile({ betrag_aus: 'netto_auf_rechnungsbetrag' }), zeile({ betrag_aus: 'netto_auf_rechnungsbetrag' })]);
    const mitNetto = stellen({ nettobetrag: stelle(KLAR) });
    expect(unklaresDerRechnung(v, mitNetto, {}, { zeilenbetraege: [4_507, 3_792] })).toEqual([]);
    expect(unklaresDerRechnung(v, mitNetto, {}, { zeilenbetraege: [4_507, 3_793] })).toEqual(['position.1.betrag']);
    expect(unklaresDerRechnung(v, stellen(), {}, { zeilenbetraege: [4_507, 3_792] })).toEqual(['position.1.betrag']);
  });

  it('Lieferant aus zweiter Quelle klar, vom Bildrand nie', () => {
    const schwach = stellen({ lieferant: stelle(SCHWACH) });
    expect(unklaresDerRechnung(rechnung(), schwach)).toEqual(['lieferant']);
    expect(unklaresDerRechnung(rechnung(), schwach, {}, { lieferant: 'blatt' })).toEqual([]);
    expect(unklaresDerRechnung(rechnung(), schwach, {}, { lieferant: 'bekannt' })).toEqual([]);
    expect(unklaresDerRechnung(rechnung(), stellen({ lieferant: stelle(0.99) }), {}, { lieferant: 'rand' })).toEqual(['lieferant']);
  });

  it('auf einer abgeschnittenen Seite ist kein Betrag klar, auch nicht ueber die Summe', () => {
    const zwei = stellen({
      bruttobetrag: stelle(KLAR, { seite: 2 }), 'position.1.betrag': stelle(KLAR, { seite: 2 }), 'position.2.betrag': stelle(KLAR, { seite: 2 }),
    });
    expect(unklaresDerRechnung(rechnung(), zwei, {}, { abgeschnitten: [2] }))
      .toEqual(['bruttobetrag', 'position.1.betrag', 'position.2.betrag']);
    expect(unklaresDerRechnung(rechnung(), zwei, {}, { abgeschnitten: [1] })).toEqual([]);
  });

  it('der Zeitraum aus dem Kopf misst an der Fundstelle des Kopfes', () => {
    const v = rechnung({}, undefined, [zeile({ zeitraum_aus: 'kopf' }), zeile({ zeitraum_aus: 'kopf' })]);
    const ohneZeile = stellen({ 'position.1.zeitraum': undefined, 'position.2.zeitraum': undefined });
    expect(unklaresDerRechnung(v, { ...ohneZeile, leistungszeitraum: stelle(KLAR) })).toEqual([]);
    expect(unklaresDerRechnung(v, { ...ohneZeile, leistungszeitraum: stelle(SCHWACH) }))
      .toEqual(['position.1.zeitraum', 'position.2.zeitraum']);
    expect(unklaresDerRechnung(v, ohneZeile)).toEqual(['position.1.zeitraum', 'position.2.zeitraum']);
  });
});

// --- Punkt 4: Zeitraum aus dem Kopf ----------------------------------------------

describe('Leistungszeitraum aus dem Kopf (ADR 0492, Punkt 4)', () => {
  const kopf = { leistungszeitraum: { von: '2025-01-01', bis: '2025-12-31', fundstelle: 'Jahresbescheid für 2025' } };
  function v(positionen: Partial<PositionEntwurf>[], zeilen: Partial<VorbelegteZeile>[]) {
    return {
      entwurf: {
        objekt_id: null, lieferant: 'Stadt', rechnungsnummer: null, rechnungsdatum: '2025-02-01', zahlungsdatum: null,
        bezahlt_im_jahr: null, bruttobetrag_cent: 100, nettobetrag_cent: null, notiz: null,
        positionen: positionen.map((p) => ({
          kostenart_code: 'grundsteuer', betrag_cent: 50, leistungszeitraum_von: null, leistungszeitraum_bis: null,
          umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], ...p,
        })),
      },
      zeilen: zeilen.map((z) => ({ wortlaut: 'Grundsteuer B', fundstelle: 'Grundsteuer B 50,00', warum: null, kandidaten: [], betrag_aus: 'zeile' as const, ...z })),
    } as Pick<Belegvorbelegung, 'entwurf' | 'zeilen'>;
  }

  it('„für 2025“: jede Position ohne eigenen Zeitraum bekommt den 01.01. bis 31.12.2025', () => {
    const r = mitKopfzeitraum(v([{}, {}], [{}, { wortlaut: 'Grundsteuer A' }]), kopf);
    expect(r.entwurf.positionen.map((p) => [p.leistungszeitraum_von, p.leistungszeitraum_bis]))
      .toEqual([['2025-01-01', '2025-12-31'], ['2025-01-01', '2025-12-31']]);
    expect(r.zeilen.map((z) => z.zeitraum_aus)).toEqual(['kopf', 'kopf']);
  });

  it('ein eigener Zeitraum bleibt', () => {
    const r = mitKopfzeitraum(v([{ leistungszeitraum_von: '2025-03-01', leistungszeitraum_bis: '2025-03-01' }], [{}]), kopf);
    expect(r.entwurf.positionen[0].leistungszeitraum_von).toBe('2025-03-01');
    expect(r.zeilen[0].zeitraum_aus).toBeUndefined();
  });

  it('Darf nicht: an eine Position, die einen anderen Zeitraum meint', () => {
    const r = mitKopfzeitraum(v([{}, {}], [{ wortlaut: 'Nachzahlung 2023' }, { fundstelle: 'Erstattung vom 15.03.2024' }]), kopf);
    expect(r.entwurf.positionen.map((p) => p.leistungszeitraum_von)).toEqual([null, null]);
  });

  it('ohne Kopfzeitraum unveraendert', () => {
    const ohne = v([{}], [{}]);
    expect(mitKopfzeitraum(ohne, {})).toBe(ohne);
  });

  it('der Fragebogen traegt ihn, die Pruefung gibt ihn weiter, die Verankerung sucht ihn als Jahresangabe', () => {
    const roh = {
      dokumentart: 'gebuehrenbescheid', lieferant: 'Stadt', positionen: [],
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', leistungszeitraum_fundstelle: 'Jahresbescheid für 2025',
    } as unknown as RohBeleg;
    expect(pruefe(roh).leistungszeitraum).toEqual({ von: '2025-01-01', bis: '2025-12-31', fundstelle: 'Jahresbescheid für 2025' });
    expect(pruefe({ ...roh, leistungszeitraum_bis: '2024-12-31' }).leistungszeitraum).toBeUndefined();
    const suche = feldsuchen('rechnung', roh as unknown as Record<string, unknown>).find((f) => f.schluessel === 'leistungszeitraum');
    expect(suche).toMatchObject({ ausschnitt: 'Jahresbescheid für 2025', jahr: '2025' });
  });
});

// --- Punkt 5: zwei Daten als Zeitraum ----------------------------------------------

describe('Zwei Daten sind ein Zeitraum, keine Aufstellung (ADR 0492, Punkt 5)', () => {
  it('als Spanne im Text', () => {
    expect(istAufstellung({ rechnungsnummern: ['R-1'], rechnungsdaten: ['01.01.2025', '31.12.2025'] },
      ['Rechnung R-1 für den Zeitraum vom 01.01.2025 bis 31.12.2025'])).toBe(false);
    expect(istAufstellung({ rechnungsnummern: ['R-1'], rechnungsdaten: ['01.01.25', '31.12.25'] },
      ['Abrechnung 01.01.25 - 31.12.25'])).toBe(false);
  });

  it('als gelesener Zeitraum einer Position oder des Kopfes', () => {
    const texte = ['Beginn 01.01.2025 Ende 31.12.2025'];
    expect(istAufstellung({ rechnungsnummern: [], rechnungsdaten: ['01.01.2025', '31.12.2025'] }, texte)).toBe(true);
    expect(istAufstellung({
      rechnungsnummern: [], rechnungsdaten: ['01.01.2025', '31.12.2025'],
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
    }, texte)).toBe(false);
    expect(istAufstellung({
      rechnungsnummern: [], rechnungsdaten: ['01.01.2025', '31.12.2025'],
      positionen: [{ leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' } as RohPosition],
    }, texte)).toBe(false);
  });

  it('das Rechnungsdatum neben dem Zeitraum macht keine Aufstellung', () => {
    expect(istAufstellung({ rechnungsnummern: ['R-1'], rechnungsdaten: ['16.01.2026', '01.01.2025', '31.12.2025'] },
      ['Rechnungsdatum 16.01.2026, Zeitraum vom 01.01.2025 bis 31.12.2025'])).toBe(false);
  });

  it('Darf nicht: zwei Rechnungsdaten einer echten Aufstellung', () => {
    expect(istAufstellung({ rechnungsnummern: ['R-1', 'R-2'], rechnungsdaten: ['03.02.2025', '17.06.2025'] },
      ['| R-1 | 03.02.2025 | 10,00 |\n| R-2 | 17.06.2025 | 12,00 |'])).toBe(true);
    expect(istAufstellung({ rechnungsnummern: [], rechnungsdaten: ['03.02.2025', '17.06.2025'] },
      ['Re.-Datum 03.02.2025 | 10,00\nRe.-Datum 17.06.2025 | 12,00'])).toBe(true);
  });
});

// --- Punkt 7: Bescheid ohne Zahlung ------------------------------------------------

describe('Ein Bescheid ohne Zahlung ist ein Informationsblatt (ADR 0492, Punkt 7; #1643 A)', () => {
  const messbescheid = [
    '# Bescheid über den Grundsteuermessbetrag\n| = Steuermessbetrag | 112,39 € |\n'
    + 'Aufgrund dieses Bescheides ist keine Zahlung an das Finanzamt (Finanzkasse) zu leisten.',
  ];

  it('der Messbescheid des Finanzamts', () => {
    expect(istBescheidOhneZahlung('gebuehrenbescheid', messbescheid)).toBe(true);
    expect(istBescheidOhneZahlung('gebuehrenbescheid', ['Finanzamt Muster\nwird der Grundsteuermessbetrag festgesetzt auf 112,39 €'])).toBe(true);
  });

  it('Darf nicht: der Grundsteuerbescheid der Gemeinde mit Messbetrag und Hebesatz', () => {
    expect(istBescheidOhneZahlung('gebuehrenbescheid', [
      'Stadtkasse (Zahlungen und SEPA)\n| Für Jahr | Art | Messbetrag | Hebesatz v.H. | Steuer |\nSumme Grundsteuer 179,82 EUR',
    ])).toBe(false);
  });

  it('Darf nicht: mit Faelligkeit, auch wenn „keine Zahlung“ dasteht', () => {
    expect(istBescheidOhneZahlung('gebuehrenbescheid', [`${messbescheid[0]}\nDie Grundsteuer ist fällig am 15.02.2026.`])).toBe(false);
  });

  it('nur an einem Gebuehrenbescheid', () => {
    expect(istBescheidOhneZahlung('rechnung', messbescheid)).toBe(false);
    expect(istBescheidOhneZahlung('gebuehrenbescheid', [''])).toBe(false);
  });
});

// --- Punkt 8: gleiche Rechnung beim Zusammenfuegen ------------------------------------

describe('Gleiche Rechnung wird nie getrennt (ADR 0492, Punkt 8; #1643 B)', () => {
  function blatt(id: string, teil: Partial<Grenzblatt> = {}): Grenzblatt {
    return {
      id, art: 'rechnung', lage: null, etage: null,
      text: 'Kundennummer / Rechnungseinheit 196629 / 59568\nRg.-Nr.: 0001-ARV-2025-500032816\nRechnungsdatum: 16.01.2026',
      rechnungsnummer: '0001-ARV-2025-500032816', rechnungsdatum: '2026-01-16', ...teil,
    };
  }
  const deckblatt = blatt('deck');
  const einzel = blatt('einzel', { text: 'Seite 1\nEinzelaufstellung Ihrer Verbrauchskosten vom 16.01.2026\nRg.-Nr.: 0001-ARV-2025-500032816' });
  const einzel2 = blatt('einzel2', { text: 'Seite 2\nEinzelaufstellung', rechnungsnummer: null });

  it('Deckblatt und Einzelaufstellung mit gleicher Nummer und gleichem Datum: ein Dokument', () => {
    expect(gleicheRechnung(deckblatt, einzel)).toBe(true);
    const blaetter = new Map([deckblatt, einzel, einzel2].map((b) => [b.id, b]));
    expect(bindeGleicheRechnung([['deck'], ['einzel', 'einzel2']], blaetter)).toEqual([['deck', 'einzel', 'einzel2']]);
  });

  it('auch nicht nebeneinander', () => {
    const fremd = blatt('fremd', { text: 'Rechnung Nr. 4711', rechnungsnummer: '4711', rechnungsdatum: '2026-01-16' });
    const blaetter = new Map([deckblatt, fremd, einzel].map((b) => [b.id, b]));
    expect(bindeGleicheRechnung([['deck'], ['fremd'], ['einzel']], blaetter)).toEqual([['deck', 'einzel'], ['fremd']]);
  });

  it('Darf nicht: nur die Kundennummer gleich (zwei Rechnungen eines Kunden vom selben Tag)', () => {
    const a = blatt('a', { text: 'Kundennummer: 196629\nRechnungsdatum 16.01.2026', rechnungsnummer: '196629' });
    const b = blatt('b', { text: 'Kundennummer: 196629\nRechnungsdatum 16.01.2026', rechnungsnummer: '196629' });
    expect(gleicheRechnung(a, b)).toBe(false);
    expect(stehtAlsRechnungsnummer('196629', a.text)).toBe(false);
  });

  it('Darf nicht: anderes Datum, andere Art (Mahnung), keine Nummer', () => {
    expect(gleicheRechnung(deckblatt, blatt('x', { rechnungsdatum: '2026-02-16' }))).toBe(false);
    expect(gleicheRechnung(deckblatt, blatt('m', { art: 'mahnung' }))).toBe(false);
    expect(gleicheRechnung(deckblatt, blatt('n', { rechnungsnummer: null }))).toBe(false);
  });

  it('Darf nicht: eine unbedingte harte Grenze dazwischen (verschiedene Wohnungen)', () => {
    const a = blatt('a', { lage: 'EG links' });
    const b = blatt('b', { lage: '2. OG rechts' });
    const blaetter = new Map([a, b].map((x) => [x.id, x]));
    expect(bindeGleicheRechnung([['a'], ['b']], blaetter)).toEqual([['a'], ['b']]);
  });
});

// --- Punkt 10: Aufstellung am Beleg -------------------------------------------------

describe('Der Beleg weiss, dass er eine Aufstellung ist (ADR 0492, Punkt 10; #1403)', () => {
  it('aus der juengsten Lesung, wie beim Bestaetigen', () => {
    expect(aufstellungDerLesung({ form: 'rechnung', aufstellung: true })).toBe(true);
    expect(aufstellungDerLesung({ form: 'rechnung' })).toBe(false);
    expect(aufstellungDerLesung(null)).toBe(false);
  });
});

// --- Durchsicht 1 zu A2 (ADR 0492, Folgen 2026-11-12) -------------------------------

describe('Durchsicht 1: Lieferant aus zwei Stellen', () => {
  const zwei = (name: string) => [block(name), block(`${name}, Postfach 1`, kasten(10, 90, 60, 2))];

  it('allgemeine Woerter werden nie Lieferant aus zweiter Quelle', () => {
    expect(istAllgemein('Rechnung')).toBe(true);
    expect(istAllgemein('Seite 1')).toBe(true);
    expect(istAllgemein('Stadtwerke Musterstadt GmbH')).toBe(false);
    expect(quelleDesLieferanten('Rechnung', stelle(SCHWACH, { text: 'Rechnung' }), zwei('Rechnung'))).toBeNull();
    expect(quelleDesLieferanten('Seite', stelle(SCHWACH, { text: 'Seite 1 von 2' }),
      [block('Seite 1 von 2', kasten(80, 90, 10, 2), 1), block('Seite 2 von 2', kasten(80, 90, 10, 2), 2)])).toBeNull();
  });

  it('der Empfaenger und der eigene Name des Vermieters nie', () => {
    const b = [block('Eva Beispiel\nMusterweg 1'), block('Verwendungszweck: Eva Beispiel Rg 4711', kasten(10, 60, 50, 2))];
    const fs = stelle(SCHWACH, { text: 'Eva Beispiel\nMusterweg 1' });
    expect(quelleDesLieferanten('Eva Beispiel', fs, b)).toBe('blatt');
    expect(quelleDesLieferanten('Eva Beispiel', fs, b, new Set(), { empfaenger: ['Eva Beispiel GbR'] })).toBeNull();
    expect(quelleDesLieferanten('Eva Beispiel', fs, b, new Set(), { eigene: ['Eva Beispiel'] })).toBeNull();
    expect(quelleDesLieferanten('Eva Beispiel', fs, b, new Set(['eva beispiel']), { eigene: ['Eva Beispiel'] })).toBeNull();
  });

  it('ein kuerzerer Name, der als Ganzes im laengeren steht, ist in Ordnung', () => {
    expect(quelleDesLieferanten('Stadtwerke Musterstadt', stelle(SCHWACH, { text: 'Stadtwerke Musterstadt GmbH' }),
      zwei('Stadtwerke Musterstadt GmbH'))).toBe('blatt');
    // Nur ein Wort aus dem Namen genuegt nicht: „Musterstadt Energie“ steht nirgends als Ganzes.
    expect(quelleDesLieferanten('Musterstadt Energie', stelle(SCHWACH, { text: 'Stadtwerke Musterstadt GmbH' }),
      zwei('Stadtwerke Musterstadt GmbH'))).toBeNull();
  });
});

describe('Durchsicht 1: Kopfzeitraum nicht an eine Zeile mit eigenem Zeitraum', () => {
  const kopf = { leistungszeitraum: { von: '2025-01-01', bis: '2025-12-31', fundstelle: 'Jahresbescheid für 2025' } };
  const mit = (wortlaut: string) => mitKopfzeitraum({
    entwurf: {
      objekt_id: null, lieferant: 'Stadt', rechnungsnummer: null, rechnungsdatum: '2025-02-01', zahlungsdatum: null,
      bezahlt_im_jahr: null, bruttobetrag_cent: 100, nettobetrag_cent: null, notiz: null,
      positionen: [{
        kostenart_code: 'grundsteuer', betrag_cent: 100, leistungszeitraum_von: null, leistungszeitraum_bis: null,
        umlageschluessel: null, einheit_id: null, betraege_je_einheit: [],
      }],
    },
    zeilen: [{ wortlaut, fundstelle: `${wortlaut} 1,00`, warum: null, kandidaten: [], betrag_aus: 'zeile' }],
  } as Pick<Belegvorbelegung, 'entwurf' | 'zeilen'>, kopf).entwurf.positionen[0].leistungszeitraum_von;

  it('Grundsteuer bekommt ihn', () => {
    expect(mit('Grundsteuer')).toBe('2025-01-01');
  });

  it.each([
    'Abschlag Januar bis März', 'Zaehlermiete 1. Halbjahr', 'Wartung 3. Quartal', 'Nachzahlung 2024', 'Restbetrag Vorjahr',
    'Abrechnung 12/2025', 'Zinsen ab 1.7.', 'Wartung vom Mai', 'Gebühr bis 30.6.',
  ])('„%s“ nicht', (wortlaut) => {
    expect(mit(wortlaut)).toBeNull();
  });
});

describe('Durchsicht 1: gleiche Rechnung mit Lieferant und ganzer Nummer', () => {
  function blatt(id: string, teil: Partial<Grenzblatt> = {}): Grenzblatt {
    return {
      id, art: 'rechnung', lage: null, etage: null, text: 'Rg.-Nr.: 0001-ARV-2025-500038170\nRechnungsdatum: 16.01.2026',
      rechnungsnummer: '0001-ARV-2025-500038170', rechnungsdatum: '2026-01-16', lieferant: 'Stadtwerke Musterstadt GmbH', ...teil,
    };
  }

  it('Strom: Deckblatt mit „GmbH“, Einzelaufstellung ohne: bindet', () => {
    expect(gleicherLieferant('Stadtwerke Musterstadt GmbH', 'Stadtwerke Musterstadt')).toBe(true);
    expect(gleicheRechnung(blatt('a'), blatt('b', { lieferant: 'Stadtwerke Musterstadt' }))).toBe(true);
  });

  it('Wasser: der Lieferant der Einzelaufstellung stammt vom Bildrand und zaehlt nicht; es bindet', () => {
    const antwort = {
      pages: [{
        dimensions: { width: 1000, height: 1000 },
        blocks: [
          { type: 'text', content: 'Rg.-Nr.: 0001-ARV-2025-500038170', topLeftX: 100, topLeftY: 100, bottomRightX: 500, bottomRightY: 120 },
          { type: 'text', content: 'Alte Rechn', topLeftX: 978, topLeftY: 539, bottomRightX: 1000, bottomRightY: 667 },
        ],
      }],
    };
    expect(lieferantVomRand('Alte Rechn', bloeckeDerAntwort(antwort))).toBe(true);
    expect(lieferantVomRand('Stadtwerke Musterstadt GmbH', bloeckeDerAntwort(antwort))).toBe(false);
    const blaetter = new Map([blatt('deck'), blatt('einzel', { lieferant: null })].map((b) => [b.id, b]));
    expect(bindeGleicheRechnung([['deck'], ['einzel']], blaetter)).toEqual([['deck', 'einzel']]);
  });

  it('Darf nicht: zwei verschiedene Lieferanten mit gleicher Nummer und gleichem Datum', () => {
    const blaetter = new Map([blatt('x'), blatt('y', { lieferant: 'Elektro Muster' })].map((b) => [b.id, b]));
    expect(bindeGleicheRechnung([['x'], ['y']], blaetter)).toEqual([['x'], ['y']]);
  });

  it('Darf nicht: die Nummer nur als Anfang einer laengeren', () => {
    expect(stehtAlsRechnungsnummer('1234', 'Rechnungsnummer: 123456')).toBe(false);
    expect(stehtAlsRechnungsnummer('123456', 'Rechnungsnummer: 123456 vom 16.01.2026')).toBe(true);
  });
});

describe('Durchsicht 1: Bescheid ohne Zahlung', () => {
  it('a: ein Messbetrag nur in der Rechtsbehelfsbelehrung einer Gemeindeseite bleibt Gebuehrenbescheid', () => {
    expect(istBescheidOhneZahlung('gebuehrenbescheid', ['Rechtsbehelfsbelehrung. Einwendungen gegen die Höhe des '
      + 'Grundsteuermessbetrags können nur gegen den Grundsteuermessbescheid des Finanzamts erhoben werden. '
      + 'Widerspruch binnen eines Monats.'])).toBe(false);
  });

  it('b: „keine Zahlung zu leisten“ mit Guthaben ohne Messbescheid bleibt Gebuehrenbescheid', () => {
    expect(istBescheidOhneZahlung('gebuehrenbescheid', ['Abwassergebühren 2025. Aufgrund der geleisteten '
      + 'Vorauszahlungen ist keine Zahlung zu leisten. Guthaben 312,40 EUR wird verrechnet.'])).toBe(false);
    expect(istBescheidOhneZahlung('gebuehrenbescheid', ['Aufgrund dieses Bescheides ist keine Zahlung zu leisten.'])).toBe(false);
  });

  it('„zu zahlen“ allein ist keine Faelligkeit; jede Seite des Messbescheids', () => {
    expect(istBescheidOhneZahlung('gebuehrenbescheid', ['Die Grundsteuer ist nicht an die Finanzkasse, sondern an die '
      + 'Gemeinde zu zahlen. Der Steuermessbetrag wird nicht']))
      .toBe(true);
    expect(istBescheidOhneZahlung('gebuehrenbescheid', ['Finanzamt Muster\nwird der Grundsteuermessbetrag auf den 1.1.2025 festgesetzt auf 112,39 €']))
      .toBe(true);
    expect(istBescheidOhneZahlung('gebuehrenbescheid', ['Finanzamt Muster. Die Frist für die Einlegung eines Einspruchs beträgt einen Monat. '
      + 'Die Gemeinde erhebt die Grundsteuer nach dem neuen Messbetrag.'])).toBe(true);
  });

  it('Faelligkeit mit Datum, „faellig am“, „Faelligkeit:“, „zahlbar bis“', () => {
    const mess = 'Bescheid über den Grundsteuermessbetrag, festgesetzt auf 112,39 €.';
    for (const f of ['Fälligkeit: 15.02.2026', 'fällig am 15.02.', 'zahlbar bis 15.02.2026', 'zum Fälligkeitstag 30.01.2026']) {
      expect(istBescheidOhneZahlung('gebuehrenbescheid', [`${mess} ${f}`]), f).toBe(false);
    }
  });

  it('ohne Textmodell steht die Regel an der Einordnung und haelt die Art fuer den zweiten Durchgang fest', async () => {
    const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(32).fill(0)]);
    const modell: Modellaufruf = async () => ({
      rohantwort: { pages: [{ markdown: 'Bescheid über den Grundsteuermessbetrag\nAufgrund dieses Bescheides ist keine Zahlung '
        + 'an das Finanzamt zu leisten. Steuermessbetrag 112,39 €' }] },
      gelesen: { dokumentart: 'gebuehrenbescheid', begruendung_fundstelle: null, anmerkung: null },
    });
    const v = await ordneEin(PNG, 'bescheid.png', modell);
    expect(v.einordnung?.dokumentart).toBe('informationsblatt');
    expect(v.zustand.weiche?.art).toBe('informationsblatt');
    expect(v.zustand.feste?.art).toBe('informationsblatt');
  });
});

// --- Durchsicht 2 zu A2 (ADR 0492, Folgen 2026-11-12) -------------------------------

describe('Durchsicht 2: ein Bescheid der Gemeinde wird nie Informationsblatt', () => {
  const f = (t: string) => istBescheidOhneZahlung('gebuehrenbescheid', [t]);

  it.each([
    'Grundsteuerbescheid 2026. Grundsteuermessbetrag 112,39 € Steuersatz 400 v. H. Jahressteuer 449,56 €. Zahlung vierteljährlich.',
    'Grundsteuer 2026: Der Grundsteuermessbetrag beträgt 112,39 €. Die Grundsteuer von 449,56 € wird per Lastschrift eingezogen.',
    'Rechtsbehelfsbelehrung: Gegen diesen Bescheid kann Einspruch erhoben werden. Der Messbetrag ist festgesetzt durch das Finanzamt.',
    'Grundsteuer 2026, Messbetrag 112,39 €, Hebesatz 400 %. Die Grundsteuer beträgt 449,56 €. Durch die Vorauszahlungen ist keine Zahlung zu leisten.',
    'Änderungsbescheid Grundsteuer. Der Messbetrag ist unverändert. Es ist keine Zahlung zu leisten. Hebesatz 400 %. Jahresbetrag 449,56 €.',
    'Rechtsbehelf: Gegen den Messbetrag (festgesetzt vom Finanzamt, Einspruch dort) ist hier kein Rechtsbehelf möglich.',
  ])('%s', (t) => {
    expect(f(t)).toBe(false);
  });

  it.each([
    'Der Betrag ist zu entrichten.', 'Der Betrag ist zahlbar in vier Raten.', 'Zahlungstermin siehe Anlage.', 'Der Betrag wird abgebucht.',
    'Die Grundsteuer wird zum 15.02. fällig.', 'Fälligkeiten: 15.02., 15.05., 15.08., 15.11.', 'Fälligkeitstermine 15.02.2026 15.05.2026',
    'fällig jeweils zum 15.02.', 'Fällig: 15.02.',
  ])('Faelligkeit „%s“ haelt auch den Messbescheid', (z) => {
    expect(f(`Finanzamt Muster. Der Grundsteuermessbetrag wird auf 112,39 € festgesetzt. ${z}`)).toBe(false);
    expect(f('Finanzamt Muster. Der Grundsteuermessbetrag wird auf 112,39 € festgesetzt.')).toBe(true);
  });
});

describe('Durchsicht 2: Art und Antwort des Modells', () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(32).fill(0)]);
  const modell: Modellaufruf = async () => ({
    rohantwort: { pages: [{ markdown: 'Finanzamt Muster\nBescheid über den Grundsteuermessbetrag\nAufgrund dieses Bescheides ist keine '
      + 'Zahlung an das Finanzamt zu leisten. Steuermessbetrag 112,39 €' }] },
    gelesen: { dokumentart: 'gebuehrenbescheid', begruendung_fundstelle: null, anmerkung: null },
  });
  const textmodell = async () => ({
    dokumentart: 'gebuehrenbescheid', absender_rolle: 'behoerde', empfaenger_rolle: 'vermieter',
    kostenaufstellung: false, aenderung_ab_stichtag: false, objekt_anschrift: null, begruendung: 'Bescheid',
  });

  it('mit und ohne Textmodell dieselbe Art fuer die Grenzen, und die Antwort des Modells bleibt daneben', async () => {
    const ohne = await ordneEin(PNG, 'a.png', modell);
    const mit = await ordneEin(PNG, 'a.png', modell, null, textmodell);
    expect(artFuerGrenzen(ohne.einordnung)).toBe('informationsblatt');
    expect(artFuerGrenzen(mit.einordnung)).toBe('informationsblatt');
    expect(artDerEinordnung(mit.einordnung)).toBe('informationsblatt');
    expect(ohne.einordnung?.dokumentart_modell).toBe('gebuehrenbescheid');
    expect(mit.einordnung?.textmodell?.dokumentart).toBe('gebuehrenbescheid');
    expect(mit.einordnung?.textmodell?.vor_bescheidregel).toBe('gebuehrenbescheid');
  });
});

describe('Durchsicht 2: Kopfzeitraum, Lieferant, Nummer', () => {
  const kopf = { leistungszeitraum: { von: '2025-01-01', bis: '2025-12-31', fundstelle: 'Jahresbescheid für 2025' } };
  const mit = (wortlaut: string) => mitKopfzeitraum({
    entwurf: {
      objekt_id: null, lieferant: 'Stadt', rechnungsnummer: null, rechnungsdatum: '2025-02-01', zahlungsdatum: null,
      bezahlt_im_jahr: null, bruttobetrag_cent: 100, nettobetrag_cent: null, notiz: null,
      positionen: [{
        kostenart_code: 'grundsteuer', betrag_cent: 100, leistungszeitraum_von: null, leistungszeitraum_bis: null,
        umlageschluessel: null, einheit_id: null, betraege_je_einheit: [],
      }],
    },
    zeilen: [{ wortlaut, fundstelle: `${wortlaut} 1,00`, warum: null, kandidaten: [], betrag_aus: 'zeile' }],
  } as Pick<Belegvorbelegung, 'entwurf' | 'zeilen'>, kopf).entwurf.positionen[0].leistungszeitraum_von;

  it.each(['Wartung 01.01.-30.06.', 'Entgelt 1.1. bis 30.6.', 'Q3 Gebühr', '2. Hj. Wartung', 'KW 12 Reinigung'])('„%s“ ohne Kopfzeitraum', (w) => {
    expect(mit(w)).toBeNull();
  });

  it.each(['Grundsteuer B 1/2 Zoll Ventil', 'Abfallgebühr 1/10 Anteil', 'Müllgebühr Restmülltonne 120 l'])('„%s“ mit Kopfzeitraum', (w) => {
    expect(mit(w)).toBe('2025-01-01');
  });

  it('Anrede, Verwaltung, Bankverbindung, Ort und Anschriftfeld werden nie Lieferant aus zwei Stellen', () => {
    const zwei = (a: string, b: string) => [block(a), block(b, kasten(10, 40, 50, 2))];
    expect(quelleDesLieferanten('Herr', stelle(SCHWACH, { text: 'Herr' }), zwei('Herr\nMax Beispiel', 'Sehr geehrter Herr Beispiel'))).toBeNull();
    expect(quelleDesLieferanten('Hausverwaltung', stelle(SCHWACH, { text: 'Hausverwaltung' }), zwei('Hausverwaltung Meier', 'Ihre Hausverwaltung'))).toBeNull();
    expect(quelleDesLieferanten('Bankverbindung', stelle(SCHWACH, { text: 'Bankverbindung' }), zwei('Bankverbindung', 'Bankverbindung: DE12'))).toBeNull();
    const ort = [block('Stadt Musterstadt Kämmerei'), block('Max Beispiel\nMusterweg 1\n71065 Musterstadt', kasten(10, 30, 30, 6))];
    expect(istOrt('Musterstadt', ort)).toBe(true);
    expect(istOrt('71065 Musterstadt', [])).toBe(true);
    expect(istOrt('Stadt Musterstadt', ort)).toBe(false);
    expect(quelleDesLieferanten('Musterstadt', stelle(SCHWACH, { text: 'Stadt Musterstadt Kämmerei' }), ort)).toBeNull();
    const feld = [block('Max Beispiel'), block('Max Beispiel', kasten(10, 40, 50, 2))];
    expect(quelleDesLieferanten('Max Beispiel', stelle(SCHWACH, { text: 'Max Beispiel' }), feld)).toBe('blatt');
    expect(quelleDesLieferanten('Max Beispiel', stelle(SCHWACH, { text: 'Max Beispiel' }), feld, new Set(),
      { anschriftfeld: ['Herrn\nMax Beispiel\nMusterweg 1\n12345 Musterstadt'] })).toBeNull();
  });

  it('gleicherLieferant nur mit einem Wort ausserhalb der allgemeinen', () => {
    expect(gleicherLieferant('GmbH', 'Stadtwerke GmbH')).toBe(false);
    expect(gleicherLieferant('Co KG', 'Minol GmbH & Co KG')).toBe(false);
    expect(gleicherLieferant('Stadtwerke', 'Stadtwerke Musterstadt GmbH')).toBe(true);
  });

  it('die Nummer unter einem Tabellenkopf mit zwei Beschriftungen zaehlt nicht; in der Tabellenzeile schon', () => {
    expect(stehtAlsRechnungsnummer('10045678', 'Kundennummer Rechnungsnummer\n10045678 4711 16.01.2026')).toBe(false);
    expect(stehtAlsRechnungsnummer('4711', '| Rechnungsnummer | 4711 |')).toBe(true);
    expect(stehtAlsRechnungsnummer('4711', '**Rechnungsnummer:** 4711')).toBe(true);
    expect(stehtAlsRechnungsnummer('4711', 'Rechnungsnummer:\n4711')).toBe(true);
  });
});
