/* ===========================================================================
   Was der Mietvertrag zur Umlage vereinbart (ADR 0433, #1394, #1599).

   Die Saetze an der Frage im Schritt „Prüfen“ und das Feld am
   Mietverhaeltnis. Satzregeln nach ADR 0334: kurz, kein „Bitte“, sagen,
   wovon die Rede ist.
   =========================================================================== */

import type { Umlagestand } from '@/lib/vertrag';

/** Der Satz ueber den Kostenarten, an denen „Umlegen“ und „Nicht umlegen“ stehen. */
export function umlageNichtVereinbartSatz(vereinbarung: 'einzeln' | 'keine'): string {
  return vereinbarung === 'keine'
    ? 'Der Mietvertrag vereinbart keine Umlage:'
    : 'Nicht im Mietvertrag vereinbart:';
}

export const UMLEGEN = 'Umlegen';
/* Im Haus mit einer Einheit statt „Wie wird verteilt?“ (ADR 0496, #1646). */
export const UMLEGEN_FRAGE = 'Auf den Mieter umlegen?';
export const NICHT_UMLEGEN = 'Nicht umlegen';

/** Das Feld am Mietverhaeltnis. */
export const UMLAGE_FELD = 'Umlage laut Vertrag';
export const UMLAGE_FELD_INFO =
  'Wenn der Vertrag nur einzelne Kostenarten oder keine Umlage vereinbart, fragt die Abrechnung bei allen anderen nach.';

export const UMLAGE_ARTEN: { wert: Umlagestand['umlagevereinbarung']; text: string }[] = [
  { wert: 'pauschal', text: 'Verweis auf die Betriebskostenverordnung' },
  { wert: 'einzeln', text: 'Kostenarten einzeln aufgezählt' },
  { wert: 'keine', text: 'Keine Umlage vereinbart' },
  { wert: null, text: 'Nicht bekannt' },
];

/** Der Verweis am Hinweis `umlagevereinbarung_unbekannt`, je Mietverhaeltnis. */
export const UMLAGE_EINTRAGEN = 'Umlage laut Vertrag eintragen';

/* Der Abschnitt auf dem Pruefbildschirm des Mietvertrags (#1394, Punkt 4):
   was der Server aus der gelesenen Umlagevereinbarung deutet. */
export const UMLAGE_ART = 'Art';
export const UMLAGE_VEREINBART = 'Vereinbart';
export const UMLAGE_NICHT_ZUGEORDNET = 'Nicht zugeordnet';
export const UMLAGE_NICHT_ZUGEORDNET_SATZ =
  'Dieser Eintrag passt zu keiner Kostenart. Die Abrechnung fragt bei jeder nicht vereinbarten Kostenart nach.';
