// Der Vermieter beantwortet einen Hinweis. ADR 0256, Issue #589.
//
// Geprueft wird ohne Datenbank: der Vorschlag ist ein Nachbau, der genau die
// Befunde liefert, die der Fall braucht, und die Tabelle `beleg` ist ein
// Nachbau mit einer Zeile. Geprueft wird, dass nur eine gestellte Frage eine
// Antwort bekommt, dass sie am Kopf landet und die uebrigen Antworten stehen
// laesst, und dass Zuruecknehmen aufraeumt.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  befunde: [] as { schluessel?: string }[],
  kopf: 'kopf-1',
  spalte: {} as Record<string, unknown>,
  geschrieben: [] as { id: string; hinweis_antworten: unknown }[],
  vorschlagScheitert: false,
  gelesen: 'Erika Mustermann GbR' as string | null,
  gemerkt: [] as { name: string; rolle: string }[],
}));

vi.mock('@/lib/server/vertragsvorschlag', () => ({
  vertragsvorschlag: async () => (nachbau.vorschlagScheitert
    ? { ok: false, code: 'nicht_lesbar', meldung: 'Nachbau: keine gelesene Fassung' }
    : { ok: true, beleg_id: nachbau.kopf, befunde: nachbau.befunde, vermieter_abgleich: { gelesen: nachbau.gelesen } }),
}));

// Die Liste bekannter Namen (ADR 0389) als Nachbau: sie merkt nur, was kommt.
vi.mock('@/lib/server/bekannte-namen', () => ({
  merkeName: async (_a: unknown, name: string, rolle: string) => {
    nachbau.gemerkt.push({ name, rolle });
    return { ok: true, name: { id: 'n-1', name, rolle, erstellt_am: '2026-10-16T10:00:00Z', geaendert_am: '2026-10-16T10:00:00Z' } };
  },
}));

import { beantworteHinweis } from '@/lib/server/hinweisantworten';
import type { Angemeldet } from '@/lib/server/supabase';

function angemeldet(): Angemeldet {
  const client = {
    from: (tabelle: string) => {
      expect(tabelle).toBe('beleg');
      return {
        select: () => ({
          eq: (_spalte: string, id: string) => ({
            maybeSingle: async () => ({
              error: null,
              data: id === nachbau.kopf ? { id, teil_von: null, hinweis_antworten: nachbau.spalte }
                : id === 'folgeseite-2' ? { id, teil_von: nachbau.kopf, hinweis_antworten: {} } : null,
            }),
          }),
        }),
        update: (werte: { hinweis_antworten: unknown }) => ({
          eq: (_spalte: string, id: string) => ({
            // Seit ADR 0419 bedingt geschrieben: die Fassung steht als zweite Bedingung dabei.
            eq() { return this; },
            select: async () => {
              nachbau.geschrieben.push({ id, hinweis_antworten: werte.hinweis_antworten });
              return { error: null, data: [{ id }] };
            },
          }),
        }),
      };
    },
  };
  return { client } as unknown as Angemeldet;
}

const VERMIETER = 'vertrag_anderer_vermieter|erika mustermann gbr';
const LAGE = 'vertrag_lage_vorhanden|e2';

beforeEach(() => {
  nachbau.befunde = [{ schluessel: VERMIETER }, { schluessel: LAGE }];
  nachbau.gelesen = 'Erika Mustermann GbR';
  nachbau.gemerkt = [];
  nachbau.spalte = { 'vertrag_lage_vorhanden|e1': { antwort: 'andere_einheit', am: '2026-10-01T10:00:00Z' } };
  nachbau.geschrieben = [];
  nachbau.vorschlagScheitert = false;
});

describe('Eine Antwort auf einen Hinweis (ADR 0256)', () => {
  it('landet am Kopf und laesst die uebrigen Antworten stehen', async () => {
    const r = await beantworteHinweis(angemeldet(), 'folgeseite-2', { schluessel: LAGE, antwort: 'andere_einheit' });
    expect(r).toMatchObject({ ok: true, beleg_id: 'kopf-1', schluessel: LAGE, antwort: { antwort: 'andere_einheit' } });
    expect(nachbau.geschrieben).toHaveLength(1);
    expect(nachbau.geschrieben[0].id).toBe('kopf-1');
    expect(Object.keys(nachbau.geschrieben[0].hinweis_antworten as object).sort())
      .toEqual(['vertrag_lage_vorhanden|e1', 'vertrag_lage_vorhanden|e2']);
  });

  it('wird abgewiesen, wenn der Vorschlag diese Frage nicht stellt', async () => {
    nachbau.befunde = [];
    const r = await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: VERMIETER, antwort: 'bin_ich' });
    expect(r).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
    expect(nachbau.geschrieben).toEqual([]);
  });

  it('wird abgewiesen, wenn die Antwort nicht zur Art passt oder die Art keine Frage ist', async () => {
    expect(await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: VERMIETER, antwort: 'monatlich' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'antwort' });
    expect(await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: 'vertrag_gesamtmiete|x', antwort: 'monatlich' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'schluessel' });
    expect(await beantworteHinweis(angemeldet(), 'kopf-1', null))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'schluessel' });
    expect(nachbau.geschrieben).toEqual([]);
  });

  it('laesst sich zuruecknehmen, auch wenn die Frage nicht mehr gestellt wird', async () => {
    nachbau.befunde = [];
    const r = await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: 'vertrag_lage_vorhanden|e1', antwort: null });
    expect(r).toMatchObject({ ok: true, antwort: null });
    expect(nachbau.geschrieben[0].hinweis_antworten).toEqual({});
  });

  it('laesst sich zuruecknehmen, auch wenn der Vorschlag gerade nicht zu bauen ist, und am Kopf', async () => {
    nachbau.vorschlagScheitert = true;
    const r = await beantworteHinweis(angemeldet(), 'folgeseite-2', { schluessel: 'vertrag_lage_vorhanden|e1', antwort: null });
    expect(r).toMatchObject({ ok: true, beleg_id: 'kopf-1', antwort: null });
    expect(nachbau.geschrieben).toEqual([{ id: 'kopf-1', hinweis_antworten: {} }]);
  });

  it('speichert nichts, wenn der Vorschlag nicht zu bauen ist', async () => {
    nachbau.vorschlagScheitert = true;
    const r = await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: VERMIETER, antwort: 'bin_ich' });
    expect(r).toMatchObject({ ok: false, code: 'nicht_lesbar' });
    expect(nachbau.geschrieben).toEqual([]);
  });
});

describe('Eine Rolle geht in die Liste bekannter Namen (ADR 0389)', () => {
  it('merkt den Namen aus dem Vorschlag, nicht aus der Anfrage, und schreibt nichts ans Dokument', async () => {
    const r = await beantworteHinweis(angemeldet(), 'folgeseite-2', { schluessel: VERMIETER, antwort: 'vertrete_ich' });
    expect(r).toMatchObject({
      ok: true, beleg_id: 'kopf-1', schluessel: VERMIETER, antwort: { antwort: 'vertrete_ich' }, name: { id: 'n-1' },
    });
    expect(nachbau.gemerkt).toEqual([{ name: 'Erika Mustermann GbR', rolle: 'vertrete_ich' }]);
    expect(nachbau.geschrieben).toEqual([]);
  });

  it('nimmt die beiden alten Antworten als „frueherer Eigentuemer“, bis die Oberflaeche umgestellt ist', async () => {
    for (const alt of ['frueherer_eigentuemer_wohnt', 'frueherer_eigentuemer_ausgezogen']) {
      const r = await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: VERMIETER, antwort: alt });
      expect(r).toMatchObject({ ok: true, antwort: { antwort: 'frueherer_eigentuemer' } });
    }
    expect(nachbau.gemerkt.map((g) => g.rolle)).toEqual(['frueherer_eigentuemer', 'frueherer_eigentuemer']);
  });

  it('merkt nichts, wenn der Vorschlag keinen Namen gelesen hat', async () => {
    nachbau.gelesen = null;
    const r = await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: VERMIETER, antwort: 'fremd' });
    expect(r).toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'frage_erledigt' });
    expect(nachbau.gemerkt).toEqual([]);
  });

  it('nimmt keine Antwort, die es zur Namensfrage nicht gibt', async () => {
    expect(await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: VERMIETER, antwort: 'andere_einheit' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'antwort' });
    expect(nachbau.gemerkt).toEqual([]);
  });
});

describe('Eine Rolle wird in der Liste zurueckgenommen, nicht am Dokument (Durchsicht von C1, Befund 7)', () => {
  it('weist antwort: null auf eine Namensfrage ab und schreibt nichts', async () => {
    const r = await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: VERMIETER, antwort: null });
    expect(r).toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'rolle_in_der_liste_entfernen', feld: 'antwort' });
    expect(await beantworteHinweis(angemeldet(), 'kopf-1', { schluessel: 'abrechnung_anderer_absender|x', antwort: null }))
      .toMatchObject({ ok: false, kennung: 'rolle_in_der_liste_entfernen' });
    expect(nachbau.geschrieben).toEqual([]);
  });
});
