// Mietvertraege genauer lesen, Issue #1317 (Testlauf vom 2026-10-22).
//
// Die Regeln laufen am Text der Erkennung, ohne Modell (Regel 3). Die Faelle
// sind die des Testfalls TF4 bis TF8, ohne Personenbezug nachgestellt.

import { describe, expect, it } from 'vitest';
import {
  bereinigeMietbetraege, endeNurKuendbarkeit, lageOhneNebenraeume, vorauszahlungInEinemBetrag, type Mietbetrag,
} from '@/lib/beleg/vertragsangaben';
import type { Verankerung } from '@/lib/beleg/verankerung';
import { istVordruckerlaeuterung, lageNebenDerNummer, wohnungsnummerImText } from '@/lib/beleg/wohnungsnummer';
import { ohneKlammerzusatz, zahlDesBetrags, mehrwertsteuerbefund, type GepruefterMietvertrag } from '@/lib/beleg/pruefung';
import { wohnflaecheNachRegel } from '@/lib/wohnflaeche';
import { baueVorschlag } from '@/lib/server/vertragsvorschlag';

/* Der Vordruck der Verwaltung, 13 Vertraege im Lauf. */
const UNBESTIMMT = 'Das Mietverhältnis beginnt am 01.02.2023 und läuft auf unbestimmte Zeit. Die Vertragsparteien sind sich '
  + 'darüber einig, dass das Mietverhältnis frühestens 2 Jahre nach Mietbeginn, das heißt frühestens zum 31.01.2025 '
  + 'ordentlich kündbar ist.';
/* Der einzige wirklich befristete Wohnvertrag (Wohnung 15), die Gegenprobe. */
const BEFRISTET = 'Das Mietverhältnis ist für 15 Monate befristet. Es beginnt am 01.06.2026 und endet automatisch am 30.09.2027.';

describe('„frühestens kündbar“ ist nie ein Ende (TF4)', () => {
  it('erkennt den Satz des Vordrucks, an der Fundstelle wie auf der Seite', () => {
    expect(endeNurKuendbarkeit('2025-01-31', ['frühestens zum 31.01.2025 ordentlich kündbar ist'])).toBe(true);
    expect(endeNurKuendbarkeit('2025-01-31', [], [UNBESTIMMT])).toBe(true);
  });

  it('laesst ein echtes Ende stehen', () => {
    expect(endeNurKuendbarkeit('2027-09-30', ['endet automatisch am 30.09.2027'], [BEFRISTET])).toBe(false);
    expect(endeNurKuendbarkeit('2027-09-30', [], [BEFRISTET])).toBe(false);
  });

  it('richtet sich nicht nach dem gedruckten „unbestimmte Zeit“: auf einem Vordruck steht beides', () => {
    const vordruck = '☐ auf unbestimmte Zeit ☒ befristet bis zum 31.12.2027, weil der Vermieter die Räume danach selbst nutzt.';
    expect(endeNurKuendbarkeit('2027-12-31', ['☒ befristet bis zum 31.12.2027'], [vordruck])).toBe(false);
  });

  it('nimmt den Vorschlag: kein Ende, unbefristet, kein Befund zum Widerspruch', () => {
    const geprueft = {
      form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [], mietbeginn: '2023-02-01',
      mietende: '2025-01-31', wohnflaecheHundertstel: null, kaltmieteCent: 43_000, kaltmieteRechnerischCent: null,
      vorauszahlungBetriebskostenCent: null, vorauszahlungHeizkostenCent: null, kautionCent: null, mieter: 1,
      hatUmlagevereinbarung: true, konfidenz: 1,
      befunde: [{ feld: 'mietende', gewicht: 'schwer', art: 'vertrag_befristung_widerspruch', text: 'x' }],
    } as unknown as GepruefterMietvertrag;
    const roh = {
      dokumentart: 'mietvertrag', befristung: 'befristet', mietende: '2025-01-31',
      mietende_fundstelle: 'frühestens zum 31.01.2025 ordentlich kündbar ist',
      befristung_fundstelle: 'läuft auf unbestimmte Zeit',
      mieter: [{ vorname: 'Anna', nachname: 'Muster', fundstelle: 'Anna Muster' }],
    };
    const v = baueVorschlag(geprueft, roh, {}, {}, [{ nummer: 1, datei: 'v.pdf', text: UNBESTIMMT }]);
    expect(v.felder.ende?.wert).toBeNull();
    expect(v.felder.befristung?.wert).toBe('unbefristet');
    expect(v.befunde.some((b) => b.art === 'vertrag_befristung_widerspruch')).toBe(false);
  });
});

describe('Die Lage ohne Nebenraeume und ohne Vordrucktext (TF5, TF6)', () => {
  it('schneidet den Kellerraum ab und laesst die Nummer stehen (Gewerbepachtvertrag)', () => {
    expect(lageOhneNebenraeume('Erdgeschoss: Einheit Nr. 11 (Gewerbe-Einheit), Kellerraum Nr. 1')).toBe('Erdgeschoss, Einheit Nr. 11');
    expect(lageOhneNebenraeume('a) Erdgeschoss links b) Kellerraum')).toBe('Erdgeschoss links');
    expect(lageOhneNebenraeume('2. OG rechts und Stellplatz 4')).toBe('2. OG rechts');
  });

  it('laesst eine Lage, die mit dem Wort beginnt, und eine ohne Nebenraum', () => {
    expect(lageOhneNebenraeume('Kellergeschoss links')).toBe('Kellergeschoss links');
    expect(lageOhneNebenraeume('2. OG rechts')).toBe('2. OG rechts');
    expect(lageOhneNebenraeume(null)).toBeNull();
  });

  it('erkennt den Hilfetext des Vordrucks an der Fundstelle (Einheitsmietvertrag 2003)', () => {
    expect(istVordruckerlaeuterung('Vorderhaus')).toBe(false);
    expect(istVordruckerlaeuterung('(genaue Anschrift und genaue Lagebezeichnung nach Vorderhaus, Seitenflügel, Queregebäude, '
      + 'Stockwerk, rechts, links, Mitte)')).toBe(true);
  });
});

describe('„Einheit Nr.“ ist eine Nummer (TF5)', () => {
  it('liest die Nummer der Gewerbeeinheit', () => {
    expect(wohnungsnummerImText([{ text: 'folgende Räume: a) Erdgeschoss: Einheit Nr. 11 (Gewerbe-Einheit) b) Kellerraum Nr. 1' }])
      ?.nummer).toBe('11');
  });
});

describe('Die Lage neben der sicher gelesenen Nummer (TF8)', () => {
  it('findet hinter „Wohnung Nr: 005“ dieselbe Lage, abgekuerzt', () => {
    expect(lageNebenDerNummer([{ text: 'Mietvertrag\nWohnung Nr: 005 2.OG re\n' }], '005')).toBe('2.OG re');
    expect(lageNebenDerNummer([{ text: 'Wohnung Nr: 006 2.OG li' }], '005')).toBeNull();
  });
});

describe('Ein Betrag fuer Betriebs- und Heizkosten (TF7)', () => {
  const ohneHeizung = { vorauszahlung_heizkosten: null };
  it('ja beim Vordruck der Verwaltung: saemtliche Betriebskosten, keine Heizkostenzeile', () => {
    const zeile = 'Vorauszahlung für sämtliche Betriebskosten im Sinne des § 2 BetrKV 120,00 €';
    expect(vorauszahlungInEinemBetrag({ ...ohneHeizung, vorauszahlung_betriebskosten: '120,00', vorauszahlung_betriebskosten_fundstelle: zeile },
      [`Miete 430,00 €\n${zeile}`])).toBe(true);
  });

  it('ja, wenn die Heizkostenzeile „d + e“ sagt', () => {
    expect(vorauszahlungInEinemBetrag({ ...ohneHeizung, vorauszahlung_betriebskosten: '125,00', vorauszahlung_betriebskosten_fundstelle: 'e) 125,00' },
      ['d) Heizkosten / Warmwasser-Vorauszahlung d + e\ne) Betriebskostenvorauszahlung 125,00'])).toBe(true);
  });

  // Die Seiten aus der Nachpruefung vom 2026-10-27, im Wortlaut des Vordrucks
  // und ohne Personenbezug. Bis dahin liefen die Tests nur auf kurzen
  // Seitentexten, und die Regel fiel auf den echten Vertraegen 16 von 16 Mal.
  const seiteMiete = '# § 3 Miete\n\n1. Die Zusammensetzung der monatlichen Miete zum Zeitpunkt des Vertragsschlusses ergibt sich wie folgt:\n\n'
    + '|   | EURO  |\n| --- | --- |\n|  Nettokaltmiete Wohnung | 650,00  |\n|  Nettomiete Garage | 60,00  |\n'
    + '|  gemäß § 556 Abs. 1 BGB sämtliche Betriebskosten im Sinne des § 2 Betriebskostenverordnung (BetrKV) in der jeweils geltenden Fassung (siehe Anhang zum Mietvertrag) |   |\n'
    + '|  hierauf leistet er Vorauszahlungen | 140,00  |\n';
  const seiteModernisierung = '2. Die Sammelheizung und Warmwasserversorgung kann der Vermieter auf andere Heizstoffe umstellen oder z. B. an die Fernheizung anschließen.\n\n# § 12 Gewährleistung\n';
  const seiteAnhang = 'c) bei verbundener Etagenheizung und Warmwasserversorgungsanlagen entsprechend Nummer 4 Buchstabe d und entsprechend Nummer 2, soweit sie nicht dort bereits berücksichtigt sind;\n';

  it('ja beim Vordruck der Verwaltung, auch wenn Seite 6 und der Anhang die Heizungsanlage beschreiben', () => {
    expect(vorauszahlungInEinemBetrag({ ...ohneHeizung, vorauszahlung_betriebskosten: '140,00', vorauszahlung_betriebskosten_fundstelle: 'hierauf leistet er Vorauszahlungen | 140,00' },
      [seiteMiete, seiteModernisierung, seiteAnhang])).toBe(true);
  });

  it('ja, wenn „d +e“ in der Spalte der Betraege steht, weit weg von der Beschriftung d)', () => {
    const seite = '# § 3 Miete\n\n# 1. Die Miete beträgt monatlich für\n\na) Wohnung\nb) Geschäftsräume\nc) Sonstiges (Garage, Einstellplatz, Garten)\n'
      + 'd) Heizkosten / Warmwasser-Vorauszahlung\ne) sonstige Betriebskosten-Vorauszahlungen (siehe folg. Ziffer 2)\n\n'
      + '|  725,00 | Euro  |\n| --- | --- |\n|  --- | Euro  |\n|  --- | Euro  |\n|  d +e | Euro  |\n|  125,00 | Euro  |\n|  zusammen 850,00 | Euro  |\n';
    expect(vorauszahlungInEinemBetrag({ ...ohneHeizung, vorauszahlung_betriebskosten: '125,00', vorauszahlung_betriebskosten_fundstelle: '125,00 | Euro' },
      [seite])).toBe(true);
  });

  it('nein bei demselben Vordruck, wenn in der Zeile d ein Betrag steht', () => {
    const seite = 'a) Wohnung\nd) Heizkosten / Warmwasser-Vorauszahlung\ne) sonstige Betriebskosten-Vorauszahlungen\n\n'
      + '|  410,00 | Euro  |\n|  --- | Euro  |\n|  --- | Euro  |\n|  --- | Euro  |\n|  60,00 | Euro  |\n';
    expect(vorauszahlungInEinemBetrag({ ...ohneHeizung, vorauszahlung_betriebskosten: '60,00', vorauszahlung_betriebskosten_fundstelle: '60,00 | Euro' },
      [seite])).toBe(false);
  });

  it('nein beim Einheitsmietvertrag von 2003: Heizung in Eigenabrechnung', () => {
    expect(vorauszahlungInEinemBetrag({ ...ohneHeizung, vorauszahlung_betriebskosten: '100,00', vorauszahlung_betriebskosten_fundstelle: 'Betriebskostenvorschuss 100,00' },
      ['Betriebskostenvorschuss 100,00\nHeizkostenvorschuss Eigenabrechnung'])).toBe(false);
  });

  it('nein, wo die Anmerkung des Modells nur zufaellig „heiz“ und „betrag“ enthaelt', () => {
    expect(vorauszahlungInEinemBetrag({ ...ohneHeizung, vorauszahlung_betriebskosten: '100,00', vorauszahlung_betriebskosten_fundstelle: 'Nebenkosten 100,00',
      anmerkung: 'Die beheizte Fläche ist kleiner; der Restbetrag steht oben.' })).toBe(false);
  });
});

describe('Kaution, Wohnflaeche und Mehrwertsteuer', () => {
  it('liest eine Kaution mit Erlaeuterung in Klammern (Wohnung 19: 880 €, nicht 0 €)', () => {
    expect(zahlDesBetrags('880.- € (entspricht zwei Monatsmieten)')).toBe(88_000);
    expect(ohneKlammerzusatz('880.- € (entspricht 2 Monatsmieten)')).toBe('880.- €');
    expect(ohneKlammerzusatz('1.760,00 (1.760,00 €)')).toBe('1.760,00 (1.760,00 €)');
  });

  it('nimmt die Groesse der Wohnung, nie die beheizte Flaeche (Wohnung 15: 36,95 m²)', () => {
    // Wie im Vordruck je eine Zeile; tests/wohnflaeche.test.ts haelt die Regel am selben Vordruck.
    const seite = '2. Die Größe der Wohnung beträgt ca. 36,95 m².\nDie beheizte Fläche beträgt 35,19 m².';
    expect(wohnflaecheNachRegel([seite])).toMatchObject({ art: 'wert', hundertstel: 3_695 });
  });

  it('sagt die Mehrwertsteuer in zwei kurzen Saetzen aus dem Katalog (Notiz 28)', () => {
    expect(mehrwertsteuerbefund().text).toBe('Im Vertrag ist Mehrwertsteuer vereinbart. Übernommen sind die Beträge ohne Mehrwertsteuer.');
  });
});

describe('Die Pachtsache ist keine zweite Sache (TF5, Notiz 28)', () => {
  const SEITE = '4.1 Die Pacht beträgt monatlich 1.458,00 EUR\nMiete Stellplatz 70,00 EUR';
  const an = (wert: string): Verankerung => {
    const von = SEITE.indexOf(wert);
    return { gesucht: true, gefunden: true, treffer: 1, von, bis: von + wert.length, minimum: 0.99, mittel: 0.99, woerter: 1 };
  };
  const zeile = (feld: string, name: string, fest: boolean, cent: number, wert: string): Mietbetrag => ({
    feld, name, fest, cent, wert, anker: an(wert),
  });

  it('behaelt die Pacht als Kaltmiete und nennt die Zeile „Gewerbeanteil“ nicht', () => {
    const b = bereinigeMietbetraege([
      zeile('kaltmiete', 'Kaltmiete', true, 145_800, '1.458,00'),
      zeile('mietsache.1', 'Gewerbeanteil', false, 145_800, '1.458,00'),
      zeile('mietsache.2', 'Stellplatz', false, 7_000, '70,00'),
    ], { cent: null, anker: undefined }, [SEITE]);
    expect([...b.leer]).toEqual(['mietsache.1']);
    expect(b.befunde.filter((x) => x.art === 'vertrag_betrag_doppelt')).toEqual([]);
  });

  it('meldet weiter, wo eine echte zweite Sache denselben Betrag bekam', () => {
    const b = bereinigeMietbetraege([
      zeile('kaltmiete', 'Kaltmiete', true, 145_800, '1.458,00'),
      zeile('mietsache.1', 'Garage', false, 145_800, '1.458,00'),
    ], { cent: null, anker: undefined }, [SEITE]);
    expect(b.befunde.map((x) => x.art)).toContain('vertrag_betrag_doppelt');
  });
});
