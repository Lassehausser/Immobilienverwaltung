"use client";

import { useId } from "react";

/* ===========================================================================
   Switch.

   Ein Schalter fuer eine Ja/Nein-Einstellung, die sofort gilt - kein
   Kontrollkaestchen, das erst mit "Speichern" wirkt. Die ganze Zeile ist
   die Klickflaeche (44px), die Beschriftung steht rechts.

   Zustandsanzeige in Navy: die Spezimen zeigen Kontrollkaestchen, Radio und
   Switch so, und das Designsystem nimmt sie ausdruecklich von "hoechstens
   ein Navy-Element" aus. Der Schalter ist in BEIDEN Zustaenden Navy -
   Entscheidung des Projektinhabers vom 2026-09-03, das Spezimen zeigt den
   Aus-Zustand in Beige. An: Navy gefuellt, weisser Knopf. Aus: weisse
   Flaeche, Navy-Rahmen, Navy-Knopf. So bleiben An und Aus unterscheidbar,
   ohne dass die Farbe wechselt.

   Bewegung: der Knopf gleitet in 200ms mit der Systemkurve - eine Bewegung
   unter 200ms, kein Federn. Bei reduzierter Bewegung kuerzt die globale
   Regel sie auf null.

   Zustaende: Hover an = Navy 10 % heller, Hover aus = Flaeche Beige 8 %;
   Fokus global (2px Navy-Outline); deaktiviert ohne Hover und Zeigefinger.
   =========================================================================== */
export function Schalter({
  beschriftung,
  hilfe,
  an,
  onWechsel,
  disabled = false,
  className = "",
}: {
  beschriftung: string;
  hilfe?: string;
  an: boolean;
  onWechsel: (an: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`flex items-center gap-a3 min-h-[var(--groesse-klick)] ${className}`}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={an}
        aria-describedby={hilfe ? `${id}-hilfe` : undefined}
        disabled={disabled}
        onClick={() => onWechsel(!an)}
        className={
          "group relative inline-flex h-[24px] w-[44px] shrink-0 items-center " +
          "rounded-full border uebergang-bedien " +
          "not-disabled:cursor-pointer disabled:cursor-not-allowed disabled:pointer-events-none " +
          (an
            ? "bg-navy border-navy hover:bg-navy-hover hover:border-navy-hover"
            : "bg-[var(--glas-zart)] border-navy hover:bg-[var(--glas-navy-12)]") +
          " disabled:opacity-40"
        }
      >
        <span
          aria-hidden="true"
          className={
            "absolute left-[2px] size-[18px] rounded-full uebergang-bedien " +
            "transition-transform " +
            (an ? "translate-x-[20px] bg-grund" : "translate-x-0 bg-navy")
          }
        />
      </button>
      <label htmlFor={id} className="text-fliess cursor-pointer select-none">
        {beschriftung}
        {hilfe ? (
          <span id={`${id}-hilfe`} className="block text-klein text-text/60">
            {hilfe}
          </span>
        ) : null}
      </label>
    </div>
  );
}
