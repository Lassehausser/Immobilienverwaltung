/* ===========================================================================
   Was an einer Zeile der Rechnungsmaske zuruecksetzt, wenn ihre Kostenart
   wechselt, ueber die Kostenartwahl wie ueber einen der Kandidaten.

   - Die Antwort auf die Rueckfrage: eine Antwort zu einer anderen Kostenart
     weist der Server ab (#790).
   - Warum die Lesung keine Kostenart vorschlug und welche infrage kamen
     (ADR 0261): mit einer gewaehlten Kostenart ist das beantwortet.
   - Der Vorschlag „nicht umlegen“ (ADR 0360): er gilt einer Zeile
     Abrechnungsdienst und nur ihr. Bis zur Pruefung von
     rechnungsmaske-server, Runde 6, Befund 1, blieb er stehen und stand dann
     unter jeder anderen Kostenart mit Rueckfrage.
   =========================================================================== */

export function beiKostenartwechsel(code: string): {
  kostenart_code: string;
  klaerung_antwort: "";
  warum: null;
  kandidaten: string[];
  nichtUmlegen: null;
} {
  return { kostenart_code: code, klaerung_antwort: "", warum: null, kandidaten: [], nichtUmlegen: null };
}
