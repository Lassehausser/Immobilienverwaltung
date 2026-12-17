// Die echte Anmeldung nach ADR 0067.
//
// Unterschied zur Testsitzung aus ADR 0046 in einem Satz: dort haelt der
// Server die Zugangsdaten und der Browser nennt nur einen Buchstaben, hier
// nennt der Mensch seine eigene Adresse und sein eigenes Passwort und der
// Server hat keine Zugangsdaten mehr zu halten.
//
// Was gleich bleibt und das Entscheidende ist: die Sitzung ist eine **echte
// Supabase-Sitzung**. Das Token gehoert dem angemeldeten Nutzer, und die
// Zugriffsregeln aus ADR 0010 gelten darauf unveraendert. Ein Dienstschluessel
// kommt hier so wenig vor wie in lib/server/sitzung.ts — ADR 0045, Pruefung 1
// haelt das maschinell.

import { createClient } from '@supabase/supabase-js';
import type { AbmeldungAngenommen, AnmeldungAngenommen, Fehler } from '../vertrag.ts';
import { ANMELDEGRENZE, minutenBis, type Anmeldegrenze } from './anmeldegrenze.ts';
import { absage, istVerbindungsfehler, mitUrsache } from './supabase.ts';

export type Anmeldeantwort = AnmeldungAngenommen | Fehler;

/** Adresse und oeffentlicher Schluessel des Projekts, oder die Absage, dass sie fehlen. */
export function zugangsdaten(): { url: string; anon: string } | Fehler {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return mitUrsache(
      absage('zugangsdaten_fehlen', 'server_nicht_eingerichtet', {}),
      'NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt.',
    );
  }
  return { url, anon };
}

/**
 * Ob eine Absage des Anmeldedienstes nur fuer den Augenblick gilt: ein
 * Abriss, ein kranker Dienst (`istVerbindungsfehler`) oder 429, zu viele
 * Anfragen.
 *
 * 429 sagt nichts ueber Adresse, Passwort oder Schein. Alle Anmeldungen und
 * Erneuerungen gehen von diesem Server aus, und Supabase zaehlt seine Grenze
 * je Absender (`[auth.rate_limit]` in supabase/config.toml) - fuer den Dienst
 * sind alle Vermieter derselbe. Bis zum 2026-10-21 kam 429 beim Erneuern als
 * `erneuerung_abgelehnt` an, und wer die Grenze flutete, meldete damit jeden
 * ab, dessen Token gerade ablief; beim Anmelden hiess es "passen nicht
 * zusammen". Befund M2 der Sicherheitspruefung vom 2026-10-20. Beim Abmelden
 * galt 429 schon als voruebergehend (`meldeAb` unten).
 */
function voruebergehend(f: { name?: string; status?: number }): boolean {
  return istVerbindungsfehler(f) || f.status === 429;
}

/** Die Absage dann, beim Anmelden und beim Erneuern, aus dem Katalog (Regel 10). */
export function anmeldungNichtErreicht(): Fehler {
  return { ...absage('anmeldedienst_nicht_erreichbar', 'anmeldung_nicht_erreicht', {}), voruebergehend: true };
}

/**
 * Meldet mit den Angaben des Nutzers an.
 *
 * Das Passwort reist durch diese Funktion und endet in `signInWithPassword`.
 * Es wird nicht in eine Meldung geschrieben, nicht protokolliert und nicht
 * zurueckgegeben; die einzige Spur der Anmeldung ist der Vermerk aus
 * lib/server/protokoll.ts, und der traegt die Adresse, nie das Passwort.
 */
export async function meldeMitPasswortAn(email: string, passwort: string): Promise<Anmeldeantwort> {
  const zugang = zugangsdaten();
  if ('ok' in zugang) return zugang;
  const { url, anon } = zugang;

  const client = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: passwort,
  });

  // Nur fuer den Augenblick: dann ist ueber Adresse und Passwort nichts
  // gesagt, und "passen nicht zusammen" waere falsch. Die Absage verraet so
  // wenig wie die andere, sie haengt nicht an der Adresse.
  if (error && voruebergehend(error)) {
    return anmeldungNichtErreicht();
  }

  // Die Meldung von Supabase wird bewusst **nicht** durchgereicht. Sie
  // unterscheidet zwischen unbekannter Adresse, falschem Passwort und nicht
  // bestaetigter Adresse; wer das an der Maske sieht, kann Adressen
  // durchprobieren, bis eine davon anders antwortet.
  if (error || !data.session || !data.user) {
    return absage('anmeldedaten_falsch', 'anmeldedaten_falsch', {});
  }

  return {
    ok: true,
    token: data.session.access_token,
    laeuft_ab: data.session.expires_at ?? null,
    erneuerung: data.session.refresh_token ?? null,
    benutzer_id: data.user.id,
    email: data.user.email ?? email,
  };
}

/**
 * Meldet an, aber nicht ueber die Anmeldegrenze hinaus (ADR 0452, #699).
 *
 * Vor dem Anmeldedienst gefragt: ist die Grenze erreicht, geht die Anfrage gar
 * nicht erst zu Supabase und zaehlt dort nicht gegen alle. Nur
 * `anmeldedaten_falsch` zaehlt als falsche Anmeldung; ein Abriss sagt nichts
 * ueber Adresse und Passwort.
 */
export async function meldeAnMitGrenze(
  absender: string,
  email: string,
  passwort: string,
  jetzt: number = Date.now(),
  grenze: Anmeldegrenze = ANMELDEGRENZE,
): Promise<Anmeldeantwort> {
  const adresse = email.trim().toLowerCase();
  const bis = grenze.gesperrtBis(absender, adresse, jetzt);
  if (bis !== null) {
    return absage('zu_viele_anmeldeversuche', 'anmeldung_gesperrt', { anzahl: minutenBis(bis, jetzt) });
  }
  const antwort = await meldeMitPasswortAn(email, passwort);
  if (antwort.ok) grenze.vermerkeErfolg(adresse);
  else if (antwort.code === 'anmeldedaten_falsch') grenze.vermerkeFehlschlag(absender, adresse, jetzt);
  return antwort;
}

/**
 * Macht aus dem Erneuerungsschein ein neues Paar aus Token und Schein.
 *
 * Das Token gilt eine Stunde (`jwt_expiry`), und bis zum 2026-09-20 war danach
 * Schluss: wer laenger an der Einrichtung sass, bekam beim naechsten Knopf
 * "Sitzung abgelaufen" und verlor, was er eingetragen hatte (Issue #216).
 *
 * Zwei Absagen, und sie bedeuten Verschiedenes. Lehnt der Dienst den Schein
 * ab, hilft nur neu anmelden. War der Dienst nicht zu erreichen, ist ueber den
 * Schein nichts gesagt — dann darf die Oberflaeche es noch einmal versuchen.
 */
export async function erneuereSitzung(erneuerung: string): Promise<Anmeldeantwort> {
  const zugang = zugangsdaten();
  if ('ok' in zugang) return zugang;
  const { url, anon } = zugang;

  const client = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.refreshSession({ refresh_token: erneuerung });

  if (error && voruebergehend(error)) {
    return anmeldungNichtErreicht();
  }
  if (error || !data.session || !data.user) {
    return absage('erneuerung_abgelehnt', 'sitzung_abgelaufen', {});
  }

  return {
    ok: true,
    token: data.session.access_token,
    laeuft_ab: data.session.expires_at ?? null,
    erneuerung: data.session.refresh_token ?? null,
    benutzer_id: data.user.id,
    email: data.user.email ?? '',
  };
}

/*
 * Hoechstlaengen fuer das, was ungeprueft an den Anmeldedienst geht. Eine
 * Adresse hat nach RFC 5321 hoechstens 320 Zeichen, ein Passwort aus einem
 * Passwortmanager selten mehr als 128; 1024 ist reichlich. Ein Schein von
 * Supabase ist kurz. Bis zum 2026-10-22 ging auch ein Passwort von 2 MB an
 * den Dienst und zaehlte gegen die gemeinsame Grenze (Befund 15 der zweiten
 * Sicherheitspruefung). Was laenger ist, gilt als fehlende Angabe.
 */
const HOECHSTENS_EMAIL = 320;
const HOECHSTENS_PASSWORT = 1024;
const HOECHSTENS_SCHEIN = 1024;

/** Ob der Rumpf einer Erneuerung den Schein traegt. */
export function alsErneuerung(wert: unknown): string | null {
  if (typeof wert !== 'object' || wert === null) return null;
  const { erneuerung } = wert as { erneuerung?: unknown };
  if (typeof erneuerung !== 'string' || erneuerung.length > HOECHSTENS_SCHEIN) return null;
  return erneuerung.trim() !== '' ? erneuerung : null;
}

/** Ob der Rumpf einer Anmeldung die beiden Pflichtangaben traegt. */
export function alsAnmeldedaten(wert: unknown): { email: string; passwort: string } | null {
  if (typeof wert !== 'object' || wert === null) return null;
  const { email, passwort } = wert as { email?: unknown; passwort?: unknown };
  if (typeof email !== 'string' || typeof passwort !== 'string') return null;
  if (email.trim() === '' || passwort === '') return null;
  if (email.length > HOECHSTENS_EMAIL || passwort.length > HOECHSTENS_PASSWORT) return null;
  return { email, passwort };
}

// --- Abmelden. ADR 0396, Issue #699 Punkt 1 ---------------------------------
//
// Bis zum 2026-10-18 vergass "Abmelden" die Sitzung nur im Browser. Am Server
// blieb sie gueltig, und mit dem Erneuerungsschein liessen sich weiter neue
// Token holen -- wer ihn einmal hatte, etwa ein eingeschleustes Skript, blieb
// angemeldet, bis jemand das Passwort wechselte.
//
// Beendet wird nur die Sitzung dieses Geraets (`scope=local`, Lasse,
// Entscheidung 10). Mit dem Token des Nutzers und ohne Dienstschluessel
// (ADR 0045): der Anmeldedienst beendet genau die Sitzung, die das Token
// nennt, und keine andere.

export type Abmeldeantwort = AbmeldungAngenommen | Fehler;

/** Wie der Dienst auf das Beenden geantwortet hat. */
type Widerruf = 'beendet' | 'token_ungueltig' | 'nicht_erreichbar';

/** Ein Aufruf von `POST /auth/v1/logout?scope=local` mit dem Token. */
async function widerrufe(url: string, anon: string, token: string): Promise<Widerruf> {
  try {
    const antwort = await fetch(`${url.replace(/\/$/, '')}/auth/v1/logout?scope=local`, {
      method: 'POST',
      headers: { apikey: anon, Authorization: `Bearer ${token}` },
    });
    // 204 beendet. 404: die Sitzung gibt es am Server nicht mehr, sie ist
    // also schon beendet.
    if (antwort.ok || antwort.status === 404) return 'beendet';
    if (antwort.status === 401 || antwort.status === 403) return 'token_ungueltig';
    return 'nicht_erreichbar';
  } catch {
    return 'nicht_erreichbar';
  }
}

/**
 * Beendet die Sitzung am Server.
 *
 * Mit dem Token, solange es gilt. Ist es abgelaufen -- es gilt eine Stunde --,
 * holt der Schein ein frisches, und mit dem wird beendet: sonst bliebe gerade
 * der Schein gueltig, um den es geht. Fehlt beides oder taugt beides nicht,
 * gibt es nichts zu beenden, und die Antwort sagt es (`widerrufen: false`).
 */
export async function meldeAb(token: string | null, erneuerung: string | null): Promise<Abmeldeantwort> {
  const zugang = zugangsdaten();
  if ('ok' in zugang) return zugang;
  const { url, anon } = zugang;
  const nichtErreicht = (): Fehler => ({
    ...absage('anmeldedienst_nicht_erreichbar', 'abmelden_nicht_erreicht', {}),
    voruebergehend: true,
  });

  if (token) {
    const mitToken = await widerrufe(url, anon, token);
    if (mitToken === 'beendet') return { ok: true, widerrufen: true };
    if (mitToken === 'nicht_erreichbar') return nichtErreicht();
  }
  if (!erneuerung) return { ok: true, widerrufen: false };

  const client = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.refreshSession({ refresh_token: erneuerung });
  // 429: zu viele Erneuerungen gerade. Ueber den Schein ist damit nichts
  // gesagt, wie bei einem Dienst, der nicht antwortet.
  if (error && voruebergehend(error)) return nichtErreicht();
  // Der Schein gilt nicht mehr: dann ist auch mit ihm nichts mehr zu holen.
  if (error || !data.session) return { ok: true, widerrufen: false };

  const mitSchein = await widerrufe(url, anon, data.session.access_token);
  if (mitSchein === 'beendet') return { ok: true, widerrufen: true };
  if (mitSchein === 'nicht_erreichbar') return nichtErreicht();
  return { ok: true, widerrufen: false };
}

/**
 * Was die Abmeldung aus der Anfrage braucht: das Token aus dem Kopf und den
 * Schein aus dem Rumpf, beides freiwillig. Fuer die Durchreiche unter
 * app/api/abmeldung/, die selbst nichts liest.
 */
export async function meldeAbAus(anfrage: Request): Promise<Abmeldeantwort> {
  const kopf = anfrage.headers.get('authorization') ?? '';
  const token = kopf.toLowerCase().startsWith('bearer ') ? kopf.slice(7).trim() : '';
  const rumpf = await anfrage.json().catch(() => null);
  return meldeAb(token || null, alsErneuerung(rumpf));
}
