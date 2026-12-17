// Die eigene Abrechnung nach dem Lesen, ADR 0279 (Issues #656, #621, #622).
//
// Ohne Datenbank: die Regeln sind rein. Die Faelle gegen eine Datenbank
// stehen in tests/eigene-abrechnung.test.ts und laufen nur in der CI.
//
// Namen sind erfunden. Der Sollwert aus dem Testlauf vom 2026-10-04 steht mit
// seinen Zahlen hier, ohne Anschrift und ohne Mieter.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  abrechnungsjahr, abrechnungszusammenfassung, betragImSatz, gesamtkostenStimmig, waehleEinheit,
  waehleMietverhaeltnis, type Zusammenfassungsgrundlage,
} from '../lib/eigene-abrechnung-zusammenfassung.ts';
import { unklaresDerAbrechnung, unsicheresDerAbrechnung, type GeleseneAbrechnung } from '../lib/lesezustand.ts';
import {
  absenderhinweis, absenderPasst, abrechnungBerichtigt, abrechnungsmaengel, anschriftDerAbrechnung, dieselbeAbrechnung, eingabeOhneKarte,
  gespeicherteAus, grundlageDesSatzes, hausOhneKarte, hausWeichtAb, mitAntwortenAbrechnung, objektErkennungDerKarte,
  deute, ohneBlickAbrechnung,
  praxismaengel,
} from '../lib/server/eigene-abrechnung.ts';
import type { Erkennung, GespeicherteAbrechnung } from '../lib/vertrag.ts';
import { belegAusRumpf, berichtigbareArt } from '../lib/server/anschrift-berichtigen.ts';
import { antwortErlaubt, schluesselZu } from '../lib/beleg/hinweisantworten.ts';
import { pruefeEigeneAbrechnung, type GepruefteEigeneAbrechnung, type RohEigeneAbrechnung } from '../lib/beleg/pruefung.ts';
import { deuteKostenart, deuteSchluessel, kuerzel, sammelzeile } from '../lib/beleg/zuordnung.ts';
import { FELDTABELLEN } from '../lib/beleg/verankerung.ts';
import { SCHEMATA } from '../lib/beleg/schemata.ts';
import { fasseBlaetterZusammen, type Abrechnungsblatt } from '../lib/beleg/praxis.ts';
import { vorlagen } from '../lib/umlagepraxis.ts';
import { direktzuordnungAlsPraxis, schluesselAusDirektzuordnung, schluesselFuerPraxis, schluesselvorlage } from '../lib/schluesselvorlage.ts';
import { LESEFRIST_MINUTEN, teileNachFrist } from '../lib/server/ungelesen.ts';

const KLAR = { gesamtkosten: true, vorauszahlung: true, saldo: true };

function grundlage(ueber: Partial<Zusammenfassungsgrundlage> = {}): Zusammenfassungsgrundlage {
  return {
    zeitraumVon: '2024-01-01', zeitraumBis: '2024-12-31',
    haus: 'Musterweg 1', wohnung: 'DG rechts', mieter: 'Erika Beispiel',
    gesamtkostenCent: 440_344, vorauszahlungCent: 300_000, saldoCent: 140_344,
    klar: KLAR, ohneKarte: true,
    ...ueber,
  };
}

describe('Die Zusammenfassung (ADR 0279, Punkt 4)', () => {
  /* Der Sollwert von Lasse vom 2026-10-05, mit erfundenem Haus und Mieter. */
  it('nennt alle drei Zahlen der ersten Seite, wie gelesen', () => {
    const z = abrechnungszusammenfassung(grundlage());
    expect(z.satz).toBe(
      'Alle Angaben wurden zuverlässig gelesen. Die Betriebskostenabrechnung 2024 für Musterweg 1, DG rechts, '
        + 'Erika Beispiel, summierte sich auf 4.403,44 €. Nach 3.000 € Vorauszahlungen blieb eine Nachzahlung '
        + 'von 1.403,44 €.',
    );
    expect(z).toMatchObject({
      jahr: '2024', gesamtkosten_cent: 440_344, vorauszahlung_cent: 300_000, saldo_cent: 140_344, ohne_karte: true,
    });
  });

  it('sagt Guthaben statt Nachzahlung, und nichts offen bei null', () => {
    expect(abrechnungszusammenfassung(grundlage({ gesamtkostenCent: 250_000, saldoCent: -50_000 })).satz)
      .toContain('Nach 3.000 € Vorauszahlungen blieb ein Guthaben von 500 €.');
    expect(abrechnungszusammenfassung(grundlage({ gesamtkostenCent: 300_000, saldoCent: 0 })).satz)
      .toContain('Nach 3.000 € Vorauszahlungen blieb nichts offen.');
  });

  it('beginnt ohne Zusicherung, wenn die Abrechnung nicht ohne Karte uebernommen ist', () => {
    const z = abrechnungszusammenfassung(grundlage({ ohneKarte: false }));
    expect(z.satz.startsWith('Die Betriebskostenabrechnung 2024')).toBe(true);
    expect(z.ohne_karte).toBe(false);
  });

  it('laesst einen nicht klar gelesenen Betrag weg, statt ihn zu nennen', () => {
    const z = abrechnungszusammenfassung(grundlage({ klar: { ...KLAR, gesamtkosten: false } }));
    expect(z.gesamtkosten_cent).toBeNull();
    expect(z.satz).toContain('für Musterweg 1, DG rechts, Erika Beispiel liegt vor.');
    expect(z.satz).toContain('Nach 3.000 € Vorauszahlungen blieb eine Nachzahlung von 1.403,44 €.');

    const ohneSaldo = abrechnungszusammenfassung(grundlage({ klar: { ...KLAR, saldo: false } }));
    expect(ohneSaldo.saldo_cent).toBeNull();
    expect(ohneSaldo.satz).toContain('Vorausgezahlt wurden 3.000 €.');
  });

  /* Der haeufigste Fehlgriff: die Gesamtkosten des Hauses statt der Wohnung. */
  it('nennt Gesamtkosten nicht, die nicht zu Vorauszahlung und Ergebnis passen', () => {
    const z = abrechnungszusammenfassung(grundlage({ gesamtkostenCent: 1_200_000 }));
    expect(z.gesamtkosten_cent).toBeNull();
    expect(z.satz).not.toContain('12.000');
    expect(gesamtkostenStimmig(440_344, 300_000, 140_344)).toBe(true);
    expect(gesamtkostenStimmig(440_344, null, 140_344)).toBe(true);
    expect(gesamtkostenStimmig(440_344, 300_000, 140_000)).toBe(false);
  });

  it('kommt ohne Haus, Wohnung und Mieter aus', () => {
    const z = abrechnungszusammenfassung(grundlage({ haus: null, wohnung: null, mieter: null }));
    expect(z.satz).toContain('Die Betriebskostenabrechnung 2024 summierte sich auf 4.403,44 €.');
  });

  it('schreibt Betraege ohne Vorzeichen, ganze Euro ohne Nachkommastellen', () => {
    expect(betragImSatz(300_000)).toBe('3.000 €');
    expect(betragImSatz(140_344)).toBe('1.403,44 €');
    expect(betragImSatz(-5_010)).toBe('50,10 €');
  });

  it('nennt ein Wirtschaftsjahr mit beiden Jahren', () => {
    expect(abrechnungsjahr('2024-01-01', '2024-12-31')).toBe('2024');
    expect(abrechnungsjahr('2023-07-01', '2024-06-30')).toBe('2023/2024');
    expect(abrechnungsjahr(null, null)).toBeNull();
  });
});

describe('Wohnung und Mieter aus dem Bestand', () => {
  const einheiten = [
    { id: 'eg', bezeichnung: 'EG links', wird_vermietet: true },
    { id: 'dg', bezeichnung: 'DG rechts', wird_vermietet: true },
  ];

  it('nimmt die gewaehlte, sonst die gleich benannte oder nach der Lage passende', () => {
    expect(waehleEinheit(einheiten, 'eg', 'DG rechts')?.id).toBe('eg');
    expect(waehleEinheit(einheiten, null, 'DG  Rechts')?.id).toBe('dg');
    // Ueber die Lage (ADR 0213, Punkt 2): "Dachgeschoss rechts" ist "DG rechts".
    expect(waehleEinheit(einheiten, null, 'Dachgeschoss rechts')?.id).toBe('dg');
  });

  /* Durchsicht 1 zu E2: traegt das Blatt eine Bezeichnung, die auf keine
     Wohnung passt, wird keine gewaehlt. Vorher fiel es auf die einzige
     vermietete zurueck, und Satz, Mieter und Direktzuordnung nannten eine
     fremde Wohnung (ADR 0279, Punkt 4). */
  it('waehlt keine, wenn die gelesene Bezeichnung auf keine Wohnung passt, auch bei einer vermieteten', () => {
    const e = (id: string, bezeichnung: string, vermietet = true) => ({ id, bezeichnung, wird_vermietet: vermietet });
    expect(waehleEinheit([e('w1', 'Whg. 1'), e('w2', 'Whg. 2', false)], null, 'Wohnung 2')?.id).toBe('w2');
    expect(waehleEinheit([e('l', 'EG links'), e('r', 'Erdgeschoss rechts', false)], null, 'EG rechts')?.id).toBe('r');
    expect(waehleEinheit([e('a', 'OG links'), e('b', 'OG rechts', false)], null, 'OG')).toBeNull();
    // Das Blatt einer Wohnung, die im Bestand (noch) fehlt.
    expect(waehleEinheit([e('dg', 'DG rechts'), e('keller', 'Keller', false)], null, 'EG links')).toBeNull();
    expect(waehleEinheit([e('dg', 'DG rechts')], null, 'EG links')).toBeNull();
  });

  /* Der echte Fall aus dem Testlauf, ohne Anschrift: "0. Dachgeschoss,
     rechts" auf dem Blatt, "DG Geschoss-rechts" mit Etage "Dachgeschoss" im
     Bestand. Eine Null zaehlt kein Geschoss, "Geschoss" hinter DG sagt nichts. */
  it('trifft die Wohnung des echten Falls ueber die Lage', () => {
    const dg = { id: 'dg', bezeichnung: 'DG Geschoss-rechts', wird_vermietet: true, etage: 'Dachgeschoss' };
    expect(waehleEinheit([dg], null, '0. Dachgeschoss, rechts')?.id).toBe('dg');
    expect(waehleEinheit([dg, { id: 'eg', bezeichnung: 'EG links', wird_vermietet: true, etage: null }], null, '0. Dachgeschoss, rechts')?.id)
      .toBe('dg');
    // "EG rechts" trifft "EG links" nie, auch als einzige Einheit nicht.
    expect(waehleEinheit([{ id: 'l', bezeichnung: 'EG links', wird_vermietet: true }], null, 'EG rechts')).toBeNull();
  });

  /* Lasse, 2026-10-05: die einzige Einheit des Hauses nur, wenn die gelesene
     Lage ihr nicht widerspricht. */
  it('nimmt die einzige Einheit des Hauses, wenn die Lage nicht widerspricht', () => {
    const eine = (bezeichnung: string) => [{ id: 'w', bezeichnung, wird_vermietet: true }];
    expect(waehleEinheit(eine('DG'), null, 'DG rechts')?.id).toBe('w');
    expect(waehleEinheit(eine('1. OG'), null, 'DG rechts')).toBeNull();
    expect(waehleEinheit(eine('Whg. 1'), null, 'Wohnung 2')).toBeNull();
    // Nicht lesbar: kein Vergleich, keine Wahl.
    expect(waehleEinheit(eine('Hauptwohnung'), null, 'Laden')).toBeNull();
  });

  it('nimmt die einzige vermietete nur, wenn das Blatt keine Bezeichnung traegt', () => {
    const nurEine = [einheiten[1], { id: 'keller', bezeichnung: 'Keller', wird_vermietet: false }];
    expect(waehleEinheit(nurEine, null, null)?.id).toBe('dg');
    expect(waehleEinheit(nurEine, null, '  ')?.id).toBe('dg');
    expect(waehleEinheit(einheiten, null, null)).toBeNull();
  });

  it('nennt den Mieter nur, wenn genau ein Mietverhaeltnis in den Zeitraum faellt', () => {
    const alt = { id: 'a', beginn: '2020-01-01', ende: '2024-03-31', mieter: null };
    const neu = { id: 'n', beginn: '2024-04-01', ende: null, mieter: null };
    expect(waehleMietverhaeltnis([neu], '2024-01-01', '2024-12-31')?.id).toBe('n');
    expect(waehleMietverhaeltnis([alt, neu], '2024-01-01', '2024-12-31')).toBeNull();
    expect(waehleMietverhaeltnis([alt, neu], '2024-04-01', '2024-12-31')?.id).toBe('n');
    expect(waehleMietverhaeltnis([alt], '2025-01-01', '2025-12-31')).toBeNull();
  });
});

// --- Sicher gelesen, ADR 0279 Punkt 2 -----------------------------------------

const sicher = { sicherheit: 0.98, verankert: true };

function gelesen(ueber: Partial<GeleseneAbrechnung> = {}): GeleseneAbrechnung {
  return {
    objekt_id: 'haus-1',
    objekt_strasse: 'Musterweg', objekt_hausnummer: '1', objekt_plz: '10115', objekt_ort: 'Berlin',
    zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
    positionen: [
      {
        kostenart_text: 'Grundsteuer', kostenart_code: 'grundsteuer', kostenart_mehrdeutig: [],
        schluessel: null, schluessel_mehrdeutig: [], gesamt_cent: 23_078, betrag_einheit_cent: 23_078,
      },
      {
        kostenart_text: 'Müllbeseitigung', kostenart_code: 'muellbeseitigung', kostenart_mehrdeutig: [],
        schluessel: 'wohnflaeche', schluessel_mehrdeutig: [], gesamt_cent: 50_000, betrag_einheit_cent: 11_091,
      },
    ],
    sicherheiten: {
      objekt_strasse: sicher, objekt_hausnummer: sicher, objekt_plz: sicher, objekt_ort: sicher,
      abrechnungszeitraum: sicher,
      // Die Tabelle steht in einem Block mit einem unsicheren Wort, wie im
      // Testlauf (0,62).
      'kostenart.1': { sicherheit: 0.62, verankert: true },
      'kostenart.2': { sicherheit: 0.62, verankert: true },
    },
    fundstellen: {},
    ...ueber,
  };
}

describe('Sicher gelesen (ADR 0279, Punkt 2)', () => {
  /* Am Testlauf vom 2026-10-04 hielt "durchweg klar" aus Gruenden in den
     Zeilen an. Die Karte fragt dort nichts, was die Umlage nicht wieder fragt. */
  it('haelt an Zeilen nicht mehr an, an denen "durchweg klar" anhielt', () => {
    expect(unklaresDerAbrechnung(gelesen())).toEqual([
      'kostenart.1.schluessel', 'kostenart.1.betrag', 'kostenart.2.betrag',
    ]);
    expect(unsicheresDerAbrechnung(gelesen())).toEqual([]);
  });

  it('haelt am Kopf weiter an: Haus, Anschrift, Zeitraum, keine Kostenart', () => {
    expect(unsicheresDerAbrechnung(gelesen({ objekt_id: null }))).toEqual(['objekt']);
    expect(unsicheresDerAbrechnung(gelesen({
      sicherheiten: { ...gelesen().sicherheiten, objekt_plz: { sicherheit: 0.5, verankert: true } },
    }))).toEqual(['objekt_plz']);
    expect(unsicheresDerAbrechnung(gelesen({ zeitraum_bis: null }))).toEqual(['abrechnungszeitraum']);
    expect(unsicheresDerAbrechnung(gelesen({ positionen: [] }))).toEqual(['positionen']);
  });

  /* Die Grenze selbst (ADR 0279, Punkt 2) steht seit Issue #729 an einer
     Stelle fuer Abrechnung und Vertrag, `hausOhnePruefseite` in
     lib/anschrift.ts, und ist in tests/anschrift.test.ts geprueft. Hier nur,
     was die Abrechnung ihr gibt: die gelesenen Felder, wie beim Vertrag. */
  it('gibt die gelesene Anschrift als Felder weiter, und keine, wenn nichts gelesen ist', () => {
    expect(anschriftDerAbrechnung({ objektStrasse: 'Musterweg', objektHausnummer: '1', objektPlz: '10115', objektOrt: 'Berlin' }))
      .toEqual({ strasse: 'Musterweg', hausnummer: '1', plz: '10115', ort: 'Berlin' });
    expect(anschriftDerAbrechnung({ objektStrasse: null, objektHausnummer: ' ', objektPlz: null, objektOrt: '' })).toBeNull();
  });
});

/** Eine gepruefte Lesung, wie sie in `beleg_extraktion.vorschlag` steht. */
function geprueft(ueber: Partial<RohEigeneAbrechnung> = {}): GepruefteEigeneAbrechnung {
  return pruefeEigeneAbrechnung({
    dokumentart: 'eigene_abrechnung', anmerkung: null, absender: 'Beispiel Verwaltung GmbH',
    objekt_strasse: 'Musterweg', objekt_hausnummer: '1', objekt_plz: '10115', objekt_ort: 'Berlin',
    einheit_bezeichnung: 'DG rechts',
    abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
    erstellt_am: '2025-11-18', gesamtflaeche: null, gesamt_personen: null, einheiten_gesamt: '1',
    bezugsgroesse_einheit: null,
    gesamtkosten: '4.403,44 €', vorauszahlung: '3.000,00 €', saldo: '1.403,44 €',
    kostenarten: [
      { kostenart_text: 'Grundsteuer', gesamtbetrag: '230,78', schluessel_text: 'Direktzuord.', grundanteil_prozent: null,
        bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '230,78', fundstelle: null },
      { kostenart_text: 'Frisch- und Abwasser', gesamtbetrag: '4.172,66', schluessel_text: 'Fläche', grundanteil_prozent: null,
        bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '4.172,66', fundstelle: null },
    ],
    ...ueber,
  });
}

describe('Die Uebernahme ohne Karte aus der Lesung', () => {
  it('liest die Gesamtkosten, ohne sie zu addieren', () => {
    expect(geprueft().gesamtkostenCent).toBe(440_344);
    expect(geprueft({ gesamtkosten: null }).gesamtkostenCent).toBeNull();
    // Aeltere Lesungen kennen das Feld nicht; es zaehlt dann als nicht gelesen.
    expect(geprueft({ gesamtkosten: undefined }).gesamtkostenCent).toBeNull();
  });

  it('deutet "Direktzuord.", kreuzt eine Sammelzeile vor und nimmt die gelesenen Werte', () => {
    expect(deuteKostenart('Frisch- und Abwasser').code).toBeNull();
    expect(sammelzeile('Frisch- und Abwasser')).toEqual(['entwaesserung', 'wasserversorgung']);
    // Die Wortliste kennt "Direktzuord." weiter nicht (ADR 0254); gedeutet
    // wird es seit #784 nach der Regel der Umlage (ADR 0280, Punkt 6).
    expect(deuteSchluessel('Direktzuord.').schluessel).toBeNull();
    const e = eingabeOhneKarte(geprueft(), 'haus-1');
    expect(e).toMatchObject({
      angesehen: false, objekt_id: 'haus-1', einheit_id: null,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
      vorauszahlung_cent: 300_000, saldo_cent: 140_344, versandt_am: '2025-11-18',
    });
    expect(e.positionen.map((p) => [p.kostenart_text, p.kostenart_codes, p.schluessel])).toEqual([
      // Bis zum 2026-10-07 null: die Zeile ging leer hinein und sollte in der
      // Umlage beantwortet werden, die es seit ADR 0293 nicht mehr gibt (#784).
      ['Grundsteuer', ['grundsteuer'], 'direktzuordnung'],
      // ADR 0286: die erkannten Kostenarten der Sammelzeile vorangekreuzt.
      ['Frisch- und Abwasser', ['entwaesserung', 'wasserversorgung'], 'wohnflaeche'],
    ]);
    expect(abrechnungsmaengel(e)).toEqual([]);
  });

  /* Die Anfrage, die der Server nach dem Lesen selbst baut, muss die
     Pruefung ohne Blick bestehen -- dieselbe Regel an beiden Enden. */
  it('besteht die eigene Pruefung ohne Blick', () => {
    const g = geprueft();
    const e = eingabeOhneKarte(g, 'haus-1');
    // Dieselbe Deutung wie der Server, nicht nachgebaut: seit #784 deutet
    // sie auch "Direktzuord.".
    const positionen = g.kostenarten.map(deute);
    expect(ohneBlickAbrechnung(gelesen({ positionen }), e)).toEqual([]);
  });

  it('nennt eine andere Wahl als die gelesene als Abweichung: ohne Blick waehlt niemand', () => {
    const g = geprueft();
    const e = eingabeOhneKarte(g, 'haus-1');
    // Dieselbe Deutung wie der Server, nicht nachgebaut: seit #784 deutet
    // sie auch "Direktzuord.".
    const positionen = g.kostenarten.map(deute);
    const gewaehlt = {
      ...e,
      positionen: e.positionen.map((p, i) => (i === 0
        ? { ...p, schluessel: 'wohnflaeche' as const }
        : { ...p, kostenart_codes: ['wasserversorgung'] })),
    };
    expect(ohneBlickAbrechnung(gelesen({ positionen }), gewaehlt))
      .toEqual(['kostenart.1.schluessel', 'kostenart.2.kostenart']);
    expect(ohneBlickAbrechnung(gelesen({ positionen }), { ...e, objekt_id: 'haus-2' })).toEqual(['objekt']);
  });

  it('fragt die Gesamtkosten im Fragebogen ab, mit Fundstelle und Verankerung', () => {
    const schema = SCHEMATA.eigene_abrechnung.schema as { required: string[]; properties: Record<string, unknown> };
    expect(schema.required).toEqual(expect.arrayContaining(['gesamtkosten', 'gesamtkosten_fundstelle']));
    expect(Object.keys(schema.properties)).toEqual(expect.arrayContaining(['gesamtkosten', 'gesamtkosten_fundstelle']));
    expect(FELDTABELLEN.eigene_abrechnung.kopf.map((f) => f.schluessel)).toContain('gesamtkosten');
  });
});

// --- Gespeichert, Issue #621 ----------------------------------------------------

describe('Nach dem Uebernehmen gilt das Gespeicherte (Issue #621)', () => {
  it('zeigt Kopf und Zeilen wie gespeichert, in der Reihenfolge des Blattes', () => {
    const g = gespeicherteAus(
      {
        id: 'ea-1', objekt_id: 'haus-1', einheit_id: null, zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
        nutzung_von: null, nutzung_bis: null, versandt_am: '2025-11-18', gesamtflaeche_m2: '435.00',
        personen_gesamt_hundertstel: null, einheiten_gesamt: 1, bezugsgroesse_einheit_m2: '80.50',
        vorauszahlung_cent: 300_000, saldo_cent: '140344',
      },
      [
        { id: 'p-2', kostenart_text: 'Müllbeseitigung', kostenart_id: 'k-muell', schluessel_text: 'Fläche', schluessel: 'wohnflaeche',
          grundanteil_hundertstel: null, gesamt_cent: 50_000, betrag_einheit_cent: 11_091, bezugsgroesse_text: null, bezugsgroesse_gesamt_text: null },
        { id: 'p-1', kostenart_text: 'Grundsteuer', kostenart_id: null, schluessel_text: 'Direktzuord.', schluessel: null,
          grundanteil_hundertstel: null, gesamt_cent: 23_078, betrag_einheit_cent: 23_078, bezugsgroesse_text: null, bezugsgroesse_gesamt_text: null },
      ],
      [{ eigene_abrechnung_position_id: 'p-1', kostenart_id: 'k-grund' }],
      new Map([['k-muell', 'muellbeseitigung'], ['k-grund', 'grundsteuer']]),
      ['Grundsteuer', 'Müllbeseitigung'],
    );
    // 80,5 m2, wie berichtigt, und nicht die gelesenen 76.
    expect(g.bezugsgroesse_einheit_hundertstel).toBe(8_050);
    expect(g.gesamtflaeche_hundertstel).toBe(43_500);
    expect(g.saldo_cent).toBe(140_344);
    expect(g.positionen.map((p) => [p.kostenart_text, p.kostenart_codes])).toEqual([
      ['Grundsteuer', ['grundsteuer']],
      ['Müllbeseitigung', ['muellbeseitigung']],
    ]);
  });
});

// --- Der Absender, Issue #622 ---------------------------------------------------

describe('Die Antwort zum abweichenden Absender (Issue #622)', () => {
  it('ist ein beantwortbarer Hinweis mit dem Absender als Bezug', () => {
    const b = absenderhinweis('Beispiel Verwaltung GmbH');
    expect(b).toMatchObject({ art: 'abrechnung_anderer_absender', bezug: 'beispiel verwaltung gmbh', herkunft: 'nur_auffaellig' });
    expect(schluesselZu(b)).toBe('abrechnung_anderer_absender|beispiel verwaltung gmbh');
    // Seit ADR 0389 die fuenf Rollen der Liste bekannter Namen, wie beim
    // Vertrag (Durchsicht von C1, Befund 5); `schreibt_fuer_mich` ist keine mehr.
    expect(antwortErlaubt('abrechnung_anderer_absender', 'hausverwaltung')).toBe(true);
    expect(antwortErlaubt('abrechnung_anderer_absender', 'schreibt_fuer_mich')).toBe(false);
    expect(antwortErlaubt('abrechnung_anderer_absender', 'frueherer_eigentuemer')).toBe(true);
    expect(antwortErlaubt('abrechnung_anderer_absender', 'monatlich')).toBe(false);
  });

  it('traegt eine Antwort am Dokument aus der Zeit vor ADR 0389, und ein anderer Absender fragt neu', () => {
    const antworten = {
      'abrechnung_anderer_absender|beispiel verwaltung gmbh': { antwort: 'schreibt_fuer_mich', am: '2026-10-05T10:00:00Z' },
    };
    const [beantwortet] = mitAntwortenAbrechnung([absenderhinweis('Beispiel Verwaltung GmbH')], antworten);
    expect(beantwortet).toMatchObject({
      schluessel: 'abrechnung_anderer_absender|beispiel verwaltung gmbh',
      antwort: { antwort: 'schreibt_fuer_mich' }, antworten: ['bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd'],
    });
    const [neu] = mitAntwortenAbrechnung([absenderhinweis('Andere Verwaltung GmbH')], antworten);
    expect(neu.antwort).toBeNull();
  });
});

// --- Der Absender wie der Vermieter im Vertrag, ADR 0312 (#730) -------------------

/* Das Muster aus den Laeufen vom 2026-10-05 und 2026-10-06, mit erfundenen
   Namen: im Profil ein Buchstabe mehr im Vornamen, auf den Dokumenten ein
   Gesellschafter weniger, ein Verwalter im Briefkopf, eine andere Rechtsform. */
describe('Der Absender wird wie der Vermieter im Vertrag erkannt (ADR 0312)', () => {
  const profil = { anzeigename: 'Johann und Petra Beispiel GbR', gesellschaft_name: 'Johann und Petra Beispiel GbR', vorname: 'Petra', nachname: 'Beispiel' };

  it('fragt nicht bei einer anderen Schreibweise derselben Gesellschaft', () => {
    for (const absender of [
      'Johan und Petra Beispiel GbR',
      'Johan Beispiel GbR',
      'Johan und Petra Beispiel GbR. Hausverwaltung Muster GmbH',
      'Johan u. Petra Beispiel Grundstücks eGbR',
    ]) expect(absenderPasst(absender, profil), absender).toBe(true);
  });

  it('fragt bei einem fremden Absender', () => {
    expect(absenderPasst('Erich Vormann', profil)).toBe(false);
    expect(absenderPasst('Stadtwerke Musterstadt GmbH', profil)).toBe(false);
  });

  it('sagt nichts ohne Absender oder ohne Namen im Profil', () => {
    expect(absenderPasst(null, profil)).toBeNull();
    expect(absenderPasst('Johan Beispiel GbR', null)).toBeNull();
  });

  it('nennt im Hinweis beide Namen', () => {
    expect(absenderhinweis('Erich Vormann', 'Johann und Petra Beispiel GbR').text)
      .toBe('Die Abrechnung nennt als Absender "Erich Vormann", Ihr Profil "Johann und Petra Beispiel GbR".');
  });

  it('nimmt "das bin ich, nur anders geschrieben" als Antwort an', () => {
    expect(antwortErlaubt('abrechnung_anderer_absender', 'bin_ich')).toBe(true);
  });

  it('der Abrechnungsvorschlag vergleicht ueber absenderPasst, nicht mehr per Teilstring', () => {
    const quelle = readFileSync(new URL('../lib/server/eigene-abrechnung.ts', import.meta.url), 'utf8');
    expect(quelle).toContain('const absenderWieProfil = absenderPasst(geprueft.absender, profilnamen);');
    expect(quelle).not.toMatch(/vergleichsform\(geprueft\.absender\)\.includes/);
  });
});

// --- Anschluss: die Route ruft den Weg -------------------------------------------

describe('Der Weg ist angeschlossen', () => {
  /* Gruene Tests beweisen keinen Anschluss: die Route muss nachDemLesen
     wirklich rufen und das Ergebnis in ihre Antwort legen. */
  it('die Lese-Route ruft nachDemLesen und antwortet mit eigene_abrechnung', () => {
    const route = readFileSync(new URL('../app/api/belege/[id]/auslesen/route.ts', import.meta.url), 'utf8');
    expect(route).toMatch(/await liesAufAnstoss\(angemeldet, id, nachDerAntwort\)/);
    expect(route).toMatch(/eigene_abrechnung: eigene\.stand, eigene_abrechnungen: eigene\.alle/);
    // Seit ADR 0362 uebernimmt auch ein Blatt ohne Station nicht mehr beim
    // Anstoss, sondern im Schluss seines Stapels, wenn er zusammengefuegt ist.
    const lesen = readFileSync(new URL('../lib/server/lesen.ts', import.meta.url), 'utf8');
    const anstoss = lesen.slice(lesen.indexOf('export async function liesAufAnstoss('), lesen.indexOf('async function liesEinmal('));
    expect(anstoss).not.toMatch(/nachDemLesenVermerkt/);
    expect(anstoss).toMatch(/await stoesseStationAn\(angemeldet, stufe, nacharbeit\)/);
  });

  it('ohne Station: erst zusammenfuegen, nachlesen, dann die Abrechnungen und die Rechnungen (ADR 0362)', () => {
    const lesen = readFileSync(new URL('../lib/server/lesen.ts', import.meta.url), 'utf8');
    const schluss = lesen.slice(lesen.indexOf('async function schlussOhneStation('));
    const offen = schluss.indexOf('await ungeleseneBlaetter(angemeldet, null)');
    const zusammen = schluss.indexOf('await fuegeZusammenNachDemLesen(');
    const nachlesen = schluss.indexOf('await leseNachDemZusammenfuegen(');
    const abrechnungen = schluss.indexOf('await nachDemLesenVermerkt(');
    const rechnungen = schluss.indexOf('await rechnungenNachDemLesen(');
    expect(offen).toBeGreaterThan(-1);
    expect(zusammen).toBeGreaterThan(offen);
    expect(nachlesen).toBeGreaterThan(zusammen);
    expect(abrechnungen).toBeGreaterThan(nachlesen);
    expect(rechnungen).toBeGreaterThan(abrechnungen);
  });

  /* Mit dem Zusammenfuegen (ADR 0278): erst zusammenfuegen, dann uebernehmen,
     und in einer Station erst, wenn sie fertig zusammengefuegt und
     nachgelesen ist. Seit ADR 0311 im Schluss der Arbeit einer Station. */
  it('fuegt erst zusammen und uebernimmt dann, und nur aus einer fertigen Station', () => {
    const lesen = readFileSync(new URL('../lib/server/lesen.ts', import.meta.url), 'utf8');
    const schluss = lesen.slice(lesen.indexOf('async function schluss('));
    const zusammen = schluss.indexOf('await fuegeZusammenNachDemLesen(');
    const nachlesen = schluss.indexOf('await leseNachDemZusammenfuegen(');
    const uebernahme = schluss.indexOf('await nachDemLesenVermerkt(');
    expect(zusammen).toBeGreaterThan(-1);
    expect(nachlesen).toBeGreaterThan(zusammen);
    expect(uebernahme).toBeGreaterThan(nachlesen);
    const server = readFileSync(new URL('../lib/server/eigene-abrechnung.ts', import.meta.url), 'utf8');
    const nach = server.slice(server.indexOf('export async function nachDemLesen('));
    // Seit ADR 0297 steht die Pruefung der Station in lib/server/station.ts,
    // weil auch die Rueckfragen zum Mietvertrag sie brauchen.
    expect(nach).toMatch(/await stationsstand\(angemeldet, stufe, belegId\)/);
    const station = readFileSync(new URL('../lib/server/station.ts', import.meta.url), 'utf8');
    expect(station).toMatch(/istVorauswahl\(stufe\)[\s\S]*await ladeLesestand\(angemeldet\)[\s\S]*!station\.fertig/);
    expect(server).toMatch(/'station_nicht_fertig'/);
  });

  /* Durchsicht 1 zu E2, Punkt 8: ein Fehler nach dem Lesen kippt das Lesen
     nicht, und die Bestaetigung der Art liest wie jedes Lesen weiter. */
  it('faengt Fehler nach dem Lesen ab und haengt auch die Bestaetigung der Art an', () => {
    const server = readFileSync(new URL('../lib/server/eigene-abrechnung.ts', import.meta.url), 'utf8');
    const vermerkt = server.slice(server.indexOf('export async function nachDemLesenVermerkt'));
    expect(vermerkt).toMatch(/try \{[\s\S]*await nachDemLesen\(angemeldet, belegId\)[\s\S]*\} catch/);
    expect(vermerkt).toMatch(/'beleg\.uebernommen'/);
    const art = readFileSync(new URL('../lib/server/bestaetigte-art.ts', import.meta.url), 'utf8');
    expect(art).toMatch(/await nachDemLesenVermerkt\(angemeldet, id\)/);
    expect(art).toMatch(/eigene_abrechnung: danach\.stand/);
  });
});

// --- Sammelzeile (ADR 0286) und Kuerzel (ADR 0280, Punkt 7) ----------------------

describe('Sammelzeile und Schluesselkuerzel', () => {
  it('kreuzt die erkannten Kostenarten einer Sammelzeile vor, ein mehrdeutiges Wort nicht', () => {
    expect(sammelzeile('Kosten Heizung / Warmwassererzeugung / Kaltwasser')).toEqual(['heizung', 'wasserversorgung']);
    expect(sammelzeile('Straßenreinigung und Müllabfuhr')).toEqual(['muellbeseitigung', 'strassenreinigung']);
    expect(sammelzeile('Frisch- und Abwasser')).toEqual(['entwaesserung', 'wasserversorgung']);
    // Ein Wort, das eines von mehreren meint: offen.
    expect(sammelzeile('Heiz- und Warmwasserkosten')).toEqual([]);
    expect(sammelzeile('Betriebsstrom')).toEqual([]);
    // Eine Kostenart allein: kein Fall fuer die Sammelzeile.
    expect(sammelzeile('Grundsteuer')).toEqual([]);
  });

  it('zaehlt eine vorangekreuzte Sammelzeile als zugeordnet, ein mehrdeutiges Wort nicht', () => {
    const zeile = {
      kostenart_text: 'Heizung/Wasser', kostenart_code: null, kostenart_mehrdeutig: ['heizung', 'wasserversorgung'],
      schluessel: 'verbrauch' as const, schluessel_mehrdeutig: [], gesamt_cent: 1, betrag_einheit_cent: 1,
    };
    const v = gelesen({ positionen: [{ ...zeile, kostenart_codes: ['heizung', 'wasserversorgung'] }], sicherheiten: { ...gelesen().sicherheiten, 'kostenart.1': sicher } });
    expect(unklaresDerAbrechnung(v)).toEqual([]);
    expect(unklaresDerAbrechnung({ ...v, positionen: [{ ...zeile, kostenart_codes: [] }] })).toEqual(['kostenart.1.kostenart']);
  });

  it('deutet ein Kuerzel mit Punkt nur bei fuenf Buchstaben und genau einem Schluessel', () => {
    expect(deuteSchluessel('Miteigent.').schluessel).toBe('miteigentumsanteile');
    expect(kuerzel('Miteigent.')).toBe('miteigentumsanteile');
    expect(kuerzel('Wohnfl.')).toBe('wohnflaeche');
    expect(kuerzel('Miteigent')).toBeNull();
    expect(kuerzel('Einh.')).toBeNull();
    expect(kuerzel('Direktzuord.')).toBeNull();
  });
});

describe('Die Zahlen des Satzes muessen klar sein (Fassung A)', () => {
  it('haelt an einem gelesenen, aber nicht klaren Betrag an, nicht an einem fehlenden', () => {
    const v = gelesen({ betraege: { gesamtkosten: 440_344, vorauszahlung: 300_000, saldo: null }, sicherheiten: {
      ...gelesen().sicherheiten, gesamtkosten: sicher, vorauszahlung: { sicherheit: 0.5, verankert: true },
    } });
    expect(unsicheresDerAbrechnung(v)).toEqual(['vorauszahlung']);
  });

  /* ADR 0400: die Vorauszahlung als Summe getrennt genannter Teile hat keine
     eigene Stelle; sie ist klar, wenn jeder Teil klar ist. */
  it('misst eine gebildete Vorauszahlung an ihren Teilen', () => {
    const teile = (zweiter: { sicherheit: number | null; verankert: boolean }) => gelesen({
      betraege: { gesamtkosten: null, vorauszahlung: 60_000, saldo: null },
      vorauszahlung_teile: [1, 2],
      sicherheiten: { ...gelesen().sicherheiten, 'vorauszahlungsteil.1': sicher, 'vorauszahlungsteil.2': zweiter },
    });
    expect(unsicheresDerAbrechnung(teile(sicher))).toEqual([]);
    expect(unsicheresDerAbrechnung(teile({ sicherheit: 0.5, verankert: true }))).toEqual(['vorauszahlung']);
    // Ohne die Teile bleibt die Messung am eigenen Schluessel, und den gibt es nicht.
    expect(unsicheresDerAbrechnung({ ...teile(sicher), vorauszahlung_teile: undefined })).toEqual(['vorauszahlung']);
    // Ein Eintrag ohne Betrag davor: gemessen werden die Teile mit Betrag.
    const nurZweiter = gelesen({
      betraege: { gesamtkosten: null, vorauszahlung: 96_000, saldo: null }, vorauszahlung_teile: [2],
      sicherheiten: { ...gelesen().sicherheiten, 'vorauszahlungsteil.2': sicher },
    });
    expect(unsicheresDerAbrechnung(nurZweiter)).toEqual([]);
  });
});

// --- "Direktzuord." als Gewohnheit des Hauses (ADR 0280, Punkt 6) -----------------

describe('"Direktzuord." wird eine Gewohnheit des Hauses', () => {
  const WOHNUNG = '11111111-1111-4111-8111-111111111111';
  const ANDERE = '22222222-2222-4222-8222-222222222222';

  it('schlaegt bei Heizung und Warmwasser "laut Messdienst" vor, sonst die Wohnung des Blattes', () => {
    expect(schluesselFuerPraxis({ kostenartCodes: ['grundsteuer'], schluessel: null, schluesselText: 'Direktzuord.' }, WOHNUNG))
      .toEqual({ schluessel: 'direktzuordnung', einheitId: WOHNUNG });
    // Der Fall aus dem Testlauf: Heizung und Wasser in einer Zeile.
    expect(schluesselFuerPraxis({ kostenartCodes: ['heizung', 'wasserversorgung'], schluessel: null, schluesselText: 'Direktzuord.' }, WOHNUNG))
      .toEqual({ schluessel: 'externe_abrechnung', einheitId: null });
    expect(schluesselFuerPraxis({ kostenartCodes: ['warmwasser'], schluessel: null, schluesselText: 'Direktzuord.' }, WOHNUNG))
      .toEqual({ schluessel: 'externe_abrechnung', einheitId: null });
    // Ein Kuerzel mit Punkt (Punkt 7), und ein gespeicherter Schluessel gilt.
    expect(schluesselFuerPraxis({ kostenartCodes: ['hauswart'], schluessel: null, schluesselText: 'Miteigent.' }, WOHNUNG))
      .toEqual({ schluessel: 'miteigentumsanteile', einheitId: null });
    expect(schluesselFuerPraxis({ kostenartCodes: ['hauswart'], schluessel: 'personen', schluesselText: 'Direktzuord.' }, WOHNUNG))
      .toEqual({ schluessel: 'personen', einheitId: null });
    expect(schluesselFuerPraxis({ kostenartCodes: ['hauswart'], schluessel: null, schluesselText: 'unklar' }, WOHNUNG))
      .toEqual({ schluessel: null, einheitId: null });
  });

  function blatt(beleg: string, wohnung: string | null): Abrechnungsblatt {
    const s = schluesselFuerPraxis({ kostenartCodes: ['grundsteuer'], schluessel: null, schluesselText: 'Direktzuord.' }, wohnung);
    return {
      belegId: beleg, einheitBezeichnung: null, einheitId: wohnung, zeitraumVon: '2024-01-01', zeitraumBis: '2024-12-31',
      gesamtflaecheHundertstel: null, bezugsgroesseEinheitHundertstel: null, einheitenGesamt: null,
      vorauszahlungCent: null, saldoCent: null,
      positionen: [{
        kostenartText: 'Grundsteuer', kostenartCode: 'grundsteuer', kostenartCodes: ['grundsteuer'],
        schluesselText: 'Direktzuord.', schluessel: s.schluessel, einheitId: s.einheitId,
        grundanteilHundertstel: null, gesamtCent: 23_078, betragEinheitCent: 23_078,
      }],
    };
  }

  it('belegt in der Umlage die Direktzuordnung mit der Wohnung des Blattes vor', () => {
    const { zeilen } = fasseBlaetterZusammen([blatt('b1', WOHNUNG)]);
    const [v] = vorlagen({ jahr: 2024, zeilen, bisher: [], beanstandet: [] });
    expect(v).toMatchObject({ schluessel: 'direktzuordnung', einheitId: WOHNUNG, herkunft: 'eigene_abrechnung' });
  });

  it('belegt nichts vor, wenn die Blaetter verschiedene Wohnungen nennen oder keine', () => {
    const zwei = vorlagen({ jahr: 2024, zeilen: fasseBlaetterZusammen([blatt('b1', WOHNUNG), blatt('b2', ANDERE)]).zeilen, bisher: [], beanstandet: [] });
    expect(zwei[0]).toMatchObject({ schluessel: null, einheitId: null });
    const ohne = vorlagen({ jahr: 2024, zeilen: fasseBlaetterZusammen([blatt('b1', null)]).zeilen, bisher: [], beanstandet: [] });
    expect(ohne[0]).toMatchObject({ schluessel: null, einheitId: null });
  });

  it('verlangt bei der Bestaetigung die Wohnung einer Direktzuordnung, und nur dort', () => {
    const zeile = { kostenart_code: 'grundsteuer', schluessel: 'direktzuordnung' as const, herkunft: 'eigene_abrechnung' as const, begruendung: 'So steht es auf dem Blatt.' };
    expect(praxismaengel({ jahr: 2024, zeilen: [{ ...zeile, einheit_id: WOHNUNG }] })).toEqual([]);
    expect(praxismaengel({ jahr: 2024, zeilen: [zeile] })).toEqual(['Grundsteuer: bei einer Direktzuordnung fehlt die Einheit.']);
    expect(praxismaengel({ jahr: 2024, zeilen: [{ ...zeile, schluessel: 'wohnflaeche', einheit_id: WOHNUNG }] }))
      .toEqual(['Grundsteuer: eine Einheit gehört nur zu einer Direktzuordnung.']);
  });

  /* Testlauf 2026-10-05, Notiz 7 an #657: der Nachbau hatte eine eigene
     Fassung dieser Pruefung, die die Einheit nicht kannte. Im Mock lief die
     Oberflaeche deshalb durch, am Server scheiterte jede Direktzuordnung.
     Seitdem rufen beide dieselbe Funktion, und eine zweite Fassung faellt hier auf. */
  it('der Nachbau prueft die Praxis mit derselben Funktion wie der Server', () => {
    const mock = readFileSync(new URL('../app/anbindung/mock.ts', import.meta.url), 'utf8');
    expect(mock).toMatch(/import \{ praxismaengel \} from "@\/lib\/praxismaengel";/);
    expect(mock).not.toMatch(/function praxismaengel\(/);
    const server = readFileSync(new URL('../lib/server/eigene-abrechnung.ts', import.meta.url), 'utf8');
    expect(server).not.toMatch(/function praxismaengel\(/);
  });

  it('belegt die Rechnung mit der Wohnung der Praxis vor, auch bei mehreren vermieteten', () => {
    const v = schluesselvorlage('grundsteuer', {
      blaetter: [],
      praxis: [{ kostenartCode: 'grundsteuer', schluessel: 'direktzuordnung', giltAbJahr: 2024, quelleBelegId: 'b1', einheitId: WOHNUNG }],
      vermieteteEinheiten: [WOHNUNG, ANDERE],
    }, 2025);
    expect(v.vorbelegung).toMatchObject({ schluessel: 'direktzuordnung', einheitId: WOHNUNG, herkunft: 'praxis' });
    // Ohne Wohnung an der Praxis wie bisher: bei zwei vermieteten keine.
    const ohne = schluesselvorlage('grundsteuer', {
      blaetter: [],
      praxis: [{ kostenartCode: 'grundsteuer', schluessel: 'direktzuordnung', giltAbJahr: 2024, quelleBelegId: 'b1' }],
      vermieteteEinheiten: [WOHNUNG, ANDERE],
    }, 2025);
    expect(ohne.vorbelegung).toBeNull();
  });

  /* Durchsicht 2 zu E2: eine Praxiszeile "direktzuordnung" ohne Wohnung
     (von vor Migration 0088, oder die Wohnung geloescht) belegt vor wie vor
     ADR 0280: genau eine vermietete Einheit, dann diese (ADR 0254, Punkt 2). */
  it('belegt ohne Wohnung an der Praxis wie vorher nur bei genau einer vermieteten vor', () => {
    const praxis = [{ kostenartCode: 'grundsteuer', schluessel: 'direktzuordnung' as const, giltAbJahr: 2024, quelleBelegId: 'b1', einheitId: null }];
    const eine = schluesselvorlage('grundsteuer', { blaetter: [], praxis, vermieteteEinheiten: [ANDERE] }, 2025);
    expect(eine.vorbelegung).toMatchObject({ schluessel: 'direktzuordnung', einheitId: ANDERE, herkunft: 'praxis' });
    const zwei = schluesselvorlage('grundsteuer', { blaetter: [], praxis, vermieteteEinheiten: [WOHNUNG, ANDERE] }, 2025);
    expect(zwei.vorbelegung).toBeNull();
  });

  /* Lasse, 2026-10-05: Kaltwasser (auch Frisch- und Abwasser nach
     Wasserzaehler) laut Messdienst wie Heizung und Warmwasser; die Wartung der
     Heizung an die Wohnung; eine Sammelzeile je Kostenart getrennt. */
  it('haelt die Regel fuer "Direktzuord." je Kostenart an einer Stelle', () => {
    expect(direktzuordnungAlsPraxis('grundsteuer')).toBe('direktzuordnung');
    expect(direktzuordnungAlsPraxis('heizung')).toBe('externe_abrechnung');
    expect(direktzuordnungAlsPraxis('warmwasser')).toBe('externe_abrechnung');
    expect(direktzuordnungAlsPraxis('wasserversorgung')).toBe('externe_abrechnung');
    expect(direktzuordnungAlsPraxis('entwaesserung')).toBe('externe_abrechnung');
    expect(direktzuordnungAlsPraxis('heizung_wartung')).toBe('direktzuordnung');
  });

  it('trennt eine Sammelzeile mit verschiedenen Schluesseln je Kostenart', () => {
    const p = schluesselFuerPraxis({ kostenartCodes: ['heizung', 'grundsteuer'], schluessel: null, schluesselText: 'Direktzuord.' }, WOHNUNG);
    expect(p).toEqual({
      schluessel: null, einheitId: null,
      jeKostenart: [
        { code: 'grundsteuer', schluessel: 'direktzuordnung', einheitId: WOHNUNG },
        { code: 'heizung', schluessel: 'externe_abrechnung', einheitId: null },
      ],
    });
    // Frisch- und Abwasser: beide laut Messdienst, keine Trennung.
    expect(schluesselFuerPraxis({ kostenartCodes: ['entwaesserung', 'wasserversorgung'], schluessel: null, schluesselText: 'Direktzuord.' }, WOHNUNG))
      .toEqual({ schluessel: 'externe_abrechnung', einheitId: null });

    const blatt: Abrechnungsblatt = {
      belegId: 'b1', einheitBezeichnung: null, einheitId: WOHNUNG, zeitraumVon: '2024-01-01', zeitraumBis: '2024-12-31',
      gesamtflaecheHundertstel: null, bezugsgroesseEinheitHundertstel: null, einheitenGesamt: null,
      vorauszahlungCent: null, saldoCent: null,
      positionen: [{
        kostenartText: 'Grundsteuer/Heizung', kostenartCode: null, kostenartCodes: ['grundsteuer', 'heizung'],
        schluesselText: 'Direktzuord.', schluessel: p.schluessel, einheitId: p.einheitId, jeKostenart: p.jeKostenart,
        grundanteilHundertstel: null, gesamtCent: 100_000, betragEinheitCent: 100_000,
      }],
    };
    const { zeilen } = fasseBlaetterZusammen([blatt]);
    expect(zeilen.map((z) => [z.kostenartText, z.kostenartCodes, z.schluessel, z.einheitId])).toEqual([
      ['Grundsteuer/Heizung', ['grundsteuer'], 'direktzuordnung', WOHNUNG],
      ['Grundsteuer/Heizung', ['heizung'], 'externe_abrechnung', null],
    ]);
    const v = vorlagen({ jahr: 2024, zeilen, bisher: [], beanstandet: [] });
    // Die Grundsteuer belegt mit der Wohnung vor. Laut Messdienst ohne die
    // Betraege aller Wohnungen belegt nichts vor (wie bisher).
    expect(v.map((z) => [z.kostenartCodes, z.schluessel, z.einheitId])).toEqual([
      [['grundsteuer'], 'direktzuordnung', WOHNUNG], [['heizung'], null, null],
    ]);
    expect(v[1].auffaelligkeiten.map((a) => a.art)).toContain('externe_abrechnung_ohne_betraege');
  });

  it('belegt eine Rechnung fuer Kaltwasser aus "Direktzuord." nicht vor: laut Messdienst', () => {
    const v = schluesselvorlage('wasserversorgung', {
      blaetter: [{ belegId: 'b1', jahr: 2024, geprueft: false, zeilen: [{ kostenartCodes: ['wasserversorgung'], schluessel: null, schluesselText: 'Direktzuord.' }] }],
      praxis: [], vermieteteEinheiten: [WOHNUNG],
    }, 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('externe_ohne_messdienst');
  });

  it('auch nicht, seit "Direktzuord." gespeichert gedeutet ist, solange das Blatt ungeprueft ist (#784)', () => {
    const blatt = (geprueft: boolean) => ({
      blaetter: [{ belegId: 'b1', jahr: 2024, geprueft, zeilen: [{
        kostenartCodes: ['wasserversorgung'], schluessel: 'externe_abrechnung' as const, schluesselText: 'Direktzuord.',
      }] }],
      praxis: [], vermieteteEinheiten: [WOHNUNG],
    });
    // Ohne Karte uebernommen: gewaehlt hat niemand.
    expect(schluesselvorlage('wasserversorgung', blatt(false), 2025).ohneVorbelegung).toBe('externe_ohne_messdienst');
    // Vom Vermieter geprueft: was gespeichert ist, hat er gesehen.
    expect(schluesselvorlage('wasserversorgung', blatt(true), 2025).vorbelegung).toMatchObject({ schluessel: 'externe_abrechnung' });
  });

  it('belegt aus der alten Abrechnung auch ein Kuerzel mit Punkt vor', () => {
    const v = schluesselvorlage('hauswart', {
      blaetter: [{ belegId: 'b1', jahr: 2024, geprueft: false, zeilen: [{ kostenartCodes: ['hauswart'], schluessel: null, schluesselText: 'Miteigent.' }] }],
      praxis: [], vermieteteEinheiten: [WOHNUNG],
    }, 2025);
    expect(v.vorbelegung).toMatchObject({ schluessel: 'miteigentumsanteile', nochNichtGeprueft: true });
  });
});

// --- Durchsicht 1 zu E2 (2026-10-05) ---------------------------------------------

describe('Die Gegenproben halten die Uebernahme an (Durchsicht 1, Punkt 2)', () => {
  /* Seit die Zeilen nicht mehr anhalten, sind Rechenprobe und Gesamtkosten
     die einzige Gegenprobe. Faelle aus der Durchsicht, an erfundenen Zahlen
     in der Groesse des Sollwerts. */
  const BETRAEGE = { gesamtkosten: sicher, vorauszahlung: sicher, saldo: sicher };
  function alsGelesen(g: GepruefteEigeneAbrechnung): GeleseneAbrechnung {
    return gelesen({
      sicherheiten: { ...gelesen().sicherheiten, ...BETRAEGE },
      betraege: { gesamtkosten: g.gesamtkostenCent ?? null, vorauszahlung: g.vorauszahlungCent, saldo: g.saldoCent },
      rechenprobe_stimmt: g.saldoprobe?.stimmt ?? null,
    });
  }

  it('laesst die stimmige Abrechnung durch', () => {
    expect(geprueft().saldoprobe?.stimmt).toBe(true);
    expect(unsicheresDerAbrechnung(alsGelesen(geprueft()))).toEqual([]);
  });

  it('haelt bei einer verlesenen Zeile an (schwerer Befund eigene_saldo)', () => {
    const g = geprueft({
      kostenarten: [
        { kostenart_text: 'Grundsteuer', gesamtbetrag: '230,78', schluessel_text: 'Direktzuord.', grundanteil_prozent: null,
          bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '330,78', fundstelle: null },
        { kostenart_text: 'Frisch- und Abwasser', gesamtbetrag: '4.172,66', schluessel_text: 'Fläche', grundanteil_prozent: null,
          bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '4.172,66', fundstelle: null },
      ],
    });
    expect(g.befunde.filter((b) => b.gewicht === 'schwer').map((b) => b.art)).toContain('eigene_saldo');
    expect(unsicheresDerAbrechnung(alsGelesen(g))).toEqual(['rechenprobe']);
  });

  it('haelt bei einem Guthaben ohne Minus an', () => {
    const g = geprueft({ vorauszahlung: '5.000,00 €', saldo: '596,56 €' });
    expect(unsicheresDerAbrechnung(alsGelesen(g))).toEqual(['rechenprobe', 'gesamtkosten_unstimmig']);
    // Mit Minus stimmt es, und der Satz sagt Guthaben.
    expect(unsicheresDerAbrechnung(alsGelesen(geprueft({ vorauszahlung: '5.000,00 €', saldo: '-596,56 €' })))).toEqual([]);
  });

  it('haelt an, wenn Gesamtkosten und Vorauszahlung vertauscht gelesen sind', () => {
    const g = geprueft({ gesamtkosten: '3.000,00 €', vorauszahlung: '4.403,44 €' });
    expect(unsicheresDerAbrechnung(alsGelesen(g))).toEqual(['rechenprobe', 'gesamtkosten_unstimmig']);
  });

  it('haelt an Gesamtkosten des Hauses statt der Wohnung an, auch wenn die Zeilen stimmen', () => {
    const g = geprueft({ gesamtkosten: '31.250,10 €' });
    expect(g.saldoprobe?.stimmt).toBe(true);
    expect(unsicheresDerAbrechnung(alsGelesen(g))).toEqual(['gesamtkosten_unstimmig']);
  });

  it('nennt die Gegenproben auch der Uebernahme ohne Blick', () => {
    const g = geprueft({ vorauszahlung: '5.000,00 €', saldo: '596,56 €' });
    expect(ohneBlickAbrechnung(alsGelesen(g), eingabeOhneKarte(g, 'haus-1'))).toEqual(
      expect.arrayContaining(['rechenprobe', 'gesamtkosten_unstimmig']),
    );
  });
});

describe('Das Haus am Blatt gegen die Anschrift (Durchsicht 1, Punkt 4)', () => {
  it('erkennt ein anderes Haus, auf das die Anschrift passt', () => {
    const e = (antwort: Erkennung['antwort'], kandidat: string | null, kandidaten: string[] = []): Erkennung => ({
      antwort, kandidat, kandidaten, satz: '', abweichungen: [], bestaetigt: [], berichtigen: false,
      sonst: 'anderes_waehlen',
    });
    expect(hausWeichtAb('haus-a', e('sicher', 'haus-b'))).toBe(true);
    expect(hausWeichtAb('haus-a', e('sicher', 'haus-a'))).toBe(false);
    // Passen mehrere, nur wenn das am Blatt nicht darunter ist.
    expect(hausWeichtAb('haus-a', e('mehrere', null, ['haus-a', 'haus-b']))).toBe(false);
    expect(hausWeichtAb('haus-a', e('mehrere', null, ['haus-b', 'haus-c']))).toBe(true);
    // Passt keines sicher, widerspricht nichts, auch nicht ein naechstliegendes.
    expect(hausWeichtAb('haus-a', e('nicht_sicher', null))).toBe(false);
    expect(hausWeichtAb('haus-a', e('nicht_sicher', 'haus-b'))).toBe(false);
  });
});

/* Issue #729: die Erkennung des Objekts fuer die Pruefseite und fuer den Weg
   ohne Karte, an erfundenen Faellen nach dem Muster des Testlaufs vom
   2026-10-05: das Objekt mit anderer Postleitzahl und dem Ort mit Stadtteil
   angelegt, die Abrechnung nennt Postleitzahl und Ort ohne Stadtteil. */
describe('Das Objekt der Abrechnung, fuer die Karte und ohne Karte (Issue #729)', () => {
  const gelesen = { objektStrasse: 'Musterstraße', objektHausnummer: '12', objektPlz: '10115', objektOrt: 'Berlin' };
  const haus = (teil: Record<string, string> = {}) => ({
    id: 'musterhaus', strasse: 'Musterstraße', hausnummer: '12', plz: '10115', ort: 'Berlin', ...teil,
  });
  const testlauf = [haus({ plz: '10117', ort: 'Berlin-Mitte' })];

  it('gibt der Karte die Erkennung nur ohne Objekt am Dokument, und null ohne lesbaren Bestand', () => {
    expect(objektErkennungDerKarte(null, gelesen, testlauf)).toMatchObject({
      antwort: 'nicht_sicher', kandidat: 'musterhaus', berichtigen: true,
      abweichungen: [
        { feld: 'plz', gelesen: '10115', bestand: '10117' },
        { feld: 'ort', gelesen: 'Berlin', bestand: 'Berlin-Mitte' },
      ],
    });
    expect(objektErkennungDerKarte('musterhaus', gelesen, testlauf)).toBeNull();
    expect(objektErkennungDerKarte(null, gelesen, null)).toBeNull();
  });

  it('belegt die Karte auch mit abweichender Postleitzahl vor, ohne Karte aber nicht', () => {
    const nurPlz = [haus({ plz: '10117' })];
    expect(objektErkennungDerKarte(null, gelesen, nurPlz)).toMatchObject({ antwort: 'sicher', kandidat: 'musterhaus' });
    expect(hausOhneKarte(null, gelesen, nurPlz)).toEqual({ haus: null, gruende: [] });
  });

  it('sagt ohne gelesene Anschrift, warum, statt null', () => {
    const leer = { objektStrasse: null, objektHausnummer: null, objektPlz: null, objektOrt: null };
    expect(objektErkennungDerKarte(null, leer, [haus()]))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: null, satz: 'Eine Straße war nicht gelesen.' });
  });

  /* Seit ADR 0491 braucht `hausOhneKarte` ohne Objekt am Dokument die
     Einheiten des Kandidaten: bei genau einer genuegt die Anschrift, bei
     mehreren muss der Mietername oder die Lage eindeutig passen. Die Faelle zur
     Anschrift tragen eine Einheit. */
  const eineEinheit = { einheiten: [{ id: 'eg', bezeichnung: 'EG', wird_vermietet: true }], mietverhaeltnisse: [] };

  it('nimmt ohne Karte nur ein sicher erkanntes Objekt ohne anhaltende Abweichung (ADR 0279)', () => {
    expect(hausOhneKarte(null, gelesen, [haus()], eineEinheit)).toEqual({ haus: 'musterhaus', gruende: [] });
    // Der Ort mit Stadtteil haelt nicht an.
    expect(hausOhneKarte(null, gelesen, [haus({ ort: 'Berlin-Mitte' })], eineEinheit)).toEqual({ haus: 'musterhaus', gruende: [] });
    // Der Fall des Testlaufs: nicht sicher, also die Karte.
    expect(hausOhneKarte(null, gelesen, testlauf, eineEinheit)).toEqual({ haus: null, gruende: [] });
    // Ohne lesbaren Bestand die Karte.
    expect(hausOhneKarte(null, gelesen, null, eineEinheit)).toEqual({ haus: null, gruende: [] });
  });

  it('nimmt ohne Karte bei mehreren Einheiten nur mit eindeutigem Namen oder eindeutiger Lage (ADR 0491)', () => {
    const zwei = {
      einheiten: [{ id: 'eg', bezeichnung: 'EG', wird_vermietet: true }, { id: 'og', bezeichnung: 'OG', wird_vermietet: true }],
      mietverhaeltnisse: [{ id: 'mv', einheit_id: 'og', beginn: '2020-01-01', ende: null, mieter: [{ vorname: 'Erika', nachname: 'Beispiel' }] }],
    };
    const jahr = { von: '2024-01-01', bis: '2024-12-31' };
    // Bis zum 2026-11-11 genuegte die Anschrift: { haus: 'musterhaus' }.
    expect(hausOhneKarte(null, gelesen, [haus()], zwei)).toEqual({ haus: null, gruende: [] });
    expect(hausOhneKarte(null, { ...gelesen, ...jahr, einheitBezeichnung: 'OG' }, [haus()], zwei)).toEqual({ haus: 'musterhaus', gruende: [] });
    expect(hausOhneKarte(null, { ...gelesen, ...jahr, mieter: [{ vorname: 'Erika', nachname: 'Beispiel' }] }, [haus()], zwei))
      .toEqual({ haus: 'musterhaus', gruende: [] });
    // Ohne die Einheiten des Kandidaten keines.
    expect(hausOhneKarte(null, gelesen, [haus()])).toEqual({ haus: null, gruende: [] });
    // Mit Objekt am Dokument wie bisher.
    expect(hausOhneKarte('musterhaus', gelesen, [haus()])).toEqual({ haus: 'musterhaus', gruende: [] });
  });

  it('findet die Hausnummer im Strassenfeld, wie vorher der freie Text (Durchsicht)', () => {
    const imFeld = { ...gelesen, objektStrasse: 'Musterstraße 12', objektHausnummer: null };
    expect(hausOhneKarte(null, imFeld, [haus()], eineEinheit)).toEqual({ haus: 'musterhaus', gruende: [] });
    const zusatz = { ...gelesen, objektStrasse: 'Musterstraße (Vorderhaus)' };
    expect(hausOhneKarte(null, zusatz, [haus()], eineEinheit)).toEqual({ haus: 'musterhaus', gruende: [] });
  });

  it('haelt das Objekt am Dokument gegen die Anschrift', () => {
    const anderes = { ...haus(), id: 'anderes', strasse: 'Beispielweg', hausnummer: '3' };
    expect(hausOhneKarte('anderes', gelesen, [haus(), anderes])).toEqual({ haus: 'anderes', gruende: ['objekt_weicht_ab'] });
    expect(hausOhneKarte('musterhaus', gelesen, [haus(), anderes])).toEqual({ haus: 'musterhaus', gruende: [] });
    // Ohne gelesene Anschrift oder ohne Bestand bleibt es beim Objekt am Dokument.
    expect(hausOhneKarte('anderes', { ...gelesen, objektStrasse: null, objektHausnummer: null, objektPlz: null, objektOrt: null }, [haus()]))
      .toEqual({ haus: 'anderes', gruende: [] });
    expect(hausOhneKarte('anderes', gelesen, null)).toEqual({ haus: 'anderes', gruende: [] });
  });
});

/* Lasse, 2026-10-06: die Route zum Berichtigen nimmt nur die Kennung des
   Dokuments, und nur Mietvertrag und eigene Abrechnung. Der ganze Weg gegen
   die Datenbank steht in tests/eigene-abrechnung.test.ts. */
describe('Am Objekt berichtigen: was die Anfrage tragen darf', () => {
  it('nimmt nur eine Kennung des Dokuments', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
    expect(belegAusRumpf({ beleg_id: id })).toBe(id);
    expect(belegAusRumpf({ beleg_id: 'beleg-1' })).toBeNull();
    // 36 Zeichen aus Ziffern und Strichen sind noch keine Kennung.
    expect(belegAusRumpf({ beleg_id: '------------------------------------' })).toBeNull();
    expect(belegAusRumpf({ beleg_id: '0f8fad5bd9cb-469f-a165-70867728950e0' })).toBeNull();
    expect(belegAusRumpf({ plz: '10115' })).toBeNull();
    expect(belegAusRumpf([id])).toBeNull();
    expect(belegAusRumpf(null)).toBeNull();
  });

  it('nur nach Mietvertrag und eigener Abrechnung, nie nach einer Rechnung', () => {
    expect(berichtigbareArt('mietvertrag')).toBe('mietvertrag');
    expect(berichtigbareArt('eigene_abrechnung')).toBe('eigene_abrechnung');
    expect(berichtigbareArt('rechnung')).toBeNull();
    expect(berichtigbareArt(null)).toBeNull();
  });
});

describe('Dieselbe Abrechnung als andere Datei (Durchsicht 1, Punkt 5)', () => {
  const blatt = { bezeichnung: 'DG rechts', vorauszahlungCent: 300_000, saldoCent: 140_344 };
  it('erkennt dieselbe an Bezeichnung und Ergebnis', () => {
    expect(dieselbeAbrechnung(blatt, { ...blatt, bezeichnung: 'DG  Rechts' })).toBe(true);
    expect(dieselbeAbrechnung({ ...blatt, bezeichnung: null }, { ...blatt, bezeichnung: null })).toBe(true);
    expect(dieselbeAbrechnung(blatt, { ...blatt, vorauszahlungCent: null })).toBe(true);
  });
  it('haelt verschiedene Wohnungen und verschiedene Ergebnisse auseinander', () => {
    expect(dieselbeAbrechnung(blatt, { ...blatt, bezeichnung: 'EG links' })).toBe(false);
    expect(dieselbeAbrechnung(blatt, { ...blatt, saldoCent: 140_345 })).toBe(false);
    expect(dieselbeAbrechnung(blatt, { ...blatt, vorauszahlungCent: 310_000 })).toBe(false);
    expect(dieselbeAbrechnung({ ...blatt, saldoCent: null }, { ...blatt, saldoCent: null })).toBe(false);
  });
});

describe('Der Satz nach der Uebernahme aus dem Gespeicherten (Durchsicht 1, Punkt 6)', () => {
  function gespeichert(ueber: Partial<GespeicherteAbrechnung> = {}): GespeicherteAbrechnung {
    const g = geprueft();
    return {
      eigene_abrechnung_id: 'ea-1', objekt_id: 'haus-1', einheit_id: null,
      zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', nutzung_von: null, nutzung_bis: null,
      versandt_am: '2025-11-18', gesamtflaeche_hundertstel: null, personen_gesamt_hundertstel: null,
      einheiten_gesamt: 1, bezugsgroesse_einheit_hundertstel: null,
      vorauszahlung_cent: 300_000, saldo_cent: 140_344,
      positionen: g.kostenarten.map((k, i) => ({
        id: `p-${i}`, kostenart_text: k.text, kostenart_codes: [], schluessel_text: k.schluesselText, schluessel: null,
        grundanteil_hundertstel: null, gesamt_cent: k.gesamtCent, betrag_einheit_cent: k.betragEinheitCent,
        bezugsgroesse_text: null, bezugsgroesse_gesamt_text: null,
      })),
      ...ueber,
    };
  }
  const bestand = { haus: 'Musterweg 1', wohnung: 'DG rechts', mieter: 'Erika Beispiel' };

  it('gleicht das Gespeicherte dem Gelesenen, bleibt es beim Sollwert', () => {
    expect(abrechnungBerichtigt(gespeichert(), geprueft())).toBe(false);
    expect(abrechnungszusammenfassung(grundlageDesSatzes(geprueft(), KLAR, gespeichert(), true, bestand)).satz).toBe(
      'Alle Angaben wurden zuverlässig gelesen. Die Betriebskostenabrechnung 2024 für Musterweg 1, DG rechts, '
        + 'Erika Beispiel, summierte sich auf 4.403,44 €. Nach 3.000 € Vorauszahlungen blieb eine Nachzahlung von 1.403,44 €.',
    );
  });

  it('nennt nach einer Berichtigung die gespeicherten Zahlen, ohne "zuverlaessig gelesen"', () => {
    const berichtigt = gespeichert({ saldo_cent: 140_000, vorauszahlung_cent: 300_344 });
    expect(abrechnungBerichtigt(berichtigt, geprueft())).toBe(true);
    const z = abrechnungszusammenfassung(grundlageDesSatzes(geprueft(), KLAR, berichtigt, true, bestand));
    expect(z.ohne_karte).toBe(false);
    expect(z.satz).toBe(
      'Die Betriebskostenabrechnung 2024 für Musterweg 1, DG rechts, Erika Beispiel, summierte sich auf 4.403,44 €. '
        + 'Nach 3.003,44 € Vorauszahlungen blieb eine Nachzahlung von 1.400 €.',
    );
    // Passen die gelesenen Gesamtkosten nicht mehr, fallen sie aus dem Satz.
    const nurSaldo = abrechnungszusammenfassung(grundlageDesSatzes(geprueft(), KLAR, gespeichert({ saldo_cent: 140_000 }), true, bestand));
    expect(nurSaldo.satz).toBe(
      'Die Betriebskostenabrechnung 2024 für Musterweg 1, DG rechts, Erika Beispiel liegt vor. '
        + 'Nach 3.000 € Vorauszahlungen blieb eine Nachzahlung von 1.400 €.',
    );
  });

  it('zaehlt auch eine berichtigte Flaeche als Berichtigung (Issue #621)', () => {
    expect(abrechnungBerichtigt(gespeichert({ bezugsgroesse_einheit_hundertstel: 8_050 }), geprueft())).toBe(true);
    // Eine gewaehlte Wohnung ist keine Berichtigung des Gelesenen.
    expect(abrechnungBerichtigt(gespeichert({ einheit_id: 'w-1' }), geprueft())).toBe(false);
  });
});

describe('Die Einrichtung wartet nur eine Frist lang (Durchsicht 1, Punkt 7)', () => {
  it('wartet auf frisch hochgeladene Blaetter, nicht auf liegengebliebene', () => {
    const jetzt = Date.parse('2026-10-05T12:00:00Z');
    const vor = (minuten: number) => new Date(jetzt - minuten * 60_000).toISOString();
    expect(LESEFRIST_MINUTEN).toBe(10);
    expect(teileNachFrist([
      { id: 'frisch', erstellt_am: vor(1) },
      { id: 'knapp', erstellt_am: vor(9) },
      { id: 'alt', erstellt_am: vor(10) },
      { id: 'ohne', erstellt_am: null },
    ], jetzt)).toEqual({ wartend: ['frisch', 'knapp'], liegengeblieben: ['alt', 'ohne'] });
  });

  /* Durchsicht 2: solange die Station gelesen wird, wartet auch ein Blatt,
     das vor mehr als zehn Minuten hochgeladen ist. */
  it('rechnet die Frist ab dem letzten Leseversuch der Station, wenn der spaeter ist', () => {
    const jetzt = Date.parse('2026-10-05T12:00:00Z');
    const vor = (minuten: number) => new Date(jetzt - minuten * 60_000).toISOString();
    const blaetter = [{ id: 'alt', erstellt_am: vor(25) }];
    expect(teileNachFrist(blaetter, jetzt, LESEFRIST_MINUTEN, vor(2)).wartend).toEqual(['alt']);
    expect(teileNachFrist(blaetter, jetzt, LESEFRIST_MINUTEN, vor(15)).liegengeblieben).toEqual(['alt']);
    expect(teileNachFrist(blaetter, jetzt, LESEFRIST_MINUTEN, null).liegengeblieben).toEqual(['alt']);
  });
});

// --- "Direktzuord." schon beim Lesen, Issue #784 ----------------------------------

describe('"Direktzuord." wird schon beim Lesen gedeutet (#784)', () => {
  const zeile = (text: string, schluesselText: string | null) => geprueft({
    kostenarten: [{ kostenart_text: text, gesamtbetrag: '10,00', schluessel_text: schluesselText, grundanteil_prozent: null,
      bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '10,00', fundstelle: null }],
  }).kostenarten.map(deute)[0];

  it('belegt die Wohnung vor, und Heizung und Wasser "laut Messdienst", wie die Umlage', () => {
    // Die vier Zeilen aus dem Lauf vom 2026-10-06.
    expect(zeile('Grundsteuer', 'Direktzuord.').schluessel).toBe('direktzuordnung');
    expect(zeile('Rauchwarnmelder Miete', 'Direktzuord.').schluessel).toBe('direktzuordnung');
    expect(zeile('Wartung Rauchwarnmelder Wohnung', 'Direktzuord.').schluessel).toBe('direktzuordnung');
    expect(zeile('Kosten Heizung / Warmwassererzeugung / Kaltwasser', 'Direktzuord.').schluessel).toBe('externe_abrechnung');
    // Dieselbe Antwort wie die Gewohnheit des Hauses.
    for (const code of ['grundsteuer', 'heizung', 'wasserversorgung', 'hauswart']) {
      expect(schluesselAusDirektzuordnung([code], 'Direktzuord.')).toBe(direktzuordnungAlsPraxis(code));
    }
  });

  it('laesst offen, was die Umlage erst trennt oder was nicht erkannt ist', () => {
    // Grundsteuer und Heizung in einer Zeile: uneins, wie in schluesselFuerPraxis.
    expect(schluesselAusDirektzuordnung(['grundsteuer', 'heizung'], 'Direktzuord.')).toBeNull();
    expect(schluesselAusDirektzuordnung([], 'Direktzuord.')).toBeNull();
    expect(zeile('Etwas ganz Unbekanntes', 'Direktzuord.').schluessel).toBeNull();
    expect(zeile('Grundsteuer', 'Miteigent.').schluessel).toBe('miteigentumsanteile');
    expect(zeile('Grundsteuer', null).schluessel).toBeNull();
  });

  it('nimmt eine so gedeutete Zeile ohne Blick an, und eine andere Wahl bleibt eine Abweichung', () => {
    const g = geprueft();
    const e = eingabeOhneKarte(g, 'haus-1');
    const positionen = g.kostenarten.map(deute);
    expect(ohneBlickAbrechnung(gelesen({ positionen }), e)).toEqual([]);
    const leer = { ...e, positionen: e.positionen.map((p, i) => (i === 0 ? { ...p, schluessel: null } : p)) };
    expect(ohneBlickAbrechnung(gelesen({ positionen }), leer)).toEqual(['kostenart.1.schluessel']);
  });
});
