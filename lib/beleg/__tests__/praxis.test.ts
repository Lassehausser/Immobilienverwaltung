// Sechs Blaetter, und was aus ihnen wird.
//
// Die Faelle sind erfunden und duerfen es sein: geprueft wird die
// Zusammenfassung, nicht die Lesung. Sechs echte Blaetter waeren hier kein
// besserer Beleg, sondern nur ein langsamerer.

import { describe, expect, it } from 'vitest';
import {
  fasseBlaetterZusammen,
  kostenartCodes,
  type Abrechnungsblatt,
  type Blattposition,
} from '../praxis.ts';

function position(ueber: Partial<Blattposition> = {}): Blattposition {
  return {
    kostenartText: 'Müllbeseitigung',
    kostenartCode: 'muellbeseitigung',
    schluesselText: 'nach Wohnfläche',
    schluessel: 'wohnflaeche',
    grundanteilHundertstel: null,
    gesamtCent: 60_000,
    betragEinheitCent: 10_000,
    ...ueber,
  };
}

/** Sechs Wohnungen zu 50 m2, 600 Euro Muell, je 100 Euro und 20 Euro Nachzahlung. */
function blatt(n: number, ueber: Partial<Abrechnungsblatt> = {}): Abrechnungsblatt {
  return {
    belegId: `blatt-${n}`,
    einheitBezeichnung: `Wohnung ${n}`,
    zeitraumVon: '2023-01-01',
    zeitraumBis: '2023-12-31',
    gesamtflaecheHundertstel: 30_000,
    bezugsgroesseEinheitHundertstel: 5_000,
    einheitenGesamt: 6,
    vorauszahlungCent: 8_000,
    saldoCent: 2_000,
    positionen: [position()],
    ...ueber,
  };
}

const sechs = (): Abrechnungsblatt[] => [1, 2, 3, 4, 5, 6].map((n) => blatt(n));

const arten = (p: ReturnType<typeof fasseBlaetterZusammen>['proben']) => p.map((x) => x.art);

describe('Sechs einige Blaetter ergeben eine Zeile ohne Befund', () => {
  const { zeilen, proben } = fasseBlaetterZusammen(sechs());

  it('fasst zu einer Zeile je Kostenart zusammen', () => {
    expect(zeilen).toHaveLength(1);
    expect(zeilen[0].kostenartText).toBe('Müllbeseitigung');
    expect(zeilen[0].schluessel).toBe('wohnflaeche');
    expect(zeilen[0].aufBlaettern).toBe(6);
    expect(zeilen[0].vonBlaettern).toBe(6);
  });

  it('nennt die Blaetter einig', () => {
    expect(zeilen[0].einigkeit).toEqual({ art: 'einig' });
  });

  /* ADR 0097 erlaubt die Vorbelegung nur, wenn ein Weg zum Beleg danebensteht.
     `aufBlaettern` nennt die Zahl -- welche Blaetter es sind, stand bis zum
     2026-09-20 nirgends, und ohne das gilt die Entscheidung nicht.
     → Issue #115, ADR 0146 */
  it('nennt die Blaetter, aus denen die Zeile stammt', () => {
    expect(zeilen[0].quelleBelegIds)
      .toEqual(['blatt-1', 'blatt-2', 'blatt-3', 'blatt-4', 'blatt-5', 'blatt-6']);
  });

  it('erhebt keine Probe', () => {
    expect(proben).toEqual([]);
  });
});

describe('Fuenf zu eins', () => {
  const blaetter = sechs();
  blaetter[3] = blatt(4, {
    positionen: [position({ schluessel: 'personen', schluesselText: 'nach Personen' })],
  });
  const { zeilen, proben } = fasseBlaetterZusammen(blaetter);

  it('belegt den Mehrheitswert vor', () => {
    expect(zeilen[0].schluessel).toBe('wohnflaeche');
  });

  it('benennt das abweichende Blatt, nicht nur ihre Zahl', () => {
    // Der Vermieter soll nachsehen koennen, und dafuer muss er wissen, welches.
    expect(zeilen[0].einigkeit).toEqual({
      art: 'mehrheit',
      abweichendeBlaetter: ['blatt-4'],
    });
  });

  it('erhebt eine Probe ueber den uneinheitlichen Schluessel', () => {
    expect(arten(proben)).toContain('schluessel_uneinheitlich');
  });
});

describe('Drei zu drei', () => {
  const blaetter = sechs();
  for (const n of [3, 4, 5]) {
    blaetter[n] = blatt(n + 1, {
      positionen: [position({ schluessel: 'personen', schluesselText: 'nach Personen' })],
    });
  }
  const { zeilen } = fasseBlaetterZusammen(blaetter);

  it('belegt nichts vor', () => {
    // Ein Gleichstand ist keine Mehrheit. Ein falscher Vorschlag ist schlechter
    // als keiner, weil er aussieht wie eine Antwort.
    expect(zeilen[0].schluessel).toBeNull();
    expect(zeilen[0].einigkeit.art).toBe('ohne_mehrheit');
  });

  it('stellt die Werte nebeneinander', () => {
    const einigkeit = zeilen[0].einigkeit;
    expect(einigkeit.art === 'ohne_mehrheit' && einigkeit.werte.sort())
      .toEqual(['nach Personen', 'nach Wohnfläche']);
  });
});

describe('Eine Wohnung fehlt', () => {
  // Fuenf Blaetter, die Blaetter selbst nennen sechs Einheiten. Das ist der
  // wahrscheinlichste Einzelfehler bei sechs Uploads.
  const { proben } = fasseBlaetterZusammen([1, 2, 3, 4, 5].map((n) => blatt(n)));

  it('faellt auf', () => {
    expect(proben).toContainEqual({ art: 'blatt_fehlt', blaetter: 5, einheiten: 6 });
  });

  it('loest die Summenprobe NICHT aus', () => {
    // Fehlt ein Blatt, sind alle Summen zwangslaeufig zu klein. Eine Probe, die
    // in einer bekannten Lage immer anschlaegt, wird ueberlesen — und faengt
    // dann auch den Fall nicht mehr, fuer den sie da ist.
    expect(arten(proben)).not.toContain('summe_ueberschreitet');
    expect(arten(proben)).not.toContain('summe_unter_gesamt');
    expect(arten(proben)).not.toContain('flaeche_ueberschreitet');
  });
});

describe('Die Summenprobe bei vollstaendigen Blaettern', () => {
  it('schlaegt an, wenn mehr verteilt ist als da war', () => {
    // Ein Widerspruch im Dokument: verteilt werden kann nur, was da ist.
    const blaetter = sechs();
    blaetter[2] = blatt(3, { positionen: [position({ betragEinheitCent: 11_000 })] });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'summe_ueberschreitet',
      kostenart: 'Müllbeseitigung',
      summeCent: 61_000,
      gesamtCent: 60_000,
    });
  });

  it('nennt einen Fehlbetrag, beanstandet ihn aber nicht', () => {
    // **Gemessen, und es hat eine Probe berichtigt.** Die Legende der echten
    // Blaetter sagt woertlich: eine unterjaehrige Nutzung fuehrt zu einer
    // Reduktion der Einheit des jeweiligen Umlageschluessels, halbjaehrige
    // Nutzung bei 50 qm sind 25 qm. In jedem Jahr mit einem Mieterwechsel
    // bleibt die Summe der Wohnungsanteile deshalb rechtmaessig unter dem
    // Gesamtbetrag — der Rest faellt dem Vermieter zu (ADR 0026).
    //
    // Eine Gleichheitsprobe haette dort angeschlagen, wo nichts falsch ist.
    // Der Fehlbetrag wird trotzdem gemeldet: er ist die Zahl, die der
    // Vermieter selbst traegt.
    const blaetter = sechs();
    blaetter[2] = blatt(3, { positionen: [position({ betragEinheitCent: 9_000 })] });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'summe_unter_gesamt',
      kostenart: 'Müllbeseitigung',
      fehlbetragCent: 1_000,
      gesamtCent: 60_000,
    });
    expect(arten(proben)).not.toContain('summe_ueberschreitet');
  });

  it('schweigt, wenn ein Einzelbetrag nicht gelesen wurde', () => {
    // Unbeantwortbar ist nicht dasselbe wie falsch.
    const blaetter = sechs();
    blaetter[2] = blatt(3, { positionen: [position({ betragEinheitCent: null })] });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(arten(proben)).not.toContain('summe_ueberschreitet');
    expect(arten(proben)).not.toContain('summe_unter_gesamt');
  });
});

describe('Eine Kostenart fehlt auf einem Blatt', () => {
  const blaetter = sechs();
  blaetter[1] = blatt(2, { positionen: [] });
  const { zeilen, proben } = fasseBlaetterZusammen(blaetter);

  it('ist kein Widerspruch ueber den Schluessel', () => {
    // Eine Wohnung kann eine Kostenart rechtmaessig nicht tragen.
    expect(zeilen[0].einigkeit).toEqual({ art: 'einig' });
    expect(zeilen[0].aufBlaettern).toBe(5);
  });

  it('wird trotzdem gemeldet', () => {
    expect(proben).toContainEqual({
      art: 'kostenart_fehlt_auf_blatt',
      kostenart: 'Müllbeseitigung',
      blatt: 'blatt-2',
    });
  });

  it('loest die Summenprobe nicht aus', () => {
    expect(arten(proben)).not.toContain('summe_ueberschreitet');
  });
});

describe('Die uebrigen Proben', () => {
  it('faengt einen Saldo, der nicht aufgeht', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, { saldoCent: 3_000 });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'saldo_stimmt_nicht',
      blatt: 'blatt-1',
      erwartetCent: 2_000,
      genanntCent: 3_000,
    });
  });

  it('faengt zwei verschiedene Zeitraeume', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, { zeitraumBis: '2023-11-30' });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(arten(proben)).toContain('zeitraum_uneinheitlich');
  });

  it('faengt zwei verschiedene Gesamtbetraege fuer dieselbe Kostenart', () => {
    // Fast immer ein Lesefehler. Er bekommt eine eigene Probe, statt
    // stillschweigend ueberstimmt zu werden.
    const blaetter = sechs();
    blaetter[0] = blatt(1, { positionen: [position({ gesamtCent: 61_000 })] });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'gesamt_uneinheitlich',
      kostenart: 'Müllbeseitigung',
      werteCent: [61_000, 60_000],
    });
  });

  it('faengt Wohnungsflaechen, die zusammen groesser sind als das Haus', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, { bezugsgroesseEinheitHundertstel: 6_000 });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'flaeche_ueberschreitet',
      summeHundertstel: 31_000,
      gesamtHundertstel: 30_000,
    });
  });

  it('beanstandet eine Flaechensumme UNTER der Gesamtflaeche nicht', () => {
    // Dieselbe gemessene Begruendung: die Flaeche einer Wohnung wird auf dem
    // Blatt taggenau gerechnet, und bei unterjaehriger Nutzung steht weniger.
    const blaetter = sechs();
    blaetter[0] = blatt(1, { bezugsgroesseEinheitHundertstel: 4_000 });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(arten(proben)).not.toContain('flaeche_ueberschreitet');
  });

  /* **Die Sammelposition und eine ihrer Einzelarten auf einem Blatt.**
     „Gesammelte Versicherungen" und „Haftpflichtversicherung" nebeneinander
     koennen zwei getrennte Betraege sein -- oder dieselbe Police zweimal.
     `kostenart_doppelt` faengt das nicht: die Codes sind verschieden.
     → ADR 0189, Issue #357 */
  it('fragt nach, wenn Sammelposition und Einzelversicherung nebeneinander stehen', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, {
      positionen: [
        position({ kostenartText: 'Versicherung', kostenartCode: 'versicherung_gesamt' }),
        position({ kostenartText: 'Haftpflicht', kostenartCode: 'versicherung_haftpflicht' }),
      ],
    });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'sammelposition_und_einzelposten',
      blatt: 'blatt-1',
      sammelText: 'Versicherung',
      einzelTexte: ['Haftpflicht'],
    });
  });

  it('nennt alle Einzelarten, die daneben stehen', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, {
      positionen: [
        position({ kostenartText: 'Versicherung', kostenartCode: 'versicherung_gesamt' }),
        position({ kostenartText: 'Feuer', kostenartCode: 'versicherung_feuer' }),
        position({ kostenartText: 'Haftpflicht', kostenartCode: 'versicherung_haftpflicht' }),
      ],
    });
    const treffer = fasseBlaetterZusammen(blaetter).proben
      .find((x) => x.art === 'sammelposition_und_einzelposten');
    expect(treffer && 'einzelTexte' in treffer && treffer.einzelTexte).toEqual(['Feuer', 'Haftpflicht']);
  });

  /* Die Sammelposition allein ist der Normalfall und kein Befund. Waere sie
     einer, bekaeme jeder Vermieter mit einer WEG-Abrechnung eine Warnung,
     und die Probe waere nach dem dritten Mal weggelesen. */
  it('schweigt, wenn nur die Sammelposition dasteht', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, {
      positionen: [position({ kostenartText: 'Versicherung', kostenartCode: 'versicherung_gesamt' })],
    });
    expect(arten(fasseBlaetterZusammen(blaetter).proben))
      .not.toContain('sammelposition_und_einzelposten');
  });

  /* Und die Gegenprobe: drei Einzelversicherungen ohne Sammelposition sind
     der saubere Fall, den Migration 0006 ausdruecklich moeglich gemacht hat. */
  it('schweigt, wenn nur Einzelversicherungen dastehen', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, {
      positionen: [
        position({ kostenartText: 'Gebäude', kostenartCode: 'versicherung_gebaeude' }),
        position({ kostenartText: 'Feuer', kostenartCode: 'versicherung_feuer' }),
        position({ kostenartText: 'Haftpflicht', kostenartCode: 'versicherung_haftpflicht' }),
      ],
    });
    expect(arten(fasseBlaetterZusammen(blaetter).proben))
      .not.toContain('sammelposition_und_einzelposten');
  });

  it('faengt zwei Texte auf demselben Katalogcode', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, {
      positionen: [
        position(),
        position({ kostenartText: 'Müllabfuhr', betragEinheitCent: null }),
      ],
    });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'kostenart_doppelt',
      blatt: 'blatt-1',
      code: 'muellbeseitigung',
      texte: ['Müllbeseitigung', 'Müllabfuhr'],
    });
  });
});

// --- Mehrere Kostenarten in einer Zeile (ADR 0215) ---------------------------

describe('Eine Sammelzeile mit mehreren Kostenarten', () => {
  const sammel = (codes: string[], ueber: Partial<Blattposition> = {}) => position({
    kostenartText: 'Frisch- und Abwasser',
    kostenartCode: null,
    kostenartCodes: codes,
    schluessel: 'personen',
    schluesselText: 'nach Personen',
    ...ueber,
  });

  it('liest die Liste, und ohne Liste den einen Code', () => {
    expect(kostenartCodes(sammel(['wasserversorgung', 'entwaesserung'])))
      .toEqual(['entwaesserung', 'wasserversorgung']);
    expect(kostenartCodes(position())).toEqual(['muellbeseitigung']);
    expect(kostenartCodes(position({ kostenartCode: null }))).toEqual([]);
  });

  it('traegt beide Kostenarten in die Zeile, sortiert', () => {
    const blaetter = sechs().map((b, i) => blatt(i + 1, {
      positionen: [sammel(['wasserversorgung', 'entwaesserung'])],
    }));
    const { zeilen } = fasseBlaetterZusammen(blaetter);
    expect(zeilen).toHaveLength(1);
    expect(zeilen[0].kostenartCodes).toEqual(['entwaesserung', 'wasserversorgung']);
    expect(zeilen[0].kostenartCode).toBeNull();
    expect(zeilen[0].schluessel).toBe('personen');
  });

  it('vergleicht die Blaetter ueber die ganze Auswahl', () => {
    // Fuenf Blaetter mit beiden, eines nur mit Wasser: die Mehrheit gilt,
    // und zwar als Menge, nicht je Kostenart (ADR 0215, Punkt 6).
    const blaetter = sechs().map((b, i) => blatt(i + 1, {
      positionen: [sammel(i === 0 ? ['wasserversorgung'] : ['entwaesserung', 'wasserversorgung'])],
    }));
    const { zeilen } = fasseBlaetterZusammen(blaetter);
    expect(zeilen[0].kostenartCodes).toEqual(['entwaesserung', 'wasserversorgung']);
  });

  it('bleibt ohne Kostenart, wenn die Blaetter sich uneins sind', () => {
    const blaetter = sechs().map((b, i) => blatt(i + 1, {
      positionen: [sammel(i < 3 ? ['wasserversorgung'] : ['entwaesserung', 'wasserversorgung'])],
    }));
    const { zeilen } = fasseBlaetterZusammen(blaetter);
    expect(zeilen[0].kostenartCodes).toEqual([]);
    expect(zeilen[0].kostenartCode).toBeNull();
  });

  it('fragt nach, wenn dieselbe Kostenart auch einzeln auf dem Blatt steht', () => {
    const blaetter = sechs();
    blaetter[0] = blatt(1, {
      positionen: [
        sammel(['wasserversorgung', 'entwaesserung']),
        position({ kostenartText: 'Abwasser', kostenartCode: 'entwaesserung' }),
      ],
    });
    const { proben } = fasseBlaetterZusammen(blaetter);
    expect(proben).toContainEqual({
      art: 'kostenart_doppelt',
      blatt: 'blatt-1',
      code: 'entwaesserung',
      texte: ['Frisch- und Abwasser', 'Abwasser'],
    });
  });
});

describe('Die Raender', () => {
  it('gibt bei keinem Blatt nichts zurueck', () => {
    expect(fasseBlaetterZusammen([])).toEqual({ zeilen: [], proben: [] });
  });

  it('fasst ueber den woertlichen Text zusammen und nicht ueber den Code', () => {
    // Zwei Blaetter duerfen denselben Text verschieden zuordnen. Waere der Code
    // die Klammer, ginge dabei eine Zeile still verloren.
    const blaetter = sechs();
    blaetter[0] = blatt(1, { positionen: [position({ kostenartCode: null })] });
    const { zeilen } = fasseBlaetterZusammen(blaetter);
    expect(zeilen).toHaveLength(1);
    expect(zeilen[0].kostenartCode).toBe('muellbeseitigung');
  });

  it('traegt einen geteilten Schluessel mit, wo er steht', () => {
    const blaetter = [1, 2, 3, 4, 5, 6].map((n) => blatt(n, {
      positionen: [position({
        kostenartText: 'Heizung',
        kostenartCode: 'heizung',
        schluessel: 'externe_abrechnung',
        schluesselText: '30 % Grundkosten nach Fläche, 70 % nach Verbrauch',
        grundanteilHundertstel: 3_000,
      })],
    }));
    const { zeilen } = fasseBlaetterZusammen(blaetter);
    expect(zeilen[0].grundanteilHundertstel).toBe(3_000);
    expect(zeilen[0].schluesselText).toBe('30 % Grundkosten nach Fläche, 70 % nach Verbrauch');
  });
});
