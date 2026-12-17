"use client";

/* ===========================================================================
   Tabs, nach den Spezimen (Jahre auf Objekte, Positionen/Verteilung auf der
   Abrechnung).

   Eine Zeile mit Haarlinie darunter. Der aktive Tab traegt Schriftschnitt 500
   und einen 2px-Strich in Schwarz auf der Haarlinie; die uebrigen stehen in
   Schwarz bei 60 %. Kein Navy - das bleibt dem primaeren Button.

   Zustaende: Hover Flaeche Beige 8 %, Fokus global, Active Beige 16 %.
   Klickflaeche 44px hoch.
   =========================================================================== */

export type Tab<T extends string> = { schluessel: T; text: string };

export function Tabs<T extends string>({
  beschriftung,
  tabs,
  aktiv,
  onWechsel,
  className = "",
}: {
  beschriftung: string;
  tabs: readonly Tab<T>[];
  aktiv: T;
  onWechsel: (schluessel: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={beschriftung}
      /* Kein Strich mehr unter der Zeile: auf Glas trennt eine Haarlinie
         nichts, weil unter ihr dieselbe durchscheinende Flaeche liegt wie
         ueber ihr. Die Reiter tragen ihre Auszeichnung jetzt selbst.

         Reicht die Zeile nicht, brechen die Reiter in eine zweite um. Acht
         Wirtschaftsjahre auf den Finanzen sind 594px breit, und auf dem Handy
         lief die Seite damit seitlich aus dem Fenster (2026-09-23). Umbrechen
         statt seitlich scrollen: das aktive Jahr ist meist das letzte, und in
         einer scrollenden Zeile stuende es ausserhalb des Blicks. */
      /* Revolut-Richtung: ein Umschalter in einer grauen Pille, der aktive
         Reiter liegt als weisse Pille darin. */
      className={`inline-flex flex-wrap gap-a1 p-a1 rounded-[22px] bg-beige-16 ${className}`}
    >
      {tabs.map((t) => {
        const ist = t.schluessel === aktiv;
        return (
          <button
            key={t.schluessel}
            type="button"
            role="tab"
            aria-selected={ist}
            onClick={() => onWechsel(t.schluessel)}
            className={
              "relative min-h-[36px] handy:min-h-[var(--groesse-klick)] px-a3 text-klein " +
              "rounded-full cursor-pointer uebergang-bedien " +
              "hover:text-text " +
              (ist
                ? "glas-aktiv text-text font-semibold"
                : "text-text/60 font-medium")
            }
          >
            {t.text}

          </button>
        );
      })}
    </div>
  );
}
