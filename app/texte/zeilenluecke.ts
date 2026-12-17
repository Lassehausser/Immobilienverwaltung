// Der Satz zur Zeilenlücke (Issue #137).
//
// Seit Issue #789 (2026-10-06) angezeigt, nach dem Bestaetigen in der
// Rechnungsmaske; bis dahin las keine Seite die Luecke. Kein Platzhalter mehr:
// der Wortlaut ist Nicos (Lasses Entscheidung m). Der Kern liefert die drei
// Zahlen, alles andere steht hier.
//
// **Keine Deutung.** Eine frühere Fassung riet, woran die Lücke liegen könnte
// — „kann so gewollt sein", „vielleicht eine halbe Rechnung". Beides ist
// herausgenommen worden (Entscheidung vom 2026-09-22): das erste ist falsch,
// denn eine Position, die nicht umgelegt wird, bekommt den Schlüssel „nicht
// umlagefähig" und zählt trotzdem mit; das zweite ist eine Vermutung, die der
// Kern nicht belegen kann. Bleiben die Zahlen.
//
// **Es ist unsere Lücke, nicht seine.** Der Satz darf nicht klingen, als habe
// der Vermieter etwas falsch gemacht — er sagt, dass wir nicht alles erfasst
// haben. Und er darf nicht wie eine Sperre klingen: der Beleg ist bestätigt,
// wenn er erscheint.

import { betragEur } from "@/app/anbindung/format";
import type { Zeilenluecke } from "@/app/anbindung";

/** Titel und Satz zu einer Zeilenlücke. Der Titel steht fett darüber. */
export function zeilenlueckeText(z: Zeilenluecke): { titel: string; satz: string } {
  /* ADR 0358, Punkt 7, Issue #1039. PLATZHALTER vom Server-Zweig: Wortlaut
     offen, Nico. Die Zeilen ergeben genau den Betrag ohne Umsatzsteuer; es
     fehlt keine Zeile, sondern die Steuer. Umgerechnet wird nichts. */
  if (z.art === "ohne_umsatzsteuer") {
    return {
      titel: "Zeilen ohne Umsatzsteuer",
      satz: `Die Zeilen ergeben ${betragEur(z.summeCent)}, den Betrag ohne Umsatzsteuer. Die Rechnung nennt `
        + `${betragEur(z.betragCent)} mit Umsatzsteuer.`,
    };
  }
  return {
    titel: "Nicht alle Zeilen erfasst",
    satz: `Die erfassten Zeilen ergeben ${betragEur(z.summeCent)}, die Rechnung nennt `
      + `${betragEur(z.betragCent)}. Es fehlen ${betragEur(z.luecke)}. Auch Zeilen, die nicht umgelegt werden, `
      + 'gehören erfasst, mit dem Schlüssel „nicht umlagefähig“.',
  };
}
