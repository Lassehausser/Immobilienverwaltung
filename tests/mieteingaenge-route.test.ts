// Die Route /api/mieteingaenge: reicht durch, vermerkt nur Erfolge. ADR 0458, ADR 0466, Issue #1539.
//
// Was der Server liest und schreibt, prueft tests/mieteingaenge.test.ts. Hier
// steht nur die Durchreiche: Anmeldung, Rumpf, Antwort, Vermerk.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  angemeldet: true,
  ergebnis: null as unknown,
  aufrufe: [] as unknown[],
  vermerkt: [] as Array<{ handlung: string; gegenstand: unknown; einzelheiten: unknown }>,
}));

vi.mock('@/lib/server/supabase', async (original) => ({
  ...(await original<typeof import('@/lib/server/supabase')>()),
  clientFuerAnfrage: async () => (nachbau.angemeldet ? { client: {}, benutzerId: 'nutzer-1' } : null),
}));
vi.mock('@/lib/server/mieteingang', () => ({
  ladeMieteingaenge: async () => nachbau.ergebnis,
  setzeMieteingaenge: async (_a: unknown, eingabe: unknown) => { nachbau.aufrufe.push(eingabe); return nachbau.ergebnis; },
}));
vi.mock('@/lib/server/protokoll', () => ({
  vermerke: async (_a: unknown, handlung: string, gegenstand: unknown, einzelheiten: unknown) => {
    nachbau.vermerkt.push({ handlung, gegenstand, einzelheiten });
  },
}));

import { GET, PUT } from '@/app/api/mieteingaenge/route';

const ANTWORT = {
  ok: true, heute: '2026-11-10', zeilen: [],
  kachel: { monat: '2026-11', erwartet: 1, eingegangen: 1, bestaetigt_am: '2026-11-10' },
};
const ABSAGE = {
  ok: false, code: 'rumpf_ungueltig', kennung: 'nicht_im_zeitraum', werte: { gegenstand: 'mietverhaeltnis' },
  meldung: 'Dieses Mietverhältnis liegt nicht im Abrechnungszeitraum.', feld: 'monate',
};
const EINGABE = { monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-10' }], bezahlt: true };

const setze = (rumpf: string) => PUT(new Request('http://localhost/api/mieteingaenge', { method: 'PUT', body: rumpf }));

beforeEach(() => {
  nachbau.angemeldet = true;
  nachbau.ergebnis = ANTWORT;
  nachbau.aufrufe = [];
  nachbau.vermerkt = [];
});

describe('GET /api/mieteingaenge', () => {
  it('liefert Fenster und Kachel', async () => {
    const r = await GET(new Request('http://localhost/api/mieteingaenge'));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(ANTWORT);
  });

  it('ohne Anmeldung: 401', async () => {
    nachbau.angemeldet = false;
    const r = await GET(new Request('http://localhost/api/mieteingaenge'));
    expect(r.status).toBe(401);
  });
});

describe('PUT /api/mieteingaenge', () => {
  it('reicht den Rumpf durch, antwortet mit dem Fenster und vermerkt die Monate', async () => {
    const r = await setze(JSON.stringify(EINGABE));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(ANTWORT);
    expect(nachbau.aufrufe).toEqual([EINGABE]);
    expect(nachbau.vermerkt).toEqual([{
      handlung: 'mieteingang.gesetzt', gegenstand: { art: 'miete_monat' },
      einzelheiten: { bezahlt: true, monate: [{ mietverhaeltnis_id: 'mv', monat: '2026-10' }] },
    }]);
  });

  it('gibt eine Absage mit ihrer Kennung weiter und vermerkt nichts', async () => {
    nachbau.ergebnis = ABSAGE;
    const r = await setze(JSON.stringify(EINGABE));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(await r.json()).toMatchObject({ ok: false, kennung: 'nicht_im_zeitraum', feld: 'monate' });
    expect(nachbau.vermerkt).toEqual([]);
  });

  it('reicht einen Rumpf, der kein JSON ist, als leere Eingabe an den Server', async () => {
    nachbau.ergebnis = { ...ABSAGE, kennung: 'angaben_unvollstaendig', feld: 'bezahlt' };
    const r = await setze('kein json');
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(nachbau.aufrufe).toEqual([{}]);
  });

  it('ohne Anmeldung: 401, der Server wird nicht gefragt', async () => {
    nachbau.angemeldet = false;
    const r = await setze(JSON.stringify(EINGABE));
    expect(r.status).toBe(401);
    expect(nachbau.aufrufe).toEqual([]);
  });
});
