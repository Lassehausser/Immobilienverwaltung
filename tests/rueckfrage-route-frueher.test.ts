// Das Ja zum frueheren Vertrag steht im Protokoll wie ein Ablegen von Hand
// (#913, #1150, Durchsicht Befund 5): `beleg.frueher_abgelegt` mit Haus,
// Einheit und Nachfolger, wie in app/api/belege/[id]/frueherer-vertrag.
// Geprueft an der Route, mit Nachbauten fuer Anmeldung, Antwort und Protokoll.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  ergebnis: null as unknown,
  vermerkt: [] as { handlung: string; gegenstand: unknown; einzelheiten: unknown }[],
}));

vi.mock('@/lib/server/supabase', async (original) => ({
  ...(await original<typeof import('@/lib/server/supabase')>()),
  clientFuerAnfrage: async () => ({ client: {}, benutzerId: 'nutzer-1' }),
}));
vi.mock('@/lib/server/rueckfragen', () => ({ beantworteRueckfrage: async () => nachbau.ergebnis }));
vi.mock('@/lib/server/protokoll', () => ({
  vermerke: async (_a: unknown, handlung: string, gegenstand: unknown, einzelheiten: unknown) => {
    nachbau.vermerkt.push({ handlung, gegenstand, einzelheiten });
  },
}));

import { POST } from '@/app/api/belege/[id]/rueckfrage/route';

const anfrage = () => new Request('http://localhost/api/belege/kopf/rueckfrage', {
  method: 'POST', body: JSON.stringify({ schluessel: 'rueckfrage_frueher|og/2019-05-01', antwort: 'ja' }),
});
const zusammenhang = { params: Promise.resolve({ id: 'kopf' }) };
const antwort = (frueher: unknown) => ({
  ok: true, beleg_id: 'kopf', schluessel: 'rueckfrage_frueher|og/2019-05-01', art: 'rueckfrage_frueher', feld: 'einheit',
  antwort: { antwort: 'ja', wert: null, am: '2026-10-16T10:00:00Z' }, rueckfragen: null, eigene_abrechnung: null,
  frueherer_vertrag: frueher,
});

beforeEach(() => {
  nachbau.vermerkt = [];
});

describe('Das Ja zum frueheren Vertrag im Protokoll', () => {
  it('vermerkt das Ablegen mit Haus, Einheit und Nachfolger', async () => {
    nachbau.ergebnis = antwort({ objekt_id: 'haus', einheit_id: 'og', nachfolger_id: 'mv-og', schon_abgelegt: false });
    const r = await POST(anfrage(), zusammenhang);
    expect(r.status).toBe(200);
    expect(nachbau.vermerkt.map((v) => v.handlung)).toEqual(['beleg.rueckfrage_beantwortet', 'beleg.frueher_abgelegt']);
    expect(nachbau.vermerkt[1]).toEqual({
      handlung: 'beleg.frueher_abgelegt',
      gegenstand: { art: 'beleg', id: 'kopf' },
      einzelheiten: { objekt_id: 'haus', einheit_id: 'og', nachfolger_id: 'mv-og', auszug: null, auszug_noch_offen: null },
    });
  });

  it('vermerkt bei einem wiederholten Ja kein zweites Ablegen', async () => {
    nachbau.ergebnis = antwort({ objekt_id: 'haus', einheit_id: null, nachfolger_id: null, schon_abgelegt: true });
    await POST(anfrage(), zusammenhang);
    expect(nachbau.vermerkt.map((v) => v.handlung)).toEqual(['beleg.rueckfrage_beantwortet']);
  });

  it('vermerkt ohne Ablegen nur die Antwort', async () => {
    nachbau.ergebnis = antwort(null);
    await POST(anfrage(), zusammenhang);
    expect(nachbau.vermerkt.map((v) => v.handlung)).toEqual(['beleg.rueckfrage_beantwortet']);
  });
});

describe('„Keines davon“ zum Objekt einer Abrechnung im Protokoll (ADR 0391)', () => {
  it('vermerkt das Ablegen ins Archiv wie ueber /abrechnung-archiv', async () => {
    nachbau.ergebnis = {
      ...antwort(null), art: 'rueckfrage_haus', feld: 'objekt',
      abrechnung_archiviert: { ok: true, beleg_id: 'kopf', im_archiv: true, war_uebernommen: false, praxis_weggefallen: 0 },
    };
    await POST(anfrage(), zusammenhang);
    expect(nachbau.vermerkt.map((v) => v.handlung)).toEqual(['beleg.rueckfrage_beantwortet', 'beleg.archiviert']);
    expect(nachbau.vermerkt[1].einzelheiten).toEqual({ grund: 'kein_objekt', war_uebernommen: false, praxis_weggefallen: 0, schon_im_archiv: false });
  });
});
