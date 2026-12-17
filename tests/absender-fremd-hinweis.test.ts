// „Jemand anderes“ in der Absenderfrage einer Abrechnung legt sie ins Archiv,
// und mit ihr die anderen offenen desselben Absenders (ADR 0389, Punkt 7;
// ADR 0391). Erst ablegen, dann merken: scheitert das Ablegen, ist nichts
// gemerkt, und dieselbe Antwort laesst sich wiederholen.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  reihenfolge: [] as string[],
  ablegenScheitert: false,
}));

const SCHLUESSEL = 'abrechnung_anderer_absender|erika fremdeigentuemerin';
const archiviert = (id: string) => ({ ok: true, beleg_id: id, im_archiv: true, war_uebernommen: false, praxis_weggefallen: 0, schon_im_archiv: false });

vi.mock('@/lib/server/eigene-abrechnung', () => ({
  abrechnungsvorschlag: async () => ({
    ok: true, beleg_id: 'kopf', befunde: [{ schluessel: SCHLUESSEL }],
    absender_abgleich: { gelesen: 'Erika Fremdeigentümerin' },
  }),
  legeAbrechnungInsArchiv: async (_a: unknown, id: string, antwort: string) => {
    nachbau.reihenfolge.push(`ablegen ${id} ${antwort}`);
    return nachbau.ablegenScheitert ? { ok: false, code: 'serverfehler', meldung: 'gesperrt' } : archiviert(id);
  },
  legeFremdeAbrechnungenAb: async () => {
    nachbau.reihenfolge.push('weitere');
    return [archiviert('kopf'), archiviert('zweite')];
  },
}));
vi.mock('@/lib/server/bekannte-namen', () => ({
  merkeName: async (_a: unknown, name: string, rolle: string) => {
    nachbau.reihenfolge.push(`merken ${rolle}`);
    return { ok: true, name: { id: 'n-1', name, rolle, erstellt_am: 'x', geaendert_am: '2026-10-16T10:00:00Z' } };
  },
}));
vi.mock('@/lib/server/vertragsvorschlag', () => ({ vertragsvorschlag: async () => ({ ok: false }) }));

import { beantworteHinweis } from '@/lib/server/hinweisantworten';
import type { Angemeldet } from '@/lib/server/supabase';

const angemeldet = { client: {}, benutzerId: 'nutzer-1' } as unknown as Angemeldet;

beforeEach(() => {
  nachbau.reihenfolge = [];
  nachbau.ablegenScheitert = false;
});

describe('„Jemand anderes“ als Absender einer Abrechnung', () => {
  it('legt diese ab, merkt den Namen und legt die anderen offenen desselben Absenders ab', async () => {
    const r = await beantworteHinweis(angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'fremd' });
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(nachbau.reihenfolge).toEqual(['ablegen kopf absender_fremd', 'merken fremd', 'weitere']);
    expect(r.abrechnungen_archiviert?.map((a) => a.beleg_id)).toEqual(['kopf', 'zweite']);
    expect(r.name?.rolle).toBe('fremd');
  });

  it('scheitert das Ablegen, ist nichts gemerkt, und dieselbe Antwort geht noch einmal', async () => {
    nachbau.ablegenScheitert = true;
    const r = await beantworteHinweis(angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'fremd' });
    expect(r.ok).toBe(false);
    expect(nachbau.reihenfolge).toEqual(['ablegen kopf absender_fremd']);

    nachbau.reihenfolge = [];
    nachbau.ablegenScheitert = false;
    const wieder = await beantworteHinweis(angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'fremd' });
    expect(wieder.ok).toBe(true);
  });

  it('eine andere Rolle legt nichts ab', async () => {
    const r = await beantworteHinweis(angemeldet, 'kopf', { schluessel: SCHLUESSEL, antwort: 'hausverwaltung' });
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(nachbau.reihenfolge).toEqual(['merken hausverwaltung']);
    expect(r.abrechnungen_archiviert).toBeUndefined();
  });
});
