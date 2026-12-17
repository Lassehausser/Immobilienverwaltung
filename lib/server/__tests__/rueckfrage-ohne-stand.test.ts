// Nur speichern, ohne den Vorschlag neu zu rechnen (ADR 0419, Issue #1318).
//
// Im Testlauf vom 2026-10-22 dauerte ein „Stimmt“ 28 bis 33 Sekunden: jede
// Antwort baute den ganzen Vertragsvorschlag. Mit `ohne_stand` prueft der
// Server die Antwort an ihrem Schluessel, speichert bedingt und antwortet ohne
// Stand. Der Vorschlag ist ein Nachbau, der zaehlt, wie oft er gebaut wird.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  gebaut: 0,
  spalte: {} as Record<string, unknown>,
  fassung: 0,
  uebernommen: false,
}));

vi.mock('@/lib/server/vertragsvorschlag', () => ({
  vertragsvorschlag: async () => {
    nachbau.gebaut += 1;
    return { ok: true, beleg_id: 'kopf', rueckfragen: null };
  },
}));

import { beantworteRueckfrage, schnellePruefung } from '@/lib/server/rueckfragen';
import type { Angemeldet } from '@/lib/server/supabase';

function angemeldet(): Angemeldet {
  const client = {
    from: () => ({
      select: () => ({
        eq: (_spalte: string, id: string) => ({
          maybeSingle: async () => ({
            error: null,
            data: id === 'kopf' ? {
              id, teil_von: null, geltende_art: 'mietvertrag', hinweis_antworten: nachbau.spalte,
              hinweis_antworten_fassung: nachbau.fassung, vom_nutzer_geprueft: nachbau.uebernommen, frueherer_vertrag: false,
            } : null,
          }),
        }),
      }),
      update: (werte: { hinweis_antworten: Record<string, unknown>; hinweis_antworten_fassung: number }) => {
        const kette = {
          eq() { return kette; },
          async select() {
            nachbau.spalte = werte.hinweis_antworten;
            nachbau.fassung = werte.hinweis_antworten_fassung;
            return { error: null, data: [{ id: 'kopf' }] };
          },
        };
        return kette;
      },
    }),
  };
  return { client } as unknown as Angemeldet;
}

beforeEach(() => {
  nachbau.gebaut = 0;
  nachbau.spalte = {};
  nachbau.fassung = 0;
  nachbau.uebernommen = false;
});

describe('Eine Antwort ohne Stand', () => {
  it('baut keinen Vorschlag, speichert und nennt die Fassung', async () => {
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', {
      schluessel: 'rueckfrage_wert|mieter_vorname|Erika', antwort: 'stimmt', ohne_stand: true,
    });
    expect(r).toMatchObject({ ok: true, feld: 'mieter_vorname', rueckfragen: null, fassung: 1 });
    expect(nachbau.gebaut).toBe(0);
    expect(nachbau.spalte['rueckfrage_wert|mieter_vorname|Erika']).toMatchObject({ antwort: 'stimmt' });
  });

  it('nimmt auch das Zuruecknehmen ohne Vorschlag', async () => {
    nachbau.spalte = { 'rueckfrage_wert|beginn|2019-03-01': { antwort: 'stimmt', am: '2026-10-26T10:00:00Z' } };
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', {
      schluessel: 'rueckfrage_wert|beginn|2019-03-01', antwort: null, ohne_stand: true,
    });
    expect(r).toMatchObject({ ok: true, antwort: null, rueckfragen: null });
    expect(nachbau.spalte).toEqual({});
    expect(nachbau.gebaut).toBe(0);
  });

  it('fragt bei einem uebernommenen Vertrag nichts mehr', async () => {
    nachbau.uebernommen = true;
    const r = await beantworteRueckfrage(angemeldet(), 'kopf', {
      schluessel: 'rueckfrage_wert|mieter_vorname|Erika', antwort: 'stimmt', ohne_stand: true,
    });
    expect(r).toMatchObject({ ok: false, kennung: 'frage_erledigt' });
    expect(nachbau.spalte).toEqual({});
  });

  it('nimmt fuer die Frage nach dem Objekt den Vorschlag wie bisher', async () => {
    await beantworteRueckfrage(angemeldet(), 'kopf', {
      schluessel: 'rueckfrage_haus|musterweg;12;70619;stuttgart@-', antwort: 'neu', ohne_stand: true,
    });
    expect(nachbau.gebaut).toBe(1);
  });
});

describe('Die Pruefung am Schluessel', () => {
  const p = schnellePruefung;
  it('laesst Fragen mit Auswahl und den frueheren Vertrag beim Vorschlag', () => {
    expect(p('rueckfrage_haus|x@-', 'neu', null)).toBeNull();
    expect(p('rueckfrage_wohnung|x', 'ja', null)).toBeNull();
    expect(p('rueckfrage_frueher|x', 'ja', null)).toBeNull();
  });

  it('nimmt Ja und Nein ohne Angabe', () => {
    expect(p('rueckfrage_doppel|b-1', 'ja', null)).toMatchObject({ ok: true, feld: 'dieselbe_datei' });
    expect(p('rueckfrage_erhoehung|b-1/s-1', 'nein', null)).toMatchObject({ ok: true, feld: 'mietanpassungen' });
    expect(p('rueckfrage_doppel|b-1', 'stimmt', null)).toMatchObject({ ok: false });
    expect(p('rueckfrage_doppel|b-1', 'ja', 'x')).toMatchObject({ ok: false });
  });

  it('nimmt „stimmt“ nur zu einem gelesenen Wert und `keines` nur bei Ende und weiterer Person', () => {
    expect(p('rueckfrage_wert|beginn|2019-03-01', 'stimmt', null)).toMatchObject({ ok: true });
    expect(p('rueckfrage_wert|beginn|', 'stimmt', null)).toMatchObject({ ok: false });
    expect(p('rueckfrage_wert|beginn|2019-03-01', 'keines', null)).toMatchObject({ ok: false });
    expect(p('rueckfrage_wert|ende|2027-03-31', 'keines', null)).toMatchObject({ ok: true });
    expect(p('rueckfrage_wert|mieter.2|Max Muster', 'keines', null)).toMatchObject({ ok: true });
  });

  it('prueft einen anderen Wert in der Form des Felds', () => {
    expect(p('rueckfrage_wert|beginn|2019-03-01', 'anders', '2019-04-01')).toMatchObject({ ok: true, neu: { wert: '2019-04-01' } });
    expect(p('rueckfrage_wert|beginn|2019-03-01', 'anders', 'April')).toMatchObject({ ok: false, feld: 'wert' });
    expect(p('rueckfrage_wert|ende|2027-03-31', 'anders', '31.03.')).toMatchObject({ ok: false });
    expect(p('rueckfrage_wert|mieter_nachname|Frey', 'anders', '  Frei ')).toMatchObject({ ok: true, neu: { wert: 'Frei' } });
    expect(p('rueckfrage_wert|mieter_nachname|Frey', 'anders', null)).toMatchObject({ ok: false });
  });
});
