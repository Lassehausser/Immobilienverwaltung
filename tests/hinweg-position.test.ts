// Was ueber die Grenze geht, wenn ein Beleg bestaetigt wird.
//
// Die Wirkung von `klaerung_antwort` muss vor der Grenze im Schluessel
// ankommen: der Server rechnet mit dem Schluessel, den er bekommt. Gefunden am
// 2026-09-19 beim Abgleich der alten Erfassungsmaske gegen den Serverweg: der
// Mock wandte die Regel an, der echte Hinweg nicht.
//
// Bis zum 2026-10-07 ging die Antwort selbst nicht mit, sie hatte keine
// Spalte (ADR 0086). Seit ADR 0317 geht sie mit, unbeantwortet als null, und
// der Server speichert sie an der Zeile (#790).

import { describe, expect, it } from 'vitest';
import { alsPositionEingang, alsPruefung } from '@/app/anbindung/http';
import type { Kostenpositionseingabe } from '@/app/anbindung/typen';

const position = (teil: Partial<Kostenpositionseingabe>): Kostenpositionseingabe => ({
  kostenart_code: 'abrechnungsdienst',
  betrag_cent: 12_000,
  leistungszeitraum_von: '2025-01-01',
  leistungszeitraum_bis: '2025-12-31',
  umlageschluessel: 'wohnflaeche',
  einheit_id: null,
  klaerung_antwort: '',
  betraege_je_einheit: {},
  ...teil,
});

describe('alsPositionEingang', () => {
  it('schickt den gewaehlten Schluessel, solange keine Antwort ihn schlaegt', () => {
    expect(alsPositionEingang(position({})).umlageschluessel).toBe('wohnflaeche');
    expect(alsPositionEingang(position({ klaerung_antwort: 'umlagefaehig' })).umlageschluessel)
      .toBe('wohnflaeche');
  });

  it('macht aus "darf nicht umgelegt werden" den Schluessel nicht_umlagefaehig', () => {
    const p = alsPositionEingang(position({ klaerung_antwort: 'nicht_umlagefaehig' }));
    expect(p.umlageschluessel).toBe('nicht_umlagefaehig');
  });

  it('nimmt die Wohnung zurueck, wenn die Antwort eine Direktzuordnung schlaegt', () => {
    const p = alsPositionEingang(position({
      umlageschluessel: 'direktzuordnung',
      einheit_id: 'e1',
      klaerung_antwort: 'nicht_umlagefaehig',
    }));
    expect(p.umlageschluessel).toBe('nicht_umlagefaehig');
    expect(p.einheit_id).toBeNull();
  });

  it('nimmt die Betraege je Wohnung zurueck, wenn die Antwort eine externe Abrechnung schlaegt', () => {
    const p = alsPositionEingang(position({
      umlageschluessel: 'externe_abrechnung',
      betraege_je_einheit: { e1: 7_000, e2: 5_000 },
      klaerung_antwort: 'nicht_umlagefaehig',
    }));
    expect(p.umlageschluessel).toBe('nicht_umlagefaehig');
    expect(p.betraege_je_einheit).toEqual([]);
  });

  it('laesst Wohnung und Betraege stehen, wo sie hingehoeren', () => {
    expect(alsPositionEingang(position({ umlageschluessel: 'direktzuordnung', einheit_id: 'e1' })).einheit_id)
      .toBe('e1');
    expect(alsPositionEingang(position({
      umlageschluessel: 'externe_abrechnung',
      betraege_je_einheit: { e1: 7_000, e2: 5_000 },
    })).betraege_je_einheit).toEqual([
      { einheit_id: 'e1', betrag_cent: 7_000 },
      { einheit_id: 'e2', betrag_cent: 5_000 },
    ]);
  });

  it('schickt die Antwort auf die Rueckfrage mit (ADR 0317)', () => {
    expect(alsPositionEingang(position({ klaerung_antwort: 'umlagefaehig' })).klaerung_antwort)
      .toBe('umlagefaehig');
    expect(alsPositionEingang(position({ klaerung_antwort: 'nicht_umlagefaehig' })).klaerung_antwort)
      .toBe('nicht_umlagefaehig');
  });

  it('schickt eine unbeantwortete Rueckfrage als null, nicht als leeren Text', () => {
    expect(alsPositionEingang(position({ klaerung_antwort: '' })).klaerung_antwort).toBeNull();
  });
});

// Der Rueckweg derselben Grenze. Der Server nennt Hindernisse als Befunde
// (ADR 0049), die Seiten fuehren sie als Saetze. Unuebersetzt durchgereicht
// stuende ein Objekt, wo die Seite einen Satz zeigt.
describe('alsPruefung', () => {
  const rest = {} as Omit<Parameters<typeof alsPruefung>[0], 'hindernisse'>;

  it('macht aus jedem Hindernis einen Satz', () => {
    const p = alsPruefung({
      ...rest,
      hindernisse: [
        { art: 'keine_rechnung' },
        { art: 'beleg_ungeprueft', beleg: 'b1', lieferant: 'Gasversorger' },
        { art: 'beleg_ungeprueft', beleg: 'b2', lieferant: null },
        { art: 'keine_wohnflaeche', einheiten: ['e1', 'e2'] },
      ],
    });
    expect(p.hindernisse.every((h) => typeof h === 'string')).toBe(true);
    expect(p.hindernisse[1]).toMatch(/^Gasversorger: noch nicht als geprüft gespeichert/);
    expect(p.hindernisse[2]).toMatch(/^Eine Rechnung: /);
    expect(p.hindernisse[3]).toContain('bei 2 Einheiten');
  });

  it('nennt dem Vermieter keine Kennung', () => {
    const p = alsPruefung({
      ...rest,
      hindernisse: [{ art: 'keine_vorauszahlung', mietverhaeltnis: '7f3c9a52-0000-4000-8000-000000000001' }],
    });
    expect(p.hindernisse[0]).not.toContain('7f3c9a52');
  });
});
