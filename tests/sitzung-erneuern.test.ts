// Ein Abriss auf dem Weg zum Anmeldedienst ist keine abgelaufene Sitzung.
//
// Bis zum 2026-09-20 kam beides als 401 "Sitzung abgelaufen" beim Nutzer an,
// und die Strecke zur gehosteten Datenbank reisst nachweislich ab (ADR 0129).
// Geprueft wird hier ohne Datenbank: der Anmeldedienst ist ein Nachbau, der
// sagt, was der Test ihm vorgibt. Ob Supabase einen echten Schein annimmt,
// prueft das nicht — das ist dessen Zusage, nicht unsere.

import { beforeEach, describe, expect, it, vi } from 'vitest';

type Auskunft = { data: { user?: unknown; session?: unknown; claims?: unknown } | null; error: { name?: string; status?: number } | null };
const dienst = {
  getClaims: vi.fn<() => Promise<Auskunft>>(),
  refreshSession: vi.fn<() => Promise<Auskunft>>(),
  signInWithPassword: vi.fn<() => Promise<Auskunft>>(),
};

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: dienst }),
}));

import { antwortNichtAngemeldet, clientFuerAnfrage, istVerbindungsfehler } from '@/lib/server/supabase';
import { alsErneuerung, erneuereSitzung, meldeMitPasswortAn } from '@/lib/server/anmeldung';
import { STATUS } from '@/lib/vertrag';

const abriss: Auskunft = { data: { user: null }, error: { name: 'AuthRetryableFetchError', status: 0 } };
const abgelehnt: Auskunft = { data: { user: null }, error: { name: 'AuthApiError', status: 401 } };
const gut: Auskunft = { data: { user: { id: 'n1', email: 'a@b.de' }, claims: { sub: 'n1', email: 'a@b.de' } }, error: null };

function anfrage(token = 't'): Request {
  return new Request('http://localhost/api/belege', { headers: { authorization: `Bearer ${token}` } });
}

beforeEach(() => {
  dienst.getClaims.mockReset();
  dienst.refreshSession.mockReset();
  dienst.signInWithPassword.mockReset();
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://dienst.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
});

describe('Was ein Verbindungsfehler ist', () => {
  it('kein Status, Status 0 und 5xx sind einer', () => {
    expect(istVerbindungsfehler({})).toBe(true);
    expect(istVerbindungsfehler({ status: 0 })).toBe(true);
    expect(istVerbindungsfehler({ status: 503 })).toBe(true);
    expect(istVerbindungsfehler({ name: 'AuthRetryableFetchError', status: 400 })).toBe(true);
  });

  it('eine Absage aus dem 4xx-Bereich ist keiner', () => {
    expect(istVerbindungsfehler({ name: 'AuthApiError', status: 401 })).toBe(false);
    expect(istVerbindungsfehler({ status: 403 })).toBe(false);
  });
});

describe('Die Sitzung der Anfrage', () => {
  it('ein abgelehntes Token gibt 401, ohne zweiten Versuch', async () => {
    dienst.getClaims.mockResolvedValue(abgelehnt);
    const a = anfrage();
    expect(await clientFuerAnfrage(a)).toBeNull();
    expect(dienst.getClaims).toHaveBeenCalledTimes(1);
    const antwort = antwortNichtAngemeldet(a);
    expect(antwort.status).toBe(401);
    expect((await antwort.json()).code).toBe('nicht_angemeldet');
  });

  it('ein einzelner Abriss wird wiederholt und faellt dem Nutzer nicht auf', async () => {
    dienst.getClaims.mockResolvedValueOnce(abriss).mockResolvedValue(gut);
    const angemeldet = await clientFuerAnfrage(anfrage());
    expect(angemeldet?.benutzerId).toBe('n1');
    expect(dienst.getClaims).toHaveBeenCalledTimes(2);
  });

  it('bleibt der Dienst aus, ist das 503 und nicht "abgelaufen"', async () => {
    dienst.getClaims.mockResolvedValue(abriss);
    const a = anfrage();
    expect(await clientFuerAnfrage(a)).toBeNull();
    expect(dienst.getClaims).toHaveBeenCalledTimes(3);
    const antwort = antwortNichtAngemeldet(a);
    expect(antwort.status).toBe(503);
    expect((await antwort.json()).code).toBe('anmeldedienst_nicht_erreichbar');
  });

  it('ohne Token wird der Dienst gar nicht gefragt', async () => {
    const a = new Request('http://localhost/api/belege');
    expect(await clientFuerAnfrage(a)).toBeNull();
    expect(dienst.getClaims).not.toHaveBeenCalled();
    expect(antwortNichtAngemeldet(a).status).toBe(401);
  });

  it('ohne Anfrage aufgerufen bleibt es bei 401', () => {
    expect(antwortNichtAngemeldet().status).toBe(401);
  });
});

describe('Die Erneuerung', () => {
  it('liefert ein neues Paar samt neuem Schein', async () => {
    dienst.refreshSession.mockResolvedValue({
      data: { user: { id: 'n1', email: 'a@b.de' }, session: { access_token: 'neu', refresh_token: 'schein2', expires_at: 123 } },
      error: null,
    });
    const antwort = await erneuereSitzung('schein1');
    expect(antwort).toEqual({ ok: true, token: 'neu', laeuft_ab: 123, erneuerung: 'schein2', benutzer_id: 'n1', email: 'a@b.de' });
  });

  it('ein abgelehnter Schein ist 401 und heisst: neu anmelden', async () => {
    dienst.refreshSession.mockResolvedValue({ data: { user: null, session: null }, error: { name: 'AuthApiError', status: 400 } });
    const antwort = await erneuereSitzung('alt');
    expect(antwort.ok).toBe(false);
    if (!antwort.ok) {
      expect(antwort.code).toBe('erneuerung_abgelehnt');
      expect(STATUS[antwort.code]).toBe(401);
    }
  });

  it('ein Abriss ist 503 und sagt nichts ueber den Schein', async () => {
    dienst.refreshSession.mockResolvedValue({ data: { user: null, session: null }, error: { name: 'AuthRetryableFetchError', status: 0 } });
    const antwort = await erneuereSitzung('schein1');
    expect(antwort.ok).toBe(false);
    if (!antwort.ok) expect(STATUS[antwort.code]).toBe(503);
  });

  it('429 vom Dienst ist 503 und sagt nichts ueber den Schein', async () => {
    // Befund M2 der Sicherheitspruefung vom 2026-10-20: alle Erneuerungen
    // kommen fuer Supabase von diesem Server. Wer die Grenze flutet, darf
    // damit niemanden abmelden.
    dienst.refreshSession.mockResolvedValue({ data: { user: null, session: null }, error: { name: 'AuthApiError', status: 429 } });
    const antwort = await erneuereSitzung('schein1');
    expect(antwort.ok).toBe(false);
    if (!antwort.ok) {
      expect(antwort.code).toBe('anmeldedienst_nicht_erreichbar');
      expect(STATUS[antwort.code]).toBe(503);
      expect(antwort.voruebergehend).toBe(true);
    }
  });

  it('der Rumpf braucht den Schein als nichtleere Zeichenkette', () => {
    expect(alsErneuerung({ erneuerung: 'x' })).toBe('x');
    expect(alsErneuerung({ erneuerung: ' ' })).toBeNull();
    expect(alsErneuerung({ erneuerung: 5 })).toBeNull();
    expect(alsErneuerung(null)).toBeNull();
  });
});

describe('Die Anmeldung', () => {
  it('falsche Angaben heissen: passen nicht zusammen', async () => {
    dienst.signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: { name: 'AuthApiError', status: 400 } });
    const antwort = await meldeMitPasswortAn('a@b.de', 'falsch');
    expect(antwort.ok).toBe(false);
    if (!antwort.ok) expect(antwort.code).toBe('anmeldedaten_falsch');
  });

  it('429 vom Dienst ist 503 und nicht "passen nicht zusammen"', async () => {
    dienst.signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: { name: 'AuthApiError', status: 429 } });
    const antwort = await meldeMitPasswortAn('a@b.de', 'egal');
    expect(antwort.ok).toBe(false);
    if (!antwort.ok) {
      expect(antwort.code).toBe('anmeldedienst_nicht_erreichbar');
      expect(STATUS[antwort.code]).toBe(503);
      expect(antwort.voruebergehend).toBe(true);
    }
  });

  it('ein Abriss ist ebenso 503', async () => {
    dienst.signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: { name: 'AuthRetryableFetchError', status: 0 } });
    const antwort = await meldeMitPasswortAn('a@b.de', 'egal');
    expect(antwort.ok).toBe(false);
    if (!antwort.ok) expect(antwort.code).toBe('anmeldedienst_nicht_erreichbar');
  });
});
