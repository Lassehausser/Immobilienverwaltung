import { fensterOffen } from "./fenster";

/* ===========================================================================
   Fuer Tastenhoerer ausserhalb von `useFenster` (components/fenster.ts),
   die am `document` oder `window` haengen: das Menue der Hauptnavigation und
   der Kostendurchgang der Pruefung.

   Ein Fenster sperrt die Seite mit `inert`, aber ein Hoerer am `document`
   hoert trotzdem jede Taste. Geht ein Fenster ueber einem offenen Menue oder
   Durchgang auf - die Anmeldung, wenn mitten in der Arbeit die Sitzung
   faellt (components/sitzungsdialog.tsx) -, schloss ein Escape bis zum
   2026-10-14 beide. Vorbild ist der Rundgang (components/tour/rundgang.tsx).
   =========================================================================== */

/** Ob die Taste einem anderen gehoert: ein Fenster ist offen, oder jemand
 *  hat sie schon behandelt. Dann laesst der Hoerer sie liegen. */
export function tasteGehoertAnderem(
  e: { defaultPrevented: boolean },
  offen: boolean = fensterOffen(),
): boolean {
  return e.defaultPrevented || offen;
}
