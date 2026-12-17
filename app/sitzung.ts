// Die Sitzung auf der Seite des Browsers.
//
// Liegt unter app/ und nicht unter lib/, weil der Ort den Besitz entscheidet:
// das hier ist Mechanik der Oberflaeche, wie app/speicher.ts. Siehe ADR 0048.
//
// Das Token liegt im localStorage. Es ist kurzlebig und gilt nur fuer einen
// Testbestand in der Uebungsdatenbank (ADR 0046); mit einer echten Anmeldung
// waere derselbe Ort die falsche Wahl.

import { loescheAlleEntwuerfe } from './entwurf';

const SCHLUESSEL = 'hausverwaltung.sitzung.v1';

export type Bestand = 'a' | 'b';

export type Sitzung = { bestand: Bestand; token: string; laeuftAb: number | null };

export function ladeSitzung(): Sitzung | null {
  if (typeof window === 'undefined') return null;
  try {
    const roh = window.localStorage.getItem(SCHLUESSEL);
    if (!roh) return null;
    const s = JSON.parse(roh) as Partial<Sitzung>;
    if (typeof s.token !== 'string' || (s.bestand !== 'a' && s.bestand !== 'b')) return null;
    // Ein abgelaufenes Token wegzuwerfen ist freundlicher, als jede Anfrage
    // damit gegen die Wand laufen zu lassen. laeuftAb steht in Sekunden.
    if (typeof s.laeuftAb === 'number' && s.laeuftAb * 1000 < Date.now()) return null;
    return { bestand: s.bestand, token: s.token, laeuftAb: s.laeuftAb ?? null };
  } catch {
    return null;
  }
}

function speichere(s: Sitzung | null): void {
  if (typeof window === 'undefined') return;
  if (s === null) window.localStorage.removeItem(SCHLUESSEL);
  else window.localStorage.setItem(SCHLUESSEL, JSON.stringify(s));
}

/** Meldet den Bestand an. Der Server haelt die Zugangsdaten, nicht der Browser. */
export async function nimmBestandAn(bestand: Bestand): Promise<Sitzung | string> {
  const antwort = await fetch('/api/sitzung', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ bestand }),
  });
  if (antwort.status === 404) {
    return 'Die Testsitzung ist nicht freigegeben. Setze TESTSITZUNG=ja in .env.';
  }
  const d = await antwort.json().catch(() => null);
  if (!antwort.ok || !d?.ok) return d?.grund ?? `Anmeldung gescheitert (${antwort.status}).`;
  const sitzung: Sitzung = { bestand: d.bestand, token: d.token, laeuftAb: d.laeuft_ab ?? null };
  speichere(sitzung);
  return sitzung;
}

export function meldeAb(): void {
  speichere(null);
  // Die Entwuerfe der Einrichtung tragen keine Nutzerkennung im Schluessel.
  // Ohne diese Zeile erbt der naechste Bestand im selben Browser die halb
  // ausgefuellten Formulare des vorigen. Nicht abgewartet: das Raeumen darf
  // das Abmelden nicht aufhalten, und misslingen kann es nur, wenn der
  // Speicher ohnehin gesperrt ist.
  void loescheAlleEntwuerfe();
}

/**
 * `fetch` mit dem Token der laufenden Sitzung.
 *
 * Jede Anfrage an eine eigene Route geht hierueber. Wer sie vergisst, bekommt
 * 401 und nicht etwa eine leere Liste — das ist Absicht: eine leere Antwort
 * saehe aus wie "keine Daten vorhanden".
 */
export async function fetchMitSitzung(pfad: string, optionen: RequestInit = {}): Promise<Response> {
  const sitzung = ladeSitzung();
  const kopf = new Headers(optionen.headers);
  if (sitzung) kopf.set('Authorization', `Bearer ${sitzung.token}`);
  return fetch(pfad, { ...optionen, headers: kopf });
}
