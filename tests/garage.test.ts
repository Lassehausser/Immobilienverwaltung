// Die Garage als eigene Einheit, ADR 0346: sie nimmt an keiner Verteilung
// teil. Dass die Abrechnung sie auslaesst, prueft tests/abrechnung-server.test.ts
// gegen die Datenbank; hier die Regel selbst.

import { describe, expect, it } from 'vitest';
import {
  alsGaragenmietverhaeltnis, bestandFuerVertrag, garagenAmEnde, garagenmaengel, istGarage, istGaragenvertrag, ohneGaragen,
  verbindungDerGarage, type EinheitFuerGarage,
} from '../lib/garage.ts';

describe('Die Garage', () => {
  it('ist eine Einheit mit der Nutzung garage', () => {
    expect(istGarage({ nutzungsart: 'garage' })).toBe(true);
    for (const n of ['wohnen', 'gewerbe', 'gemischt', null, undefined]) expect(istGarage({ nutzungsart: n })).toBe(false);
  });

  it('faellt aus den Einheiten, die an der Abrechnung teilnehmen, und nur sie', () => {
    const einheiten = [
      { id: 'eg', nutzungsart: 'wohnen' }, { id: 'g1', nutzungsart: 'garage' },
      { id: 'laden', nutzungsart: 'gewerbe' }, { id: 'og', nutzungsart: 'gemischt' },
    ];
    expect(ohneGaragen(einheiten).map((e) => e.id)).toEqual(['eg', 'laden', 'og']);
  });
});


// Namen und Anschriften erfunden. Der Fall aus dem Lauf vom 2026-10-08: der
// Mieter der Wohnung 03 in Haus B mietet dazu eine Garage (#937).
const WOHNUNG: EinheitFuerGarage = {
  id: 'w03', nutzungsart: 'wohnen',
  mietverhaeltnisse: [{ id: 'mv-w03', beginn: '2019-03-01', ende: null, mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] }],
};
const ANDERE: EinheitFuerGarage = {
  id: 'w04', nutzungsart: 'wohnen',
  mietverhaeltnisse: [{ id: 'mv-w04', beginn: '2020-01-01', ende: null, mieter: [{ vorname: 'Erika', nachname: 'Muster' }] }],
};
const GARAGE: EinheitFuerGarage = {
  id: 'g1', nutzungsart: 'garage',
  mietverhaeltnisse: [{ id: 'mv-g1', beginn: '2021-01-01', ende: null, mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] }],
};
const ZEIT = { beginn: '2021-05-01', ende: null };

describe('Die Verbindung eines Garagenvertrags (ADR 0346, Punkte 4 und 5)', () => {
  const verbindung = (mieter: { vorname: string | null; nachname: string | null }[], weiter: Partial<Parameters<typeof verbindungDerGarage>[0]> = {}) =>
    verbindungDerGarage({ mieter, mietzeit: ZEIT, einheiten: [WOHNUNG, ANDERE, GARAGE], offeneVertraege: [], ...weiter });

  it('verbindet mit dem einen Mietverhältnis desselben Mieters', () => {
    expect(verbindung([{ vorname: 'Karl', nachname: 'Beispiel' }])).toEqual({ art: 'verbunden', mietverhaeltnis_id: 'mv-w03', einheit_id: 'w03' });
  });

  it('nimmt den Anfangsbuchstaben, einen fehlenden Vornamen und vertauschte Namen (Frage 24)', () => {
    for (const m of [{ vorname: 'K.', nachname: 'Beispiel' }, { vorname: null, nachname: 'Beispiel' }, { vorname: 'Beispiel', nachname: 'Karl' }]) {
      expect(verbindung([m]).art).toBe('verbunden');
    }
  });

  it('verbindet nicht bei einem anderen Vornamen und nie mit einer Garage', () => {
    expect(verbindung([{ vorname: 'Hans', nachname: 'Beispiel' }])).toEqual({ art: 'keine' });
  });

  it('belegt bei zwei passenden keines vor', () => {
    const zweite: EinheitFuerGarage = { ...ANDERE, mietverhaeltnisse: [{ ...ANDERE.mietverhaeltnisse[0], mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] }] };
    const v = verbindung([{ vorname: 'Karl', nachname: 'Beispiel' }], { einheiten: [WOHNUNG, zweite] });
    expect(v.art).toBe('mehrere');
  });

  it('nimmt eine Wohnung, deren Mietzeit die der Garage berührt, auch wenn die Garage früher beginnt (Frage 27)', () => {
    expect(verbindung([{ vorname: 'Karl', nachname: 'Beispiel' }], { mietzeit: { beginn: '2018-01-01', ende: null } }).art).toBe('verbunden');
    expect(verbindung([{ vorname: 'Karl', nachname: 'Beispiel' }], { mietzeit: { beginn: '2010-01-01', ende: '2015-12-31' } })).toEqual({ art: 'keine' });
  });

  it('wartet auf den offenen Vertrag der Wohnung desselben Mieters (Frage 25)', () => {
    const v = verbindung([{ vorname: 'Otto', nachname: 'Nachbar' }], { offeneVertraege: [{ id: 'v9', mieter: [{ vorname: 'Otto', nachname: 'Nachbar' }] }] });
    expect(v).toEqual({ art: 'wartet', vertrag_id: 'v9' });
  });

  it('wartet nicht auf einen Vertrag, wenn schon ein passendes Mietverhältnis da ist', () => {
    const v = verbindung([{ vorname: 'Karl', nachname: 'Beispiel' }], { offeneVertraege: [{ id: 'v9', mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] }] });
    expect(v.art).toBe('verbunden');
  });

  it('ist ohne passendes Mietverhältnis und ohne offenen Vertrag ohne Verbindung (Nachbar, #981)', () => {
    expect(verbindung([{ vorname: 'Otto', nachname: 'Nachbar' }])).toEqual({ art: 'keine' });
  });
});

describe('Das Mietverhältnis eines Garagenvertrags (Punkte 2 und 3)', () => {
  const mv = {
    beginn: '2021-05-01', vorauszahlungen: [{ gueltig_ab: '2021-05-01', betriebskosten_cent: 1000, heizkosten_cent: 0 }],
    personenzahlen: [{ gueltig_ab: '2021-05-01', personen_hundertstel: 100 }], mietsachen: [],
  };

  it('legt ohne Vorauszahlung und Personenzahl an, die Pauschale als Sache ab Beginn', () => {
    const g = alsGaragenmietverhaeltnis(mv, 1000);
    expect(g.vorauszahlungen).toEqual([]);
    expect(g.personenzahlen).toEqual([]);
    expect(g.mietsachen).toEqual([{ art_code: 'betriebskostenpauschale', bezeichnung: null, betraege: [{ gueltig_ab: '2021-05-01', betrag_cent: 1000 }] }]);
  });

  it('ohne Pauschale sind die Nebenkosten in der Miete enthalten', () => {
    expect(alsGaragenmietverhaeltnis(mv, null).mietsachen).toEqual([]);
    expect(alsGaragenmietverhaeltnis(mv, 0).mietsachen).toEqual([]);
  });

  it('prüft die Form der Angaben zur Garage', () => {
    expect(garagenmaengel(undefined, false)).toEqual([]);
    expect(garagenmaengel({ verbunden_mit: null, betriebskostenpauschale_cent: 1000 }, true)).toEqual([]);
    expect(garagenmaengel({ verbunden_mit: 'mv' }, false)).toHaveLength(1);
    expect(garagenmaengel({ betriebskostenpauschale_cent: -1 }, true)).toHaveLength(1);
    expect(garagenmaengel({ betriebskostenpauschale_cent: 10.5 }, true)).toHaveLength(1);
    expect(garagenmaengel({ verbunden_mit: 7 }, true)).toHaveLength(1);
  });
});

describe('Die Frage beim Ende der Wohnung (Punkt 6)', () => {
  const garagen = [{ id: 'mv-g1', verbunden_mit: 'mv-w03', beginn: '2021-05-01', ende: null }];

  it('fragt, wenn die Wohnung ein Ende bekommt und die Garage weiterläuft', () => {
    expect(garagenAmEnde([{ mietverhaeltnis_id: 'mv-w03', ende_alt: null, ende_neu: '2026-12-31' }], garagen))
      .toEqual([{ mietverhaeltnis_id: 'mv-w03', garage_id: 'mv-g1', ende: '2026-12-31' }]);
  });

  it('fragt nicht ohne neues oder früheres Ende, nicht bei einer früher endenden und nicht bei einer später beginnenden Garage', () => {
    expect(garagenAmEnde([{ mietverhaeltnis_id: 'mv-w03', ende_alt: null, ende_neu: null }], garagen)).toEqual([]);
    expect(garagenAmEnde([{ mietverhaeltnis_id: 'mv-w03', ende_alt: '2026-12-31', ende_neu: '2027-06-30' }], garagen)).toEqual([]);
    expect(garagenAmEnde([{ mietverhaeltnis_id: 'mv-w03', ende_alt: null, ende_neu: '2026-12-31' }], [{ ...garagen[0], ende: '2025-12-31' }])).toEqual([]);
    expect(garagenAmEnde([{ mietverhaeltnis_id: 'mv-w03', ende_alt: null, ende_neu: '2020-12-31' }], garagen)).toEqual([]);
  });
});

describe('Die Suche nach der Einheit eines Vertrags', () => {
  it('ein Garagenvertrag sieht nur Garagen, ein Wohnungsvertrag keine', () => {
    const objekte = [{ id: 'o', einheiten: [WOHNUNG, GARAGE] }];
    expect(bestandFuerVertrag(objekte, true)[0].einheiten.map((e) => e.id)).toEqual(['g1']);
    expect(bestandFuerVertrag(objekte, false)[0].einheiten.map((e) => e.id)).toEqual(['w03']);
  });

  /* **TF14 aus dem Testlauf vom 2026-10-22, Issue #1322.** Die Wohnung im EG
     rechts sieht die Gewerbeeinheit daneben nicht, und ein Gewerbevertrag
     keine Wohnung. Ohne gelesene Nutzung bleibt es bei Garage gegen den Rest. */
  it('sucht je gelesener Nutzung, nie ueber Wohnen und Gewerbe hinweg (TF14)', () => {
    const LADEN = { ...WOHNUNG, id: 'gew11', nutzungsart: 'gewerbe' };
    const OHNE = { ...WOHNUNG, id: 'alt', nutzungsart: null };
    const objekte = [{ id: 'o', einheiten: [WOHNUNG, LADEN, GARAGE, OHNE] }];
    expect(bestandFuerVertrag(objekte, false, 'wohnen')[0].einheiten.map((e) => e.id)).toEqual(['w03', 'alt']);
    expect(bestandFuerVertrag(objekte, false, 'gewerbe')[0].einheiten.map((e) => e.id)).toEqual(['gew11']);
    expect(bestandFuerVertrag(objekte, false, null)[0].einheiten.map((e) => e.id)).toEqual(['w03', 'gew11', 'alt']);
    expect(bestandFuerVertrag(objekte, true, 'garage')[0].einheiten.map((e) => e.id)).toEqual(['g1']);
  });

  it('erkennt den Garagenvertrag an der gelesenen Nutzung', () => {
    expect(istGaragenvertrag({ nutzungsart: { wert: 'garage' } })).toBe(true);
    expect(istGaragenvertrag({ nutzungsart: { wert: 'wohnen' } })).toBe(false);
    expect(istGaragenvertrag({})).toBe(false);
  });
});
