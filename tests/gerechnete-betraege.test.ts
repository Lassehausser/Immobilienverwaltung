// Ein Betrag, den das Lesemodell ausgerechnet hat, statt ihn abzulesen
// (ADR 0437). Die Faelle sind die gemessenen vom 2026-10-28, ohne
// Personenbezug nachgebaut: eine Vorauszahlung von 90 € als Gesamtmiete minus
// Kaltmiete, eine Kaltmiete von 560 € als Wohnung plus Garage, eine
// Gesamtmiete als Summe ihrer Teile, und ein Erhoehungsbetrag als neue minus
// alte Kaltmiete. Jeder steht mit seinem Gegenfall: derselbe Betrag, der auf
// dem Blatt steht.

import { describe, expect, it } from 'vitest';
import { gerechneteAnpassungsbetraege, gerechneteMietbetraege, rechnungAlsText } from '@/lib/beleg/gerechnet';
import { blattprobe, bereinigeMietbetraege, type Mietbetrag } from '@/lib/beleg/vertragsangaben';
import { inEuro, pruefeMietanpassung, pruefeMietvertrag, type RohMietanpassung, type RohMietvertrag } from '@/lib/beleg/pruefung';
import type { Verankerung } from '@/lib/beleg/verankerung';
import { erhoehungGerechnet, schreibenAusLesung } from '@/lib/server/mietanpassung';

const NIRGENDS: Verankerung = {
  gesucht: true, gefunden: false, treffer: 0, von: null, bis: null, minimum: null, mittel: null, woerter: 0,
};
/** Gefunden ueber den Ausschnitt, gleich ob der Betrag dort steht. */
const AUSSCHNITT: Verankerung = {
  gesucht: true, gefunden: true, treffer: 1, von: 0, bis: 10, minimum: 0.95, mittel: 0.95, woerter: 3,
};
const zeile = (feld: string, name: string, cent: number | null, anker: Verankerung = AUSSCHNITT, fest = true): Mietbetrag => ({
  feld, name, fest, cent, wert: cent === null ? null : String(cent / 100), anker,
});

// Der Fall `e5025ea0`: die Zeile der Betriebskosten ist im Text leer, die
// Heizkosten stehen da, und gelesen sind 90 € = 740 − 650.
const VORDRUCK_90 = [
  'Kaltmiete 650,00 €', 'Vorauszahlung Betriebskosten', 'Vorauszahlung Heizkosten 30,00 €', '740,00 € zusammen',
].join('\n');

describe('Der Kern: nicht im Text und genau aus anderen', () => {
  const da = blattprobe([VORDRUCK_90]);

  it('erkennt eine Zeile als Gesamtmiete minus eine andere', () => {
    const r = gerechneteMietbetraege(
      [
        { feld: 'kaltmiete', name: 'Kaltmiete', cent: 65_000 },
        { feld: 'vorauszahlung_betriebskosten', name: 'Vorauszahlung Betriebskosten', cent: 9_000 },
        { feld: 'vorauszahlung_heizkosten', name: 'Vorauszahlung Heizkosten', cent: 3_000 },
      ],
      { feld: 'gesamtmiete', name: 'Gesamtmiete', cent: 74_000 },
      da,
    );
    expect([...r.keys()]).toEqual(['vorauszahlung_betriebskosten']);
    expect(rechnungAlsText(r.get('vorauszahlung_betriebskosten')!, inEuro))
      .toBe('Gesamtmiete (740,00 Euro) minus Kaltmiete (650,00 Euro)');
  });

  it('nimmt eine Gleichung allein nicht als Zeichen: eine gedruckte Gesamtmiete ist die Summe ihrer Teile', () => {
    const text = 'Kaltmiete 650,00 €\nBetriebskosten 60,00 €\nHeizkosten 30,00 €\nzusammen 740,00 €';
    const r = gerechneteMietbetraege(
      [
        { feld: 'kaltmiete', name: 'Kaltmiete', cent: 65_000 },
        { feld: 'vorauszahlung_betriebskosten', name: 'Vorauszahlung Betriebskosten', cent: 6_000 },
        { feld: 'vorauszahlung_heizkosten', name: 'Vorauszahlung Heizkosten', cent: 3_000 },
      ],
      { feld: 'gesamtmiete', name: 'Gesamtmiete', cent: 74_000 },
      blattprobe([text]),
    );
    expect(r.size).toBe(0);
  });

  it('nimmt einen Betrag, der nicht im Text steht, ohne Gleichung nicht als gerechnet', () => {
    const r = gerechneteMietbetraege(
      [{ feld: 'kaltmiete', name: 'Kaltmiete', cent: 128_500 }],
      { feld: 'gesamtmiete', name: 'Gesamtmiete', cent: null },
      blattprobe(['Kaltmiete 1285 (handschriftlich berichtigt)']),
    );
    expect(r.size).toBe(0);
  });

  it('rechnet nie mit einem Betrag, der selbst nicht dasteht', () => {
    // Weder 90 noch 740 stehen da: dann erklaert keiner den anderen.
    const r = gerechneteMietbetraege(
      [
        { feld: 'kaltmiete', name: 'Kaltmiete', cent: 65_000 },
        { feld: 'vorauszahlung_betriebskosten', name: 'Vorauszahlung Betriebskosten', cent: 9_000 },
      ],
      { feld: 'gesamtmiete', name: 'Gesamtmiete', cent: 74_000 },
      blattprobe(['Kaltmiete 650,00 €']),
    );
    expect(r.size).toBe(0);
  });

  it('ohne Text sagt die Verankerung, und ohne beides gilt der Betrag als da', () => {
    const probe = blattprobe([], { erhoehung_betrag: NIRGENDS, kaltmiete_neu: AUSSCHNITT });
    expect(probe('erhoehung_betrag', 5_500)).toBe(false);
    expect(probe('kaltmiete_neu', 55_500)).toBe(true);
    expect(probe('kaltmiete_alt', 50_000)).toBe(true);
  });
});

describe('Der Vertrag: ein gerechneter Betrag wird nicht vorbelegt, und der Satz nennt die Rechnung', () => {
  it('die 90 €: leer, mit der Rechnung statt „nicht gefunden“', () => {
    const b = bereinigeMietbetraege(
      [
        zeile('kaltmiete', 'Kaltmiete', 65_000),
        zeile('vorauszahlung_betriebskosten', 'Vorauszahlung Betriebskosten', 9_000, NIRGENDS),
        zeile('vorauszahlung_heizkosten', 'Vorauszahlung Heizkosten', 3_000),
      ],
      { cent: 74_000, anker: AUSSCHNITT },
      [VORDRUCK_90],
    );
    expect([...b.leer]).toEqual(['vorauszahlung_betriebskosten']);
    expect(b.befunde.map((x) => [x.art, x.feld, x.gewicht, x.herkunft]))
      .toEqual([['vertrag_betrag_gerechnet', 'vorauszahlung_betriebskosten', 'leicht', 'nicht_gelesen']]);
    expect(b.befunde[0].text).toBe('Gelesen wurde Vorauszahlung Betriebskosten mit 90,00 Euro, aber dieser Betrag steht '
      + 'nicht im gelesenen Text und ist genau Gesamtmiete (740,00 Euro) minus Kaltmiete (650,00 Euro). '
      + 'Er ist deshalb nicht vorbelegt.');
    expect(b.gesamtmieteCent).toBe(74_000);
  });

  it('auch wenn der Ausschnitt gefunden ist: gezaehlt wird, ob der Betrag dasteht', () => {
    const b = bereinigeMietbetraege(
      [
        zeile('kaltmiete', 'Kaltmiete', 65_000),
        zeile('vorauszahlung_betriebskosten', 'Vorauszahlung Betriebskosten', 9_000, AUSSCHNITT),
        zeile('vorauszahlung_heizkosten', 'Vorauszahlung Heizkosten', 3_000),
      ],
      { cent: 74_000, anker: AUSSCHNITT },
      [VORDRUCK_90],
    );
    expect([...b.leer]).toEqual(['vorauszahlung_betriebskosten']);
    expect(b.befunde.map((x) => x.art)).toEqual(['vertrag_betrag_gerechnet']);
  });

  it('die 560 €: Wohnung plus Garage als Kaltmiete', () => {
    const text = 'Nettokaltmiete Wohnung 500,00 | Nettomiete Garage 60,00\nBetriebskosten 150,00\nGesamt 710,00';
    const b = bereinigeMietbetraege(
      [
        zeile('kaltmiete', 'Kaltmiete', 56_000, NIRGENDS),
        zeile('vorauszahlung_betriebskosten', 'Vorauszahlung Betriebskosten', 15_000),
        zeile('mietsache.1', 'Garage', 6_000, AUSSCHNITT, false),
      ],
      { cent: 71_000, anker: AUSSCHNITT },
      [text],
    );
    expect(b.leer.has('kaltmiete')).toBe(true);
    expect(b.befunde.find((x) => x.feld === 'kaltmiete')?.text)
      .toContain('ist genau Gesamtmiete (710,00 Euro) minus Vorauszahlung Betriebskosten (150,00 Euro)');
  });

  it('eine gerechnete Gesamtmiete zaehlt in keiner Probe, auch mit gefundenem Ausschnitt', () => {
    const text = 'a) Wohnung\nb) Vorauszahlung\nzusammen\n\n780.00 €\n160.00 €\n940.00 €';
    // Der Fall `acd11e74`: der Ausschnitt „zusammen“ ist gefunden, die 1.880
    // = 780 + 160 + 940 steht nirgends. Bis ADR 0437 rechnete die Summenprobe
    // mit ihr und meldete einen Widerspruch, den es auf dem Blatt nicht gibt.
    const b = bereinigeMietbetraege(
      [
        zeile('kaltmiete', 'Kaltmiete', 78_000),
        zeile('vorauszahlung_betriebskosten', 'Vorauszahlung Betriebskosten', 16_000),
        zeile('vorauszahlung_heizkosten', 'Vorauszahlung Heizkosten', 94_000),
      ],
      { cent: 188_000, anker: AUSSCHNITT },
      [text],
    );
    // Es rechnet die gefundene Summe, 940 = 780 + 160 (Regel 3).
    expect(b.gesamtmieteCent).toBe(94_000);
    expect(b.befunde.map((x) => [x.art, x.feld])).toEqual([['vertrag_betrag_ist_summe', 'vorauszahlung_heizkosten']]);
  });

  it('der Gegenfall: steht der Betrag da, bleibt er stehen', () => {
    const text = 'Kaltmiete 650,00 €\nBetriebskosten 90,00 €\nzusammen 740,00 €';
    const b = bereinigeMietbetraege(
      [zeile('kaltmiete', 'Kaltmiete', 65_000), zeile('vorauszahlung_betriebskosten', 'Vorauszahlung Betriebskosten', 9_000)],
      { cent: 74_000, anker: AUSSCHNITT },
      [text],
    );
    expect(b.leer.size).toBe(0);
    expect(b.befunde).toEqual([]);
  });
});

/**
 * Ein Vertrag mit 650 + 30 = 680, den das Modell als Gesamtmiete gerechnet
 * hat. Mit einem Mieter und einem Mietende, das kein Datum ist: eine leichte
 * Probe, die nicht besteht, damit die Konfidenz unter eins liegt und sich
 * zeigt, ob die Summenprobe zaehlt.
 */
function vertrag(aenderung: Partial<RohMietvertrag> = {}): RohMietvertrag {
  return {
    dokumentart: 'mietvertrag',
    mieter: [{ vorname: 'Bert', nachname: 'Muster', fundstelle: 'Bert Muster' }],
    mietende: 'unbefristet',
    kaltmiete: '650,00',
    kaltmiete_fundstelle: 'Kaltmiete 650,00 €',
    vorauszahlung_betriebskosten: '30,00',
    vorauszahlung_betriebskosten_fundstelle: 'Betriebskosten 30,00 €',
    gesamtmiete: '680,00',
    gesamtmiete_fundstelle: 'zusammen',
    ...aenderung,
  } as RohMietvertrag;
}

describe('Die Gegenrechnung beim Lesen: eine Probe mit der eigenen Rechnung zaehlt nicht', () => {
  const ohneSumme = 'Kaltmiete 650,00 €\nBetriebskosten 30,00 €\nzusammen';

  it('die Summenprobe besteht wie bisher, hebt die Konfidenz aber nicht', () => {
    const ohneText = pruefeMietvertrag(vertrag());
    const mitText = pruefeMietvertrag(vertrag(), null, blattprobe([ohneSumme]));
    expect(mitText.befunde).toEqual(ohneText.befunde);
    expect(mitText.konfidenz).toBeLessThan(ohneText.konfidenz);
  });

  it('steht die Summe da, ist es eine Probe', () => {
    const mitSumme = pruefeMietvertrag(vertrag(), null, blattprobe([`${ohneSumme} 680,00 €`]));
    expect(mitSumme.konfidenz).toBe(pruefeMietvertrag(vertrag()).konfidenz);
  });
});

/** Ein Schreiben: Kaltmiete 500 auf 555, ohne Erhoehungsbetrag auf dem Blatt. */
function anpassung(aenderung: Partial<RohMietanpassung> = {}): RohMietanpassung {
  return {
    dokumentart: 'mietanpassung',
    anmerkung: null,
    anlass: 'mieterhoehung',
    vermieter: 'Anna Beispiel',
    mieter: [{ vorname: 'Bert', nachname: 'Muster', fundstelle: 'Herrn Bert Muster' }],
    objekt_strasse: 'Lindenweg',
    objekt_hausnummer: '3',
    objekt_plz: '10115',
    objekt_ort: 'Berlin',
    einheit_lage: null,
    schreiben_datum: '2025-03-01',
    gilt_ab: '2025-06-01',
    kaltmiete_alt: '500,00',
    kaltmiete_neu: '555,00',
    vorauszahlung_betriebskosten_alt: '150,00',
    vorauszahlung_betriebskosten_neu: '150,00',
    vorauszahlung_heizkosten_alt: null,
    vorauszahlung_heizkosten_neu: null,
    gesamtmiete_alt: '650,00',
    gesamtmiete_neu: '705,00',
    zustimmung_erforderlich: true,
    zustimmung_datum: null,
    erhoehung_betrag: '55,00',
    nur_bestaetigung: false,
    weitere_schreiben: [],
    ...aenderung,
  };
}
const BRIEF = 'bisher 500,00 € Kaltmiete, künftig 555,00 €. Betriebskosten 150,00 €, zusammen bisher 650,00 €, künftig 705,00 €.';

describe('Das Schreiben: der Erhoehungsbetrag kommt vom System', () => {
  it('ein gerechneter Erhoehungsbetrag gilt als nicht gelesen, und der Vorschlag nennt die eigene Differenz', () => {
    const g = pruefeMietanpassung(anpassung(), null, blattprobe([BRIEF]));
    expect(g.erhoehungCent).toBeNull();
    expect(g.kaltmieteDifferenzCent).toBe(5_500);
    expect(erhoehungGerechnet(g)).toBe(5_500);
    // Kein Satz am Erhoehungsbetrag: die Oberflaeche zeigt ihn nur als Satz
    // zum Schreiben, und dort steht die Differenz des Systems.
    expect(g.befunde.filter((b) => b.art === 'anpassung_betrag_gerechnet')).toEqual([]);
  });

  it('der Gegenfall: steht die Erhoehung da, gilt sie, und das System rechnet nichts dazu', () => {
    const g = pruefeMietanpassung(anpassung(), null, blattprobe([`${BRIEF} Die Miete erhöht sich um 55,00 €.`]));
    expect(g.erhoehungCent).toBe(5_500);
    expect(erhoehungGerechnet(g)).toBeNull();
  });

  it('ohne Blattprobe wie bisher', () => {
    expect(pruefeMietanpassung(anpassung()).erhoehungCent).toBe(5_500);
  });

  it('ohne Erhoehung keine gerechnete: eine Bestaetigung aendert nichts', () => {
    const g = pruefeMietanpassung(anpassung({ kaltmiete_neu: '500,00', gesamtmiete_neu: '650,00', erhoehung_betrag: null }), null, blattprobe([BRIEF]));
    expect(erhoehungGerechnet(g)).toBeNull();
  });

  it('eine gerechnete neue Kaltmiete wird nicht vorbelegt, und der Satz steht an ihr', () => {
    const text = 'bisher 500,00 € Kaltmiete. Betriebskosten 150,00 €, künftig zusammen 705,00 €.';
    const g = pruefeMietanpassung(anpassung({ erhoehung_betrag: null }), null, blattprobe([text]));
    expect(g.kaltmieteNeuCent).toBeNull();
    const b = g.befunde.find((x) => x.art === 'anpassung_betrag_gerechnet');
    expect(b?.feld).toBe('kaltmiete_neu');
    expect(b?.text).toBe('Gelesen wurde die neue Kaltmiete mit 555,00 Euro, aber dieser Betrag steht nicht im gelesenen Text '
      + 'und ist genau die neue Gesamtzahlung (705,00 Euro) minus die neue Vorauszahlung für Betriebskosten (150,00 Euro). '
      + 'Er ist deshalb nicht vorbelegt.');
  });

  it('auch nach dem Lesen, aus der abgelegten Verankerung', () => {
    const roh = anpassung() as unknown as Record<string, unknown>;
    const s = schreibenAusLesung({ id: 'brief', objekt_id: null }, { form: 'mietanpassung' }, roh, {
      erhoehung_betrag: NIRGENDS, kaltmiete_alt: AUSSCHNITT, kaltmiete_neu: AUSSCHNITT,
    });
    expect(s?.geprueft.erhoehungCent).toBeNull();
    expect(erhoehungGerechnet(s!.geprueft)).toBe(5_500);
  });

  it('die Gleichung ueber die Gesamtmiete gilt auch', () => {
    const r = gerechneteAnpassungsbetraege([
      { feld: 'gesamtmiete_alt', name: 'die bisherige Gesamtzahlung', cent: 65_000 },
      { feld: 'gesamtmiete_neu', name: 'die neue Gesamtzahlung', cent: 70_500 },
      { feld: 'erhoehung_betrag', name: 'der Erhöhungsbetrag', cent: 5_500 },
    ], blattprobe([BRIEF]));
    expect([...r.keys()]).toEqual(['erhoehung_betrag']);
  });
});
