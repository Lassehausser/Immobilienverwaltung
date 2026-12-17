// Datenbankregeln, die der Server seit #630 selbst prueft, bevor er schreibt.
//
// Vorher kam jede davon erst als Absage der Datenbank an, und die ging als
// Serverfehler hinaus: "nicht bei Ihren Angaben". Ohne Datenbank, die
// Pruefungen sind reine Funktionen.

import { describe, expect, it } from 'vitest';
import {
  abrechnungsmaengel, praxismaengel,
  type AbrechnungPositionEingang, type AbrechnungUebernahmeeingabe,
  type PraxisUebernahmeeingabe, type PraxiszeileEingang,
} from '@/lib/server/eigene-abrechnung';
import { maengel, type BestaetigungEingang } from '@/lib/server/bestaetigen';

function position(ueber: Partial<AbrechnungPositionEingang> = {}): AbrechnungPositionEingang {
  return {
    kostenart_text: 'Müllbeseitigung',
    kostenart_code: 'muellbeseitigung',
    schluessel_text: 'Fläche',
    schluessel: 'wohnflaeche',
    grundanteil_hundertstel: null,
    gesamt_cent: 128_460,
    betrag_einheit_cent: 27_355,
    bezugsgroesse_text: '76,00 m2',
    ...ueber,
  };
}

function blatt(ueber: Partial<AbrechnungUebernahmeeingabe> = {}): AbrechnungUebernahmeeingabe {
  return {
    // Seit dem 2026-10-10 Pflicht (ADR 0206, Punkt 3; Issue #617).
    angesehen: true,
    objekt_id: 'haus-1',
    einheit_id: 'wohnung-1',
    zeitraum_von: '2024-01-01',
    zeitraum_bis: '2024-12-31',
    gesamtflaeche_hundertstel: 36_100,
    personen_gesamt_hundertstel: 558,
    einheiten_gesamt: 3,
    bezugsgroesse_einheit_hundertstel: 7_600,
    vorauszahlung_cent: 60_000,
    saldo_cent: 18_455,
    versandt_am: null,
    positionen: [position()],
    ...ueber,
  };
}

function zeile(ueber: Partial<PraxiszeileEingang> = {}): PraxiszeileEingang {
  return {
    kostenart_code: 'heizkosten',
    schluessel: 'wohnflaeche',
    grundanteil_hundertstel: 3_000,
    herkunft: 'eigene_abrechnung',
    quelle_beleg_id: 'blatt-1',
    begruendung: 'Steht so auf der Abrechnung 2024.',
    ...ueber,
  };
}

function praxis(ueber: Partial<PraxisUebernahmeeingabe> = {}): PraxisUebernahmeeingabe {
  return { jahr: 2024, zeilen: [zeile()], ...ueber };
}

function rechnung(): BestaetigungEingang {
  return {
    lieferant: 'Messdienst GmbH',
    rechnungsnummer: 'M-2024-1',
    rechnungsdatum: '2025-03-14',
    bruttobetrag_cent: 10_000,
    nettobetrag_cent: 10_000,
    positionen: [{
      kostenart_code: 'heizkosten',
      betrag_cent: 10_000,
      leistungszeitraum_von: '2024-01-01',
      leistungszeitraum_bis: '2024-12-31',
      umlageschluessel: 'externe_abrechnung',
      betraege_je_einheit: [
        { einheit_id: 'eg', betrag_cent: 4_000 },
        { einheit_id: 'og', betrag_cent: 6_000 },
      ],
    }],
  } as BestaetigungEingang;
}

describe('Grundanteil zwischen 0 und 100 Prozent (up_/eap_grundanteil_in_spanne)', () => {
  it('nimmt 0, 30 und 100 Prozent und einen leeren Grundanteil', () => {
    for (const g of [null, 0, 3_000, 10_000]) {
      expect(abrechnungsmaengel(blatt({ positionen: [position({ grundanteil_hundertstel: g })] }))).toEqual([]);
      expect(praxismaengel(praxis({ zeilen: [zeile({ grundanteil_hundertstel: g })] }))).toEqual([]);
    }
  });

  it('weist 150 Prozent und einen negativen Grundanteil mit Satz ab', () => {
    for (const g of [15_000, -100]) {
      expect(abrechnungsmaengel(blatt({ positionen: [position({ grundanteil_hundertstel: g })] })))
        .toEqual(['Zeile 1: der Grundanteil liegt zwischen 0 und 100 Prozent.']);
      expect(praxismaengel(praxis({ zeilen: [zeile({ grundanteil_hundertstel: g })] })).join(' '))
        .toContain('der Grundanteil liegt zwischen 0 und 100 Prozent.');
    }
  });
});

describe('Einheiten und Personen auf der eigenen Abrechnung (ea_einheiten_plausibel, ea_personen_nicht_negativ)', () => {
  it('weist 0 Einheiten und negative Personen ab', () => {
    expect(abrechnungsmaengel(blatt({ einheiten_gesamt: 0 })))
      .toEqual(['Die Zahl der Einheiten im Objekt ist mindestens 1.']);
    for (const personen of [-200, 558.5]) {
      expect(abrechnungsmaengel(blatt({ personen_gesamt_hundertstel: personen })))
        .toEqual(['Die Zahl der Personen im Objekt ist keine Zahl ab null mit höchstens zwei Nachkommastellen.']);
    }
  });

  it('laesst beide leer zu', () => {
    expect(abrechnungsmaengel(blatt({ einheiten_gesamt: null, personen_gesamt_hundertstel: null }))).toEqual([]);
  });
});

describe('Dieselbe Einheit zweimal an einer Rechnungszeile (kostenposition_einheit)', () => {
  it('nimmt zwei verschiedene Einheiten', () => {
    expect(maengel(rechnung())).toEqual([]);
  });

  it('weist dieselbe Einheit zweimal ab, bevor etwas geschrieben ist', () => {
    const e = rechnung();
    e.positionen[0].betraege_je_einheit = [
      { einheit_id: 'eg', betrag_cent: 4_000 },
      { einheit_id: 'eg', betrag_cent: 6_000 },
    ];
    expect(maengel(e).join(' ')).toContain('eine Einheit steht bei den Beträgen je Einheit zweimal.');
  });
});
