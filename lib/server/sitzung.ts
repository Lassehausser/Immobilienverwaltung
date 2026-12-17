// Die Testsitzung nach ADR 0046.
//
// Kein Anmeldebildschirm, aber eine echte Sitzung: der Server meldet sich mit
// Zugangsdaten aus .env an und gibt das Token weiter. Damit gelten die
// Zugriffsregeln unveraendert; ein Dienstschluessel in der Anwendung wuerde sie
// aufheben und kommt nach ADR 0045 auch nicht mehr an app/ vorbei.
//
// Die Identitaeten sind **Bestaende, keine Personen**. A ist der gemeinsame
// Arbeitsbestand, den beide sehen und bedienen; B existiert allein, um die
// Trennung zu beweisen. Beide Personen koennen beide annehmen. Folge: das
// Protokoll zeigt den Bestand, nicht die Person.
//
// Faellt weg, sobald es fremde Nutzer gibt — Stufe C aus ADR 0016.

import { createClient } from '@supabase/supabase-js';
import type { Bestand, Fehler, SitzungAngenommen } from '../vertrag.ts';
import { absage, mitUrsache } from './supabase.ts';

export type { Bestand };

export type Sitzungsantwort = SitzungAngenommen | Fehler;

/**
 * Ob die Testsitzung ueberhaupt angeboten wird.
 *
 * Zwei Bedingungen und nicht eine: `TESTSITZUNG=ja` ist eine Absicht,
 * `NODE_ENV !== 'production'` eine Tatsache. Eine vergessene Umgebungsvariable
 * in einer produktiven Umgebung waere sonst eine offene Tuer.
 */
export function testsitzungErlaubt(): boolean {
  return process.env.TESTSITZUNG === 'ja' && process.env.NODE_ENV !== 'production';
}

function zugangsdaten(bestand: Bestand): { email: string; passwort: string } | null {
  const gross = bestand.toUpperCase();
  const email = process.env[`TESTBESTAND_${gross}_EMAIL`];
  const passwort = process.env[`TESTBESTAND_${gross}_PASSWORT`];
  if (!email || !passwort) return null;
  return { email, passwort };
}

/** Meldet serverseitig an und gibt das Token zurueck. */
export async function meldeAn(bestand: Bestand): Promise<Sitzungsantwort> {
  const daten = zugangsdaten(bestand);
  if (!daten) {
    return mitUrsache(
      absage('zugangsdaten_fehlen', 'server_nicht_eingerichtet', {}),
      `Für Bestand ${bestand.toUpperCase()} fehlen TESTBESTAND_${bestand.toUpperCase()}_EMAIL `
        + `oder TESTBESTAND_${bestand.toUpperCase()}_PASSWORT in .env. `
        + 'Anlegen mit: node scripts/lege-testnutzer-an.mjs',
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return mitUrsache(
      absage('zugangsdaten_fehlen', 'server_nicht_eingerichtet', {}),
      'NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt.',
    );
  }

  const client = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email: daten.email,
    password: daten.passwort,
  });
  if (error || !data.session || !data.user) {
    return mitUrsache(
      absage('anmeldung_gescheitert', 'anmeldung_nicht_erreicht', {}),
      `Bestand ${bestand.toUpperCase()}: ${error?.message ?? 'keine Sitzung'}`,
    );
  }

  // benutzer_id und email reisen mit, seit die Oberflaeche diese Route als
  // Anmeldung benutzt: sie zeigt an, wer angemeldet ist, und haette die Angabe
  // sonst in einem zweiten Aufruf holen muessen. Siehe ADR 0063.
  return {
    ok: true,
    bestand,
    token: data.session.access_token,
    laeuft_ab: data.session.expires_at ?? null,
    benutzer_id: data.user.id,
    email: data.user.email ?? daten.email,
  };
}

/** Ob der Text einen der beiden Bestaende benennt. */
export function alsBestand(wert: unknown): Bestand | null {
  return wert === 'a' || wert === 'b' ? wert : null;
}
