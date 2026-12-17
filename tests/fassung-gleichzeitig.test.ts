// Zwei Freigaben desselben Dokuments gleichzeitig: die zweite findet beim
// Setzen keinen Entwurf mehr. Bis zum 2026-10-21 kam das mit `.single()` als
// Serverfehler an (offene Frage an PR #1269), seitdem als Absage aus dem
// Katalog.
//
// Rein: ein unechter Client, dessen Abfragen je Tabelle der Reihe nach
// antworten. Der Stand ist schon freigegeben, damit die Freigabe nicht neu
// rechnet; das Setzen der Fassung trifft keine Zeile mehr.

import { describe, expect, it } from 'vitest';
import { gibFassungFrei } from '@/lib/server/ausgang';
import type { Angemeldet } from '@/lib/server/supabase';

const PRUEFSUMME = 'a'.repeat(64);

type Antwort = { data: unknown; error: unknown };

function unecht(antworten: Record<string, Antwort[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      const antwort = antworten[tabelle]?.shift() ?? { data: null, error: null };
      const kette: Record<string, unknown> = {};
      for (const m of ['select', 'update', 'eq', 'neq', 'in', 'is', 'order', 'limit']) kette[m] = () => kette;
      kette.maybeSingle = () => Promise.resolve(antwort);
      kette.single = () => Promise.resolve(antwort);
      kette.then = (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
        Promise.resolve(antwort).then(fertig, fehlt);
      return kette;
    },
    // Ein Entwurf von vor ADR 0431: keine Fassung ohne Vermerk daneben.
    storage: {
      from: () => ({
        exists: () => Promise.resolve({ data: false, error: null }),
        remove: () => Promise.resolve({ data: [], error: null }),
      }),
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

function zweiteFreigabe(danach: Antwort) {
  return unecht({
    ausgangsfassung: [
      {
        data: {
          id: 'fassung-1', art: 'betriebskostenabrechnung', mietverhaeltnis_id: 'mv-1',
          zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', zustand: 'entwurf',
          pruefsumme: PRUEFSUMME, abrechnung_id: 'abrechnung-1', inhalt: null,
          datei_pfad: 'nutzer-1/abrechnung/2025-01-01/mv-1/aaaaaaaaaaaaaaaa.pdf',
        },
        error: null,
      },
      { data: [], error: null },
      // Das Setzen: ein anderer Aufruf war schneller, keine Zeile passt mehr.
      { data: null, error: null },
      danach,
    ],
    abrechnung: [{
      data: {
        id: 'abrechnung-1', objekt_id: 'objekt-1', zeitraum_von: '2025-01-01',
        status: 'geprueft', ergebnis_snapshot: null, engine_version: '1',
      },
      error: null,
    }],
  });
}

describe('Zwei Freigaben desselben Dokuments gleichzeitig', () => {
  it('die zweite erfaehrt, dass es schon freigegeben ist', async () => {
    const antwort = await gibFassungFrei(zweiteFreigabe({ data: { zustand: 'geprueft' }, error: null }), 'fassung-1', PRUEFSUMME);
    expect(antwort).toMatchObject({
      ok: false, code: 'bereits_freigegeben', kennung: 'dokument_schon_freigegeben',
      meldung: 'Dieses Dokument ist schon freigegeben. Korrigiert wird über einen neuen Entwurf.',
    });
  });

  it('ist es inzwischen entfernt, gibt es das Dokument nicht mehr', async () => {
    const antwort = await gibFassungFrei(zweiteFreigabe({ data: null, error: null }), 'fassung-1', PRUEFSUMME);
    expect(antwort).toMatchObject({
      ok: false, code: 'beleg_nicht_gefunden', kennung: 'gibt_es_nicht_mehr',
      meldung: 'Dieses Dokument gibt es nicht mehr.',
    });
  });
});
