// Messdienstbetraege je Nutzungszeitraum statt nur je Wohnung (ADR 0291,
// Issue #668).
//
// Zieht ein Mieter am 30.06. aus und der Messdienst weist nach der
// Zwischenablesung 700 Euro fuer ihn und 300 Euro fuer den Nachmieter aus,
// teilte das System die 1.000 Euro der Wohnung bisher nach Tagen: 495,89 und
// 504,10 Euro (181 und 184 von 365 Tagen; im Wunsch stand 497,26 und 502,74).
// Jetzt traegt jeder, was auf dem Blatt steht.
//
// Drei Ebenen: die Teilung im Rechenkern (rein), die Pruefung beim Bestaetigen
// (rein) und der Anschluss an `ladeUndRechne` gegen einen Nachbau der
// Datenbank.

import { describe, expect, it } from 'vitest';
import { verteileAufZeiten, verteileNachNutzung } from '@/lib/abrechnung/zeit';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import { nutzungsmaengel } from '@/lib/server/bestaetigen';
import type { Angemeldet } from '@/lib/server/supabase';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };
const ALT = { id: 'alt', von: '2020-01-01', bis: '2025-06-30' };
const NEU = { id: 'neu', von: '2025-07-01', bis: '9999-12-31' };

describe('Der Rechenkern teilt nach den Betraegen des Messdienstes', () => {
  it('gibt jedem Mieter seinen Betrag, nicht den Anteil nach Tagen', () => {
    const v = verteileNachNutzung([
      { von: '2025-01-01', bis: '2025-06-30', betragCent: 70_000 },
      { von: '2025-07-01', bis: '2025-12-31', betragCent: 30_000 },
    ], JAHR, [ALT, NEU]);
    expect(v.mietverhaeltnisIds).toEqual(['alt', 'neu']);
    expect(v.anteile).toEqual([70_000, 30_000]);
    expect(v.rest).toBe(0);
  });

  it('nach Tagen waeren es 495,89 und 504,10 Euro', () => {
    expect(verteileAufZeiten(100_000, JAHR, [ALT, NEU]).anteile).toEqual([49_589, 50_410]);
  });

  it('gibt einem Mieter den ganzen Betrag seines Zeitraums, auch wenn der vor dem Abrechnungsjahr beginnt', () => {
    // Heizperiode 01.10.2024 bis 30.09.2025, Auszug am 30.06.2025.
    const v = verteileNachNutzung([
      { von: '2024-10-01', bis: '2025-06-30', betragCent: 80_000 },
      { von: '2025-07-01', bis: '2025-09-30', betragCent: 5_000 },
    ], JAHR, [ALT, NEU]);
    expect(v.anteile).toEqual([80_000, 5_000]);
    expect(v.rest).toBe(0);
  });

  it('laesst einen Betrag fuer einen leeren Zeitraum beim Vermieter', () => {
    const v = verteileNachNutzung([
      { von: '2025-01-01', bis: '2025-06-30', betragCent: 70_000 },
      { von: '2025-07-01', bis: '2025-07-31', betragCent: 2_000 },
      { von: '2025-08-01', bis: '2025-12-31', betragCent: 28_000 },
    ], JAHR, [ALT, { id: 'neu', von: '2025-08-01', bis: '9999-12-31' }]);
    expect(v.anteile).toEqual([70_000, 28_000]);
    expect(v.rest).toBe(2_000);
  });

  it('teilt einen Zeitraum, den zwei Mietverhaeltnisse beruehren, unter ihnen nach Tagen', () => {
    // Der Messdienst hat nicht genau am Auszug abgelesen.
    const v = verteileNachNutzung([{ von: '2025-06-01', bis: '2025-07-31', betragCent: 6_100 }], JAHR, [ALT, NEU]);
    expect(v.anteile).toEqual([3_000, 3_100]);
    expect(v.rest).toBe(0);
  });
});

describe('Die Pruefung der Nutzungszeitraeume beim Bestaetigen', () => {
  const e = (von: string | null, bis: string | null, einheit = 'og') => ({ einheit_id: einheit, nutzung_von: von, nutzung_bis: bis });

  it('laesst eine Wohnung einmal ohne Zeitraum durch, wie bisher', () => {
    expect(nutzungsmaengel([e(null, null), e(null, null, 'eg')])).toEqual([]);
  });

  it('laesst dieselbe Wohnung je Nutzungszeitraum durch', () => {
    expect(nutzungsmaengel([e('2025-01-01', '2025-06-30'), e('2025-07-01', '2025-12-31')])).toEqual([]);
  });

  it('weist dieselbe Wohnung zweimal ohne Zeitraum ab', () => {
    expect(nutzungsmaengel([e(null, null), e(null, null)]).join(' ')).toContain('zweimal');
  });

  it('weist dieselbe Wohnung einmal mit und einmal ohne Zeitraum ab', () => {
    expect(nutzungsmaengel([e(null, null), e('2025-07-01', '2025-12-31')]).join(' ')).toContain('zweimal');
  });

  it('weist sich ueberschneidende Zeitraeume ab', () => {
    expect(nutzungsmaengel([e('2025-01-01', '2025-07-01'), e('2025-07-01', '2025-12-31')]).join(' '))
      .toContain('überschneiden');
  });

  it('weist einen halben, einen verdrehten und einen falsch geschriebenen Zeitraum ab', () => {
    expect(nutzungsmaengel([e('2025-01-01', null)]).join(' ')).toContain('Beginn und Ende');
    expect(nutzungsmaengel([e('2025-06-30', '2025-01-01')]).join(' ')).toContain('vor seinem Beginn');
    expect(nutzungsmaengel([e('30.06.2025', '2025-12-31')]).join(' ')).toContain('kein Datum');
    // Den 30. Februar gibt es nicht; vorher rollte Date.parse ihn auf den 2. Maerz.
    expect(nutzungsmaengel([e('2025-02-30', '2025-12-31')]).join(' ')).toContain('kein Datum');
  });
});

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Liest nur. Wie in tests/abrechnung-vorrang.test.ts. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        or: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: zeilen, error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

function haus(jeEinheit: Zeile[]): Record<string, Zeile[]> {
  return {
    objekt: [{ id: 'haus', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung' }],
    einheit: [{ id: 'og', objekt_id: 'haus', bezeichnung: 'OG links', wohnflaeche_m2: '64.5', miteigentumsanteil: null }],
    mietverhaeltnis: [
      { id: 'alt', einheit_id: 'og', beginn: '2020-01-01', ende: '2025-06-30', beleg_id: null },
      { id: 'neu', einheit_id: 'og', beginn: '2025-07-01', ende: null, beleg_id: null },
    ],
    vorauszahlung_zeitraum: [
      { id: 'vz-alt', mietverhaeltnis_id: 'alt', gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null, betriebskosten_cent: 0, heizkosten_cent: 8_000 },
      { id: 'vz-neu', mietverhaeltnis_id: 'neu', gueltig_ab: '2025-07-01', gueltig_ab_fruehestens: null, betriebskosten_cent: 0, heizkosten_cent: 8_000 },
    ],
    zahlung: vollstaendigGezahlt(['alt', 'neu']),
    personenzahl_zeitraum: [],
    mietverhaeltnis_mieter: [],
    beleg: [{
      id: 'md', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'messdienstabrechnung',
      bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Messdienst', rechnungsdatum: '2026-02-15',
      zahlungsdatum: null, bruttobetrag_cent: 100_000, automatisch_uebernommen_am: null, erstellt_am: 'md',
    }],
    kostenposition: [{
      id: 'heiz', beleg_id: 'md', objekt_id: 'haus', kostenart_id: 'heizung', betrag_cent: 100_000,
      leistungszeitraum_von: JAHR.von, leistungszeitraum_bis: JAHR.bis, umlageschluessel: 'externe_abrechnung',
      einheit_id: null,
    }],
    kostenposition_einheit: jeEinheit,
    kostenart: [{ id: 'heizung', code: 'heizung', bezeichnung: 'Heizkosten', benutzer_id: null }],
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  };
}

function anteile(befund: Awaited<ReturnType<typeof ladeUndRechne>>): Record<string, number> {
  if (!befund.ok) throw new Error(JSON.stringify(befund.gruende));
  return Object.fromEntries(befund.abrechnung.jeMietverhaeltnis.map((m) => [m.mietverhaeltnisId, m.summeCent]));
}

describe('Angeschlossen: die Abrechnung rechnet mit den Betraegen je Mieter', () => {
  it('700 Euro beim alten, 300 Euro beim neuen Mieter', async () => {
    const befund = await ladeUndRechne(datenbank(haus([
      { id: 'j1', kostenposition_id: 'heiz', einheit_id: 'og', betrag_cent: 70_000, nutzung_von: '2025-01-01', nutzung_bis: '2025-06-30' },
      { id: 'j2', kostenposition_id: 'heiz', einheit_id: 'og', betrag_cent: 30_000, nutzung_von: '2025-07-01', nutzung_bis: '2025-12-31' },
    ])), 'haus', 2025);
    expect(anteile(befund)).toEqual({ alt: 70_000, neu: 30_000 });
    expect(befund.ok && befund.hinweise_abrechnung?.map((h) => h.art)).toEqual([]);
  });

  it('ohne Zeitraum wie bisher nach Tagen, und mit Hinweis', async () => {
    const befund = await ladeUndRechne(datenbank(haus([
      { id: 'j1', kostenposition_id: 'heiz', einheit_id: 'og', betrag_cent: 100_000, nutzung_von: null, nutzung_bis: null },
    ])), 'haus', 2025);
    expect(anteile(befund)).toEqual({ alt: 49_589, neu: 50_410 });
    if (!befund.ok) return;
    expect(befund.hinweise_abrechnung).toEqual([expect.objectContaining({
      art: 'messdienst_nach_tagen', position_id: 'heiz', beleg_id: 'md', einheit_id: 'og',
      betrag_cent: 100_000, mietverhaeltnis_ids: ['alt', 'neu'],
    })]);
  });
});
