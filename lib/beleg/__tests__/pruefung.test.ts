// Tests zur Gegenrechnung.
//
// Der Massstab ist derselbe wie beim Rechenkern: die Sollwerte stehen hier fest
// und werden nicht angepasst, wenn ein Wert abweicht. Weicht einer ab, ist das
// ein Fachlogikfehler oder eine neue Entscheidung (AGENTS.md Regel 5).
//
// Der wichtigste Fall in dieser Datei ist "verwechselte Ziffer": eine Rechnung,
// die auf den ersten Blick in Ordnung aussieht und deren Zeilen sich nicht
// aufaddieren. Genau dafuer gibt es die Gegenrechnung.

import { describe, expect, it } from 'vitest';
import {
  pruefe,
  liestStimmigNull,
  konfidenzAus,
  istDatum,
  HERKUNFT,
  type RohBeleg,
  type RohPosition,
} from '@/lib/beleg/pruefung';

function position(teile: Partial<RohPosition> = {}): RohPosition {
  return {
    bezeichnung: 'Trinkwasser Grundpreis',
    betrag: '84,00',
    leistungszeitraum_von: '2024-01-01',
    leistungszeitraum_bis: '2024-12-31',
    fundstelle: 'Grundpreis Trinkwasser 84,00',
    ...teile,
  };
}

/** Eine Rechnung, an der alles stimmt. Ausgangspunkt fuer die Abwandlungen. */
function beleg(teile: Partial<RohBeleg> = {}): RohBeleg {
  return {
    dokumentart: 'rechnung',
    lieferant: 'Stadtwerke Musterstadt GmbH',
    rechnungsnummer: '2025-004711',
    rechnungsdatum: '2025-03-14',
    bruttobetrag: '896,40',
    nettobetrag: '837,76',
    ust_satz: '7',
    positionen: [
      position(),
      position({ bezeichnung: 'Trinkwasser Verbrauch 412 m³', betrag: '812,40', fundstelle: null }),
    ],
    anmerkung: null,
    ...teile,
  };
}

describe('Die saubere Rechnung', () => {
  const ergebnis = pruefe(beleg());

  it('gilt als Rechnung', () => {
    expect(ergebnis.istRechnung).toBe(true);
  });

  it('hat keine Befunde', () => {
    expect(ergebnis.befunde).toEqual([]);
  });

  it('erreicht volle Konfidenz', () => {
    expect(ergebnis.konfidenz).toBe(1);
  });

  it('rechnet die Betraege in ganze Cent um', () => {
    expect(ergebnis.bruttobetragCent).toBe(89_640);
    expect(ergebnis.nettobetragCent).toBe(83_776);
    expect(ergebnis.positionen.map((p) => p.betragCent)).toEqual([8_400, 81_240]);
  });

  it('fuehrt den Steuersatz in Hundertsteln', () => {
    // 7 % stehen als 700, damit kein Fliesskomma vorkommt.
    expect(ergebnis.ustSatzHundertstel).toBe(700);
  });

  it('behaelt die Fundstelle, auch wenn sie fehlt', () => {
    expect(ergebnis.positionen[0].fundstelle).toBe('Grundpreis Trinkwasser 84,00');
    expect(ergebnis.positionen[1].fundstelle).toBeNull();
  });
});

describe('Die verwechselte Ziffer', () => {
  // Der Fall, um den es geht. 812,40 statt 312,40 gelesen: die Rechnung sieht
  // vollstaendig aus, jedes Feld ist gefuellt, und trotzdem stimmt sie nicht.
  // Ohne Gegenrechnung faellt das niemandem auf.
  const ergebnis = pruefe(
    beleg({
      bruttobetrag: '396,40',
      nettobetrag: '370,47',
      positionen: [position(), position({ bezeichnung: 'Trinkwasser Verbrauch', betrag: '812,40' })],
    }),
  );

  it('faellt der Summenpruefung auf', () => {
    const summe = ergebnis.befunde.find((b) => b.feld === 'positionen.summe');
    expect(summe).toBeDefined();
    expect(summe!.gewicht).toBe('schwer');
  });

  it('nennt alle drei Betraege im Klartext', () => {
    const summe = ergebnis.befunde.find((b) => b.feld === 'positionen.summe')!;
    expect(summe.text).toContain('896,40 Euro');   // die Zeilensumme
    expect(summe.text).toContain('396,40 Euro');   // der Rechnungsbetrag
    expect(summe.text).toContain('370,47 Euro');   // der Nettobetrag
  });

  it('laesst die Basis unklar', () => {
    expect(ergebnis.positionsbasis).toBe('unklar');
  });

  it('deckelt die Konfidenz unter der Haelfte', () => {
    expect(ergebnis.konfidenz).toBeLessThanOrEqual(0.49);
  });

  it('gibt die gelesenen Werte trotzdem heraus', () => {
    // Der Nutzer soll sehen, was gelesen wurde, gerade wenn es falsch ist.
    expect(ergebnis.bruttobetragCent).toBe(39_640);
    expect(ergebnis.positionen).toHaveLength(2);
  });
});

describe('Zeilen netto, Steuer am Ende', () => {
  // Der haeufigste Fall auf einer deutschen Rechnung, und der Fall, an dem die
  // erste Fassung dieser Pruefung gescheitert waere: die Zeilen summieren sich
  // auf den Nettobetrag, nicht auf den Rechnungsbetrag. Aufgefallen beim Lauf
  // gegen die offiziellen Musterdateien des Standards. Die Zahlen stammen aus
  // EN16931_Betriebskostenabrechnung.cii.xml des ZUGFeRD-Korpus.
  const ergebnis = pruefe(
    beleg({
      bruttobetrag: '18.310,63',
      nettobetrag: '15.387,08',
      ust_satz: '19',
      positionen: [
        position({ bezeichnung: 'Abrechnungskreis 1', betrag: '10.000,00' }),
        position({ bezeichnung: 'Abrechnungskreis 2', betrag: '5.387,08' }),
      ],
    }),
  );

  it('beanstandet nichts', () => {
    expect(ergebnis.befunde).toEqual([]);
  });

  it('haelt fest, dass die Zeilen netto sind', () => {
    expect(ergebnis.positionsbasis).toBe('netto');
  });

  it('erkennt Bruttozeilen als solche', () => {
    const brutto = pruefe(beleg());
    expect(brutto.positionsbasis).toBe('brutto');
  });
});

describe('Kein Beleg, sondern etwas anderes', () => {
  // Bis ADR 0056 stand hier: "prueft bei einer Mahnung nichts weiter nach".
  // Das war richtig, solange nur der Wert "rechnung" Kosten tragen konnte.
  // Seit ADR 0056 traegt die Mahnung Kosten — der Beitrag ist umlagefaehig,
  // nur die Mahnkosten sind es nicht — und wird deshalb nachgerechnet. Der
  // Test ist nicht angepasst worden, weil er stoerte, sondern weil die
  // Entscheidung dahinter eine andere ist. AGENTS.md Regel 5.
  it('rechnet bei einer Mahnung nach, weil sie Kosten traegt', () => {
    const ergebnis = pruefe(beleg({ dokumentart: 'mahnung' }));
    expect(ergebnis.istRechnung).toBe(true);
    expect(ergebnis.kategorie).toBe('traegt_kosten');
    expect(ergebnis.bruttobetragCent).not.toBeNull();
  });

  it('prueft bei einem Leistungsnachweis nichts weiter nach', () => {
    const ergebnis = pruefe(beleg({ dokumentart: 'leistungsnachweis' }));
    expect(ergebnis.istRechnung).toBe(false);
    expect(ergebnis.kategorie).toBe('ohne_geld');
    expect(ergebnis.konfidenz).toBe(0);
    expect(ergebnis.befunde).toHaveLength(1);
  });

  it('meldet einen fehlenden Betrag bei einem Protokoll nicht als Mangel', () => {
    const ergebnis = pruefe({
      ...beleg({ dokumentart: 'leistungsnachweis' }),
      bruttobetrag: null, nettobetrag: null, positionen: [],
    });
    expect(ergebnis.ausgang).toBe('ohne_geld');
    expect(ergebnis.befunde[0].gewicht).toBe('leicht');
    expect(ergebnis.befunde[0].text).toContain('kein Mangel');
  });

  it('sperrt die eigene ausgehende Abrechnung, obwohl Betraege darauf stehen', () => {
    const ergebnis = pruefe(beleg({ dokumentart: 'eigene_abrechnung' }));
    expect(ergebnis.kategorie).toBe('sperrfach');
    expect(ergebnis.ausgang).toBe('gesperrt');
    expect(ergebnis.istRechnung).toBe(false);
    expect(ergebnis.bruttobetragCent).toBeNull();
    expect(ergebnis.befunde[0].text).toContain('keine Kostenzeile');
  });

  it('sperrt auch ein Angebot, das wie eine Rechnung aussieht', () => {
    expect(pruefe(beleg({ dokumentart: 'angebot' })).ausgang).toBe('gesperrt');
    expect(pruefe(beleg({ dokumentart: 'kontoauszug' })).ausgang).toBe('gesperrt');
    expect(pruefe(beleg({ dokumentart: 'mietvertrag' })).ausgang).toBe('gesperrt');
  });

  it('behauptet dann keine Zahlen, obwohl welche dastanden', () => {
    const ergebnis = pruefe(beleg({ dokumentart: 'lieferschein' }));
    expect(ergebnis.bruttobetragCent).toBeNull();
    expect(ergebnis.positionen).toEqual([]);
  });

  it('sagt bei unlesbar, was zu tun ist', () => {
    const ergebnis = pruefe(beleg({ dokumentart: 'unlesbar' }));
    expect(ergebnis.befunde[0].text).toContain('Neu aufnehmen');
  });

  it('behandelt eine fehlende Dokumentart wie eine fremde', () => {
    const ergebnis = pruefe(beleg({ dokumentart: null }));
    expect(ergebnis.istRechnung).toBe(false);
    expect(ergebnis.dokumentart).toBe('unbekannt');
    expect(ergebnis.ausgang).toBe('unbekannt');
  });

  it('nimmt eine Dokumentart nicht an, die das Verzeichnis nicht kennt', () => {
    const ergebnis = pruefe(beleg({ dokumentart: 'quittung' }));
    expect(ergebnis.ausgang).toBe('unbekannt');
    expect(ergebnis.befunde[0].text).toContain('Unbekannte Dokumentart');
  });
});

describe('Unlesbare oder fehlende Betraege', () => {
  it('meldet einen Gesamtbetrag, der keine Zahl ist', () => {
    const ergebnis = pruefe(beleg({ bruttobetrag: 'siehe Anlage' }));
    const b = ergebnis.befunde.find((x) => x.feld === 'bruttobetrag')!;
    expect(b.gewicht).toBe('schwer');
    expect(b.text).toContain('siehe Anlage');
  });

  it('unterscheidet fehlt von unlesbar', () => {
    expect(pruefe(beleg({ bruttobetrag: null })).befunde.find((b) => b.feld === 'bruttobetrag')!.text)
      .toBe('Kein Gesamtbetrag gelesen.');
  });

  it('meldet eine Zeile ohne Betrag mit ihrer Nummer', () => {
    const ergebnis = pruefe(
      beleg({ positionen: [position(), position({ bezeichnung: 'Grundgebuehr', betrag: null })] }),
    );
    const b = ergebnis.befunde.find((x) => x.feld === 'position.2.betrag')!;
    expect(b.gewicht).toBe('schwer');
    expect(b.text).toContain('Grundgebuehr');
  });

  it('laesst die Summenpruefung aus, wenn ein Betrag fehlt', () => {
    // Eine Summe ohne einen ihrer Summanden zu vergleichen waere ein
    // Scheinbefund: sie kann gar nicht aufgehen.
    const ergebnis = pruefe(beleg({ positionen: [position({ betrag: null })] }));
    expect(ergebnis.befunde.some((b) => b.feld === 'positionen.summe')).toBe(false);
  });

  it('meldet eine Rechnung ganz ohne Zeilen', () => {
    const ergebnis = pruefe(beleg({ positionen: [] }));
    const b = ergebnis.befunde.find((x) => x.feld === 'positionen')!;
    expect(b.gewicht).toBe('schwer');
  });

  it('behandelt fehlende Positionen wie leere', () => {
    expect(pruefe(beleg({ positionen: null })).positionen).toEqual([]);
  });
});

/* Issue #586: ein Bescheid, auf dem "118,51 EUR" steht, und das Modell
   schreibt es so ab. Die Zahl ist glasklar; bis zum 2026-10-02 galt sie mit
   zwei schweren Befunden als unlesbar, und der Vermieter musste sie selbst
   tippen. Die Betraege sind die des Laufs, ohne Absender. */
describe('Ein Betrag mit Euro-Zeichen dahinter', () => {
  const bescheid = beleg({
    dokumentart: 'gebuehrenbescheid',
    bruttobetrag: '118,51 EUR',
    nettobetrag: '118,51 EUR',
    zahlbetrag: '118,51 EUR',
    ust_satz: null,
    positionen: [position({ bezeichnung: 'Grundsteuer B', betrag: '118,51 EUR', fundstelle: null,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31' })],
  });

  it('wird gelesen, im Kopf und in der Zeile', () => {
    const ergebnis = pruefe(bescheid);
    expect(ergebnis.bruttobetragCent).toBe(11_851);
    expect(ergebnis.nettobetragCent).toBe(11_851);
    expect(ergebnis.positionen.map((p) => p.betragCent)).toEqual([11_851]);
  });

  it('macht keinen Befund ueber eine unlesbare Zahl', () => {
    const arten = pruefe(bescheid).befunde.map((b) => b.art);
    expect(arten).not.toContain('rechnung_betrag_unlesbar');
    expect(arten).not.toContain('rechnung_zeile_betrag_unlesbar');
  });

  it('liest auch null Euro mit Zeichen als null und nicht als leer', () => {
    const ergebnis = pruefe(beleg({ bruttobetrag: '0,00 EUR', positionen: [position({ betrag: '0,00 EUR' })] }));
    expect(ergebnis.bruttobetragCent).toBe(0);
  });

  it('lehnt weiter ab, was auch ohne Zeichen keine Zahl waere', () => {
    expect(pruefe(beleg({ bruttobetrag: '12,345 EUR' })).bruttobetragCent).toBeNull();
  });
});

describe('Die Steuerprobe', () => {
  it('geht bei 19 Prozent auf', () => {
    const ergebnis = pruefe(
      beleg({
        bruttobetrag: '119,00', nettobetrag: '100,00', ust_satz: '19',
        positionen: [position({ betrag: '119,00' })],
      }),
    );
    expect(ergebnis.befunde.some((b) => b.feld === 'ust_satz')).toBe(false);
  });

  it('meldet einen Satz, der nicht zu Netto und Brutto passt', () => {
    // Netto und Brutto stimmen zu 19 %, gelesen wurden aber 7 %.
    const ergebnis = pruefe(
      beleg({
        bruttobetrag: '119,00', nettobetrag: '100,00', ust_satz: '7',
        positionen: [position({ betrag: '119,00' })],
      }),
    );
    const b = ergebnis.befunde.find((x) => x.feld === 'ust_satz')!;
    expect(b.gewicht).toBe('leicht');
    expect(b.text).toContain('7 %');
  });

  it('laesst zwei Cent Rundungsunterschied durch', () => {
    // 1000,00 netto bei 19 % sind genau 190,00. Zwei Cent daneben ist die
    // uebliche Unschaerfe, wenn eine Rechnung je Zeile rundet.
    const ergebnis = pruefe(
      beleg({
        bruttobetrag: '1.190,02', nettobetrag: '1.000,00', ust_satz: '19',
        positionen: [position({ betrag: '1.190,02' })],
      }),
    );
    expect(ergebnis.befunde.some((b) => b.feld === 'ust_satz')).toBe(false);
  });

  it('meldet drei Cent Unterschied', () => {
    const ergebnis = pruefe(
      beleg({
        bruttobetrag: '1.190,03', nettobetrag: '1.000,00', ust_satz: '19',
        positionen: [position({ betrag: '1.190,03' })],
      }),
    );
    expect(ergebnis.befunde.some((b) => b.feld === 'ust_satz')).toBe(true);
  });

  it('prueft gar nicht, wenn Netto oder Satz fehlt', () => {
    const ohneNetto = pruefe(beleg({ nettobetrag: null }));
    const ohneSatz = pruefe(beleg({ ust_satz: null }));
    expect(ohneNetto.befunde.some((b) => b.feld === 'ust_satz')).toBe(false);
    expect(ohneSatz.befunde.some((b) => b.feld === 'ust_satz')).toBe(false);
  });

  it('kommt mit einem Nachkommastellensatz zurecht', () => {
    // 8,5 % stehen als 850 Hundertstel.
    const ergebnis = pruefe(beleg({ ust_satz: '8,5' }));
    expect(ergebnis.ustSatzHundertstel).toBe(850);
  });
});

describe('Der Leistungszeitraum', () => {
  it('meldet eine Zeile ohne Zeitraum als nachzutragen', () => {
    const ergebnis = pruefe(
      beleg({
        positionen: [
          position(),
          position({
            bezeichnung: 'Trinkwasser Verbrauch', betrag: '812,40',
            leistungszeitraum_von: null, leistungszeitraum_bis: null,
          }),
        ],
      }),
    );
    const b = ergebnis.befunde.find((x) => x.feld === 'position.2.zeitraum')!;
    expect(b.gewicht).toBe('leicht');
    expect(b.text).toContain('Abrechnungsjahr');
  });

  it('meldet ein Ende vor dem Anfang', () => {
    const ergebnis = pruefe(
      beleg({
        positionen: [position({ leistungszeitraum_von: '2024-12-31', leistungszeitraum_bis: '2024-01-01', betrag: '896,40' })],
      }),
    );
    const b = ergebnis.befunde.find((x) => x.feld === 'position.1.zeitraum')!;
    expect(b.text).toContain('vor seinem Anfang');
  });

  it('laesst einen Einzeltag zu', () => {
    // Die Schornsteinfegerarbeit findet an einem Tag statt. Anfang und Ende
    // fallen dann zusammen, das ist kein Fehler.
    const ergebnis = pruefe(
      beleg({
        positionen: [position({ leistungszeitraum_von: '2024-05-06', leistungszeitraum_bis: '2024-05-06', betrag: '896,40' })],
      }),
    );
    expect(ergebnis.befunde.some((b) => b.feld === 'position.1.zeitraum')).toBe(false);
  });

  it('meldet einen halben Zeitraum', () => {
    const ergebnis = pruefe(
      beleg({ positionen: [position({ leistungszeitraum_bis: null, betrag: '896,40' })] }),
    );
    expect(ergebnis.befunde.find((b) => b.feld === 'position.1.zeitraum')!.text)
      .toContain('unvollständig');
  });
});

describe('Nachtragbare Angaben', () => {
  it('meldet fehlenden Lieferanten, fehlende Nummer und fehlendes Datum je einzeln', () => {
    const ergebnis = pruefe(beleg({ lieferant: null, rechnungsnummer: '  ', rechnungsdatum: null }));
    const felder = ergebnis.befunde.map((b) => b.feld);
    expect(felder).toContain('lieferant');
    expect(felder).toContain('rechnungsnummer');
    expect(felder).toContain('rechnungsdatum');
    expect(ergebnis.befunde.every((b) => b.gewicht === 'leicht')).toBe(true);
  });

  it('verwirft ein Datum, das es nicht gibt', () => {
    const ergebnis = pruefe(beleg({ rechnungsdatum: '2025-02-31' }));
    expect(ergebnis.rechnungsdatum).toBeNull();
    expect(ergebnis.befunde.find((b) => b.feld === 'rechnungsdatum')!.text).toContain('2025-02-31');
  });

  it('reicht die Anmerkung des Modells als Befund weiter', () => {
    const ergebnis = pruefe(beleg({ anmerkung: 'Der Gesamtbetrag ist teilweise verdeckt.' }));
    const b = ergebnis.befunde.find((x) => x.feld === 'anmerkung')!;
    expect(b.text).toContain('teilweise verdeckt');
  });

  it('senkt die Konfidenz, ohne sie zu deckeln', () => {
    // Nur leichte Befunde: unter eins, aber deutlich ueber der Deckelung.
    const ergebnis = pruefe(beleg({ lieferant: null }));
    expect(ergebnis.konfidenz).toBeLessThan(1);
    expect(ergebnis.konfidenz).toBeGreaterThan(0.49);
  });
});

describe('konfidenzAus', () => {
  it('gibt bei null Pruefungen null', () => {
    expect(konfidenzAus(0, 0, [])).toBe(0);
  });

  it('schneidet ab und rundet nie auf', () => {
    // 2 von 3 sind 0,6666..., daraus wird 0,66 und nicht 0,67. Aufrunden hiesse,
    // mehr Sicherheit zu behaupten, als da ist.
    expect(konfidenzAus(2, 3, [])).toBe(0.66);
  });

  it('deckelt bei einem schweren Befund', () => {
    const schwer = [{ feld: 'x', gewicht: 'schwer' as const, text: '' }];
    expect(konfidenzAus(9, 10, schwer)).toBe(0.49);
  });

  it('deckelt nicht nach oben, wenn ohnehin weniger erreicht wurde', () => {
    const schwer = [{ feld: 'x', gewicht: 'schwer' as const, text: '' }];
    expect(konfidenzAus(1, 10, schwer)).toBe(0.1);
  });

  it('passt in numeric(3,2)', () => {
    // Die Spalte beleg.ocr_konfidenz laesst genau zwei Nachkommastellen zu.
    for (const [b, g] of [[1, 3], [2, 7], [5, 6], [11, 13]]) {
      const wert = konfidenzAus(b, g, []);
      expect(wert).toBe(Math.round(wert * 100) / 100);
      expect(wert).toBeLessThanOrEqual(1);
      expect(wert).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('istDatum', () => {
  it('nimmt gueltige Daten an', () => {
    expect(istDatum('2024-02-29')).toBe(true); // Schaltjahr
    expect(istDatum('2024-12-31')).toBe(true);
  });

  it('lehnt ab, was es nicht gibt', () => {
    expect(istDatum('2025-02-29')).toBe(false); // kein Schaltjahr
    expect(istDatum('2025-02-31')).toBe(false);
    expect(istDatum('2025-13-01')).toBe(false);
  });

  it('lehnt andere Schreibweisen ab', () => {
    expect(istDatum('14.03.2025')).toBe(false);
    expect(istDatum('2025-3-14')).toBe(false);
    expect(istDatum(null)).toBe(false);
    expect(istDatum('')).toBe(false);
  });
});

// Seit ADR 0083 liegen die drei geprueften Formen in derselben Spalte und
// gehen ueber dasselbe Vertragsfeld an die Oberflaeche. Welche vorliegt, sagt
// dieses Feld — nicht das Vorhandensein anderer Felder.
describe('Die Form sagt, welcher Fragebogen gelesen hat', () => {
  it('steht an einer geprueften Rechnung', () => {
    expect(pruefe(beleg()).form).toBe('rechnung');
  });

  it('steht auch dort, wo gar nichts nachgerechnet wurde', () => {
    const g = pruefe(beleg({ dokumentart: 'unlesbar' }));
    expect(g.istRechnung).toBe(false);
    expect(g.form).toBe('rechnung');
  });
});

describe('Die Einstufung der fuenfzig Pruefungen', () => {
  /* **Die Zahlen hier sind die Entscheidung, nicht ihre Zierde.** ADR 0155
     stuft jede Pruefung danach ein, worauf sie beruht; die Tabelle HERKUNFT
     ist diese Einstufung. Wer eine Zeile darin aendert, aendert eine
     Entscheidung -- und dieser Fall macht das sichtbar, statt es durchgehen zu
     lassen. */
  const eintraege = Object.entries(HERKUNFT);

  /* Fuenfzig aus pruefung.ts, die ADR 0155 eingestuft hat, und zehn aus
     ADR 0219 (2026-09-29): zwei aus der Gegenrechnung des Vertrags, acht aus
     den Gegenproben beim Vorschlag -- darunter die zwei aus
     vertragsangaben.ts, die ADR 0155 als uneingestuft fuehrte. Dazu drei aus
     ADR 0223 (2026-09-29), die der Bestand und das Profil beim Vorschlag
     geben, und eine aus ADR 0226 (2026-09-29): das Schreiben in Mark. Dazu
     eine aus Issue #86 (2026-09-30): die Anschrift passt auf mehrere Objekte.
     Dazu zwei aus ADR 0242 (2026-10-01): die Nachrechnung der
     Hausgeldabrechnung, beide `werte_widersprechen`. Dazu zwei aus ADR 0257
     (2026-10-02): die Einmalzahlung und die Frage, ob eine Zeile zur Miete
     gehoert, beide `nur_auffaellig`. Dazu eine aus Issue #586
     (2026-10-02): der CO2-Anteil einer Einheit ueber ihren Heiz- und
     Warmwasserkosten, `werte_widersprechen`. Dazu eine aus ADR 0272
     (2026-10-04): ein Nutzungszeitraum, der nicht im Abrechnungszeitraum
     liegt oder nicht aufgeht, `werte_widersprechen`. Dazu zwei aus ADR 0281
     (2026-10-05, Issue #653): ein Mietbetrag, der im gelesenen Text nicht
     steht (`nicht_gelesen`), und einer, der die Summe anderer ist
     (`werte_widersprechen`). Dazu eine aus ADR 0279 (2026-10-05, Issue #622):
     der Absender einer eigenen Abrechnung weicht vom Profil ab,
     `nur_auffaellig` und beantwortbar. Dazu eine aus ADR 0300 (2026-10-06,
     Issue #735): der Miteigentumsanteil der Wohnung ueber dem des Hauses,
     `werte_widersprechen`. Dazu eine aus ADR 0321 (2026-10-07, Issue #783):
     die Art steht fest, und das Feld `dokumentart` des Fragebogens nennt
     eine andere, `werte_widersprechen` und leicht statt der Sperre. Dazu
     eine aus ADR 0325 (2026-10-07, Issue #865): die Vorauszahlung des
     Zeitraums ist ein Monatsbetrag aus der Anpassung auf demselben Blatt,
     `werte_widersprechen`. Dazu eine aus ADR 0341 (2026-10-10, Issue #937):
     im Vertrag ist Mehrwertsteuer vereinbart, `nur_auffaellig`. Dazu eine aus
     ADR 0344 (2026-10-11, Issue #908): nach einer geleerten Summe ist die
     Zeile der anderen Vorauszahlung unsicher, `werte_widersprechen`. Dazu
     eine aus ADR 0342 (2026-10-11, Issue #938): mehrere Flaechen, keine als
     Wohnflaeche bezeichnet, `nur_auffaellig`. Dazu eine aus ADR 0400
     (2026-10-18, Issue #1179): getrennt genannte Vorauszahlungen ergeben
     nicht die Summe daneben, `werte_widersprechen`. Dazu eine aus ADR 0401
     (2026-10-18, Issue #1145): ein Betrag neben einem sichtbar leeren
     Kaestchen, `werte_widersprechen`. Dazu eine aus ADR 0402 (2026-10-18,
     Issue #1092): ein Rabatt, der nur als Satz dastand, ist gerechnet,
     `nicht_gelesen`. Dazu eine aus ADR 0427 (2026-10-28, Issues #1317 und
     #1239): an der Stelle eines Betrags stehen zwei, `werte_widersprechen`.
     Dazu zwei aus ADR 0437 (2026-10-29): ein Betrag des Vertrags und einer
     des Schreibens, der nicht im Text steht und genau aus anderen folgt,
     beide `nicht_gelesen`. Dazu vier aus ADR 0479 (2026-11-09, Issue #1609):
     der weggelassene Ortsteil und die einzelne Ziffer als Betrag,
     `nicht_gelesen`; ein anderer Ort als zur Postleitzahl und das Kaestchen
     der Mietzeit gegen die Lesung, `werte_widersprechen`. */
  it('kennt fuenfzig Pruefungen, die zehn aus ADR 0219, die drei aus ADR 0223, die eine aus ADR 0226, die eine aus #86, die zwei aus ADR 0242, die zwei aus ADR 0257, die eine aus #586, die eine aus ADR 0272, die zwei aus ADR 0281, die eine aus ADR 0279, die eine aus ADR 0300, die eine aus #787, die eine aus ADR 0321, die eine aus ADR 0325, die eine aus ADR 0341, die eine aus ADR 0344, die eine aus ADR 0342, die eine aus ADR 0400, die eine aus ADR 0401, die eine aus ADR 0402, die eine aus ADR 0427, die zwei aus ADR 0437 und die vier aus ADR 0479', () => {
    expect(eintraege).toHaveLength(91);
  });

  it('zaehlt sie je Herkunft ab', () => {
    const je: Record<string, number> = {};
    for (const [, h] of eintraege) je[String(h)] = (je[String(h)] ?? 0) + 1;
    expect(je).toEqual({
      // Die Mehrheit sagt etwas ueber UNSER Lesen, nicht ueber den Vermieter.
      // Das ist die Zahl, die das Produkt betrifft. ADR 0219: Postleitzahl,
      // Lage und Datum ohne Stuetze kommen dazu. ADR 0281: ein Mietbetrag,
      // der nirgends auf dem Blatt steht. ADR 0402: ein gerechneter Rabatt.
      // ADR 0437: ein Mietbetrag, den das Modell gerechnet hat, beim Vertrag
      // und beim Schreiben. ADR 0479: der weggelassene Ortsteil, die Ziffer.
      nicht_gelesen: 35,
      // ADR 0219: Befristung gegen Mietende, und zwei Betragsfelder aus
      // derselben Stelle. ADR 0242: Anteil gegen Gesamt und Mengen, und der
      // Gesamtbetrag in der Spalte Anteil. Issue #586: der CO2-Anteil einer
      // Einheit gegen ihre Heiz- und Warmwasserkosten. ADR 0272: der
      // Nutzungszeitraum gegen den Abrechnungszeitraum. ADR 0281: ein
      // Mietbetrag, der die Summe aus Kaltmiete und anderen ist. ADR 0300:
      // der Miteigentumsanteil der Wohnung gegen den des Hauses. ADR 0321:
      // die feste Art gegen das Feld `dokumentart` des Fragebogens. ADR 0325:
      // die Vorauszahlung des Zeitraums gegen den Monatsbetrag der Anpassung.
      // ADR 0344: die Zeile der Vorauszahlung neben einer geleerten Summe.
      // ADR 0400: getrennte Vorauszahlungen gegen ihre Summe auf dem Blatt.
      // ADR 0401: ein Betrag neben einem leeren Kaestchen. ADR 0427: zwei
      // Betraege an einer Stelle. ADR 0479: Ort gegen Postleitzahl, Kaestchen
      // der Mietzeit gegen die Lesung.
      werte_widersprechen: 33,
      // Genau eine: die IBAN-Pruefziffer. Eine Einteilung, deren erste Klasse
      // aus einem Fall besteht, sieht falsch aus -- sie ist es nicht.
      wert_widerlegt: 1,
      blatt_unvollstaendig: 1,
      // ADR 0219: die Mark, die Kaution in Mark bei einer Miete ohne
      // Waehrung, und das zweite Schreiben an Vertrag und Anpassung.
      // ADR 0223: dieselbe Person laeuft schon, dieselbe Lage besteht schon,
      // ein anderer Vermieter. ADR 0226: ein Anpassungsschreiben in Mark.
      // Issue #86: mehrere Objekte an der gelesenen Anschrift. ADR 0257: die
      // Einmalzahlung und die Frage an einer Zeile. ADR 0279: der Absender
      // einer eigenen Abrechnung. #787: ein Abstellplatz, nur mit einem Strich
      // markiert. ADR 0341: Mehrwertsteuer vereinbart. ADR 0342: mehrere
      // Flaechen ohne Bezeichnung.
      nur_auffaellig: 17,
      // Vier Rohrposten, siehe unten.
      null: 4,
    });
  });

  /* Vier Kennungen sind gar keine Pruefungen: sie benutzen den Befundweg, um
     einen Wert zu uebergeben. Dreimal die Anmerkung des Modells -- beim
     Vertrag seit ADR 0219 --, einmal die gerechnete Kaltmiete aus ADR 0084,
     die dafuer immer fehlschlaegt. */
  it('nennt die vier Rohrposten beim Namen', () => {
    const rohrpost = eintraege.filter(([, h]) => h === null).map(([a]) => a).sort();
    expect(rohrpost).toEqual([
      'anpassung_modellanmerkung',
      'rechnung_modellanmerkung',
      'vertrag_kaltmiete_gerechnet',
      'vertrag_modellanmerkung',
    ]);
  });

  it('gibt jedem erzeugten Befund seine Kennung und ihre Herkunft', () => {
    // Die Gegenprobe, dass die Tabelle nicht bloss dasteht: ein Blatt, an dem
    // mehreres fehlt, erzeugt Befunde -- und jeder traegt beides.
    const { befunde } = pruefe(
      beleg({ lieferant: null, rechnungsnummer: null, rechnungsdatum: null, nettobetrag: null }),
    );
    expect(befunde.length).toBeGreaterThan(0);
    for (const b of befunde) {
      expect(b.art, b.feld).toBeDefined();
      expect(HERKUNFT, b.art).toHaveProperty(b.art!);
    }
  });
});

/* ADR 0260, Durchsicht Befunde E2 und N1: wann eine Lesung stimmig null ist.
   Gemessen an dem, was `pruefe` aus einer Rohfassung macht, nicht an einem
   nachgebauten Vorschlag. */
describe('Eine stimmig null gelesene Rechnung', () => {
  const null0 = (teile: Partial<RohBeleg> = {}) => beleg({
    dokumentart: 'gebuehrenbescheid', bruttobetrag: '0,00', nettobetrag: null, zahlbetrag: '0,00', ust_satz: null,
    positionen: [position({ betrag: '0,00' })], ...teile,
  });

  it('ist der Bescheid ueber 0,00 mit einer Zeile 0,00', () => {
    const roh = null0();
    expect(liestStimmigNull(pruefe(roh), roh)).toBe(true);
  });

  it('nicht mit einem Netto ueber null', () => {
    const roh = null0({ nettobetrag: '306,00', zahlbetrag: null });
    expect(liestStimmigNull(pruefe(roh), roh)).toBe(false);
  });

  it('nicht mit bereits Gezahltem ueber null', () => {
    const roh = null0({ bereits_gezahlt: '368,36', zahlbetrag: null });
    expect(liestStimmigNull(pruefe(roh), roh)).toBe(false);
  });

  it('nicht mit einer Steuer ueber null', () => {
    const roh = null0({
      zahlbetrag: null,
      steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: '306,00', steuerbetrag: '58,14' }],
    });
    expect(liestStimmigNull(pruefe(roh), roh)).toBe(false);
  });

  it('nicht die aufgehende Endabrechnung mit Kosten in den Zeilen', () => {
    const roh = null0({ positionen: [position({ betrag: '368,36' })] });
    expect(liestStimmigNull(pruefe(roh), roh)).toBe(false);
  });
});

/* ADR 0400, Issue #1179 Punkt 1: der Zahlbetrag steht nur, wenn das Blatt ihn
   eigens ausweist, und die Abzuege kommen einzeln. Die Summe der Abzuege und
   ein fehlender Zahlbetrag entstehen hier, nicht beim Modell. Die Zahlen sind
   die des Schmutzwasserbelegs aus belegarten.md (368,36 Kosten, 38,36 zu
   zahlen) und einer erfundenen Rechnung mit zwei Abschlaegen. */
describe('Abzuege und Zahlbetrag nach ADR 0400', () => {
  const abzug = (betrag: string | null, bezeichnung: string | null = 'Abschlag') =>
    ({ bezeichnung, betrag, fundstelle: betrag === null ? null : `${bezeichnung} ${betrag}` });
  const mitAbzuegen = (teile: Partial<RohBeleg>) => beleg({
    bruttobetrag: '368,36', nettobetrag: null, ust_satz: null,
    positionen: [position({ betrag: '368,36' })], ...teile,
  });

  it('summiert zwei Abschlaege und prueft den Zahlbetrag, der dasteht', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('200,00'), abzug('130,00')], zahlbetrag: '38,36' }));
    expect(g.bereitsGezahltCent).toBe(33_000);
    expect(g.zahlbetragCent).toBe(3_836);
    expect(g.zahlbetragGebildet).toBeUndefined();
    expect(g.befunde.map((b) => b.art)).not.toContain('rechnung_zahlbetrag');
  });

  it('faengt einen verlesenen Abschlag in der Kette', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('200,00'), abzug('103,00')], zahlbetrag: '38,36' }));
    const b = g.befunde.find((x) => x.art === 'rechnung_zahlbetrag');
    expect(b?.gewicht).toBe('schwer');
  });

  it('bildet den Zahlbetrag, wenn keiner dasteht, und prueft ihn nicht gegen sich selbst', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('200,00'), abzug('130,00')], zahlbetrag: null }));
    expect(g.zahlbetragCent).toBe(3_836);
    expect(g.zahlbetragGebildet).toBe(true);
    expect(g.befunde.map((b) => b.art)).not.toContain('rechnung_zahlbetrag');
  });

  it('bildet ohne Abzug den Rechnungsbetrag als Zahlbetrag', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [], zahlbetrag: null }));
    expect(g.bereitsGezahltCent).toBeNull();
    expect(g.zahlbetragCent).toBe(36_836);
    expect(g.zahlbetragGebildet).toBe(true);
  });

  it('bildet keinen Zahlbetrag, wenn ein Abzug dasteht, aber keine Zahl ist', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('200,00'), abzug('zweihundert')], zahlbetrag: null }));
    expect(g.bereitsGezahltCent).toBeNull();
    expect(g.zahlbetragCent).toBeNull();
    expect(g.zahlbetragGebildet).toBeUndefined();
    // Und die Kette prueft nicht gegen einen Abzug, der keine Zahl ist.
    const mitZahl = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('200,00'), abzug('zweihundert')], zahlbetrag: '38,36' }));
    expect(mitZahl.befunde.map((b) => b.art)).not.toContain('rechnung_zahlbetrag');
  });

  it('uebergeht einen Eintrag ohne Betrag', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('330,00'), abzug(null, null)], zahlbetrag: null }));
    expect(g.bereitsGezahltCent).toBe(33_000);
    expect(g.zahlbetragCent).toBe(3_836);
  });

  it('zaehlt ein Minus vom Blatt nicht doppelt', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('-330,00')], zahlbetrag: '38,36' }));
    expect(g.bereitsGezahltCent).toBe(33_000);
    expect(g.befunde.map((b) => b.art)).not.toContain('rechnung_zahlbetrag');
  });

  // Aeltere Lesungen tragen einen einzelnen Wert. Sie werden nicht neu gelesen.
  it('liest den einzelnen Wert aelterer Lesungen wie bisher', () => {
    const gut = pruefe(mitAbzuegen({ bereits_gezahlt: '330,00', zahlbetrag: '38,36' }));
    expect(gut.bereitsGezahltCent).toBe(33_000);
    expect(gut.befunde.map((b) => b.art)).not.toContain('rechnung_zahlbetrag');
    const falsch = pruefe(mitAbzuegen({ bereits_gezahlt: '330,00', zahlbetrag: '368,36' }));
    expect(falsch.befunde.map((b) => b.art)).toContain('rechnung_zahlbetrag');
  });

  it('zaehlt das Gezahlte fuer die Vollstaendigkeit, auch als Liste', () => {
    const g = pruefe(mitAbzuegen({ bereits_gezahlt: [abzug('330,00')], zahlbetrag: null }));
    expect(g.vollstaendigkeit.fehlend.map((f) => f.feld)).not.toContain('bereits_gezahlt');
  });
});
