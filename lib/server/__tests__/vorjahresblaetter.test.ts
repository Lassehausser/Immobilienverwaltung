// Was der Server als Vorjahr eines Hauses liest (ADR 0525, Punkt 1, #1744):
// uebernommene Abrechnungen mit ihren gespeicherten Zeilen, bloss gelesene mit
// bekanntem Haus aus ihrer Lesung. Die Datenbank ist ein kleiner Nachbau im
// Speicher, nur lesend.

import { describe, expect, it } from 'vitest';
import { vorjahresblaetter } from '@/lib/server/belegentwurf';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = Record<string, unknown>;

function nachbau(tabellen: Record<string, Zeile[]>): Angemeldet {
  const abfrage = (name: string) => {
    const filter: Array<(z: Zeile) => boolean> = [];
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => { filter.push((z) => z[k] === v); return q; },
      is: (k: string, v: unknown) => { filter.push((z) => (z[k] ?? null) === v); return q; },
      in: (k: string, v: unknown[]) => { filter.push((z) => v.includes(z[k])); return q; },
      order: () => q,
      then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: (tabellen[name] ?? []).filter((z) => filter.every((f) => f(z))), error: null }).then(ok),
    };
    return q;
  };
  return { client: { from: abfrage }, benutzerId: 'n', email: 'n@example.invalid', token: 't' } as unknown as Angemeldet;
}

const HAUS = 'haus-1';

function lesung(strasse: string, kostenarten: Array<[string, number]>): Zeile {
  return {
    form: 'eigene_abrechnung', objektStrasse: strasse, objektHausnummer: '3', objektPlz: '71065', objektOrt: 'Sindelfingen',
    von: '2024-01-01', bis: '2024-12-31',
    kostenarten: kostenarten.map(([text, gesamtCent]) => ({ text, gesamtCent })),
  };
}

describe('vorjahresblaetter', () => {
  it('liest übernommene aus den gespeicherten Zeilen und bloß gelesene mit bekanntem Haus aus der Lesung', async () => {
    const db = nachbau({
      beleg: [
        { id: 'ue', teil_von: null, geltende_art: 'eigene_abrechnung', objekt_id: HAUS, vom_nutzer_geprueft: false, automatisch_uebernommen_am: '2026-11-10T12:00:00Z', hinweis_antworten: null },
        { id: 'gelesen', teil_von: null, geltende_art: 'eigene_abrechnung', objekt_id: null, vom_nutzer_geprueft: false, automatisch_uebernommen_am: null, hinweis_antworten: null },
        { id: 'fremd', teil_von: null, geltende_art: 'eigene_abrechnung', objekt_id: null, vom_nutzer_geprueft: false, automatisch_uebernommen_am: null, hinweis_antworten: null },
      ],
      eigene_abrechnung: [{ id: 'ea', beleg_id: 'ue', objekt_id: HAUS, zeitraum_bis: '2024-12-31' }],
      eigene_abrechnung_position: [
        { id: 'p1', eigene_abrechnung_id: 'ea', kostenart_id: null, gesamt_cent: 30_000 },
        { id: 'p2', eigene_abrechnung_id: 'ea', kostenart_id: 'k-gs', gesamt_cent: 44_816 },
      ],
      eigene_abrechnung_position_kostenart: [{ eigene_abrechnung_position_id: 'p1', kostenart_id: 'k-as' }],
      kostenart: [{ id: 'k-as', code: 'allgemeinstrom' }, { id: 'k-gs', code: 'grundsteuer' }],
      beleg_extraktion: [
        { beleg_id: 'gelesen', vorschlag: lesung('Gartenstraße', [['Allgemeinstrom', 31_000]]), erstellt_am: '2026-11-10' },
        { beleg_id: 'fremd', vorschlag: lesung('Unbekannte Gasse', [['Hausmeister', 1]]), erstellt_am: '2026-11-10' },
      ],
      objekt: [{ id: HAUS, strasse: 'Gartenstraße', hausnummer: '3', plz: '71065', ort: 'Sindelfingen' }],
    });
    const blaetter = await vorjahresblaetter(db, HAUS);
    const nach = new Map(blaetter.map((b) => [b.beleg_id, b]));
    expect(nach.get('ue')).toMatchObject({ objekt_id: HAUS, uebernommen: true, gelesen: false, bis: '2024-12-31' });
    // Die Zuordnung gilt vor der alten Spalte; die alte Spalte ist der Rueckfall.
    expect(nach.get('ue')!.zeilen).toEqual([
      { kostenart_codes: ['allgemeinstrom'], gesamt_cent: 30_000 },
      { kostenart_codes: ['grundsteuer'], gesamt_cent: 44_816 },
    ]);
    expect(nach.get('gelesen')).toMatchObject({ objekt_id: HAUS, uebernommen: false, gelesen: true });
    expect(nach.get('gelesen')!.zeilen).toEqual([{ kostenart_codes: ['allgemeinstrom'], gesamt_cent: 31_000 }]);
    // Ohne erkanntes Haus steht sie da, aber ohne Objekt: sie zaehlt nicht.
    expect(nach.get('fremd')?.objekt_id ?? null).toBeNull();
  });

  it('ohne Haus fragt sie nichts', async () => {
    expect(await vorjahresblaetter(nachbau({}), null)).toEqual([]);
  });
});
