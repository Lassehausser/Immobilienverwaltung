// Passwort setzen mit dem Link vom Betreiber, und die Anmeldegrenze vor dem
// Anmeldedienst. ADR 0452, #699. Der Anmeldedienst ist ein Nachbau, der sagt,
// was der Test ihm vorgibt; ob Supabase das Passwort wirklich setzt, ist
// dessen Zusage.

import { beforeEach, describe, expect, it, vi } from 'vitest';

type Auskunft = { data: { user: unknown; session: unknown }; error: { name?: string; status?: number } | null };
const dienst = {
  signInWithPassword: vi.fn<() => Promise<Auskunft>>(),
};

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: dienst }),
}));

import { meldeAnMitGrenze } from '@/lib/server/anmeldung';
import { JE_ABSENDER, neueAnmeldegrenze } from '@/lib/server/anmeldegrenze';
import { alsNeuesPasswort, ausEinemLink, setzePasswort } from '@/lib/server/passwort';
import type { Angemeldet } from '@/lib/server/supabase';
import { STATUS } from '@/lib/vertrag';

const falsch: Auskunft = { data: { user: null, session: null }, error: { name: 'AuthApiError', status: 400 } };
const richtig: Auskunft = {
  data: { user: { id: 'n1', email: 'a@b.de' }, session: { access_token: 'neu', refresh_token: 'schein', expires_at: 1 } },
  error: null,
};
// Ein Zeichen in der Form des Dienstes; nur die Angabe `amr` wird gelesen,
// die Unterschrift prueft `clientFuerAnfrage` vorher.
const zeichen = (amr: unknown) =>
  `kopf.${Buffer.from(JSON.stringify({ sub: 'n1', amr })).toString('base64url')}.unterschrift`;
const AUS_DEM_LINK = zeichen([{ method: 'otp', timestamp: 1 }]);
const angemeldet = { client: {}, benutzerId: 'n1', email: 'a@b.de', token: AUS_DEM_LINK } as unknown as Angemeldet;

beforeEach(() => {
  dienst.signInWithPassword.mockReset();
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://dienst.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  vi.unstubAllGlobals();
});

describe('Das neue Passwort', () => {
  it('braucht zehn Zeichen und hoechstens 72 Bytes', () => {
    const kurz = alsNeuesPasswort({ passwort: 'neun12345' });
    expect('ok' in kurz && kurz.kennung).toBe('passwort_zu_kurz');
    const lang = alsNeuesPasswort({ passwort: 'ä'.repeat(37) });
    expect('ok' in lang && lang.kennung).toBe('passwort_zu_lang');
    expect(alsNeuesPasswort({ passwort: 'zehnzeiche' })).toEqual({ passwort: 'zehnzeiche' });
    const fehlt = alsNeuesPasswort({});
    expect('ok' in fehlt && fehlt.kennung).toBe('passwort_zu_kurz');
  });

  it('wird mit dem Token aus dem Link gesetzt, danach ist man angemeldet', async () => {
    const abruf = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', abruf);
    dienst.signInWithPassword.mockResolvedValue(richtig);
    const antwort = await setzePasswort(angemeldet, 'neues-passwort');
    expect(antwort).toMatchObject({ ok: true, token: 'neu', erneuerung: 'schein' });
    const [adresse, optionen] = abruf.mock.calls[0] as unknown as [string, RequestInit];
    expect(adresse).toBe('http://dienst.test/auth/v1/user');
    expect(optionen.method).toBe('PUT');
    expect((optionen.headers as Record<string, string>).authorization).toBe(`Bearer ${AUS_DEM_LINK}`);
  });

  it('ein Zeichen aus einer Anmeldung setzt kein Passwort und fragt den Dienst nicht (#699)', async () => {
    const abruf = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', abruf);
    const ausAnmeldung = { ...angemeldet, token: zeichen([{ method: 'password', timestamp: 1 }]) } as Angemeldet;
    expect(await setzePasswort(ausAnmeldung, 'neues-passwort')).toBeNull();
    expect(abruf).not.toHaveBeenCalled();
  });

  it.each([
    ['ein Link zum Zuruecksetzen', [{ method: 'recovery', timestamp: 1 }], true],
    ['ein Einmalzeichen', [{ method: 'otp', timestamp: 1 }], true],
    ['die Kurzform als Text', ['otp'], true],
    ['eine Anmeldung mit Passwort', [{ method: 'password', timestamp: 1 }], false],
    ['Link und Passwort zusammen', [{ method: 'otp' }, { method: 'password' }], false],
    ['keine Angabe', undefined, false],
    ['eine leere Angabe', [], false],
  ])('ausEinemLink: %s', (_fall, amr, erwartet) => {
    expect(ausEinemLink(zeichen(amr))).toBe(erwartet);
  });

  it('ausEinemLink: ein Zeichen ohne lesbaren Inhalt', () => {
    expect(ausEinemLink('kein-zeichen')).toBe(false);
    expect(ausEinemLink('a.%%%.c')).toBe(false);
  });

  it('ein Link, der nicht mehr gilt, ergibt null', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 401 }));
    expect(await setzePasswort(angemeldet, 'neues-passwort')).toBeNull();
  });

  it('ein abgelehntes Passwort sagt das, ohne die Meldung des Dienstes', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"error_code":"same_password"}', { status: 422 }));
    const antwort = await setzePasswort(angemeldet, 'neues-passwort');
    expect(antwort).toMatchObject({ ok: false, code: 'passwort_ungueltig', kennung: 'passwort_abgelehnt' });
  });

  it('ein Abriss ist voruebergehend', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('fetch failed'); });
    expect(await setzePasswort(angemeldet, 'neues-passwort')).toMatchObject({ voruebergehend: true });
  });
});

describe('Anmelden mit Grenze', () => {
  it('nach fuenf falschen Anmeldungen geht die sechste nicht mehr zum Dienst', async () => {
    const g = neueAnmeldegrenze();
    dienst.signInWithPassword.mockResolvedValue(falsch);
    for (let i = 0; i < JE_ABSENDER; i++) {
      const a = await meldeAnMitGrenze('1.2.3.4', `x${i}@b.de`, 'falsch', 1000 + i, g);
      expect(a).toMatchObject({ ok: false, code: 'anmeldedaten_falsch' });
    }
    const gesperrt = await meldeAnMitGrenze('1.2.3.4', 'a@b.de', 'richtig', 2000, g);
    expect(gesperrt).toMatchObject({ ok: false, code: 'zu_viele_anmeldeversuche', kennung: 'anmeldung_gesperrt', werte: { anzahl: 15 } });
    expect(dienst.signInWithPassword).toHaveBeenCalledTimes(JE_ABSENDER);
    expect(STATUS.zu_viele_anmeldeversuche).toBe(429);
  });

  it('ein Abriss zaehlt nicht als falsche Anmeldung', async () => {
    const g = neueAnmeldegrenze();
    dienst.signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: { name: 'AuthRetryableFetchError', status: 0 } });
    for (let i = 0; i < JE_ABSENDER + 2; i++) await meldeAnMitGrenze('1.2.3.4', 'a@b.de', 'x', 1000 + i, g);
    dienst.signInWithPassword.mockResolvedValue(richtig);
    expect(await meldeAnMitGrenze('1.2.3.4', 'a@b.de', 'richtig', 3000, g)).toMatchObject({ ok: true });
  });
});
