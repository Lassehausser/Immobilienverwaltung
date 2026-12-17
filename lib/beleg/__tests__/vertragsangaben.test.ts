// Die Gegenproben aus lib/beleg/vertragsangaben.ts, am Fall vom 2026-09-20,
// an den Faellen vom 2026-09-29 (ADR 0219) und an ihren Nachbarn. Namen,
// Strassen und Orte sind erfunden; Betraege, Daten und der Aufbau der
// Vordrucke sind die gemessenen.

import { describe, expect, it } from 'vitest';
import {
  bereinigeMietbetraege, betragImText, datumOhneStuetze, doppelteBetraege, lageOhneAuswahl, lageUnklar, ohneGeschosswort,
  personenzahlGezaehlt, plzAusObjektanschrift, seiteOffen, seitenZurWahl, vorauszahlungInEinemBetrag, type Mietbetrag,
} from '@/lib/beleg/vertragsangaben';
import type { Verankerung } from '@/lib/beleg/verankerung';

describe('Die Postleitzahl des Mietobjekts', () => {
  const stelle = 'des Hauses Fiechelstrasse 54 in Stuttgart-Hermaden';

  it('wird geleert, wenn sie nicht bei der Anschrift der Wohnung steht', () => {
    const e = plzAusObjektanschrift('73760', stelle);
    expect(e.plz).toBeNull();
    expect(e.befund?.feld).toBe('objekt_plz');
    expect(e.befund?.art).toBe('vertrag_plz_nicht_bei_anschrift');
  });

  it('behauptet keine andere Stelle, wenn die Zahl nirgends steht (ADR 0219)', () => {
    // Der Fall vom 2026-09-29: beim Objekt nur Strasse und Ortsteil, und die
    // gelesene Postleitzahl stand auf keiner der zehn Seiten. Der Satz sagte
    // trotzdem "an anderer Stelle — vermutlich bei Vermieter oder Mieter".
    const seiten = [
      'Vermietet werden im UG Geschoss links – rechts des Hauses Gruenleswiesen 21 in Musterstadt-Nord',
      '§ 3 Miete ... zusammen 350,00 EURO',
    ];
    const e = plzAusObjektanschrift('70619', 'des Hauses Gruenleswiesen 21 in Musterstadt-Nord', seiten);
    expect(e.plz).toBeNull();
    expect(e.befund?.text).toBe('Im Vertrag steht bei der Anschrift des Objekts keine Postleitzahl. Tragen Sie sie selbst ein.');
    expect(e.befund?.text).not.toContain('anderer Stelle');
    expect(e.befund?.text).not.toContain('70619');
  });

  it('nennt die andere Stelle nur, wenn die Zahl dort wirklich steht', () => {
    const seiten = [
      'Zwischen Anna Meier, Amselweg 3, 70619 Musterstadt als Vermieterin',
      'Vermietet werden im EG des Hauses Gruenleswiesen 21 in Musterstadt-Nord',
    ];
    const e = plzAusObjektanschrift('70619', 'des Hauses Gruenleswiesen 21 in Musterstadt-Nord', seiten);
    expect(e.befund?.text).toContain('Die Postleitzahl an anderer Stelle im Vertrag');
    // ADR 0390, Punkt 6: die Zahl selbst steht nicht mehr im Satz. Es war die
    // der Vermieterin; bis zum 2026-10-16 hiess es „70619 steht an anderer Stelle“.
    expect(e.befund?.text).not.toContain('70619');
  });

  it('sagt ohne Seiten nur, was feststeht', () => {
    // Sind die Seiten nicht zur Hand, ist nicht zu sagen, ob die Zahl
    // anderswo steht. Dann steht es auch nicht da.
    expect(plzAusObjektanschrift('73760', stelle).befund?.text)
      .toBe('Im Vertrag steht bei der Anschrift des Objekts keine Postleitzahl. Tragen Sie sie selbst ein.');
  });

  it('bleibt, wenn sie dort als ganze Zahl steht', () => {
    expect(plzAusObjektanschrift('70619', 'Finkelstrasse 54, 70619 Stuttgart')).toEqual({ plz: '70619', befund: null });
  });

  it('gilt nicht mehr, wenn ihre Ziffern ueber ein Leerzeichen hinweg zusammengesetzt sind (ADR 0219)', () => {
    // Bis zum 2026-09-29 galt "70 619" als Stuetze. Seit der Durchsicht nicht
    // mehr: wer Ziffern ueber Leerraum verbindet, findet die Postleitzahl auch
    // in einer Telefonnummer (siehe unten). Die Postleitzahl wird dann
    // nachgefragt statt vorbelegt.
    expect(plzAusObjektanschrift('70619', 'Finkelstrasse 54, 70 619 Stuttgart').plz).toBeNull();
  });

  it('steckt nicht in einer Telefonnummer und nicht in einer laengeren Zahl', () => {
    // Die Durchsicht vom 2026-09-29: "Tel. ... 823 456 78" sagte "23456 steht
    // an anderer Stelle im Vertrag".
    const seiten = ['Vermieterin: Anna Meier, Amselweg 3, Tel. 0123 / 823 456 78, Flurstück 234561'];
    const e = plzAusObjektanschrift('23456', 'des Hauses Gruenleswiesen 21 in Musterstadt-Nord', seiten);
    expect(e.plz).toBeNull();
    expect(e.befund?.text).toBe('Im Vertrag steht bei der Anschrift des Objekts keine Postleitzahl. Tragen Sie sie selbst ein.');
    expect(plzAusObjektanschrift('23456', 'Gruenleswiesen 21, 123456 Musterstadt').plz).toBeNull();
  });

  it('bleibt ohne Textausschnitt stehen: es gibt nichts, wogegen zu halten waere', () => {
    expect(plzAusObjektanschrift('70619', null)).toEqual({ plz: '70619', befund: null });
    expect(plzAusObjektanschrift('70619', '  ')).toEqual({ plz: '70619', befund: null });
  });

  it('eine leere Postleitzahl ist kein Befund', () => {
    expect(plzAusObjektanschrift(null, stelle)).toEqual({ plz: null, befund: null });
    expect(plzAusObjektanschrift(' ', stelle)).toEqual({ plz: null, befund: null });
  });
});

describe('Die Lage ohne die Auswahl des Vordrucks', () => {
  it('der Fall vom 2026-09-20', () => {
    const e = lageOhneAuswahl('DG Geschoss-links – rechts');
    // ADR 0390, Punkt 8: das gedruckte Wort „Geschoss“ kommt nicht in die
    // Lage. Bis zum 2026-10-16 hielt dieser Test „DG Geschoss“ fest.
    expect(e.lage).toBe('DG');
    expect(e.befund?.feld).toBe('einheit_lage');
    expect(e.befund?.art).toBe('vertrag_lage_auswahl');
  });

  it('behauptet keine Streichung, die niemand gesehen hat (ADR 0219)', () => {
    // Am 2026-09-29: einmal war nichts gestrichen, einmal zwei von drei
    // Seiten. Der Satz sagte beide Male "von der eines gestrichen ist".
    const e = lageOhneAuswahl('UG Geschoss links – rechts');
    expect(e.befund?.text).not.toMatch(/gestrichen|durchgestrichen/);
    expect(e.befund?.text).toContain('nicht sicher zu erkennen');
    expect(e.befund?.text).toContain('bestätigen');
    // Die Auswahl steht in geraden Anfuehrungszeichen: die Oberflaeche liest
    // sie dort heraus (app/texte/vertragsbefunde.ts).
    expect(/"([^"]+)"/.exec(e.befund?.text ?? '')?.[1]).toBe('links – rechts');
  });

  it('kennt Bindestrich, Schraegstrich und drei Seiten', () => {
    expect(lageOhneAuswahl('2. OG links - rechts').lage).toBe('2. OG');
    expect(lageOhneAuswahl('EG links/rechts').lage).toBe('EG');
    expect(lageOhneAuswahl('1. OG links – Mitte – rechts').lage).toBe('1. OG');
  });

  it('besteht die Lage nur aus der Auswahl, bleibt nichts', () => {
    expect(lageOhneAuswahl('links – rechts').lage).toBeNull();
  });

  it('eine einzelne Seite ist eine Angabe und bleibt', () => {
    expect(lageOhneAuswahl('Erdgeschoss links')).toEqual({ lage: 'Erdgeschoss links', befund: null });
    expect(lageOhneAuswahl('2. OG rechts')).toEqual({ lage: '2. OG rechts', befund: null });
    expect(lageOhneAuswahl('Wohnung Nr. 3').befund).toBeNull();
  });

  it('leer bleibt leer', () => {
    expect(lageOhneAuswahl(null)).toEqual({ lage: null, befund: null });
  });
});

describe('Die Lage, wie sie auf dem Blatt gilt (ADR 0390, Punkt 8)', () => {
  it('nimmt das gedruckte „Geschoss“ hinter einem Kuerzel heraus, nicht das gezaehlte', () => {
    expect(ohneGeschosswort('UG Geschoss')).toBe('UG');
    expect(ohneGeschosswort('DG Geschoss-rechts')).toBe('DG rechts');
    expect(ohneGeschosswort('1. OG Geschoss links')).toBe('1. OG links');
    expect(ohneGeschosswort('1 Geschoss mitte')).toBe('1 Geschoss mitte');
    expect(ohneGeschosswort('Erdgeschoss rechts')).toBe('Erdgeschoss rechts');
  });

  it('liest „U6 Geschoss“ als UG, ein „U6“ ohne das gedruckte Wort ist unklar', () => {
    expect(lageOhneAuswahl('U6 Geschoss links – rechts').lage).toBe('UG');
    expect(lageUnklar('UG')).toBe(false);
    expect(lageUnklar('U6 links')).toBe(true);
    expect(lageUnklar('U1')).toBe(false);
  });

  it('nennt die Seiten, die der Vordruck zur Wahl druckt', () => {
    expect(seitenZurWahl('im ___ Geschoss links – rechts')).toEqual(['links', 'rechts']);
    expect(seitenZurWahl('im Erdgeschoss r./m./l.')).toEqual(['rechts', 'Mitte', 'links']);
    expect(seitenZurWahl('im 2. OG links')).toEqual([]);
  });

  it('laesst die Seite offen, wenn der Vordruck sie zur Wahl druckt (Issue #911, B-B2 und B-B3)', () => {
    // Aus dem leeren „r./m./l.“ las das Modell „rechts“; ein gestrichenes
    // „links“ las es als „links“. Vorgegeben wird keine Seite.
    expect(seiteOffen('Erdgeschoss rechts', 'im Erdgeschoss r./m./l.'))
      .toEqual({ lage: 'Erdgeschoss', seiten: ['rechts', 'Mitte', 'links'] });
    expect(seiteOffen('links', 'im 1. OG links – rechts')).toEqual({ lage: null, seiten: ['links', 'rechts'] });
    expect(seiteOffen('2. OG links', 'Wohnung im 2. OG links')).toBeNull();
  });
});

describe('Betriebs- und Heizkosten in einem Betrag', () => {
  it('ja, wenn der Textausschnitt des Betrags die Heizung nennt', () => {
    expect(vorauszahlungInEinemBetrag({
      vorauszahlung_betriebskosten: '160,00', vorauszahlung_heizkosten: null,
      vorauszahlung_betriebskosten_fundstelle: 'Vorauszahlung auf Betriebs- und Heizkosten 160,00 €',
    })).toBe(true);
  });

  it('ja, wenn die Anmerkung es sagt', () => {
    expect(vorauszahlungInEinemBetrag({
      vorauszahlung_betriebskosten: '160,00', vorauszahlung_heizkosten: null,
      vorauszahlung_betriebskosten_fundstelle: 'Nebenkosten 160,00',
      anmerkung: 'Betriebs- und Heizkosten sind in einem Betrag ausgewiesen.',
    })).toBe(true);
  });

  it('nein, wenn beide Betraege dastehen', () => {
    expect(vorauszahlungInEinemBetrag({
      vorauszahlung_betriebskosten: '100,00', vorauszahlung_heizkosten: '60,00',
      vorauszahlung_betriebskosten_fundstelle: 'Betriebs- und Heizkosten',
    })).toBe(false);
  });

  it('nein, wenn schlicht keine Heizkostenvorauszahlung vereinbart ist', () => {
    expect(vorauszahlungInEinemBetrag({
      vorauszahlung_betriebskosten: '100,00', vorauszahlung_heizkosten: null,
      vorauszahlung_betriebskosten_fundstelle: 'Betriebskostenvorauszahlung 100,00',
      anmerkung: 'Die Heizung ist eine Etagenheizung, der Mieter zahlt selbst.',
    })).toBe(false);
  });

  it('nein ohne Betriebskostenvorauszahlung', () => {
    expect(vorauszahlungInEinemBetrag({})).toBe(false);
  });
});

// --- ADR 0219 -----------------------------------------------------------------

describe('Betriebs- und Heizkosten in einem Betrag, am Vordruck ohne Heizkostenzeile', () => {
  // Der Vordruck des Verlags fuer Hausbesitzer in der Fassung 10/2021, wie er
  // am 2026-09-29 zweimal vorlag: keine eigene Zeile fuer die Heizkosten, und
  // die Betriebskosten zaehlen die zentrale Heizungsanlage mit auf.
  const seiteEins = '2. Beheizung\n\n☑ Zentralheizung\n\n☐ Etagenheizung\n\n☐ Einzelofen';
  const seiteZwei = [
    '# § 3 Miete',
    '1. Die Miete beträgt monatlich für',
    'a) Wohnung 890,00 €',
    'b) Garage/Stellplatz 0,00 €',
    'c) Einbauküche/Möblierung 0,00 €',
    'd) Betriebskosten-Vorauszahlung (siehe folg. Ziffer 2) 200,00 €',
    'zusammen 1090,00 €',
    '2. Betriebskosten',
    'a) Neben der Miete sind vom Mieter zusätzlich die anfallenden Betriebskosten zu bezahlen, '
      + 'insbesondere Kosten des Betriebs der zentralen Heizungsanlage.',
  ].join('\n');
  const roh = {
    vorauszahlung_betriebskosten: '200,00 €',
    vorauszahlung_heizkosten: null,
    vorauszahlung_betriebskosten_fundstelle: 'd) Betriebskosten-Vorauszahlung (siehe folg. Ziffer 2) 200,00 €',
    anmerkung: 'Die Wohnfläche wird nicht genannt.',
  };

  it('ja, wenn keine Heizkostenzeile dasteht und die Zentralheizung angekreuzt ist', () => {
    expect(vorauszahlungInEinemBetrag(roh, [seiteEins, seiteZwei])).toBe(true);
  });

  it('nein ohne die Seiten: dann sagt nur der Ausschnitt etwas, und der nennt die Heizung nicht', () => {
    expect(vorauszahlungInEinemBetrag(roh)).toBe(false);
  });

  it('nein, wenn der Mieter selbst heizt', () => {
    const etage = '2. Beheizung\n\n☐ Zentralheizung\n\n☑ Etagenheizung';
    expect(vorauszahlungInEinemBetrag(roh, [etage, seiteZwei])).toBe(false);
  });

  it('nein, wenn das Kreuz nicht mitgelesen wurde: im Zweifel wird nicht vorbelegt', () => {
    const ohneKaestchen = '2. Beheizung\n\nZentralheizung\n\nEtagenheizung';
    expect(vorauszahlungInEinemBetrag(roh, [ohneKaestchen, seiteZwei])).toBe(false);
  });

  it('nein auf dem aelteren Vordruck mit eigener Heizkostenzeile, auch mit nur einem Betrag', () => {
    // Die Klammer ueber d) und e), die dort den gemeinsamen Betrag anzeigt,
    // las die Texterkennung als "3" oder gar nicht. Daraus wird nichts
    // vorbelegt; die Anmerkung des Modells bleibt der Weg dorthin.
    const alt = [
      'a) Wohnung',
      'b) Geschäftsräume',
      'c) Sonstiges (Garage, Einstellplatz, Garten)',
      'd) Heizkosten / Warmwasser-Vorauszahlung',
      'e) sonstige Betriebskosten-Vorauszahlungen (siehe folg. Ziffer 2)',
      '3',
      'zusammen',
      '|  300,00 | EURO  |\n| --- | --- |\n|   | EURO  |\n|  50,00 | EURO  |\n|   | EURO  |\n|  350,00 | EURO  |',
    ].join('\n');
    const einBetrag = { vorauszahlung_betriebskosten: '50,00', vorauszahlung_heizkosten: null, vorauszahlung_betriebskosten_fundstelle: '|  50,00 | EURO |' };
    expect(vorauszahlungInEinemBetrag(einBetrag, [`☑ Zentralheizung\n${alt}`])).toBe(false);
  });

  // Die Durchsicht vom 2026-09-29: eine umbrochene oder anders benannte
  // Heizkostenzeile galt als fehlend, und dann blendete das Kaestchen genau
  // das leere Feld aus, das den Lesefehler zeigen wuerde.
  it.each([
    ['umbrochen', 'd) Heizkosten / Warmwasser-\nVorauszahlung'],
    ['mit Silbentrennung', 'd) Heizkosten-Voraus-\nzahlung'],
    ['mit weichem Trennstrich', 'd) Heizkostenvoraus­\nzahlung'],
    ['als Heizkostenvorschuss', '| Heizkostenvorschuss | 80,00 € |'],
    ['als Heizkosten-Vorauszahlung', 'c) Heizkosten-Vorauszahlung 80,00 €'],
    ['als Heizung/Warmwasser', 'c) Heizung/Warmwasser 80,00 €'],
    ['als Heizung und Warmwasser', 'c) Heizung und Warmwasser 80,00 €'],
    ['als Heizkostenpauschale', 'c) Heizkostenpauschale 80,00 €'],
    ['als Abschlag ueber zwei Tabellenzeilen', '| c) Abschlag für die | 80,00 € |\n| Heizung | |'],
  ])('nein, wenn die Heizkostenzeile dasteht, auch %s', (_, zeile) => {
    expect(vorauszahlungInEinemBetrag(roh, [seiteEins, `${seiteZwei}\n${zeile}`])).toBe(false);
  });
});

describe('Die Personenzahl: gelesen oder gezaehlt', () => {
  /** Eine Lesung mit dem Fragebogen seit ADR 0219: er fragt nach der Fundstelle. */
  const neu = (personenzahl: string | null, fundstelle: string | null) => ({
    personenzahl_bei_einzug: personenzahl, personenzahl_bei_einzug_fundstelle: fundstelle,
  });

  it('ist gezaehlt, wenn sie ohne Fundstelle der Zahl der Mieter gleicht', () => {
    // Der Fall vom 2026-09-29: zwei Mieter, keine Personenzahl im Vertrag,
    // gelesen "2".
    expect(personenzahlGezaehlt(neu('2', null), 2)).toBe(true);
    expect(personenzahlGezaehlt(neu('2', '  '), 2)).toBe(true);
  });

  it('ist gelesen, wenn sie eine eigene Fundstelle hat', () => {
    expect(personenzahlGezaehlt(neu('2', 'Die Wohnung wird von 2 Personen bezogen.'), 2)).toBe(false);
  });

  it('ist nicht gezaehlt, wenn sie anders ist als die Zahl der Mieter', () => {
    expect(personenzahlGezaehlt(neu('3', null), 2)).toBe(false);
  });

  it('bleibt bei einer Lesung von vor ADR 0219: dort war nach keiner Fundstelle gefragt', () => {
    // Die Durchsicht vom 2026-09-29: ohne den Schluessel galt jede
    // Personenzahl gleich der Mieterzahl als gezaehlt, also der Normalfall,
    // zwei Mieter und zwei Personen.
    expect(personenzahlGezaehlt({ personenzahl_bei_einzug: '2' }, 2)).toBe(false);
  });

  it('leer bleibt leer, und ohne Mieter ist nichts gezaehlt', () => {
    expect(personenzahlGezaehlt(neu(null, null), 2)).toBe(false);
    expect(personenzahlGezaehlt(neu('0', null), 0)).toBe(false);
  });
});

describe('Ein Datum, das im eigenen Ausschnitt nicht steht', () => {
  it('der Fall vom 2026-09-29: "14.1997" ist kein Datum, und der 14. Januar steht nirgends', () => {
    const b = datumOhneStuetze('mietbeginn', '1997-01-14', 'beginnt am 14.1997');
    expect(b?.feld).toBe('mietbeginn');
    expect(b?.gewicht).toBe('leicht');
    expect(b?.art).toBe('vertrag_datum_ohne_stuetze');
    expect(b?.text).toContain('14.01.1997');
    expect(b?.text).toContain('beginnt am 14.1997');
  });

  it.each([
    ['2013-03-01', 'Das Mietverhältnis beginnt am 1.3.2013.'],
    ['2025-11-01', '1. Das Mietverhältnis beginnt am 01.11.2025'],
    ['1997-04-01', 'beginnt am 1. 4. 1997'],
    ['2019-10-01', 'ab 1. Oktober 2019'],
    ['2019-10-01', 'zum 01.10.19'],
  ])('laesst %s zu "%s" durch', (wert, stelle) => {
    expect(datumOhneStuetze('mietbeginn', wert, stelle)).toBeNull();
  });

  it('meldet ein anderes Datum als das gelesene, auch beim Mietende', () => {
    const b = datumOhneStuetze('mietende', '2027-12-31', 'bis zum 30.12.2027');
    expect(b?.text).toContain('Das gelesene Mietende 31.12.2027');
  });

  it('schweigt ohne Ausschnitt oder ohne Datum', () => {
    expect(datumOhneStuetze('mietbeginn', '2013-03-01', null)).toBeNull();
    expect(datumOhneStuetze('mietbeginn', '2013-03-01', '  ')).toBeNull();
    expect(datumOhneStuetze('mietbeginn', null, 'beginnt am 14.1997')).toBeNull();
  });
});

describe('Derselbe Betrag aus derselben Stelle in zwei Feldern', () => {
  // Der Fall vom 2026-09-29, Seite 3 eines Vordrucks von 08/2012: die
  // Betraege standen als eigene Tabelle ohne Beschriftung, eine leere Zeile
  // fehlte, und "50,00" wurde sonstige Miete und Vorauszahlung zugleich. Die
  // Zelle "|  50,00 | EURO |" steht auf der Seite genau einmal.
  const seiteUg = [
    'a) Wohnung',
    'b) Geschäftsräume',
    'c) Sonstiges (Garage, Einstellplatz, Garten)',
    'd) Heizkosten / Warmwasser-Vorauszahlung',
    'e) sonstige Betriebskosten-Vorauszahlungen (siehe folg. Ziffer 2)',
    'zusammen',
    '',
    '|  300,00 | EURO  |\n| --- | --- |\n|   | EURO  |\n|  50,00 | EURO  |\n|   | EURO  |\n|  350,00 | EURO  |',
  ].join('\n');
  const ug = {
    kaltmiete: '300,00', kaltmiete_fundstelle: '|  300,00 | EURO |',
    vorauszahlung_betriebskosten: '50,00', vorauszahlung_betriebskosten_fundstelle: '|  50,00 | EURO |',
    sonstige_miete: '50,00', sonstige_miete_fundstelle: '|  50,00 | EURO |',
    gesamtmiete: '350,00', gesamtmiete_fundstelle: '|  350,00 | EURO |',
  };

  it('meldet beide Felder in einem Befund, an der Zeile des Pruefbildschirms', () => {
    const befunde = doppelteBetraege(ug, ['§ 1 Mietsache', seiteUg]);
    expect(befunde).toHaveLength(1);
    expect(befunde[0].feld).toBe('vorauszahlung_betriebskosten');
    expect(befunde[0].gewicht).toBe('schwer');
    expect(befunde[0].art).toBe('vertrag_betrag_doppelt');
    expect(befunde[0].herkunft).toBe('werte_widersprechen');
    expect(befunde[0].text).toBe(
      'Vorauszahlung Betriebskosten und sonstige Miete stammen von derselben Stelle im Vertrag ("50,00 EURO"). '
        + 'Ein Betrag gehört nur in eine Zeile; sehen Sie auf dem Dokument nach, in welche.',
    );
  });

  it('meldet die Gesamtmiete, die zugleich als Vorauszahlung gelesen wurde', () => {
    // Der zweite Fall vom selben Tag: 1.230 als Gesamtmiete und als
    // Vorauszahlung, mit wortgleichem Ausschnitt, der einmal dasteht.
    const tabelle = 'zusammen\n\n| 1.050,- | DM |\n|  | DM |\n| 180,- | DM |\n| 1.230,- | DM |';
    const seite = `a) Wohnung\nb) Geschäftsräume\nd) Heizkosten / Warmwasser-Vorauszahlung\n${tabelle}`;
    const befunde = doppelteBetraege({
      kaltmiete: '1050,00', kaltmiete_fundstelle: 'a) Wohnung 1.050,- DM',
      vorauszahlung_heizkosten: '180,00', vorauszahlung_heizkosten_fundstelle: 'd) 180,- DM',
      vorauszahlung_betriebskosten: '1230,00', vorauszahlung_betriebskosten_fundstelle: tabelle,
      gesamtmiete: '1230,00', gesamtmiete_fundstelle: tabelle,
    }, [seite]);
    expect(befunde.map((b) => b.feld)).toEqual(['vorauszahlung_betriebskosten']);
    expect(befunde[0].text).toContain('Vorauszahlung Betriebskosten und Gesamtmiete stammen');
  });

  it('erkennt dieselbe Stelle auch an zwei verschieden langen Ausschnitten', () => {
    // Zaehlt, wo der Betrag selbst steht: hier nimmt ein Ausschnitt die leere
    // Zeile darueber mit, der andere nicht.
    const befunde = doppelteBetraege({
      vorauszahlung_betriebskosten: '50,00', vorauszahlung_betriebskosten_fundstelle: '|  50,00 | EURO |',
      sonstige_miete: '50,00', sonstige_miete_fundstelle: '|   | EURO |\n|  50,00 | EURO |',
    }, [seiteUg]);
    expect(befunde.map((b) => b.feld)).toEqual(['vorauszahlung_betriebskosten']);
  });

  // Die Durchsicht vom 2026-09-29: gleiche Betraege aus zwei Zeilen wurden als
  // eine Stelle gemeldet, mit Gewicht schwer.
  it('laesst zwei Zeilen mit gleichem Betrag in Ruhe, auch bei gleichem Ausschnitt', () => {
    const seite = '| d) Heizkosten-Vorauszahlung | 80,00 | EURO |\n| e) Betriebskosten-Vorauszahlung | 80,00 | EURO |';
    expect(doppelteBetraege({
      vorauszahlung_heizkosten: '80,00', vorauszahlung_heizkosten_fundstelle: '| 80,00 | EURO |',
      vorauszahlung_betriebskosten: '80,00', vorauszahlung_betriebskosten_fundstelle: '| 80,00 | EURO |',
    }, [seite])).toEqual([]);
  });

  it('sucht nie nach dem Wert allein, wenn der Ausschnitt nicht woertlich dasteht', () => {
    const seite = 'd) Heizkosten / Warmwasser-\nVorauszahlung 80,00 EURO\ne) sonstige Betriebskosten-\nVorauszahlungen 80,00 EURO';
    expect(doppelteBetraege({
      vorauszahlung_heizkosten: '80,00', vorauszahlung_heizkosten_fundstelle: 'd) Heizkosten/Warmwasser-Vorauszahlung 80,00 EUR',
      vorauszahlung_betriebskosten: '80,00', vorauszahlung_betriebskosten_fundstelle: 'e) sonstige Betriebskosten-Vorauszahlungen 80,00 EUR',
    }, [seite])).toEqual([]);
  });

  it('laesst eine Kaution in Hoehe der Kaltmiete in Ruhe', () => {
    expect(doppelteBetraege({
      kaltmiete: '500,00', kaltmiete_fundstelle: '500,00 €',
      kaution: '500,00', kaution_fundstelle: '500,00 €',
    }, ['Die Miete beträgt 500,00 €.\nDie Kaution beträgt 500,00 €.'])).toEqual([]);
  });

  it('ohne die Seiten und ohne Ausschnitt ist keine Stelle festzustellen', () => {
    expect(doppelteBetraege(ug, [])).toEqual([]);
    expect(doppelteBetraege({
      vorauszahlung_betriebskosten: '50,00', vorauszahlung_betriebskosten_fundstelle: '|  50,00 | EURO |',
      sonstige_miete: '50,00',
    }, [seiteUg])).toEqual([]);
  });

  it('laesst eine Miete ohne Vorauszahlung durch: Kaltmiete und Gesamtmiete sind dann eins', () => {
    expect(doppelteBetraege({
      kaltmiete: '550,00', kaltmiete_fundstelle: 'Miete monatlich 550,00 EUR',
      gesamtmiete: '550,00', gesamtmiete_fundstelle: 'Miete monatlich 550,00 EUR',
    }, ['§ 3 Die Miete monatlich 550,00 EUR ist im Voraus zu zahlen.'])).toEqual([]);
  });

  it('laesst zwei verschiedene Betraege aus einem Satz durch', () => {
    const satz = 'Miete 500,00 Euro zuzüglich 100,00 Euro Vorauszahlung';
    expect(doppelteBetraege({
      kaltmiete: '500,00', kaltmiete_fundstelle: satz,
      vorauszahlung_betriebskosten: '100,00', vorauszahlung_betriebskosten_fundstelle: satz,
    }, [satz])).toEqual([]);
  });

  it('laesst einen stimmigen Vertrag in Ruhe', () => {
    const seite = 'Grundmiete: 620,00 EUR\nBetriebskosten: 140,00 EUR\nKaution: 1.860,00 EUR';
    expect(doppelteBetraege({
      kaltmiete: '620,00', kaltmiete_fundstelle: 'Grundmiete: 620,00 EUR',
      vorauszahlung_betriebskosten: '140,00', vorauszahlung_betriebskosten_fundstelle: 'Betriebskosten: 140,00 EUR',
      kaution: '1.860,00', kaution_fundstelle: 'Kaution: 1.860,00 EUR',
    }, [seite])).toEqual([]);
  });
});

describe('Ein Betrag, eine Zeile (Issue #653, ADR 0281)', () => {
  // Der Fall vom 2026-10-04, nachgebaut ohne Namen: § 3 eines Vordrucks, die
  // Zeilen links untereinander, die Betraege rechts in einer eigenen Spalte.
  // Gemeint: Miete 780, Vorauszahlung 160 (Heizung darin), zusammen 940.
  // Gelesen: 780 als Kaltmiete, 160 als Vorauszahlung und als Garage, 940 als
  // Heizkostenvorauszahlung, und eine Gesamtmiete von 1.880, die nirgends steht.
  const SPALTE = [
    '# § 3 Miete', '', '1. Die Miete beträgt monatlich für', '',
    'a) Wohnung', 'b) Garage/Stellplatz', 'c) Einbauküche/Möblierung',
    'd) Heizkosten / Warmwasser-Vorauszahlung',
    'e) sonstige Betriebskosten-Vorauszahlungen (siehe folg. Ziffer 2)', '', 'zusammen', '',
    '780.00 €', '160.00 €', '940.00 €',
  ].join('\n');
  /** Wie die Verankerung einen Wert ueber den Rueckfall findet: an seinem ersten Vorkommen. */
  const an = (wert: string, minimum: number, text = SPALTE): Verankerung => {
    const von = text.indexOf(wert);
    return { gesucht: true, gefunden: true, treffer: 1, von, bis: von + wert.length, minimum, mittel: minimum, woerter: 1 };
  };
  const NIRGENDS: Verankerung = {
    gesucht: true, gefunden: false, treffer: 0, von: null, bis: null, minimum: null, mittel: null, woerter: 0,
  };
  const zeile = (feld: string, name: string, cent: number | null, wert: string | null, anker: Verankerung | undefined, fest = true): Mietbetrag => ({
    feld, name, fest, cent, wert, anker,
  });
  const KALT = (anker?: Verankerung) => zeile('kaltmiete', 'Kaltmiete', 78_000, '780.00', anker ?? an('780.00', 0.98));
  const BK = (cent: number, wert: string, anker: Verankerung | undefined) => zeile('vorauszahlung_betriebskosten', 'Vorauszahlung Betriebskosten', cent, wert, anker);
  const HK = (cent: number, wert: string, anker: Verankerung | undefined) => zeile('vorauszahlung_heizkosten', 'Vorauszahlung Heizkosten', cent, wert, anker);
  const OHNE = { cent: null, anker: undefined };
  const gelesen = [
    KALT(),
    BK(16_000, '160.00', an('160.00', 0.63)),
    HK(94_000, '940.00', an('940.00', 0.99)),
    zeile('mietsache.1', 'Garage', 16_000, '160.00', an('160.00', 0.63), false),
  ];

  it('der Fall: 780 und 160 bleiben, 940 ist die Summe, die Garage war dieselbe 160, die 1.880 steht nicht im Text', () => {
    const b = bereinigeMietbetraege(gelesen, { cent: 188_000, anker: NIRGENDS }, [SPALTE]);
    expect([...b.leer].sort()).toEqual(['mietsache.1', 'vorauszahlung_heizkosten']);
    // Die Summenprobe rechnet mit der gefundenen Summe, nicht mit 1.880.
    expect(b.gesamtmieteCent).toBe(94_000);
    expect(b.gemeinsam).toBe(false);
    // Der Hinweis an der geleerten Garage, und an der Zeile, die den Betrag
    // behaelt: die Garage steht im Vorschlag nicht mehr.
    expect(b.befunde.map((x) => [x.art, x.feld, x.gewicht])).toEqual([
      ['vertrag_betrag_doppelt', 'mietsache.1', 'schwer'],
      ['vertrag_betrag_doppelt', 'vorauszahlung_betriebskosten', 'schwer'],
      ['vertrag_betrag_ist_summe', 'vorauszahlung_heizkosten', 'leicht'],
    ]);
    // Zwei Saetze seit #1525 (ADR 0455).
    expect(b.befunde[0].text).toBe('160,00 Euro steht nur einmal im Vertrag, war aber Vorauszahlung Betriebskosten '
      + 'und Garage zugeordnet. Vorbelegt ist er nur bei den Betriebskosten.');
    expect(b.befunde[2].text).toBe('940,00 Euro ist die Summe aus Kaltmiete (780,00 Euro) und Vorauszahlung Betriebskosten '
      + '(160,00 Euro), also die Gesamtmiete, und keine eigene Zeile. Bei Vorauszahlung Heizkosten ist deshalb nichts vorbelegt.');
  });

  describe('1. Nicht im gelesenen Text, nicht vorbelegt', () => {
    it('ein Betrag, der weder verankert noch als Zahl im Text steht, bleibt leer und zaehlt nicht in der Summe', () => {
      const b = bereinigeMietbetraege([
        KALT(), BK(16_000, '160.00', an('160.00', 0.63)),
        zeile('mietsache.1', 'Garage', 5_000, '50.00', NIRGENDS, false),
      ], OHNE, [SPALTE]);
      expect([...b.leer]).toEqual(['mietsache.1']);
      expect(b.befunde.map((x) => [x.art, x.feld, x.gewicht])).toEqual([['vertrag_betrag_unverankert', 'mietsache.1', 'leicht']]);
      expect(b.befunde[0].text).toContain('im gelesenen Text nicht gefunden');
      expect(b.gesamtmieteCent).toBeNull();
    });

    // Durchsicht vom 2026-10-05: die Verankerung sucht Zeichen. Darf nicht:
    // ein gelesener Betrag in anderer Schreibweise wird geleert.
    it.each([
      ['600,00', '600 €'], ['600,00 EUR', '600,00 €'], ['600,00 €', '600,00 EUR'], ['600,00 €', '600,00 Euro'],
      ['600,00', '600,-- €'], ['600,00', '600,- €'], ['600,00', 'EUR 600.00'], ['600.00', '600,00 €'],
      ['1.050,00', '1050,00 €'], ['1050,00', '1.050,00 €'],
    ])('laesst %s stehen, wenn auf dem Blatt %s steht', (wert, blatt) => {
      const cent = wert.startsWith('1') ? 105_000 : 60_000;
      const b = bereinigeMietbetraege([zeile('kaltmiete', 'Kaltmiete', cent, wert, NIRGENDS)], OHNE, [`Wohnung\n\n${blatt}`]);
      expect(b.leer.size).toBe(0);
    });

    it('ohne Text der Seiten wird nichts geleert', () => {
      expect(bereinigeMietbetraege([zeile('kaltmiete', 'Kaltmiete', 60_000, '600,00', NIRGENDS)], OHNE, []).leer.size).toBe(0);
      expect(bereinigeMietbetraege([zeile('kaltmiete', 'Kaltmiete', 60_000, '600,00', NIRGENDS)], OHNE, ['', '  ']).leer.size).toBe(0);
    });

    it('eine verankerte Gesamtmiete bleibt die der Summenprobe', () => {
      const text = `${SPALTE}\n1880.00 €`;
      const b = bereinigeMietbetraege(gelesen.slice(0, 2), { cent: 188_000, anker: an('1880.00', 0.9, text) }, [text]);
      expect(b.gesamtmieteCent).toBe(188_000);
    });

    it('ohne abgelegte Verankerung wird nichts geleert, was an ihr haengt', () => {
      const ohne = gelesen.map((z) => ({ ...z, anker: undefined }));
      const b = bereinigeMietbetraege(ohne, { cent: 188_000, anker: undefined }, [SPALTE]);
      // Nur die Summe: sie braucht keine Verankerung. 940 = 780 + 160.
      expect([...b.leer]).toEqual(['vorauszahlung_heizkosten']);
      // Die 1.880 auch nicht: sie steht nicht im Text und ist genau
      // 780 + 160 + 940, also gerechnet (ADR 0437). Bis dahin zaehlte sie hier
      // in der Summenprobe; es zaehlt die gefundene Summe.
      expect(b.gesamtmieteCent).toBe(94_000);
    });
  });

  describe('2. Ein Betrag, eine Zeile', () => {
    it('zwei gleiche Betraege an zwei Stellen sind zwei Zeilen', () => {
      // Die Durchsicht vom 2026-09-29: Heiz- und Betriebskosten je 80,00. Der
      // Rueckfall findet beide Male das erste Vorkommen, aber der Wert steht
      // zweimal im Dokument.
      const text = '| d) Heizkosten-Vorauszahlung | 80,00 | EURO |\n| e) Betriebskosten-Vorauszahlung | 80,00 | EURO |';
      const b = bereinigeMietbetraege([HK(8_000, '80,00', an('80,00', 0.9, text)), BK(8_000, '80,00', an('80,00', 0.9, text))], OHNE, [text]);
      expect(b.leer.size).toBe(0);
      expect(b.befunde).toEqual([]);
    });

    it('die schwaecher verankerte bleibt leer', () => {
      const b = bereinigeMietbetraege([HK(16_000, '160.00', an('160.00', 0.9)), BK(16_000, '160.00', an('160.00', 0.6))], OHNE, [SPALTE]);
      expect([...b.leer]).toEqual(['vorauszahlung_betriebskosten']);
    });

    // Lasse, 2026-10-05: von Betriebs- und Heizkosten behalten die
    // Betriebskosten den Betrag, als gemeinsamer Betrag fuer beide.
    it('Betriebs- und Heizkosten gleich stark: die Betriebskosten behalten den Betrag, gemeinsam', () => {
      const text = 'Miete 600,00 EUR\nVorauszahlung Betriebskosten und Heizung 240,00 EUR';
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 60_000, '600,00', an('600,00', 0.9, text)),
        BK(24_000, '240,00', an('240,00', 0.9, text)), HK(24_000, '240,00', an('240,00', 0.9, text)),
      ], OHNE, [text]);
      expect([...b.leer]).toEqual(['vorauszahlung_heizkosten']);
      expect(b.gemeinsam).toBe(true);
      expect(b.befunde.map((x) => [x.art, x.feld])).toEqual([['vertrag_betrag_doppelt', 'vorauszahlung_heizkosten']]);
      expect(b.befunde[0].text).toBe('240,00 Euro steht nur einmal im Vertrag, war aber beiden Vorauszahlungen '
        + 'zugeordnet. Vorbelegt ist er bei den Betriebskosten, als gemeinsamer Betrag für beide.');
    });

    // Issue #1525, ADR 0455: in Mark ist das Feld leer und traegt die
    // Umrechnung als Vorschlag, also "vorgeschlagen", und der Betrag in DM.
    it('in Mark: vorgeschlagen statt vorbelegt, der Betrag in DM', () => {
      const text = 'Miete 850,00 DM\nVorauszahlung Heizkosten 90,00 DM';
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 85_000, '850,00', an('850,00', 0.9, text)),
        BK(9_000, '90,00', an('90,00', 0.5, text)), HK(9_000, '90,00', an('90,00', 0.9, text)),
      ], OHNE, [text], 'DM');
      expect([...b.leer]).toEqual(['vorauszahlung_betriebskosten']);
      expect(b.befunde.map((x) => x.text)).toEqual(['90,00 DM steht nur einmal im Vertrag, war aber beiden '
        + 'Vorauszahlungen zugeordnet. Vorgeschlagen ist er nur bei den Heizkosten.']);
    });

    // Lasse, 2026-10-05: steht im Ausschnitt "je" oder "jeweils", gilt der
    // Betrag fuer beide Zeilen. Beide behalten ihn, nicht gemeinsam.
    it.each([
      ['je', 'Vorauszahlung je 80,00 EUR für Betriebs- und Heizkosten', false],
      ['je €', 'Vorauszahlung je € 80,00 für Betriebs- und Heizkosten', false],
      ['jeweils', 'Betriebs- und Heizkosten jeweils 80,00 EUR Vorauszahlung', false],
      ['jeweils hinter dem Betrag', 'Betriebs- und Heizkosten 80,00 EUR jeweils im Voraus', false],
      ['Je am Satzanfang', 'Je 80,00 EUR Vorauszahlung für Betriebs- und Heizkosten', false],
      ['ohne', 'Vorauszahlung für Betriebs- und Heizkosten 80,00 EUR', true],
      ['"je" nur im Wort', 'Vorauszahlung Betriebs- und Heizkosten jetzt 80,00 EUR', true],
      // Zweite Durchsicht vom 2026-10-05: "je" ohne Betrag dahinter zaehlt nicht.
      ['je Monat', 'Vorauszahlung Betriebs- und Heizkosten 80,00 EUR je Monat', true],
      ['je Wohnung', 'Vorauszahlung je Wohnung für Betriebs- und Heizkosten 80,00 EUR', true],
      ['je nach', 'Betriebs- und Heizkosten 80,00 EUR, je nach Verbrauch angepasst', true],
      ['je qm', 'Betriebs- und Heizkosten 80,00 EUR, abgerechnet je qm', true],
    ])('Betriebs- und Heizkosten aus einem Satz, %s', (_fall, satz, gemeinsam) => {
      const text = `Miete 500,00 EUR\n${satz}`;
      const zeilen = [
        zeile('kaltmiete', 'Kaltmiete', 50_000, '500,00', an('500,00', 0.9, text)),
        { ...BK(8_000, '80,00', an('80,00', 0.9, text)), fundstelle: satz },
        { ...HK(8_000, '80,00', an('80,00', 0.9, text)), fundstelle: satz },
      ];
      const b = bereinigeMietbetraege(zeilen, OHNE, [text]);
      expect(b.gemeinsam).toBe(gemeinsam);
      expect([...b.leer]).toEqual(gemeinsam ? ['vorauszahlung_heizkosten'] : []);
      expect(b.befunde.map((x) => x.art)).toEqual(['vertrag_betrag_doppelt']);
    });

    it('zwei Sachen gleich stark ("Garage und Stellplatz je 50,00"): beide bleiben, nur Hinweis', () => {
      const text = 'Miete 600,00 EUR\nGarage und Stellplatz je 50,00 EUR';
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 60_000, '600,00', an('600,00', 0.9, text)),
        zeile('mietsache.1', 'Garage', 5_000, '50,00', an('50,00', 0.9, text), false),
        zeile('mietsache.2', 'Stellplatz', 5_000, '50,00', an('50,00', 0.9, text), false),
      ], OHNE, [text]);
      expect(b.leer.size).toBe(0);
      expect(b.befunde.map((x) => [x.art, x.feld])).toEqual([['vertrag_betrag_doppelt', 'mietsache.1']]);
      expect(b.befunde[0].text).toContain('sehen Sie auf dem Dokument nach, in welche');
      expect([...b.gemeldet].sort()).toEqual(['mietsache.1', 'mietsache.2']);
    });

    it('Kaltmiete und Vorauszahlung gleich stark: beide bleiben, nur Hinweis', () => {
      const text = 'Garage, Miete und Nebenkosten zusammen 60,00 EUR';
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 6_000, '60,00', an('60,00', 0.9, text)),
        BK(6_000, '60,00', an('60,00', 0.9, text)),
      ], OHNE, [text]);
      expect(b.leer.size).toBe(0);
      expect(b.gemeinsam).toBe(false);
      expect(b.befunde.map((x) => x.art)).toEqual(['vertrag_betrag_doppelt']);
    });
  });

  describe('3. Die Summe ist keine Zeile', () => {
    it('eine Summe ohne die Kaltmiete ist keine Gesamtmiete', () => {
      // 100 = 50 + 50 aus Garage und Stellplatz: die Vorauszahlung bleibt.
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 60_000, '600,00', undefined),
        BK(10_000, '100,00', undefined),
        zeile('mietsache.1', 'Garage', 5_000, '50,00', undefined, false),
        zeile('mietsache.2', 'Stellplatz', 5_000, '50,00', undefined, false),
      ], OHNE, []);
      expect(b.leer.size).toBe(0);
    });

    it('ohne gelesene Kaltmiete gibt es keine Summe', () => {
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', null, null, undefined),
        BK(16_000, '160.00', undefined), HK(4_000, '40.00', undefined),
        zeile('mietsache.1', 'Garage', 20_000, '200.00', undefined, false),
      ], OHNE, []);
      expect(b.leer.size).toBe(0);
    });

    // Durchsicht vom 2026-10-05. Darf nicht: bei Kaltmiete 0 wird jede
    // Zeile, die einer anderen gleicht, geleert, eine nach der anderen.
    it('mit Kaltmiete 0 gibt es keine Summe', () => {
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 0, '0,00', undefined),
        BK(10_000, '100,00', undefined), HK(5_000, '50,00', undefined),
        zeile('mietsache.1', 'Garage', 5_000, '50,00', undefined, false),
      ], OHNE, []);
      expect(b.leer.size).toBe(0);
    });

    it('eine geleerte Zeile ist kein Summand: keine Kettenleerung', () => {
      // 300 = 100 + 200, und 500 = 100 + 400 = 100 + 300 + 100? Die 300 ist
      // schon als Summe geleert und zaehlt danach nicht mehr mit.
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 10_000, '100,00', undefined),
        BK(20_000, '200,00', undefined),
        HK(30_000, '300,00', undefined),
        zeile('mietsache.1', 'Garage', 60_000, '600,00', undefined, false),
      ], OHNE, []);
      // 300 = 100 + 200 ist die Summe; 600 = 100 + 200 + 300 waere es nur mit
      // der geleerten 300.
      expect([...b.leer]).toEqual(['vorauszahlung_heizkosten']);
    });

    it('eine Einmalzahlung ist weder Summe noch Summand (ADR 0257)', () => {
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 60_000, '600,00', undefined),
        BK(15_000, '150,00', undefined), HK(25_000, '250,00', undefined),
        { ...zeile('mietsache.1', 'Ablöse Einbauküche', 100_000, '1.000,00', undefined, false), einmalig: true },
      ], OHNE, []);
      expect(b.leer.size).toBe(0);
    });

    it('bekanntes Restrisiko (ADR 0281, Folgen): Kaltmiete 100, Betriebskosten 250, Heizkosten 150', () => {
      const b = bereinigeMietbetraege([
        zeile('kaltmiete', 'Kaltmiete', 10_000, '100,00', undefined),
        BK(25_000, '250,00', undefined), HK(15_000, '150,00', undefined),
      ], OHNE, []);
      expect([...b.leer]).toEqual(['vorauszahlung_betriebskosten']);
    });
  });
});

describe('Ein Betrag als Zahl im Text (betragImText)', () => {
  it('findet den Betrag in jeder Schreibweise, aber nicht mitten in einer anderen Zahl', () => {
    expect(betragImText(60_000, ['Miete 600 € monatlich'])).toBe(true);
    expect(betragImText(60_000, ['EUR 600.00'])).toBe(true);
    expect(betragImText(60_000, ['600,-- €'])).toBe(true);
    expect(betragImText(105_000, ['1.050,00 €'])).toBe(true);
    expect(betragImText(105_000, ['1 050,00 €'])).toBe(true);
    expect(betragImText(60_000, ['1600,00 €', '6000,00 €'])).toBe(false);
    expect(betragImText(60_000, [])).toBe(false);
  });

  // Zweite Durchsicht vom 2026-10-05: eine Zahl, die kein Geld ist, haelt
  // einen erfundenen Betrag nicht fest.
  it('zaehlt keine Flaeche, keine Kennung, kein Datum und keine nackte Ganzzahl', () => {
    expect(betragImText(8_500, ['Die Wohnung hat 85 qm.'])).toBe(false);
    expect(betragImText(8_500, ['Wohnfläche 85 m²'])).toBe(false);
    expect(betragImText(16_000, ['Wohnung Nr. 160 im Dachgeschoss'])).toBe(false);
    expect(betragImText(300, ['§ 3 Miete'])).toBe(false);
    expect(betragImText(1_604, ['Beginn am 16.04.2024'])).toBe(false);
    expect(betragImText(1_604, ['Beginn am 16.04.'])).toBe(false);
    expect(betragImText(202_400, ['Beginn am 16.04.2024'])).toBe(false);
    expect(betragImText(400, ['4 Zimmer, Küche, Bad'])).toBe(false);
    expect(betragImText(16_000, ['es wohnen dort 160 Menschen'])).toBe(false);
  });

  it('findet weiter "600 €", "600,-- €", "EUR 600.00" und Tausendertrenner aus der Texterkennung', () => {
    expect(betragImText(60_000, ['Miete 600 €'])).toBe(true);
    expect(betragImText(60_000, ['Miete 600,-- €'])).toBe(true);
    expect(betragImText(60_000, ['Miete EUR 600.00'])).toBe(true);
    expect(betragImText(60_000, ['Miete EUR 600'])).toBe(true);
    expect(betragImText(105_000, ['Miete 1\u00A0050,00 €'])).toBe(true);
    expect(betragImText(105_000, ['Miete 1\u202F050,00 €'])).toBe(true);
    expect(betragImText(105_000, ["Miete 1'050,00 €"])).toBe(true);
    expect(betragImText(105_000, ['Miete 1 050,00 €'])).toBe(true);
  });
});
