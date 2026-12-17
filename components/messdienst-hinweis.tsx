"use client";

import { useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import { Knopf } from "./knopf";

/* ===========================================================================
   Kosten, die schon in der Messdienstabrechnung stecken (ADR 0372, Punkt 7;
   ADR 0376; #1066).

   Der Server laesst eine Kostenzeile aus, wenn dieselben Kosten als Posten
   der Messdienstabrechnung desselben Hauses stehen, und sagt das mit einem
   Satz. Hier steht der Knopf dazu, und er heisst so, wie der Satz darueber
   es verlangt:

     im_messdienst_enthalten, eindeutig     „Doch umlegen“
     im_messdienst_enthalten, gewaehlt      „Wahl zurücknehmen“
     im_messdienst_doch_umgelegt            „Zurücknehmen“
     im_messdienst_zweifel                  „Nicht umlegen“ (diese Zeile)

   Gerechnet wird am Server; nach der Antwort laedt die Seite neu. Die Saetze
   sind Platzhalter des Servers. PLATZHALTER fuer die Knopftexte.
   =========================================================================== */

export type Messdienstkennung = "im_messdienst_enthalten" | "im_messdienst_doch_umgelegt" | "im_messdienst_zweifel";

/** Welcher Knopf zu welchem Stand gehört. Rein, für den Test. */
export function messdienstAktion(kennung: Messdienstkennung, gewaehlt: boolean): { text: string; ruf: "dochUmlegen" | "dochUmlegenZuruecknehmen" | "nichtUmlegen" | "nichtUmlegenZuruecknehmen" } {
  if (kennung === "im_messdienst_doch_umgelegt") return { text: "Zurücknehmen", ruf: "dochUmlegenZuruecknehmen" };
  if (kennung === "im_messdienst_zweifel") return { text: "Nicht umlegen", ruf: "nichtUmlegen" };
  return gewaehlt ? { text: "Wahl zurücknehmen", ruf: "nichtUmlegenZuruecknehmen" } : { text: "Doch umlegen", ruf: "dochUmlegen" };
}

export function MessdienstKnopf({
  positionId,
  kennung,
  gewaehlt = false,
  onErledigt,
}: {
  positionId: string;
  kennung: Messdienstkennung;
  gewaehlt?: boolean;
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const { text, ruf } = messdienstAktion(kennung, gewaehlt);

  async function los() {
    setLaeuft(true);
    setFehler(null);
    try {
      await api()[ruf](positionId);
      await onErledigt();
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Antwort wurde nicht gespeichert.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-a2">
      <Knopf art="sekundaer" groesse="klein" disabled={laeuft} onClick={() => void los()}>
        {laeuft ? "Wird gespeichert …" : text}
      </Knopf>
      {fehler ? <span role="alert" className="text-klein text-red">{fehler}</span> : null}
    </span>
  );
}
