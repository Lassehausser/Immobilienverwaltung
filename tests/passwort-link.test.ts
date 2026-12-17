// Am echten Anmeldedienst: ein Zeichen aus dem Link zum Passwort setzen gilt
// fuer `/api/passwort`, eines aus einer Anmeldung nicht. #699, Durchsicht vom
// 2026-11-04, Befund 1.
//
// `ausEinemLink` liest die Angabe `amr` im Zeichen. Wie der Dienst die Wege
// dort nennt, steht nicht im Repository; dieser Test haelt es am Dienst fest,
// den `scripts/lege-person-an.mjs --link` benutzt (`generateLink`, Art
// `recovery`). Der Dienstschluessel legt nur an und raeumt auf.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';

import { ausEinemLink } from '@/lib/server/passwort';

// Gegen welche Datenbank, prueft tests/datenbank-ziel.mjs vor jeder Datei.
const hindernis = process.env.ISOLATIONSTEST !== 'ja'
  ? 'ISOLATIONSTEST ist nicht auf "ja" gesetzt; dieser Test legt ein Konto an und löscht es wieder.'
  : !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY
    ? 'NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY und SUPABASE_SERVICE_ROLE_KEY müssen gesetzt sein.'
    : null;

describe('Passwort setzen nur mit dem Link (am Dienst)', () => {
  if (hindernis) {
    it('ist nicht prüfbar, weil die Voraussetzungen fehlen', () => {
      throw new Error(hindernis);
    });
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const dienst = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const kennung = Math.random().toString(36).slice(2, 10);
  const email = `passwort-link-${kennung}@example.invalid`;
  const passwort = `P!${kennung}xyz12`;
  let id = '';

  const neuerClient = () => createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });

  beforeAll(async () => {
    const { data, error } = await dienst.auth.admin.createUser({
      email,
      password: passwort,
      email_confirm: true,
      app_metadata: { eingeladen: true },
    });
    if (error) throw new Error(`Anlegen fehlgeschlagen: ${error.message}`);
    id = data.user.id;
  });

  afterAll(async () => {
    if (id) await dienst.auth.admin.deleteUser(id);
  });

  it('ein Zeichen aus dem Link gilt', async () => {
    const { data: link, error } = await dienst.auth.admin.generateLink({ type: 'recovery', email });
    if (error) throw new Error(`Link fehlgeschlagen: ${error.message}`);
    const { data, error: fehlerBeimPruefen } = await neuerClient().auth.verifyOtp({
      token_hash: link.properties.hashed_token,
      type: 'recovery',
    });
    if (fehlerBeimPruefen || !data.session) throw new Error(`Link nicht angenommen: ${fehlerBeimPruefen?.message}`);
    expect(ausEinemLink(data.session.access_token)).toBe(true);
  });

  it('ein Zeichen aus einer Anmeldung gilt nicht, auch nicht nach dem Erneuern', async () => {
    const client = neuerClient();
    const { data, error } = await client.auth.signInWithPassword({ email, password: passwort });
    if (error || !data.session) throw new Error(`Anmeldung fehlgeschlagen: ${error?.message}`);
    expect(ausEinemLink(data.session.access_token)).toBe(false);
    const { data: erneuert, error: fehlerBeimErneuern } = await client.auth.refreshSession({
      refresh_token: data.session.refresh_token,
    });
    if (fehlerBeimErneuern || !erneuert.session) throw new Error(`Erneuern fehlgeschlagen: ${fehlerBeimErneuern?.message}`);
    expect(ausEinemLink(erneuert.session.access_token)).toBe(false);
  });
});
