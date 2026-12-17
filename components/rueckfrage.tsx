"use client";

import { createPortal } from "react-dom";
import { Knopf } from "./knopf";
import { useFenster } from "./fenster";

/* ===========================================================================
   Eine kurze Rueckfrage als Fenster, etwa vor dem Entfernen eines Namens oder
   wenn die Anschrift nicht zum gewaehlten Objekt passt.

   Bis zum 2026-11-09 auch die Rueckfrage vor dem Uebernehmen eines
   Pruefbildschirms, solange noch eine Angabe „prüfen“ trug: „Sind alle
   Angaben richtig?“ (ADR 0274). Sie ist mit ADR 0477 entfallen (Lasse, #1606:
   „eigentlich immer weg“); seither hat der Baustein keinen eigenen Satz mehr,
   jeder Aufrufer sagt, wonach er fragt.

   Ueber ein Portal am <body>, wie die anderen Fenster: die Karte hat einen
   Weichzeichner und waere sonst der Rahmen fuer `fixed`.
   =========================================================================== */

export function Rueckfrage({
  onJa,
  onZurueck,
  jaText,
  titel,
  satz,
  zurueckText = "Zurück",
  fokusAufZurueck = false,
}: {
  onJa: () => void;
  onZurueck: () => void;
  jaText: string;
  titel: string;
  satz: string;
  zurueckText?: string;
  /* Wo das Ja etwas schwer Umkehrbares ausloest, steht der Fokus auf
     „Zurück“: Enter soll dann nicht bestaetigen. */
  fokusAufZurueck?: boolean;
}) {
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ onEscape: onZurueck });
  return createPortal(
    <div
      ref={ref}
      className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
      style={{ background: "var(--color-abdunklung)" }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titelId}
        className="w-[440px] max-w-full bg-[var(--glas-schwebend)] backdrop-blur-2xl backdrop-saturate-150 border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 shadow-[var(--shadow-schwebend)]"
      >
        <h2 id={titelId} className="text-h3">{titel}</h2>
        <p className="mt-a2 text-fliess text-text/70">{satz}</p>
        <div className="mt-a5 flex flex-wrap justify-end gap-a3">
          <Knopf art="still" onClick={onZurueck} autoFocus={fokusAufZurueck}>{zurueckText}</Knopf>
          {/* Der Fokus steht auf "Ja": wer geprueft hat, bestaetigt mit Enter. */}
          <Knopf art="primaer" onClick={onJa} autoFocus={!fokusAufZurueck}>{jaText}</Knopf>
        </div>
      </div>
    </div>,
    document.body,
  );
}
