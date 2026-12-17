"use client";

import { Textknopf } from "./knopf";

/* ===========================================================================
   Die Rueckfrage „Entfernen?" an Ort und Stelle.

   Bis zum 2026-09-24 kam die Rueckfrage als neue Zeile UNTER der Kopfzeile
   einer Objektkarte dazu, und der Knopf „Entfernen" in der Kopfzeile
   verschwand. Beides zusammen liess die Karte springen: oben fiel etwas weg,
   darunter kam eine Zeile hinzu, und das Formular rutschte nach unten.
   Rueckmeldung des Projektinhabers: „springt so komisch rum".

   Jetzt tauscht die Kopfzeile ihren Inhalt, statt zu wachsen: dieselbe Zeile,
   dieselbe Mindesthoehe, links die Frage statt des Namens, rechts die zwei
   Knoepfe statt des einen. Die Frage blendet ein (`einblenden`), damit man
   sieht, dass sich an dieser Stelle etwas geaendert hat. Bricht der Satz auf
   einem schmalen Fenster um, waechst die Zeile - aber nie mehr um eine ganze
   zweite Zeile mit eigenen Knoepfen.

   Warum nicht wieder daneben wie bis zum 2026-09-20: dort standen Satz und
   Knoepfe mit `shrink-0` und ragten ueber den Kartenrand. Hier darf der Satz
   schrumpfen und umbrechen, die Knoepfe nicht.
   =========================================================================== */

export function EntfernenRueckfrage({
  name,
  gespeichert,
  laeuft,
  onEntfernen,
  onDochNicht,
}: {
  name: string;
  /** Liegt das Objekt schon am Server? Dann gehen Einheiten und Mieter mit. */
  gespeichert: boolean;
  laeuft: boolean;
  onEntfernen: () => void;
  onDochNicht: () => void;
}) {
  return (
    <div className="einblenden flex min-h-[44px] flex-1 min-w-0 flex-wrap items-center justify-between gap-x-a3 gap-y-a1">
      <p className="min-w-0 text-fliess">
        <span className="font-medium">{name} entfernen?</span>
        {gespeichert ? (
          <span className="text-klein text-text/60"> Entfernen nimmt Einheiten und Mieter mit.</span>
        ) : null}
      </p>
      <span className="flex shrink-0 items-center gap-a3">
        <Textknopf onClick={onEntfernen} className="text-red" disabled={laeuft}>
          Entfernen
        </Textknopf>
        <Textknopf onClick={onDochNicht} className="text-text/60">
          Doch nicht
        </Textknopf>
      </span>
    </div>
  );
}
