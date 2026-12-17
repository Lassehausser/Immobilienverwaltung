// Ein Absturz ins Protokoll. ADR 0514, Issue #1740.
// Ohne Datenbank: der Client ist ein Nachbau, der festhaelt, was eingefuegt
// wird.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { absturzEinzelheiten, vermerkeAbsturz, zeichenDer, type Absturzanfrage } from '../lib/server/absturz.ts';

const NUTZER = '11111111-1111-4111-8111-111111111111';
const ORT = { routerKind: 'App Router', routePath: '/api/belege/[id]', routeType: 'route' };

function anfrage(kopf: Record<string, string | string[] | undefined> = {}): Absturzanfrage {
  return { path: '/api/belege/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa?name=Muster', method: 'post', headers: kopf };
}

function nachbau(ueber: { sub?: string | null; anmeldefehler?: boolean; schreibfehler?: boolean; wirft?: boolean } = {}) {
  const eingefuegt: unknown[] = [];
  const zeichen: string[] = [];
  const client = {
    auth: {
      getClaims: async () => {
        if (ueber.wirft) throw new Error('fetch failed');
        return ueber.anmeldefehler
          ? { data: null, error: { message: 'invalid JWT' } }
          : { data: { claims: { sub: ueber.sub === undefined ? NUTZER : ueber.sub } }, error: null };
      },
    },
    from: (tabelle: string) => ({
      insert: async (zeile: unknown) => {
        eingefuegt.push({ tabelle, zeile });
        return { error: ueber.schreibfehler ? { message: 'permission denied' } : null };
      },
    }),
  };
  const neuerClient = (t: string) => { zeichen.push(t); return client as never; };
  return { eingefuegt, zeichen, neuerClient };
}

afterEach(() => vi.restoreAllMocks());

describe('Einzelheiten eines Absturzes', () => {
  it('dieselbe Form wie eine Absage, die Meldung nennt nur die Art', () => {
    const fehler = Object.assign(new TypeError("Cannot read properties of undefined (reading 'betrag')"), { digest: '123' });
    expect(absturzEinzelheiten(fehler, anfrage(), ORT)).toEqual({
      methode: 'POST',
      pfad: '/api/belege/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      status: 500,
      code: 'absturz',
      feld: null,
      meldung: 'Absturz: TypeError',
      ursache: "TypeError: Cannot read properties of undefined (reading 'betrag')",
      art: 'route',
      route: '/api/belege/[id]',
      digest: '123',
    });
  });

  it('auch eine geworfene Zeichenkette', () => {
    const e = absturzEinzelheiten('kaputt', anfrage(), {}) as Record<string, unknown>;
    expect(e.meldung).toBe('Absturz: string');
    expect(e.ursache).toBe('kaputt');
    expect(e.digest).toBeNull();
  });
});

describe('Das Zeichen der Anfrage', () => {
  it('wie clientFuerAnfrage: nur Bearer', () => {
    expect(zeichenDer(anfrage({ authorization: 'Bearer abc' }))).toBe('abc');
    expect(zeichenDer(anfrage({ authorization: 'Basic abc' }))).toBe('');
    expect(zeichenDer(anfrage({ authorization: ['Bearer xyz'] }))).toBe('xyz');
    expect(zeichenDer(anfrage())).toBe('');
  });
});

describe('Vermerken', () => {
  it('mit gueltigem Zeichen: eine Zeile anfrage.gescheitert im Protokoll des Kontos', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const n = nachbau();
    expect(await vermerkeAbsturz(new Error('x'), anfrage({ authorization: 'Bearer abc' }), ORT, n.neuerClient)).toBe(true);
    expect(n.zeichen).toEqual(['abc']);
    expect(n.eingefuegt).toEqual([{
      tabelle: 'protokoll',
      zeile: expect.objectContaining({
        benutzer_id: NUTZER,
        handlung: 'anfrage.gescheitert',
        einzelheiten: expect.objectContaining({ code: 'absturz', status: 500 }),
      }),
    }]);
  });

  it('ohne Zeichen: nur die Konsole, ohne Ursache und ohne Anfrageteil', async () => {
    const konsole = vi.spyOn(console, 'error').mockImplementation(() => {});
    const n = nachbau();
    expect(await vermerkeAbsturz(new Error('Geheimer Inhalt'), anfrage(), ORT, n.neuerClient)).toBe(false);
    expect(n.zeichen).toEqual([]);
    expect(n.eingefuegt).toEqual([]);
    const zeile = String(konsole.mock.calls[0]?.[0]);
    expect(zeile).toMatch(/^absturz: /);
    expect(zeile).toContain('"mit_zeichen":false');
    expect(zeile).not.toContain('Geheimer Inhalt');
    expect(zeile).not.toContain('Muster');
  });

  it('ein Zeichen, das nicht gilt: keine Zeile', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const n = nachbau({ anmeldefehler: true });
    expect(await vermerkeAbsturz(new Error('x'), anfrage({ authorization: 'Bearer abc' }), ORT, n.neuerClient)).toBe(false);
    expect(n.eingefuegt).toEqual([]);
  });

  it('wirft nie, auch wenn die Datenbank nicht antwortet oder ablehnt', async () => {
    const konsole = vi.spyOn(console, 'error').mockImplementation(() => {});
    const wirft = nachbau({ wirft: true });
    await expect(vermerkeAbsturz(new Error('x'), anfrage({ authorization: 'Bearer abc' }), ORT, wirft.neuerClient)).resolves.toBe(false);
    const lehntAb = nachbau({ schreibfehler: true });
    await expect(vermerkeAbsturz(new Error('x'), anfrage({ authorization: 'Bearer abc' }), ORT, lehntAb.neuerClient)).resolves.toBe(false);
    expect(konsole.mock.calls.some(([z]) => String(z).includes('nicht vermerkt — permission denied'))).toBe(true);
  });
});
