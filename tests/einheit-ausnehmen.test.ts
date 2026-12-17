// Einheiten von einer Kostenart ausnehmen und „Nach Anzahl“ am Server.
// ADR 0510, Issue #1763. Ohne Datenbank; Kennungen erfunden (ADR 0018).

import { describe, expect, it } from 'vitest';
import { ausnahmenAus, anzahlbezeichnungAus, maengelMitKennung, wasGeaendert, type BestaetigungEingang } from '@/lib/server/bestaetigen';
import { zuletztJeKostenart } from '@/lib/server/schluesselvorlage';
import { vorgabeDerZeile } from '@/lib/server/abrechnung';
import { formePositionen } from '@/lib/server/belege';

const OG = '00000000-0000-4000-8000-0000000000e1';
const DG = '00000000-0000-4000-8000-0000000000e2';
const WERKSTATT = '00000000-0000-4000-8000-0000000000e3';

const eingang = (p: Record<string, unknown>): BestaetigungEingang => ({
  lieferant: 'Stadt', rechnungsdatum: '2026-03-01', bruttobetrag_cent: 35_460,
  positionen: [{
    kostenart_code: 'muellabfuhr', betrag_cent: 35_460, leistungszeitraum_von: '2025-10-01', leistungszeitraum_bis: '2026-09-30',
    umlageschluessel: 'personen', ...p,
  }],
} as BestaetigungEingang);
const kennungen = (e: BestaetigungEingang) => maengelMitKennung(e).map((m) => m.kennung);

describe('Übernehmen mit herausgenommenen Einheiten (ADR 0510)', () => {
  it('nimmt die Werkstatt beim Müll nach Personen an', () => {
    expect(kennungen(eingang({ ohne_einheiten: [WERKSTATT] }))).toEqual([]);
  });

  it('weist das Herausnehmen bei einer Direktzuordnung ab', () => {
    expect(kennungen(eingang({ umlageschluessel: 'direktzuordnung', einheit_id: DG, ohne_einheiten: [WERKSTATT] })))
      .toContain('ohne_einheiten_nur_nach_groesse');
  });

  it('weist eine Liste ab, die keine ist', () => {
    expect(kennungen(eingang({ ohne_einheiten: 'werkstatt' }))).toContain('ohne_einheiten_ungeformt');
  });

  it('nimmt „Was wird gezählt?“ nur neben Anteilen an', () => {
    expect(kennungen(eingang({
      umlageschluessel: 'direktzuordnung', anteile_bezeichnung: 'Rauchwarnmelder',
      anteile_je_einheit: [{ einheit_id: DG, anteil: 2 }, { einheit_id: OG, anteil: 3 }, { einheit_id: WERKSTATT, anteil: 0 }],
    }))).toEqual([]);
    expect(kennungen(eingang({ anteile_bezeichnung: 'Rauchwarnmelder' }))).toContain('anteile_bezeichnung_ungueltig');
    expect(kennungen(eingang({
      umlageschluessel: 'direktzuordnung', anteile_bezeichnung: 'x'.repeat(61),
      anteile_je_einheit: [{ einheit_id: DG, anteil: 2 }, { einheit_id: OG, anteil: 3 }],
    }))).toContain('anteile_bezeichnung_ungueltig');
  });

  it('sortiert, entdoppelt und trimmt', () => {
    expect(ausnahmenAus({ ohne_einheiten: [WERKSTATT, OG, WERKSTATT] })).toEqual([OG, WERKSTATT]);
    expect(anzahlbezeichnungAus({ anteile_bezeichnung: '  Rauchwarnmelder ' })).toBe('Rauchwarnmelder');
    expect(anzahlbezeichnungAus({ anteile_bezeichnung: '   ' })).toBeNull();
  });

  it('erkennt eine neu herausgenommene Einheit als Änderung', () => {
    const vorher = eingang({});
    const nachher = eingang({ ohne_einheiten: [WERKSTATT] });
    expect(wasGeaendert(vorher, nachher)).not.toBe('nichts');
    expect(wasGeaendert(nachher, eingang({ ohne_einheiten: [WERKSTATT] }))).toBe('nichts');
  });
});

describe('Lesen für Rechnung und Maske (ADR 0510)', () => {
  const daten = {
    jeNach: new Map(), jeNutzung: new Map(), anteileNach: new Map([['p2', { [DG]: 2, [OG]: 3 }]]),
    ausAbrechnung: new Map(), mengeJeEinheit: {}, mengeJeNutzung: {}, einheitIds: new Set([OG, DG, WERKSTATT]),
  };

  it('gibt dem Kern die Ausnahmen und lässt eine entfernte Einheit weg', () => {
    const v = vorgabeDerZeile({ id: 'p1', umlageschluessel: 'personen', einheit_id: null, ohne_einheiten: [WERKSTATT, 'entfernt'] }, daten);
    expect(v.ohneEinheiten).toEqual([WERKSTATT]);
  });

  it('gibt dem Kern, was gezählt wird, nur neben Anteilen', () => {
    expect(vorgabeDerZeile({ id: 'p2', umlageschluessel: 'direktzuordnung', einheit_id: null, anteile_bezeichnung: 'Rauchwarnmelder' }, daten)
      .anteileBezeichnung).toBe('Rauchwarnmelder');
    expect(vorgabeDerZeile({ id: 'p3', umlageschluessel: 'direktzuordnung', einheit_id: DG, anteile_bezeichnung: 'Rauchwarnmelder' }, daten)
      .anteileBezeichnung).toBeUndefined();
  });

  it('gibt dem Kern kein Wort neben Anteilen aus der eigenen Abrechnung (#1768)', () => {
    const ausAbrechnung = { ...daten, ausAbrechnung: new Map([['p2', true]]) };
    expect(vorgabeDerZeile({ id: 'p2', umlageschluessel: 'direktzuordnung', einheit_id: null, anteile_bezeichnung: 'Rauchwarnmelder' }, ausAbrechnung)
      .anteileBezeichnung).toBeUndefined();
  });

  it('gibt der Maske beides zurück', () => {
    const [p] = formePositionen([{
      id: 'p1', beleg_id: 'b', kostenart_id: 'k', betrag_cent: 35_460, leistungszeitraum_von: '2025-10-01',
      leistungszeitraum_bis: '2026-09-30', umlageschluessel: 'personen', einheit_id: null, ohne_einheiten: [WERKSTATT],
    }], [{ id: 'k', code: 'muellabfuhr' }], []).get('b')!;
    expect(p.ohne_einheiten).toEqual([WERKSTATT]);
    expect(p.anteile_bezeichnung).toBeNull();
  });
});

describe('Im nächsten Jahr vorbelegt (ADR 0510, Punkt 4)', () => {
  const codeNach = new Map([['k-muell', 'muellabfuhr'], ['k-rwm', 'rauchwarnmelder_wartung']]);
  const einheiten = new Set([OG, DG, WERKSTATT]);

  it('nimmt je Kostenart die jüngste Rechnung', () => {
    const z = zuletztJeKostenart([
      { kostenart_id: 'k-muell', leistungszeitraum_bis: '2025-09-30', ohne_einheiten: [], anteile_bezeichnung: null },
      { kostenart_id: 'k-muell', leistungszeitraum_bis: '2026-09-30', ohne_einheiten: [WERKSTATT], anteile_bezeichnung: null },
      { kostenart_id: 'k-rwm', leistungszeitraum_bis: '2026-09-30', ohne_einheiten: [], anteile_bezeichnung: 'Rauchwarnmelder' },
    ], codeNach, einheiten);
    expect(z.get('muellabfuhr')).toEqual({ ohne_einheiten: [WERKSTATT], anteile_bezeichnung: null });
    expect(z.get('rauchwarnmelder_wartung')).toEqual({ ohne_einheiten: [], anteile_bezeichnung: 'Rauchwarnmelder' });
  });

  it('belegt nichts vor, wenn die jüngste nichts herausnimmt, oder nur eine entfernte Einheit', () => {
    const z = zuletztJeKostenart([
      { kostenart_id: 'k-muell', leistungszeitraum_bis: '2025-09-30', ohne_einheiten: [WERKSTATT], anteile_bezeichnung: null },
      { kostenart_id: 'k-muell', leistungszeitraum_bis: '2026-09-30', ohne_einheiten: [], anteile_bezeichnung: null },
      { kostenart_id: 'k-rwm', leistungszeitraum_bis: '2026-09-30', ohne_einheiten: ['entfernt'], anteile_bezeichnung: null },
    ], codeNach, einheiten);
    expect(z.size).toBe(0);
  });
});
