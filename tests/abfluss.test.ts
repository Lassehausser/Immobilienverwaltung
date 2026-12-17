// Die eine Abfluss-Regel, ADR 0253, Issue #582; seit ADR 0355 (Issue #1034)
// mit dem Monat der Zahlung, dem Grenzmonat und dem Hinweis auf eine
// Rechnung, die nach ihrem Rechnungsdatum in ein anderes Jahr faellt.
//
// Rein: welches Abrechnungsjahr eine Rechnung beim Abflussprinzip traegt,
// wann sie einen Hinweis bekommt, und was eine neue Zahlungsangabe aus der
// gespeicherten macht. Ob die Regel an Berechnung, Pruefung, Entwurfsliste
// und Haken angeschlossen ist, misst tests/bezahlt-im-jahr.test.ts.

import { describe, expect, it } from 'vitest';
import {
  abflussjahr, abflussstelle, abrechnungsjahrVon, abrechnungszeitraum, alsMonat, faelltInDenZeitraum, istGrenzmonat,
  jahrDesZeitraums, leistungszeitraumDerLesung, leistungszeitraumDerZeilen, monatText, neueZahlungsangabe,
  rechnungInAnderemJahr, warnfristAb, zahlungNaheZeitraumende, zahlungsfrage, zahlungsmonate, zeitraumDerAngabe,
  type Zahlungsangabe,
} from '@/lib/abfluss';

const angabe = (teile: Partial<Zahlungsangabe> = {}): Zahlungsangabe => ({
  zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null, rechnungsdatum: null, ...teile,
});
const JAHR_2025 = { von: '2025-01-01', bis: '2025-12-31' };
const AB_AUGUST = { monat: 8, tag: 1 };
/** Das laufende Jahr ist in diesen Faellen 2026: angenommen wird 2000 bis 2027. */
const neu = (
  g: { zahlungsdatum: string | null; bezahltImMonat?: string | null; bezahltImJahr: number | null },
  e: Parameters<typeof neueZahlungsangabe>[1],
  beginn = { monat: 1, tag: 1 },
) => neueZahlungsangabe(g, e, beginn, 2026);

describe('Die Reihenfolge: Datum, sonst Jahr, sonst Rechnungsdatum', () => {
  it('das genaue Zahlungsdatum gewinnt', () => {
    const a = angabe({ zahlungsdatum: '2026-01-10', bezahltImJahr: 2025, rechnungsdatum: '2025-12-20' });
    expect(abflussstelle(a)).toEqual({ art: 'tag', tag: '2026-01-10', quelle: 'zahlungsdatum' });
    expect(abflussjahr(a)).toBe(2026);
  });

  it('ohne Datum das angegebene Jahr, auch gegen das Rechnungsdatum', () => {
    // Die Hausgeldabrechnung 2025, gestellt im Juni 2026, bezahlt 2025 (Testfall).
    const a = angabe({ bezahltImJahr: 2025, rechnungsdatum: '2026-06-20' });
    expect(abflussstelle(a)).toEqual({ art: 'jahr', jahr: 2025 });
    expect(faelltInDenZeitraum(a, JAHR_2025)).toBe(true);
  });

  it('ohne Datum und Jahr das Rechnungsdatum (Lasse: "a, deine Empfehlung")', () => {
    const a = angabe({ rechnungsdatum: '2026-08-06' });
    expect(abflussstelle(a)).toEqual({ art: 'tag', tag: '2026-08-06', quelle: 'rechnungsdatum' });
    expect(faelltInDenZeitraum(a, JAHR_2025)).toBe(false);
    expect(abflussjahr(a)).toBe(2026);
  });

  it('ohne jede Angabe unbekannt, nicht "nicht im Zeitraum"', () => {
    expect(abflussstelle(angabe())).toEqual({ art: 'unbekannt' });
    expect(abflussjahr(angabe())).toBeNull();
    expect(faelltInDenZeitraum(angabe(), JAHR_2025)).toBeNull();
  });

  it('ein Datum, das es nicht gibt, zaehlt nicht als Angabe', () => {
    expect(abflussstelle(angabe({ zahlungsdatum: '2025-02-30', bezahltImJahr: 2025 })))
      .toEqual({ art: 'jahr', jahr: 2025 });
    expect(abflussstelle(angabe({ rechnungsdatum: '10.07.2025' }))).toEqual({ art: 'unbekannt' });
  });
});

describe('Hausgeld und Messdienst: ohne Angabe der Leistungszeitraum', () => {
  const hausgeld = (teile: Partial<Zahlungsangabe> = {}) => angabe({
    belegart: 'hausgeldabrechnung', rechnungsdatum: '2026-06-20',
    leistungszeitraum: { von: '2025-01-01', bis: '2025-12-31' }, ...teile,
  });

  it('vor dem Rechnungsdatum (Lasse am 2026-10-02: "ja, Empfehlung")', () => {
    expect(abflussstelle(hausgeld())).toEqual({ art: 'zeitraum', von: '2025-01-01', bis: '2025-12-31' });
    expect(abflussjahr(hausgeld())).toBe(2025);
    expect(faelltInDenZeitraum(hausgeld(), JAHR_2025)).toBe(true);
  });

  it('aber nach Zahlungsdatum und angegebenem Jahr', () => {
    expect(abflussjahr(hausgeld({ bezahltImJahr: 2026 }))).toBe(2026);
    expect(abflussjahr(hausgeld({ zahlungsdatum: '2024-12-30' }))).toBe(2024);
  });

  it('nur bei diesen beiden Arten', () => {
    expect(abflussjahr(hausgeld({ belegart: 'rechnung' }))).toBe(2026);
    expect(abflussjahr(hausgeld({ belegart: 'messdienstabrechnung' }))).toBe(2025);
    expect(abflussjahr(hausgeld({ belegart: null }))).toBe(2026);
  });

  it('ohne Zeitraum das Rechnungsdatum, ohne beides unbekannt', () => {
    expect(abflussjahr(hausgeld({ leistungszeitraum: null }))).toBe(2026);
    expect(abflussstelle(hausgeld({ leistungszeitraum: null, rechnungsdatum: null }))).toEqual({ art: 'unbekannt' });
    expect(abflussjahr(hausgeld({ leistungszeitraum: { von: '2025-12-31', bis: '2025-01-01' } }))).toBe(2026);
  });

  it('ueber zwei Jahre: das Jahr mit den meisten Tagen, bei Gleichstand das spaetere', () => {
    expect(jahrDesZeitraums('2024-07-01', '2025-06-30')).toBe(2024); // 184 gegen 181
    expect(jahrDesZeitraums('2024-10-01', '2025-09-30')).toBe(2025); // 92 gegen 273
    expect(jahrDesZeitraums('2025-12-31', '2026-01-01')).toBe(2026); // 1 gegen 1
    expect(jahrDesZeitraums('2025-03-01', '2025-04-30')).toBe(2025);
    // Wirtschaftsjahr ab 1. August: 01.08.2024 bis 31.07.2025 ist genau 2024.
    expect(jahrDesZeitraums('2024-08-01', '2025-07-31', AB_AUGUST)).toBe(2024);
    expect(faelltInDenZeitraum(
      angabe({ belegart: 'messdienstabrechnung', leistungszeitraum: { von: '2024-08-01', bis: '2025-07-31' } }),
      { von: '2024-08-01', bis: '2025-07-31' },
    )).toBe(true);
  });

  it('der Zeitraum aus Kostenzeilen und aus der Lesung', () => {
    expect(leistungszeitraumDerZeilen([
      { leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-06-30' },
      { leistungszeitraum_von: '2025-03-01', leistungszeitraum_bis: '2025-12-31' },
    ])).toEqual({ von: '2025-01-01', bis: '2025-12-31' });
    expect(leistungszeitraumDerZeilen([])).toBeNull();
    expect(leistungszeitraumDerLesung({ form: 'messdienstabrechnung', von: '2025-01-01', bis: '2025-12-31' }))
      .toEqual({ von: '2025-01-01', bis: '2025-12-31' });
    expect(leistungszeitraumDerLesung({ form: 'rechnung', positionen: [{ von: '2025-01-01', bis: '2025-12-31' }, { von: null }] }))
      .toEqual({ von: '2025-01-01', bis: '2025-12-31' });
    expect(leistungszeitraumDerLesung(null)).toBeNull();
  });
});

describe('Das Abrechnungsjahr heisst nach seinem Beginn', () => {
  it('im Kalenderjahr ist es das Jahr des Tages', () => {
    expect(abrechnungsjahrVon('2025-01-01')).toBe(2025);
    expect(abrechnungsjahrVon('2025-12-31')).toBe(2025);
  });

  it('ab dem 1. August liegt der Maerz im Jahr davor', () => {
    expect(abrechnungsjahrVon('2025-03-15', AB_AUGUST)).toBe(2024);
    expect(abrechnungsjahrVon('2025-08-01', AB_AUGUST)).toBe(2025);
    // Und ein angegebenes Jahr 2024 faellt in den Zeitraum 01.08.2024 bis 31.07.2025.
    expect(faelltInDenZeitraum(angabe({ bezahltImJahr: 2024 }), { von: '2024-08-01', bis: '2025-07-31' }))
      .toBe(true);
  });
});

describe('Der Hinweis in den letzten 45 Tagen', () => {
  it('beginnt bei einem Kalenderjahr am 17. November', () => {
    expect(warnfristAb('2025-12-31')).toBe('2025-11-17');
  });

  it('greift ab dem 17. November, nicht am 16.', () => {
    expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: '2025-11-17' }), JAHR_2025)).toBe(true);
    expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: '2025-12-31' }), JAHR_2025)).toBe(true);
    expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: '2025-11-16' }), JAHR_2025)).toBe(false);
  });

  it('entfaellt mit genauem Zahlungsdatum, nicht mit einem Jahr', () => {
    expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: '2025-12-01', zahlungsdatum: '2026-01-05' }), JAHR_2025))
      .toBe(false);
    expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: '2025-12-01', bezahltImJahr: 2026 }), JAHR_2025))
      .toBe(true);
  });

  it('ohne Rechnungsdatum oder ausserhalb des Zeitraums gibt es keinen', () => {
    expect(zahlungNaheZeitraumende(angabe({ bezahltImJahr: 2025 }), JAHR_2025)).toBe(false);
    expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: '2026-01-02' }), JAHR_2025)).toBe(false);
  });

  it('keine der Unterlagen des Testlaufs liegt im Fenster', () => {
    // Rechnungsdaten aus dem Lauf vom 2026-10-02, Zeitraum 2025 und 2026.
    for (const tag of ['2026-06-20', '2025-01-08', '2026-08-06']) {
      expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: tag }), JAHR_2025)).toBe(false);
      expect(zahlungNaheZeitraumende(angabe({ rechnungsdatum: tag }), { von: '2026-01-01', bis: '2026-12-31' }))
        .toBe(false);
    }
  });
});

// Seit ADR 0355 traegt das Ergebnis auch den Monat (`bezahltImMonat`).
describe('Eine neue Zahlungsangabe', () => {
  const leer = { zahlungsdatum: null, bezahltImJahr: null };

  it('setzt das Jahr und laesst ein fehlendes Datum, wie es ist', () => {
    expect(neu({ zahlungsdatum: '2025-06-30', bezahltImJahr: null }, { bezahlt_im_jahr: 2025 }))
      .toEqual({ ok: true, zahlungsdatum: '2025-06-30', bezahltImMonat: null, bezahltImJahr: 2025 });
  });

  it('leert mit null, und nur das genannte Feld', () => {
    expect(neu({ zahlungsdatum: '2025-06-30', bezahltImJahr: 2025 }, { zahlungsdatum: null }))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: 2025 });
    expect(neu({ zahlungsdatum: '2025-06-30', bezahltImJahr: 2025 }, { zahlungsdatum: null, bezahlt_im_jahr: null }))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null });
  });

  it('ein Datum muss im angegebenen Jahr liegen', () => {
    const r = neu(leer, { bezahlt_im_jahr: 2025, zahlungsdatum: '2026-01-10' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.maengel).toEqual([
      'Das Zahlungsdatum 10.01.2026 liegt nicht im Abrechnungsjahr 2025, sondern im Abrechnungsjahr 2026. '
        + 'Ändern Sie das Jahr oder das Datum.',
    ]);
  });

  it('auch gegen das gespeicherte Jahr', () => {
    expect(neu({ zahlungsdatum: null, bezahltImJahr: 2025 }, { zahlungsdatum: '2026-01-10' }).ok)
      .toBe(false);
  });

  it('nach dem Wirtschaftsjahr des Objekts', () => {
    expect(neu(leer, { bezahlt_im_jahr: 2024, zahlungsdatum: '2025-03-15' }, AB_AUGUST).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_jahr: 2025, zahlungsdatum: '2025-03-15' }, AB_AUGUST).ok).toBe(false);
  });

  it('nimmt nur 2000 bis zum laufenden Jahr plus eins an (Durchsicht, Befund 2)', () => {
    expect(neu(leer, { bezahlt_im_jahr: 2027 }).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_jahr: 2000 }).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_jahr: 2052 })).toEqual({ ok: false, maengel: ['Das Jahr der Zahlung liegt nicht zwischen 2000 und 2027.'] });
    expect(neu(leer, { bezahlt_im_jahr: 1999 }).ok).toBe(false);
    expect(neu(leer, { zahlungsdatum: '2028-01-01' })).toEqual({
      ok: false, maengel: ['Das Zahlungsdatum 01.01.2028 liegt nicht zwischen 2000 und 2027.'],
    });
    // Das laufende Jahr kommt vom Aufrufer: in 2051 ist 2052 zulaessig.
    expect(neueZahlungsangabe(leer, { bezahlt_im_jahr: 2052 }, { monat: 1, tag: 1 }, 2051).ok).toBe(true);
  });

  it('weist ein Jahr ab, das keines ist, und ein Datum, das es nicht gibt', () => {
    for (const jahr of [25, 2025.5, '2025', 3000]) {
      expect(neu(leer, { bezahlt_im_jahr: jahr }).ok).toBe(false);
    }
    const r = neu(leer, { zahlungsdatum: '2025-02-30' });
    expect(r).toEqual({ ok: false, maengel: ['Das Zahlungsdatum ist kein Datum.'] });
  });

  it('ohne Feld bleibt alles, wie es ist', () => {
    expect(neu({ zahlungsdatum: '2025-06-30', bezahltImJahr: 2025 }, {}))
      .toEqual({ ok: true, zahlungsdatum: '2025-06-30', bezahltImMonat: null, bezahltImJahr: 2025 });
  });
});

// --- ADR 0355: der Monat der Zahlung -----------------------------------------
//
// Die Daten und Betraege der Faelle stammen aus dem Testlauf vom 2026-10-12
// (Issue #1034), ohne Namen: ein Objekt mit Wirtschaftsjahr ab 01.08., das
// nach dem Abflussprinzip abrechnet.

const AJ_2025 = { von: '2025-08-01', bis: '2026-07-31' };
const AB_15_AUGUST = { monat: 8, tag: 15 };

describe('Der Monat in der Reihenfolge (ADR 0355, Punkt 2)', () => {
  it('nach dem Datum, vor Jahr, Zeitraum und Rechnungsdatum', () => {
    expect(abflussstelle(angabe({ bezahltImMonat: '2025-08', zahlungsdatum: '2025-09-02' })))
      .toEqual({ art: 'tag', tag: '2025-09-02', quelle: 'zahlungsdatum' });
    expect(abflussstelle(angabe({ bezahltImMonat: '2025-08', bezahltImJahr: 2024, rechnungsdatum: '2025-01-08' })))
      .toEqual({ art: 'monat', monat: '2025-08' });
    // Auch vor dem Zeitraum einer Hausgeldabrechnung.
    expect(abflussjahr(angabe({
      bezahltImMonat: '2026-02', belegart: 'hausgeldabrechnung', leistungszeitraum: { von: '2025-01-01', bis: '2025-12-31' },
    }))).toBe(2026);
  });

  it('der Bescheid vom 08.01.2025: ohne Angabe 2024/25, mit „August 2025“ 2025/26', () => {
    const bescheid = angabe({ rechnungsdatum: '2025-01-08' });
    expect(abflussjahr(bescheid, AB_AUGUST)).toBe(2024);
    expect(zeitraumDerAngabe(bescheid, AB_AUGUST)).toEqual({ von: '2024-08-01', bis: '2025-07-31' });
    expect(faelltInDenZeitraum(bescheid, AJ_2025)).toBe(false);
    const mitMonat = angabe({ rechnungsdatum: '2025-01-08', bezahltImMonat: '2025-08' });
    expect(abflussjahr(mitMonat, AB_AUGUST)).toBe(2025);
    expect(zeitraumDerAngabe(mitMonat, AB_AUGUST)).toEqual(AJ_2025);
    expect(faelltInDenZeitraum(mitMonat, AJ_2025)).toBe(true);
  });

  it('der Monat vor Beginn des Wirtschaftsjahrs gehoert ins Jahr davor', () => {
    expect(abflussjahr(angabe({ bezahltImMonat: '2025-07' }), AB_AUGUST)).toBe(2024);
    expect(faelltInDenZeitraum(angabe({ bezahltImMonat: '2025-07' }), AJ_2025)).toBe(false);
    expect(faelltInDenZeitraum(angabe({ bezahltImMonat: '2026-07' }), AJ_2025)).toBe(true);
  });

  it('der Schornsteinfeger vom 16.04.2026 faellt in 01.08.2025 bis 31.07.2026, nicht in 2026', () => {
    const a = angabe({ rechnungsdatum: '2026-04-16' });
    expect(abflussjahr(a, AB_AUGUST)).toBe(2025);
    expect(zeitraumDerAngabe(a, AB_AUGUST)).toEqual(AJ_2025);
    expect(abflussjahr(a)).toBe(2026);
  });

  it('liest den Monat als JJJJ-MM und wie die Datenbank ihn liefert', () => {
    expect(alsMonat('2025-08')).toBe('2025-08');
    expect(alsMonat('2025-08-01')).toBe('2025-08');
    for (const kein of ['2025-08-15', '2025-13', '2025-00', '08.2025', 202508, null, '1899-12']) {
      expect(alsMonat(kein)).toBeNull();
    }
    expect(monatText('2025-08')).toBe('August 2025');
    expect(abrechnungszeitraum(2025, AB_AUGUST)).toEqual(AJ_2025);
  });
});

describe('Der Grenzmonat (ADR 0355, Punkt 1)', () => {
  it('nur, wenn das Wirtschaftsjahr nicht am Monatsersten beginnt, und nur dessen Monat', () => {
    expect(istGrenzmonat('2025-08', AB_15_AUGUST)).toBe(true);
    expect(istGrenzmonat('2026-08', AB_15_AUGUST)).toBe(true);
    expect(istGrenzmonat('2025-09', AB_15_AUGUST)).toBe(false);
    expect(istGrenzmonat('2025-08', AB_AUGUST)).toBe(false);
    expect(istGrenzmonat('2025-01')).toBe(false);
  });

  it('„August 2025“ reicht bei Beginn am 15.08. nicht: es gilt die naechste Angabe', () => {
    const a = angabe({ bezahltImMonat: '2025-08', rechnungsdatum: '2025-07-20' });
    expect(abflussstelle(a, AB_15_AUGUST)).toEqual({ art: 'tag', tag: '2025-07-20', quelle: 'rechnungsdatum' });
    expect(abflussjahr(a, AB_15_AUGUST)).toBe(2024);
    expect(abflussjahr({ ...a, bezahltImJahr: 2025 }, AB_15_AUGUST)).toBe(2025);
    // Am Zeitraum selbst erkannt, ohne dass der Beginn mitgegeben wird.
    expect(faelltInDenZeitraum(a, { von: '2025-08-15', bis: '2026-08-14' })).toBe(false);
    expect(faelltInDenZeitraum(a, { von: '2024-08-15', bis: '2025-08-14' })).toBe(true);
    // Ohne Rechnungsdatum und Jahr: unbekannt, nicht geraten.
    expect(abflussjahr(angabe({ bezahltImMonat: '2025-08' }), AB_15_AUGUST)).toBeNull();
  });

  it('ein anderer Monat bei Beginn am 15.08. zaehlt ganz', () => {
    expect(abflussjahr(angabe({ bezahltImMonat: '2025-09' }), AB_15_AUGUST)).toBe(2025);
    expect(abflussjahr(angabe({ bezahltImMonat: '2025-07' }), AB_15_AUGUST)).toBe(2024);
  });
});

describe('Der Hinweis in den letzten 45 Tagen mit dem Monat (ADR 0355, Punkt 4)', () => {
  // Die Jahresrechnung Strom vom 31.07.2026, dem letzten Tag des Zeitraums.
  const strom = (teile: Partial<Zahlungsangabe> = {}) => angabe({ rechnungsdatum: '2026-07-31', ...teile });

  it('ohne Angabe: Hinweis', () => {
    expect(zahlungNaheZeitraumende(strom(), AJ_2025)).toBe(true);
  });

  it('„Juli 2026“ hebt ihn auf', () => {
    expect(zahlungNaheZeitraumende(strom({ bezahltImMonat: '2026-07' }), AJ_2025)).toBe(false);
    // Auch ein Monat im naechsten Jahr: dann ist geklaert, dass sie dort zaehlt.
    expect(zahlungNaheZeitraumende(strom({ bezahltImMonat: '2026-08' }), AJ_2025)).toBe(false);
  });

  it('„bezahlt im Jahr 2025“ hebt ihn weiter nicht auf', () => {
    expect(zahlungNaheZeitraumende(strom({ bezahltImJahr: 2025 }), AJ_2025)).toBe(true);
  });

  it('der Grenzmonat hebt ihn nicht auf', () => {
    const z = { von: '2025-08-15', bis: '2026-08-14' };
    const a = angabe({ rechnungsdatum: '2026-08-10', bezahltImMonat: '2026-08' });
    expect(zahlungNaheZeitraumende(a, z)).toBe(true);
    expect(zahlungNaheZeitraumende({ ...a, bezahltImMonat: '2026-09' }, z)).toBe(false);
  });
});

describe('Eine Rechnung, die nach ihrem Rechnungsdatum in ein anderes Jahr faellt (ADR 0355, Punkt 5)', () => {
  // Der Bescheid: Grundsteuer, Niederschlagswasser, Abfall, je Leistung 2025.
  const zeilen = [
    { leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' },
    { leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' },
    { leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' },
  ];
  const bescheid = (teile: Partial<Zahlungsangabe> = {}) => angabe({
    rechnungsdatum: '2025-01-08', belegart: 'gebuehrenbescheid', ...teile,
  });

  it('der Bescheid ohne Angabe faellt in 01.08.2024 bis 31.07.2025', () => {
    expect(rechnungInAnderemJahr(bescheid(), AJ_2025, zeilen)).toEqual({ von: '2024-08-01', bis: '2025-07-31' });
  });

  it('mit Monat, Datum oder Jahr nicht', () => {
    expect(rechnungInAnderemJahr(bescheid({ bezahltImMonat: '2025-08' }), AJ_2025, zeilen)).toBeNull();
    expect(rechnungInAnderemJahr(bescheid({ zahlungsdatum: '2025-08-15' }), AJ_2025, zeilen)).toBeNull();
    // Auch ein Jahr, das ihn woandershin legt: er ist dann ausdruecklich eingeordnet.
    expect(rechnungInAnderemJahr(bescheid({ bezahltImJahr: 2024 }), AJ_2025, zeilen)).toBeNull();
  });

  it('auch ein gespeicherter Grenzmonat ist eine Angabe: kein Hinweis (Durchsicht, Befund 1)', () => {
    // Bis zur Durchsicht kam er hier und sagte „Tragen Sie den Monat ein“,
    // obwohl einer eingetragen war. Nach dem Tag fragt die Seite.
    const z = { von: '2025-08-15', bis: '2026-08-14' };
    expect(rechnungInAnderemJahr(bescheid({ bezahltImMonat: '2025-08' }), z, zeilen)).toBeNull();
    expect(rechnungInAnderemJahr(bescheid(), z, zeilen)).toEqual({ von: '2024-08-15', bis: '2025-08-14' });
  });

  it('erst ab 30 Tagen der Leistung im Zeitraum (ADR 0355, Folgen vom 2026-10-14)', () => {
    // Der Bescheid liegt mit 153 Tagen in 2025/26.
    expect(rechnungInAnderemJahr(bescheid(), AJ_2025, zeilen)).not.toBeNull();
    // Die Jahresrechnung Strom, 31.07.2025 bis 30.07.2026, beruehrt 2024/25 an einem Tag.
    const strom = angabe({ rechnungsdatum: '2026-07-31', belegart: 'rechnung' });
    const stromzeile = [{ leistungszeitraum_von: '2025-07-31', leistungszeitraum_bis: '2026-07-30' }];
    expect(rechnungInAnderemJahr(strom, { von: '2024-08-01', bis: '2025-07-31' }, stromzeile)).toBeNull();
    // Die Grenze, beide Tage eingeschlossen: 29 Tage nein, 30 ja.
    const bis = (tag: string) => [{ leistungszeitraum_von: '2025-07-01', leistungszeitraum_bis: tag }];
    expect(rechnungInAnderemJahr(bescheid({ rechnungsdatum: '2025-07-10' }), AJ_2025, bis('2025-08-29'))).toBeNull();
    expect(rechnungInAnderemJahr(bescheid({ rechnungsdatum: '2025-07-10' }), AJ_2025, bis('2025-08-30')))
      .toEqual({ von: '2024-08-01', bis: '2025-07-31' });
  });

  it('nicht, wenn das Rechnungsdatum im Zeitraum liegt', () => {
    expect(rechnungInAnderemJahr(bescheid({ rechnungsdatum: '2025-09-01' }), AJ_2025, zeilen)).toBeNull();
  });

  it('nicht, wenn keine Kostenzeile den Zeitraum beruehrt', () => {
    const frueher = [{ leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31' }];
    expect(rechnungInAnderemJahr(bescheid(), AJ_2025, frueher)).toBeNull();
    expect(rechnungInAnderemJahr(bescheid(), AJ_2025, [])).toBeNull();
    expect(rechnungInAnderemJahr(bescheid(), AJ_2025, [{ leistungszeitraum_von: null, leistungszeitraum_bis: null }])).toBeNull();
  });

  it('auch nach dem Zeitraum: eine Rechnung vom 06.08.2026 ueber Leistung im Zeitraum', () => {
    expect(rechnungInAnderemJahr(bescheid({ rechnungsdatum: '2026-08-06' }), AJ_2025, zeilen))
      .toEqual({ von: '2026-08-01', bis: '2027-07-31' });
  });

  it('nicht bei Hausgeld und Messdienst', () => {
    for (const belegart of ['hausgeldabrechnung', 'messdienstabrechnung']) {
      expect(rechnungInAnderemJahr(bescheid({ belegart, rechnungsdatum: '2026-09-14' }), AJ_2025, zeilen)).toBeNull();
    }
  });

  it('ohne Rechnungsdatum nicht: dann haelt die Abrechnung an (Punkt 3)', () => {
    expect(rechnungInAnderemJahr(bescheid({ rechnungsdatum: null }), AJ_2025, zeilen)).toBeNull();
  });
});

describe('Die Monate zur Wahl (ADR 0355, Punkt 1; #1191)', () => {
  it('ein Jahr vor dem ersten Leistungstag bis zum laufenden Monat (Sollwert 1)', () => {
    const monate = zahlungsmonate(AB_AUGUST, { rechnungsdatum: null, leistungAb: '2025-09-08' }, '2026-10');
    expect(monate[0].monat).toBe('2024-09');
    expect(monate.at(-1)?.monat).toBe('2026-10');
    expect(monate).toHaveLength(26);
    expect(monate.find((m) => m.monat === '2025-07')).toEqual({ monat: '2025-07', von: '2024-08-01', bis: '2025-07-31', grenzmonat: false });
    expect(monate.find((m) => m.monat === '2025-08')).toEqual({ monat: '2025-08', ...AJ_2025, grenzmonat: false });
  });

  it('eine im Voraus bezahlte Jahresrechnung: Dezember vor der Leistung ist waehlbar (Sollwert 2)', () => {
    const monate = zahlungsmonate(AB_AUGUST, { rechnungsdatum: '2025-12-10', leistungAb: '2026-01-01' }, '2026-10');
    expect(monate.map((m) => m.monat)).toContain('2025-12');
    expect(monate[0].monat).toBe('2025-01');
  });

  it('ohne Leistungstag vom Rechnungsdatum, nie nach dem laufenden Monat', () => {
    const monate = zahlungsmonate(AB_AUGUST, { rechnungsdatum: '2025-01-08' }, '2026-10');
    expect(monate[0].monat).toBe('2024-01');
    expect(monate.at(-1)?.monat).toBe('2026-10');
  });

  it('nie vor Januar 2000', () => {
    expect(zahlungsmonate(null, { rechnungsdatum: '2000-05-01' }, '2026-10')[0].monat).toBe('2000-01');
  });

  it('ohne beides die 36 Monate bis zum laufenden, ebenso wenn der Anfang danach laege', () => {
    const monate = zahlungsmonate(AB_AUGUST, { rechnungsdatum: null }, '2026-10');
    expect(monate).toHaveLength(36);
    expect(monate[0].monat).toBe('2023-11');
    expect(monate.at(-1)?.monat).toBe('2026-10');
    expect(zahlungsmonate(AB_AUGUST, { rechnungsdatum: '2028-03-01' }, '2026-10')).toHaveLength(36);
  });

  it('ein gespeicherter Monat ausserhalb des Fensters steht darin', () => {
    const monate = zahlungsmonate(AB_AUGUST, { rechnungsdatum: '2025-01-08', monat: '2019-03' }, '2026-10');
    expect(monate[0]).toEqual({ monat: '2019-03', von: '2018-08-01', bis: '2019-07-31', grenzmonat: false });
    expect(monate.map((m) => m.monat)).toContain('2026-10');
  });

  it('ohne Objekt ohne Zeitraum, im Grenzmonat ohne Zeitraum und als Grenzmonat', () => {
    expect(zahlungsmonate(null, { rechnungsdatum: '2025-01-08' }, '2026-10')[0])
      .toEqual({ monat: '2024-01', von: null, bis: null, grenzmonat: false });
    const ab15 = zahlungsmonate(AB_15_AUGUST, { rechnungsdatum: '2025-01-08' }, '2026-10');
    expect(ab15.find((m) => m.monat === '2025-08')).toEqual({ monat: '2025-08', von: null, bis: null, grenzmonat: true });
    expect(ab15.find((m) => m.monat === '2025-09')).toEqual({ monat: '2025-09', von: '2025-08-15', bis: '2026-08-14', grenzmonat: false });
    expect(ab15.filter((m) => m.grenzmonat).map((m) => m.monat)).toEqual(['2024-08', '2025-08', '2026-08']);
  });
});

describe('Die Frage zu einem Beleg', () => {
  it('ohne Angabe: wohin er nach dem Rechnungsdatum faellt, kein Monat vorbelegt', () => {
    const f = zahlungsfrage(angabe({ rechnungsdatum: '2026-04-16' }), AB_AUGUST, 'haus', true, '2026-10');
    expect(f).toMatchObject({
      gestellt: true, monat: null, grenzmonat: false, eingeordnet_nach: 'rechnungsdatum',
      zeitraum: AJ_2025, objekt_id: 'haus',
    });
    expect(f.monate.length).toBeGreaterThan(0);
  });

  it('mit Monat nach dem Monat, im Grenzmonat als Grenzmonat', () => {
    expect(zahlungsfrage(angabe({ bezahltImMonat: '2026-07' }), AB_AUGUST, 'haus', true, '2026-10'))
      .toMatchObject({ monat: '2026-07', eingeordnet_nach: 'monat', zeitraum: AJ_2025, grenzmonat: false });
    expect(zahlungsfrage(angabe({ bezahltImMonat: '2025-08', rechnungsdatum: '2025-07-20' }), AB_15_AUGUST, 'haus', true, '2026-10'))
      .toMatchObject({
        monat: '2025-08', grenzmonat: true, eingeordnet_nach: 'rechnungsdatum',
        zeitraum: { von: '2024-08-15', bis: '2025-08-14' },
      });
  });

  it('ohne Objekt kein Zeitraum, nur der Monat', () => {
    expect(zahlungsfrage(angabe({ bezahltImMonat: '2025-08' }), null, null, true, '2026-10'))
      .toMatchObject({ monat: '2025-08', zeitraum: null, objekt_id: null, grenzmonat: false });
  });

  it('nennt das Abrechnungsjahr der Leistung, fuer den Satz zum anderen Jahr (Sollwert 3)', () => {
    const f = zahlungsfrage(angabe({ rechnungsdatum: '2025-09-06', leistungszeitraum: { von: '2025-09-06', bis: '2025-09-06' } }), AB_AUGUST, 'haus', true, '2026-10');
    expect(f.leistung).toEqual(AJ_2025);
    expect(f.monate.find((m) => m.monat === '2026-07')?.von).toBe(AJ_2025.von);
    expect(f.monate.find((m) => m.monat === '2026-08')?.von).not.toBe(AJ_2025.von);
    expect(zahlungsfrage(angabe({ rechnungsdatum: '2025-09-06' }), null, null, true, '2026-10').leistung).toBeNull();
  });

  it('nicht gefragt: keine Monate zur Wahl, aber der Zeitraum', () => {
    const f = zahlungsfrage(angabe({ rechnungsdatum: '2026-04-16' }), AB_AUGUST, 'haus', false, '2026-10');
    expect(f.monate).toEqual([]);
    expect(f.zeitraum).toEqual(AJ_2025);
  });
});

describe('Eine neue Zahlungsangabe mit Monat (ADR 0355, Punkt 7)', () => {
  it('ein neu gewaehlter Monat ersetzt einen Tag in einem anderen Monat (#1191, Sollwert 5)', () => {
    const tag = { zahlungsdatum: '2025-09-03', bezahltImMonat: '2025-09', bezahltImJahr: null };
    expect(neu(tag, { bezahlt_im_monat: '2025-10' })).toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: '2025-10', bezahltImJahr: null });
    expect(neu(tag, { bezahlt_im_monat: '2025-09' })).toMatchObject({ ok: true, zahlungsdatum: '2025-09-03' });
    expect(neu(tag, { bezahlt_im_monat: '2025-10', zahlungsdatum: '2025-09-03' }).ok).toBe(false);
  });

  const leer = { zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null };

  it('setzt den Monat, auch in der Form der Datenbank', () => {
    expect(neu(leer, { bezahlt_im_monat: '2025-08' }))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: '2025-08', bezahltImJahr: null });
    expect(neu(leer, { bezahlt_im_monat: '2025-08-01' })).toMatchObject({ ok: true, bezahltImMonat: '2025-08' });
  });

  it('ein neuer Monat ohne Jahr leert das gespeicherte Jahr', () => {
    expect(neu({ zahlungsdatum: null, bezahltImJahr: 2024 }, { bezahlt_im_monat: '2025-08' }, AB_AUGUST))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: '2025-08', bezahltImJahr: null });
  });

  it('ein Jahr ohne Monatsfeld ersetzt den gespeicherten Monat nur, wenn es ihm widerspricht (Nico an #1081)', () => {
    const gespeichert = { zahlungsdatum: null, bezahltImMonat: '2025-08', bezahltImJahr: null };
    // Die alte Maske schickt das Jahr, das sie zeigt: passt es, bleibt der
    // Monat, und das Jahr wird nicht dazu gespeichert.
    expect(neu(gespeichert, { bezahlt_im_jahr: 2025, zahlungsdatum: null }, AB_AUGUST))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: '2025-08', bezahltImJahr: null });
    // Ein schon gespeichertes, passendes Jahr bleibt.
    expect(neu({ ...gespeichert, bezahltImJahr: 2025 }, { bezahlt_im_jahr: 2025 }, AB_AUGUST))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: '2025-08', bezahltImJahr: 2025 });
    // Widerspricht es, faellt der Monat weg, und das Jahr gilt.
    expect(neu(gespeichert, { bezahlt_im_jahr: 2024 }, AB_AUGUST))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: 2024 });
    // Ohne Objekt nach dem Kalenderjahr: August 2025 liegt in 2025.
    expect(neu(gespeichert, { bezahlt_im_jahr: 2025 })).toMatchObject({ ok: true, bezahltImMonat: '2025-08', bezahltImJahr: null });
    expect(neu(gespeichert, { bezahlt_im_jahr: 2024 })).toMatchObject({ ok: true, bezahltImMonat: null, bezahltImJahr: 2024 });
    // Ein Grenzmonat passt zu beiden Jahren, die er beruehrt, zu keinem dritten.
    for (const jahr of [2024, 2025]) {
      expect(neu(gespeichert, { bezahlt_im_jahr: jahr }, AB_15_AUGUST))
        .toMatchObject({ ok: true, bezahltImMonat: '2025-08', bezahltImJahr: null });
    }
    expect(neu(gespeichert, { bezahlt_im_jahr: 2023 }, AB_15_AUGUST))
      .toMatchObject({ ok: true, bezahltImMonat: null, bezahltImJahr: 2023 });
    // Ein Jahr ausserhalb der Annahme bleibt ein Mangel, auch wenn ein Monat steht.
    expect(neu(gespeichert, { bezahlt_im_jahr: 2052 }, AB_AUGUST).ok).toBe(false);
    // Der alte Haken „aus“: keine Zahlungsangabe mehr.
    expect(neu({ ...gespeichert, bezahltImJahr: 2025 }, { bezahlt_im_jahr: null, zahlungsdatum: null }, AB_AUGUST))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null });
    // Mit beiden Feldern gilt der Rumpf, wie er ist.
    expect(neu(gespeichert, { bezahlt_im_jahr: 2025, bezahlt_im_monat: '2025-09' }, AB_AUGUST))
      .toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: '2025-09', bezahltImJahr: 2025 });
    expect(neu(gespeichert, { bezahlt_im_jahr: 2024, bezahlt_im_monat: '2025-08' }, AB_AUGUST).ok).toBe(false);
    // Im Grenzmonat nur eines der beiden Jahre.
    expect(neu(leer, { bezahlt_im_jahr: 2025, bezahlt_im_monat: '2025-08' }, AB_15_AUGUST).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_jahr: 2026, bezahlt_im_monat: '2025-08' }, AB_15_AUGUST)).toEqual({
      ok: false,
      maengel: ['Der Monat August 2025 liegt nicht im Abrechnungsjahr 2026, sondern im Abrechnungsjahr 2024 oder 2025. '
        + 'Ändern Sie das Jahr oder den Monat.'],
    });
  });

  it('ohne Monat im Rumpf bleibt der gespeicherte, mit null wird er geleert', () => {
    const gespeichert = { zahlungsdatum: null, bezahltImMonat: '2025-08', bezahltImJahr: null };
    expect(neu(gespeichert, { zahlungsdatum: '2025-08-20' })).toMatchObject({ ok: true, bezahltImMonat: '2025-08' });
    expect(neu(gespeichert, { bezahlt_im_monat: null })).toMatchObject({ ok: true, bezahltImMonat: null });
  });

  it('ein Datum muss im Monat liegen', () => {
    expect(neu(leer, { bezahlt_im_monat: '2025-08', zahlungsdatum: '2025-08-31' }).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_monat: '2025-08', zahlungsdatum: '2025-09-01' })).toEqual({
      ok: false,
      maengel: ['Das Zahlungsdatum 01.09.2025 liegt nicht im August 2025. Ändern Sie den Monat oder das Datum.'],
    });
    expect(neu({ ...leer, bezahltImMonat: '2025-08' }, { zahlungsdatum: '2025-07-31' }).ok).toBe(false);
  });

  it('Monat und Jahr, die sich widersprechen, sind ein Mangel, ausser im Grenzmonat', () => {
    expect(neu(leer, { bezahlt_im_monat: '2025-08', bezahlt_im_jahr: 2025 }, AB_AUGUST).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_monat: '2025-08', bezahlt_im_jahr: 2024 }, AB_AUGUST)).toEqual({
      ok: false,
      maengel: ['Der Monat August 2025 liegt nicht im Abrechnungsjahr 2024, sondern im Abrechnungsjahr 2025. '
        + 'Ändern Sie das Jahr oder den Monat.'],
    });
    expect(neu(leer, { bezahlt_im_monat: '2025-08', bezahlt_im_jahr: 2024 }, AB_15_AUGUST).ok).toBe(true);
  });

  it('nimmt Januar 2000 bis Dezember des laufenden Jahres plus eins an', () => {
    expect(neu(leer, { bezahlt_im_monat: '2000-01' }).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_monat: '2027-12' }).ok).toBe(true);
    expect(neu(leer, { bezahlt_im_monat: '2028-01' })).toEqual({
      ok: false, maengel: ['Der Monat der Zahlung liegt nicht zwischen Januar 2000 und Dezember 2027.'],
    });
    expect(neu(leer, { bezahlt_im_monat: '1999-12' }).ok).toBe(false);
    expect(neu(leer, { bezahlt_im_monat: '2025-08-15' }))
      .toEqual({ ok: false, maengel: ['Der Monat der Zahlung ist kein Monat.'] });
  });
});
