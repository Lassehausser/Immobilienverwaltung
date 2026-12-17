// Was im Zeitraum tatsaechlich angekommen ist.
//
// Die Tabelle `zahlung` traegt seit Migration 0001 eine Zeile je Zahlung, mit
// Datum, Betrag und Art. Gelesen wurde davon bisher **eine**: die vom
// Vermieter bestaetigte Summe am Zeitraumende. Zwoelf Monatszeilen oder
// dreihundert Kontobuchungen waeren dagelegen und nicht gesehen worden.
//
// Diese Datei ist die Regel aus ADR 0157, und sie ist klein. Ihr Wert steckt
// nicht im Rechnen, sondern in zwei Unterscheidungen, die beide still
// schiefgehen:
//
//   1. **Zwei Quellen werden nie addiert.** Eine bestaetigte Jahressumme und
//      die Buchungen desselben Jahres beschreiben dasselbe Geld. Wer sie
//      zusammenzaehlt, verdoppelt es -- und beide Zahlen sehen fuer sich
//      plausibel aus. Das ist dieselbe Doppelzaehlung wie in Issue #137, nur
//      an anderer Stelle.
//   2. **"Nichts bestaetigt" ist nicht "null bestaetigt".** Eine Summe ueber
//      null Zeilen ist null. Ohne die Unterscheidung stuende bei jedem
//      Mietverhaeltnis, das noch niemand angefasst hat, ein Rueckstand in
//      voller Hoehe des Solls.
//
// Rein und ohne Datenbank: die Regel bekommt Zeilen und gibt eine Zahl
// zurueck. Woher die Zeilen stammen -- aus einer Bestaetigung, aus einem
// Kontoimport, aus einer Eingabe von Hand -- sieht sie nie. Das ist der Grund,
// warum der Kontoimport spaeter keine Zeile hier aendert. → ADR 0156, ADR 0157

import type { Database as Datenbank } from './database.types.ts';
import { betragImZeitraum, type Betragsstufe } from './abrechnung/abrechnung.ts';
import type { Tag } from './abrechnung/zeit.ts';

/**
 * Die Arten, die `zahlung.art` kennt. → Migration 0001, 0020
 *
 * Von Hand gespiegelt, und deshalb steht die Zusage darunter: `ZahlungsartWieImSchema`
 * ist ein Uebersetzerfehler in genau der Zeile, sobald der Enum in der
 * Datenbank einen Wert bekommt, der hier fehlt -- oder umgekehrt. Ohne sie
 * liefe die Liste auseinander, und `istImZeitraum()` liesse eine neue Art
 * still in die falsche Gruppe fallen.
 */
export type Zahlungsart =
  | 'miete'
  | 'nebenkosten'
  | 'kaution'
  | 'nachzahlung'
  | 'guthaben'
  | 'sonstige'
  | 'vermieter_bestaetigt';

type Sicher<T extends true> = T;
type Gleich<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

export type ZahlungsartWieImSchema =
  Sicher<Gleich<Zahlungsart, Datenbank['public']['Enums']['zahlungsart']>>;

/**
 * Wofuer eine bestaetigte Summe steht. → Migration 0140, ADR 0399
 *
 * `vorauszahlung`: die Vorauszahlung, bestaetigt im Schritt Kosten. `miete`:
 * Kaltmiete und Vorauszahlung zusammen, bestaetigt in den Finanzen. In der
 * Datenbank Text mit Pruefbedingung (`zahlung_umfang_bekannt`, ADR 0196); die
 * Liste steht deshalb hier und dort, ohne Abgleich durch den Uebersetzer.
 */
export type Zahlungsumfang = 'vorauszahlung' | 'miete';

export type Zahlungszeile = {
  art: Zahlungsart;
  betragCent: number;
  /**
   * Nur an der bestaetigten Summe: "vollstaendig gezahlt" (ADR 0303,
   * Migration 0094). Dann gilt der vereinbarte Betrag, nicht `betragCent`.
   */
  vollstaendig?: boolean;
  /**
   * Die Vorauszahlung gilt als vollstaendig, weil der Vermieter in den
   * Finanzen die ganze Miete des Jahres als vollstaendig gezahlt bestaetigt
   * hat (ADR 0399, Punkt 5). Nur an einer Zeile aus `zeilenFuerVorauszahlung`.
   */
  ausMiete?: boolean;
};

/** Eine Zeile aus `zahlung`, soweit `zeilenFuerVorauszahlung` sie braucht. */
export type Zahlungsrohzeile = {
  art: Zahlungsart;
  betrag_cent: number | string | null;
  vorauszahlung_vollstaendig?: boolean | null;
  /** Fehlt bei Zeilen aus einem Nachbau von vor Migration 0140: dann `vorauszahlung`. */
  umfang?: Zahlungsumfang | string | null;
  miete_vollstaendig?: boolean | null;
  miete_bestaetigt_bis?: string | null;
};

/**
 * Die Zeilen eines Mietverhaeltnisses und Zeitraums, aus denen die
 * Vorauszahlung gelesen wird: im Schritt Kosten und in der Abrechnung.
 *
 * Eine in den Finanzen bestaetigte Miete ist keine Vorauszahlung und faellt
 * heraus -- mit einer Ausnahme (ADR 0399, Punkt 5): ist die Miete ueber das
 * ganze Jahr vollstaendig gezahlt (`miete_bestaetigt_bis` am Zeitraumende),
 * ist es auch die Vorauszahlung. Dann steht hier eine vollstaendig
 * bestaetigte Summe mit `ausMiete`. Ein eingetragener Betrag der Miete gilt
 * nicht: er laesst sich nicht ohne Aufteilung auf Kaltmiete und
 * Vorauszahlung verteilen (ADR 0303), und ein "bis heute" aus dem laufenden
 * Jahr reicht nicht ueber das Jahr.
 *
 * Eine eigene Angabe zur Vorauszahlung aus dem Schritt Kosten geht vor: sie
 * sagt genau das, wonach hier gefragt ist.
 */
export function zeilenFuerVorauszahlung(
  zeilen: readonly Zahlungsrohzeile[],
  zeitraumBis: Tag,
  ganzerZeitraumBezahlt?: boolean,
): Zahlungszeile[] {
  const eigene: Zahlungszeile[] = zeilen
    .filter((z) => (z.umfang ?? 'vorauszahlung') !== 'miete')
    .map((z) => ({ art: z.art, betragCent: Number(z.betrag_cent ?? 0), vollstaendig: z.vorauszahlung_vollstaendig === true }));
  if (eigene.some((z) => z.art === 'vermieter_bestaetigt')) return eigene;
  // Seit ADR 0466 sagt der Aufrufer, ob jeder Monat des Zeitraums bezahlt ist
  // (Fenster „Mieteingänge“ und die Jahresbestaetigung, als Monate gelesen,
  // `ganzerZeitraumBezahlt` in lib/finanzen/mieteingang.ts). Ohne diese Angabe
  // gilt die Jahresbestaetigung allein, wie nach ADR 0399.
  const ganzeMiete = ganzerZeitraumBezahlt ?? zeilen.some((z) => z.umfang === 'miete' && z.art === 'vermieter_bestaetigt'
    && z.miete_vollstaendig === true && z.miete_bestaetigt_bis === zeitraumBis);
  return ganzeMiete
    ? [...eigene, { art: 'vermieter_bestaetigt', betragCent: 0, vollstaendig: true, ausMiete: true }]
    : eigene;
}

/**
 * Die Kaution zaehlt nicht mit.
 *
 * Sie ist kein Entgelt fuer die Nutzung, sondern eine Sicherheit, und sie
 * gehoert dem Mieter. `lib/server/finanzen.ts` laesst sie aus demselben Grund
 * aus; hier steht dieselbe Entscheidung noch einmal, weil die beiden Stellen
 * sonst auseinanderlaufen.
 */
const ZAEHLT_NICHT: ReadonlySet<Zahlungsart> = new Set(['kaution']);

/**
 * Was der Mieter im Zeitraum gezahlt hat, in Cent -- oder `null`, wenn es
 * dazu **keine Angabe** gibt.
 *
 * `null` und `0` sind verschiedene Aussagen. `null` heisst "niemand hat etwas
 * eingetragen" und fuehrt zum Stand `offen`; `0` heisst "es ist nachweislich
 * nichts gekommen" und ist ein Rueckstand in voller Hoehe. Der Unterschied
 * entscheidet, ob der Vermieter eine Mahnung sieht oder eine leere Zeile.
 *
 * **Einzelzahlungen schlagen die bestaetigte Summe.** Liegt beides vor, gilt
 * die feinere Angabe, und die groebere wird ausgelassen statt addiert. Die
 * bestaetigte Summe ist damit der Rueckfallweg und nicht der Normalfall --
 * ohne dass der Vermieter etwas umstellen muesste.
 *
 * Die Zeilen sind die des **einen** Mietverhaeltnisses und die des Zeitraums.
 * Beides einzugrenzen ist Sache dessen, der sie holt; diese Datei prueft es
 * nicht nach, weil sie Datum und Mietverhaeltnis gar nicht sieht.
 */
export function istImZeitraum(zeilen: readonly Zahlungszeile[], sollCent?: number): number | null {
  const zaehlende = zeilen.filter((z) => !ZAEHLT_NICHT.has(z.art));

  const einzeln = zaehlende.filter((z) => z.art !== 'vermieter_bestaetigt');
  if (einzeln.length > 0) return summe(einzeln);

  const bestaetigt = zaehlende.filter((z) => z.art === 'vermieter_bestaetigt');
  // "Vollstaendig gezahlt" folgt dem vereinbarten Betrag (ADR 0303).
  if (sollCent !== undefined && bestaetigt.some((z) => z.vollstaendig)) return sollCent;
  if (bestaetigt.length > 0) return summe(bestaetigt);

  return null;
}

/**
 * Was die Abrechnung als geleistete Vorauszahlung abzieht. ADR 0303.
 *
 * Nur die Angabe des Vermieters, also die bestaetigte Summe des Zeitraums:
 * eine Einzelzahlung vom Konto kann die ganze Miete sein, und Kaltmiete ist
 * keine Betriebskostenvorauszahlung. Wie eine solche Zahlung aufzuteilen ist,
 * ist offen, bis der Kontoimport kommt.
 *
 * - `vollstaendig`: abgezogen wird der vereinbarte Betrag, wie ihn der
 *   Rechenkern rechnet. Der Aufrufer laesst die Angabe dann weg.
 * - `betrag`: abgezogen wird dieser Betrag.
 * - `null`: keine Angabe. Die Abrechnung haelt an.
 */
export function geleisteteVorauszahlung(
  zeilen: readonly Zahlungszeile[],
): { art: 'vollstaendig' } | { art: 'betrag'; cent: number } | null {
  const bestaetigt = zeilen.filter((z) => z.art === 'vermieter_bestaetigt');
  if (bestaetigt.length === 0) return null;
  if (bestaetigt.some((z) => z.vollstaendig)) return { art: 'vollstaendig' };
  return { art: 'betrag', cent: summe(bestaetigt) };
}

/**
 * Ganze Cent, und keine Division. → Regel 1, ADR 0004
 *
 * `reduce` ueber Ganzzahlen bleibt ganzzahlig, solange nichts geteilt wird.
 * Hier wird nichts geteilt.
 */
function summe(zeilen: readonly Zahlungszeile[]): number {
  return zeilen.reduce((n, z) => n + z.betragCent, 0);
}

/**
 * Eine Vorauszahlungsstufe: ab diesem Tag gilt dieser Betrag je Monat, getrennt
 * nach Betriebs- und Heizkosten wie in `vorauszahlung_zeitraum`.
 */
export type Vorauszahlungsstufe = {
  abTag: Tag;
  betriebskostenCent: number;
  heizkostenCent: number;
};

/**
 * Was ein Mietverhaeltnis im Zeitraum haette vorauszahlen sollen, in Cent.
 *
 * **Dieselbe Rechnung wie das Ergebnis.** Tagesgenau ueber
 * `betragImZeitraum`, Betriebs- und Heizkosten je fuer sich und erst dann
 * zusammen, genau wie `vorauszahlungImZeitraum` im Rechenkern. Bis zum
 * 2026-10-05 zaehlte der Schritt Kosten jeden angefangenen Monat ganz: bei
 * einem Einzug am 15. Maerz stand dort der volle Maerz, die Abrechnung
 * rechnete einen halben, und aus dem Unterschied wurde ein Rueckstand, den es
 * nicht gibt (Issue #644).
 *
 * Geschnitten wird auf Mietverhaeltnis und Zeitraum, und zusaetzlich auf den
 * Beginn der ersten Stufe. Beginnt die erste Stufe nach dem Einzug, haelt der
 * Rechenkern an und rechnet nicht; hier steht dann nur, was bekannt ist,
 * statt die erste Stufe rueckwaerts zu verlaengern.
 *
 * Wie im Rechenkern zaehlt nur der Beginn einer Stufe. Eine Stufe gilt bis
 * zur naechsten.
 */
export function sollImZeitraum(
  stufen: readonly Vorauszahlungsstufe[],
  mietverhaeltnis: { von: Tag; bis: Tag },
  zeitraum: { von: Tag; bis: Tag },
): number {
  if (stufen.length === 0) return 0;
  const ersteStufe = stufen.reduce((a, s) => (s.abTag < a ? s.abTag : a), stufen[0].abTag);
  const von = [mietverhaeltnis.von, zeitraum.von, ersteStufe].reduce((a, b) => (a > b ? a : b));
  const bis = mietverhaeltnis.bis < zeitraum.bis ? mietverhaeltnis.bis : zeitraum.bis;
  const teil = (wert: (s: Vorauszahlungsstufe) => number): Betragsstufe[] =>
    stufen.map((s) => ({ abTag: s.abTag, betragCent: wert(s) }));
  return betragImZeitraum(teil((s) => s.betriebskostenCent), von, bis)
    + betragImZeitraum(teil((s) => s.heizkostenCent), von, bis);
}
