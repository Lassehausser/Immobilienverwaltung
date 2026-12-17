// Was nicht auf dem Blatt steht, gilt nicht als gelesen. ADR 0363, Issue #1038.
//
// Die Faelle sind dem Testlauf vom 2026-10-12 nachgebaut, mit erfundenen
// Namen und Nummern: die Aufstellung eines Hausmeisterdienstes, die
// Rechnung eines Messdienstes ueber Rauchwarnmelder, der Bescheid einer Stadt,
// eine Haftpflichtversicherung mit Makler und ein Schornsteinfeger mit
// Web-Adresse im Logo. Rein, ohne Datenbank und ohne Modell.

import { describe, expect, it } from 'vitest';
import { betraegeImText, engAmBlatt, istAufstellung } from '../am-blatt.ts';
import { pruefe, type RohBeleg } from '../pruefung.ts';
import { lieferantVomBlatt, ohneWebadresse, traegtUeberZusatz } from '../../lieferant.ts';
import { vorbelegungAus, type Belegkopf } from '../../belegvorbelegung.ts';

function roh(teil: Partial<RohBeleg>): RohBeleg {
  return {
    dokumentart: 'rechnung',
    lieferant: 'Beispiel Hausdienst',
    lieferant_fundstelle: 'Beispiel Hausdienst',
    rechnungsnummer: null,
    rechnungsdatum: null,
    bruttobetrag: null,
    nettobetrag: null,
    ust_satz: null,
    positionen: [],
    anmerkung: null,
    ...teil,
  };
}

// Die Aufstellung: neun Einsaetze, sechs Nummern, sieben Daten im Original;
// hier vier Zeilen, drei Nummern, vier Daten. Keine Bezeichnung je Zeile,
// keine Steuer.
const AUFSTELLUNG = [
  '# Einsätze Beispiel Hausdienst für Betriebskostenabrechnung im Zeitraum 01.08.2025 – 31.07.2026',
  '',
  '| Re-Nr. | Re.-Datum | Einsatzdatum | Rechnungsbetrag brutto | enthaltene Lohnkosten |',
  '|---|---|---|---|---|',
  '| 2025-101 | 19.10.25 | 08.09.25 | 95,20 € | 71,40 € |',
  '| 2025-114 | 02.12.25 | 10.11.25 | 95,20 € | 71,40 € |',
  '| 2025-114 | 03.12.25 | 24.11.25 | 95,20 € | 71,40 € |',
  '| 2026-007 | 31.05.26 | 28.05.26 | 95,20 € | 71,40 € |',
  '',
  'Summe 380,80 €',
].join('\n');

describe('Eine Aufstellung mehrerer Rechnungen (Punkt 1)', () => {
  const gelesen = roh({
    rechnungsnummer: '2025-101',
    rechnungsnummer_fundstelle: 'Re-Nr. 2025-101',
    rechnungsdatum: '2025-10-19',
    rechnungsdatum_fundstelle: 'Re.-Datum 19.10.25',
    rechnungsnummern: ['2025-101', '2025-114', '2026-007'],
    rechnungsdaten: ['19.10.25', '02.12.25', '03.12.25', '31.05.26'],
    bruttobetrag: '380,80',
    positionen: [
      { bezeichnung: null, betrag: '95,20', leistungszeitraum_von: '2025-09-08', leistungszeitraum_bis: '2025-09-08', fundstelle: '2025-101 19.10.25 08.09.25 95,20 €' },
    ],
  });

  it('zaehlt mehr als eine Nummer, die dasteht: dann bleiben Nummer und Datum leer, mit Kennzeichen', () => {
    expect(istAufstellung(gelesen, [AUFSTELLUNG])).toBe(true);
    const eng = engAmBlatt(gelesen, [AUFSTELLUNG]);
    expect(eng).toMatchObject({
      rechnungsnummer: null, rechnungsnummer_fundstelle: null,
      rechnungsdatum: null, rechnungsdatum_fundstelle: null,
      aufstellung: true,
    });
    // Der Rest bleibt, wie er gelesen ist.
    expect(eng.bruttobetrag).toBe('380,80');
    expect(eng.positionen).toEqual(gelesen.positionen);
  });

  it('reicht auch mit mehreren Daten, wenn nur eine Nummer dasteht', () => {
    expect(istAufstellung({ rechnungsnummern: ['2025-114'], rechnungsdaten: ['02.12.25', '03.12.25'] }, [AUFSTELLUNG])).toBe(true);
  });

  it('gibt das Kennzeichen an die Pruefung und an die Vorbelegung weiter, ohne Nummer und Datum', () => {
    const g = pruefe(engAmBlatt(gelesen, [AUFSTELLUNG]));
    expect(g).toMatchObject({ aufstellung: true, rechnungsnummer: null, rechnungsdatum: null });
    // Am Beleg koennten noch Werte einer frueheren Lesung stehen; vorbelegt
    // werden sie an einer Aufstellung nicht.
    const kopf: Belegkopf = {
      objekt_id: null, lieferant: 'Beispiel Hausdienst', rechnungsnummer: '2025-101', rechnungsdatum: '2025-10-19',
      zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 38_080, nettobetrag_cent: null, notiz: null,
    };
    const v = vorbelegungAus(g, kopf)!;
    expect(v.aufstellung).toBe(true);
    expect(v.entwurf).toMatchObject({ rechnungsnummer: null, rechnungsdatum: null, lieferant: 'Beispiel Hausdienst' });
    // Keine Bezeichnung, also kein Vorschlag aus der Wortliste, und keiner aus
    // dem Lieferanten (Punkt 2).
    expect(v.entwurf.positionen[0].kostenart_code).toBeNull();
  });

  it('ist keine bei einer gewoehnlichen Rechnung: eine Nummer, ein Datum, auch zweimal geschrieben', () => {
    const text = 'Rechnung Nr. R-4711 vom 06.09.2025\n\nBeispielstadt, den 6. September 2025\n\nBei Zahlung bitte immer angeben: 80815-R-4711';
    const einfach = roh({
      rechnungsnummer: 'R-4711', rechnungsdatum: '2025-09-06',
      // Die Zahlungsreferenz wiederholt die Nummer und nennt keine zweite.
      rechnungsnummern: ['R-4711', '80815-R-4711'],
      rechnungsdaten: ['06.09.2025', '6. September 2025'],
    });
    expect(istAufstellung(einfach, [text])).toBe(false);
    expect(engAmBlatt(einfach, [text])).toBe(einfach);
    expect(pruefe(einfach)).not.toHaveProperty('aufstellung');
    expect(vorbelegungAus(pruefe(einfach), {
      objekt_id: null, lieferant: null, rechnungsnummer: 'R-4711', rechnungsdatum: '2025-09-06',
      zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
    })).not.toHaveProperty('aufstellung');
  });

  it('zaehlt nicht, was das Modell nennt, aber nicht dasteht', () => {
    const erfunden = { rechnungsnummern: ['2025-101', '2025-999'], rechnungsdaten: ['19.10.25', '01.01.26', 'Dezember 2025'] };
    expect(istAufstellung(erfunden, [AUFSTELLUNG])).toBe(false);
    // Eine Nummer, die nur als Teil einer laengeren dasteht, steht nicht da.
    expect(istAufstellung({ rechnungsnummern: ['2025-101', '025-11'] }, [AUFSTELLUNG])).toBe(false);
  });

  it('laesst ohne Text alles, wie es ist, und eine aeltere Lesung ohne Listen ebenso', () => {
    expect(engAmBlatt(gelesen, [])).toBe(gelesen);
    expect(engAmBlatt(gelesen, ['', '  '])).toBe(gelesen);
    const alt = roh({ rechnungsnummer: '2025-101', rechnungsdatum: '2025-10-19' });
    expect(engAmBlatt(alt, [AUFSTELLUNG])).toBe(alt);
  });

  it('nimmt einem Kassenzeichen ausserhalb eines Bescheids den Weg zurueck in die Nummer', () => {
    const mit = { ...gelesen, kassenzeichen: '2025-101', kassenzeichen_fundstelle: 'Re-Nr. 2025-101' };
    const g = pruefe(engAmBlatt(mit, [AUFSTELLUNG]));
    expect(g.rechnungsnummer).toBeNull();
  });
});

describe('Keine erfundene Steuer (Punkt 8)', () => {
  it('verwirft Netto, Bemessungsgrundlage und Steuer, die nirgends stehen; der Satz bleibt', () => {
    // Die Aufstellung: 380,80 / 1,19 = 320,00 und 60,80 Steuer, beides steht
    // nirgends.
    const gelesen = roh({
      bruttobetrag: '380,80', nettobetrag: '320,00', nettobetrag_fundstelle: 'Summe netto 320,00',
      steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: '320,00', steuerbetrag: '60,80' }],
    });
    const eng = engAmBlatt(gelesen, [AUFSTELLUNG]);
    expect(eng.nettobetrag).toBeNull();
    expect(eng.nettobetrag_fundstelle).toBeNull();
    expect(eng.steueraufteilung).toEqual([{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: null, steuerbetrag: null }]);
    expect(eng.bruttobetrag).toBe('380,80');
  });

  it('behaelt, was dasteht, und verwirft nur, was fehlt: die Rechnung ueber Rauchwarnmelder', () => {
    // Auf dem Papier 19,95 netto nach Rabatt; im Text fehlt die Zahl, 3,79 und
    // 23,74 stehen da. Gelesen waren 20,00 und 3,74.
    const text = '5 x Wartung Rauchwarnmelder à 4,20 = 21,00\nabzgl. 5 % Rabatt\nMwSt 19 % 3,79\nEndbetrag 23,74 EUR';
    const gelesen = roh({
      bruttobetrag: '23,74', nettobetrag: '20,00',
      steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: '20,00', steuerbetrag: '3,74' }],
    });
    expect(engAmBlatt(gelesen, [text]).steueraufteilung)
      .toEqual([{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: null, steuerbetrag: null }]);
    const richtig = roh({
      bruttobetrag: '23,74', nettobetrag: '20,00',
      steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: '20,00', steuerbetrag: '3,79' }],
    });
    expect(engAmBlatt(richtig, [text]).steueraufteilung)
      .toEqual([{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: null, steuerbetrag: '3,79' }]);
  });

  it.each([
    ['720,00', 'Netto 720,00 €'],
    ['720,00', 'Netto 720.00'],
    ['720,00', 'Netto: 720,- EUR'],
    ['720,00', 'Netto EUR 720'],
    ['1.234,56', 'Nettobetrag 1234,56'],
    ['1234,56', 'Nettobetrag 1.234,56'],
    ['1.234,56', 'Nettobetrag 1 234,56'],
    ['117,86', 'netto|117,86|22,39|140,25'],
  ])('findet %s in jeder Schreibweise: "%s"', (wert, text) => {
    const gelesen = roh({ nettobetrag: wert });
    expect(engAmBlatt(gelesen, [text])).toBe(gelesen);
  });

  it('nimmt eine Zahl nicht aus einer laengeren: 20,00 steht nicht in 120,00', () => {
    expect(betraegeImText(['Summe 120,00']).has(2_000)).toBe(false);
    expect(engAmBlatt(roh({ nettobetrag: '20,00' }), ['Summe 120,00']).nettobetrag).toBeNull();
  });

  it('laesst einen Wert, der keine Zahl ist, der Pruefung', () => {
    const gelesen = roh({ nettobetrag: 'siehe Anlage' });
    expect(engAmBlatt(gelesen, ['Summe 120,00'])).toBe(gelesen);
  });
});

describe('Der Lieferant ohne Zusatz, den das Blatt nicht traegt (Punkt 9)', () => {
  it('nimmt "(über …)" bei einer Dienststelle derselben Stadt und bei einem Makler weg', () => {
    expect(lieferantVomBlatt('Beispielstadt (über Stadtkämmerei)', 'Beispielstadt, Stadtkämmerei, Grundbesitzabgaben'))
      .toBe('Beispielstadt');
    expect(lieferantVomBlatt('Beispiel Versicherung AG (über Beispiel Makler GmbH)', 'Es betreut Sie: Beispiel Makler GmbH'))
      .toBe('Beispiel Versicherung AG');
    expect(lieferantVomBlatt('Beispielstadt (über Werke)', null)).toBe('Beispielstadt');
  });

  it('laesst ihn, wenn ein anderes Unternehmen im Auftrag der Gemeinde verschickt', () => {
    const name = 'Beispielstadt (über Beispielwerke GmbH)';
    expect(lieferantVomBlatt(name, 'Beispielwerke GmbH im Auftrag der Beispielstadt')).toBe(name);
    expect(lieferantVomBlatt(name, 'Beispielwerke GmbH namens und im Auftrag der Beispielstadt')).toBe(name);
    expect(lieferantVomBlatt(name, 'Beispielwerke GmbH, Abrechnung für die Stadt Beispielstadt')).toBe(name);
    expect(lieferantVomBlatt(name, 'Beispielwerke, fuer die Gemeinde Beispieldorf')).toBe(name);
    expect(traegtUeberZusatz('Es betreut Sie Beispiel Makler')).toBe(false);
  });

  it('nimmt eine Web-Adresse aus dem Namen und laesst den Rest', () => {
    expect(lieferantVomBlatt('Schornsteinfeger Beispiel www.schornstein-beispiel.de', 'Logo')).toBe('Schornsteinfeger Beispiel');
    expect(ohneWebadresse('Beispiel Dach GmbH | beispiel-dach.de')).toBe('Beispiel Dach GmbH');
    expect(ohneWebadresse('https://beispiel.de Beispiel GmbH')).toBe('Beispiel GmbH');
    expect(ohneWebadresse('Beispiel GmbH (www.beispiel.com)')).toBe('Beispiel GmbH');
    expect(ohneWebadresse('SCHORNSTEIN-BEISPIEL.DE Meisterbetrieb')).toBe('Meisterbetrieb');
  });

  it('haelt Firmenzusaetze und Namen ohne Adresse unveraendert', () => {
    for (const name of ['Beispiel GmbH & Co. KG', 'Beispiel e.V.', 'Beispiel  Hausdienst ', 'Dr. Beispiel', 'Beispiel GmbH info@beispiel.de']) {
      expect(lieferantVomBlatt(name, null)).toBe(name);
    }
  });

  it('gibt null, wenn nur eine Adresse dastand', () => {
    expect(lieferantVomBlatt('www.beispiel.de', null)).toBeNull();
    expect(lieferantVomBlatt(null, null)).toBeNull();
  });

  it('wirkt in engAmBlatt vor dem Speichern, und nur am Namen', () => {
    const gelesen = roh({ lieferant: 'Beispielstadt (über Stadtkämmerei)', lieferant_fundstelle: 'Beispielstadt, Stadtkämmerei' });
    expect(engAmBlatt(gelesen, ['Beispielstadt, Stadtkämmerei']).lieferant).toBe('Beispielstadt');
  });
});
