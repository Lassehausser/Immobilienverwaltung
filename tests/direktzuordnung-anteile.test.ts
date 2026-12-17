// Eine Direktzuordnung an mehrere Einheiten, jede mit ihrem Anteil (ADR 0357,
// Issue #864): die Vorbelegung der Anteile aus der eigenen Abrechnung und aus
// dem Gemerkten, die Herkunft, und was das Bestaetigen annimmt und speichert.
//
// Die Zahlen sind die des lokalen Testfalls (Rauchwarnmelder eines Objekts mit
// drei Einheiten), ohne Namen und Kennungen: die alte Abrechnung nennt im
// 2. Geschoss 13,90 Euro und im Dachgeschoss 9,27 Euro, zusammen 23,17 Euro,
// im Erdgeschoss keine Zeile.

import { describe, expect, it } from 'vitest';
import {
  anteileAusAlterAbrechnung, anteilsvorlage, gleichesVerhaeltnis, herkunftDerAnteile, herkunftDesSchluessels,
  schluesselvorlage, type Altblatt, type Altzeile, type GemerkterAnteil, type Vorlagengrundlage,
} from '@/lib/schluesselvorlage';
import { alsVertragsvorlage, vorlagengrundlagenAus } from '@/lib/server/schluesselvorlage';
import {
  anteilsmaengel, direktzuordnungAus, maengelMitKennung, ordneZeilenZu, wasGeaendert, type BestaetigungEingang,
} from '@/lib/server/bestaetigen';
import { formePositionen } from '@/lib/server/belege';
import { formeEntwurf } from '@/lib/belegentwurf';
import { satzZu } from '@/lib/meldungen';

const EG = '00000000-0000-4000-8000-0000000000e0';
const OG2 = '00000000-0000-4000-8000-0000000000e2';
const DG = '00000000-0000-4000-8000-0000000000e3';
const CODE = 'rauchwarnmelder_wartung';

function zeile(betragEinheitCent: number | null, ueber: Partial<Altzeile> = {}): Altzeile {
  return {
    kostenartCodes: [CODE], schluessel: 'direktzuordnung', schluesselText: 'Direktzuord.',
    betragEinheitCent, gesamtCent: 2_317, ...ueber,
  };
}

function blatt(beleg: string, einheitId: string | null, zeilen: Altzeile[], ueber: Partial<Altblatt> = {}): Altblatt {
  return {
    belegId: beleg, jahr: 2025, geprueft: false, zeilen, einheitId,
    zeitraumVon: '2024-08-01', zeitraumBis: '2025-07-31', ...ueber,
  };
}

/** Das Objekt des Testfalls: drei vermietete Einheiten, drei alte Abrechnungen. */
function haus(ueber: Partial<Vorlagengrundlage> = {}): Vorlagengrundlage {
  return {
    blaetter: [
      blatt('b-og2', OG2, [zeile(1_390)]),
      blatt('b-dg', DG, [zeile(927)]),
      // Das Erdgeschoss hat eine Abrechnung, aber keine Zeile dieser Kostenart.
      blatt('b-eg', EG, [{ kostenartCodes: ['grundsteuer'], schluessel: 'wohnflaeche', schluesselText: 'Fläche' }]),
    ],
    praxis: [],
    vermieteteEinheiten: [DG, EG, OG2].sort(),
    ...ueber,
  };
}

describe('Anteile aus der eigenen Abrechnung (ADR 0357, Punkt 2)', () => {
  it('die Betraege je Einheit sind die Anteile, die Einheit ohne Zeile hat 0', () => {
    const a = anteileAusAlterAbrechnung(CODE, haus());
    expect(a).not.toBeNull();
    expect(Object.fromEntries(a!.anteile.map((x) => [x.einheitId, x.anteil]))).toEqual({ [EG]: 0, [OG2]: 1_390, [DG]: 927 });
    expect(a!.herkunft).toBe('abrechnung');
    expect(a!.gemerkt).toBe(false);
    expect([a!.zeitraumVon, a!.zeitraumBis]).toEqual(['2024-08-01', '2025-07-31']);
    expect(a!.quelleBelegIds).toEqual(['b-dg', 'b-eg', 'b-og2']);
    expect(a!.nochNichtGeprueft).toBe(true);
  });

  // #941, Lasse am 2026-10-27: „Verteilt nach Garage“, auf den Blaettern der
  // Einheiten mit Garage je 123,76 Euro, auf den anderen 0. Die Einheiten mit
  // Betrag tragen den Anteil, auch wenn als Schluessel etwas anderes
  // gespeichert ist.
  it('„nach Garage“: die Einheiten mit Betrag auf ihrem Blatt tragen die Anteile', () => {
    const garage = (cent: number): Altzeile => ({
      kostenartCodes: [CODE], schluessel: 'einheiten', schluesselText: 'Verteilt nach Garage',
      betragEinheitCent: cent, gesamtCent: 24_752,
    });
    const a = anteileAusAlterAbrechnung(CODE, haus({
      blaetter: [blatt('b-og2', OG2, [garage(12_376)]), blatt('b-dg', DG, [garage(12_376)]), blatt('b-eg', EG, [garage(0)])],
    }));
    expect(Object.fromEntries(a!.anteile.map((x) => [x.einheitId, x.anteil]))).toEqual({ [EG]: 0, [OG2]: 12_376, [DG]: 12_376 });
  });

  it('eine Abrechnung ohne eindeutige Einheit: keine Anteile', () => {
    const g = haus();
    g.blaetter[2] = { ...g.blaetter[2], einheitId: null };
    expect(anteileAusAlterAbrechnung(CODE, g)).toBeNull();
  });

  it('fehlt die Abrechnung einer vermieteten Einheit: keine Anteile', () => {
    const g = haus();
    g.blaetter.pop();
    expect(anteileAusAlterAbrechnung(CODE, g)).toBeNull();
  });

  it('die Summenprobe: ergeben die Betraege nicht den Gesamtbetrag, keine Anteile', () => {
    const g = haus();
    g.blaetter[1] = blatt('b-dg', DG, [zeile(926)]);
    expect(anteileAusAlterAbrechnung(CODE, g)).toBeNull();
  });

  it('ein Betrag fehlt: keine Anteile', () => {
    const g = haus();
    g.blaetter[1] = blatt('b-dg', DG, [zeile(null)]);
    expect(anteileAusAlterAbrechnung(CODE, g)).toBeNull();
  });

  it('eine Zeile mit anderem Schluessel im Zeitraum: keine Anteile', () => {
    const g = haus();
    g.blaetter[1] = blatt('b-dg', DG, [zeile(927, { schluessel: 'wohnflaeche', schluesselText: 'Fläche' })]);
    expect(anteileAusAlterAbrechnung(CODE, g)).toBeNull();
  });

  it('der juengste Zeitraum, der alle Bedingungen erfuellt, auch wenn ein juengerer sie nicht erfuellt', () => {
    const g = haus();
    // Ein juengerer Zeitraum, in dem eine Abrechnung fehlt.
    const juenger = { zeitraumVon: '2025-08-01', zeitraumBis: '2026-07-31', jahr: 2026 };
    g.blaetter.push(blatt('n-og2', OG2, [zeile(1_500, { gesamtCent: 2_500 })], juenger));
    g.blaetter.push(blatt('n-dg', DG, [zeile(1_000, { gesamtCent: 2_500 })], juenger));
    const a = anteileAusAlterAbrechnung(CODE, g);
    expect(a!.zeitraumBis).toBe('2025-07-31');
    // Mit der dritten Abrechnung gilt der juengere.
    g.blaetter.push(blatt('n-eg', EG, [], juenger));
    expect(anteileAusAlterAbrechnung(CODE, g)!.zeitraumBis).toBe('2026-07-31');
  });

  it('eine alte Abrechnung, die auf eine Garage faellt, traegt keine Anteile', () => {
    const GARAGE = '00000000-0000-4000-8000-0000000000g1';
    const g = haus({ einheitenOhneGaragen: [EG, OG2, DG] });
    expect(anteileAusAlterAbrechnung(CODE, g)).not.toBeNull();
    g.blaetter.push(blatt('b-garage', GARAGE, [zeile(0)]));
    expect(anteileAusAlterAbrechnung(CODE, g)).toBeNull();
  });

  it('der Lader laesst die Garagen weg', () => {
    const g = vorlagengrundlagenAus({
      abrechnungen: [], positionen: [], zuordnungen: [], belege: [], praxis: [], kostenarten: [],
      einheiten: [
        { id: OG2, objekt_id: 'o', wird_vermietet: true, nutzungsart: 'wohnen' },
        { id: 'garage', objekt_id: 'o', wird_vermietet: true, nutzungsart: 'garage' },
      ],
    }, ['o']).get('o')!;
    expect(g.einheitenOhneGaragen).toEqual([OG2]);
  });

  it('ohne gesuchte Einheiten (Nachbau ohne sie): keine Anteile', () => {
    const g = haus({ blaetter: haus().blaetter.map((b) => { const ohne = { ...b }; delete ohne.einheitId; return ohne; }) });
    expect(anteileAusAlterAbrechnung(CODE, g)).toBeNull();
  });
});

describe('Gemerkte Anteile (ADR 0357, Punkt 4)', () => {
  const gemerkt = (anteile: Record<string, number>, ueber: Partial<GemerkterAnteil> = {}): GemerkterAnteil[] =>
    Object.entries(anteile).map(([einheitId, anteil]) => ({
      kostenartCode: CODE, einheitId, anteil, herkunft: 'hand', quelleBelegId: null, zeitraumVon: null, zeitraumBis: null, ...ueber,
    }));

  it('gehen der alten Abrechnung vor: eine Aenderung gilt, bis der Vermieter sie wieder aendert', () => {
    const a = anteilsvorlage(CODE, haus({ gemerkteAnteile: gemerkt({ [OG2]: 3, [DG]: 3, [EG]: 0 }) }));
    expect(a!.gemerkt).toBe(true);
    expect(a!.herkunft).toBe('hand');
    expect(a!.anteile.find((x) => x.einheitId === DG)!.anteil).toBe(3);
  });

  it('eine entfernte Einheit im Satz: nicht vorbelegt, dann die alte Abrechnung', () => {
    const g = haus({ gemerkteAnteile: [...gemerkt({ [OG2]: 3 }), ...gemerkt({ x: 2 }, { einheitId: null })] });
    expect(anteilsvorlage(CODE, g)!.gemerkt).toBe(false);
  });

  it('eine vermietete Einheit ohne gemerkten Eintrag: nicht still aus dem Gemerkten', () => {
    // 3 : 2 gemerkt, als das Objekt zwei vermietete Einheiten hatte; jetzt
    // ist eine dritte vermietet. Dann gilt die alte Abrechnung ...
    const g = haus({ gemerkteAnteile: gemerkt({ [OG2]: 3, [DG]: 2 }) });
    expect(anteilsvorlage(CODE, g)!.gemerkt).toBe(false);
    // ... und traegt die nicht, gibt es keine Vorbelegung.
    expect(anteilsvorlage(CODE, { ...g, blaetter: [] })).toBeNull();
    // Mit einem Eintrag fuer die dritte, auch 0, gilt das Gemerkte.
    expect(anteilsvorlage(CODE, haus({ gemerkteAnteile: gemerkt({ [OG2]: 3, [DG]: 2, [EG]: 0 }) }))!.gemerkt).toBe(true);
  });

  it('ohne gemerkte und ohne alte Abrechnung: keine', () => {
    expect(anteilsvorlage(CODE, { blaetter: [], praxis: [], vermieteteEinheiten: [EG, OG2, DG] })).toBeNull();
  });
});

describe('Die Vorlage des Schluessels mit Anteilen', () => {
  it('die alte Abrechnung sagt Direktzuordnung bei drei vermieteten Einheiten: vorbelegt, ohne Einheit, mit Anteilen', () => {
    const v = schluesselvorlage(CODE, haus(), 2026);
    expect(v.vorbelegung).toMatchObject({ schluessel: 'direktzuordnung', einheitId: null, herkunft: 'eigene_abrechnung' });
    expect(v.ohneVorbelegung).toBeNull();
    expect(v.anteile!.anteile.map((a) => a.anteil).sort((a, b) => a - b)).toEqual([0, 927, 1_390]);
  });

  it('ohne Anteile bleibt es wie bisher: keine Vorbelegung bei mehreren vermieteten Einheiten', () => {
    const g = haus();
    g.blaetter[1] = blatt('b-dg', DG, [zeile(926)]);
    const v = schluesselvorlage(CODE, g, 2026);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('direktzuordnung_ohne_einheit');
    expect(v.anteile).toBeNull();
  });

  it('in der Form des Vertrags', () => {
    const v = alsVertragsvorlage(schluesselvorlage(CODE, haus(), 2026));
    expect(v.vorbelegung!.einheit_id).toBeNull();
    expect(v.anteile).toMatchObject({ herkunft: 'abrechnung', gemerkt: false, zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31' });
    expect(v.anteile!.anteile).toContainEqual({ einheit_id: OG2, anteil: 1_390 });
  });

  it('die Herkunft des Schluessels: dieselben Anteile wie vorbelegt heissen „aus der alten Abrechnung“', () => {
    const v = schluesselvorlage(CODE, haus(), 2026);
    const gleich = [{ einheitId: OG2, anteil: 1_390 }, { einheitId: DG, anteil: 927 }];
    expect(herkunftDesSchluessels({ schluessel: 'direktzuordnung', einheitId: null, anteile: gleich }, v)).toBe('eigene_abrechnung');
    const anders = [{ einheitId: OG2, anteil: 3 }, { einheitId: DG, anteil: 2 }];
    expect(herkunftDesSchluessels({ schluessel: 'direktzuordnung', einheitId: null, anteile: anders }, v)).toBe('vermieter');
    expect(herkunftDesSchluessels({ schluessel: 'direktzuordnung', einheitId: OG2 }, v)).toBe('vermieter');
  });

  it('die Herkunft zum Merken', () => {
    const v = anteilsvorlage(CODE, haus());
    expect(herkunftDerAnteile([{ einheitId: OG2, anteil: 1_390 }, { einheitId: DG, anteil: 927 }, { einheitId: EG, anteil: 0 }], v))
      .toEqual({ herkunft: 'abrechnung', quelleBelegId: 'b-dg', zeitraumVon: '2024-08-01', zeitraumBis: '2025-07-31' });
    expect(herkunftDerAnteile([{ einheitId: OG2, anteil: 3 }, { einheitId: DG, anteil: 2 }], v).herkunft).toBe('hand');
    expect(herkunftDerAnteile([{ einheitId: OG2, anteil: 3 }], null).herkunft).toBe('hand');
  });

  it('gleiches Verhaeltnis ueber Kreuz, ohne Division', () => {
    expect(gleichesVerhaeltnis([{ einheitId: 'a', anteil: 3 }, { einheitId: 'b', anteil: 2 }], [{ einheitId: 'a', anteil: 6 }, { einheitId: 'b', anteil: 4 }])).toBe(true);
    expect(gleichesVerhaeltnis([{ einheitId: 'a', anteil: 3 }, { einheitId: 'b', anteil: 2 }], [{ einheitId: 'a', anteil: 1_390 }, { einheitId: 'b', anteil: 927 }])).toBe(false);
    expect(gleichesVerhaeltnis([{ einheitId: 'a', anteil: 1 }], [{ einheitId: 'a', anteil: 1 }, { einheitId: 'b', anteil: 0 }])).toBe(true);
  });
});

describe('Die Rohdaten zur Grundlage', () => {
  it('nimmt Zeitraum, Betraege, gefundene Einheit und Gemerktes mit', () => {
    const g = vorlagengrundlagenAus({
      abrechnungen: [{ id: 'k1', beleg_id: 'b1', objekt_id: 'o', zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31' }],
      positionen: [{ id: 'p1', eigene_abrechnung_id: 'k1', kostenart_id: 'ka', schluessel: 'direktzuordnung', schluessel_text: 'Direktzuord.', betrag_einheit_cent: 1_390, gesamt_cent: 2_317 }],
      zuordnungen: [],
      belege: [{ id: 'b1', vom_nutzer_geprueft: false }],
      praxis: [],
      einheiten: [{ id: OG2, objekt_id: 'o', wird_vermietet: true }],
      kostenarten: [{ id: 'ka', code: CODE }],
      einheitJeBeleg: new Map([['b1', OG2]]),
      gemerkt: [{ objekt_id: 'o', kostenart_id: 'ka', einheit_id: OG2, anteil: 3, herkunft: 'hand', quelle_beleg_id: null, zeitraum_von: null, zeitraum_bis: null }],
    }, ['o']).get('o')!;
    expect(g.blaetter[0]).toMatchObject({ einheitId: OG2, zeitraumVon: '2024-08-01', zeitraumBis: '2025-07-31' });
    expect(g.blaetter[0].zeilen[0]).toMatchObject({ betragEinheitCent: 1_390, gesamtCent: 2_317 });
    expect(g.gemerkteAnteile).toEqual([{ kostenartCode: CODE, einheitId: OG2, anteil: 3, herkunft: 'hand', quelleBelegId: null, zeitraumVon: null, zeitraumBis: null }]);
  });
});

describe('Bestaetigen einer Direktzuordnung mit Anteilen', () => {
  const eingang = (p: Record<string, unknown>): BestaetigungEingang => ({
    lieferant: 'Messdienst', rechnungsdatum: '2026-03-01', bruttobetrag_cent: 2_374,
    positionen: [{
      kostenart_code: CODE, betrag_cent: 2_374, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: 'direktzuordnung', ...p,
    }],
  } as BestaetigungEingang);
  const kennungen = (e: BestaetigungEingang) => maengelMitKennung(e).map((m) => m.kennung);

  it('Anteile statt einer Einheit sind gueltig', () => {
    expect(kennungen(eingang({ anteile_je_einheit: [{ einheit_id: EG, anteil: 0 }, { einheit_id: OG2, anteil: 3 }, { einheit_id: DG, anteil: 2 }] }))).toEqual([]);
  });

  it('eine Einheit wie bisher ist gueltig, ohne beides ist es ein Mangel', () => {
    expect(kennungen(eingang({ einheit_id: OG2 }))).toEqual([]);
    expect(kennungen(eingang({}))).toEqual(['angabe_fehlt']);
  });

  it('weist ab: beides, keine ganze Zahl, alle 0, doppelt, falsche Form, Anteile ohne Direktzuordnung', () => {
    expect(kennungen(eingang({ einheit_id: OG2, anteile_je_einheit: [{ einheit_id: OG2, anteil: 3 }] }))).toEqual(['einheit_oder_anteile']);
    expect(kennungen(eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 1.5 }] }))).toEqual(['anteil_keine_ganze_zahl']);
    expect(kennungen(eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: -1 }] }))).toEqual(['anteil_keine_ganze_zahl']);
    expect(kennungen(eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 0 }, { einheit_id: DG, anteil: 0 }] }))).toEqual(['anteile_alle_null']);
    expect(kennungen(eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 1 }, { einheit_id: OG2, anteil: 2 }] }))).toEqual(['anteil_einheit_doppelt']);
    expect(kennungen(eingang({ anteile_je_einheit: { [OG2]: 3 } }))).toEqual(['anteile_ungeformt']);
    expect(kennungen(eingang({ umlageschluessel: 'einheiten', anteile_je_einheit: [{ einheit_id: OG2, anteil: 3 }] })))
      .toEqual(['anteile_nur_bei_direktzuordnung']);
  });

  it('ein Anteil ueber 1.000.000 wird abgewiesen, 1.000.000 nicht', () => {
    expect(kennungen(eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 1_000_001 }, { einheit_id: DG, anteil: 1 }] })))
      .toEqual(['anteil_zu_gross']);
    expect(kennungen(eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 1_000_000 }, { einheit_id: DG, anteil: 1 }] })))
      .toEqual([]);
    expect(anteilsmaengel([{ einheit_id: OG2, anteil: 2_000_000 }], 1)[0].satz)
      .toBe('Position 1: ein Anteil je Einheit ist größer als 1.000.000.');
  });

  it('der Satz nennt die Position', () => {
    expect(anteilsmaengel([{ einheit_id: OG2, anteil: 0 }], 2)[0].satz)
      .toBe('Position 2: jeder Anteil je Einheit ist 0, also trägt keine Einheit die Kosten.');
  });

  it('gespeichert: genau eine Einheit ueber 0 ist die Einheit, sonst die Anteile mit den Nullen', () => {
    expect(direktzuordnungAus({ anteile_je_einheit: [{ einheit_id: EG, anteil: 0 }, { einheit_id: OG2, anteil: 5 }] }))
      .toEqual({ einheitId: OG2, anteile: [] });
    expect(direktzuordnungAus({ einheit_id: DG })).toEqual({ einheitId: DG, anteile: [] });
    expect(direktzuordnungAus({ anteile_je_einheit: [{ einheit_id: DG, anteil: 2 }, { einheit_id: EG, anteil: 0 }, { einheit_id: OG2, anteil: 3 }] }))
      .toEqual({ einheitId: null, anteile: [{ einheit_id: EG, anteil: 0 }, { einheit_id: OG2, anteil: 3 }, { einheit_id: DG, anteil: 2 }] });
  });

  it('beim Neuuebernehmen: gleiche Anteile sind dieselbe Zeile, andere nicht', () => {
    const alt = eingang({ einheit_id: null, anteile_je_einheit: [{ einheit_id: OG2, anteil: 3 }, { einheit_id: DG, anteil: 2 }] });
    const gleich = eingang({ anteile_je_einheit: [{ einheit_id: DG, anteil: 2 }, { einheit_id: OG2, anteil: 3 }, { einheit_id: EG, anteil: 0 }] });
    const anders = eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 1 }, { einheit_id: DG, anteil: 1 }] });
    expect(wasGeaendert(alt, gleich)).toBe('nichts');
    expect(wasGeaendert(alt, anders)).toBe('mehr');
    const stand = { eingang: alt, zeilen: [{ id: 'z1', schluessel_herkunft: 'vermieter' } as never] };
    expect(ordneZeilenZu(stand, gleich.positionen, () => 'neu')[0].id).toBe('z1');
    expect(ordneZeilenZu(stand, anders.positionen, () => 'neu')[0].id).toBe('neu');
    // Eine Einheit allein und dieselbe Einheit als einziger Anteil sind dieselbe Zeile.
    expect(wasGeaendert(eingang({ einheit_id: OG2 }), eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 1 }] }))).toBe('nichts');
  });

  it('der Entwurf nimmt die Anteile an und laesst sie ohne weg', () => {
    const mit = formeEntwurf({ ...eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: 3 }, { einheit_id: DG, anteil: null }] }), notiz: null });
    expect(mit.ok && mit.entwurf.positionen[0].anteile_je_einheit).toEqual([{ einheit_id: OG2, anteil: 3 }, { einheit_id: DG, anteil: null }]);
    const ohne = formeEntwurf({ ...eingang({ einheit_id: OG2 }), notiz: null });
    expect(ohne.ok && 'anteile_je_einheit' in ohne.entwurf.positionen[0]).toBe(false);
    const falsch = formeEntwurf({ ...eingang({ anteile_je_einheit: [{ einheit_id: OG2, anteil: -1 }] }), notiz: null });
    expect(falsch.ok).toBe(false);
  });

  it('der Rueckweg traegt die Anteile als Liste, ohne sie die leere', () => {
    const zeile = {
      id: 'p', beleg_id: 'b', kostenart_id: 'ka', betrag_cent: 2_374, leistungszeitraum_von: '2025-01-01',
      leistungszeitraum_bis: '2025-12-31', umlageschluessel: 'direktzuordnung', einheit_id: null, klaerung_antwort: null,
    };
    const je = formePositionen([zeile] as never, [{ id: 'ka', code: CODE }], [], [
      { kostenposition_id: 'p', einheit_id: OG2, anteil: 3 }, { kostenposition_id: 'p', einheit_id: DG, anteil: 2 },
    ]);
    expect(je.get('b')![0].anteile_je_einheit).toEqual([{ einheit_id: OG2, anteil: 3 }, { einheit_id: DG, anteil: 2 }]);
    expect(formePositionen([zeile] as never, [{ id: 'ka', code: CODE }], []).get('b')![0].anteile_je_einheit).toEqual([]);
  });
});

describe('Das Hindernis ohne Einheit und ohne Anteile', () => {
  it('nennt Rechnung und Kostenart, ohne Kennung', () => {
    expect(satzZu('direktzuordnung_ohne_einheit', { lieferant: 'Messdienst', kostenart: 'Wartung Rauchwarnmelder' }))
      .toBe('Messdienst: bei Wartung Rauchwarnmelder fehlt, welche Einheit die Kosten trägt.');
  });
});
