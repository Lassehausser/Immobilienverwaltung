/* ===========================================================================
   Der Hinweis zur Einheit steht einmal da (Issue #936, B2).

   Unter dem Satz des Servers („Im Vertrag steht „2. OG links“, im Bestand
   „2.OG Mitte links“ …“) stand bis zum 2026-10-12 auf Vertrag und Abrechnung
   noch eine Zeile mit denselben zwei Werten. Sie steht nur noch, wenn der
   Satz sie nicht schon nennt.
   =========================================================================== */

export function nenntBeide(satz: string, a: { gelesen: string; bestand: string }): boolean {
  return satz.includes(a.gelesen) && satz.includes(a.bestand);
}
