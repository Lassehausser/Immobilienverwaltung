// Ein Absturz ins Protokoll. ADR 0514, Issue #1740.
//
// `antwortFehler()` in ./supabase.ts haelt jede Absage fest, die eine Route
// selbst gibt. Wirft eine Route dagegen eine Ausnahme, die sie nicht faengt,
// antwortet Next mit 500, und `antwortFehler()` sieht davon nichts. Bis zum
// 2026-11-17 stand so ein Absturz nur im Log der Maschine bei Fly. Next ruft
// dafuer `onRequestError` in `instrumentation.ts` an der Wurzel; das ruft hier.
//
// Geschrieben wird dieselbe Handlung wie bei einem Serverfehler,
// `anfrage.gescheitert`, aber mit dem Code `absturz` statt `serverfehler`:
// so sieht die naechtliche Zaehlung (scripts/serverfehler.sql) beides, und
// man kann beides auseinanderhalten.
//
// **Doppelt wird nichts gezaehlt.** Next ruft `onRequestError` nur fuer eine
// Ausnahme, die bis zu ihm durchschlaegt. Eine Route, die `antwortFehler()`
// ruft, gibt eine Antwort zurueck und wirft nicht.
//
// **Nur mit Konto.** `protokoll.benutzer_id` ist Pflicht und die
// Zugriffsregel nimmt nur Zeilen des eigenen Kontos (Migration 0026, 0059).
// Das Konto steht im Zeichen der Anfrage (`Authorization: Bearer`), wie bei
// `clientFuerAnfrage`. Fehlt es oder gilt es nicht, bleibt es bei einer
// Zeile auf der Konsole, und die Zaehlung sieht den Absturz nicht. Das
// betrifft die Seiten selbst (sie tragen kein Zeichen) und jede Route vor der
// Anmeldung.
//
// Wirft nie: ein Fehler beim Festhalten darf den Fehler nicht ueberdecken.

import type { Json } from '../database.types.ts';
import { clientMitToken } from './supabase.ts';

/** Was Next zur Anfrage mitgibt (`onRequestError`, zweites Argument). */
export type Absturzanfrage = {
  path: string;
  method: string;
  headers: Record<string, string | string[] | undefined>;
};

/** Was Next zum Ort mitgibt (`onRequestError`, drittes Argument), soweit es hier zaehlt. */
export type Absturzort = {
  routerKind?: string;
  routePath?: string;
  routeType?: string;
};

/** Ein Client, der als Traeger des Zeichens handelt. In Tests ersetzt. */
type NeuerClient = (token: string) => Pick<ReturnType<typeof clientMitToken>, 'auth' | 'from'>;

/** Der Pfad ohne Anfrageteil: dort koennen Eingaben stehen. */
function pfadDer(anfrage: Absturzanfrage): string {
  return String(anfrage.path ?? '').split(/[?#]/)[0];
}

/** Die Art der Ausnahme, etwa `TypeError`. Kein Inhalt. */
function artDer(fehler: unknown): string {
  if (fehler instanceof Error) return fehler.name || 'Error';
  return typeof fehler;
}

/** Die Ursache im Wortlaut, wie bei `antwortFehler` nur fuers Protokoll. */
function ursacheDer(fehler: unknown): string {
  const text = fehler instanceof Error ? `${fehler.name}: ${fehler.message}` : String(fehler);
  return text.length > 2000 ? `${text.slice(0, 1999)}…` : text;
}

/** Die Kennung, unter der Next den Fehler auf die Konsole schreibt. */
function digestDer(fehler: unknown): string | null {
  const digest = (fehler as { digest?: unknown } | null)?.digest;
  return typeof digest === 'string' ? digest : null;
}

/**
 * Die Einzelheiten der Zeile, in derselben Form wie bei `vermerkeAbsage`
 * (Methode, Pfad, Status, Code, Feld, Meldung, Ursache), dazu wo es geschah.
 * Die Meldung nennt nur die Art der Ausnahme und kann so in die Zaehlung bei
 * GitHub; der Wortlaut steht unter `ursache`.
 */
export function absturzEinzelheiten(fehler: unknown, anfrage: Absturzanfrage, ort: Absturzort): Json {
  return {
    methode: String(anfrage.method ?? '').toUpperCase(),
    pfad: pfadDer(anfrage),
    status: 500,
    code: 'absturz',
    feld: null,
    meldung: `Absturz: ${artDer(fehler)}`,
    ursache: ursacheDer(fehler),
    art: ort.routeType ?? null,
    route: ort.routePath ?? null,
    digest: digestDer(fehler),
  };
}

/** Das Zeichen aus der Kopfzeile, wie `clientFuerAnfrage` es liest. Sonst leer. */
export function zeichenDer(anfrage: Absturzanfrage): string {
  const roh = anfrage.headers?.authorization ?? anfrage.headers?.Authorization;
  const kopf = Array.isArray(roh) ? roh[0] ?? '' : roh ?? '';
  return kopf.toLowerCase().startsWith('bearer ') ? kopf.slice(7).trim() : '';
}

/**
 * Haelt einen Absturz fest: immer eine Zeile auf der Konsole, und mit
 * gueltigem Zeichen eine Zeile `anfrage.gescheitert` im Protokoll des
 * Kontos. Gibt zurueck, ob die Zeile im Protokoll steht.
 */
export async function vermerkeAbsturz(
  fehler: unknown,
  anfrage: Absturzanfrage,
  ort: Absturzort,
  neuerClient: NeuerClient = clientMitToken,
): Promise<boolean> {
  try {
    const einzelheiten = absturzEinzelheiten(fehler, anfrage, ort) as Record<string, Json>;
    const token = zeichenDer(anfrage);
    // Ohne Ursache: die schreibt Next selbst mit dem Stapel auf die Konsole.
    console.error(`absturz: ${JSON.stringify({
      methode: einzelheiten.methode, pfad: einzelheiten.pfad, art: einzelheiten.art,
      route: einzelheiten.route, digest: einzelheiten.digest, mit_zeichen: token !== '',
    })}`);
    if (!token) return false;

    const client = neuerClient(token);
    const { data, error } = await client.auth.getClaims(token);
    const sub = data?.claims?.sub;
    if (error || typeof sub !== 'string' || !sub) return false;

    const { error: schreibfehler } = await client.from('protokoll').insert({
      benutzer_id: sub,
      handlung: 'anfrage.gescheitert',
      gegenstand: null,
      gegenstand_id: null,
      einzelheiten,
    });
    if (schreibfehler) {
      console.error(`Protokoll: anfrage.gescheitert (absturz) nicht vermerkt — ${schreibfehler.message}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`Protokoll: anfrage.gescheitert (absturz) nicht vermerkt — ${e instanceof Error ? e.message : String(e)}`);
    return false;
  }
}
