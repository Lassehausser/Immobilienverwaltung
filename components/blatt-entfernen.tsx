"use client";

import { entferntMelden } from "./lesevorgang";
import { useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import { Knopf, Textknopf } from "./knopf";
import { IconDreieck } from "./icons";

/* ===========================================================================
   Ein Blatt auf dem Pruefbildschirm entfernen, bevor es uebernommen ist.

   Bis zum 2026-09-23 ging das nur eine Seite vorher, am Kreuz der
   Ablageflaeche (`upload.tsx`). Wer erst beim Pruefen sah, dass ein Blatt
   nicht hierher gehoert - beim Testen lag das Anschreiben zur Abrechnung
   statt der Abrechnung selbst -, musste zurueck und es unter mehreren
   Dateien wiederfinden. Oder er ging einfach weiter und liess es stehen
   (Issue #359).

   **In zwei Schritten**, nach dem Muster der Objektseite: das Blatt ist
   gelesen und hat Arbeit gekostet, und Entfernen holt nichts zurueck. An der
   Ablageflaeche genuegt ein Kreuz, weil der Vermieter die Zeile dort gerade
   selbst abgelegt hat.

   **Nur vor der Uebernahme.** Der Aufrufer zeigt den Baustein nicht an einem
   uebernommenen Blatt; der Server weist es dort ohnehin ab
   (`entferneBeleg` in lib/server/belege.ts), und die Absage kaeme erst nach
   dem Druck. Was aus einer Uebernahme entstanden ist, bleibt damit, wo es
   ist. → ADR 0185
   =========================================================================== */

export function BlattEntfernen({
  belegId,
  onEntfernt,
}: {
  belegId: string;
  /** Nach dem Entfernen: die Seite laedt ihre Liste neu. */
  onEntfernt: () => void | Promise<void>;
}) {
  const [fragt, setFragt] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function entfernen() {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().belegEntfernen(belegId);
      /* Nicht mehr lesen, falls es noch in der Schlange steht (#658, B3). */
      entferntMelden(belegId);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Datei konnte nicht entfernt werden.");
      setLaeuft(false);
      return;
    }
    /* Kein `setLaeuft(false)` danach: die Karte verschwindet mit dem
       Neuladen, und ein Knopf, der kurz wieder greifbar wird, laedt zu einem
       zweiten Druck ein. */
    await onEntfernt();
  }

  return (
    <div className="mt-a5 border-t border-beige-32 pt-a3">
      {/* Die Rueckfrage blendet ein, statt den Textknopf schlagartig zu
          ersetzen: der Vermieter soll sehen, dass sich an dieser Stelle etwas
          geaendert hat, bevor er den roten Satz liest. */}
      {fragt ? (
        <div className="einblenden flex flex-wrap items-center justify-between gap-x-a3 gap-y-a2">
          <span className="inline-flex min-w-0 items-start gap-a2 text-klein text-red">
            <IconDreieck groesse={16} className="mt-[2px] shrink-0" />
            <span>Die Datei und was aus ihr gelesen wurde, gehen verloren.</span>
          </span>
          <span className="flex flex-wrap items-center gap-a3">
            <Knopf art="sekundaer" onClick={entfernen} disabled={laeuft}>
              {laeuft ? "Wird entfernt …" : "Wirklich entfernen"}
            </Knopf>
            <Knopf art="still" onClick={() => { setFragt(false); setFehler(null); }} disabled={laeuft}>
              Doch nicht
            </Knopf>
          </span>
        </div>
      ) : (
        <Textknopf onClick={() => setFragt(true)} className="text-klein">
          Diese Datei entfernen
        </Textknopf>
      )}
      {fehler ? (
        <p role="alert" className="mt-a2 flex items-start gap-a2 text-klein text-red">
          <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
          <span>{fehler}</span>
        </p>
      ) : null}
    </div>
  );
}
