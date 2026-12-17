// Abmelden beendet die Sitzung am Server. ADR 0396, Issue #699 Punkt 1.
//
// Ohne Datenbank: ein nachgebautes `fetch` spielt den Anmeldedienst, und
// supabase-js ist ersetzt, damit die Erneuerung ohne Netz antwortet. Geprueft
// wird, was zum Dienst geht -- `scope=local`, das Token des Nutzers, kein
// Dienstschluessel -- und was die Route antwortet.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const erneuerung = vi.hoisted(() => ({
  antwort: { data: { session: null }, error: null } as {
    data: { session: { access_token: string } | null };
    error: { name?: string; status?: number; message: string } | null;
  },
  gesehen: [] as string[],
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      refreshSession: async ({ refresh_token }: { refresh_token: string }) => {
        erneuerung.gesehen.push(refresh_token);
        return erneuerung.antwort;
      },
    },
  }),
}));

import { meldeAb } from '@/lib/server/anmeldung';
import { POST } from '@/app/api/abmeldung/route';

type Gesehen = { url: string; methode: string; kopf: Headers };
let gesehen: Gesehen[] = [];

/** Der Anmeldedienst: antwortet je Token mit dem genannten Status. */
function dienst(jeToken: Record<string, number | 'weg'>) {
  vi.stubGlobal('fetch', async (eingabe: string, init?: RequestInit) => {
    const kopf = new Headers(init?.headers);
    gesehen.push({ url: String(eingabe), methode: init?.method ?? 'GET', kopf });
    const token = (kopf.get('authorization') ?? '').replace(/^Bearer /, '');
    const status = jeToken[token] ?? 401;
    if (status === 'weg') throw new TypeError('fetch failed');
    return new Response(null, { status });
  });
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://projekt.example.test');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'oeffentlich');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'dienstschluessel');
  gesehen = [];
  erneuerung.gesehen = [];
  erneuerung.antwort = { data: { session: null }, error: null };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Abmelden am Server', () => {
  it('beendet mit dem Token nur diese Sitzung, mit dem oeffentlichen Schluessel', async () => {
    dienst({ gueltig: 204 });
    expect(await meldeAb('gueltig', null)).toEqual({ ok: true, widerrufen: true });
    expect(gesehen).toHaveLength(1);
    expect(gesehen[0].url).toBe('https://projekt.example.test/auth/v1/logout?scope=local');
    expect(gesehen[0].methode).toBe('POST');
    expect(gesehen[0].kopf.get('authorization')).toBe('Bearer gueltig');
    expect(gesehen[0].kopf.get('apikey')).toBe('oeffentlich');
    expect(JSON.stringify([...gesehen[0].kopf.entries()])).not.toContain('dienstschluessel');
  });

  it('nimmt eine schon beendete Sitzung als beendet', async () => {
    dienst({ alt: 404 });
    expect(await meldeAb('alt', null)).toEqual({ ok: true, widerrufen: true });
  });

  it('holt mit dem Schein ein frisches Token, wenn das alte abgelaufen ist, und beendet damit', async () => {
    dienst({ abgelaufen: 401, frisch: 204 });
    erneuerung.antwort = { data: { session: { access_token: 'frisch' } }, error: null };
    expect(await meldeAb('abgelaufen', 'schein')).toEqual({ ok: true, widerrufen: true });
    expect(erneuerung.gesehen).toEqual(['schein']);
    expect(gesehen.map((g) => g.kopf.get('authorization'))).toEqual(['Bearer abgelaufen', 'Bearer frisch']);
  });

  it('sagt, wenn es nichts zu beenden gab', async () => {
    dienst({});
    expect(await meldeAb(null, null)).toEqual({ ok: true, widerrufen: false });
    expect(await meldeAb('abgelaufen', null)).toEqual({ ok: true, widerrufen: false });
    erneuerung.antwort = { data: { session: null }, error: { status: 400, message: 'Invalid Refresh Token' } };
    expect(await meldeAb(null, 'verbraucht')).toEqual({ ok: true, widerrufen: false });
  });

  it('meldet einen Dienst, der nicht antwortet, als voruebergehend und mit Kennung', async () => {
    dienst({ gueltig: 'weg' });
    expect(await meldeAb('gueltig', null)).toMatchObject({
      ok: false, code: 'anmeldedienst_nicht_erreichbar', kennung: 'abmelden_nicht_erreicht', voruebergehend: true,
    });
    dienst({ gueltig: 503 });
    expect(await meldeAb('gueltig', null)).toMatchObject({ ok: false, kennung: 'abmelden_nicht_erreicht' });
    erneuerung.antwort = { data: { session: null }, error: { name: 'AuthRetryableFetchError', status: 0, message: 'fetch failed' } };
    expect(await meldeAb(null, 'schein')).toMatchObject({ ok: false, kennung: 'abmelden_nicht_erreicht' });
    erneuerung.antwort = { data: { session: null }, error: { name: 'AuthApiError', status: 429, message: 'Too many requests' } };
    expect(await meldeAb(null, 'schein')).toMatchObject({ ok: false, kennung: 'abmelden_nicht_erreicht' });
  });
});

describe('Die Route', () => {
  it('liest Token und Schein aus der Anfrage und antwortet 200', async () => {
    dienst({ abgelaufen: 401, frisch: 204 });
    erneuerung.antwort = { data: { session: { access_token: 'frisch' } }, error: null };
    const antwort = await POST(new Request('http://127.0.0.1:3000/api/abmeldung', {
      method: 'POST',
      headers: { Authorization: 'Bearer abgelaufen', 'Content-Type': 'application/json' },
      body: JSON.stringify({ erneuerung: 'schein' }),
    }));
    expect(antwort.status).toBe(200);
    expect(await antwort.json()).toEqual({ ok: true, widerrufen: true });
  });

  it('nimmt eine Anfrage ohne Kopf und Rumpf an', async () => {
    dienst({});
    const antwort = await POST(new Request('http://127.0.0.1:3000/api/abmeldung', { method: 'POST' }));
    expect(antwort.status).toBe(200);
    expect(await antwort.json()).toEqual({ ok: true, widerrufen: false });
  });

  it('antwortet 503, wenn der Dienst nicht antwortet', async () => {
    dienst({ gueltig: 'weg' });
    const antwort = await POST(new Request('http://127.0.0.1:3000/api/abmeldung', {
      method: 'POST', headers: { Authorization: 'Bearer gueltig' },
    }));
    expect(antwort.status).toBe(503);
    expect(await antwort.json()).toMatchObject({ kennung: 'abmelden_nicht_erreicht', voruebergehend: true });
  });
});
