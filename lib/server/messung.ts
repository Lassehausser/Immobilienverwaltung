// Wie lange eine Anfrage auf Anmeldung und Datenbank wartet, und wie oft.
//
// Anlass vom 2026-10-15: Seiten bauen sich spuerbar langsam auf. Die
// Durchsicht des Codes fand Anfragen mit rund zwanzig Datenbankrunden
// hintereinander (`ladeUndRechne`) und eine Pruefung der Anmeldung bei
// Supabase in jeder Anfrage, aber keine einzige gemessene Zahl dazu. Diese
// Datei liefert die Zahl, bevor etwas umgebaut wird.
//
// Gemessen wird am `fetch` des Clients, also an jeder Fahrt, die wirklich
// das Haus verlaesst: Anmeldung, Datenbank, Ablage. Keine Abfrage muss dafuer
// angefasst werden. Je Anfrage entsteht eine Zeile auf der Konsole, die
// `scripts/ladezeiten.mjs` aus dem Protokoll von `next dev` zusammenzaehlt.
//
// Nur unter `next dev`, oder mit `LADEZEIT_MESSEN=1` fuer die gebaute
// Fassung. Sonst laeuft kein einziger Takt davon.

export type Fahrtart = 'anmeldung' | 'datenbank' | 'ablage';
export type Fahrt = { art: Fahrtart; von: number; bis: number };
export type Messung = { beginn: number; fahrten: Fahrt[] };

export type Auswertung = {
  gesamtMs: number;
  /** Zeit, in der mindestens eine Anmeldefahrt lief. */
  anmeldungMs: number;
  /** Zeit, in der mindestens eine Fahrt zu Datenbank oder Ablage lief. */
  datenbankMs: number;
  /** Wie oft der Server auf die Datenbank wartete, ohne dass schon eine Fahrt lief. */
  runden: number;
  fahrten: number;
  /** Was bleibt: Rechnen, Zusammenstellen, Antwort schreiben. */
  restMs: number;
};

export function messungAn(): boolean {
  return process.env.NODE_ENV === 'development' || process.env.LADEZEIT_MESSEN === '1';
}

export function neueMessung(jetzt: number = performance.now()): Messung {
  return { beginn: jetzt, fahrten: [] };
}

function artDer(eingabe: Parameters<typeof fetch>[0]): Fahrtart {
  const roh = typeof eingabe === 'string' ? eingabe : eingabe instanceof URL ? eingabe.href : eingabe.url;
  const pfad = (() => { try { return new URL(roh).pathname; } catch { return roh; } })();
  if (pfad.startsWith('/auth/')) return 'anmeldung';
  if (pfad.startsWith('/storage/')) return 'ablage';
  return 'datenbank';
}

/**
 * Ein `fetch`, das jede Fahrt in `messung` eintraegt.
 *
 * Gezaehlt wird bis zum Eintreffen der Kopfzeilen. Das Lesen des Rumpfs
 * faellt in den Rest; bei den Antworten dieser Anwendung ist es klein.
 */
export function gemessen(
  messung: Messung,
  grund: typeof fetch = fetch,
  uhr: () => number = () => performance.now(),
): typeof fetch {
  return async (eingabe, init) => {
    const von = uhr();
    try {
      return await grund(eingabe, init);
    } finally {
      messung.fahrten.push({ art: artDer(eingabe), von, bis: uhr() });
    }
  };
}

/** Die Laenge der Vereinigung, also Zeit, in der mindestens eine lief. */
function belegt(fahrten: Fahrt[]): number {
  const sortiert = [...fahrten].sort((a, b) => a.von - b.von);
  let summe = 0;
  let offenVon = -Infinity;
  let offenBis = -Infinity;
  for (const f of sortiert) {
    if (f.von > offenBis) {
      if (offenBis > offenVon) summe += offenBis - offenVon;
      offenVon = f.von;
      offenBis = f.bis;
    } else if (f.bis > offenBis) {
      offenBis = f.bis;
    }
  }
  if (offenBis > offenVon) summe += offenBis - offenVon;
  return summe;
}

/** Wie oft eine Fahrt begann, waehrend keine andere mehr lief. */
function rundenDer(fahrten: Fahrt[]): number {
  const sortiert = [...fahrten].sort((a, b) => a.von - b.von);
  let runden = 0;
  let bisher = -Infinity;
  for (const f of sortiert) {
    if (f.von >= bisher) runden += 1;
    bisher = Math.max(bisher, f.bis);
  }
  return runden;
}

export function werteAus(messung: Messung, ende: number): Auswertung {
  const anmeldung = messung.fahrten.filter((f) => f.art === 'anmeldung');
  const datenbank = messung.fahrten.filter((f) => f.art !== 'anmeldung');
  const gesamtMs = ende - messung.beginn;
  return {
    gesamtMs,
    anmeldungMs: belegt(anmeldung),
    datenbankMs: belegt(datenbank),
    runden: rundenDer(datenbank),
    fahrten: datenbank.length,
    restMs: Math.max(0, gesamtMs - belegt(messung.fahrten)),
  };
}

const KENNUNG = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Der Pfad ohne Kennungen, damit gleiche Anfragen zusammenfallen und keine Kennung im Protokoll steht. */
export function ohneKennung(pfad: string): string {
  return pfad.replace(KENNUNG, ':id');
}

/**
 * Die Zeile fuer die Konsole. Ihr Aufbau ist fest, `scripts/ladezeiten.mjs`
 * liest sie mit einem regulaeren Ausdruck zurueck.
 */
export function messzeile(methode: string, pfad: string, seite: string | null, a: Auswertung): string {
  const ms = (wert: number) => `${Math.round(wert)} ms`;
  return `Ladezeit ${methode} ${ohneKennung(pfad)} von ${seite ? ohneKennung(seite) : '-'}: `
    + `${ms(a.gesamtMs)} gesamt, Anmeldung ${ms(a.anmeldungMs)}, `
    + `Datenbank ${ms(a.datenbankMs)} in ${a.runden} Runden mit ${a.fahrten} Fahrten, `
    + `Rest ${ms(a.restMs)}`;
}

/** Woher die Anfrage kam, nur der Pfad der Seite. */
export function seiteDer(anfrage: Request): string | null {
  const herkunft = anfrage.headers.get('referer');
  if (!herkunft) return null;
  try { return new URL(herkunft).pathname; } catch { return null; }
}
