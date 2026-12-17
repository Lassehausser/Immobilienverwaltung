// Tests zur Gegenrechnung der Mietanpassung.
//
// Der Anlass steht in ADR 0085: ein Erhoehungsschreiben vom 24.04.2025, das als
// Mietvertrag gelesen wurde, mit der alten Miete als Kaltmiete. Die Zahlen
// unten sind die dieses Schreibens — 970,00 auf 1.160,00 ab dem 1. Juli, die
// Vorauszahlung bleibt bei 360,00, zusammen 1.330,00 und 1.520,00, Zustimmung
// am 23.05.2025. Jede Probe steht mit ihrem Gegenfall.

import { describe, expect, it } from 'vitest';
import { mitZuschlagDerNebenkosten, pruefeMietanpassung, ANLAESSE, type RohMietanpassung } from '@/lib/beleg/pruefung';
import schema from '@/lib/beleg/mietanpassung-schema.json';

/** Das Schreiben, vollstaendig und in sich stimmig. Grundlage jedes Falls. */
function schreiben(aenderung: Partial<RohMietanpassung> = {}): RohMietanpassung {
  return {
    dokumentart: 'mietanpassung',
    anmerkung: null,
    anlass: 'mieterhoehung',
    vermieter: 'Erika und Max Mustermann GbR',
    mieter: [
      { vorname: 'Beate', nachname: 'Frey', fundstelle: 'Beate Frey und Uwe Fleischer' },
      { vorname: 'Uwe', nachname: 'Fleischer', fundstelle: 'Beate Frey und Uwe Fleischer' },
    ],
    objekt_strasse: 'Gruenleswiesen',
    objekt_hausnummer: '21',
    objekt_plz: '70619',
    objekt_ort: 'Stuttgart',
    einheit_lage: null,
    schreiben_datum: '2025-04-24',
    gilt_ab: '2025-07-01',
    kaltmiete_alt: '970,00',
    kaltmiete_neu: '1.160,00',
    vorauszahlung_betriebskosten_alt: '360,00',
    vorauszahlung_betriebskosten_neu: '360,00',
    vorauszahlung_heizkosten_alt: null,
    vorauszahlung_heizkosten_neu: null,
    gesamtmiete_alt: '1.330,00',
    gesamtmiete_neu: '1.520,00',
    zustimmung_erforderlich: true,
    zustimmung_datum: '2025-05-23',
    // Seit ADR 0226. Das Schreiben nennt alt und neu, keinen Erhoehungsbetrag,
    // und es aendert die Miete.
    erhoehung_betrag: null,
    nur_bestaetigung: false,
    // Seit ADR 0392: weitere Schreiben derselben Datei. Dieses ist allein.
    weitere_schreiben: [],
    // Seit ADR 0479: die mitvermieteten Sachen. Dieses Schreiben nennt keine.
    mietsachen: [],
    ...aenderung,
  };
}

describe('Das Schema und die Gegenrechnung sagen dasselbe', () => {
  it('nennt jedes Pflichtfeld des Schemas auch in der Rohfassung', () => {
    const imSchema = schema.schema.required.filter((f) => !f.endsWith('_fundstelle'));
    const inDerPruefung = Object.keys(schreiben());
    for (const feld of imSchema) expect(inDerPruefung, feld).toContain(feld);
  });

  it('fragt jeden Betrag zweimal ab, alt und neu, und nie nur einmal', () => {
    // Der Kern der Entscheidung: ein einzelner Betrag auf so einem Blatt ist
    // mehrdeutig. Genau daran ist das Erhoehungsschreiben als Vertrag
    // gescheitert.
    const felder = Object.keys(schema.schema.properties);
    for (const basis of ['kaltmiete', 'vorauszahlung_betriebskosten', 'vorauszahlung_heizkosten', 'gesamtmiete']) {
      expect(felder, basis).toContain(`${basis}_alt`);
      expect(felder, basis).toContain(`${basis}_neu`);
      expect(felder, basis).not.toContain(basis);
    }
  });

  it('kennt die Anlaesse, die das Schema beschreibt', () => {
    const beschreibung = schema.schema.properties.anlass.description;
    for (const a of ANLAESSE) expect(beschreibung).toContain(`"${a}"`);
  });
});

describe('Das Schreiben vom 24.04.2025', () => {
  it('liest alt und neu getrennt und nennt den Stichtag', () => {
    const g = pruefeMietanpassung(schreiben());
    expect(g.form).toBe('mietanpassung');
    expect(g.istMietanpassung).toBe(true);
    expect(g.kaltmieteAltCent).toBe(97_000);
    expect(g.kaltmieteNeuCent).toBe(116_000);
    expect(g.kaltmieteDifferenzCent).toBe(19_000);
    expect(g.giltAb).toBe('2025-07-01');
    expect(g.anlass).toBe('mieterhoehung');
    expect(g.zustimmungErforderlich).toBe(true);
    expect(g.zustimmungDatum).toBe('2025-05-23');
    expect(g.mieter).toBe(2);
  });

  it('ist vollstaendig und ohne Befund', () => {
    const g = pruefeMietanpassung(schreiben());
    expect(g.befunde).toEqual([]);
    expect(g.fehlend).toEqual([]);
    // Ein vollstaendiges Sperrfach heisst "gesperrt", wie beim Vertrag: es
    // fehlt nichts, und eine Kostenzeile entsteht trotzdem nie.
    expect(g.ausgang).toBe('gesperrt');
    expect(g.konfidenz).toBe(1);
  });

  it('liest die Betraege auch mit Eurozeichen, wie sie auf dem Schreiben stehen', () => {
    // Gemessen: das Modell gibt "970,00 €" zurueck, in der Schreibweise des
    // Blattes. Ohne das Abstreifen waren alle sechs Betraege "nicht lesbar".
    const g = pruefeMietanpassung(schreiben({
      kaltmiete_alt: '970,00 €', kaltmiete_neu: '1.160,00 €',
      vorauszahlung_betriebskosten_alt: '360,00 EUR', vorauszahlung_betriebskosten_neu: 'EUR 360,00',
      gesamtmiete_alt: '1.330,00 Euro', gesamtmiete_neu: '1.520,00 €',
    }));
    expect(g.befunde).toEqual([]);
    expect(g.kaltmieteNeuCent).toBe(116_000);
    expect(g.gesamtmieteNeuCent).toBe(152_000);
  });

  it('haelt die Vorauszahlung fest, auch wenn sie sich nicht aendert', () => {
    // Derselbe Betrag in beiden Spalten ist eine Auskunft, kein Fehler.
    const g = pruefeMietanpassung(schreiben());
    expect(g.vorauszahlungBetriebskostenAltCent).toBe(36_000);
    expect(g.vorauszahlungBetriebskostenNeuCent).toBe(36_000);
  });
});

describe('Die Summenproben, alt und neu', () => {
  it('bestehen, wenn die Gesamtzahlung die Summe ist', () => {
    const g = pruefeMietanpassung(schreiben());
    expect(g.befunde.filter((b) => b.feld.startsWith('gesamtmiete'))).toEqual([]);
  });

  it('melden die neue Seite, wenn sie nicht aufgeht', () => {
    const g = pruefeMietanpassung(schreiben({ gesamtmiete_neu: '1.510,00' }));
    const b = g.befunde.find((x) => x.feld === 'gesamtmiete_neu');
    expect(b?.gewicht).toBe('schwer');
    expect(b?.text).toContain('1520,00 Euro');
    expect(b?.text).toContain('1510,00 Euro');
    expect(g.konfidenz).toBeLessThanOrEqual(0.49);
  });

  it('melden die alte Seite getrennt von der neuen', () => {
    const g = pruefeMietanpassung(schreiben({ gesamtmiete_alt: '1.300,00' }));
    expect(g.befunde.some((x) => x.feld === 'gesamtmiete_alt')).toBe(true);
    expect(g.befunde.some((x) => x.feld === 'gesamtmiete_neu')).toBe(false);
  });

  it('setzen aus, wenn keine Gesamtzahlung dasteht', () => {
    const g = pruefeMietanpassung(schreiben({ gesamtmiete_alt: null, gesamtmiete_neu: null }));
    expect(g.befunde.filter((b) => b.feld.startsWith('gesamtmiete'))).toEqual([]);
  });
});

describe('Der Zweck des Blattes: ein neuer Betrag', () => {
  it('ist ein schwerer Befund, wenn kein neuer Betrag gelesen wurde', () => {
    // Der Fehler aus ADR 0085, aus der anderen Richtung: nur die alte Miete.
    const g = pruefeMietanpassung(schreiben({
      kaltmiete_neu: null, vorauszahlung_betriebskosten_neu: null, gesamtmiete_neu: null,
    }));
    const b = g.befunde.find((x) => x.feld === 'anpassung');
    expect(b?.gewicht).toBe('schwer');
    expect(g.konfidenz).toBeLessThanOrEqual(0.49);
  });

  it('genuegt sich mit einer neuen Vorauszahlung', () => {
    // Eine Vorauszahlungsanpassung nennt keine Miete.
    const g = pruefeMietanpassung(schreiben({
      anlass: 'vorauszahlungsanpassung',
      kaltmiete_alt: null, kaltmiete_neu: null, gesamtmiete_alt: null, gesamtmiete_neu: null,
      vorauszahlung_betriebskosten_alt: '160,00', vorauszahlung_betriebskosten_neu: '360,00',
    }));
    expect(g.befunde.some((x) => x.feld === 'anpassung')).toBe(false);
    expect(g.kaltmieteDifferenzCent).toBeNull();
    expect(g.anlass).toBe('vorauszahlungsanpassung');
  });

  it('merkt an, wenn sich gar nichts aendert', () => {
    const g = pruefeMietanpassung(schreiben({ kaltmiete_neu: '970,00', gesamtmiete_neu: '1.330,00' }));
    const b = g.befunde.find((x) => x.feld === 'kaltmiete_neu');
    expect(b?.gewicht).toBe('leicht');
  });
});

describe('Die Daten', () => {
  it('weist einen Stichtag ab, der kein Datum ist', () => {
    const g = pruefeMietanpassung(schreiben({ gilt_ab: '1. Juli 2025' }));
    expect(g.giltAb).toBeNull();
    expect(g.befunde.some((x) => x.feld === 'gilt_ab' && x.gewicht === 'schwer')).toBe(true);
  });

  it('fuehrt einen fehlenden Stichtag als fehlendes Pflichtfeld', () => {
    const g = pruefeMietanpassung(schreiben({ gilt_ab: null }));
    expect(g.ausgang).toBe('unvollstaendig');
    expect(g.fehlend.map((f) => f.feld)).toContain('gilt_ab');
  });

  it('merkt an, wenn die Zustimmung vor dem Schreiben liegt', () => {
    const g = pruefeMietanpassung(schreiben({ zustimmung_datum: '2025-04-01' }));
    const b = g.befunde.find((x) => x.feld === 'zustimmung_datum');
    expect(b?.gewicht).toBe('leicht');
    expect(b?.text).toContain('vor dem Schreiben');
  });

  it('nimmt eine Zustimmung am selben Tag an', () => {
    const g = pruefeMietanpassung(schreiben({ zustimmung_datum: '2025-04-24' }));
    expect(g.befunde.filter((x) => x.feld === 'zustimmung_datum')).toEqual([]);
  });
});

describe('Der Anlass', () => {
  it('nimmt ein bekanntes Wort', () => {
    expect(pruefeMietanpassung(schreiben({ anlass: 'indexmiete' })).anlass).toBe('indexmiete');
  });

  it('macht aus einem fremden Wort sonstiges und aus nichts null', () => {
    expect(pruefeMietanpassung(schreiben({ anlass: 'Preisanpassung' })).anlass).toBe('sonstiges');
    expect(pruefeMietanpassung(schreiben({ anlass: null })).anlass).toBeNull();
  });
});

describe('Wenn das Blatt keine Mietanpassung ist', () => {
  it('sagt es und behauptet nichts weiter', () => {
    const g = pruefeMietanpassung(schreiben({ dokumentart: 'mietvertrag' }));
    expect(g.istMietanpassung).toBe(false);
    expect(g.form).toBe('mietanpassung');
  });

  it('meldet einen fehlenden Mieter schwer', () => {
    const g = pruefeMietanpassung(schreiben({ mieter: [] }));
    expect(g.befunde.some((x) => x.feld === 'mieter' && x.gewicht === 'schwer')).toBe(true);
    expect(g.fehlend.map((f) => f.feld)).toContain('mieter');
  });
});


// --- ADR 0226: gemessen an den Schreiben vom 2026-09-29 ----------------------
//
// Zwei Schreiben ("Erhoehung um 50 EUR auf 590 EUR zusaetzlich NK") kamen mit
// der Kaltmiete im Feld Gesamtmiete an und hatten damit keinen Betrag, den
// eine Stufe haette tragen koennen. Die Zahlen sind die der Schreiben; Namen
// und Anschrift bleiben die erfundenen des Falls oben.

/** Ein Erhoehungsschreiben ohne Tabelle: nur die neue Miete im Satz. */
function imSatz(aenderung: Partial<RohMietanpassung> = {}): RohMietanpassung {
  return schreiben({
    kaltmiete_alt: null, kaltmiete_neu: null,
    vorauszahlung_betriebskosten_alt: null, vorauszahlung_betriebskosten_neu: null,
    gesamtmiete_alt: null, gesamtmiete_neu: null,
    zustimmung_datum: null,
    ...aenderung,
  });
}

describe('Zuzueglich Nebenkosten ist die Kaltmiete (ADR 0226)', () => {
  it('liest eine Gesamtmiete "zusaetzlich NK" als neue Kaltmiete', () => {
    const g = pruefeMietanpassung(imSatz({
      gesamtmiete_neu: '620,00', gesamtmiete_neu_fundstelle: '€ 620,00 zusätzlich NK',
    }));
    expect(g.kaltmieteNeuCent).toBe(62_000);
    expect(g.gesamtmieteNeuCent).toBeNull();
    expect(g.befunde.filter((b) => b.gewicht === 'schwer')).toEqual([]);
  });

  it('kennt die Schreibweisen der Wendung', () => {
    for (const stelle of [
      '590,00 EUR zuzüglich Nebenkosten', '590,00 zzgl. NK', 'EUR 590,00 zuzgl. Betriebskosten',
      '590,- € plus Nebenkosten', '590,00 + NK', 'beträgt € 590,00 zusätzlich Nebenkosten.',
    ]) {
      expect(mitZuschlagDerNebenkosten('590,00', stelle), stelle).toBe(true);
    }
  });

  it('verlangt die Wendung hinter genau diesem Betrag', () => {
    // Eine Gesamtzahlung mit ihrer Aufteilung daneben bleibt eine.
    expect(mitZuschlagDerNebenkosten('600,00', 'Gesamt 600,00, das sind 500,00 zuzüglich Nebenkosten 100,00')).toBe(false);
    expect(mitZuschlagDerNebenkosten('600,00', 'Gesamtmiete 600,00 €')).toBe(false);
    expect(mitZuschlagDerNebenkosten('600,00', null)).toBe(false);
  });

  it('laesst eine gelesene Kaltmiete stehen und nimmt die Gesamtmiete aus der Probe', () => {
    const g = pruefeMietanpassung(imSatz({
      kaltmiete_neu: '590,00', vorauszahlung_betriebskosten_neu: '80,00',
      gesamtmiete_neu: '590,00', gesamtmiete_neu_fundstelle: '€ 590,00 zusätzlich NK',
    }));
    expect(g.kaltmieteNeuCent).toBe(59_000);
    expect(g.gesamtmieteNeuCent).toBeNull();
    expect(g.befunde.some((b) => b.art === 'anpassung_gesamtmiete')).toBe(false);
  });

  it('laesst eine echte Gesamtzahlung eine Gesamtzahlung', () => {
    const g = pruefeMietanpassung(schreiben());
    expect(g.gesamtmieteNeuCent).toBe(152_000);
    expect(g.kaltmieteNeuCent).toBe(116_000);
  });
});

describe('Der Erhoehungsbetrag (ADR 0226)', () => {
  it('liest "um 55 EUR auf 620 EUR" als 55 und 620', () => {
    const g = pruefeMietanpassung(imSatz({
      kaltmiete_neu: '620,00', kaltmiete_neu_fundstelle: '€ 620,00 zusätzlich NK',
      erhoehung_betrag: '55,00', erhoehung_betrag_fundstelle: 'um € 55,00',
    }));
    expect(g.kaltmieteNeuCent).toBe(62_000);
    expect(g.erhoehungCent).toBe(5_500);
    // Gerechnet wird nichts: die bisherige Miete steht nicht auf dem Blatt.
    expect(g.kaltmieteAltCent).toBeNull();
  });

  it('nimmt den Punkt als Dezimalzeichen, wie auf dem Blatt "€ 50.00"', () => {
    expect(pruefeMietanpassung(imSatz({ kaltmiete_neu: '640,00', erhoehung_betrag: '50.00' })).erhoehungCent).toBe(5_000);
  });

  it('meldet einen unlesbaren Erhoehungsbetrag nur leicht', () => {
    const g = pruefeMietanpassung(imSatz({ kaltmiete_neu: '640,00', erhoehung_betrag: 'fünfzig' }));
    expect(g.erhoehungCent).toBeNull();
    const b = g.befunde.find((x) => x.feld === 'erhoehung_betrag');
    expect(b?.gewicht).toBe('leicht');
  });

  it('ist null, wo keiner dasteht, und fehlt an einer Lesung von davor nicht', () => {
    expect(pruefeMietanpassung(schreiben()).erhoehungCent).toBeNull();
    const alt = schreiben();
    delete (alt as Partial<RohMietanpassung>).erhoehung_betrag;
    expect(pruefeMietanpassung(alt).erhoehungCent).toBeNull();
  });

  it('liest einen glatten Betrag mit Strich', () => {
    expect(pruefeMietanpassung(imSatz({ kaltmiete_neu: '700,-' })).kaltmieteNeuCent).toBe(70_000);
  });
});

describe('Eine Mark ist nie ein Euro (ADR 0226, wie ADR 0219)', () => {
  it('nimmt einen Betrag nicht, wenn im Ausschnitt DM steht', () => {
    const g = pruefeMietanpassung(imSatz({
      kaltmiete_neu: '800,00', kaltmiete_neu_fundstelle: 'ab 1. Juli 1995 monatlich 800,- DM',
    }));
    expect(g.inMark).toBe(true);
    expect(g.kaltmieteNeuCent).toBeNull();
    expect(g.befunde.some((b) => b.art === 'anpassung_waehrung_dm' && b.gewicht === 'leicht')).toBe(true);
    // Der Befund zur Mark sagt, warum nichts da ist; ein schwerer "kein neuer
    // Betrag" daneben waere derselbe Satz noch einmal und falsch gewichtet.
    expect(g.befunde.some((b) => b.art === 'anpassung_kein_neuer_betrag')).toBe(false);
  });

  it('nimmt in einem Schreiben mit Mark nur, woran ausdruecklich Euro steht', () => {
    const g = pruefeMietanpassung(imSatz({
      kaltmiete_alt: '1.200,00', kaltmiete_alt_fundstelle: 'bisher 1.200,- DM',
      kaltmiete_neu: '650,00', kaltmiete_neu_fundstelle: 'künftig 650,00 €',
      vorauszahlung_betriebskosten_neu: '120,00', vorauszahlung_betriebskosten_neu_fundstelle: 'Vorauszahlung 120,00',
    }));
    expect(g.kaltmieteAltCent).toBeNull();
    expect(g.kaltmieteNeuCent).toBe(65_000);
    expect(g.vorauszahlungBetriebskostenNeuCent).toBeNull();
  });

  it('bleibt ohne Markzeichen beim Euro', () => {
    const g = pruefeMietanpassung(schreiben());
    expect(g.inMark).toBe(false);
    expect(g.befunde.some((b) => b.art === 'anpassung_waehrung_dm')).toBe(false);
  });
});

describe('Eine reine Bestaetigung der Miethoehe (ADR 0226)', () => {
  const bestaetigung = () => imSatz({
    anlass: null, nur_bestaetigung: true, gilt_ab: null, schreiben_datum: '2025-10-28',
    kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '95,00', zustimmung_erforderlich: null,
  });

  it('fuehrt den Stichtag nicht als fehlend, wenn das Schreiben ein Datum hat', () => {
    const g = pruefeMietanpassung(bestaetigung());
    expect(g.nurBestaetigung).toBe(true);
    expect(g.giltAb).toBeNull();
    expect(g.fehlend.map((f) => f.feld)).not.toContain('gilt_ab');
  });

  it('fuehrt ihn als fehlend ohne Datum des Schreibens', () => {
    const g = pruefeMietanpassung({ ...bestaetigung(), schreiben_datum: null });
    expect(g.fehlend.map((f) => f.feld)).toContain('gilt_ab');
  });

  it('ist bei einer Erhoehung falsch', () => {
    expect(pruefeMietanpassung(schreiben()).nurBestaetigung).toBe(false);
  });
});


// ADR 0321, Punkt 3, und der Anlass #785: das Textmodell hat nach der Regel
// eine Mietanpassung bestimmt, der Fragebogen nennt das Schreiben anders.
describe('Mit fester Art (ADR 0321)', () => {
  const fest = { art: 'mietanpassung', absenderRolle: 'vermieter' } as const;

  it('ist eine Mietanpassung, auch wenn das Feld des Fragebogens sonstiges sagt, mit leichtem Hinweis', () => {
    const g = pruefeMietanpassung(schreiben({ dokumentart: 'sonstiges' }), fest);
    expect(g.istMietanpassung).toBe(true);
    const hinweis = g.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab');
    expect(hinweis).toHaveLength(1);
    expect(hinweis[0].gewicht).toBe('leicht');
  });

  it('bleibt ohne feste Art beim Feld, und ein unlesbares Schreiben bleibt keine', () => {
    expect(pruefeMietanpassung(schreiben({ dokumentart: 'sonstiges' })).istMietanpassung).toBe(false);
    expect(pruefeMietanpassung(schreiben({ dokumentart: 'unlesbar' }), fest).istMietanpassung).toBe(false);
  });
});
