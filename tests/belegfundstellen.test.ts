// Die Fundstellen eines Belegs, aus der Datenbank (Issue #360).
//
// Die Suche selbst prueft lib/beleg/__tests__/bloecke.test.ts ohne Datenbank.
// Hier steht, was nur mit ihr zu pruefen ist: ein Beleg, den es nicht gibt,
// einer ohne Lesung, und einer eines anderen Kontos.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { belegfundstellen } from '@/lib/server/belegfundstellen';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

type Konto = { id: string; email: string; passwort: string };
const kennung = Math.random().toString(36).slice(2, 10);
const kontoA: Konto = { id: '', email: `fund-a-${kennung}@example.invalid`, passwort: `F!${kennung}abc` };
const kontoB: Konto = { id: '', email: `fund-b-${kennung}@example.invalid`, passwort: `F!${kennung}xyz` };
let alsA: { client: SupabaseClient; benutzerId: string; email: string; token: string };
let belegB = '';

async function anlegen(k: Konto): Promise<void> {
  const { data, error } = await dienst!.auth.admin.createUser({
    email: k.email, password: k.passwort, email_confirm: true,
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  k.id = data.user.id;
  const pf = await dienst!.from('profil').insert({ id: k.id, anzeigename: 'Fundstellen' });
  if (pf.error) throw new Error(`Profil: ${pf.error.message}`);
}

beforeAll(async () => {
  if (!laufen) return;
  await anlegen(kontoA);
  await anlegen(kontoB);
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: kontoA.email, password: kontoA.passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  alsA = { client, benutzerId: kontoA.id, email: kontoA.email, token: an.data.session?.access_token ?? '' };

  const b = await dienst!.from('beleg').insert({
    benutzer_id: kontoB.id, lieferant: 'Stadtwerke Nord', dokumentart: 'rechnung',
  }).select('id').single();
  if (b.error) throw new Error(`Beleg B: ${b.error.message}`);
  belegB = b.data.id;
});

afterAll(async () => {
  if (!laufen) return;
  if (kontoA.id) await dienst!.auth.admin.deleteUser(kontoA.id);
  if (kontoB.id) await dienst!.auth.admin.deleteUser(kontoB.id);
});

describe.runIf(laufen)('belegfundstellen', () => {
  it('kennt einen Beleg nicht, den es nicht gibt', async () => {
    const ergebnis = await belegfundstellen(alsA, '00000000-0000-4000-8000-000000000000');
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.code).toBe('beleg_nicht_gefunden');
  });

  it('antwortet fuer eine Rechnung ohne Lesung mit einer leeren Sammlung', async () => {
    const b = await dienst!.from('beleg').insert({
      benutzer_id: kontoA.id, lieferant: 'Stadtwerke Nord', dokumentart: 'rechnung',
    }).select('id').single();
    expect(b.error).toBeNull();
    const ergebnis = await belegfundstellen(alsA, b.data!.id);
    expect(ergebnis).toEqual({ ok: true, beleg_id: b.data!.id, fundstellen: {} });
  });

  it('sieht den Beleg eines anderen Kontos nicht', async () => {
    const ergebnis = await belegfundstellen(alsA, belegB);
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.code).toBe('beleg_nicht_gefunden');
  });
});
