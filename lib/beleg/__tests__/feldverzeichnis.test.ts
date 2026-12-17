// Tests zum Feldverzeichnis.
//
// Der Anlass steht im Kopf von feldverzeichnis.ts: die Gegenrechnung behandelte
// jedes Dokument wie eine Rechnung und meldete bei einem Wartungsprotokoll
// einen Mangel, der keiner ist.

import { describe, expect, it } from 'vitest';
import {
  DOKUMENTARTEN, VERZEICHNIS, istDokumentart, pruefeVollstaendigkeit, nurBeschriftung,
  hatEigenesSchema,
} from '@/lib/beleg/feldverzeichnis';
import schema from '@/lib/beleg/rechnung-schema.json';

/**
 * Ob ein Feldname einen Geldbetrag traegt.
 *
 * Bewusst eine Namensliste und keine Mustererkennung: ein Muster auf "betrag"
 * uebersaehe `kaltmiete` und `kaution` und faenge `betragsart`, wenn es die
 * je gaebe. Waechst das Verzeichnis um ein Geldfeld, gehoert es hierher.
 */
function traegtGeld(feld: string): boolean {
  return [
    'bruttobetrag', 'nettobetrag', 'zahlbetrag', 'skonto_betrag', 'bereits_gezahlt',
    'positionen', 'einheiten', 'lohnkostenanteil', 'gesamtkosten',
    'kaltmiete', 'kaution', 'vorauszahlung_betriebskosten', 'vorauszahlung_heizkosten',
    'gesamtbetrag', 'betrag_einheit', 'vorauszahlung', 'saldo',
  ].includes(feld);
}

describe('Das Verzeichnis und das Schema sagen dasselbe', () => {
  // Zwei Listen derselben Sache laufen auseinander. Dieser Test ist die
  // Klammer: eine Art im Schema ohne Beschreibung im Verzeichnis ist eine Art,
  // die das Modell nennen kann und die Pruefung nicht behandelt.
  it('kennt genau dieselben Dokumentarten', () => {
    const imSchema = (schema.schema.properties.dokumentart as { enum: string[] }).enum;
    expect([...imSchema].sort()).toEqual([...DOKUMENTARTEN].sort());
  });

  it('fuehrt neunzehn Arten', () => {
    // Sechzehn aus ADR 0040, die Mietanpassung aus ADR 0085, die
    // Hausgeldabrechnung aus ADR 0242, der Wirtschaftsplan aus ADR 0250.
    expect(DOKUMENTARTEN).toHaveLength(19);
  });

  it('erkennt eine bekannte Art und weist eine fremde ab', () => {
    expect(istDokumentart('gebuehrenbescheid')).toBe(true);
    expect(istDokumentart('quittung')).toBe(false);
    expect(istDokumentart(null)).toBe(false);
  });
});

describe('Jede Art ist widerspruchsfrei beschrieben', () => {
  it('nennt zu jedem Feld, wofuer es gebraucht wird', () => {
    for (const art of DOKUMENTARTEN) {
      for (const f of [...VERZEICHNIS[art].muss, ...VERZEICHNIS[art].kann]) {
        expect(f.wozu.length, `${art}.${f.feld}`).toBeGreaterThan(10);
      }
    }
  });

  it('fuehrt kein Feld zugleich als Muss und als Kann', () => {
    for (const art of DOKUMENTARTEN) {
      const muss = VERZEICHNIS[art].muss.map((f) => f.feld);
      const kann = VERZEICHNIS[art].kann.map((f) => f.feld);
      expect(muss.filter((f) => kann.includes(f)), art).toEqual([]);
    }
  });

  // Bis zum 2026-09-09 stand hier "verlangt von einem Sperrfach nichts", also
  // eine leere Mussliste. Das ging weiter als die Kategorie selbst: ADR 0040
  // sagt "eine Kostenzeile darf daraus nie entstehen" und ausdruecklich
  // "Namen, Verteilerschluessel und Bezugsgroessen duerfen gelesen werden".
  //
  // Der Unterschied wurde mit ADR 0072 praktisch. Aus einem Mietvertrag gehen
  // Haus, Wohnung und Mietverhaeltnis hervor; fehlt die Wohnflaeche, ist das
  // ein Mangel, den der Vermieter sehen muss. Eine leere Mussliste kann das
  // nicht melden.
  //
  // Was das Sperrfach sperrt, ist Geld. Genau das prueft dieser Test jetzt.
  it('verlangt von einem Sperrfach keinen Betrag', () => {
    for (const art of DOKUMENTARTEN) {
      if (VERZEICHNIS[art].kategorie !== 'sperrfach') continue;
      const geldfelder = VERZEICHNIS[art].muss.map((f) => f.feld).filter(traegtGeld);
      expect(geldfelder, art).toEqual([]);
    }
  });

  it('verlangt von einer unklaren Art nichts', () => {
    for (const art of DOKUMENTARTEN) {
      if (VERZEICHNIS[art].kategorie === 'unklar') expect(VERZEICHNIS[art].muss, art).toEqual([]);
    }
  });

  it('verlangt von jeder kostentragenden Art mindestens einen Betrag oder eine Einheit', () => {
    for (const art of DOKUMENTARTEN) {
      if (VERZEICHNIS[art].kategorie !== 'traegt_kosten') continue;
      const felder = VERZEICHNIS[art].muss.map((f) => f.feld);
      expect(felder.some((f) => ['bruttobetrag', 'einheiten'].includes(f)), art).toBe(true);
    }
  });
});

describe('Drei Ausgaenge, nicht zwei', () => {
  it('nennt eine Rechnung mit allen Pflichtangaben vollstaendig', () => {
    const v = pruefeVollstaendigkeit('rechnung', ['lieferant', 'rechnungsdatum', 'bruttobetrag', 'positionen']);
    expect(v.ausgang).toBe('vollstaendig');
    expect(v.fehlend).toEqual([]);
  });

  it('nennt, was fehlt, und wofuer es gebraucht wird', () => {
    const v = pruefeVollstaendigkeit('rechnung', ['lieferant', 'rechnungsdatum']);
    expect(v.ausgang).toBe('unvollstaendig');
    expect(v.fehlend.map((f) => f.feld)).toEqual(['bruttobetrag', 'positionen']);
    expect(v.text).toContain('entsteht keine Kostenzeile');
  });

  it('meldet einen fehlenden Betrag beim Protokoll nicht als Mangel', () => {
    const v = pruefeVollstaendigkeit('leistungsnachweis', ['lieferant']);
    expect(v.ausgang).toBe('ohne_geld');
    expect(v.fehlend).toEqual([]);
    expect(v.text).toContain('kein Mangel');
  });

  it('meldet beim Protokoll trotzdem, wenn die Pflichtangabe fehlt', () => {
    expect(pruefeVollstaendigkeit('leistungsnachweis', []).ausgang).toBe('unvollstaendig');
  });

  it('sperrt die eigene Abrechnung, auch wenn alles darauf steht', () => {
    const v = pruefeVollstaendigkeit('eigene_abrechnung', ['lieferant', 'bruttobetrag', 'positionen']);
    expect(v.ausgang).toBe('gesperrt');
    expect(v.text).toContain('keine Kostenzeile');
  });

  it('sagt bei unlesbar, was zu tun ist', () => {
    expect(pruefeVollstaendigkeit('unlesbar', []).text).toContain('Neu aufnehmen');
  });

  it('weist eine Art ab, die das Verzeichnis nicht kennt', () => {
    const v = pruefeVollstaendigkeit('quittung', ['lieferant']);
    expect(v.ausgang).toBe('unbekannt');
    expect(v.art).toBeNull();
  });

  it('verlangt beim Versicherungsbeitrag den Zeitraum, bei der Rechnung nicht', () => {
    // Ein Versicherungsbeitrag gilt fuer ein Versicherungsjahr. Ohne den
    // Zeitraum ist nicht zu sagen, in welche Abrechnung er faellt, und ein
    // Rechnungsdatum hilft dort nicht weiter.
    expect(pruefeVollstaendigkeit('versicherungsbeitrag', ['lieferant', 'bruttobetrag']).ausgang)
      .toBe('unvollstaendig');
    expect(pruefeVollstaendigkeit('rechnung', ['lieferant', 'rechnungsdatum', 'bruttobetrag', 'positionen']).ausgang)
      .toBe('vollstaendig');
  });

  it('verlangt vom Gebuehrenbescheid keine Positionen', () => {
    // Ein Grundsteuerbescheid traegt einen Betrag und keine Zeilentabelle.
    expect(pruefeVollstaendigkeit('gebuehrenbescheid', ['lieferant', 'rechnungsdatum', 'bruttobetrag']).ausgang)
      .toBe('vollstaendig');
  });
});

describe('Ein Treffer ohne Inhalt', () => {
  // Der Anlass ist eine Messung an den eigenen Belegen: "Objekt:" ohne etwas
  // dahinter wurde als Treffer gezaehlt. Das Feld galt als gefuellt, die
  // Pruefung meldete nichts, und niemand erfuhr, dass dort nichts steht.
  // Ein Treffer ohne Inhalt ist schlechter als kein Treffer: er sieht aus wie
  // Erfolg.

  it('erkennt eine Beschriftung, hinter der nichts steht', () => {
    expect(nurBeschriftung('Objekt:')).toBe(true);
    expect(nurBeschriftung('Rechnungsnummer:  ')).toBe(true);
    expect(nurBeschriftung('Verbrauchsstelle: -')).toBe(true);
    expect(nurBeschriftung('Kunden-Nr.: ---')).toBe(true);
  });

  it('erkennt die Platzhalter, die das Modell tatsaechlich einsetzt', () => {
    // "null" als Zeichenkette ist im eigenen Bestand vorgekommen.
    expect(nurBeschriftung('null')).toBe(true);
    expect(nurBeschriftung('keine Angabe')).toBe(true);
    expect(nurBeschriftung('n/a')).toBe(true);
    expect(nurBeschriftung('entfällt')).toBe(true);
    expect(nurBeschriftung('—')).toBe(true);
  });

  it('erkennt eine blosse Beschriftung ohne Doppelpunkt', () => {
    expect(nurBeschriftung('Objekt')).toBe(true);
    expect(nurBeschriftung('IBAN')).toBe(true);
    expect(nurBeschriftung('Nettobetrag')).toBe(true);
  });

  it('laesst einen echten Wert stehen, auch wenn ein Doppelpunkt darin ist', () => {
    expect(nurBeschriftung('Objekt: Musterweg 7')).toBe(false);
    expect(nurBeschriftung('Rechnungsnummer: 2025-004711')).toBe(false);
    expect(nurBeschriftung('Zeitraum: 01.01. bis 31.12.')).toBe(false);
  });

  it('haelt eine Positionsbezeichnung nicht faelschlich fuer eine Beschriftung', () => {
    // "Hausmeister" ist eine gueltige Zeile auf einer Rechnung, auch wenn es
    // wie eine Kostenart klingt. Die Liste ist deshalb eng gefasst.
    expect(nurBeschriftung('Hausmeister')).toBe(false);
    expect(nurBeschriftung('Trinkwasser Grundpreis')).toBe(false);
    expect(nurBeschriftung('Stadtwerke Musterstadt GmbH')).toBe(false);
    expect(nurBeschriftung('84,00')).toBe(false);
  });

  it('sagt bei leer und fehlend nichts, das faengt die Leerpruefung', () => {
    expect(nurBeschriftung(null)).toBe(false);
    expect(nurBeschriftung('')).toBe(false);
    expect(nurBeschriftung('   ')).toBe(false);
  });

  it('uebergeht die Auszeichnung des Markdowns', () => {
    expect(nurBeschriftung('**Objekt:**')).toBe(true);
    expect(nurBeschriftung('| Objekt: |')).toBe(true);
  });
});

describe('Der Empfänger', () => {
  it('steht als Kannfeld bei jeder Art, die Kosten tragen kann und adressiert ist', () => {
    for (const art of ['rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag'] as const) {
      const felder = VERZEICHNIS[art].kann.map((f) => f.feld);
      expect(felder, art).toContain('empfaenger');
    }
  });

  it('nennt, wofür er gebraucht wird', () => {
    const f = VERZEICHNIS.rechnung.kann.find((x) => x.feld === 'empfaenger');
    expect(f?.wozu).toContain('eigenen ausgehenden Abrechnung');
  });
});

// Zwei Arten werden in einem zweiten Durchgang mit eigenem Schema gelesen:
// die Messdienstabrechnung (ADR 0056) und der Mietvertrag (ADR 0072). Der
// erste Durchgang hat ihre Pflichtfelder gar nicht vorliegen — sie stehen im
// Rechnungsschema nicht. Sie dort als fehlend zu melden waere eine
// Falschmeldung ueber ein Blatt, das noch niemand richtig gelesen hat.
describe('Arten mit eigenem Schema werden erst im zweiten Durchgang beurteilt', () => {
  it('kennzeichnet genau die vier', () => {
    // Messdienst (ADR 0056), Vertrag (ADR 0072), Anpassung (ADR 0085) und seit
    // dem 2026-09-14 die eigene Abrechnung (ADR 0098). Die letzte ist die
    // einzige darunter, die ein Sperrfach BLEIBT und trotzdem gelesen wird:
    // die Kategorie steuert, ob Geld daraus wird, nicht ob es gelesen wird.
    const mitEigenem = DOKUMENTARTEN.filter((a) => hatEigenesSchema(a));
    expect([...mitEigenem].sort()).toEqual(
      ['eigene_abrechnung', 'messdienstabrechnung', 'mietanpassung', 'mietvertrag'],
    );
  });

  it('meldet im ersten Durchgang nichts als fehlend', () => {
    const v = pruefeVollstaendigkeit('mietvertrag', []);
    expect(v.ausgang).toBe('gesperrt');
    expect(v.fehlend).toEqual([]);
  });

  it('beurteilt im zweiten Durchgang die Pflichtfelder', () => {
    // Die Wohnflaeche steht seit ADR 0090 nicht mehr darunter: der verbreitete
    // Vertragsvordruck fragt sie nicht ab, und verlangt wird sie beim Rechnen.
    const v = pruefeVollstaendigkeit('mietvertrag', ['mietbeginn', 'mieter'], true);
    expect(v.ausgang).toBe('unvollstaendig');
    expect(v.fehlend.map((f) => f.feld).sort()).toEqual(['objekt_strasse']);
  });

  it('nennt einen vollstaendig gelesenen Vertrag gesperrt und nicht vollstaendig', () => {
    // Beides zugleich: alle Pflichtangaben da, und trotzdem nie eine
    // Kostenzeile daraus. Der Ausgang sagt das Zweite.
    const v = pruefeVollstaendigkeit(
      'mietvertrag',
      ['mietbeginn', 'mieter', 'objekt_strasse'],
      true,
    );
    expect(v.ausgang).toBe('gesperrt');
    expect(v.fehlend).toEqual([]);
  });

  it('laesst die uebrigen Sperrfaecher unveraendert', () => {
    for (const art of ['angebot', 'kontoauszug', 'wirtschaftsplan'] as const) {
      expect(pruefeVollstaendigkeit(art, []).ausgang, art).toBe('gesperrt');
    }
  });

  it('meldet die eigene Abrechnung im ersten Durchgang gesperrt und im zweiten unvollstaendig', () => {
    // Der Unterschied, den ADR 0098 gebaut hat. Im ersten Durchgang kennt
    // niemand ihre Felder, und alles als fehlend zu melden waere eine
    // Falschaussage. Im zweiten sind sie gefragt worden.
    expect(pruefeVollstaendigkeit('eigene_abrechnung', []).ausgang).toBe('gesperrt');

    const zweiter = pruefeVollstaendigkeit('eigene_abrechnung', ['absender'], true);
    expect(zweiter.ausgang).toBe('unvollstaendig');
    expect(zweiter.fehlend.map((f) => f.feld).sort())
      .toEqual(['abrechnungszeitraum', 'objekt_strasse']);

    // Vollstaendig gelesen heisst trotzdem gesperrt: alle Pflichtangaben da,
    // und nie eine Kostenzeile daraus.
    const ganz = pruefeVollstaendigkeit(
      'eigene_abrechnung',
      ['absender', 'abrechnungszeitraum', 'objekt_strasse'],
      true,
    );
    expect(ganz.ausgang).toBe('gesperrt');
    expect(ganz.fehlend).toEqual([]);
  });
});
