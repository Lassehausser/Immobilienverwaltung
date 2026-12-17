// Welche Kostenarten Kosten der zentralen Heizungs- und Warmwasseranlage sind
// und welchen Kreis von Einheiten sie treffen. ADR 0487, Issue #1651.
// Rein: kein Netz, keine Datenbank.
//
// Recherchiert am 2026-11-11, nicht anwaltlich geprueft (zwei Ausarbeitungen
// im Laufordner des Testlaufs vom 2026-11-10, `befunde/recht-heizkosten-*.md`;
// Fachaussagen in docs/fachwissen/verteilerschluessel.md, Abschnitte 3 und 7).
//
// Die Liste steht hier und nicht in lib/katalog.ts, weil sie keine Aussage
// ueber eine einzelne Kostenart ist, sondern ueber den Kreis der Einheiten,
// den sie trifft. Der Rechenkern kennt keine Kostenart; er bekommt je Zeile den
// Kreis (`Kostenzeile.kreis`) und je Einheit, woran sie haengt.
//
// Die drei Gruppen der Recherche:
// - `ENTFAELLT`: fuer eine Einheit, die nicht an der Zentralanlage haengt,
//   entfaellt die Kostenart; die Einheiten im Kreis tragen sie.
// - `BLEIBT`: die Kostenart trifft jede Einheit wie bisher. Dazu alle Codes,
//   die in keiner der drei Gruppen stehen.
// - `UNKLAR`: die Recherche entscheidet es nicht; verteilt wird wie bisher
//   ueber alle Einheiten (ADR 0487, Offene Punkte).

import type { Versorgungskreis } from './abrechnung/abrechnung.ts';

export type { Versorgungskreis };

/**
 * Was fuer eine Einheit ausserhalb des Kreises entfaellt, und der Kreis.
 *
 * Wartung, Schornsteinfeger und Messdienst stehen seit Lasses Antwort vom
 * 2026-11-11 hier (Issue #1651, Rueckfrage 2): in einem Objekt, in dem eine
 * Einheit nicht an der Zentralheizung haengt, sind sie Kosten der
 * Zentralanlage. Ihr Kreis ist die ganze Anlage, Heizung und Warmwasser
 * zusammen. Eine Rechnung fuer die eigene Therme einer Einheit ordnet der
 * Vermieter dieser Einheit direkt zu; sie geht nicht ueber den Kreis.
 */
export const ENTFAELLT: Readonly<Record<string, Versorgungskreis>> = {
  heizung: 'heizung',
  warmwasser: 'warmwasser',
  heizung_warmwasser_verbunden: 'verbunden',
  messgeraetemiete_heizung: 'heizung',
  messgeraetemiete_warmwasser: 'warmwasser',
  heizung_wartung: 'anlage',
  schornsteinfeger: 'anlage',
  messdienst: 'anlage',
};

/** Was jede Einheit trifft, ausdruecklich genannt. Alle uebrigen Codes gehoeren dazu. */
export const BLEIBT: readonly string[] = ['wasserversorgung', 'entwaesserung', 'messgeraetemiete_kaltwasser'];

/**
 * Was die Recherche nicht entscheidet. Verteilt wie bisher. Die
 * Feuerstaettenschau und der Betriebsstrom der Therme haben keinen eigenen
 * Code: sie stehen unter `schornsteinfeger` und `heizung` und folgen dort deren
 * Kreis (ADR 0487, Offene Punkte).
 */
export const UNKLAR: readonly string[] = ['wartung_unbestimmt'];

/** Der Kreis einer Kostenart, oder null: sie trifft jede Einheit. Rein. */
export function kreisDerKostenart(code: string | null | undefined): Versorgungskreis | null {
  if (!code) return null;
  return Object.hasOwn(ENTFAELLT, code) ? ENTFAELLT[code] : null;
}

/**
 * Die Kostenarten der eigenen Therme einer Einheit, wenn die Rechnung ihr
 * direkt zugeordnet ist: an ihnen haengt die Frage, ob die Mieter Wartung und
 * Schornsteinfeger selbst tragen (ADR 0487, Punkt 2).
 */
export const KOSTEN_DER_EIGENEN_THERME: readonly string[] = ['heizung_wartung', 'schornsteinfeger'];

/** Die Antwort auf die Frage nach Wartung und Schornsteinfeger der eigenen Therme. */
export type ThermeWartung = 'mieter_selbst' | 'vermieter_legt_um';

/** Ob ein Wert eine Antwort ist. Rein. */
export function istThermeWartung(wert: unknown): wert is ThermeWartung {
  return wert === 'mieter_selbst' || wert === 'vermieter_legt_um';
}

/** Was der Kern und die Pruefung von einer Einheit brauchen. */
export type Versorgte = {
  id: string;
  /** Fehlt oder null: ja (Migration 0157, Vorgabe). */
  an_zentralheizung?: boolean | null;
  warmwasser_zentral?: boolean | null;
};

/** Ob die Einheit an der Zentralheizung haengt. Fehlt die Angabe: ja. Rein. */
export function anZentralheizung(e: Pick<Versorgte, 'an_zentralheizung'>): boolean {
  return e.an_zentralheizung !== false;
}

/** Ob das Warmwasser der Einheit aus der zentralen Anlage kommt. Fehlt die Angabe: ja. Rein. */
export function warmwasserZentral(e: Pick<Versorgte, 'warmwasser_zentral'>): boolean {
  return e.warmwasser_zentral !== false;
}
