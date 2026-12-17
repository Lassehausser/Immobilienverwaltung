// Tests zur Gegenrechnung des Mietvertrags.
//
// Der Vertrag ist das duennste Dokument im Haus, was Nachrechnen angeht: er
// traegt keine Positionssumme. Was er hergibt, sind vier echte Proben, und
// jede davon steht hier mit ihrem Gegenfall.
//
// Die IBAN ist die interessanteste. Sie ist die einzige Stelle im ganzen
// Beleglauf, an der ein einzelnes verlesenes Zeichen ohne Sollwert und ohne
// Vergleich auffaellt. Siehe ADR 0072.

import { describe, expect, it } from 'vitest';
import { dmZuEuroCent } from '@/lib/abrechnung/geld';
import {
  dmPfennig, flaecheZuHundertstel, istIban, markkautionOhneMietwaehrung, pruefeMietvertrag,
  waehrungDesVertrags, type RohMietvertrag,
} from '@/lib/beleg/pruefung';
import schema from '@/lib/beleg/mietvertrag-schema.json';

/** Ein vollstaendiger, in sich stimmiger Vertrag. Grundlage jedes Falls unten. */
function vertrag(aenderung: Partial<RohMietvertrag> = {}): RohMietvertrag {
  return {
    dokumentart: 'mietvertrag',
    anmerkung: null,
    vermieter: 'Erika und Max Mustermann GbR',
    mieter: [{ vorname: 'Maria', nachname: 'Schulz', fundstelle: 'Frau Maria Schulz' }],
    objekt_strasse: 'Musterstrasse',
    objekt_hausnummer: '12a',
    objekt_plz: '76133',
    objekt_ort: 'Karlsruhe',
    einheit_lage: 'Erdgeschoss links',
    // Seit ADR 0507: nur bei einem ganz vermieteten Haus gefuellt.
    mietgegenstand_haus: null,
    einheit_etage: null,
    zimmer: '3',
    wohnflaeche_m2: '74,30',
    nutzungsart: 'wohnen',
    mietbeginn: '2019-10-01',
    mietende: null,
    kaltmiete: '620,00',
    vorauszahlung_betriebskosten: '110,00',
    vorauszahlung_heizkosten: '70,00',
    // Seit Issue #96 eine Liste. Eine Lesung von davor traegt stattdessen
    // `sonstige_miete` (`alteLesung` unten).
    mietsachen: [],
    mitvermietet_ohne_preis: [],
    wohnungszubehoer: [],
    gesamtmiete: '800,00',
    kaution: '1.860,00',
    umlagevereinbarung: [{ text: 'Betriebskosten im Sinne der Betriebskostenverordnung', fundstelle: null }],
    verteilerschluessel: [{ kostenart_text: null, schluessel_text: 'Wohnflaeche' }],
    mieter_iban: 'DE89 3704 0044 0532 0130 00',
    mieter_email: null,
    mieter_telefon: null,
    personenzahl_bei_einzug: '2',
    // Seit ADR 0219 im Fragebogen. Null heisst: der Vertrag sagt nichts dazu.
    befristung: null,
    waehrung: null,
    ...aenderung,
  };
}

/**
 * Eine Lesung von vor der Liste: ohne `mietsachen`, mit der einen
 * `sonstige_miete`. So liegen schon gelesene Vertraege da, und sie werden
 * nicht neu gelesen (Entscheidung von Lasse vom 2026-09-30).
 */
function alteLesung(aenderung: Partial<RohMietvertrag> = {}): RohMietvertrag {
  const { mietsachen: _ohne, ...alt } = vertrag(aenderung);
  void _ohne;
  return alt;
}

describe('Das Schema und die Gegenrechnung sagen dasselbe', () => {
  // Dieselbe Klammer wie bei feldverzeichnis.test.ts: ein Feld im Schema, das
  // die Pruefung nicht kennt, wird gelesen und nie angesehen.
  it('nennt jedes Pflichtfeld des Schemas auch in der Rohfassung', () => {
    const imSchema = schema.schema.required.filter((f) => !f.endsWith('_fundstelle'));
    const inDerPruefung = Object.keys(vertrag());
    for (const feld of imSchema) expect(inDerPruefung, feld).toContain(feld);
  });

  it('fragt keine Angaben ab, die niemand braucht', () => {
    // Art. 5 Abs. 1 lit. c DSGVO, festgehalten in ADR 0072. Diese Angaben
    // stehen auf vielen Vertraegen und keine davon traegt eine Abrechnung.
    //
    // Geprueft werden die Feldnamen und nicht der ganze Text: der Kommentar am
    // Schema zaehlt dieselben Woerter auf, um zu sagen, dass sie fehlen.
    const verboten = ['geburtsdatum', 'ausweisnummer', 'arbeitgeber', 'buergschaft', 'vorwohnung', 'beruf'];
    const felder = Object.keys(schema.schema.properties).join(' ').toLowerCase();
    for (const f of verboten) expect(felder, f).not.toContain(f);
  });
});

describe('Die Pruefziffer der IBAN', () => {
  it('nimmt eine gueltige IBAN an, mit und ohne Leerzeichen', () => {
    expect(istIban('DE89370400440532013000')).toBe(true);
    expect(istIban('DE89 3704 0044 0532 0130 00')).toBe(true);
    expect(istIban('de89370400440532013000')).toBe(true);
  });

  it('nimmt auch auslaendische IBAN an', () => {
    expect(istIban('AT611904300234573201')).toBe(true);
    expect(istIban('FR1420041010050500013M02606')).toBe(true);
  });

  it('faellt bei einer einzigen verlesenen Ziffer', () => {
    // Genau der Fall, um dessentwillen die Probe da ist: die letzte Null ist
    // eine Eins geworden. Ohne Pruefziffer faellt das niemandem auf.
    expect(istIban('DE89370400440532013001')).toBe(false);
  });

  it('faellt bei einem Zifferndreher', () => {
    expect(istIban('DE89370400440532010300')).toBe(false);
  });

  it('weist ab, was keine IBAN ist', () => {
    expect(istIban(null)).toBe(false);
    expect(istIban('')).toBe(false);
    expect(istIban('Sparkasse Karlsruhe')).toBe(false);
    expect(istIban('DE89')).toBe(false);
  });
});

describe('Die Flaechenangabe', () => {
  it('liest die deutsche Schreibweise', () => {
    expect(flaecheZuHundertstel('74,30')).toBe(7430);
    expect(flaecheZuHundertstel('74,3')).toBe(7430);
    expect(flaecheZuHundertstel('120')).toBe(12000);
  });

  it('laesst die Einheit weg, wenn sie mitgelesen wurde', () => {
    expect(flaecheZuHundertstel('74,30 m²')).toBe(7430);
    expect(flaecheZuHundertstel('74,30 qm')).toBe(7430);
  });

  it('gibt null zurueck, wo nichts steht', () => {
    expect(flaecheZuHundertstel(null)).toBe(null);
    expect(flaecheZuHundertstel('etwa drei Zimmer')).toBe(null);
  });
});

describe('Ein stimmiger Vertrag', () => {
  const g = pruefeMietvertrag(vertrag());

  it('geht ohne Befund durch', () => {
    expect(g.befunde).toEqual([]);
    expect(g.istMietvertrag).toBe(true);
    // 'gesperrt' und nicht 'vollstaendig': der Vertrag ist vollstaendig
    // gelesen und traegt trotzdem nie eine Kostenzeile. Beides zugleich.
    expect(g.ausgang).toBe('gesperrt');
  });

  it('gibt die Betraege in ganzen Cent zurueck', () => {
    expect(g.kaltmieteCent).toBe(62000);
    expect(g.vorauszahlungBetriebskostenCent).toBe(11000);
    expect(g.vorauszahlungHeizkostenCent).toBe(7000);
    expect(g.kautionCent).toBe(186000);
    expect(g.wohnflaecheHundertstel).toBe(7430);
  });

  it('zaehlt die Mieter und kennt die Umlagevereinbarung', () => {
    expect(g.mieter).toBe(1);
    expect(g.hatUmlagevereinbarung).toBe(true);
  });
});

describe('Die Summenprobe', () => {
  it('faellt, wenn die Gesamtmiete nicht die Summe ist', () => {
    // 620 + 110 + 70 sind 800, nicht 780.
    const g = pruefeMietvertrag(vertrag({ gesamtmiete: '780,00' }));
    const b = g.befunde.find((x) => x.feld === 'gesamtmiete');
    expect(b?.gewicht).toBe('schwer');
    expect(b?.text).toContain('800,00 Euro');
    expect(g.konfidenz).toBeLessThanOrEqual(0.49);
  });

  it('prueft nichts, wenn keine Gesamtmiete auf dem Blatt steht', () => {
    // Sie selbst auszurechnen und dann gegen sich zu halten waere keine Probe.
    const g = pruefeMietvertrag(vertrag({ gesamtmiete: null }));
    expect(g.befunde.filter((b) => b.feld === 'gesamtmiete')).toEqual([]);
  });

  it('rechnet mit null, wo eine Vorauszahlung fehlt', () => {
    const g = pruefeMietvertrag(vertrag({
      vorauszahlung_heizkosten: null,
      gesamtmiete: '730,00',
    }));
    expect(g.befunde.filter((b) => b.feld === 'gesamtmiete')).toEqual([]);
  });
});

describe('Die Kautionsgrenze nach § 551 BGB', () => {
  it('laesst genau drei Kaltmieten durch', () => {
    const g = pruefeMietvertrag(vertrag({ kaution: '1.860,00' }));
    expect(g.befunde.filter((b) => b.feld === 'kaution')).toEqual([]);
  });

  it('meldet, was darueber liegt, und nennt beide moeglichen Gruende', () => {
    const g = pruefeMietvertrag(vertrag({ kaution: '2.500,00' }));
    const b = g.befunde.find((x) => x.feld === 'kaution');
    expect(b?.gewicht).toBe('leicht');
    expect(b?.text).toContain('verlesen');
    expect(b?.text).toContain('unwirksam');
  });

  it('deckelt die Konfidenz nicht, weil das Gelesene richtig sein kann', () => {
    const g = pruefeMietvertrag(vertrag({ kaution: '2.500,00' }));
    expect(g.konfidenz).toBeGreaterThan(0.49);
  });
});

describe('Die Zeitspanne', () => {
  it('nimmt einen unbefristeten Vertrag an', () => {
    const g = pruefeMietvertrag(vertrag({ mietende: null }));
    expect(g.befunde.filter((b) => b.feld === 'mietende')).toEqual([]);
    expect(g.mietende).toBe(null);
  });

  it('meldet ein Ende vor dem Beginn', () => {
    const g = pruefeMietvertrag(vertrag({ mietbeginn: '2019-10-01', mietende: '2019-09-30' }));
    const b = g.befunde.find((x) => x.feld === 'mietende');
    expect(b?.gewicht).toBe('schwer');
  });

  it('meldet einen Mietbeginn, der kein Datum ist', () => {
    const g = pruefeMietvertrag(vertrag({ mietbeginn: '2019-02-31' }));
    expect(g.befunde.find((x) => x.feld === 'mietbeginn')?.gewicht).toBe('schwer');
  });
});

describe('Die Wohnflaeche', () => {
  it('meldet eine verrutschte Stelle als leichten Befund', () => {
    // Das Komma ist verlorengegangen: aus 74,30 wurde 7430.
    const g = pruefeMietvertrag(vertrag({ wohnflaeche_m2: '7430,00' }));
    const b = g.befunde.find((x) => x.feld === 'wohnflaeche_m2');
    expect(b?.gewicht).toBe('leicht');
    expect(b?.text).toContain('7430');
  });

  it('laesst eine grosse, aber moegliche Wohnung durch', () => {
    // 240 Quadratmeter sind ungewoehnlich und kommen vor. Die Schranke faengt
    // die verrutschte Stelle, nicht das grosse Haus.
    const g = pruefeMietvertrag(vertrag({ wohnflaeche_m2: '240,00' }));
    expect(g.befunde.filter((b) => b.feld === 'wohnflaeche_m2')).toEqual([]);
  });

  it('meldet eine unlesbare Flaeche als schweren Befund', () => {
    const g = pruefeMietvertrag(vertrag({ wohnflaeche_m2: 'ca. drei Zimmer' }));
    expect(g.befunde.find((x) => x.feld === 'wohnflaeche_m2')?.gewicht).toBe('schwer');
  });
});

describe('Was fehlen darf und was nicht', () => {
  it('laesst einen Vertrag ohne Wohnflaeche gelten', () => {
    // Bis zum 2026-09-11 war sie hier Pflicht und der Vertrag damit
    // unvollstaendig. Gemessen an einem echten Blatt: der verbreitete Vordruck
    // des Verlags fuer Hausbesitzer fragt die Wohnflaeche gar nicht ab. Eine
    // Pflicht, die das haeufigste Formular nicht erfuellen kann, ist keine
    // Pruefung. Verlangt wird sie jetzt beim Rechnen. Das ist eine **neue
    // Entscheidung** und kein abweichender Wert, siehe ADR 0090 und Regel 5.
    const g = pruefeMietvertrag(vertrag({ wohnflaeche_m2: null }));
    expect(g.ausgang).toBe('gesperrt');
    expect(g.fehlend.map((f) => f.feld)).not.toContain('wohnflaeche_m2');
    expect(g.wohnflaecheHundertstel).toBeNull();
  });

  it('meldet einen Vertrag ohne lesbaren Mieter', () => {
    const g = pruefeMietvertrag(vertrag({ mieter: [] }));
    expect(g.mieter).toBe(0);
    expect(g.befunde.find((x) => x.feld === 'mieter')?.gewicht).toBe('schwer');
  });

  it('zaehlt einen Mieter ohne Nachnamen nicht mit', () => {
    const g = pruefeMietvertrag(vertrag({
      mieter: [{ vorname: 'Maria', nachname: null, fundstelle: null }],
    }));
    expect(g.mieter).toBe(0);
  });

  it('nimmt ein Ehepaar als zwei Mieter', () => {
    const g = pruefeMietvertrag(vertrag({
      mieter: [
        { vorname: 'Maria', nachname: 'Schulz', fundstelle: null },
        { vorname: 'Jonas', nachname: 'Schulz', fundstelle: null },
      ],
    }));
    expect(g.mieter).toBe(2);
  });

  // Entscheidung des Gruenders, ADR 0072: viele Vertraege regeln die Umlage
  // nicht. Sie kommt dann aus einer frueheren Abrechnung, und das ist eine
  // Aufgabe fuer den Vermieter, kein Mangel des Blattes.
  it('macht aus einer fehlenden Umlagevereinbarung keinen Befund', () => {
    const g = pruefeMietvertrag(vertrag({ umlagevereinbarung: [] }));
    expect(g.hatUmlagevereinbarung).toBe(false);
    expect(g.befunde.filter((b) => b.feld === 'umlagevereinbarung')).toEqual([]);
    expect(g.ausgang).toBe('gesperrt');
  });
});

describe('Ein Blatt, das kein Mietvertrag ist', () => {
  it('sagt es und behauptet nichts weiter', () => {
    const g = pruefeMietvertrag(vertrag({ dokumentart: 'sonstiges' }));
    expect(g.istMietvertrag).toBe(false);
  });
});

describe('Die Form sagt, welcher Fragebogen gelesen hat', () => {
  // ADR 0083. Ohne dieses Feld muesste die Ablage raten, welche der drei
  // geprueften Formen vor ihr liegt.
  it('steht am geprueften Vertrag', () => {
    expect(pruefeMietvertrag(vertrag()).form).toBe('mietvertrag');
  });

  it('steht auch, wenn das Blatt kein Mietvertrag war', () => {
    expect(pruefeMietvertrag(vertrag({ dokumentart: 'sonstiges' })).form).toBe('mietvertrag');
  });
});

// Die Summenprobe in beide Richtungen, seit ADR 0084.
//
// Gemessen am 2026-09-11: ein Vertrag mit handschriftlicher Kaltmiete 900,00,
// Vorauszahlung 160,00 und "zusammen 1.060,00". Die Texterkennung hatte die
// 900,00 mit 0,99 Sicherheit, die Zuordnung liess sie viermal aus. Die Probe
// setzte genau dann aus, wenn sie gebraucht wurde.
describe('Wenn die Kaltmiete fehlt und die Gesamtmiete dasteht', () => {
  const ohneKaltmiete = vertrag({
    kaltmiete: null,
    vorauszahlung_betriebskosten: '160,00',
    vorauszahlung_heizkosten: null,
    gesamtmiete: '1.060,00',
  });

  it('ist das ein schwerer Befund an der Kaltmiete', () => {
    const g = pruefeMietvertrag(ohneKaltmiete);
    const b = g.befunde.find((x) => x.feld === 'kaltmiete');
    expect(b?.gewicht).toBe('schwer');
    expect(b?.text).toContain('nicht gelesen');
    expect(b?.text).toContain('900,00');
  });

  it('nennt die Differenz als Vorschlag, nicht als Wert', () => {
    const g = pruefeMietvertrag(ohneKaltmiete);
    expect(g.kaltmieteCent).toBeNull();
    expect(g.kaltmieteRechnerischCent).toBe(90_000);
  });

  it('deckelt die Konfidenz wie jeder schwere Befund', () => {
    expect(pruefeMietvertrag(ohneKaltmiete).konfidenz).toBeLessThanOrEqual(0.49);
  });

  it('schlaegt nichts vor, wenn keine Vorauszahlung gelesen wurde', () => {
    // Dann waere die Differenz die ganze Gesamtmiete, und die kann eine
    // Warmmiete sein. Der Befund bleibt, der Vorschlag nicht.
    const g = pruefeMietvertrag(vertrag({
      kaltmiete: null, vorauszahlung_betriebskosten: null, vorauszahlung_heizkosten: null, gesamtmiete: '1.060,00',
    }));
    expect(g.befunde.some((x) => x.feld === 'kaltmiete' && x.gewicht === 'schwer')).toBe(true);
    expect(g.kaltmieteRechnerischCent).toBeNull();
  });

  it('schlaegt nichts vor, wenn die Differenz nicht positiv ist', () => {
    const g = pruefeMietvertrag(vertrag({
      kaltmiete: null, vorauszahlung_betriebskosten: '1.200,00', vorauszahlung_heizkosten: null, gesamtmiete: '1.060,00',
    }));
    expect(g.kaltmieteRechnerischCent).toBeNull();
    expect(g.befunde.some((x) => x.feld === 'kaltmiete')).toBe(true);
  });

  it('rechnet beide Vorauszahlungen heraus', () => {
    const g = pruefeMietvertrag(vertrag({
      kaltmiete: null, vorauszahlung_betriebskosten: '110,00', vorauszahlung_heizkosten: '70,00', gesamtmiete: '800,00',
    }));
    expect(g.kaltmieteRechnerischCent).toBe(62_000);
  });

  it('bleibt still, wenn beides fehlt', () => {
    const g = pruefeMietvertrag(vertrag({ kaltmiete: null, gesamtmiete: null }));
    expect(g.befunde.filter((x) => x.feld === 'kaltmiete')).toEqual([]);
    expect(g.kaltmieteRechnerischCent).toBeNull();
  });

  it('bleibt still, wenn die Kaltmiete gelesen wurde', () => {
    const g = pruefeMietvertrag(vertrag());
    expect(g.kaltmieteRechnerischCent).toBeNull();
    expect(g.befunde.filter((x) => x.feld === 'kaltmiete')).toEqual([]);
  });
});

// Die sonstige Miete, seit ADR 0125.
//
// Zu vielen Wohnungen gehoert eine Garage oder ein Stellplatz, und die Miete
// dafuer steht auf demselben Blatt in einer eigenen Zeile. Bis zum 2026-09-19
// las das Schema diese Zeile nicht. Die Folge war kein fehlender Wert, sondern
// ein **falscher Befund**: Kaltmiete plus Vorauszahlungen waren dann weniger
// als die Gesamtmiete, und ein richtiger Vertrag bekam einen schweren Befund
// mit gedeckelter Konfidenz. Issue #96.
describe('Eine Garage oder ein Stellplatz in der Gesamtmiete', () => {
  // 620 Wohnung + 50 Garage + 110 + 70 sind 850.
  const mitGarage = alteLesung({ sonstige_miete: '50,00', gesamtmiete: '850,00' });

  it('laesst die Summenprobe aufgehen statt sie anschlagen zu lassen', () => {
    const g = pruefeMietvertrag(mitGarage);
    expect(g.befunde.filter((x) => x.feld === 'gesamtmiete')).toEqual([]);
  });

  it('steht als eigener Betrag in der geprueften Fassung', () => {
    expect(pruefeMietvertrag(mitGarage).sonstigeMieteCent).toBe(5_000);
    // Und faellt ausdruecklich nicht in die Kaltmiete.
    expect(pruefeMietvertrag(mitGarage).kaltmieteCent).toBe(62_000);
  });

  it('gibt keinen Befund mehr — der Betrag wird gespeichert', () => {
    // Bis ADR 0126 stand hier ein leichter Befund, der sagte, der Betrag
    // verschwinde spurlos. Er tut es nicht mehr: er geht in die Mietstufe und
    // in den Abgleich der Zahlungseingaenge.
    expect(pruefeMietvertrag(mitGarage).befunde.filter((x) => x.feld === 'sonstige_miete'))
      .toEqual([]);
  });

  it('reicht die Bezeichnung vom Blatt durch, aufgeraeumt', () => {
    const g = pruefeMietvertrag(alteLesung({
      sonstige_miete: '50,00', sonstige_miete_bezeichnung: '  Garage  ', gesamtmiete: '850,00',
    }));
    expect(g.sonstigeMieteBezeichnung).toBe('Garage');
  });

  it('macht aus einer leeren Bezeichnung null', () => {
    // Sonst stuende eine Bezeichnung ohne Inhalt in der Datenbank und saehe
    // von einer echten nicht zu unterscheiden aus.
    const g = pruefeMietvertrag(alteLesung({
      sonstige_miete: '50,00', sonstige_miete_bezeichnung: '   ', gesamtmiete: '850,00',
    }));
    expect(g.sonstigeMieteBezeichnung).toBeNull();
  });

  it('deckelt die Konfidenz nicht — das Blatt ist in Ordnung', () => {
    expect(pruefeMietvertrag(mitGarage).konfidenz).toBeGreaterThan(0.49);
  });

  it('schweigt, wo es keine gibt', () => {
    const g = pruefeMietvertrag(vertrag());
    expect(g.sonstigeMieteCent).toBeNull();
    expect(g.befunde.filter((x) => x.feld === 'sonstige_miete')).toEqual([]);
  });

  it('faellt weiter, wenn die Summe auch mit ihr nicht stimmt', () => {
    // 620 + 50 + 110 + 70 sind 850, nicht 900.
    const g = pruefeMietvertrag(alteLesung({ sonstige_miete: '50,00', gesamtmiete: '900,00' }));
    const b = g.befunde.find((x) => x.feld === 'gesamtmiete');
    expect(b?.gewicht).toBe('schwer');
    expect(b?.text).toContain('850,00');
    // Der Text nennt, was addiert wurde, sonst sucht der Vermieter an der
    // falschen Zeile.
    expect(b?.text).toContain('sonstige Miete');
  });

  it('wird aus der zurueckgerechneten Kaltmiete herausgerechnet', () => {
    // Ohne diese Zeile waere der Vorschlag 670,00 statt 620,00 — plausibel
    // aussehend und um die Garagenmiete zu hoch. Das ist der Fall aus dem
    // Nachtrag zu Issue #96 vom 2026-09-18.
    const g = pruefeMietvertrag(alteLesung({
      kaltmiete: null, sonstige_miete: '50,00', gesamtmiete: '850,00',
    }));
    expect(g.kaltmieteRechnerischCent).toBe(62_000);
    const b = g.befunde.find((x) => x.feld === 'kaltmiete');
    expect(b?.text).toContain('620,00');
    expect(b?.text).toContain('sonstige Miete');
  });

  it('traegt die Warmmietenschwelle nicht mit', () => {
    // Steht nur Gesamtmiete und Garage da, ist die Differenz Kaltmiete plus
    // beide Vorauszahlungen — also wieder eine Warmmiete. Kein Vorschlag.
    const g = pruefeMietvertrag(alteLesung({
      kaltmiete: null,
      vorauszahlung_betriebskosten: null,
      vorauszahlung_heizkosten: null,
      sonstige_miete: '50,00',
      gesamtmiete: '850,00',
    }));
    expect(g.kaltmieteRechnerischCent).toBeNull();
    expect(g.befunde.some((x) => x.feld === 'kaltmiete' && x.gewicht === 'schwer')).toBe(true);
  });
});

// Issue #315. Die Kaution steht auf Altvertraegen oft in Mark. Bis zum
// 2026-09-24 war sie dann "nicht als Betrag zu lesen", und der Vermieter
// rechnete im Kopf um.
describe('Die Kaution in Deutscher Mark', () => {
  it.each([
    ['3.520 DM', 352_000],
    ['3.520,00 DM', 352_000],
    ['DM 3.520,00', 352_000],
    ['3.520,00 D-Mark', 352_000],
    ['3520 DEM', 352_000],
    // Bis zum 2026-09-29 null: der Strich statt der Pfennige war keine
    // Schreibweise, die gelesen wurde. Seit ADR 0219 ist er eine (Issue #463,
    // "550,--DM" und "2.100,-- DM" auf zwei Altvertraegen).
    ['1.500,- DM', 150_000],
    ['550,--DM', 55_000],
    ['2.100,-- DM', 210_000],
    ['3.520,00 Deutsche Mark', 352_000],
    ['3.520,00', null],
    ['3.520,00 €', null],
  ])('liest "%s" als %s Pfennig', (text, pfennig) => {
    expect(dmPfennig(text)).toBe(pfennig);
  });

  it('meldet sie nicht als unlesbar, sondern rechnet sie zum amtlichen Kurs um', () => {
    const g = pruefeMietvertrag(vertrag({ kaution: '3.520 DM' }));
    expect(g.befunde.filter((b) => b.feld === 'kaution')).toEqual([]);
    expect(g.kautionDmPfennig).toBe(352_000);
    expect(g.kautionAusDmCent).toBe(179_975);
  });

  it('traegt die Umrechnung nicht als gelesenen Wert ein', () => {
    // Ein Vorschlag, den der Vermieter uebernimmt (ADR 0084): der Wert bleibt
    // leer, und die Kautionsgrenze prueft deshalb nichts.
    const g = pruefeMietvertrag(vertrag({ kaution: '3.520 DM' }));
    expect(g.kautionCent).toBeNull();
  });

  it('laesst eine Kaution in Euro wie bisher', () => {
    const g = pruefeMietvertrag(vertrag());
    expect(g.kautionCent).toBe(186000);
    expect(g.kautionDmPfennig).toBeNull();
    expect(g.kautionAusDmCent).toBeNull();
  });
});

// --- ADR 0219 -----------------------------------------------------------------

describe('Ein Vertrag in Mark', () => {
  // Entschieden von Lasse am 2026-09-29: ein Markbetrag wird nie als Euro
  // uebernommen. Die Betraege bleiben leer, ein Hinweis sagt warum, und die
  // Kaution bekommt wie bisher die Umrechnung als Vorschlag.
  const inMark = vertrag({
    waehrung: 'DM',
    kaltmiete: '1.050,-',
    vorauszahlung_betriebskosten: '180,-',
    vorauszahlung_heizkosten: null,
    gesamtmiete: '1.230,-',
    kaution: '2.100,-',
  });

  it('nimmt keinen Mietbetrag als Euro', () => {
    const g = pruefeMietvertrag(inMark);
    expect(g.waehrung).toBe('DM');
    expect(g.kaltmieteCent).toBeNull();
    expect(g.vorauszahlungBetriebskostenCent).toBeNull();
    expect(g.vorauszahlungHeizkostenCent).toBeNull();
    expect(g.kaltmieteRechnerischCent).toBeNull();
  });

  it('rechnet die Kaution als Vorschlag um, auch in der Schreibweise mit Strich', () => {
    const g = pruefeMietvertrag(inMark);
    expect(g.kautionCent).toBeNull();
    expect(g.kautionDmPfennig).toBe(210_000);
    expect(g.kautionAusDmCent).toBe(107_371);
  });

  // Issue #1525, ADR 0455: gelesen war nur das Zeichen.
  it('nimmt die Kaution aus dem Ausschnitt, wenn ihr Wert nur "DM" ist', () => {
    const g = pruefeMietvertrag({ ...inMark, kaution: 'DM', kaution_fundstelle: 'Kaution: 2.550,00 DM, zahlbar in drei Raten' });
    expect(g.kautionDmPfennig).toBe(255_000);
    expect(g.kautionAusDmCent).toBe(dmZuEuroCent(255_000));
    expect(g.befunde.filter((x) => x.feld === 'kaution')).toEqual([]);
  });

  it.each([
    ['ohne Zahl im Ausschnitt', 'Kaution in DM'],
    ['mit zwei Zahlen im Ausschnitt', 'Kaution 1.000,00 DM oder 2.000,00 DM'],
    ['ohne Ausschnitt', null],
  ])('sagt ruhig, dass der Betrag nicht zu lesen war, %s', (_fall, stelle) => {
    const g = pruefeMietvertrag({ ...inMark, kaution: 'DM', kaution_fundstelle: stelle });
    expect(g.kautionDmPfennig).toBeNull();
    const b = g.befunde.filter((x) => x.feld === 'kaution');
    expect(b.map((x) => [x.gewicht, x.art, x.text])).toEqual([[
      'leicht', 'vertrag_betrag_unlesbar', 'Die Kaution steht in DM, ihr Betrag war nicht zu lesen. Sehen Sie auf dem Dokument nach.',
    ]]);
  });

  it('nennt einen verlesenen Betrag mit Ziffern weiter mit Wortlaut', () => {
    const g = pruefeMietvertrag({ ...inMark, kaution: '2.1O0 DM', kaution_fundstelle: 'Kaution 2.550,00 DM' });
    expect(g.kautionDmPfennig).toBeNull();
    expect(g.befunde.filter((x) => x.feld === 'kaution').map((x) => x.gewicht)).toEqual(['schwer']);
  });

  it('sagt es mit einem leichten Hinweis an der Kaltmiete, ohne Rechtsaussage', () => {
    const g = pruefeMietvertrag(inMark);
    const b = g.befunde.find((x) => x.art === 'vertrag_waehrung_dm');
    expect(b?.feld).toBe('kaltmiete');
    expect(b?.gewicht).toBe('leicht');
    expect(b?.herkunft).toBe('nur_auffaellig');
    // Seit #1525 (ADR 0455) zwei kurze Saetze.
    expect(b?.text).toBe('Der Vertrag steht in DM. Die heutige Miete steht meist in einer späteren Mietanpassung.');
    expect(b?.text).not.toMatch(/§|BGB|\bWohnung\b|\bBlatt\b/);
  });

  it('prueft keine Summe ueber Betraege, die niemand uebernimmt', () => {
    const g = pruefeMietvertrag({ ...inMark, gesamtmiete: '9.999,-' });
    expect(g.befunde.map((b) => b.art)).toEqual(['vertrag_waehrung_dm']);
    expect(g.konfidenz).toBeGreaterThan(0.49);
  });

  it('erkennt die Mark auch, wenn das Modell sie beim Wert weggelassen hat', () => {
    // Der Fall vom 2026-09-29: "1050,00" zum Ausschnitt "1.050,- DM", die
    // Waehrung gar nicht gefragt. Die Kaution "2100,00" ging als 2.100 Euro
    // durch.
    const g = pruefeMietvertrag(vertrag({
      waehrung: undefined,
      kaltmiete: '1050,00', kaltmiete_fundstelle: 'a) Wohnung\n1.050,- DM',
      vorauszahlung_betriebskosten: '180,00', vorauszahlung_heizkosten: null, gesamtmiete: '1230,00',
      kaution: '2100,00', kaution_fundstelle: 'Kaution in Höhe von 2.100,- DM',
    }));
    expect(g.waehrung).toBe('DM');
    expect(g.kaltmieteCent).toBeNull();
    expect(g.kautionCent).toBeNull();
    expect(g.kautionAusDmCent).toBe(107_371);
  });

  it('versteht "550,--DM" und meldet es nicht als unlesbar', () => {
    const g = pruefeMietvertrag(vertrag({
      kaltmiete: '550,--DM', gesamtmiete: '550,--DM',
      vorauszahlung_betriebskosten: null, vorauszahlung_heizkosten: null, kaution: null,
    }));
    expect(g.waehrung).toBe('DM');
    expect(g.befunde.filter((b) => b.art === 'vertrag_betrag_unlesbar')).toEqual([]);
  });

  it('laesst ein Markzeichen am Betrag ueber die Angabe Euro siegen', () => {
    // Eine Mark als Euro zu nehmen ist der teure Fehler, eine Mark zu viel zu
    // sehen der billige.
    const g = pruefeMietvertrag(vertrag({ waehrung: 'EUR', kaltmiete_fundstelle: 'a) Wohnung 620,- DM' }));
    expect(g.waehrung).toBe('DM');
  });

  it('laesst einen Vertrag in Euro, wie er ist', () => {
    const g = pruefeMietvertrag(vertrag({ waehrung: 'EUR', kaltmiete_fundstelle: 'a) Wohnung 620,00 EUR' }));
    expect(g.waehrung).toBe('EUR');
    expect(g.kaltmieteCent).toBe(62_000);
    expect(g.befunde).toEqual([]);
  });

  it('macht aus einer Kaution in Mark allein keinen Vertrag in Mark', () => {
    // Issue #315: die Kaution ist oft die eine Zahl, die seit Vertragsschluss
    // in Mark steht.
    const g = pruefeMietvertrag(vertrag({ kaution: '3.520 DM' }));
    expect(g.waehrung).toBeNull();
    expect(g.kaltmieteCent).toBe(62_000);
    expect(g.kautionAusDmCent).toBe(179_975);
    expect(g.befunde).toEqual([]);
  });
});

describe('Die Zeichen an den Mietbetraegen entscheiden, in beide Richtungen', () => {
  // Die Durchsicht vom 2026-09-29: Miete in Euro, Kaution in Mark, und ein
  // "DM" des Fragebogens -- dann waren Miete und Vorauszahlungen leer.
  it('ein Eurozeichen an der Miete schlaegt ein DM des Fragebogens', () => {
    const g = pruefeMietvertrag(vertrag({
      waehrung: 'DM',
      kaltmiete: '620,00 EUR', vorauszahlung_betriebskosten: '110,00 EUR', vorauszahlung_heizkosten: '70,00 EUR',
      kaution: '3.000,- DM',
    }));
    expect(g.waehrung).toBe('EUR');
    expect(g.kaltmieteCent).toBe(62_000);
    expect(g.vorauszahlungBetriebskostenCent).toBe(11_000);
    // Die Kaution wird fuer sich beurteilt und umgerechnet.
    expect(g.kautionCent).toBeNull();
    expect(g.kautionAusDmCent).toBe(153_388);
    expect(g.befunde).toEqual([]);
  });

  it('auch wenn das Zeichen nur im Ausschnitt steht', () => {
    const g = pruefeMietvertrag(vertrag({ waehrung: 'DM', kaltmiete_fundstelle: 'Grundmiete 620,00 €' }));
    expect(g.waehrung).toBe('EUR');
    expect(g.kaltmieteCent).toBe(62_000);
  });

  it('ohne Zeichen an der Miete gilt der Fragebogen', () => {
    expect(waehrungDesVertrags({ kaltmiete: '1050,00', waehrung: 'DM' })).toBe('DM');
    expect(waehrungDesVertrags({ kaltmiete: '620,00', waehrung: 'EUR' })).toBe('EUR');
    expect(waehrungDesVertrags({ kaltmiete: '620,00' })).toBeNull();
  });

  it('der Fragebogen fragt deshalb nach der Waehrung der Mietbetraege, nicht der Kaution', () => {
    const frage = schema.schema.properties.waehrung.description;
    expect(frage).toContain('Mietbetraege');
    expect(frage).toContain('Die Kaution zaehlt nicht mit');
  });

  it('die Kaution zaehlt dabei nicht mit', () => {
    expect(waehrungDesVertrags({
      kaltmiete: '620,00', kaution: '3.000,00', kaution_fundstelle: 'Kaution 3.000,- DM', waehrung: 'EUR',
    })).toBe('EUR');
  });

  it.each([
    ['"DEM" als Artikel im Satz', 'NETTOMIETE GEMAESS DEM MIETSPIEGEL 620,00', null],
    ['ein Vordruck mit beiden Waehrungen zur Auswahl', 'Grundmiete DM/EUR 620,00', null],
    ['"DM" als Wort ohne Zahl', 'Die frühere Miete in DM ist abgelöst. Grundmiete 620,00', null],
    ['beide Waehrungen an derselben Zahl', '620,00 EUR (1.212,60 DM)', null],
    ['die Mark in der Tabellenzelle neben der Zahl', '| 1.050,- | DM |', 'DM'],
    ['die Mark vor der Zahl', 'DM 1.050,00', 'DM'],
    ['der Euro mit Strich statt Cent', 'Miete 500,-- €', 'EUR'],
    ['der Euro vor der Zahl', 'Miete € 500,00', 'EUR'],
  ])('%s', (_, fundstelle, erwartet) => {
    expect(waehrungDesVertrags({ kaltmiete: '620,00', kaltmiete_fundstelle: fundstelle })).toBe(erwartet);
  });
});

describe('Eine Kaution in Mark bei einer Miete ohne Waehrung', () => {
  // Die Durchsicht vom 2026-09-29: steht nur an der Kaution eine Mark, kann
  // auch die Miete in Mark stehen. Aus dem Datum wird das nicht geschlossen;
  // ein Hinweis bittet darum, nachzusehen.
  const roh = {
    kaltmiete: '1050,00', kaltmiete_fundstelle: '| a) Wohnung | 1.050,00 |',
    vorauszahlung_betriebskosten: '180,00', vorauszahlung_betriebskosten_fundstelle: '| b) Nebenkosten | 180,00 |',
    kaution: '2100,00', kaution_fundstelle: 'Der Mieter leistet eine Kaution in Höhe von 2.100,- DM',
  };

  it('bekommt einen leichten Hinweis an der Kaltmiete', () => {
    const b = markkautionOhneMietwaehrung(roh);
    expect(b?.feld).toBe('kaltmiete');
    expect(b?.gewicht).toBe('leicht');
    expect(b?.art).toBe('vertrag_waehrung_offen');
    expect(b?.herkunft).toBe('nur_auffaellig');
    expect(b?.text).toBe(
      'Die Kaution steht im Vertrag in DM, bei der Miete steht keine Währung. Steht auch die Miete in DM, '
        + 'ist sie nicht als Euro zu übernehmen. Sehen Sie auf dem Dokument nach.',
    );
  });

  it('und die Kaution selbst wird umgerechnet, die Miete nicht angetastet', () => {
    const g = pruefeMietvertrag(vertrag({ ...roh, vorauszahlung_heizkosten: null, gesamtmiete: null }));
    expect(g.waehrung).toBeNull();
    expect(g.kaltmieteCent).toBe(105_000);
    expect(g.kautionCent).toBeNull();
    expect(g.kautionAusDmCent).toBe(107_371);
  });

  it('keiner, wenn an der Miete eine Waehrung steht oder der Vertrag ohnehin in Mark ist', () => {
    expect(markkautionOhneMietwaehrung({ ...roh, kaltmiete_fundstelle: 'Grundmiete 1.050,00 EUR' })).toBeNull();
    expect(markkautionOhneMietwaehrung({ ...roh, kaltmiete_fundstelle: 'a) Wohnung 1.050,- DM' })).toBeNull();
  });

  it('keiner, wenn die Kaution nicht in Mark steht', () => {
    expect(markkautionOhneMietwaehrung({ ...roh, kaution_fundstelle: 'Kaution 2.100,00 €' })).toBeNull();
    expect(markkautionOhneMietwaehrung({ ...roh, kaution_fundstelle: 'Kaution 2.100,00' })).toBeNull();
  });
});

describe('Ein Euro-Betrag mit Strich statt Cent', () => {
  it('liest "620,-- €" als 620,00 Euro', () => {
    const g = pruefeMietvertrag(vertrag({ kaltmiete: '620,-- €' }));
    expect(g.kaltmieteCent).toBe(62_000);
    expect(g.befunde).toEqual([]);
  });
});

describe('Die Summenprobe nennt, was sie addiert hat', () => {
  // ADR 0125 verlangt es; bis zum 2026-09-29 nannte der Satz nur die Arten.
  it('mit jedem Betrag', () => {
    const b = pruefeMietvertrag(vertrag({ gesamtmiete: '780,00' })).befunde.find((x) => x.feld === 'gesamtmiete');
    expect(b?.text).toBe(
      'Kaltmiete (620,00 Euro), Vorauszahlung Betriebskosten (110,00 Euro) und Vorauszahlung Heizkosten (70,00 Euro) '
        + 'ergeben zusammen 800,00 Euro; als Gesamtmiete steht 780,00 Euro da.',
    );
  });

  it('der Fall vom 2026-09-29: woher die 400 kommen', () => {
    const b = pruefeMietvertrag(alteLesung({
      kaltmiete: '300,00', vorauszahlung_betriebskosten: '50,00', vorauszahlung_heizkosten: null,
      sonstige_miete: '50,00', gesamtmiete: '350,00', kaution: null,
    })).befunde.find((x) => x.feld === 'gesamtmiete');
    expect(b?.text).toContain('Vorauszahlung Betriebskosten (50,00 Euro) und sonstige Miete (50,00 Euro)');
    expect(b?.text).toContain('400,00 Euro');
  });

  it('sagt es, wenn nur die Kaltmiete gelesen wurde', () => {
    const b = pruefeMietvertrag(vertrag({
      vorauszahlung_betriebskosten: null, vorauszahlung_heizkosten: null, gesamtmiete: '700,00',
    })).befunde.find((x) => x.feld === 'gesamtmiete');
    expect(b?.text).toBe('Gelesen wurde nur die Kaltmiete (620,00 Euro); als Gesamtmiete steht 700,00 Euro da.');
  });

  it('nennt beim Rueckrechnen, was abgezogen wurde', () => {
    const b = pruefeMietvertrag(vertrag({
      kaltmiete: null, vorauszahlung_betriebskosten: '160,00', vorauszahlung_heizkosten: null, gesamtmiete: '1.060,00',
    })).befunde.find((x) => x.feld === 'kaltmiete');
    expect(b?.text).toBe(
      'Die Kaltmiete wurde nicht gelesen. Als Gesamtmiete stehen 1060,00 Euro da; abzüglich Vorauszahlung '
        + 'Betriebskosten (160,00 Euro) bleiben rechnerisch 900,00 Euro als Kaltmiete. Sehen Sie auf dem Dokument nach.',
    );
  });
});

describe('Die Befristung', () => {
  it('wird getragen, wie der Fragebogen sie liefert', () => {
    expect(pruefeMietvertrag(vertrag({ befristung: 'unbefristet' })).befristung).toBe('unbefristet');
    expect(pruefeMietvertrag(vertrag({ befristung: 'unklar' })).befristung).toBe('unklar');
    expect(pruefeMietvertrag(vertrag({ befristung: 'auf Zeit' })).befristung).toBeNull();
    expect(pruefeMietvertrag(vertrag()).befristung).toBeNull();
  });

  it('laesst das Mietende bei unbefristet leer und aendert sonst nichts', () => {
    const g = pruefeMietvertrag(vertrag({ befristung: 'unbefristet' }));
    expect(g.mietende).toBeNull();
    expect(g.befunde).toEqual([]);
  });

  it('meldet ein Mietende an einem unbefristeten Vertrag als Widerspruch', () => {
    const g = pruefeMietvertrag(vertrag({ befristung: 'unbefristet', mietende: '2027-12-31' }));
    const b = g.befunde.find((x) => x.art === 'vertrag_befristung_widerspruch');
    expect(b?.gewicht).toBe('schwer');
    expect(b?.feld).toBe('mietende');
    expect(b?.text).toContain('31.12.2027');
  });

  it('nimmt ein Mietende an einem befristeten Vertrag an', () => {
    const g = pruefeMietvertrag(vertrag({ befristung: 'befristet', mietende: '2027-12-31' }));
    expect(g.befunde).toEqual([]);
  });
});

// ADR 0321, Punkt 3: steht die Art fest, weist der Fragebogen nicht mehr ab.
describe('Mit fester Art (ADR 0321)', () => {
  const fest = { art: 'mietvertrag', absenderRolle: 'vermieter' } as const;

  it('ist ein Mietvertrag, auch wenn das Feld des Fragebogens sonstiges sagt, mit leichtem Hinweis', () => {
    const g = pruefeMietvertrag(vertrag({ dokumentart: 'sonstiges' }), fest);
    expect(g.istMietvertrag).toBe(true);
    expect(g.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab').map((b) => b.gewicht)).toEqual(['leicht']);
  });

  it('bleibt bei unlesbar keiner', () => {
    expect(pruefeMietvertrag(vertrag({ dokumentart: 'unlesbar' }), fest).istMietvertrag).toBe(false);
  });
});
