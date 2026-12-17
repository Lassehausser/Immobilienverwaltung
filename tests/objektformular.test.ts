import { describe, expect, it } from 'vitest';
import {
  alsObjektaenderung,
  ausObjekt,
  fehlendePflicht,
  flaechenhinweis,
  pflichtFehler,
  neueEinheitForm,
  neuesObjektForm,
  objektName,
  summeFlaeche,
  zahl,
} from '@/components/objektformular';
import type { Objekt } from '@/app/anbindung';

/* ===========================================================================
   Die reinen Funktionen des Objektformulars.

   **Warum diese Datei existiert.** Am 2026-09-13 hat eine Testsitzung vier
   gleiche Haeuser mit 16 statt 4 Wohnungen erzeugt. Der Fehler sass nicht in
   einer dieser Funktionen, sondern in der Naht zwischen zwei Dateien, fuer die
   es keinen Test gab: `ausObjekt` gab die Kennungen heraus, und eine zweite
   Umwandlung loeschte sie wieder. Der erste Fall unten ist die Zusicherung,
   die das gefangen haette.

   Es wird nichts gerendert und keine Datenbank gebraucht. Die Datei laeuft
   deshalb in jedem Lauf mit, nicht nur mit ISOLATIONSTEST=ja.
   =========================================================================== */

/** Ein gespeichertes Haus mit zwei Wohnungen, wie der Server es schickt. */
function beispielObjekt(): Objekt {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    bezeichnung: 'Musterweg 3',
    strasse: 'Musterweg',
    hausnummer: '3',
    plz: '80331',
    ort: 'München',
    heizungsart: 'fernwaerme',
    warmwasser_verbunden: true,
    verbrauchsanteil_heizung: 0.7,
    verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true,
    baujahr: 1978,
    ist_weg: false,
    miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: 'abfluss',
    wirtschaftsjahr_beginn_monat: 1,
    wirtschaftsjahr_beginn_tag: 1,
    einheiten: [
      {
        id: '22222222-2222-4222-8222-222222222222',
        objekt_id: '11111111-1111-4111-8111-111111111111',
        bezeichnung: 'EG links',
        etage: 'EG',
        wohnflaeche_m2: 72.5,
        zimmer: 3,
        nutzungsart: 'wohnen',
        miteigentumsanteil: null,
        wird_vermietet: true,
        hat_feuerstaette: false,
        mietverhaeltnisse: [],
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        objekt_id: '11111111-1111-4111-8111-111111111111',
        bezeichnung: '1. OG rechts',
        etage: '1. OG',
        wohnflaeche_m2: 107.5,
        zimmer: 4,
        nutzungsart: 'wohnen',
        miteigentumsanteil: null,
        wird_vermietet: true,
        hat_feuerstaette: false,
        mietverhaeltnisse: [],
      },
    ],
  };
}

describe('Der Rundlauf behaelt jede Kennung', () => {
  /* DIE Zusicherung. Geht sie verloren, verdoppelt die Einrichtung bei jedem
     Durchlauf ihren Bestand: ohne Kennung wird aus einer Aenderung eine
     Anlage. Genau das ist am 2026-09-13 passiert. */
  it('gibt die Wohnungskennungen unveraendert an die Aenderung weiter', () => {
    const o = beispielObjekt();
    const form = ausObjekt(o);

    const aenderung = alsObjektaenderung(form.objekt, form.einheiten);

    expect(aenderung.einheiten.map((e) => e.id)).toEqual([
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
    ]);
  });

  it('traegt die Hauskennung im Formular, nicht nur im Schluessel', () => {
    const o = beispielObjekt();

    const form = ausObjekt(o);

    /* `schluessel` ist der Schluessel im Formularzustand und darf auch ein im
       Browser erfundener Wert sein. `id` ist die Zeile in der Datenbank. Wer
       beides verwechselt, schickt ein PUT auf eine erfundene Kennung. */
    expect(form.objekt.id).toBe(o.id);
    expect(form.objekt.schluessel).toBe(o.id);
  });

  it('laesst die Kennung bei einem neuen Haus und einer neuen Wohnung leer', () => {
    expect(neuesObjektForm().id).toBeUndefined();
    expect(neueEinheitForm().id).toBeUndefined();
  });

  it('schickt fuer eine neue Wohnung keine Kennung mit', () => {
    const o = beispielObjekt();
    const form = ausObjekt(o);

    const aenderung = alsObjektaenderung(form.objekt, [
      ...form.einheiten,
      { ...neueEinheitForm('neu'), bezeichnung: 'DG', wohnflaeche: '40' },
    ]);

    expect(aenderung.einheiten).toHaveLength(3);
    expect(aenderung.einheiten[2].id).toBeUndefined();
  });

  it('behaelt die uebrigen Angaben unveraendert', () => {
    const o = beispielObjekt();

    const aenderung = alsObjektaenderung(ausObjekt(o).objekt, ausObjekt(o).einheiten);

    expect(aenderung.baujahr).toBe(1978);
    expect(aenderung.verbrauchsanteil_heizung).toBe(0.7);
    expect(aenderung.wirtschaftsjahr_beginn_monat).toBe(1);
    expect(aenderung.einheiten[0].wohnflaeche_m2).toBe(72.5);
    expect(aenderung.einheiten[1].bezeichnung).toBe('1. OG rechts');
  });
});

describe('Eine eingetippte Zahl, deutsch geschrieben', () => {
  it('nimmt das Komma als Dezimalzeichen', () => {
    expect(zahl('72,50')).toBe(72.5);
    expect(zahl('111')).toBe(111);
    expect(zahl('0,5')).toBe(0.5);
  });

  /* Bis zum 2026-09-14 wurde daraus `null`: `replace(",", ".")` trifft nur das
     erste Komma, und "1.240.00" ist keine Zahl. Seit ADR 0090 darf die
     Wohnflaeche fehlen — die Flaeche verschwand damit stumm, ohne Absage und
     ohne Mangel. */
  it('nimmt den Punkt als Tausendertrennung, wenn ein Komma dabei ist', () => {
    expect(zahl('1.240,00')).toBe(1240);
    expect(zahl('12.212,50')).toBe(12212.5);
    expect(zahl('1.234.567,89')).toBe(1234567.89);
  });

  it('faltet ohne Komma nur das reine Tausendermuster', () => {
    expect(zahl('1.240')).toBe(1240);
    expect(zahl('12.212')).toBe(12212);
    /* Zwei Nachkommastellen sind keine Tausendergruppe: das bleibt eine
       Dezimalzahl, damit eine englisch getippte Eingabe nicht verhundertfacht
       wird. */
    expect(zahl('1.24')).toBe(1.24);
    expect(zahl('72.5')).toBe(72.5);
  });

  it('gibt fuer Leeres null und fuer Unsinn null', () => {
    expect(zahl('')).toBeNull();
    expect(zahl('   ')).toBeNull();
    expect(zahl('65 qm')).toBeNull();
    expect(zahl('abc')).toBeNull();
  });

  it('zaehlt die Wohnflaechen mit derselben Regel zusammen', () => {
    const einheiten = [
      { ...neueEinheitForm('a'), wohnflaeche: '1.240,00' },
      { ...neueEinheitForm('b'), wohnflaeche: '72,50' },
      { ...neueEinheitForm('c'), wohnflaeche: '' },
    ];

    expect(summeFlaeche(einheiten)).toBe(1312.5);
  });
});

describe('Flaechen: ein Hinweis, keine Sperre', () => {
  /* Bis ADR 0123 stand hier die Umlageflaeche mit einer Rueckfrage bei
     Abweichung. Beides ist weg: der Nenner der Umlage ist die Summe der
     Wohnflaechen. Geblieben ist der Hinweis auf die unsinnig grosse Flaeche. */

  const wohnung = (wohnflaeche: string, s = 'w') => ({ ...neueEinheitForm(s), bezeichnung: 'W', wohnflaeche });

  it('weist eine grosse Wohnflaeche nicht ab, sondern weist darauf hin', () => {
    expect(flaechenhinweis(wohnung('72,50'))).toBeNull();
    expect(flaechenhinweis(wohnung('300'))).toBeNull();
    expect(flaechenhinweis(wohnung('12212'))).toContain('ungewöhnlich groß');
  });

  it('sagt nichts zu einer Wohnung ohne Flaeche', () => {
    expect(flaechenhinweis(wohnung(''))).toBeNull();
  });
});

describe('Die Gesamtflaeche wird nicht mehr geschickt', () => {
  /* Bis zum 2026-09-19 fuehrte die Aenderung `gesamtflaeche_m2`; der Server
     kennt das Feld seit ADR 0123 nicht mehr. */
  it('fuehrt weder Gesamtflaeche noch Abweichungsbestaetigung', () => {
    const o = { ...neuesObjektForm('h'), strasse: 'A', hausnummer: '1' };
    const einheiten = [{ ...neueEinheitForm('w'), bezeichnung: 'W', wohnflaeche: '72,50' }];
    const a = alsObjektaenderung(o, einheiten) as Record<string, unknown>;

    expect('gesamtflaeche_m2' in a).toBe(false);
    expect('flaechenabweichung_bestaetigt' in a).toBe(false);
  });
});

describe('Die Pflichtfelder der Maske sind die des Servers', () => {
  /* Pflicht ist seit ADR 0123 genau die Anschrift. Die Gesamtflaeche war bis
     zum 2026-09-19 das fuenfte Feld. */
  it('verlangt die Anschrift und sonst nichts', () => {
    const leer = neuesObjektForm('h');
    expect(fehlendePflicht(leer)).toEqual(['strasse', 'hausnummer', 'plz', 'ort']);
  });

  it('nennt die Felder in der Reihenfolge der Maske, damit der Sprung stimmt', () => {
    const o = { ...neuesObjektForm('h'), strasse: 'A', hausnummer: '1', plz: '80331' };
    expect(fehlendePflicht(o)).toEqual(['ort']);
  });

  it('ist zufrieden, wenn alles steht', () => {
    const o = {
      ...neuesObjektForm('h'), strasse: 'A', hausnummer: '1', plz: '80331', ort: 'München',
    };
    expect(fehlendePflicht(o)).toEqual([]);
    expect(pflichtFehler(o)).toEqual({});
  });

  it('gibt fuer jedes fehlende Feld einen Satz', () => {
    const fehler = pflichtFehler(neuesObjektForm('h'));
    expect(Object.keys(fehler)).toHaveLength(4);
    expect(fehler.ort).toBeTruthy();
  });
});

describe('Der Name des Hauses', () => {
  it('ist Strasse und Hausnummer', () => {
    const o = { ...neuesObjektForm('x'), strasse: 'Sollner Str.', hausnummer: '7' };
    expect(objektName(o)).toBe('Sollner Str. 7');
  });

  it('laesst weg, was fehlt, statt Leerzeichen zu hinterlassen', () => {
    expect(objektName({ strasse: 'Sollner Str.', hausnummer: '' })).toBe('Sollner Str.');
    expect(objektName({ strasse: '', hausnummer: '' })).toBe('');
  });
});
