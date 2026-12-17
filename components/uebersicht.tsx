"use client";

import { useId, useState } from "react";
import { IconStift } from "./icons";
import { Infoknopf } from "./feld";

/* ===========================================================================
   Bausteine der Übersicht in der Anwendung. → ADR 0220

   Der Bestand steht nach der Einrichtung als Übersicht: je Angabe
   Bezeichnung und Wert, nicht bearbeitbar, und ein Stift je Block. Dieselbe
   Zeile wie auf der Prüfseite des Abschlusses, damit der Vermieter seine
   Angaben dort und hier gleich liest.
   =========================================================================== */

/* Eine Angabe: Bezeichnung links, Wert rechts, wo schmal: untereinander.
   `fehlt` ersetzt den Wert durch einen leisen Satz in Taupe, der Farbe für
   „zu prüfen" - dort, wo etwas fehlt, statt eines Kastens über dem Block.

   **Schmal heißt: die Zeile selbst, nicht das Fenster.** Bis zum 2026-10-01
   hing der Wechsel an der Fensterbreite (`tablet:`). Auf der Rechnung, deren
   Spalte der Vermieter schmal ziehen kann (Teilraster), blieben Bezeichnung
   und Wert dann nebeneinander, und Datum und Betrag liefen über den Rand der
   Karte (Nico, Screenshot). Jetzt fragt die Zeile ihre eigene Breite ab
   (Container-Abfrage): unter 24rem untereinander, darüber nebeneinander.
   Der Wert bricht um, statt hinauszuragen. */
export function Uebersichtszeile({
  bezeichnung,
  wert,
  fehlt = null,
  info,
}: {
  bezeichnung: string;
  wert: React.ReactNode;
  fehlt?: string | null;
  /* Eine Erklärung hinter dem Info-Knopf neben der Bezeichnung, wie am Feld. */
  info?: string;
}) {
  const id = useId();
  const [offen, setOffen] = useState(false);
  return (
    /* Die Container-Abfrage macht jede Zeile zur eigenen Stapelebene - ein
       offener Erklaertext laege sonst unter der naechsten Zeile. Deshalb hebt
       sich die Zeile, solange ihr ⓘ offen ist (Nico 2026-10-01). */
    <div className="@container relative border-b border-beige-32 last:border-b-0 has-[[aria-expanded=true]]:z-[var(--ebene-schwebend)]">
    <div className="flex flex-col gap-a1 py-a2 @[24rem]:flex-row @[24rem]:items-baseline @[24rem]:justify-between @[24rem]:gap-a4">
      <dt className="text-klein text-text/60 flex items-center gap-a2">
        {bezeichnung}
        {info ? (
          <Infoknopf offen={offen} onUmschalten={() => setOffen((o) => !o)} ziel={`${id}-info`}
            beschriftung={`Was bedeutet ${bezeichnung}?`} text={info} />
        ) : null}
      </dt>
      <dd className="zahlen min-w-0 break-words @[24rem]:text-right">{fehlt ? <span className="text-taupe">{fehlt}</span> : wert}</dd>
    </div>
    </div>
  );
}

/* Der Stift. Ein Iconknopf mit 44 px Klickfläche und einem Namen für den
   Vorleser: „EG links bearbeiten", nicht nur „bearbeiten". */
export function Stiftknopf({ was, onClick }: { was: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${was} bearbeiten`}
      className={
        "shrink-0 inline-flex items-center justify-center min-w-[var(--groesse-klick)] min-h-[var(--groesse-klick)] "
        + "text-text/70 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien "
        + "hover:bg-beige-08 hover:text-text active:bg-beige-16 active:scale-[0.98] "
        + "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      }
    >
      <IconStift groesse={20} />
    </button>
  );
}
