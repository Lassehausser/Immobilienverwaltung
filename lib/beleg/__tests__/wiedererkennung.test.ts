// Wohnung eines Vertrags wiedererkennen, ADR 0213.
//
// Reiner Zeichenvergleich, keine Datenbank. Die Faelle folgen den Tabellen in
// docs/fachwissen/wohnung-wiedererkennen.md: wer dort eine Zeile berichtigt,
// findet sie hier wieder. Strasse, Hausnummer und Ort stehen seit ADR 0228
// in lib/anschrift.ts und ihre Faelle in tests/anschrift.test.ts.

import { describe, expect, it } from 'vitest';
import {
  aktuellesMietverhaeltnis, AUSZUGSFRAGE, auszugspruefung, genauer, gleicheLage,
  istBeendet, nennenBeide, planeZusammenlegung, schlageWohnungUeberMieterVor,
  schlageWohnungVor, stichtag, tagDanach, tagDavor, vereinbareLage,
  wechselVorStichtag, zerlegeLage, type Mietzeit, type Wohnung,
} from '../wiedererkennung.ts';

describe('Eine Lage wird in Achsen zerlegt (2.1 bis 2.5)', () => {
  const lage = (text: string, etage?: string) => zerlegeLage(text, etage);

  it('liest die sicheren Schreibweisen des Geschosses gleich (2.2)', () => {
    for (const text of ['UG', 'U.G.', 'Untergeschoss', 'Untergeschoß']) expect(lage(text)?.geschoss).toBe('UG');
    for (const text of ['EG', 'E.G.', 'Erdgeschoss', 'Erdg.', 'Parterre', 'Erd- geschoss']) expect(lage(text)?.geschoss).toBe('EG');
    for (const text of ['1. OG', '1.OG', '1OG', 'OG 1', 'OG1', 'I. OG', '1. Obergeschoss', 'erstes OG']) {
      expect(lage(text)?.geschoss).toBe('OG1');
    }
    for (const text of ['DG', 'D.G.', 'Dachgeschoss', 'Dach-geschoss', 'DG-Wohnung', 'ausgebautes DG']) {
      expect(lage(text)?.geschoss).toBe('DG');
    }
    expect(lage('OG II')?.geschoss).toBe('OG2');
  });
  it('setzt Stock, Etage und Dachwohnung gleich, wie am 2026-09-28 entschieden', () => {
    for (const text of ['1. Stock', '1. Stockwerk', 'erster Stock', 'im ersten Stock', '1. Etage', '1. Et.', 'erste Etage']) {
      expect(lage(text)?.geschoss).toBe('OG1');
    }
    expect(lage('Dachwohnung')?.geschoss).toBe('DG');
  });
  it('fuehrt die eigenen Schluessel mit nichts anderem zusammen', () => {
    expect(lage('Souterrain')?.geschoss).toBe('SOUTERRAIN');
    expect(lage('Hochparterre')?.geschoss).toBe('HP');
    expect(lage('Tiefparterre')?.geschoss).toBe('TP');
    expect(lage('Keller')?.geschoss).toBe('KG');
    expect(lage('Mansarde')?.geschoss).toBe('MANSARDE');
    expect(lage('Bel-Etage')?.geschoss).toBe('BEL');
    expect(lage('1. Geschoss')?.geschoss).toBe('GESCHOSS1');
    expect(lage('OG')?.geschoss).toBe('OG');
    expect(lage('1. DG')?.geschoss).toBe('DG1');
  });
  it('liest die Seite als Menge (2.3)', () => {
    expect(lage('1. OG li.')).toMatchObject({ geschoss: 'OG1', seite: 'links' });
    expect(lage('1. OG l.')).toMatchObject({ geschoss: 'OG1', seite: 'links' });
    expect(lage('links vorne')?.seite).toBe(lage('vorne links')?.seite);
    expect(lage('2.OG Mitte links')).toMatchObject({ geschoss: 'OG2', seite: 'links+mitte' });
    expect(lage('EG hofseitig')?.seite).toBe('hofseite');
  });
  it('fuehrt den Gebaeudeteil als eigene Achse (2.4)', () => {
    expect(lage('Hinterhaus 2. OG links')).toMatchObject({ gebaeudeteil: 'HH', geschoss: 'OG2', seite: 'links' });
    expect(lage('SF li., 3. OG')).toMatchObject({ gebaeudeteil: 'SF-links', geschoss: 'OG3', seite: null });
    expect(lage('linker Seitenflügel 1. OG')).toMatchObject({ gebaeudeteil: 'SF-links' });
    expect(lage('EG hinten')).toMatchObject({ gebaeudeteil: null, seite: 'hinten' });
  });
  it('fuehrt die Wohnungsnummer mit ihrer Art (2.5)', () => {
    expect(lage('EG rechts, Whg. 2')).toMatchObject({ geschoss: 'EG', seite: 'rechts', nummer: 'whg:2' });
    for (const text of ['Whg. 3', 'Wohnung 3', 'Wohnung Nr. 3', 'W 3', 'App. 3', 'Top 3', 'Whg. 03']) {
      expect(lage(text)?.nummer).toBe('whg:3');
    }
    expect(lage('WE 3')?.nummer).toBe('we:3');
    expect(lage('WE-Nr. 3')?.nummer).toBe('we:3');
    expect(lage('Nr. 3')?.nummer).toBe('nr:3');
    expect(lage('Whg. 3a')?.nummer).toBe('whg:3a');
  });
  it('fuehrt eine Maisonette als Menge von Geschossen', () => {
    expect(lage('Maisonette EG/1. OG')).toMatchObject({ bauform: 'MAISONETTE', geschoss: 'EG+OG1' });
    expect(lage('EG + 1. OG')?.geschoss).toBe('EG+OG1');
    expect(lage('1. und 2. OG')?.geschoss).toBe('OG1+OG2');
  });
  it('liest eine blosse Zahl im Feld Etage als Geschoss', () => {
    expect(lage('links', '2')).toMatchObject({ geschoss: 'OG2', seite: 'links' });
    expect(lage('2. OG links', '2')).toMatchObject({ geschoss: 'OG2', seite: 'links' });
    expect(lage('links', '0')?.geschoss).toBe('EG');
    expect(lage('links', '-1')?.geschoss).toBe('UG');
    expect(lage('links', '-2')).toBeNull();
    expect(lage('3')).toBeNull();
  });
  it('vereinigt Lage und Geschoss und bricht bei Widerspruch ab', () => {
    expect(lage('links', '2. Obergeschoss')).toMatchObject({ geschoss: 'OG2', seite: 'links' });
    expect(lage('EG links', '1. OG')).toBeNull();
  });
  it('liefert nichts, sobald ein unbekanntes Wort uebrig bleibt', () => {
    expect(lage('EG, Laden')).toBeNull();
    expect(lage('0G links')).toBeNull();
    expect(lage('1. Stock')).not.toBeNull();
    expect(lage('Stock')).toBeNull();
    expect(lage('3')).toBeNull();
    expect(lage('')).toBeNull();
  });
});

describe('Zwei Lagen meinen dieselbe Wohnung, wenn jede Achse gleich ist (2.6)', () => {
  const gleich = (a: string, b: string) => gleicheLage(zerlegeLage(a)!, zerlegeLage(b)!);

  it('legt zusammen, was nur anders geschrieben ist', () => {
    expect(gleich('UG', 'Untergeschoss')).toBe(true);
    expect(gleich('1. OG links', '1. OG li.')).toBe(true);
    expect(gleich('2. Stock rechts', '2. OG re.')).toBe(true);
  });
  it('legt nicht zusammen, wenn eine Seite eine Angabe mehr nennt', () => {
    expect(gleich('UG', 'UG links')).toBe(false);
    expect(gleich('1. OG links', '1. OG')).toBe(false);
    expect(gleich('OG', '1. OG')).toBe(false);
    expect(gleich('EG, Whg. 2', 'EG')).toBe(false);
    expect(gleich('WE 3', 'Whg. 3')).toBe(false);
  });
  it('setzt Souterrain nicht mit dem Untergeschoss gleich', () => {
    expect(gleich('UG', 'Souterrain')).toBe(false);
  });
  it('erkennt eine genauere Fassung', () => {
    expect(genauer(zerlegeLage('UG links')!, zerlegeLage('UG')!)).toBe(true);
    expect(genauer(zerlegeLage('UG')!, zerlegeLage('UG links')!)).toBe(false);
    expect(genauer(zerlegeLage('EG links')!, zerlegeLage('UG')!)).toBe(false);
  });
});

describe('Die Wohnung wird ueber die Lage vorgeschlagen (ADR 0213, Punkt 2)', () => {
  const e = (id: string, bezeichnung: string, etage: string | null = null) => ({ id, bezeichnung, etage });

  it('schlaegt die eine passende Wohnung vor und nennt den Grund', () => {
    const v = schlageWohnungVor('1. Stock links', null, [e('a', '1. OG li.'), e('b', '1. OG re.')]);
    expect(v).toEqual({
      einheit_id: 'a',
      satz: 'Die Lage „1. Stock links“ passt zur vorhandenen Einheit „1. OG li.“.',
    });
  });
  it('schlaegt nichts vor, wenn im Haus eine genauere Fassung steht', () => {
    expect(schlageWohnungVor('UG', null, [e('a', 'UG'), e('b', 'UG links')])).toBeNull();
  });
  it('schlaegt die genauere vor, wenn sie genau gelesen ist', () => {
    expect(schlageWohnungVor('UG links', null, [e('a', 'UG'), e('b', 'UG links')])).toMatchObject({ einheit_id: 'b' });
  });
  it('schlaegt nichts vor, wenn dieselbe Lage zweimal im Haus steht', () => {
    expect(schlageWohnungVor('EG', null, [e('a', 'EG'), e('b', 'Erdgeschoss')])).toBeNull();
  });
  it('schlaegt nichts vor, wenn die Lage nicht lesbar ist', () => {
    expect(schlageWohnungVor('EG, Laden', null, [e('a', 'EG')])).toBeNull();
    expect(schlageWohnungVor(null, null, [e('a', 'EG')])).toBeNull();
  });
  it('nimmt das Geschoss der vorhandenen Wohnung dazu', () => {
    expect(schlageWohnungVor('2. OG links', null, [e('a', 'links', '2. Obergeschoss')])).toMatchObject({ einheit_id: 'a' });
  });
});

describe('Der Mieterwechsel (ADR 0213, Punkte 3 und 4)', () => {
  const HEUTE = '2026-09-28';
  const mv = (id: string, beginn: string, ende: string | null, mieter: string): Mietzeit => ({ id, beginn, ende, mieter });

  it('rechnet Stichtag und Vortag', () => {
    expect(stichtag(HEUTE)).toBe('2025-01-01');
    expect(tagDavor('2026-06-01')).toBe('2026-05-31');
    expect(tagDavor('2024-03-01')).toBe('2024-02-29');
    expect(tagDavor('2026-01-01')).toBe('2025-12-31');
  });

  it('nimmt als aktuell das juengste begonnene, nie eines aus der Zukunft', () => {
    const liste = [
      { id: 'alt', beginn: '2019-01-01' },
      { id: 'jetzt', beginn: '2024-06-01' },
      { id: 'kommend', beginn: '2026-11-01' },
    ];
    expect(aktuellesMietverhaeltnis(liste, HEUTE)).toBe('jetzt');
    expect(aktuellesMietverhaeltnis([{ id: 'kommend', beginn: '2026-11-01' }], HEUTE)).toBeNull();
  });

  it('beendet den Vormieter am Tag vor dem Einzug, ohne zu fragen', () => {
    const plan = planeZusammenlegung(
      { beginn: '2026-06-01', ende: null, mieter: 'Anna Beispiel' },
      [mv('x', '2019-01-01', null, 'Max Muster')],
      HEUTE,
    );
    expect(plan).toMatchObject({
      art: 'anhaengen',
      ende: null,
      aendert: true,
      vorgaenger: { id: 'x', ende_bisher: null, ende_neu: '2026-05-31' },
    });
    expect(plan.satz).toBe('Aktuell: Anna Beispiel, seit dem 01.06.2026. Vorher: Max Muster, bis zum 31.05.2026.');
  });

  it('kuerzt ein gelesenes Ende des Vormieters, das nach dem Einzug liegt, und nennt es', () => {
    const plan = planeZusammenlegung(
      { beginn: '2026-06-01', ende: null, mieter: 'Anna Beispiel' },
      [mv('x', '2025-12-01', '2027-11-30', 'Max Muster')],
      HEUTE,
    );
    expect(plan).toMatchObject({ art: 'anhaengen', vorgaenger: { ende_bisher: '2027-11-30', ende_neu: '2026-05-31' } });
    expect(plan.satz).toContain('(bisher 30.11.2027)');
  });

  it('laesst einen Vormieter stehen, der vorher ausgezogen ist', () => {
    const plan = planeZusammenlegung(
      { beginn: '2026-06-01', ende: null, mieter: 'Anna Beispiel' },
      [mv('x', '2019-01-01', '2026-03-31', 'Max Muster')],
      HEUTE,
    );
    expect(plan).toMatchObject({ art: 'anhaengen', vorgaenger: null, aendert: false });
  });

  it('beendet einen aelteren Vertrag vor dem juengeren, wenn der Wechsel nach dem Stichtag liegt', () => {
    const plan = planeZusammenlegung(
      { beginn: '2019-01-01', ende: null, mieter: 'Max Muster' },
      [mv('y', '2026-06-01', null, 'Anna Beispiel')],
      HEUTE,
    );
    // Der Vertrag nennt kein Ende, angelegt wird der spaetestmoegliche Tag.
    // Bis zum 2026-10-10 war das eine Aenderung, die die Bestaetigung brauchte
    // (ADR 0213, Punkt 5). Seit ADR 0336 ist es ein vorlaeufiges Ende: keine
    // Bestaetigung, und die Abrechnung fragt nach dem Auszugstag (#913).
    expect(plan).toMatchObject({
      art: 'anhaengen', ende: '2026-05-31', ende_gekuerzt: false, ende_vorlaeufig: true, aendert: false,
    });
    expect(plan.satz).toBe('Max Muster bis zum 31.05.2026, danach Anna Beispiel.');
  });

  it('fragt nicht, wenn der aeltere Vertrag schon vor dem Nachfolger endet', () => {
    const plan = planeZusammenlegung(
      { beginn: '2019-01-01', ende: '2025-12-31', mieter: 'Max Muster' },
      [mv('y', '2026-06-01', null, 'Anna Beispiel')],
      HEUTE,
    );
    expect(plan).toMatchObject({ art: 'anhaengen', ende: '2025-12-31', aendert: false });
  });

  it('kuerzt das gelesene Ende eines aelteren Vertrags und sagt es', () => {
    const plan = planeZusammenlegung(
      { beginn: '2024-01-01', ende: '2027-12-31', mieter: 'Max Muster' },
      [mv('y', '2026-06-01', null, 'Anna Beispiel')],
      HEUTE,
    );
    expect(plan).toMatchObject({ art: 'anhaengen', ende: '2026-05-31', ende_gekuerzt: true, aendert: true });
    expect(plan.satz).toContain('(der Vertrag nennt den 31.12.2027)');
  });

  it('legt einen aelteren Vertrag nur ab, wenn der Wechsel vor dem Stichtag liegt', () => {
    const plan = planeZusammenlegung(
      { beginn: '2015-01-01', ende: null, mieter: 'Max Muster' },
      [mv('y', '2020-04-01', null, 'Anna Beispiel')],
      HEUTE,
    );
    expect(plan).toMatchObject({ art: 'frueherer_vertrag', nachfolger_id: 'y' });
  });

  it('nimmt den Stichtag selbst als offen', () => {
    const plan = planeZusammenlegung(
      { beginn: '2015-01-01', ende: null, mieter: 'Max Muster' },
      [mv('y', '2025-01-01', null, 'Anna Beispiel')],
      HEUTE,
    );
    expect(plan).toMatchObject({ art: 'anhaengen', ende: '2024-12-31' });
  });

  it('meldet denselben Beginn als Befund: vermutlich derselbe Vertrag zweimal', () => {
    const plan = planeZusammenlegung(
      { beginn: '2024-01-01', ende: null, mieter: 'Max Muster' },
      [mv('x', '2024-01-01', null, 'Max Muster')],
      HEUTE,
    );
    expect(plan.art).toBe('ueberschneidung');
  });

  it('meldet eine Ueberschneidung mit einem weiteren aelteren als Befund', () => {
    const plan = planeZusammenlegung(
      { beginn: '2026-06-01', ende: null, mieter: 'Anna Beispiel' },
      [mv('a', '2018-01-01', null, 'Erste Person'), mv('b', '2022-01-01', null, 'Zweite Person')],
      HEUTE,
    );
    expect(plan.art).toBe('ueberschneidung');
  });

  it('beschreibt einen kommenden Mieter ohne ihn aktuell zu nennen', () => {
    const plan = planeZusammenlegung(
      { beginn: '2026-11-01', ende: null, mieter: 'Anna Beispiel' },
      [mv('x', '2019-01-01', null, 'Max Muster')],
      HEUTE,
    );
    expect(plan.satz).toBe('Vorher: Max Muster, bis zum 31.10.2026.');
  });
});

// --- ADR 0223 -----------------------------------------------------------------
//
// Die Faelle vom 2026-09-29, ohne Personenbezug nachgebaut: der alte und der
// neue Vertrag einer Dachgeschosswohnung; eine Mieterin, die im Haus umgezogen
// ist. Der Vertrag, der den Ort mit Stadtteil nennt und keine Postleitzahl,
// steht seit ADR 0228 in tests/anschrift.test.ts.

describe('Ein "n. Geschoss" neben dem gezaehlten OG ist kein Widerspruch (ADR 0223)', () => {
  it('zerlegt die Einheit vom 2026-09-29: "1 Geschoss mitte" mit der Etage "1. OG"', () => {
    expect(zerlegeLage('1 Geschoss mitte', '1. OG')).toMatchObject({ geschoss: 'OG1', seite: 'mitte' });
  });
  it('laesst das andere Feld sagen, wie gezaehlt ist', () => {
    expect(zerlegeLage('2. Geschoss', '1. OG')?.geschoss).toBe('OG1');
    expect(zerlegeLage('1. Geschoss', 'EG')?.geschoss).toBe('EG');
    expect(zerlegeLage('1. Geschoss', '2. OG')).toBeNull();
    // Zwei gezaehlte Geschosse widersprechen sich weiter.
    expect(zerlegeLage('EG links', '1. OG')).toBeNull();
  });
  it('macht die Einheit fuer einen spaeteren Vertrag wieder vorschlagbar', () => {
    const e = { id: 'og1', bezeichnung: '1 Geschoss mitte', etage: '1. OG' };
    expect(schlageWohnungVor('1. OG Mitte', null, [e])).toMatchObject({ einheit_id: 'og1' });
  });
  it('setzt "1. Geschoss" allein weiter nicht mit dem 1. OG gleich', () => {
    expect(gleicheLage(zerlegeLage('1. Geschoss')!, zerlegeLage('1. OG')!)).toBe(false);
  });
});

describe('Zwei Lagen widersprechen sich nicht (ADR 0223)', () => {
  const vereinbar = (a: string, b: string) => vereinbareLage(zerlegeLage(a)!, zerlegeLage(b)!);

  it('laesst eine genauere Fassung und eine Teilmenge zu', () => {
    expect(vereinbar('DG', 'DG mitte')).toBe(true);
    expect(vereinbar('links', 'links vorne')).toBe(true);
    expect(vereinbar('EG', 'Maisonette EG/1. OG')).toBe(true);
    expect(vereinbar('1. Geschoss', '1. OG')).toBe(true);
    expect(vereinbar('2. Geschoss', '1. OG')).toBe(true);
  });
  it('haelt verschiedene Werte auseinander', () => {
    expect(vereinbar('DG', '1. OG')).toBe(false);
    expect(vereinbar('EG links', 'EG rechts')).toBe(false);
    expect(vereinbar('SF li.', 'SF re.')).toBe(false);
    expect(vereinbar('WE 3', 'Whg. 3')).toBe(false);
    expect(vereinbar('3. Geschoss', '1. OG')).toBe(false);
  });
  it('sagt, ob beide ueberhaupt eine Achse nennen', () => {
    expect(nennenBeide(zerlegeLage('DG')!, zerlegeLage('DG mitte')!)).toBe(true);
    expect(nennenBeide(zerlegeLage('links')!, zerlegeLage('EG')!)).toBe(false);
  });
});

describe('Die Wohnung ueber Mieter und Zeitraum (ADR 0223)', () => {
  const mv = (id: string, beginn: string, ende: string | null, mieter: string): Mietzeit => ({ id, beginn, ende, mieter });
  const wohnung = (id: string, bezeichnung: string, etage: string | null, mietzeiten: Mietzeit[]): Wohnung =>
    ({ id, bezeichnung, etage, mietzeiten });

  // Das Haus vom 2026-09-29, erfunden besetzt: im Dachgeschoss seit Dezember
  // eine neue Mieterin, im ersten Stock seit November die Mieterin, die aus dem
  // Dachgeschoss heruntergezogen ist.
  const DG = wohnung('dg', 'DG Geschoss mitte', 'Dachgeschoss', [mv('neu', '2025-12-01', null, 'Berta Neu')]);
  const OG1 = wohnung('og1', '1 Geschoss mitte', '1. OG', [mv('umzug', '2025-11-01', null, 'Anna Meier')]);
  const alterVertrag = { lage: 'DG', etage: 'Dachgeschoss', beginn: '2023-05-15', ende: null };

  it('fuehrt einen alten Vertrag nicht an die Wohnung, in die dieselbe Person umgezogen ist', () => {
    // Anna Meier steht im alten Dachgeschossvertrag und im ersten Stock. Die
    // Lage "DG" widerspricht dem ersten Stock: kein Vorschlag dorthin.
    const v = schlageWohnungUeberMieterVor(alterVertrag, [DG, OG1], new Map([['umzug', 'Anna Meier']]));
    expect(v).toBeNull();
  });

  it('legt den alten Vertrag mit dem Auszug vor den Einzug der Nachfolgerin, ohne Rueckfrage', () => {
    // Waehlt der Vermieter die Dachgeschosswohnung und nennt den Auszug, endet
    // das Mietverhaeltnis dort, und kein Ende aendert sich.
    const plan = planeZusammenlegung(
      { beginn: '2023-05-15', ende: '2025-11-21', mieter: 'Anna Meier' }, DG.mietzeiten, '2026-09-29',
    );
    expect(plan).toMatchObject({ art: 'anhaengen', ende: '2025-11-21', ende_gekuerzt: false, vorgaenger: null, aendert: false });
  });

  it('erkennt einen frueheren Vertrag derselben Person in derselben Wohnung, auch bei anderer Lage', () => {
    const dg = wohnung('dg', 'DG Geschoss mitte', 'Dachgeschoss', [mv('jetzt', '2025-12-01', null, 'Anna Meier')]);
    const v = schlageWohnungUeberMieterVor(alterVertrag, [dg, OG1], new Map([['jetzt', 'Anna Meier']]));
    expect(v).toEqual({
      einheit_id: 'dg',
      zeichen: 'mieter',
      satz: 'Anna Meier steht in diesem Vertrag und hat in der Einheit „DG Geschoss mitte“ schon ein '
        + 'Mietverhältnis ab dem 01.12.2025. Ein früherer Vertrag dieser Einheit? '
        + 'Im Vertrag steht die Lage „DG, Dachgeschoss“.',
    });
  });

  it('erkennt aneinander anschliessende Zeitraeume in beide Richtungen', () => {
    const eg = wohnung('eg', 'EG links', null, [mv('vor', '2019-01-01', '2024-12-31', 'Max Muster')]);
    const spaeter = schlageWohnungUeberMieterVor(
      { lage: 'Erdgeschoss', etage: null, beginn: '2025-01-01', ende: null }, [eg, OG1], new Map(),
    );
    expect(spaeter).toMatchObject({ einheit_id: 'eg', zeichen: 'zeitraum' });
    expect(spaeter!.satz).toBe('Das Mietverhältnis von Max Muster in der Einheit „EG links“ endet am 31.12.2024, '
      + 'dieser Vertrag beginnt am Tag danach. Ein späterer Vertrag dieser Einheit? Im Vertrag steht die Lage „Erdgeschoss“.');

    const nach = wohnung('eg', 'EG links', null, [mv('nach', '2020-07-01', null, 'Max Muster')]);
    const frueher = schlageWohnungUeberMieterVor(
      { lage: 'EG', etage: null, beginn: '2012-03-01', ende: '2020-06-30' }, [nach], new Map(),
    );
    expect(frueher).toMatchObject({ einheit_id: 'eg', zeichen: 'zeitraum' });
    expect(frueher!.satz).toContain('Ein früherer Vertrag dieser Einheit?');
  });

  it('schlaegt nichts vor, wenn eine der beiden Lagen nicht lesbar ist', () => {
    // Der Fall aus der Durchsicht: der alte Dachgeschossvertrag mit einer Lage,
    // die der Katalog nicht kennt, und dieselbe Person im ersten Stock. Ohne
    // lesbare Lage laesst sich ein Widerspruch nicht ausschliessen.
    const unlesbar = { lage: 'Wohnung im Dach', etage: null, beginn: '2023-05-15', ende: null };
    expect(schlageWohnungUeberMieterVor(unlesbar, [DG, OG1], new Map([['umzug', 'Anna Meier']]))).toBeNull();
    expect(schlageWohnungUeberMieterVor({ ...unlesbar, lage: null }, [OG1], new Map([['umzug', 'Anna Meier']]))).toBeNull();
    const laden = wohnung('laden', 'Laden', null, [mv('l', '2019-01-01', '2024-12-31', 'Max Muster')]);
    expect(schlageWohnungUeberMieterVor({ lage: 'EG', etage: null, beginn: '2025-01-01', ende: null }, [laden], new Map())).toBeNull();
  });

  it('schlaegt nichts vor, wenn zwei Wohnungen passen oder die Lage widerspricht', () => {
    const a = wohnung('a', 'EG links', null, [mv('x', '2019-01-01', '2024-12-31', 'Max Muster')]);
    const b = wohnung('b', 'EG rechts', null, [mv('y', '2019-01-01', '2024-12-31', 'Erna Frueh')]);
    expect(schlageWohnungUeberMieterVor({ lage: 'EG', etage: null, beginn: '2025-01-01', ende: null }, [a, b], new Map())).toBeNull();
    expect(schlageWohnungUeberMieterVor({ lage: 'DG', etage: null, beginn: '2025-01-01', ende: null }, [a], new Map())).toBeNull();
  });

  it('waehlt nicht ueber die Person zwischen zwei Wohnungen, die die Lage beide zulaesst', () => {
    // Bis zur Durchsicht vom 2026-09-29 entschied hier die Person fuer "EG
    // rechts", obwohl der Zeitraum eher auf "EG links" zeigt. Das zweite
    // Zeichen bestaetigt, es waehlt nicht.
    const a = wohnung('a', 'EG links', null, [mv('x', '2019-01-01', '2024-12-31', 'Max Muster')]);
    const b = wohnung('b', 'EG rechts', null, [mv('y', '2025-06-01', null, 'Anna Meier')]);
    const v = schlageWohnungUeberMieterVor(
      { lage: 'EG', etage: null, beginn: '2025-01-01', ende: null }, [a, b], new Map([['y', 'Anna Meier']]),
    );
    expect(v).toBeNull();
  });

  it('laesst die Person vor dem Zeitraum gelten, wenn beide auf die eine Wohnung zeigen', () => {
    const dg = wohnung('dg', 'DG mitte', null, [
      mv('x', '2019-01-01', '2024-12-31', 'Max Muster'), mv('y', '2025-06-01', null, 'Anna Meier'),
    ]);
    const v = schlageWohnungUeberMieterVor(
      { lage: 'DG', etage: null, beginn: '2025-01-01', ende: null }, [dg, OG1], new Map([['y', 'Anna Meier']]),
    );
    expect(v).toMatchObject({ einheit_id: 'dg', zeichen: 'mieter' });
  });

  // Die beiden Faelle aus der Durchsicht vom 2026-09-29, in denen das Zeichen
  // bis dahin die falsche Wohnung waehlte.

  it('fuehrt einen alten Vertrag nicht an eine Einheit, die nur eine Nummer traegt (Fall A)', () => {
    // "Wohnung 1/2/3", Etage leer: die Lage "DG" nennt mit keiner eine
    // gemeinsame Achse. Anna Meier ist aus der Wohnung 3 (dem DG) in die
    // Wohnung 2 gezogen; ihr alter DG-Vertrag kommt nach.
    const w1 = wohnung('w1', 'Wohnung 1', null, [mv('m1', '2019-01-01', null, 'Max Muster')]);
    const w2 = wohnung('w2', 'Wohnung 2', null, [mv('m2', '2025-11-01', null, 'Anna Meier')]);
    const w3 = wohnung('w3', 'Wohnung 3', null, [mv('m3', '2025-12-01', null, 'Berta Neu')]);
    expect(schlageWohnungUeberMieterVor(alterVertrag, [w1, w2, w3], new Map([['m2', 'Anna Meier']]))).toBeNull();
    // Ebenso nur ueber den Zeitraum: ein "EG"-Vertrag ab dem Tag nach einem
    // Auszug in einer nummerierten Einheit, gleich auf welchem Geschoss sie liegt.
    const w9 = wohnung('w9', 'Wohnung 3', null, [mv('m9', '2015-01-01', '2024-12-31', 'Erna Frueh')]);
    expect(schlageWohnungUeberMieterVor(
      { lage: 'EG', etage: null, beginn: '2025-01-01', ende: null }, [w1, w9], new Map(),
    )).toBeNull();
    // Traegt die eine Einheit mit Nummer auch das Geschoss, zeigt die Person
    // dorthin, wo die Lage es zulaesst, und sonst nirgends hin.
    const w3dg = wohnung('w3', 'Wohnung 3', 'DG', [mv('m3', '2023-05-15', '2025-10-31', 'Anna Meier')]);
    const w2og = wohnung('w2', 'Wohnung 2', '1. OG', [mv('m2', '2025-11-01', null, 'Anna Meier')]);
    const personen = new Map([['m2', 'Anna Meier'], ['m3', 'Anna Meier']]);
    expect(schlageWohnungUeberMieterVor({ ...alterVertrag, beginn: '2021-03-01' }, [w3dg, w2og], personen))
      .toMatchObject({ einheit_id: 'w3', zeichen: 'mieter' });
  });

  it('fuehrt einen neuen Vertrag nicht an die alte Wohnung auf demselben Geschoss (Fall A2)', () => {
    // Anna Meier wohnte bis zum 31.12.2020 in "EG links" und hat ab dem
    // 01.01.2021 "EG rechts"; der neue Vertrag nennt nur "EG". Beide Einheiten
    // passen zur Lage, und Person wie Zeitraum zeigen auf die alte.
    const links = wohnung('links', 'EG links', null, [mv('a', '2015-01-01', '2020-12-31', 'Anna Meier')]);
    const rechts = wohnung('rechts', 'EG rechts', null, [mv('b', '2012-01-01', '2020-12-31', 'Otto Other')]);
    expect(schlageWohnungUeberMieterVor(
      { lage: 'EG', etage: null, beginn: '2021-01-01', ende: null }, [links, rechts], new Map([['a', 'Anna Meier']]),
    )).toBeNull();
  });

  it('schlaegt nichts vor, wenn die Person auf eine Einheit zeigt, die die Lage nicht ausschliesst', () => {
    // Die eine DG-Einheit schliesst an den Zeitraum an, aber Anna Meier wohnt in
    // einer Einheit ohne Geschoss. Zeichen gegen Zeichen: keiner.
    const dg = wohnung('dg', 'DG mitte', null, [mv('b', '2025-12-01', null, 'Berta Neu')]);
    const w2 = wohnung('w2', 'Wohnung 2', null, [mv('m2', '2025-11-01', null, 'Anna Meier')]);
    expect(schlageWohnungUeberMieterVor(
      { ...alterVertrag, ende: '2025-11-30' }, [dg, w2], new Map([['m2', 'Anna Meier']]),
    )).toBeNull();
    // Ohne die Person traegt der Zeitraum.
    expect(schlageWohnungUeberMieterVor({ ...alterVertrag, ende: '2025-11-30' }, [dg, w2], new Map()))
      .toMatchObject({ einheit_id: 'dg', zeichen: 'zeitraum' });
  });
});

describe('Der ausgezogene Mieter und der Stichtag (ADR 0223)', () => {
  const HEUTE = '2026-09-29';

  it('fragt nach einem Auszug am Stichtag oder danach, mit Begruendung und ohne Rechtsaussage', () => {
    const p = auszugspruefung('2025-11-21', HEUTE);
    expect(p.art).toBe('frage');
    expect(p.stichtag).toBe(stichtag(HEUTE));
    expect(p.satz).toBe('Der Auszug am 21.11.2025 fällt in die Zeit ab dem 01.01.2025; das Mietverhältnis liegt damit '
      + `noch in einem relevanten Zeitraum. ${AUSZUGSFRAGE}`);
    expect(auszugspruefung('2025-01-01', HEUTE).art).toBe('frage');
    expect(auszugspruefung(HEUTE, HEUTE).art).toBe('frage');
  });
  it('nimmt keinen Auszug nach heute an', () => {
    // Sonst liesse ein Nein einen laufenden Vertrag als frueheren ablegen.
    const p = auszugspruefung('2026-09-30', HEUTE);
    expect(p.art).toBe('zukunft');
    expect(p.satz).toBe('Der Auszug am 30.09.2026 liegt nach heute. „Mieter ausgezogen“ gilt nur für einen '
      + 'Auszug bis heute; ein künftiges Ende gehört ins Mietende.');
  });
  it('legt einen Vertrag ab, dessen Mieter vor dem Tag vor dem Stichtag ausgezogen ist', () => {
    const p = auszugspruefung('2024-12-30', HEUTE);
    expect(p).toMatchObject({ art: 'ablegen', stichtag: '2025-01-01' });
    expect(p.satz).toBe('Der Auszug am 30.12.2024 liegt vor dem 01.01.2025. '
      + 'Der Vertrag wird als früherer Mietvertrag abgelegt und nicht übernommen.');
    expect(auszugspruefung('2020-06-30', HEUTE).art).toBe('ablegen');
  });

  it('zieht dieselbe Grenze wie das Zusammenlegen: der Auszug gilt wie ein Einzug am Tag danach', () => {
    // Vormieter bis zum Tag vor dem Stichtag, Nachfolger ab dem Stichtag: in
    // beiden Wegen noch relevant. Bis zur Durchsicht vom 2026-09-29 legte der
    // Auszug am 31.12.2024 ab, waehrend der Einzug am 01.01.2025 uebernahm.
    const tag = stichtag(HEUTE);
    const vormieter = { beginn: '2015-01-01', ende: null, mieter: 'Max Muster' };
    expect(wechselVorStichtag(tag, HEUTE)).toBe(false);
    expect(wechselVorStichtag(tagDavor(tag), HEUTE)).toBe(true);

    expect(planeZusammenlegung(vormieter, [{ id: 'n', beginn: tag, ende: null, mieter: 'Anna Beispiel' }], HEUTE))
      .toMatchObject({ art: 'anhaengen', ende: '2024-12-31' });
    const p = auszugspruefung('2024-12-31', HEUTE);
    expect(p.art).toBe('frage');
    expect(p.satz).toBe('Der Auszug am 31.12.2024 ist der Tag vor dem 01.01.2025; der Wechsel fällt damit auf den '
      + `01.01.2025, und das Mietverhältnis liegt noch in einem relevanten Zeitraum. ${AUSZUGSFRAGE}`);

    // Einen Tag frueher: in beiden Wegen abgelegt.
    expect(planeZusammenlegung(vormieter, [{ id: 'n', beginn: '2024-12-31', ende: null, mieter: 'Anna Beispiel' }], HEUTE))
      .toMatchObject({ art: 'frueherer_vertrag', nachfolger_id: 'n' });
    expect(auszugspruefung('2024-12-30', HEUTE).art).toBe('ablegen');
  });
  it('meldet einen Auszug nach dem Einzug eines Nachfolgers als Ueberschneidung, nicht als frueheren Vertrag', () => {
    // Der Fall aus der Durchsicht vom 2026-09-29: Nachfolgerin seit dem
    // 01.06.2024, also vor dem Stichtag, und ein Auszug am 31.03.2025. Bis
    // dahin sagte die Uebernahme "ablegen" und die Ablage "uebernehmen".
    const nachfolgerin = [{ id: 'n', beginn: '2024-06-01', ende: null, mieter: 'Berta Neu' }];
    const mitAuszug = planeZusammenlegung(
      { beginn: '2015-01-01', ende: '2025-03-31', mieter: 'Max Muster', auszug: true }, nachfolgerin, HEUTE,
    );
    expect(mitAuszug).toEqual({
      art: 'ueberschneidung',
      satz: 'Der Auszug am 31.03.2025 liegt nach dem Einzug von Berta Neu am 01.06.2024. Prüfen Sie Auszug und Einheit.',
    });
    // Ein Ende, das nur der Vertrag nennt, bleibt beim Weg aus ADR 0213:
    // befristete Vertraege enden oft frueher, als gedruckt.
    expect(planeZusammenlegung({ beginn: '2015-01-01', ende: '2025-03-31', mieter: 'Max Muster' }, nachfolgerin, HEUTE))
      .toMatchObject({ art: 'frueherer_vertrag', nachfolger_id: 'n' });
    // Endet er vor dem Einzug, bleibt es der fruehere Vertrag.
    expect(planeZusammenlegung(
      { beginn: '2015-01-01', ende: '2024-05-31', mieter: 'Max Muster', auszug: true }, nachfolgerin, HEUTE,
    )).toMatchObject({ art: 'frueherer_vertrag', nachfolger_id: 'n' });

    // Nach dem Stichtag ebenso: der Auszug nach dem Einzug ist ein Befund und
    // wird nicht still gekuerzt; das gedruckte Ende wird gekuerzt wie bisher.
    const spaetere = [{ id: 'n', beginn: '2025-06-01', ende: null, mieter: 'Berta Neu' }];
    expect(planeZusammenlegung(
      { beginn: '2015-01-01', ende: '2025-08-31', mieter: 'Max Muster', auszug: true }, spaetere, HEUTE,
    )).toEqual({
      art: 'ueberschneidung',
      satz: 'Der Auszug am 31.08.2025 liegt nach dem Einzug von Berta Neu am 01.06.2025. Prüfen Sie Auszug und Einheit.',
    });
    expect(planeZusammenlegung({ beginn: '2015-01-01', ende: '2025-08-31', mieter: 'Max Muster' }, spaetere, HEUTE))
      .toMatchObject({ art: 'anhaengen', ende: '2025-05-31', ende_gekuerzt: true });
  });

  it('nennt ein Mietverhaeltnis beendet, dessen Ende vor heute liegt', () => {
    expect(istBeendet('2025-11-21', HEUTE)).toBe(true);
    expect(istBeendet(HEUTE, HEUTE)).toBe(false);
    expect(istBeendet(null, HEUTE)).toBe(false);
    expect(tagDanach('2024-02-28')).toBe('2024-02-29');
    expect(tagDanach('2025-12-31')).toBe('2026-01-01');
  });
});

describe('Eine Null zaehlt kein Geschoss (2026-10-05)', () => {
  it('liest "0. Dachgeschoss" als DG und "0. Etage" als EG', () => {
    expect(zerlegeLage('0. Dachgeschoss, rechts')).toMatchObject({ geschoss: 'DG', seite: 'rechts' });
    expect(zerlegeLage('DG Geschoss-rechts', 'Dachgeschoss')).toMatchObject({ geschoss: 'DG', seite: 'rechts' });
    expect(zerlegeLage('0. Etage links')).toMatchObject({ geschoss: 'EG', seite: 'links' });
    expect(zerlegeLage('DG Etage')).toMatchObject({ geschoss: 'DG' });
  });

  it('liest "Etage" mit Zahl hinter einem Geschoss weiter als Geschoss', () => {
    expect(zerlegeLage('EG Etage 1')).toMatchObject({ geschoss: 'EG+OG1' });
    expect(zerlegeLage('DG Etage 2')).toMatchObject({ geschoss: 'DG+OG2' });
    expect(zerlegeLage('EG + Etage 1')).toMatchObject({ geschoss: 'EG+OG1' });
    expect(zerlegeLage('DG Etage rechts')).toMatchObject({ geschoss: 'DG', seite: 'rechts' });
  });
});
