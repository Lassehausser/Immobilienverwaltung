// Aus mehreren gelesenen Seiten wird eine Lesung.
//
// Der Anlass steht in ADR 0088: elf Aufnahmen eines Mietvertrags ergaben elf
// Lesungen, von denen zehn fast leer waren — zehnmal "kein Mieter mit
// Nachnamen" als schwerer Befund an Blaettern, mit denen alles stimmte.
//
// Die Zahlen hier sind die des Vertrags und des Erhoehungsschreibens vom
// 2026-09-11, an denen gemessen wurde.

import { describe, expect, it } from 'vitest';
import { verschmelzeSeiten, seitentexteAus, gelesenAus, type Seitenlesung } from '@/lib/beleg/seiten';

function seite(nr: number, gelesen: Record<string, unknown>): Seitenlesung {
  return { seite: nr, gelesen };
}

describe('Der Mietvertrag ueber elf Blaetter', () => {
  // Seite 1 traegt Parteien und Wohnung, Seite 3 die Miete, Seite 8 die
  // Kaution. Keine einzelne Seite traegt alles, und genau das ist der Punkt.
  const vertrag = [
    seite(1, {
      dokumentart: 'mietvertrag', anmerkung: null,
      vermieter: 'Erika und Max Mustermann GbR',
      mieter: [{ vorname: 'Beate', nachname: 'Frey', fundstelle: 'Beate Frey' }],
      objekt_strasse: 'Gruenleswiesen', objekt_hausnummer: '21',
      wohnflaeche_m2: '104', kaltmiete: null, kaution: null,
      umlagevereinbarung: [],
    }),
    seite(2, {
      dokumentart: 'mietvertrag', anmerkung: null,
      vermieter: null, mieter: [], objekt_strasse: null, objekt_hausnummer: null,
      wohnflaeche_m2: null, kaltmiete: null, kaution: null,
      umlagevereinbarung: [],
    }),
    seite(3, {
      dokumentart: 'mietvertrag', anmerkung: 'Die Zeile Wohnung ist handschriftlich.',
      vermieter: null, mieter: [], objekt_strasse: null, objekt_hausnummer: null,
      wohnflaeche_m2: null, kaltmiete: '900,00', kaution: null,
      umlagevereinbarung: [{ text: 'Betriebskosten nach BetrKV', fundstelle: null }],
    }),
    seite(8, {
      dokumentart: 'mietvertrag', anmerkung: null,
      vermieter: null, mieter: [], objekt_strasse: null, objekt_hausnummer: null,
      wohnflaeche_m2: null, kaltmiete: null, kaution: '1.800,00',
      umlagevereinbarung: [{ text: 'Gartenpflege', fundstelle: null }],
    }),
  ];

  it('traegt am Ende zusammen, was auf keinem einzelnen Blatt stand', () => {
    const { roh } = verschmelzeSeiten(vertrag);
    expect(roh.vermieter).toBe('Erika und Max Mustermann GbR');
    expect(roh.wohnflaeche_m2).toBe('104');
    expect(roh.kaltmiete).toBe('900,00');
    expect(roh.kaution).toBe('1.800,00');
  });

  it('haengt die Listen in Seitenreihenfolge aneinander', () => {
    const { roh } = verschmelzeSeiten(vertrag);
    expect(roh.mieter).toHaveLength(1);
    expect((roh.umlagevereinbarung as { text: string }[]).map((u) => u.text))
      .toEqual(['Betriebskosten nach BetrKV', 'Gartenpflege']);
  });

  it('sammelt die Anmerkungen mit ihrer Seite statt sie zu ueberschreiben', () => {
    const { roh } = verschmelzeSeiten(vertrag);
    expect(roh.anmerkung).toBe('Seite 3: Die Zeile Wohnung ist handschriftlich.');
  });

  it('meldet keinen Widerspruch, wo nur eine Seite etwas sagt', () => {
    expect(verschmelzeSeiten(vertrag).widersprueche).toEqual([]);
  });

  it('nimmt die Blaetter in der richtigen Reihenfolge, auch verkehrt herum uebergeben', () => {
    const { roh } = verschmelzeSeiten([...vertrag].reverse());
    expect(roh.vermieter).toBe('Erika und Max Mustermann GbR');
    expect((roh.umlagevereinbarung as { text: string }[]).map((u) => u.text))
      .toEqual(['Betriebskosten nach BetrKV', 'Gartenpflege']);
  });
});

describe('Wenn zwei Seiten dasselbe Feld verschieden nennen', () => {
  const zwei = [
    seite(1, { dokumentart: 'rechnung', lieferant: 'Konzmann Haustechnik GmbH', bruttobetrag: '345,20' }),
    seite(2, { dokumentart: 'rechnung', lieferant: 'Stadtwerke Stuttgart', bruttobetrag: '345,20' }),
  ];

  it('nimmt die fruehere Seite und meldet die spaetere als verworfen', () => {
    const { roh, widersprueche } = verschmelzeSeiten(zwei);
    expect(roh.lieferant).toBe('Konzmann Haustechnik GmbH');
    expect(widersprueche).toHaveLength(1);
    expect(widersprueche[0].feld).toBe('lieferant');
    expect(widersprueche[0].genommen).toBe('Konzmann Haustechnik GmbH');
    expect(widersprueche[0].verworfen).toEqual([{ seite: 2, wert: 'Stadtwerke Stuttgart' }]);
  });

  it('schweigt, wo beide Seiten dasselbe sagen', () => {
    const { widersprueche } = verschmelzeSeiten(zwei);
    expect(widersprueche.map((w) => w.feld)).not.toContain('bruttobetrag');
  });

  it('uebergeht Schreibweise und Leerraum', () => {
    const { widersprueche } = verschmelzeSeiten([
      seite(1, { lieferant: 'Konzmann  Haustechnik GmbH' }),
      seite(2, { lieferant: 'konzmann haustechnik gmbh' }),
    ]);
    expect(widersprueche).toEqual([]);
  });

  it('sammelt mehrere Abweichungen in einem Eintrag je Feld', () => {
    const { widersprueche } = verschmelzeSeiten([
      seite(1, { lieferant: 'Eins' }), seite(2, { lieferant: 'Zwei' }), seite(3, { lieferant: 'Drei' }),
    ]);
    expect(widersprueche).toHaveLength(1);
    expect(widersprueche[0].verworfen).toHaveLength(2);
  });

  it('meldet die Dokumentart nie als Widerspruch', () => {
    // Welche Art vorliegt, ist beim Anschluss entschieden worden und nicht auf
    // Seite 7, wo nur das Kleingedruckte steht.
    const { roh, widersprueche } = verschmelzeSeiten([
      seite(1, { dokumentart: 'mietvertrag' }), seite(2, { dokumentart: 'sonstiges' }),
    ]);
    expect(roh.dokumentart).toBe('mietvertrag');
    expect(widersprueche).toEqual([]);
  });
});

describe('Was als leer gilt', () => {
  it('uebergeht eine blosse Beschriftung und nimmt den echten Wert', () => {
    // Gibt das Modell auf Seite 1 die Beschriftung statt des Werts zurueck,
    // darf sie den echten Wert von Seite 2 nicht verdraengen — und schon gar
    // nicht als Widerspruch gemeldet werden. Beurteilt wird das von
    // `nurBeschriftung` aus dem Feldverzeichnis, damit nicht zwei Stellen
    // verschieden entscheiden.
    const { roh, widersprueche } = verschmelzeSeiten([
      seite(1, { lieferant: 'Lieferant', kaltmiete: 'k.A.' }),
      seite(2, { lieferant: 'Konzmann Haustechnik GmbH', kaltmiete: '900,00' }),
    ]);
    expect(roh.lieferant).toBe('Konzmann Haustechnik GmbH');
    expect(roh.kaltmiete).toBe('900,00');
    expect(widersprueche).toEqual([]);
  });

  it('behaelt ein Feld, das auf keiner Seite steht, als null', () => {
    const { roh } = verschmelzeSeiten([seite(1, { mietende: null }), seite(2, { mietende: null })]);
    expect(roh).toHaveProperty('mietende', null);
  });

  it('kommt mit einer einzigen Seite aus', () => {
    const { roh, widersprueche } = verschmelzeSeiten([seite(1, { lieferant: 'Allein', positionen: [1] })]);
    expect(roh.lieferant).toBe('Allein');
    expect(roh.positionen).toEqual([1]);
    expect(widersprueche).toEqual([]);
  });

  it('kommt mit gar keiner Seite aus', () => {
    expect(verschmelzeSeiten([])).toEqual({ roh: { anmerkung: null }, widersprueche: [] });
  });
});

describe('Die Seitentexte aus einer abgelegten Rohantwort', () => {
  it('nimmt jede Seite mit Text', () => {
    expect(seitentexteAus({ pages: [{ markdown: 'Erste' }, { markdown: 'Zweite' }] }))
      .toEqual(['Erste', 'Zweite']);
  });

  it('uebergeht leere Seiten und kommt ohne Antwort aus', () => {
    expect(seitentexteAus({ pages: [{ markdown: '' }, {}, { markdown: 'Da' }] })).toEqual(['Da']);
    expect(seitentexteAus(null)).toEqual([]);
    expect(seitentexteAus({})).toEqual([]);
  });
});

describe('Das Gelesene aus einer abgelegten Rohantwort', () => {
  it('nimmt das Feld als Objekt', () => {
    expect(gelesenAus({ documentAnnotation: { lieferant: 'Konzmann' } })).toEqual({ lieferant: 'Konzmann' });
  });

  it('nimmt es auch als Zeichenkette, so wie der Anbieter es manchmal schickt', () => {
    expect(gelesenAus({ documentAnnotation: '{"lieferant":"Konzmann"}' })).toEqual({ lieferant: 'Konzmann' });
  });

  it('sagt null, wo nichts oder nichts Deutbares steht', () => {
    expect(gelesenAus(null)).toBeNull();
    expect(gelesenAus({})).toBeNull();
    expect(gelesenAus({ documentAnnotation: null })).toBeNull();
    expect(gelesenAus({ documentAnnotation: 'kein json' })).toBeNull();
    expect(gelesenAus({ documentAnnotation: '"nur ein text"' })).toBeNull();
  });
});

describe('Was auf zwei Blaettern wortgleich steht', () => {
  // Gemessen am 2026-09-11: das Erhoehungsschreiben nennt Beate Frey und Uwe
  // Fleischer auf beiden Seiten — im Anschriftenfeld und ueber den
  // Unterschriften. Die Vereinigung zaehlte vier Mieter.
  const brief = [
    seite(1, { mieter: [
      { vorname: 'Beate', nachname: 'Frey', fundstelle: 'Beate Frey und Uwe Fleischer' },
      { vorname: 'Uwe', nachname: 'Fleischer', fundstelle: 'Beate Frey und Uwe Fleischer' },
    ] }),
    seite(2, { mieter: [
      { vorname: 'Beate', nachname: 'Frey', fundstelle: 'Beate Frey' },
      { vorname: 'Uwe', nachname: 'Fleischer', fundstelle: 'Uwe Fleischer' },
    ] }),
  ];

  it('steht danach einmal da und nicht zweimal', () => {
    const { roh } = verschmelzeSeiten(brief);
    expect(roh.mieter).toHaveLength(2);
  });

  it('uebergeht dabei die Fundstelle, die je Blatt eine andere ist', () => {
    // Der Wert ist derselbe, der woertliche Ausschnitt nicht. Ohne diese
    // Ausnahme waere jeder Eintrag auf jedem Blatt ein neuer.
    const { roh } = verschmelzeSeiten(brief);
    expect((roh.mieter as { nachname: string; fundstelle: string }[])[0].fundstelle)
      .toBe('Beate Frey und Uwe Fleischer');
  });

  it('behaelt, was wirklich verschieden ist', () => {
    const { roh } = verschmelzeSeiten([
      seite(1, { positionen: [{ bezeichnung: 'Wartung', betrag: '100,00', fundstelle: 'a' }] }),
      seite(2, { positionen: [
        { bezeichnung: 'Wartung', betrag: '100,00', fundstelle: 'b' },
        { bezeichnung: 'Anfahrt', betrag: '100,00', fundstelle: 'c' },
      ] }),
    ]);
    expect((roh.positionen as { bezeichnung: string }[]).map((p) => p.bezeichnung))
      .toEqual(['Wartung', 'Anfahrt']);
  });

  it('haelt zwei Eintraege auseinander, die sich nur im Betrag unterscheiden', () => {
    const { roh } = verschmelzeSeiten([
      seite(1, { positionen: [{ bezeichnung: 'Arbeitsstunde', betrag: '50,00' }] }),
      seite(2, { positionen: [{ bezeichnung: 'Arbeitsstunde', betrag: '75,00' }] }),
    ]);
    expect(roh.positionen).toHaveLength(2);
  });

  it('kommt mit einfachen Werten in der Liste aus', () => {
    const { roh } = verschmelzeSeiten([
      seite(1, { schluessel: ['wohnflaeche', 'personen'] }),
      seite(2, { schluessel: ['personen', 'verbrauch'] }),
    ]);
    expect(roh.schluessel).toEqual(['wohnflaeche', 'personen', 'verbrauch']);
  });
});
