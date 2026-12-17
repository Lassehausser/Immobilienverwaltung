// Wie es um das Lesen eines Blattes steht. ADR 0310, ADR 0311.
//
// Rein: aus den Lesungen eines Blattes und den Vermerken `lesen_seit` und
// `lesen_aufgegeben_am` (Migration 0098) folgt, ob es gelesen ist, gerade gelesen wird, noch nie
// gelesen wurde, gescheitert ist und noch einen Versuch bekommt, oder
// endgueltig gescheitert ist. Dieselbe Antwort brauchen das Zusammenfuegen
// (wann ist die Station fertig), der Lesestand (was steht offen) und das Lesen
// im Hintergrund (was ist noch zu lesen). Sie steht deshalb an einer Stelle.

import { NACHLESEN_GESCHEITERT } from './zusammenfuegen.ts';

/** Wie oft ein Blatt in einer Reihe gelesen wird: der erste Versuch und drei Wiederholungen. ADR 0311, Punkt 3. */
export const VERSUCHE = 4;

/** Wie lange vor jeder Wiederholung gewartet wird, in Sekunden. ADR 0311, Punkt 3. */
export const WIEDERHOLEN_NACH_S = [30, 60, 120] as const;

// Wie viele Blaetter zugleich gelesen werden, stand bis zum 2026-11-11 hier
// (`GLEICHZEITIG = 4`, je Station und Konto, ADR 0311, Punkt 2). Seither gilt
// eine Grenze fuer alle Konten zusammen: lib/beleg/lesetakt.ts, ADR 0489.

/**
 * Ab wann ein Vermerk `lesen_seit` als verwaist gilt. Laenger, als eine ganze
 * Reihe dauern kann: vier Versuche zu je bis zu vier Minuten (zwei Durchgaenge
 * mit je zwei Versuchen beim Anbieter) und dreieinhalb Minuten Pause, knapp
 * zwanzig Minuten. ADR 0311, Punkt 4.
 */
export const VERWAIST_NACH_MINUTEN = 30;

/** Wie weit die Uhr der Anwendung und die der Datenbank auseinander liegen duerfen. */
const UHRENSPIEL_MS = 10_000;

export type Kurzlesung = { herkunft: string; fehler: string | null; erstellt_am: string };

/**
 * Der Vorspann, mit dem ein Ausfall des Lesedienstes am Fehler der Lesung
 * steht (ADR 0420, Issue #1321): der Anbieter hat den Aufruf abgelehnt, weil
 * Schluessel, Konto oder Ausgabegrenze ihn nicht zulassen (401, 402, 403),
 * oder es gibt keinen Schluessel. Das aendert sich nicht in Minuten, und ein
 * weiterer Versuch kostet nur Zeit. Nur innen, nie an den Vermieter.
 */
export const AUSFALL_VORSPANN = 'Lesedienst ausgefallen: ';

/** Ob ein festgehaltener Fehler ein Ausfall des Lesedienstes war. ADR 0420. */
export function warAusfall(fehler: unknown): boolean {
  return typeof fehler === 'string' && fehler.startsWith(AUSFALL_VORSPANN);
}

export type Blattzustand =
  /** Fehlerfrei gelesen, oder als nicht in Frage kommend abgelehnt. */
  | 'gelesen'
  /** Der Server liest es gerade, oder wartet zwischen zwei Versuchen. */
  | 'wird_gelesen'
  /** Noch nie gelesen. */
  | 'ungelesen'
  /** Gescheitert, und die Reihe ist nicht zu Ende gekommen: es bekommt einen weiteren Versuch. */
  | 'gescheitert'
  /** Jeder Versuch der Reihe ist gescheitert, gleich woran. ADR 0310, Punkt 1. */
  | 'aufgegeben';

export type Lesezustand = {
  zustand: Blattzustand;
  /** Gescheiterte Versuche seit der letzten fehlerfreien Lesung. */
  fehlversuche: number;
  /** Wann der Server es noch einmal versucht, solange er zwischen zwei Versuchen wartet. */
  naechster_versuch: string | null;
  /**
   * Wann die juengste Lesung am Ausfall des Lesedienstes scheiterte, wenn sie
   * es tat und seither nichts gelesen ist (ADR 0420). Sonst fehlend.
   */
  ausfall_am?: string;
};

/** Ein gescheitertes Nachlesen nimmt einem Blatt nicht, dass es gelesen ist (ADR 0278, Entscheidung 9). */
export const istNachlesefehler = (l: Pick<Kurzlesung, 'fehler'>) =>
  l.fehler !== null && l.fehler.startsWith(NACHLESEN_GESCHEITERT);

/** Ob eine Lesung ein Blatt fertig macht: fehlerfrei, abgelehnt oder ein gescheitertes Nachlesen. */
export const machtFertig = (l: Pick<Kurzlesung, 'herkunft' | 'fehler'>) =>
  l.fehler === null || l.herkunft === 'abgelehnt' || istNachlesefehler(l);

/** Ob der Vermerk `lesen_seit` noch gilt. Ein unlesbarer Zeitpunkt gilt nicht. */
export function liestGerade(lesenSeit: string | null | undefined, jetzt: number): boolean {
  if (lesenSeit === null || lesenSeit === undefined) return false;
  const seit = Date.parse(lesenSeit);
  return Number.isFinite(seit) && jetzt - seit < VERWAIST_NACH_MINUTEN * 60_000;
}

/**
 * Der Zustand eines Blattes. `lesungen` in beliebiger Reihenfolge; es zaehlt
 * die juengste. `jetzt` in Millisekunden.
 *
 * Eine fertige juengste Lesung geht vor: ein Blatt, das gelesen ist, haelt
 * nichts an, auch wenn jemand es kurz nimmt, um die Lesung zurueckzugeben.
 * Aufgegeben ist ein Blatt, wenn seine letzte Reihe ohne Lesung endete
 * (`aufgegebenAm`) und seither keine fertige Lesung dazukam.
 */
export function lesezustand(
  lesungen: readonly Kurzlesung[],
  lesenSeit: string | null | undefined,
  jetzt: number,
  aufgegebenAm: string | null | undefined = null,
): Lesezustand {
  const reihe = [...lesungen].sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am));
  const juengste = reihe.at(-1);
  // Gezaehlt wird seit der letzten fehlerfreien Lesung, und nur, was der
  // Lesedienst nicht geliefert hat. Zur Auskunft; ob aufgegeben ist, sagt
  // der Vermerk.
  const letzteGute = reihe.findLastIndex((l) => l.fehler === null);
  const danach = reihe.slice(letzteGute + 1);
  const fehlversuche = danach.filter((l) => !machtFertig(l)).length;

  if (juengste !== undefined && machtFertig(juengste)) return { zustand: 'gelesen', fehlversuche, naechster_versuch: null };
  const ausfall = juengste !== undefined && warAusfall(juengste.fehler) ? { ausfall_am: juengste.erstellt_am } : {};
  if (liestGerade(lesenSeit, jetzt)) {
    // Gescheitert seit Beginn der Reihe: die Pause bis zum naechsten Versuch.
    const seit = Date.parse(String(lesenSeit)) - UHRENSPIEL_MS;
    const inDieserReihe = danach.filter((l) => Date.parse(l.erstellt_am) >= seit);
    const pause = WIEDERHOLEN_NACH_S[inDieserReihe.length - 1];
    const letzter = inDieserReihe.at(-1);
    const naechster = letzter !== undefined && pause !== undefined
      ? new Date(Date.parse(letzter.erstellt_am) + pause * 1000).toISOString() : null;
    return { zustand: 'wird_gelesen', fehlversuche, naechster_versuch: naechster, ...ausfall };
  }
  // Ein Vermerk, nach dem schon einmal fehlerfrei gelesen wurde, ist alt: er
  // gehoert zu einer frueheren Reihe.
  const letzteFehlerfreie = reihe[letzteGute];
  const vermerkAlt = aufgegebenAm != null && letzteFehlerfreie !== undefined
    && Date.parse(letzteFehlerfreie.erstellt_am) > Date.parse(aufgegebenAm);
  if (aufgegebenAm !== null && aufgegebenAm !== undefined && !vermerkAlt) {
    return { zustand: 'aufgegeben', fehlversuche, naechster_versuch: null, ...ausfall };
  }
  if (juengste === undefined) return { zustand: 'ungelesen', fehlversuche: 0, naechster_versuch: null };
  return { zustand: 'gescheitert', fehlversuche, naechster_versuch: null, ...ausfall };
}

/** Ob das Blatt fuer das Zusammenfuegen erledigt ist: gelesen, oder endgueltig gescheitert (ADR 0310, Punkt 3). */
export const erledigt = (z: Lesezustand) => z.zustand === 'gelesen' || z.zustand === 'aufgegeben';

/** Ob das Lesen im Hintergrund es (noch einmal) lesen soll. ADR 0311, Punkt 5. */
export const zuLesen = (z: Lesezustand) => z.zustand === 'ungelesen' || z.zustand === 'gescheitert';

/**
 * Ob der Server ein Blatt, dessen juengste Lesung gescheitert ist, gerade
 * noch selbst liest: seine Reihe laeuft oder wartet auf den naechsten
 * Versuch. Solange ja, ist es fuer den Vermieter nicht gescheitert, sondern
 * wird gelesen (Issue #944, Punkt 6): die Karte riet sonst zum Neuhochladen
 * oder Entfernen, waehrend der Server eine halbe Minute spaeter selbst
 * wiederholte.
 *
 * Bewusst **nicht** `gescheitert`, die abgebrochene Reihe: sie nimmt der
 * Server nur wieder auf, wenn die Einrichtung den Lesestand abfragt
 * (ADR 0311, Punkt 5). Auf jeder anderen Seite stuende das Blatt sonst ohne
 * Ende als "wird gelesen" da, ohne Knopf, der etwas tut.
 */
export const versuchtNoch = (z: Lesezustand) => z.zustand === 'wird_gelesen';
