/**
 * Heute, nach deutscher Zeit. Die eine Uhr des Servers fuer Kalendertage.
 *
 * Der Server laeuft in UTC. Bis zum 2026-10-21 schnitt jeder Weg den Tag
 * selbst aus `new Date().toISOString()`, und zwischen Mitternacht und 1 Uhr
 * (Winter) bzw. 2 Uhr (Sommer) deutscher Zeit war das noch der Vortag:
 * Versanddatum, Stichtag der Abrechnung, Soll der Finanzen, Monate zur Wahl.
 * Die Oberflaeche nimmt seit #1273 die Ortszeit; beide sollen denselben Tag
 * sehen (#1284, Punkt 5).
 *
 * Zeitstempel bleiben UTC. Gemeint ist hier nur der Kalendertag.
 */

const ZONE = 'Europe/Berlin';

const FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Der Kalendertag in Deutschland, JJJJ-MM-TT. `jetzt` nur fuer Tests. */
export function heute(jetzt: Date = new Date()): string {
  const teile = Object.fromEntries(FORMAT.formatToParts(jetzt).map((t) => [t.type, t.value]));
  return `${teile.year}-${teile.month}-${teile.day}`;
}

/** Der laufende Monat in Deutschland, JJJJ-MM. */
export function laufenderMonat(jetzt: Date = new Date()): string {
  return heute(jetzt).slice(0, 7);
}

/** Das laufende Kalenderjahr in Deutschland. */
export function laufendesJahr(jetzt: Date = new Date()): number {
  return Number(heute(jetzt).slice(0, 4));
}
