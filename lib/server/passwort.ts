// Das eigene Passwort setzen, mit dem Link, den der Betreiber verschickt.
// ADR 0452, Punkte 4 bis 6; Issue #699.
//
// Der Link aus `scripts/lege-person-an.mjs --link` fuehrt ueber Supabase auf
// die Seite `/passwort-setzen` und traegt ein Token, das fuer genau dieses
// Konto gilt. Die Seite schickt es wie jedes andere im Kopf; die Route prueft
// es mit `clientFuerAnfrage`, und hier wird nur noch das Passwort gesetzt.
//
// Ueber den Anmeldedienst selbst (`PUT /auth/v1/user`) und nicht ueber
// `auth.updateUser()`: das verlangt eine im Client gespeicherte Sitzung, und
// der Server haelt keine (`persistSession: false`, wie in anmeldung.ts). Kein
// Dienstschluessel: das Token des Menschen genuegt, und ADR 0045 haelt den
// Schluessel aus lib/ heraus.
//
// Danach meldet der Server mit dem neuen Passwort an. Die Seite bekommt
// dieselbe Antwort wie nach `POST /api/anmeldung` und braucht keinen zweiten
// Schritt; das Token aus dem Link wird nicht weiter benutzt.

import type { Fehler } from '../vertrag.ts';
import { anmeldungNichtErreicht, meldeMitPasswortAn, zugangsdaten, type Anmeldeantwort } from './anmeldung.ts';
import { absage, type Angemeldet } from './supabase.ts';

/** Zehn Zeichen, wie im Dashboard und im Anlegeskript (ADR 0396, Punkt 3). */
export const MINDESTLAENGE = 10;
/** Die Grenze von bcrypt, mit dem Supabase Passwoerter ablegt. Bytes, nicht Zeichen. */
export const HOECHSTENS_BYTES = 72;

/** Das Passwort aus dem Rumpf, oder die Absage, warum es so nicht geht. */
export function alsNeuesPasswort(rumpf: unknown): { passwort: string } | Fehler {
  const roh = typeof rumpf === 'object' && rumpf !== null ? (rumpf as { passwort?: unknown }).passwort : undefined;
  // Ein fehlendes Passwort ist ein zu kurzes: derselbe Satz am selben Feld.
  const passwort = typeof roh === 'string' ? roh : '';
  if (passwort.length < MINDESTLAENGE) {
    return absage('passwort_ungueltig', 'passwort_zu_kurz', { anzahl: MINDESTLAENGE }, 'passwort');
  }
  if (Buffer.byteLength(passwort, 'utf8') > HOECHSTENS_BYTES) {
    return absage('passwort_ungueltig', 'passwort_zu_lang', {}, 'passwort');
  }
  return { passwort };
}

/** Die Wege, auf denen ein Zeichen aus einem Link entsteht. */
const AUS_EINEM_LINK = new Set(['recovery', 'otp', 'magiclink', 'invite']);

/**
 * Ob ein Zeichen aus einem Link stammt und nicht aus einer Anmeldung.
 *
 * Bis zum 2026-11-04 setzte jedes gueltige Zeichen ein neues Passwort, auch
 * eines aus einer gewoehnlichen Anmeldung. Wer ein solches Zeichen erbeutete,
 * etwa aus dem Speicher des Browsers, setzte ein eigenes Passwort und behielt
 * das Konto (#699, Durchsicht vom 2026-11-04, Befund 1). Jetzt gilt nur ein
 * Zeichen, dessen Angabe `amr` allein Wege ueber einen Link nennt. Die
 * Unterschrift hat `clientFuerAnfrage` schon geprueft; hier wird nur gelesen.
 * Die Namen der Wege bestaetigt `tests/passwort-link.test.ts` am echten Dienst.
 */
export function ausEinemLink(token: string): boolean {
  const teil = token.split('.')[1];
  if (!teil) return false;
  let amr: unknown;
  try {
    amr = (JSON.parse(Buffer.from(teil, 'base64url').toString('utf8')) as { amr?: unknown }).amr;
  } catch {
    return false;
  }
  if (!Array.isArray(amr) || amr.length === 0) return false;
  return amr.every((eintrag) => {
    const weg = typeof eintrag === 'string' ? eintrag : (eintrag as { method?: unknown } | null)?.method;
    return typeof weg === 'string' && AUS_EINEM_LINK.has(weg);
  });
}

/**
 * Setzt das Passwort des angemeldeten Kontos und meldet damit an.
 *
 * `null` heisst: der Anmeldedienst hat das Token nicht angenommen, der Link
 * gilt also nicht mehr. Dasselbe, wenn das Zeichen gar nicht aus einem Link
 * stammt (`ausEinemLink`): fuer die Seite ist das ein Link, der nicht gilt. Die Route antwortet dann wie bei jeder abgelaufenen
 * Sitzung (`antwortNichtAngemeldet`); die Seite weiss, dass sie aus einem
 * Link kam, und sagt das.
 */
export async function setzePasswort(angemeldet: Angemeldet, passwort: string): Promise<Anmeldeantwort | null> {
  if (!ausEinemLink(angemeldet.token)) return null;
  const zugang = zugangsdaten();
  if ('ok' in zugang) return zugang;
  const { url, anon } = zugang;

  let antwort: Response;
  try {
    antwort = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        apikey: anon,
        authorization: `Bearer ${angemeldet.token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ password: passwort }),
    });
  } catch {
    return anmeldungNichtErreicht();
  }

  if (antwort.status === 401 || antwort.status === 403) return null;
  if (antwort.status === 429 || antwort.status >= 500) return anmeldungNichtErreicht();
  // 422: zu schwach oder dasselbe wie bisher (`weak_password`,
  // `same_password`). Die Meldung des Dienstes wird nicht durchgereicht.
  if (!antwort.ok) return absage('passwort_ungueltig', 'passwort_abgelehnt', {}, 'passwort');

  return meldeMitPasswortAn(angemeldet.email, passwort);
}
