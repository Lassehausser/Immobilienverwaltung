// Tests zur Verankerung.
//
// Der Anlass steht im Kopf von verankerung.ts: die Sicherheitswerte des
// Anbieters sitzen auf der Textschicht, die gedeuteten Felder tragen keine.
// Diese Tests halten fest, dass die Bruecke dazwischen traegt und wo sie
// bewusst nicht traegt.

import { describe, expect, it } from 'vitest';
import {
  verankere, verankereBeleg, verankereGelesenes, zusammenfassung, seitenAus,
  alleVerankerungen, datumsangaben, feldsuchen, gestuetzt, istDasselbeDatum, stelleImBereich,
  FELDTABELLEN, KOPFFELDER, type Wort,
} from '@/lib/beleg/verankerung';
import type { Lesebogen } from '@/lib/beleg/weiche';
import { SCHEMATA } from '@/lib/beleg/schemata';
import { pruefe, type RohBeleg } from '@/lib/beleg/pruefung';

/**
 * Zerlegt einen Text so in Woerter, wie der Anbieter es bei Koernung `word`
 * tut: der fuehrende Leerraum gehoert zum Wort, die Woerter kacheln den Text
 * luecken- und ueberschneidungsfrei.
 */
function woerter(text: string, schwach: Record<string, number> = {}): Wort[] {
  const liste: Wort[] = [];
  const muster = /\s*\S+/g;
  let treffer: RegExpExecArray | null;
  while ((treffer = muster.exec(text)) !== null) {
    liste.push({
      text: treffer[0],
      confidence: schwach[treffer[0].trim()] ?? 0.99,
      startIndex: treffer.index,
    });
  }
  return liste;
}

describe('Der Ausschnitt wird im Seitentext gefunden', () => {
  const text = 'Rechnungsnummer: 2025-004711\n\nRechnungsdatum: 14.03.2025';

  it('findet ihn und gibt seinen Bereich zurueck', () => {
    const v = verankere(text, woerter(text), '2025-004711');
    expect(v.gefunden).toBe(true);
    expect(text.slice(v.von as number, v.bis as number)).toBe('2025-004711');
    expect(v.treffer).toBe(1);
  });

  it('nimmt die kleinste Wortsicherheit, nicht das Mittel', () => {
    const w = woerter(text, { '2025-004711': 0.42 });
    const v = verankere(text, w, '2025-004711');
    expect(v.minimum).toBe(0.42);
    expect(v.mittel).toBe(0.42);
    expect(v.woerter).toBe(1);
  });

  it('nimmt ueber mehrere Woerter das kleinste, nicht das mittlere', () => {
    const satz = 'Summe brutto 1.523,15 Euro';
    const w = woerter(satz, { '1.523,15': 0.3 });
    const v = verankere(satz, w, 'Summe brutto 1.523,15');
    expect(v.woerter).toBe(3);
    expect(v.minimum).toBe(0.3);
    expect(v.mittel).toBeGreaterThan(0.3);
  });
});

describe('Was der Vergleich uebergeht', () => {
  it('uebergeht die Auszeichnung des Markdowns', () => {
    // Der Anbieter gibt Ueberschriften mit Doppelkreuz und Tabellenzellen
    // zwischen senkrechten Strichen zurueck. Der Ausschnitt traegt beides nicht.
    const text = '# ES - Tore Tueren Antriebe GmbH\n\n| Kipptor | 1.523,15 |';
    expect(verankere(text, woerter(text), 'ES - Tore Tueren Antriebe GmbH').gefunden).toBe(true);
    expect(verankere(text, woerter(text), 'Kipptor 1.523,15').gefunden).toBe(true);
  });

  it('fasst Leerraum zusammen, auch ueber einen Zeilenumbruch hinweg', () => {
    const text = 'Stadtwerke\nMusterstadt   GmbH';
    expect(verankere(text, woerter(text), 'Stadtwerke Musterstadt GmbH').gefunden).toBe(true);
  });

  it('vergleicht ohne Ruecksicht auf Gross- und Kleinschreibung', () => {
    const text = 'HAUSMEISTERSERVICE BLASKE';
    expect(verankere(text, woerter(text), 'Hausmeisterservice Blaske').gefunden).toBe(true);
  });
});

describe('Mehrfache Vorkommen', () => {
  // Ein Gesamtbetrag steht auf vielen Rechnungen dreimal: im Summenblock, im
  // Ueberweisungstraeger und im Fusstext. Welche Stelle das Modell gemeint hat,
  // ist nicht zu entscheiden.
  const text = 'Summe 1.523,15\n\nZahlbar: 1.523,15\n\nBitte 1.523,15 ueberweisen';

  it('zaehlt sie', () => {
    expect(verankere(text, woerter(text), '1.523,15').treffer).toBe(3);
  });

  it('nimmt die schlechteste Stelle und nicht die erste', () => {
    // Nur das dritte Vorkommen ist schwach gelesen. Die erste Stelle zu nehmen
    // hiesse, mehr Sicherheit zu behaupten, als belegt ist.
    const w = woerter(text);
    const dritte = text.lastIndexOf('1.523,15');
    for (const wort of w) if (wort.startIndex + wort.text.length > dritte && wort.text.includes('1.523,15')) wort.confidence = 0.21;
    expect(verankere(text, w, '1.523,15').minimum).toBe(0.21);
  });
});

describe('Der Rueckfall auf den Wert selbst', () => {
  it('greift, wenn keine Fundstelle mitkam', () => {
    const text = 'Rechnungsbetrag 1.284,90';
    expect(verankere(text, woerter(text), null, '1.284,90').gefunden).toBe(true);
  });

  it('greift auch, wenn die Fundstelle nicht im Text steht', () => {
    const text = 'Rechnungsbetrag 1.284,90';
    expect(verankere(text, woerter(text), 'steht so nicht da', '1.284,90').gefunden).toBe(true);
  });

  it('traegt beim Datum nicht, und das ist der Grund fuer die Fundstelle', () => {
    // Das Schema laesst das Datum auf JJJJ-MM-TT umrechnen. Danach steht es so
    // nicht mehr auf dem Blatt, und nur die Fundstelle findet es wieder.
    const text = 'Rechnungsdatum: 14.03.2025';
    expect(verankere(text, woerter(text), null, '2025-03-14').gefunden).toBe(false);
    expect(verankere(text, woerter(text), 'Rechnungsdatum: 14.03.2025', '2025-03-14').gefunden).toBe(true);
  });
});

describe('Was nicht gefunden wird', () => {
  const text = 'Ein ganz gewoehnlicher Text';

  it('meldet das, statt etwas zu erfinden', () => {
    const v = verankere(text, woerter(text), 'Elektro Meier GmbH');
    expect(v.gefunden).toBe(false);
    expect(v.von).toBeNull();
    expect(v.minimum).toBeNull();
  });

  it('kommt mit leerem Text und leerem Ausschnitt zurecht', () => {
    expect(verankere('', [], 'irgendwas').gefunden).toBe(false);
    expect(verankere(text, woerter(text), null, null).gefunden).toBe(false);
    expect(verankere(text, woerter(text), '   ').gefunden).toBe(false);
  });

  it('meldet gefunden ohne Sicherheit, wenn keine Wortwerte vorliegen', () => {
    // So sieht es bei Koernung `block` aus: wordConfidenceScores ist leer.
    const v = verankere(text, [], 'gewoehnlicher');
    expect(v.gefunden).toBe(true);
    expect(v.minimum).toBeNull();
    expect(v.woerter).toBe(0);
  });
});

describe('Ueber einen ganzen Beleg', () => {
  const markdown = [
    '# Stadtwerke Musterstadt GmbH',
    '',
    'Hausverwaltung Musterweg GbR',
    'Musterweg 7, 12345 Musterstadt',
    '',
    'Rechnungsnummer: 2025-004711',
    'Rechnungsdatum: 14.03.2025',
    '',
    '| Trinkwasser Grundpreis | 84,00 |',
    '| Trinkwasser Verbrauch 412 m3 | 812,40 |',
    '',
    'Nettobetrag 896,40',
    'zzgl. 19 % MwSt.',
    'Rechnungsbetrag brutto 1.066,72',
    'abzueglich Abschlag 200,00',
    'Zahlbetrag 866,72',
  ].join('\n');

  const seiten = [{
    markdown,
    confidenceScores: { wordConfidenceScores: woerter(markdown, { '812,40': 0.55 }) },
  }];

  const gelesen = {
    dokumentart: 'rechnung',
    anmerkung: null,
    lieferant: 'Stadtwerke Musterstadt GmbH',
    lieferant_fundstelle: 'Stadtwerke Musterstadt GmbH',
    empfaenger: 'Hausverwaltung Musterweg GbR',
    empfaenger_fundstelle: 'Hausverwaltung Musterweg GbR',
    rechnungsnummer: '2025-004711',
    rechnungsnummer_fundstelle: 'Rechnungsnummer: 2025-004711',
    rechnungsdatum: '2025-03-14',
    rechnungsdatum_fundstelle: 'Rechnungsdatum: 14.03.2025',
    nettobetrag: '896,40',
    nettobetrag_fundstelle: 'Nettobetrag 896,40',
    ust_satz: '19',
    bruttobetrag: '1.066,72',
    bruttobetrag_fundstelle: 'Rechnungsbetrag brutto 1.066,72',
    zahlbetrag: '866,72',
    zahlbetrag_fundstelle: 'Zahlbetrag 866,72',
    positionen: [
      { bezeichnung: 'Trinkwasser Grundpreis', betrag: '84,00', fundstelle: 'Trinkwasser Grundpreis | 84,00' },
      { bezeichnung: 'Trinkwasser Verbrauch 412 m3', betrag: '812,40', fundstelle: 'Trinkwasser Verbrauch 412 m3 | 812,40' },
    ],
  };

  // Das Kassenzeichen steht nur auf einem Bescheid, nie auf dieser Rechnung
  // (ADR 0314). Es ist ein Kopffeld, das hier nicht gelesen und deshalb auch
  // nicht gesucht wird. Ebenso die Lohnkosten (ADR 0379): diese Rechnung nennt keine.
  // Was diese Rechnung nicht traegt: Kassenzeichen, Lohnkosten und seit
  // ADR 0475 Ueberschrift, Gewerk im Briefkopf, Wohnung und Zahlvermerk, und
  // seit ADR 0484 der Betreff, seit ADR 0492 der Leistungszeitraum des ganzen Dokuments.
  const NICHT_AUF_DEM_BLATT = ['kassenzeichen', 'lohnkosten', 'ueberschrift', 'betreff', 'leistungszeitraum', 'gewerk_briefkopf', 'wohnung', 'gezahlt'];
  const aufDerRechnung = KOPFFELDER.filter((f) => !NICHT_AUF_DEM_BLATT.includes(f));

  it('verankert jedes Kopffeld und jede Position', () => {
    const v = verankereBeleg(gelesen, seiten);
    for (const feld of aufDerRechnung) expect(v[feld].gefunden).toBe(true);
    expect(v.kassenzeichen.gesucht).toBe(false);
    expect(v.lohnkosten.gesucht).toBe(false);
    expect(v['position.1.betrag'].gefunden).toBe(true);
    expect(v['position.2.betrag'].gefunden).toBe(true);
  });

  it('benennt die Felder wie die Befunde aus pruefung.ts', () => {
    const v = verankereBeleg(gelesen, seiten);
    expect(Object.keys(v)).toContain('position.2.betrag');
    expect(Object.keys(v)).toContain('bruttobetrag');
  });

  it('findet die schwache Stelle und sagt, welches Feld sie ist', () => {
    const z = zusammenfassung(verankereBeleg(gelesen, seiten));
    expect(z.schwaechste).toBe(0.55);
    expect(z.schwaechstesFeld).toBe('position.2.betrag');
    expect(z.quote).toBe(1);
    expect(z.felder).toBe(KOPFFELDER.length + 2);
  });

  it('meldet ein Feld, dessen Fundstelle nicht im Text steht', () => {
    const erfunden = { ...gelesen, lieferant_fundstelle: 'Elektro Meier GmbH', lieferant: 'Elektro Meier GmbH' };
    const z = zusammenfassung(verankereBeleg(erfunden, seiten));
    // Alle gesuchten bis auf das eine; was die Rechnung nicht traegt, ist nicht gesucht.
    expect(z.verankert).toBe(z.gesucht - 1);
    expect(z.gesucht).toBe(z.felder - NICHT_AUF_DEM_BLATT.length);
    expect(z.quote).toBeLessThan(1);
  });

  it('sucht ueber mehrere Seiten und nimmt die erste, auf der der Ausschnitt steht', () => {
    const zweiSeiten = [
      { markdown: 'Seite 1 von 2\n\nnur Text', confidenceScores: { wordConfidenceScores: [] } },
      ...seiten,
    ];
    expect(verankereBeleg(gelesen, zweiSeiten).bruttobetrag.gefunden).toBe(true);
  });

  it('zaehlt die mehrdeutigen Felder', () => {
    const doppelt = [{
      markdown: `${markdown}\nRechnungsbetrag brutto 1.066,72`,
      confidenceScores: { wordConfidenceScores: [] },
    }];
    expect(zusammenfassung(verankereBeleg(gelesen, doppelt)).mehrdeutig).toBe(1);
  });
});

describe('Der Tausendertrenner', () => {
  // Gemessen an den 124 abgelegten Antworten: das Modell gibt den Betrag ohne
  // Trenner zurueck, auf dem Blatt steht er mit. Ohne diesen Schritt fanden 12
  // von 25 Rechnungen ihren eigenen Gesamtbetrag nicht wieder.
  const text = 'Bitte ueberweisen Sie den Rechnungsbetrag ueber 1.477,46 EUR';

  it('findet den Betrag, den das Modell ohne Punkt zurueckgibt', () => {
    const v = verankere(text, woerter(text), null, '1477,46');
    expect(v.gefunden).toBe(true);
    expect(text.slice(v.von as number, v.bis as number)).toBe('1.477,46');
  });

  it('findet ihn auch, wenn beide Seiten ihn tragen', () => {
    expect(verankere(text, woerter(text), null, '1.477,46').gefunden).toBe(true);
  });

  it('macht nichts gleich, was verschieden ist', () => {
    expect(verankere(text, woerter(text), null, '1478,46').gefunden).toBe(false);
    expect(verankere(text, woerter(text), null, '147,46').gefunden).toBe(false);
  });

  it('laesst das Komma stehen, es traegt die Nachkommastellen', () => {
    const zwei = 'Posten 84,00 und Posten 8400,00';
    expect(verankere(zwei, woerter(zwei), null, '84,00').treffer).toBe(1);
  });

  it('ruehrt einen Punkt am Satzende nicht an', () => {
    const satz = 'Der Betrag ist faellig. 12,00 folgt.';
    expect(verankere(satz, woerter(satz), 'faellig. 12,00').gefunden).toBe(true);
  });
});

describe('Nicht gelesen ist nicht dasselbe wie nicht gefunden', () => {
  // Zwei Strombelege aus dem eigenen Bestand tragen ueberhaupt keinen
  // Rechnungsbetrag (docs/fachwissen/belegarten.md). Das ist eine Eigenschaft
  // des Belegs und kein Verankerungsfehler; die Quote darf davon nicht sinken.
  const text = 'Nur ein Betrag: 84,00';
  const seiten = [{ markdown: text, confidenceScores: { wordConfidenceScores: woerter(text) } }];

  it('unterscheidet beides am einzelnen Feld', () => {
    expect(verankere(text, woerter(text), null, null).gesucht).toBe(false);
    expect(verankere(text, woerter(text), 'gibt es nicht').gesucht).toBe(true);
    expect(verankere(text, woerter(text), 'gibt es nicht').gefunden).toBe(false);
  });

  it('rechnet ungelesene Felder nicht gegen die Quote', () => {
    const nurBrutto = {
      dokumentart: 'rechnung',
      bruttobetrag: '84,00', bruttobetrag_fundstelle: 'Nur ein Betrag: 84,00',
      lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
      nettobetrag: null, zahlbetrag: null,
      positionen: [],
    };
    const z = zusammenfassung(verankereBeleg(nurBrutto, seiten));
    expect(z.felder).toBe(KOPFFELDER.length);
    expect(z.gesucht).toBe(1);
    expect(z.verankert).toBe(1);
    expect(z.quote).toBe(1);
  });

  it('senkt die Quote, wenn ein gelesenes Feld nicht zu finden ist', () => {
    const erfunden = {
      dokumentart: 'rechnung',
      bruttobetrag: '84,00', bruttobetrag_fundstelle: 'Nur ein Betrag: 84,00',
      lieferant: 'Elektro Meier GmbH', lieferant_fundstelle: 'Elektro Meier GmbH',
      rechnungsnummer: null, rechnungsdatum: null, nettobetrag: null, zahlbetrag: null,
      positionen: [],
    };
    const z = zusammenfassung(verankereBeleg(erfunden, seiten));
    expect(z.gesucht).toBe(2);
    expect(z.verankert).toBe(1);
    expect(z.quote).toBe(0.5);
  });
});

// --- Die drei Fragebogen -----------------------------------------------------
//
// Seit ADR 0083 laeuft die Verankerung fuer jedes Blatt, das mit einem eigenen
// Fragebogen gelesen wird, und nicht mehr nur fuer Rechnungen.

describe('Die Feldtabellen und die Schemata sagen dasselbe', () => {
  // Die Tabelle in verankerung.ts ist von Hand geschrieben, weil drei Stellen
  // nicht aufeinanderpassen (Anschrift, Wohnflaeche, Listenschluessel). Dieser
  // Test ist der Preis dafuer: keine Fundstelle im Schema darf ungenutzt
  // bleiben, und keine Tabelle darf ein Feld nennen, das es nicht gibt.
  //
  // Seit Issue #1530 fuer alle fuenf Fragebogen und auch fuer Fundstellen in
  // Listenzeilen und Unterobjekten. Bis dahin prueften die Tests nur vier
  // Bogen und nur die oberste Ebene, und an der eigenen Abrechnung und der
  // Abschnittsueberschrift einer Rechnung blieben vier Fundstellen still
  // ungenutzt.
  const bogen: Lesebogen[] = ['rechnung', 'messdienstabrechnung', 'mietvertrag', 'mietanpassung', 'eigene_abrechnung'];

  type Eigenschaft = { type?: unknown; properties?: Record<string, Eigenschaft>; items?: Eigenschaft };
  const eigenschaften = (name: Lesebogen): Record<string, Eigenschaft> =>
    (SCHEMATA[name].schema as { properties: Record<string, Eigenschaft> }).properties;

  /**
   * Bewusst nicht in der Tabelle: die weiteren Schreiben einer Mietanpassung.
   * Jeder Eintrag wird zu einem eigenen Schreiben mit denselben Feldern wie
   * der Kopf (`briefeAus`, lib/beleg/briefe.ts, ADR 0392), und dessen
   * Fundstellen sucht dieselbe Tabelle, als waere er allein gelesen.
   */
  const ANDERSWO: Partial<Record<Lesebogen, readonly string[]>> = { mietanpassung: ['weitere_schreiben'] };

  /** Jede Fundstelle des Schemas als Pfad: `x_fundstelle`, `liste[].fundstelle`, `objekt.x_fundstelle`. */
  const imSchema = (props: Record<string, Eigenschaft>, pfad = ''): string[] =>
    Object.entries(props).flatMap(([name, e]) => {
      if (name === 'fundstelle' || name.endsWith('_fundstelle')) return [`${pfad}${name}`];
      if (e.items?.properties) return imSchema(e.items.properties, `${pfad}${name}[].`);
      if (e.properties) return imSchema(e.properties, `${pfad}${name}.`);
      return [];
    });

  const inDerTabelle = (name: Lesebogen): string[] => {
    const t = FELDTABELLEN[name];
    return [
      ...t.kopf.map((f) => (f.in === undefined ? f.fundstelle : `${f.in}.${f.fundstelle}`)),
      ...t.listen.flatMap((l) => [`${l.liste}[].fundstelle`, ...(l.nebenfelder ?? []).map((n) => `${l.liste}[].${n.fundstelle}`)]),
    ];
  };

  it.each(bogen)('%s: jede Fundstelle des Schemas wird geholt, auch in Listen und Unterobjekten', (name) => {
    const anderswo = ANDERSWO[name] ?? [];
    const schema = imSchema(eigenschaften(name)).filter((p) => !anderswo.some((a) => p.startsWith(`${a}[].`) || p.startsWith(`${a}.`)));
    expect([...new Set(inDerTabelle(name))].sort()).toEqual([...new Set(schema)].sort());
  });

  it('die Ausnahme gibt es wirklich: weitere Schreiben tragen dieselben Felder wie der Kopf', () => {
    const zeile = eigenschaften('mietanpassung').weitere_schreiben.items?.properties ?? {};
    const kopf = new Set(FELDTABELLEN.mietanpassung.kopf.map((f) => f.fundstelle));
    for (const f of imSchema(zeile)) expect(kopf.has(f), f).toBe(true);
  });

  it.each(bogen)('%s: jedes Wertfeld gibt es im Schema', (name) => {
    const props = eigenschaften(name);
    for (const feld of FELDTABELLEN[name].kopf) {
      const ort = feld.in === undefined ? props : (props[feld.in]?.properties ?? {});
      expect(Object.keys(ort), `${name}.${feld.in ?? ''}.${feld.fundstelle}`).toContain(feld.fundstelle);
      expect(Object.keys(ort), `${name}.${feld.in ?? ''}.${feld.wert}`).toContain(feld.wert);
    }
    for (const liste of FELDTABELLEN[name].listen) {
      const zeile = props[liste.liste].items?.properties ?? {};
      expect(Object.keys(zeile), `${name}.${liste.liste}.${liste.wert}`).toContain(liste.wert);
      for (const n of liste.nebenfelder ?? []) {
        expect(Object.keys(zeile), `${name}.${liste.liste}.${n.wert}`).toContain(n.wert);
        expect(Object.keys(zeile), `${name}.${liste.liste}.${n.fundstelle}`).toContain(n.fundstelle);
      }
    }
  });

  it('benennt die Felder wie die Befunde aus pruefung.ts', () => {
    // Der Messdienst zaehlt seine Zeilen im Singular ('einheitsbetrag.3'), die
    // Rechnung ihre Positionen mit Nachsatz ('position.2.betrag'). Beides ist
    // nicht zu vereinheitlichen, ohne die Befunde umzubenennen — und die sind
    // das, woran die Oberflaeche die Verankerung anlegt.
    expect(FELDTABELLEN.messdienstabrechnung.listen.map((l) => l.praefix)).toContain('einheitsbetrag');
    expect(FELDTABELLEN.rechnung.listen[0].nachsatz).toBe('betrag');
    expect(FELDTABELLEN.mietvertrag.kopf.map((f) => f.schluessel)).toContain('wohnflaeche_m2');
  });
});

describe('Ueber einen Mietvertrag', () => {
  const markdown = [
    '# Mietvertrag',
    '',
    'Vermieter: Hausverwaltung Musterweg GbR',
    'Mietsache: Musterweg 7, 12345 Musterstadt',
    'Wohnung: 2. OG links',
    'Wohnflaeche: 78,50 m2',
    '',
    'Mieter: Erika Beispiel',
    '',
    'Mietbeginn: 01.08.2024',
    'Grundmiete: 620,00 EUR',
    'Betriebskostenvorauszahlung: 140,00 EUR',
    'Heizkostenvorauszahlung: 90,00 EUR',
    'Kaution: 1.860,00 EUR',
    '',
    'Kosten werden nach Wohnflaeche umgelegt.',
  ].join('\n');

  const seiten = [{
    markdown,
    confidenceScores: { wordConfidenceScores: woerter(markdown, { '620,00': 0.48 }) },
  }];

  const gelesen = {
    dokumentart: 'mietvertrag',
    vermieter: 'Hausverwaltung Musterweg GbR',
    vermieter_fundstelle: 'Vermieter: Hausverwaltung Musterweg GbR',
    objekt_strasse: 'Musterweg',
    objekt_hausnummer: '7',
    objekt_plz: '12345',
    objekt_ort: 'Musterstadt',
    anschrift_fundstelle: 'Musterweg 7, 12345 Musterstadt',
    einheit_lage: '2. OG links',
    einheit_lage_fundstelle: 'Wohnung: 2. OG links',
    wohnflaeche_m2: '78,50',
    wohnflaeche_fundstelle: 'Wohnflaeche: 78,50 m2',
    mietbeginn: '2024-08-01',
    mietbeginn_fundstelle: 'Mietbeginn: 01.08.2024',
    mietende: null,
    mietende_fundstelle: null,
    kaltmiete: '620,00',
    kaltmiete_fundstelle: 'Grundmiete: 620,00 EUR',
    vorauszahlung_betriebskosten: '140,00',
    vorauszahlung_betriebskosten_fundstelle: 'Betriebskostenvorauszahlung: 140,00 EUR',
    vorauszahlung_heizkosten: '90,00',
    vorauszahlung_heizkosten_fundstelle: 'Heizkostenvorauszahlung: 90,00 EUR',
    gesamtmiete: null,
    gesamtmiete_fundstelle: null,
    kaution: '1.860,00',
    kaution_fundstelle: 'Kaution: 1.860,00 EUR',
    mieter_iban: null,
    mieter_iban_fundstelle: null,
    mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Mieter: Erika Beispiel' }],
    verteilerschluessel: [
      { kostenart_text: 'Kosten werden nach Wohnflaeche umgelegt.', schluessel_text: 'Wohnflaeche', fundstelle: null },
    ],
  };

  it('verankert die Kopffelder des Vertrags', () => {
    const v = verankereGelesenes('mietvertrag', gelesen, seiten);
    expect(v.vermieter.gefunden).toBe(true);
    expect(v.wohnflaeche_m2.gefunden).toBe(true);
    expect(v.kaution.gefunden).toBe(true);
  });

  it('gibt den vier Anschriftsfeldern dieselbe Stelle', () => {
    // Eine Fundstelle fuer vier Felder: die Anschrift steht auf dem Blatt in
    // einer Zeile. Das ist die Naeherung aus ADR 0083.
    const v = verankereGelesenes('mietvertrag', gelesen, seiten);
    for (const feld of ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort']) {
      expect(v[feld].gefunden, feld).toBe(true);
      expect(v[feld].von, feld).toBe(v.objekt_strasse.von);
    }
  });

  it('verankert die Mieter und die Verteilerschluessel einzeln', () => {
    const v = verankereGelesenes('mietvertrag', gelesen, seiten);
    expect(v['mieter.1'].gefunden).toBe(true);
    // Ohne Fundstelle, aber der Rueckfall auf den Wert traegt.
    expect(v['verteilerschluessel.1'].gefunden).toBe(true);
  });

  it('findet die schwache Stelle, und es ist die Kaltmiete', () => {
    // Der Fall, um den es geht: ein verlesener Betrag im Vertrag laeuft
    // ungeprueft in jede spaetere Abrechnung.
    const z = zusammenfassung(verankereGelesenes('mietvertrag', gelesen, seiten));
    expect(z.schwaechste).toBe(0.48);
    expect(z.schwaechstesFeld).toBe('kaltmiete');
  });

  it('rechnet die ungelesenen Felder nicht gegen die Quote', () => {
    // Mietende, Gesamtmiete und IBAN stehen nicht auf diesem Vertrag. Das ist
    // eine Eigenschaft des Blattes und kein Verankerungsfehler.
    const z = zusammenfassung(verankereGelesenes('mietvertrag', gelesen, seiten));
    expect(z.quote).toBe(1);
    expect(z.felder).toBeGreaterThan(z.gesucht);
  });
});

describe('Ueber ein Messdienstpaket', () => {
  const markdown = [
    '# Waermedienst Muster GmbH',
    '',
    'Heizkosten gesamt 9.240,00',
    '',
    '| Einheit 1 | Heizung | 3.100,00 |',
    '| Einheit 2 | Heizung | 3.070,00 |',
    '| Einheit 3 | Heizung | 3.070,00 |',
  ].join('\n');

  const seiten = [{
    markdown,
    confidenceScores: { wordConfidenceScores: woerter(markdown, { '3.070,00': 0.61 }) },
  }];

  const gelesen = {
    dokumentart: 'messdienstabrechnung',
    lieferant: 'Waermedienst Muster GmbH',
    lieferant_fundstelle: 'Waermedienst Muster GmbH',
    gesamtkosten: [
      { kostenart_text: 'Heizung', betrag: '9.240,00', fundstelle: 'Heizkosten gesamt 9.240,00' },
    ],
    einheitsbetraege: [
      { einheit_bezeichnung: 'Einheit 1', kostenart_text: 'Heizung', betrag: '3.100,00', anteil_text: null, fundstelle: 'Einheit 1 | Heizung | 3.100,00' },
      { einheit_bezeichnung: 'Einheit 2', kostenart_text: 'Heizung', betrag: '3.070,00', anteil_text: null, fundstelle: 'Einheit 2 | Heizung | 3.070,00' },
      { einheit_bezeichnung: 'Einheit 3', kostenart_text: 'Heizung', betrag: '3.070,00', anteil_text: null, fundstelle: 'Einheit 3 | Heizung | 3.070,00' },
    ],
  };

  it('verankert den Lieferanten und jede Zeile', () => {
    const v = verankereGelesenes('messdienstabrechnung', gelesen, seiten);
    expect(v.lieferant.gefunden).toBe(true);
    expect(v['gesamtkosten.1'].gefunden).toBe(true);
    for (const i of [1, 2, 3]) expect(v[`einheitsbetrag.${i}`].gefunden, `Zeile ${i}`).toBe(true);
  });

  it('benennt die Zeilen wie pruefeMessdienst seine Befunde', () => {
    const v = verankereGelesenes('messdienstabrechnung', gelesen, seiten);
    expect(Object.keys(v)).toContain('einheitsbetrag.2');
    expect(Object.keys(v)).not.toContain('einheitsbetraege.2');
  });

  it('meldet die mehrdeutige Zeile, wenn zwei Wohnungen denselben Betrag tragen', () => {
    // Zeile 2 und 3 stehen auf denselben 3.070,00. Die Fundstelle nennt die
    // Einheit mit und trennt sie deshalb; ohne sie waere hier nicht zu sagen,
    // welche Stelle gemeint ist.
    const v = verankereGelesenes('messdienstabrechnung', gelesen, seiten);
    expect(v['einheitsbetrag.2'].treffer).toBe(1);
    expect(v['einheitsbetrag.2'].minimum).toBe(0.61);
  });

  it('verankert die Unterposten der Gesamtkosten unter eigenem Namen (ADR 0360, Folgen 2026-10-14)', () => {
    const zeile = 'Verbrauchserfassung 864,51';
    const mitPosten = `${markdown}\n\n${zeile}`;
    const blatt = [{ markdown: mitPosten, confidenceScores: { wordConfidenceScores: woerter(mitPosten) } }];
    const v = verankereGelesenes('messdienstabrechnung', {
      ...gelesen,
      gesamtkosten_posten: [{ gruppe: 'Heizung', bezeichnung: 'Verbrauchserfassung', betrag: '864,51', fundstelle: zeile }],
    }, blatt);
    expect(v['gesamtkostenposten.1'].gefunden).toBe(true);
    // Eine aeltere Lesung ohne das Feld bekommt keinen Eintrag dafuer.
    expect(Object.keys(verankereGelesenes('messdienstabrechnung', gelesen, seiten)).some((k) => k.startsWith('gesamtkostenposten'))).toBe(false);
  });
});

describe('Der Zeitraum einer Position heisst wie sein Befund (ADR 0306, Issue #793)', () => {
  const zeile = 'Grundgebuehr Wasser 01.01.2025 - 31.12.2025 124,00';
  const seiten = [{ markdown: `Stadtwerke\n${zeile}`, confidenceScores: { wordConfidenceScores: woerter(`Stadtwerke\n${zeile}`) } }];
  const mit = (teil: Record<string, unknown>) => ({
    dokumentart: 'rechnung',
    positionen: [{ betrag: '124,00', fundstelle: zeile, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', ...teil }],
  });

  it('der Schluessel ist position.<n>.zeitraum, wie der Befund aus pruefung.ts', () => {
    expect(FELDTABELLEN.rechnung.listen[0].zeitraum?.nachsatz).toBe('zeitraum');
    const befund = pruefe({
      dokumentart: 'rechnung', lieferant: 'X', rechnungsnummer: '1', rechnungsdatum: '2025-03-01',
      bruttobetrag: '124,00', nettobetrag: null, ust_satz: null, anmerkung: null,
      positionen: [{ bezeichnung: 'Wasser', betrag: '124,00', leistungszeitraum_von: null, leistungszeitraum_bis: null, fundstelle: null }],
    } as RohBeleg).befunde.find((b) => b.art === 'rechnung_zeile_ohne_zeitraum');
    expect(befund?.feld).toBe('position.1.zeitraum');
  });

  it('verankert den Zeitraum, der in der Zeile steht', () => {
    const v = verankereGelesenes('rechnung', mit({}), seiten);
    expect(v['position.1.zeitraum'].gefunden).toBe(true);
  });

  it('gesucht und nicht gefunden, wenn die Daten nicht in der Zeile stehen', () => {
    const v = verankereGelesenes('rechnung', mit({ leistungszeitraum_von: '2024-01-01', leistungszeitraum_bis: '2024-12-31' }), seiten);
    expect(v['position.1.zeitraum'].gesucht).toBe(true);
    expect(v['position.1.zeitraum'].gefunden).toBe(false);
  });

  it('kein Eintrag ohne gelesenen Zeitraum', () => {
    const v = verankereGelesenes('rechnung', mit({ leistungszeitraum_von: null, leistungszeitraum_bis: null }), seiten);
    expect('position.1.zeitraum' in v).toBe(false);
    expect(feldsuchen('rechnung', mit({ leistungszeitraum_von: null, leistungszeitraum_bis: null })).map((f) => f.schluessel))
      .toEqual(expect.not.arrayContaining(['position.1.zeitraum']));
  });
});

describe('Das Rechnungsdatum in der Verankerung, wie beim Rahmen (ADR 0363)', () => {
  const seiten = (text: string) => [{ markdown: text, confidenceScores: { wordConfidenceScores: woerter(text) } }];
  const mit = (rechnungsdatum: string, rechnungsdatum_fundstelle: string | null) =>
    ({ dokumentart: 'rechnung', rechnungsdatum, rechnungsdatum_fundstelle, positionen: [] });

  it('findet das Datum in der Schreibweise des Blattes, nicht JJJJ-MM-TT', () => {
    const v = verankereGelesenes('rechnung', mit('2025-09-06', 'Rechnungsdatum 06.09.2025'),
      seiten('Rechnungsnummer\nRechnungsdatum\n4711\n06.09.2025'));
    expect(v.rechnungsdatum.gefunden).toBe(true);
    expect(v.rechnungsdatum.minimum).toBeCloseTo(0.99);
  });

  it('ohne Tag gefunden, aber mit Sicherheit 0', () => {
    const v = verankereGelesenes('rechnung', mit('2025-12-01', 'Musterort, im Dezember 2025'),
      seiten('Musterort, im Dezember 2025'));
    expect(v.rechnungsdatum.gefunden).toBe(true);
    expect(v.rechnungsdatum.minimum).toBe(0);
  });

  it('nirgends: gesucht und nicht gefunden', () => {
    const v = verankereGelesenes('rechnung', mit('2025-09-06', null), seiten('Rechnung ohne Datum'));
    expect(v.rechnungsdatum).toMatchObject({ gesucht: true, gefunden: false });
  });
});

describe('Wenn die Antwort keine Seiten traegt', () => {
  // Der Fall entsteht bei Koernung `block` und bei einer abgelegten Antwort
  // aelterer Bauart. Er darf nicht aussehen wie "das Modell hat nichts
  // gelesen": eine Fundstelle steht da, sie war nur nicht zu pruefen.
  it('meldet gesucht und nicht gefunden', () => {
    const v = verankereGelesenes('rechnung', { lieferant: 'X GmbH', lieferant_fundstelle: 'X GmbH' }, []);
    expect(v.lieferant.gesucht).toBe(true);
    expect(v.lieferant.gefunden).toBe(false);
  });

  it('bleibt bei nicht gesucht, wo nichts gelesen wurde', () => {
    const v = verankereGelesenes('rechnung', { lieferant: null, lieferant_fundstelle: null }, []);
    expect(v.lieferant.gesucht).toBe(false);
  });

  it('gibt bei fehlendem Gelesenen gar nichts zurueck', () => {
    expect(verankereGelesenes('rechnung', null, [])).toEqual({});
  });

  it('holt die Seiten aus der Antwort und verschluckt sich an keiner Form', () => {
    expect(seitenAus({ pages: [{ markdown: 'x' }] })).toHaveLength(1);
    expect(seitenAus({ quelle: 'stub' })).toEqual([]);
    expect(seitenAus(null)).toEqual([]);
    expect(seitenAus(undefined)).toEqual([]);
    expect(seitenAus('keine Antwort')).toEqual([]);
  });
});

describe('verankereBeleg bleibt die Rechnungsform', () => {
  // Die Messskripte rufen diesen Namen. Sie duerfen nicht anders messen, als
  // die Anwendung liest — das ist der Punkt aus ADR 0037.
  it('ist dasselbe wie verankereGelesenes mit dem Rechnungsbogen', () => {
    const seiten = [{ markdown: 'Lieferant X GmbH', confidenceScores: { wordConfidenceScores: woerter('Lieferant X GmbH') } }];
    const gelesen = { lieferant: 'X GmbH', lieferant_fundstelle: 'Lieferant X GmbH', positionen: [] };
    expect(verankereBeleg(gelesen, seiten)).toEqual(verankereGelesenes('rechnung', gelesen, seiten));
  });

  it('nennt dieselben Kopffelder wie die Tabelle', () => {
    expect(KOPFFELDER).toEqual(FELDTABELLEN.rechnung.kopf.map((f) => f.schluessel));
  });
});

// --- ADR 0219: lesen, was dasteht --------------------------------------------

describe('Eine Zahl faengt nie mitten in einer anderen an', () => {
  // Gemessen am 2026-09-29: "50,00 | EURO" fand seine Stelle auch in
  // "350,00 | EURO", zwei Treffer, und der schlechtere konnte die Summe sein.
  const tabelle = '|  300,00 | EURO  |\n| --- | --- |\n|  50,00 | EURO  |\n|  350,00 | EURO  |';

  it('findet den Betrag nur an seiner eigenen Stelle', () => {
    const v = verankere(tabelle, woerter(tabelle), '|  50,00 | EURO |');
    expect(v.treffer).toBe(1);
    expect(tabelle.slice(v.von as number, v.bis as number)).toBe('50,00 | EURO');
  });

  it('auch nicht hinter einem Tausenderpunkt', () => {
    const text = 'Miete 1.050,00 DM';
    expect(verankere(text, woerter(text), null, '50,00').gefunden).toBe(false);
    expect(verankere(text, woerter(text), null, '1050,00').gefunden).toBe(true);
  });

  it('laesst einen Treffer zwischen Tabellenstrichen stehen', () => {
    // Die Grenze wird am Ausgangstext geprueft und nicht an der
    // Vergleichsform, in der "|300,00|50,00|" eine Zahl waere.
    const eng = '|300,00|50,00|';
    expect(verankere(eng, woerter(eng), null, '50,00').gefunden).toBe(true);
  });

  it('behaelt "300" in "300,00": ein Komma hinter der Zahl ist keine Ziffer', () => {
    const text = 'a) Wohnung 300,00 EURO';
    expect(verankere(text, woerter(text), null, '300').gefunden).toBe(true);
  });
});

describe('Ein Wert braucht seine Stuetze im Ausschnitt', () => {
  // Der Fall vom 2026-09-29, anonymisiert: beim Objekt nur Strasse und
  // Ortsteil, gelesen trotzdem eine Postleitzahl. Die Verankerung zaehlte
  // sie als gefunden, weil der gemeinsame Ausschnitt gefunden war.
  const markdown = [
    'Zwischen Anna Meier, Amselweg 3, 70619 Musterstadt als Vermieterin',
    'Vermietet werden im UG Geschoss des Hauses Gruenleswiesen 21 in Musterstadt-Nord',
  ].join('\n');
  const seiten = [{ markdown, confidenceScores: { wordConfidenceScores: woerter(markdown) } }];
  const gelesen = {
    dokumentart: 'mietvertrag',
    objekt_strasse: 'Gruenleswiesen',
    objekt_hausnummer: '21',
    objekt_plz: '70619',
    objekt_ort: 'Musterstadt-Nord',
    anschrift_fundstelle: 'des Hauses Gruenleswiesen 21 in Musterstadt-Nord',
  };

  it('eine Postleitzahl, die nicht im Ausschnitt steht, gilt als gesucht und nicht gefunden', () => {
    const v = verankereGelesenes('mietvertrag', gelesen, seiten);
    expect(v.objekt_plz.gesucht).toBe(true);
    expect(v.objekt_plz.gefunden).toBe(false);
    // Die uebrigen drei Teile stehen im Ausschnitt und bleiben gefunden.
    expect(v.objekt_strasse.gefunden).toBe(true);
    expect(v.objekt_hausnummer.gefunden).toBe(true);
    expect(v.objekt_ort.gefunden).toBe(true);
  });

  it('und wird nicht an der fremden Stelle gesucht, an der dieselbe Zahl steht', () => {
    // 70619 steht in der Anschrift der Vermieterin. Dort verankert, saehe
    // sie gelesen aus; genau das darf nicht geschehen.
    const v = verankereGelesenes('mietvertrag', gelesen, seiten);
    expect(v.objekt_plz.von).toBeNull();
    expect(feldsuchen('mietvertrag', gelesen).find((f) => f.schluessel === 'objekt_plz')?.ohneStuetze).toBe(true);
  });

  it('steht sie im Ausschnitt, bleibt alles wie bisher', () => {
    const mit = { ...gelesen, anschrift_fundstelle: 'Gruenleswiesen 21, 70619 Musterstadt' };
    const zeile = [{ markdown: 'Mietsache: Gruenleswiesen 21, 70619 Musterstadt', confidenceScores: { wordConfidenceScores: [] } }];
    expect(verankereGelesenes('mietvertrag', mit, zeile).objekt_plz.gefunden).toBe(true);
  });

  it('eine Zahl steht nur als ganze Zahl da (Durchsicht vom 2026-09-29)', () => {
    // Keine Ziffer davor oder dahinter, und keine Ziffern ueber Leerraum
    // hinweg verbunden: sonst steckte die Hausnummer 1 in der 17 und die
    // Postleitzahl 23456 in einer Telefonnummer.
    expect(gestuetzt('kompakt', '1', 'Gruenleswiesen 17 in Musterstadt')).toBe(false);
    expect(gestuetzt('kompakt', '17', 'Gruenleswiesen 17 in Musterstadt')).toBe(true);
    expect(gestuetzt('kompakt', '23456', 'Tel. 0123 / 823 456 78')).toBe(false);
    expect(gestuetzt('kompakt', '70619', 'Gruenleswiesen 21, 70 619 Musterstadt')).toBe(false);
    // Zwischen Ziffer und Buchstabe und um einen Strich darf Leerraum stehen.
    expect(gestuetzt('kompakt', '12a', 'Amselweg 12 a')).toBe(true);
    expect(gestuetzt('kompakt', '17-19', 'Amselweg 17 – 19')).toBe(true);
    // Eine Postleitzahl auf der Zeile unter der Hausnummer ist eine eigene Zahl.
    expect(gestuetzt('kompakt', '12345', 'Amselweg 17\n12345 Musterstadt')).toBe(true);
  });

  it('vergleicht kompakt und nach Ziffern, wo die Schreibweise sicher ist', () => {
    expect(gestuetzt('kompakt', '12a', 'Amselweg 12 a, Musterstadt')).toBe(true);
    expect(gestuetzt('kompakt', 'DE89370400440532013000', 'IBAN: DE89 3704 0044 0532 0130 00')).toBe(true);
    expect(gestuetzt('kompakt', 'erika@example.org', 'E-Mail: Erika@Example.org')).toBe(true);
    expect(gestuetzt('ziffern', '0123-4567890', 'Tel.: 0123 4567890')).toBe(true);
    expect(gestuetzt('ziffern', '0123-4567890', 'Tel.: 0987 6543210')).toBe(false);
    expect(gestuetzt('kompakt', '70619', 'Gruenleswiesen 21 in Musterstadt-Nord')).toBe(false);
  });

  describe('im Briefkopf auch in der Zeile darunter', () => {
    // Die Durchsicht vom 2026-09-29: bei Mietanpassung und eigener
    // Abrechnung steht die Postleitzahl unter der Strasse. Nannte das Modell
    // nur die Strassenzeile, galt eine richtig gelesene Postleitzahl als
    // nicht gefunden.
    const briefkopf = [
      'Anna Meier, Amselweg 3, 12345 Musterstadt',
      '',
      'Frau Erika Beispiel',
      'Gruenleswiesen 21',
      '',
      '54321 Musterstadt-Nord',
      '',
      'Musterstadt, 28.10.2025',
    ].join('\n');
    const brief = [{ markdown: briefkopf, confidenceScores: { wordConfidenceScores: woerter(briefkopf) } }];
    const anschrift = {
      objekt_strasse: 'Gruenleswiesen', objekt_hausnummer: '21', objekt_plz: '54321', objekt_ort: 'Musterstadt-Nord',
      anschrift_fundstelle: 'Gruenleswiesen 21',
    };

    it('findet die Postleitzahl einer Mietanpassung in der Folgezeile, und der Bereich reicht bis dorthin', () => {
      const v = verankereGelesenes('mietanpassung', anschrift, brief);
      expect(v.objekt_plz.gefunden).toBe(true);
      expect(briefkopf.slice(v.objekt_plz.von as number, v.objekt_plz.bis as number)).toBe('Gruenleswiesen 21\n\n54321 Musterstadt-Nord');
      expect(v.objekt_hausnummer.gefunden).toBe(true);
    });

    it('ebenso bei einer eigenen Abrechnung', () => {
      expect(verankereGelesenes('eigene_abrechnung', anschrift, brief).objekt_plz.gefunden).toBe(true);
    });

    it('nimmt nie eine andere Zeile und nie die Anschrift des Absenders', () => {
      // 12345 steht im Absender, nicht unter der Strasse.
      expect(verankereGelesenes('mietanpassung', { ...anschrift, objekt_plz: '12345' }, brief).objekt_plz.gefunden).toBe(false);
    });

    it('beim Mietvertrag nicht: er fragt die Anschrift am Stueck', () => {
      expect(verankereGelesenes('mietvertrag', anschrift, brief).objekt_plz.gefunden).toBe(false);
    });
  });

  it('traegt fuer Datum und Betrag keine Stuetze: dort ist die Schreibweise nicht sicher', () => {
    const tabelle = FELDTABELLEN.mietvertrag.kopf;
    for (const f of ['mietbeginn', 'mietende', 'kaltmiete', 'gesamtmiete', 'kaution']) {
      expect(tabelle.find((k) => k.schluessel === f)?.stuetze, f).toBeUndefined();
    }
    for (const f of ['objekt_plz', 'objekt_hausnummer', 'mieter_iban', 'mieter_email', 'mieter_telefon']) {
      expect(tabelle.find((k) => k.schluessel === f)?.stuetze, f).toBeDefined();
    }
  });
});

describe('Wie ein Wert auf dem Blatt steht', () => {
  it('eine Zimmerzahl dient nicht als Rueckfall, eine Auswahl nicht einmal als Wert', () => {
    const f = feldsuchen('mietvertrag', { zimmer: '3', nutzungsart: 'wohnen', befristung: 'unbefristet' });
    const zimmer = f.find((x) => x.schluessel === 'zimmer');
    expect(zimmer?.rueckfall).toBeNull();
    expect(zimmer?.wert).toBe('3');
    expect(f.find((x) => x.schluessel === 'nutzungsart')?.wert).toBeNull();
    expect(f.find((x) => x.schluessel === 'befristung')?.wert).toBeNull();
  });

  it('ein Datum sucht der Rahmen in der Schreibweise des Blattes', () => {
    const f = feldsuchen('mietvertrag', {
      mietbeginn: '2023-05-15', mietbeginn_fundstelle: 'Das Mietverhältnis beginnt am 15.05.2023',
    });
    const beginn = f.find((x) => x.schluessel === 'mietbeginn');
    expect(beginn?.wert).toBe('15.05.2023');
    expect(beginn?.rueckfall).toBeNull();
  });

  it('eine Zimmerzahl ohne Fundstelle ist nicht gesucht und zaehlt nicht gegen die Quote', () => {
    const v = verankereGelesenes('mietvertrag', { zimmer: '3' }, [{ markdown: '3 Zimmer, 3 Keller' }]);
    expect(v.zimmer.gesucht).toBe(false);
  });
});

describe('Jedes Vorkommen fuer sich', () => {
  it('nennt alle Stellen in der Reihenfolge des Textes', () => {
    const text = 'Anna Meier\n(Vor- und Zuname)\nOtto Meier\n(Vor- und Zuname)';
    const alle = alleVerankerungen(text, woerter(text), '(Vor- und Zuname)');
    expect(alle).toHaveLength(2);
    expect(alle[0].von).toBeLessThan(alle[1].von as number);
    expect(alle.every((v) => v.treffer === 2)).toBe(true);
  });

  it('findet den Wert innerhalb eines schon gefundenen Ausschnitts', () => {
    const text = 'Zwischen\n\nAnna Meier GbR\n\n(Vor- und Zuname)\n\nAmselweg 3a, 12345 Musterstadt';
    const stelle = stelleImBereich(text, 0, text.length, 'Anna Meier GbR');
    expect(text.slice(stelle?.von, stelle?.bis)).toBe('Anna Meier GbR');
    expect(stelleImBereich(text, 0, text.length, '2023-05-15')).toBeNull();
  });
});

describe('Datumsangaben in der Schreibweise des Blattes', () => {
  it('liest die verbreiteten Schreibweisen', () => {
    const d = datumsangaben('beginnt am 1.3.2013, endet am 1. Oktober 2019 oder am 01.10.19, gebucht 2019-10-01');
    expect(d.map((x) => x.text)).toEqual(['1.3.2013', '1. Oktober 2019', '01.10.19', '2019-10-01']);
    expect(istDasselbeDatum(d[0], '2013-03-01')).toBe(true);
    expect(istDasselbeDatum(d[2], '2019-10-01')).toBe(true);
    expect(istDasselbeDatum(d[2], '1919-10-01')).toBe(true);
  });

  it('liest nichts, was kein vollstaendiges Datum ist', () => {
    // Der Fall vom 2026-09-29: auf dem Papier "1. 4. 1997", im Text "14.1997".
    expect(datumsangaben('Das Mietverhältnis beginnt am 14.1997.')).toEqual([]);
    expect(datumsangaben('am 31.02.2020')).toEqual([]);
  });
});
