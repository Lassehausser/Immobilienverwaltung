// Woher die Vorauszahlung stammt (#919, #1150): Vertrag, eigene Abrechnung,
// Schreiben oder Eingabe. Die Regel rein, dazu die Stufen am Mietverhaeltnis
// gegen den Nachbau der Datenbank.

import { describe, expect, it } from 'vitest';
import {
  herkunftDerVorauszahlung, herkunftImZeitraum, stufenAusAbrechnungen,
} from '../lib/vorauszahlungsherkunft.ts';
import { stufenAusEigenenAbrechnungen } from '../lib/server/vorauszahlungsherkunft.ts';
import { ladeObjektbaeume } from '../lib/server/stammdaten.ts';
import { Nachbau, NUTZER } from '../lib/server/__tests__/nachbau-datenbank.ts';
import type { Vorauszahlungsstufenherkunft } from '../lib/vertrag.ts';

const ABRECHNUNG = { beleg_id: 'bka', jahr: '2024/2025' };

describe('Die Herkunft einer Stufe', () => {
  it('nennt Vertrag auch fuer einen berichtigten Lesefehler', () => {
    expect(herkunftDerVorauszahlung({ art: 'vertrag', datum: null }, null)).toBe('vertrag');
    expect(herkunftDerVorauszahlung({ art: 'lesefehler', datum: null }, null)).toBe('vertrag');
  });

  it('unterscheidet ein Schreiben von einer eigenen Abrechnung', () => {
    expect(herkunftDerVorauszahlung({ art: 'schreiben', datum: '2025-06-20' }, null)).toBe('schreiben');
    expect(herkunftDerVorauszahlung({ art: 'schreiben', datum: '2025-06-20' }, ABRECHNUNG)).toBe('abrechnung');
  });

  it('nennt eine Eingabe von Hand Eingabe, und ohne Herkunft nichts', () => {
    expect(herkunftDerVorauszahlung({ art: 'hand', datum: '2026-10-08' }, null)).toBe('eingabe');
    expect(herkunftDerVorauszahlung(undefined, null)).toBeNull();
  });

  it('nimmt aus den Anpassungen nur die, deren Dokument eine eigene Abrechnung ist', () => {
    const je = stufenAusAbrechnungen([
      { mietverhaeltnis_id: 'mv', gilt_ab: '2025-08-01', beleg_id: 'bka' },
      { mietverhaeltnis_id: 'mv', gilt_ab: '2024-01-01', beleg_id: 'schreiben' },
      { mietverhaeltnis_id: 'mv', gilt_ab: '2023-01-01', beleg_id: null },
    ], new Map([['bka', '2024/2025']]));
    expect([...je]).toEqual([['mv|2025-08-01', ABRECHNUNG]]);
  });
});

describe('Die Herkunft im Abrechnungszeitraum', () => {
  const stufe = (gueltig_ab: string, herkunft: Vorauszahlungsstufenherkunft['herkunft']): Vorauszahlungsstufenherkunft =>
    ({ gueltig_ab, herkunft, aus_abrechnung: herkunft === 'abrechnung' ? ABRECHNUNG : null });
  const zeitraum = { von: '2025-03-01', bis: '2026-02-28' };

  it('ist die eine Herkunft, wenn alle Stufen im Zeitraum sie teilen', () => {
    const r = herkunftImZeitraum([stufe('2020-03-01', 'vertrag')], { von: '2020-03-01', bis: null }, zeitraum);
    expect(r).toEqual({ herkunft: 'vertrag', stufen: [stufe('2020-03-01', 'vertrag')] });
  });

  it('ist gemischt, wenn im Zeitraum die Abrechnung die Vertragsstufe abloest (Fall aus #919: ab 08.2025 240 EUR)', () => {
    const r = herkunftImZeitraum(
      [stufe('2020-03-01', 'vertrag'), stufe('2025-08-01', 'abrechnung')], { von: '2020-03-01', bis: null }, zeitraum,
    );
    expect(r.herkunft).toBe('gemischt');
    expect(r.stufen.map((s) => [s.gueltig_ab, s.herkunft])).toEqual([['2020-03-01', 'vertrag'], ['2025-08-01', 'abrechnung']]);
  });

  it('zaehlt nur Stufen, die die Mietzeit im Zeitraum beruehren', () => {
    // Die Vertragsstufe endet vor dem Zeitraum; im Zeitraum gilt nur die Eingabe.
    const r = herkunftImZeitraum(
      [stufe('2020-03-01', 'vertrag'), stufe('2025-03-01', 'eingabe'), stufe('2026-06-01', 'schreiben')],
      { von: '2020-03-01', bis: null }, zeitraum,
    );
    expect(r).toMatchObject({ herkunft: 'eingabe', stufen: [{ gueltig_ab: '2025-03-01' }] });
    // Ein Mietverhaeltnis, das vor dem Zeitraum endet, hat dort keine.
    expect(herkunftImZeitraum([stufe('2020-03-01', 'vertrag')], { von: '2020-03-01', bis: '2024-12-31' }, zeitraum))
      .toEqual({ herkunft: null, stufen: [] });
  });

  it('ist unbekannt, wenn eine Stufe im Zeitraum keine Herkunft hat', () => {
    expect(herkunftImZeitraum([stufe('2020-03-01', null)], { von: '2020-03-01', bis: null }, zeitraum).herkunft).toBeNull();
  });
});

describe('Am Server, gegen den Nachbau', () => {
  function bestand(): Nachbau {
    const db = new Nachbau();
    db.tabellen.beleg.push(
      { id: 'bka', teil_von: null, seite: 1, dokumentart: 'eigene_abrechnung', benutzer_id: NUTZER },
      { id: 'brief', teil_von: null, seite: 1, dokumentart: 'mieterhoehung', benutzer_id: NUTZER },
    );
    db.tabellen.eigene_abrechnung = [{ beleg_id: 'bka', objekt_id: 'o', einheit_id: null, zeitraum_von: '2024-03-01', zeitraum_bis: '2025-02-28' }];
    db.tabellen.objekt = [{ id: 'o', bezeichnung: 'Musterweg 12', ist_weg: null }];
    db.tabellen.einheit = [{ id: 'e', objekt_id: 'o', bezeichnung: 'EG', wird_vermietet: true, etage: null }];
    db.tabellen.mietverhaeltnis = [{ id: 'mv', einheit_id: 'e', beginn: '2020-03-01', ende: null }];
    db.tabellen.vorauszahlung_zeitraum = [
      { id: 'v1', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-03-01', gueltig_bis: '2023-12-31', betriebskosten_cent: 15_000, heizkosten_cent: 0, herkunft: 'vertrag', erstellt_am: '2026-10-08T10:00:00Z' },
      { id: 'v2', mietverhaeltnis_id: 'mv', gueltig_ab: '2024-01-01', gueltig_bis: '2025-07-31', betriebskosten_cent: 20_000, heizkosten_cent: 0, herkunft: 'schreiben', erstellt_am: '2026-10-08T10:00:00Z' },
      { id: 'v3', mietverhaeltnis_id: 'mv', gueltig_ab: '2025-08-01', gueltig_bis: null, betriebskosten_cent: 24_000, heizkosten_cent: 0, herkunft: 'schreiben', erstellt_am: '2026-10-08T10:00:00Z' },
    ];
    db.tabellen.mietanpassung = [
      { id: 'a1', mietverhaeltnis_id: 'mv', gilt_ab: '2024-01-01', beleg_id: 'brief', schreiben_datum: '2023-10-01', ausgang: 'gilt' },
      { id: 'a2', mietverhaeltnis_id: 'mv', gilt_ab: '2025-08-01', beleg_id: 'bka', schreiben_datum: '2025-06-20', ausgang: 'gilt' },
    ];
    return db;
  }

  it('findet die Stufe aus der eigenen Abrechnung, mit deren Jahr', async () => {
    const db = bestand();
    const je = await stufenAusEigenenAbrechnungen(db.als(), db.tabellen.mietanpassung as never);
    expect([...je]).toEqual([['mv|2025-08-01', { beleg_id: 'bka', jahr: '2024/2025' }]]);
  });

  it('nennt sie an der Stufe im Objektbaum, das Schreiben nicht', async () => {
    const db = bestand();
    const liste = await ladeObjektbaeume(db.als());
    if (!liste.ok) throw new Error(`Absage: ${JSON.stringify(liste)}`);
    const mv = liste.objekte[0].einheiten[0].mietverhaeltnisse[0];
    expect(mv.vorauszahlungen.map((v) => [v.gueltig_ab, v.herkunft?.art, v.aus_abrechnung])).toEqual([
      ['2020-03-01', 'vertrag', null],
      ['2024-01-01', 'schreiben', null],
      ['2025-08-01', 'schreiben', { beleg_id: 'bka', jahr: '2024/2025' }],
    ]);
  });
});
