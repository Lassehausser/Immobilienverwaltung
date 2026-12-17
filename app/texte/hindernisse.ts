// Die Saetze zu den Hindernissen aus lib/rechnen.ts.
//
// Diese Datei gehoert der Oberflaeche. Wer sie aendert, aendert, was der
// Vermieter liest, und nichts weiter — der Kern kennt sie nicht und rechnet
// ohne sie. Siehe ADR 0049.
//
// Vollstaendigkeit prueft der Typ und kein Skript. `Texte` ist ueber
// `Hindernis['art']` gebildet: fehlt eine Art, meldet tsc einen Fehler, und
// eine Art, die es nicht gibt, ebenso. Ein Waechter, der nicht vergessen
// werden kann, weil er nicht aufgerufen werden muss.

import type { Hindernis } from '@/lib/rechnen';

type Texte = {
  [K in Hindernis['art']]: (h: Extract<Hindernis, { art: K }>) => string;
};

const TEXTE: Texte = {
  keine_wohnung: () => 'Es ist keine Einheit angelegt.',
  kein_mietverhaeltnis: () => 'In diesem Zeitraum ist kein Mietverhältnis erfasst.',
  keine_vorauszahlung: (h) => `${h.mietverhaeltnis}: keine Vorauszahlung hinterlegt.`,
  keine_personenzahl: (h) => `${h.mietverhaeltnis}: keine Personenzahl hinterlegt, und es wird nach Personen verteilt.`,
  wohnung_fehlt: (h) => `${h.mietverhaeltnis}: die zugeordnete Einheit fehlt.`,
  // „geprüfte“ seit dem 2026-10-28: der Server zaehlt nur bestaetigte
  // Rechnungen (lib/server/abrechnung.ts, `belege`), und hochgeladene, noch
  // nicht gepruefte lasen sich mit „liegt keine Rechnung“ wie verloren
  // (Testlauf Abrechnung, Notiz 4).
  keine_rechnung: () => 'Noch keine geprüfte Rechnung in diesem Zeitraum.',
  beleg_ungeprueft: (h) => `${h.beleg}: noch nicht als geprüft gespeichert.`,
  kein_schluessel: (h) => `${h.beleg}: bei einer Kostenart ist nicht gewählt, wie verteilt wird.`,
  direktzuordnung_ohne_wohnung: (h) =>
    `${h.beleg}: eine direkt zugeordnete Kostenart nennt keine Einheit.`,

  // Der eine Fall, der schon fertigen Text mitbringt. Der Rechenkern wirft
  // mehrzeilige Meldungen mit Handlungsanweisung; sie hier zu ersetzen hiesse,
  // sie zu verkuerzen. Bis das entschieden ist, gehen sie durch.
  rechenkern: (h) => h.meldung,
};

/** Der Satz zu einem Hindernis. */
export function hindernisText(h: Hindernis): string {
  // Die Umleitung ueber ein untypisiertes Zwischenstueck ist noetig, weil
  // TypeScript den Bezug zwischen `h.art` und dem passenden Eintrag an einer
  // Stelle mit unbekanntem `art` nicht herstellt. Die Vollstaendigkeit ist
  // oben bereits geprueft; hier geht nur die Zuordnung verloren.
  const text = TEXTE[h.art] as (x: Hindernis) => string;
  return text(h);
}
